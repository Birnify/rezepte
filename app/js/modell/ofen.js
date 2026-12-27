// Der Ofen als belegtes Gerät (konzept-verbesserung.md 5.2). Rein, ohne Speicher; angenommen ist ein Ofen.
//
// Welche Schritte ihn brauchen, sagt `geraet` im Rezept: { name: 'ofen', grad, art }. `art` „aus" (grad 0) heißt: Der Ofen ist
// abgeschaltet, aber noch voll. Eine Belegung: { teil, b, grad, art, heizt, key, ende, rest, bis?, fremd?, … }.
//   key, ende  der Timer, der dafür läuft oder abgelaufen ist (null: keiner)
//   rest       Minuten der Ofen-Schritte, die der Teil bei dieser Temperatur noch vor sich hat
//   fremd      ein anderes Kochen oder ein wartender Teil (kochfolge.js); `bis`: wann er voraussichtlich leer ist, null: unklar
import { gelegtIn, offener } from './kochteil.js';

const MINUTE = 60000;
/** So weit dürfen zwei Teile auseinanderliegen, die sich den Ofen teilen. */
const SPIEL = 10;
/** Mehr Grad heißer als verlangt, vor höchstens so langer Zeit: Dann muss der Ofen erst abkühlen. */
const HEISSER = 50;
const HEISS_SEIT = 30 * MINUTE;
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
  const laeuft = dran ? [dran.key, t.offenBis] : zeit.filter((s) => t.warten.has(s.key)).map((s) => [s.key, t.warten.get(s.key)]).at(-1);
  return {
    teil: t.id, b: t.b, grad: zuletzt.geraet.grad, art: zuletzt.geraet.art, heizt: istVorheizen(zuletzt),
    key: laeuft?.[0] ?? null, ende: laeuft?.[1] ?? null,
    rest: zeit.reduce((summe, s) => summe + (s !== dran && !t.erledigt.has(s.key) ? s.timer || 0 : 0), 0)
  };
}

/** Wann der Ofen voraussichtlich leer ist; null, wenn dafür nichts mehr läuft und nichts mehr kommt: Es fehlt nur das Herausnehmen. */
export const belegtBis = ({ ende, rest }, jetzt) => (ende > jetzt || rest ? Math.max(ende ?? 0, jetzt) + rest * MINUTE : null);

/** Alle Belegungen zur Zeit `jetzt`. Von anderem Kochen weiß eine Vorausberechnung nur, bis wann es voraussichtlich dauert. */
export const belegungen = (teile, fremd, jetzt) => [
  ...teile.map((t) => belegungVon(t, teile)).filter(Boolean), ...fremd.filter((x) => x.bis == null || x.bis > jetzt)
];

/**
 * Regel 8: Was dem Schritt den Ofen versperrt, das am längsten Belegte zuerst. Nie gesperrt sind das Herausnehmen und alles, was
 * keinen Ofen braucht.
 */
export function imWeg(schritt, belegt) {
  if (!schritt.geraet) return [];
  return belegt.filter((x) => (x.fremd || x.teil !== schritt.teil) && !vertraegt(x, schritt.geraet)).sort((a, b) => (b.ende ?? 0) - (a.ende ?? 0));
}
/** Belegt der Teil den Ofen schon selbst? Dann darf er weitergehen. */
export const haeltSelbst = (teil, belegt) => belegt.some((x) => !x.fremd && x.teil === teil);

/** Was gerade herausgekommen oder umgestellt ist: { grad, art }, sonst null. `getan`: die eben erledigten Schritte. */
export function verlassen(vorher, nachher, getan = []) {
  const alle = [...vorher, ...getan.filter((s) => s.geraet).map((s) => ({ teil: s.teil, ...s.geraet }))];
  const weg = alle.filter((x) => x.grad > 0 && !nachher.some((y) => y.teil === x.teil && y.grad === x.grad && y.art === x.art)).at(-1);
  return weg ? { grad: weg.grad, art: weg.art } : null;
}

/** „Ofen auf **200 °C** Ober-/Unterhitze vorheizen, Rost mittig.": Nur solche Sätze lassen sich ersetzen; der Zusatz bleibt. */
const NUR_HEIZEN = /^(?:Den )?(?:Back)?Ofen auf \*\*\d+ °C\*\* (?:Umluft|Ober-\/Unterhitze) vorheizen(?:(?:,| und) (Rost .+|ein Blech .+ belegen|mit dem Ofenthermometer prüfen))?\.$/iu;
const gross = (text) => text[0].toLocaleUpperCase('de') + text.slice(1);

/**
 * Die Vorheiz-Karte, wie sie jetzt lauten muss: War der Ofen eben noch viel heißer, wird sie zur Abkühl-Karte (`ofen: 'kuehlt'`,
 * derselbe Timer); hält ihn ein anderer Teil schon auf der Temperatur, gibt es nichts zu warten (`ofen: 'laeuft'`). Kann der
 * Satz mehr als vorheizen, bleibt er stehen, und `lage` sagt es dazu. `zuletzt`: { grad, art, um } der letzten Benutzung.
 */
export function passeAn(schritt, belegt, zuletzt, jetzt) {
  if (schritt.ofen || !istVorheizen(schritt)) return schritt;
  const { grad, art } = schritt.geraet;
  const andere = belegt.filter((x) => (x.fremd || x.teil !== schritt.teil) && !(x.heizt && !(x.ende <= jetzt)));
  const da = andere.find((x) => vertraegt(x, schritt.geraet));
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
