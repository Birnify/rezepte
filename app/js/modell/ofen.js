// Der Ofen als belegtes Gerät (konzept-verbesserung.md 5.2). Rein, ohne Speicher; angenommen ist ein Ofen.
//
// Welche Schritte ihn brauchen, sagt `geraet` im Rezept: { name: 'ofen', grad, art }. `art` „aus" (grad 0) heißt: Der Ofen ist
// abgeschaltet, aber noch voll. Eine Belegung: { teil, b, grad, art, heizt, key, ende, rest, bis?, fremd?, … }.
//   key, ende  der Timer, der dafür läuft oder abgelaufen ist (null: keiner)
//   rest       Minuten der Ofen-Schritte, die der Teil bei dieser Temperatur noch vor sich hat
//   fremd      ein anderes Kochen oder ein wartender Teil (`alsFremde`); dazu
//   bis, frei  wann er voraussichtlich leer ist (null: es fehlt nur das Herausnehmen) und ab wann er spätestens als leer gilt
//   inArbeit   bis dahin wird auf jeden Fall gewartet, auch wenn hier sonst nichts zu tun ist (Blockade)
// `gestellt`: { grad, art, teil, um }, wie der Ofen zuletzt eingestellt wurde und von wem. Fehlt es, ist es nicht bekannt.
import { gelegtIn, offener } from './kochteil.js';

const MINUTE = 60000;
/** So weit dürfen zwei Teile auseinanderliegen, die sich den Ofen teilen. */
const SPIEL = 10;
/** Mehr Grad heißer als verlangt, vor höchstens so langer Zeit: Dann muss der Ofen erst abkühlen. */
const HEISSER = 50;
const HEISS_SEIT = 30 * MINUTE;
/** So lange nach dem Ablauf (ohne Timer: nach der letzten Handlung) zählt eine Belegung nebenan noch; dann hat nur niemand getippt. */
const VERGESSEN_NACH = 120 * MINUTE;
/** So lange nach dem Ablauf ist der Ofen nebenan sicher noch heiß. */
const NOCH_HEISS = 15 * MINUTE;
/** So lange nach der letzten Handlung gehört ein eben vorgeheizter Ofen dem, der ihn vorgeheizt hat: Gleich kommt etwas hinein. */
const GLEICH = 30 * MINUTE;
export const AUS = 'aus';

const VORHEIZEN = /vorheiz|vorwärm|aufheiz|ofen\s[^.]*?auf\s[^.]*?(stellen|schalten|heizen)/iu;
/** Bringt der Schritt nur den Ofen auf Temperatur? */
export const istVorheizen = (s) => !!s.geraet && VORHEIZEN.test(s.text.replaceAll('**', ''));
/** Gleiche Art, höchstens 10 °C Abstand: Beides geht zugleich. */
export const vertraegt = (a, b) => a.art === b.art && Math.abs(a.grad - b.grad) <= SPIEL;

/**
 * Belegt der Teil den Ofen? Von seinem ersten Ofen-Schritt an, bis er mit dem ersten Schritt weitergegangen ist, der nach der
 * letzten Ofenzeit dieser Temperatur kommt und nicht in ihr liegt; endet er im Ofen, bis dort nachgesehen ist. Der
 * abgelaufene Timer allein gibt den Ofen nicht frei.
 */
export function belegungVon(t, teile = [t]) {
  const ofen = t.schritte.filter((s) => s.geraet);
  const offen = offener(t);
  const dran = offen?.geraet && t.offenBis != null ? offen : null;
  const zuletzt = dran ?? ofen.findLast((s) => t.erledigt.has(s.key));
  if (!zuletzt) return null;
  const zeit = [zuletzt];
  for (const s of ofen.filter((x) => x.nr > zuletzt.nr)) {
    const gleich = s.geraet.art === AUS || (s.geraet.grad === zuletzt.geraet.grad && s.geraet.art === zuletzt.geraet.art);
    if (istVorheizen(s) || !(gleich || zeit.every(istVorheizen))) break;
    zeit.push(s);
  }
  const letzter = zeit.at(-1);
  const amEnde = !offen && !t.warten.has(letzter.key);
  // Nur vorgewärmt, nichts gegart (Teller): Was darin steht, bleibt bis zum Ende des Teils.
  const danach = zeit.every(istVorheizen) ? [] : t.schritte.filter((s) => s.nr > letzter.nr && !gelegtIn(s, teile).includes(letzter.key));
  if (amEnde || danach.some((s) => t.erledigt.has(s.key))) return null;
  // Mitten im Garen noch einmal vorgeheizt (`neuZuHeizen`): Es zählt der Timer dafür.
  const juengst = Math.max(0, ...zeit.map((s) => t.warten.get(s.key) ?? 0));
  const nochmal = dran ? null
    : ofen.findLast((s) => s.nr < zuletzt.nr && istVorheizen(s) && t.warten.get(s.key) > juengst && vertraegt(s.geraet, zuletzt.geraet));
  const laeuft = dran ? [dran.key, t.offenBis] : (nochmal ? [nochmal] : zeit).filter((s) => t.warten.has(s.key)).map((s) => [s.key, t.warten.get(s.key)]).at(-1);
  return {
    teil: t.id, b: t.b, grad: zuletzt.geraet.grad, art: zuletzt.geraet.art, heizt: istVorheizen(zuletzt) || !!nochmal,
    key: laeuft?.[0] ?? null, ende: laeuft?.[1] ?? null,
    rest: zeit.reduce((summe, s) => summe + (s !== dran && !t.erledigt.has(s.key) ? s.timer || 0 : 0), 0)
  };
}

/** Wann der Ofen voraussichtlich leer ist; null, wenn dafür nichts mehr läuft und nichts mehr kommt: Es fehlt nur das Herausnehmen. */
export const belegtBis = ({ ende, rest }, jetzt) => (ende > jetzt || rest ? Math.max(ende ?? 0, jetzt) + rest * MINUTE : null);

/** Eine Belegung aus einem anderen Kochen; null, wenn sie nicht mehr zählt. `um`: die letzte Handlung dort, `gestellt`: wie der Ofen steht. */
export function alsFremde(x, um, jetzt, gestellt = null) {
  const frist = (x.ende ?? um) + VERGESSEN_NACH;
  if (frist <= jetzt) return null;
  const leer = belegtBis(x, jetzt);
  const bis = leer == null || x.ende > jetzt ? leer : Math.min(leer, frist);
  // Ohne den Vorrang fürs Vorheizen stellten sich zwei Kochen den Ofen gegenseitig um, ohne dass je etwas hineinkommt. Dasselbe
  // gilt, wenn er dort eben gestellt wurde und noch etwas hineinsoll.
  const eben = x.rest && gestellt?.teil === x.teil && bekannt(gestellt) ? gestellt.um + GLEICH : 0;
  const mindestens = x.heizt ? Math.max(x.ende ?? 0, um) + GLEICH : Math.max((x.ende ?? 0) + (x.ende && x.rest ? GLEICH : 0), eben);
  // Kommt dort noch mehr in den Ofen, gilt dessen Ende, solange nicht zu sehen ist, dass niemand weitermacht: Sonst nennte die
  // Pause zwei Uhrzeiten, das Ende des Timers und das der Belegung.
  const inArbeit = mindestens > jetzt ? Math.max(mindestens, bis ?? 0) : mindestens;
  return { ...x, fremd: true, um, bis, frei: bis ?? frist, inArbeit };
}

/** Bis wann der Ofen nach einer Belegung nebenan heiß war, wenn niemand sagt, wann er geleert wurde. */
export const heissBis = ({ ende, um }, jetzt) => Math.min(jetzt, (ende ?? um) + NOCH_HEISS);

/** Alle Belegungen zur Zeit `jetzt`. Von anderem Kochen weiß eine Vorausberechnung nur, bis wann es voraussichtlich dauert. */
export const belegungen = (teile, fremd, jetzt) => [
  ...teile.map((t) => belegungVon(t, teile)).filter(Boolean), ...fremd.filter((x) => x.frei > jetzt)
];

const leerUm = ({ bis, ende, rest }) => bis ?? (ende == null ? 0 : ende + rest * MINUTE);
/**
 * Regel 8: Was dem Schritt den Ofen versperrt, das am längsten Belegte zuerst. Nie gesperrt sind das Herausnehmen und alles, was
 * keinen Ofen braucht.
 */
export function imWeg(schritt, belegt) {
  if (!schritt.geraet) return [];
  return belegt.filter((x) => (x.fremd || x.teil !== schritt.teil) && !vertraegt(x, schritt.geraet)).sort((a, b) => leerUm(b) - leerUm(a));
}
const bekannt = (x) => (Number.isFinite(x?.grad) && Number.isFinite(x.um) ? x : null);
/** Steht der Ofen anders, als der Schritt ihn braucht, weil ihn inzwischen jemand umgestellt hat? */
const verstellt = (gestellt, schritt) => !!bekannt(gestellt) && !vertraegt(gestellt, schritt.geraet);

/** Hält der Teil den Ofen schon so, wie der Schritt ihn braucht? Dann darf er weitergehen; umstellen darf er ihn anderen nicht. */
export const haeltSelbst = (schritt, belegt, gestellt) => !!schritt.geraet && !verstellt(gestellt, schritt)
  && belegt.some((x) => !x.fremd && x.teil === schritt.teil && vertraegt(x, schritt.geraet));

/** Wie der Ofen nach diesem Schritt steht; `bisher`, wenn er ihn nicht verstellt. */
export const gestelltVon = (schritt, bisher, um) => (schritt?.geraet && schritt.ofen !== 'laeuft'
  ? { grad: schritt.geraet.grad, art: schritt.geraet.art, teil: schritt.teil, um } : bekannt(bisher));

/**
 * Hat inzwischen ein anderer Teil den Ofen umgestellt, muss dieser vor seinem nächsten Garen neu vorheizen: der Vorheiz-Schritt,
 * der wieder offen ist, sonst null.
 */
export function neuZuHeizen(t, gestellt, teile = [t]) {
  if (gestellt?.teil === t.id || t.offenBis != null) return null;
  const garen = t.schritte.find((s) => s.geraet && !t.erledigt.has(s.key));
  if (!garen || istVorheizen(garen) || garen.geraet.art === AUS || !verstellt(gestellt, garen)) return null;
  // Steht etwas im Ofen, erst wenn das Garen als Nächstes kommt.
  if (offener(t) !== garen && !belegungVon(t, teile)?.heizt) return null;
  const vorher = t.schritte.findLast((s) => s.nr < garen.nr && t.erledigt.has(s.key) && istVorheizen(s));
  return vorher && vertraegt(vorher.geraet, garen.geraet) ? vorher : null;
}

/** Was gerade herausgekommen oder umgestellt ist: die Belegung oder { teil, grad, art }, sonst null. `getan`: die eben erledigten Schritte. */
export function verlassen(vorher, nachher, getan = []) {
  const alle = [...vorher, ...getan.filter((s) => s.geraet).map((s) => ({ teil: s.teil, ...s.geraet }))];
  return alle.filter((x) => x.grad > 0 && !nachher.some((y) => y.teil === x.teil && y.grad === x.grad && y.art === x.art)).at(-1) ?? null;
}

/** „Ofen auf **200 °C** Ober-/Unterhitze vorheizen, Rost mittig.": Nur solche Sätze lassen sich ersetzen; der Zusatz bleibt. */
const NUR_HEIZEN = /^(?:Den )?(?:Back)?Ofen auf \*\*\d+ °C\*\* (?:Umluft|Ober-\/Unterhitze) vorheizen(?:(?:,| und) (Rost .+|ein Blech .+ belegen|mit dem Ofenthermometer prüfen))?\.$/iu;
const gross = (text) => text[0].toLocaleUpperCase('de') + text.slice(1);

/**
 * Die Vorheiz-Karte, wie sie jetzt lauten muss: War der Ofen eben noch viel heißer, wird sie zur Abkühl-Karte (`ofen: 'kuehlt'`,
 * derselbe Timer); hält ihn ein anderer Teil schon auf der Temperatur, gibt es nichts zu warten (`ofen: 'laeuft'`). Kann der
 * Satz mehr als vorheizen, bleibt er stehen, und `lage` sagt es dazu. `zuletzt`: { grad, art, um } der letzten Benutzung.
 * Von einem anderen Kochen zählt nur, was läuft oder eben abgelaufen ist: Danach weiß niemand, ob der Ofen noch an ist.
 */
export function passeAn(schritt, belegt, { zuletzt, gestellt } = {}, jetzt) {
  if (schritt.ofen || !istVorheizen(schritt)) return schritt;
  const { grad, art } = schritt.geraet;
  const nochHeiss = (x) => (x.fremd ? x.ende != null && jetzt - x.ende <= NOCH_HEISS : x.ende == null || jetzt - x.ende <= VERGESSEN_NACH);
  const andere = belegt.filter((x) => (x.fremd || x.teil !== schritt.teil) && !(x.heizt && x.ende > jetzt) && nochHeiss(x));
  const da = verstellt(gestellt, schritt) ? null : andere.find((x) => vertraegt(x, schritt.geraet));
  if (da) return angepasst(schritt, 'laeuft', da);
  const heiss = [...andere, ...(zuletzt?.grad && jetzt - zuletzt.um <= HEISS_SEIT ? [zuletzt] : [])].filter((x) => x.grad - grad > HEISSER);
  return heiss.length ? angepasst(schritt, 'kuehlt', { grad, art: heiss.at(-1).art }) : schritt;
}

/** `wie`: { grad, art } des Ofens, wie er läuft oder lief. Auch für einen erledigten Schritt, dessen Karte so aussah. */
export function angepasst(schritt, ofen, wie = schritt.geraet) {
  if (!istVorheizen(schritt)) return schritt; // das Rezept wurde seither geändert
  const { grad, art } = schritt.geraet;
  const [ganz, zusatz] = NUR_HEIZEN.exec(schritt.text) ?? [];
  const nur = ganz && schritt.timer;
  const dazu = zusatz ? ` ${gross(zusatz)}.` : '';
  if (ofen === 'laeuft') {
    const satz = `Der Ofen läuft schon bei **${wie.grad} °C**.`;
    const hinweis = /^Läuft er noch/.test(schritt.hinweis ?? '') ? null : schritt.hinweis;
    return nur ? { ...schritt, ofen, text: satz + dazu, timer: null, frei: undefined, fertig: null, hinweis } : { ...schritt, ofen, lage: satz };
  }
  if (!nur) return { ...schritt, ofen, lage: `Der Ofen ist noch heiß: Tür offen lassen, bis er höchstens ${grad + SPIEL} °C hat.` };
  const neueArt = wie.art === art ? '' : ` ${art}`;
  return {
    ...schritt, ofen, text: `Ofen auf **${grad} °C**${neueArt} stellen und die Tür offen lassen, ca. **${schritt.timer} Minuten**.${dazu}`,
    fertig: `das Ofenthermometer höchstens ${grad + SPIEL} °C zeigt`
  };
}

// ---------- Worte ----------

/** Die erste Fassung, die auf eine Hinweiszeile passt. */
const HOECHSTENS = 90;
const passend = (...fassungen) => fassungen.find((x) => x.length <= HOECHSTENS) ?? fassungen.at(-1);
/** „220 °C"; wo erst die Art den Unterschied macht, mit ihr. */
const gradWort = (x, neben) => `${x.grad} °C${neben && Math.abs(x.grad - neben.grad) <= SPIEL ? ` ${x.art}` : ''}`;
const werHaelt = (x) => (x.gericht ? `${x.gericht}: ${x.b.name}` : x.b.name);

/** Die Warnung auf der Karte eines Ofen-Schritts, solange etwas anderes im Ofen ist. */
export function belegtWarnung(schritt, x) {
  const wie = x.art === AUS ? 'kühlt darin aus' : gradWort(x, schritt.geraet);
  const [lang, kurz] = [(wer) => `Der Ofen ist noch belegt (${wer}). Erst umstellen, wenn er leer ist.`, (wer) => `Ofen noch belegt (${wer}). Erst umstellen, wenn er leer ist.`];
  return passend(lang(`${werHaelt(x)}, ${wie}`), kurz(`${werHaelt(x)}, ${wie}`), kurz(`${x.gericht ?? x.b.name}, ${wie}`), kurz(wie));
}

/** Warum der Schritt warten muss. `wann`: „bis ca. 10:45" oder null, wenn nur noch das Herausnehmen fehlt. */
export function belegtGrund(schritt, x, wann) {
  const wer = schritt.b.name;
  const braucht = `Ofen ${gradWort(schritt.geraet, x)}`;
  const bei = x.art === AUS ? 'zum Auskühlen' : `bei ${gradWort(x, schritt.geraet)}`;
  const bis = wann ?? 'noch';
  if (x.gericht) {
    const haelt = (name) => `${name} hält den Ofen ${bis} ${bei}.`;
    return passend(`${wer}: ${braucht}. ${haelt(`${x.gericht} (${x.b.name})`)}`, `${wer}: ${braucht}. ${haelt(x.gericht)}`, `${wer}: ${haelt(x.gericht)}`, haelt(x.gericht), `Der Ofen ist ${bis} ${bei} belegt.`);
  }
  return passend(`${wer}: ${braucht}. Der Ofen ist ${bis} ${bei} belegt (${x.b.name}).`, `${wer}: ${braucht}. Er ist ${bis} ${bei} belegt (${x.b.name}).`,
    `Der Ofen ist ${bis} ${bei} belegt (${x.b.name}).`, `Der Ofen ist ${bis} ${bei} belegt.`);
}

/** „220 °C Ober-/Unterhitze", „aus" */
export const ofenEinstellung = ({ grad, art }) => (art === AUS ? 'aus' : `${grad} °C ${art}`);
