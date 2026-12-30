// Der Lebenslauf eines Kochvorgangs (konzept-verbesserung.md 2.1 bis 2.5), soweit ihn der Stand allein sagt:
//
//   gestartet        „Los geht's" ist getippt: Der Plan und die Kochzeile bieten „Weiterkochen" an
//   begonnen         ein Schritt ist getan oder ein Timer gestartet; vorher weicht er einem anderen Kochen desselben Gerichts
//   läuft, ruht      sagt `vorgangsZustand` in laufend.js, denn dafür braucht es die Kochfolge
//   liegen geblieben 24 Stunden keine Handlung und kein laufender Timer; fortsetzen lässt er sich weiter
//   verfallen        nach 7 Tagen: Er wird beim nächsten Start verworfen; ein wartender Teil verfällt nie
//   fertig, verworfen  der Eintrag in `z.kochen` ist weg (abschluss.js)
//
// Jedes Gericht hat höchstens einen Kochvorgang, die Gerichte eines Menüs einen gemeinsamen. Ein wartender Teil gehört zu keinem mehr: Seine Schritte sind getan, nur
// sein letzter Timer läuft noch oder ist abgelaufen und wartet auf „Erledigt". Am Timer steht dann `vorgang: null`.
import { z, speichern } from './stand.js';
import { rezept, erledigt } from './rezepte.js';
import { teilKey, schrittKey, schrittKeys, ausKey, vorgaengeVon, vorgang, gerichteIn, alsMenue, istBegonnen, setzeTeile } from './vorgang.js';
import { gaengeVon, hatGang, hauptGleich, istGangKey, legungAus, ordnungAus, ordnungFuer, wahlAus } from './menue.js';
import { timerOrt, istLose, istPausenTimer, amEnde, wartetAufErledigt } from './timer.js';

const STUNDE = 3600000;
const LIEGEN_GEBLIEBEN = 24 * STUNDE;
const VERFALLEN = 7 * LIEGEN_GEBLIEBEN;

export const timerVon = (id) => z.timer.filter((t) => t.vorgang === id);
/** Hat das Kochen wirklich angefangen? */
export const hatBegonnen = (id) => istBegonnen(z.kochen[id]) || timerVon(id).length > 0;

/** Wann zuletzt etwas geschah: eine Handlung oder das Ende eines Timers. */
const zuletztIn = ({ kochen, timer }, id) => Math.max(kochen[id].um ?? kochen[id].begonnen ?? 0, ...timer.filter((t) => t.vorgang === id).map((t) => t.ende));
export const zuletzt = (id) => zuletztIn(z, id);
export const liegtGeblieben = (id, jetzt = Date.now()) => jetzt - zuletzt(id) >= LIEGEN_GEBLIEBEN;

/** Der begonnene Vorgang eines Gerichts, in dem noch etwas offen ist ({ id, s, bausteine }), auch ein liegen gebliebener; sonst null. */
export const aktiverVorgang = (r) => vorgaengeVon(r)
  .find(({ id, s, bausteine }) => !s.nurTimer && hatBegonnen(id) && bausteine.some((b) => !erledigt(r, b))) || null;

/** Wie `aktiverVorgang`, auch wenn nach „Los geht's" noch nichts getan ist; der begonnene geht vor. */
export const gestarteterVorgang = (r) => aktiverVorgang(r)
  ?? vorgaengeVon(r).find(({ s, bausteine }) => !s.nurTimer && bausteine.some((b) => !erledigt(r, b))) ?? null;

/** Die Teile eines Vorgangs, an denen schon etwas getan ist, als Menge von „rezept/teil". */
export function begonneneTeile(id) {
  const teil = (key) => { const { rid, bid } = ausKey(key); return `${rid}/${bid}`; };
  return new Set([...z.kochen[id].fertig.filter((key) => !istGangKey(key)), ...timerVon(id).filter((t) => !istPausenTimer(t)).map((t) => t.id)].map(teil));
}

/** Ein Gericht verlässt den Plan oder bekommt einen anderen Tag: Was von seinem Kochen noch nicht begonnen ist, entfällt. Speichert nicht. */
export function nurBegonnenes(r) {
  // Die Pause gilt dem alten Termin; braucht es wieder eine, stellt die Kochfolge sie neu (`ordnePausen`).
  z.timer = z.timer.filter((t) => !(istPausenTimer(t) && vorgaengeVon(r).some(({ id }) => id === t.vorgang)));
  for (const { id, bausteine } of vorgaengeVon(r)) {
    const teile = begonneneTeile(id);
    const begonnen = hatBegonnen(id);
    setzeTeile(id, r, begonnen ? bausteine.filter((b) => teile.has(teilKey(r, b))) : []);
    if (!begonnen && !z.kochen[id].teile.length) delete z.kochen[id];
  }
}

/** Das Gericht ist aus dem Kochen heraus: Ein eigener Vorgang entfällt, aus dem eines Menüs verschwinden nur seine Teile. Speichert nicht. */
export function nimmHeraus(r) {
  for (const { id } of vorgaengeVon(r)) {
    setzeTeile(id, r, []);
    if (!z.kochen[id].teile.length) delete z.kochen[id];
  }
}

// ---------- Menü ----------

/** Der Vorgang `von` geht im Vorgang `nach` auf: Teile, Getanes, Verlauf und Timer. Dessen Karte bleibt stehen. */
function nimmAuf(nach, von) {
  const [s, alt] = [z.kochen[nach], z.kochen[von]];
  const vereint = (feld) => [...new Set([...(alt[feld] ?? []), ...(s[feld] ?? [])])];
  for (const feld of ['teile', 'fertig', 'bekannt', 'verlauf', 'erschienen']) if (s[feld] || alt[feld]) s[feld] = vereint(feld);
  if (alt.ofen) s.ofen = { ...alt.ofen, ...s.ofen };
  // Die Pause wusste nichts von den neuen Teilen.
  if (s.jetzt === 'pause') delete s.jetzt;
  for (const feld of ['ansicht', 'platz', 'ruecknahme', 'ausPause']) delete s[feld];
  ordneZu(von, nach);
  delete z.kochen[von];
  for (const x of Object.values(z.kochen)) if (x.merke === von) x.merke = nach;
  if (s.merke === nach) delete s.merke;
}

export const gleicherTermin = (a, b) => a.datum === b.datum && a.zeit === b.zeit;

/**
 * Wird an diesem Termin gekocht, bleibt die Folge der Hauptspeisen, wie sie ist: Was bis dahin nur die Vorauswahl war, steht ab jetzt als Wahl im
 * Plan. So ordnet ein Dessert, das später dazukommt, nichts mehr um. `gleich`: was ohne Wahl gilt (null: die Vorauswahl). Speichert nicht.
 */
export function halteHaupt(termin, gleich = null) {
  const seine = z.plan.filter((e) => gleicherTermin(e, termin) && rezept(e.rezept) && hatGang(rezept(e.rezept)));
  const { ordnung = null, gleich: gewaehlt = null } = legungAus(seine, termin);
  const gilt = hauptGleich(gaengeVon(seine.map((e) => rezept(e.rezept)), ordnung, gewaehlt ?? gleich));
  if (gilt == null) return;
  for (const e of seine) e.haupt = { gleich: gewaehlt ?? gilt, an: ordnungFuer(termin.datum, termin.zeit) };
}

/** Vorgänge aus der Zeit vor den bekannten Schritten bekommen sie jetzt: Ein Menü hat keine Tabelle dafür. */
function werdeMenue(id, menue) {
  const { r, bausteine } = vorgang(id);
  Object.assign(z.kochen[id], { bekannt: z.kochen[id].bekannt ?? schrittKeys(r, bausteine), ...alsMenue(menue) });
}

/**
 * Der gemeinsame Vorgang dieses Menüs ({ datum, zeit, gerichte }), null, wenn noch keines seiner Gerichte gestartet ist. Die Vorgänge
 * einzelner Gerichte gehen darin auf, mit Karte, Verlauf und Timern; der zuletzt benutzte behält seine Kennung. Ein liegen
 * gebliebener bleibt für sich, außer er gehört zu `r` (ein Gericht oder das ganze Menü). Speichert nicht.
 */
export function menueVorgang(menue, r = null, jetzt = Date.now()) {
  // Der Vorgang eines anderen Menüs, in dem nur Begonnenes eines verlegten Gerichts steckt, bleibt dort.
  const gehoertDazu = (id) => gerichteIn(z.kochen[id]).every((rid) => menue.gerichte.some((x) => x.id === rid)) || gleicherTermin(z.kochen[id].anlass, menue);
  const ihrer = menue.gerichte.flatMap((x) => { const a = gestarteterVorgang(x); return a ? [{ ...a, eigen: x === r || !!r?.gerichte?.includes(x) }] : []; })
    .filter(({ id, eigen }) => eigen || !liegtGeblieben(id, jetzt)).filter(({ id }) => gehoertDazu(id));
  const ids = [...new Set(ihrer.map((x) => x.id))].sort((a, b) => (z.kochen[b].um ?? 0) - (z.kochen[a].um ?? 0));
  if (!ids.length) return null;
  const [erster, ...weitere] = ids;
  weitere.forEach((id) => nimmAuf(erster, id));
  werdeMenue(erster, menue);
  halteHaupt(menue);
  return erster;
}

/**
 * Eine Portionszahl gehört zum Gericht im Plan; verlässt es ihn, gilt wieder die des Rezepts. Wird noch daran gekocht, bleiben
 * die Mengen bis zum Ende, wie sie sind: Solange steht es in `z.auslaufend`. Speichert nicht.
 */
export function gibPortionenFrei(rid) {
  z.auslaufend[rid] = true;
  raeumePortionen();
}
/** Nach allem, was ein Kochen oder einen Timer beendet. Speichert nicht. */
export function raeumePortionen() {
  for (const rid of Object.keys(z.auslaufend)) {
    const imPlan = z.plan.some((e) => e.rezept === rid);
    const laeuft = z.timer.some((t) => ausKey(t.id).rid === rid) || Object.entries(z.kochen).some(([id, s]) => gerichteIn(s).includes(rid) && hatBegonnen(id));
    if (laeuft && !imPlan) continue;
    if (!imPlan) delete z.portionen[rid];
    delete z.auslaufend[rid];
  }
}

// ---------- wartende Teile ----------

/** Alle Timer ohne Kochvorgang, deren Teil es in diesem Gericht gibt. */
export const wartendeTimer = (r) => z.timer.filter((t) => istLose(t) && !istPausenTimer(t) && r.bausteine.includes(timerOrt(t).b));
const loseTimer = (r, b) => z.timer.filter((t) => istLose(t) && !istPausenTimer(t) && timerOrt(t).b === b).sort((x, y) => y.ende - x.ende);

/**
 * Hat der Teil noch einen Timer ohne Kochvorgang? { timer, alle, schritt, fertig }, sonst null; bei mehreren zählt, was zuletzt
 * endet. `fertig`: Mit „Erledigt" ist der Teil getan. Nur Timer aus früheren Fassungen können mitten im Teil übrig sein.
 */
export function wartenderTeil(r, b) {
  const alle = loseTimer(r, b);
  if (!alle.length) return null;
  const [timer] = alle;
  return { timer, alle, schritt: timerOrt(timer).schritt, fertig: alle.every(amEnde) };
}
/** Nie zum Kochen vorgewählt, nicht überfällig, keine offene Vorbereitung. */
export const wartet = (r, b) => !erledigt(r, b) && !!wartenderTeil(r, b)?.fertig;

// ---------- aufräumen ----------

const ordneZu = (von, nach) => { for (const t of timerVon(von)) t.vorgang = nach; };

/**
 * Passt der Timer noch zum Stand seines Teils? Sein Schritt ist der nächste offene oder ein getaner, auf den noch keiner
 * folgte; Schritte, die das Rezept in eine Wartezeit legt (`waehrend`), zählen dabei nicht.
 */
function passtZumStand(t, r, fertig) {
  const { b, schritt } = timerOrt(t);
  if (!schritt) return true;
  const getan = (x) => fertig.includes(schrittKey(r, b, x));
  if (!getan(schritt)) return schritt === b.schritte.find((x) => !getan(x));
  return !b.schritte.slice(b.schritte.indexOf(schritt) + 1).some((x) => getan(x) && !x.waehrend);
}

/** Mehrere Kochvorgänge eines Gerichts aus einer früheren Fassung zu einem machen: Getan ist, was in einem davon getan ist. */
function fuehreZusammen(r, alle) {
  // Steckt das Gericht auch in einem Menü, nimmt das auf, was einzeln daneben steht.
  const [erster, ...weitere] = alle.sort((a, b) => (b.s.anlass.art === 'menue') - (a.s.anlass.art === 'menue'));
  if (erster.s.anlass.art === 'menue') { weitere.forEach(({ id }) => nimmAuf(erster.id, id)); return; }
  const s = z.kochen[erster.id];
  for (const { id, s: alt } of weitere) {
    const { fertig } = s;
    setzeTeile(erster.id, r, r.bausteine.filter((b) => [s, alt].some((x) => x.teile.includes(teilKey(r, b)))));
    s.fertig = [...new Set([...alt.fertig, ...fertig])];
    if (s.fertig.length > fertig.length) delete s.jetzt; // die Kochfolge bestimmt die nächste Karte
    ordneZu(id, erster.id);
    delete z.kochen[id];
  }
  z.timer = z.timer.filter((t) => t.vorgang !== erster.id || passtZumStand(t, r, s.fertig));
}

/** Was dieses Gerät nicht kennt, kann es nicht zeigen und wirft es deshalb auch nie weg; kennt es das Rezept später, gilt die Frist. */
const istFremd = (s) => !gerichteIn(s).some(rezept);
const verfallen = (id, jetzt) => !istFremd(z.kochen[id]) && jetzt - zuletzt(id) >= VERFALLEN;
const verfaelltLose = (t, jetzt) => istLose(t) && jetzt - t.ende >= VERFALLEN && !wartetAufErledigt(t);

/** Seit 24 Stunden abgelaufen und stumm, auch in einem liegen gebliebenen Kochen. Ein wartender Teil behält seinen bis „Erledigt". */
const laengstBemerkt = (t, jetzt) => !!t.still && jetzt - t.ende >= LIEGEN_GEBLIEBEN && !(istLose(t) && wartetAufErledigt(t));

/**
 * Den Kochstand in Ordnung bringen, beim Start und wenn die App wieder zu sehen ist: Verfallenes verwerfen, Stände früherer
 * Fassungen auf „ein Vorgang je Gericht" und „wartender Teil" bringen. Liefert, ob sich etwas geändert hat.
 */
export function ordneKochstand(jetzt = Date.now()) {
  const bild = () => JSON.stringify([z.kochen, z.timer, z.auslaufend, z.plan]);
  const vorher = bild();
  for (const id of Object.keys(z.kochen)) {
    if (!verfallen(id, jetzt)) continue;
    const eigene = timerVon(id);
    z.timer = z.timer.filter((t) => !eigene.includes(t));
    delete z.kochen[id];
  }
  // Ein Menü ohne Wahl ist mit einer Fassung begonnen, in der Hauptspeisen immer nacheinander kamen: Dabei bleibt es.
  for (const { anlass } of Object.values(z.kochen)) if (anlass.art === 'menue' && wahlAus(z.plan, anlass) == null && !ordnungAus(z.plan, anlass)) halteHaupt(anlass, false);
  z.timer = z.timer.filter((t) => !verfaelltLose(t, jetzt) && !laengstBemerkt(t, jetzt));
  for (const rid of new Set(Object.values(z.kochen).flatMap(gerichteIn))) {
    const r = rezept(rid);
    if (!r) continue;
    const alle = vorgaengeVon(r);
    // Nur angelegt, um einen übrigen Timer zu zeigen: Dafür gibt es jetzt den wartenden Teil.
    for (const { id } of alle.filter(({ s }) => s.nurTimer)) delete z.kochen[id];
    const frisch = alle.filter(({ id }) => z.kochen[id] && hatBegonnen(id) && !liegtGeblieben(id, jetzt));
    if (frisch.length > 1) fuehreZusammen(r, frisch);
  }
  z.timer = z.timer.filter((t) => !(istPausenTimer(t) && istLose(t)));
  for (const t of z.timer) if (istLose(t) && t.vorgang != null && amEnde(t)) t.vorgang = null;
  raeumePortionen();
  if (bild() === vorher) return false;
  speichern();
  return true;
}

/** Was `ordneKochstand` von einem anderen Stand (einer Sicherung) übrig ließe, ohne etwas zu ändern: { vorgaenge: [{ id, liegt }], timer }. */
export function bleibtBeimOrdnen(stand, jetzt = Date.now()) {
  const alter = Object.fromEntries(Object.keys(stand.kochen).map((id) => [id, jetzt - zuletztIn(stand, id)]));
  const frische = new Map(); // Gericht → Vorgang; mehrere desselben Gerichts werden einer, der zuletzt benutzte
  const liegende = [];
  const verfaellt = (id) => alter[id] >= VERFALLEN && !istFremd(stand.kochen[id]);
  for (const [id, s] of Object.entries(stand.kochen).sort(([a], [b]) => alter[b] - alter[a])) {
    if (verfaellt(id) || s.nurTimer || !istBegonnen(s)) continue;
    if (alter[id] >= LIEGEN_GEBLIEBEN) liegende.push({ id, liegt: true });
    else frische.set(istFremd(s) || s.anlass.art === 'menue' ? id : s.anlass.rezept, { id, liegt: false });
  }
  const bleibt = (t) => (Object.hasOwn(alter, t.vorgang) ? !verfaellt(t.vorgang) && !(t.still && jetzt - t.ende >= LIEGEN_GEBLIEBEN)
    : jetzt - t.ende < VERFALLEN || wartetAufErledigt(t, stand.erledigt));
  return { vorgaenge: [...frische.values(), ...liegende], timer: stand.timer.filter(bleibt) };
}
