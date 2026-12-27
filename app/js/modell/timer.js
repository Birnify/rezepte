// Mehrere Timer, als Endzeit gespeichert: Sie laufen über Ansichtswechsel und Neuladen weiter. Ein Timer heißt wie sein
// Schritt („rezept/teil/schritt") und nennt den Kochvorgang, aus dem er stammt. Ist der beendet, ist der Timer übrig: Er
// läuft für sich weiter und zählt für kein anderes Kochen, auch wenn sein Teil neu begonnen wird.
// `still`: Es wird nicht mehr geläutet („Ton aus", oder die Karte des Teils ist erschienen).
import { kurz, anzahl } from '../helfer.js';
import { z, speichern } from './stand.js';
import { rezept, baustein } from './rezepte.js';
import { ausKey, schrittKey } from './vorgang.js';

/** Wohin ein Timer gehört: { r, b, schritt }; was es im Rezept nicht mehr gibt, ist undefined. */
export function timerOrt(t) {
  const { rid, bid, sid } = ausKey(t.id);
  const r = rezept(rid);
  const b = baustein(r, bid);
  return { r, b, schritt: b?.schritte.find((s) => s.id === sid) };
}
/** Der Teil für die Anzeige; gibt es ihn nicht mehr, steht dort das Gericht. */
export function timerTeil(t) {
  const { r, b } = timerOrt(t);
  return b || { id: ausKey(t.id).bid, name: kurz(r) };
}

/** Alle Timer, deren Rezept es noch gibt. */
export const timerListe = () => z.timer.filter((t) => timerOrt(t).r);
export const findeTimer = (id) => z.timer.find((t) => t.id === id);
export const hatTimer = () => z.timer.length > 0;

/** `schritt` aus `kochSchritte`, `vorgang`: seine Kennung. Ein übrig gebliebener Timer desselben Schritts endet. */
export function starteTimer(schritt, vorgang, jetzt = Date.now()) {
  const ende = jetzt + Math.round(schritt.timer * 60) * 1000;
  z.timer = z.timer.filter((t) => t.id !== schritt.key);
  z.timer.push({ id: schritt.key, vorgang, ende, dauer: schritt.timer });
  speichern();
}

/** Einen beendeten Timer mit seiner alten Endzeit wieder aufnehmen; ein inzwischen neu gestarteter bleibt. */
export function setzeTimerZurueck(timer) {
  if (!timer || findeTimer(timer.id)) return;
  z.timer.push(timer);
  speichern();
}

/** Einen verlängerten Timer wieder so hinstellen, wie er war. */
export function stelleTimerHer(timer) {
  z.timer = [...z.timer.filter((t) => t.id !== timer.id), timer];
  speichern();
}

/** Liefert, wie man den Timer zurückholt. */
export function beendeTimer(id) {
  const weg = findeTimer(id);
  z.timer = z.timer.filter((t) => t.id !== id);
  speichern();
  return () => setzeTimerZurueck(weg);
}

/** Stammt der Timer aus diesem Kochvorgang? */
export const gehoertZu = (t, vorgang) => vorgang != null && t.vorgang === vorgang;
const vomTeil = (t, r, b) => { const { rid, bid } = ausKey(t.id); return rid === r.id && bid === b.id; };
export const timerDesTeils = (r, b, vorgang) => z.timer.filter((t) => gehoertZu(t, vorgang) && vomTeil(t, r, b));

/** Der Name einer Kapsel zum Vorlesen, auf Minuten genau: „Jus, noch 12 Minuten". */
export function kapselName(t, jetzt = Date.now()) {
  const { name } = timerTeil(t);
  const min = Math.ceil((t.ende - jetzt) / 60000);
  if (min <= 0) return `${name}, abgelaufen`;
  const h = Math.floor(min / 60);
  const worte = [h ? anzahl(h, 'Stunde', 'Stunden') : '', min % 60 ? anzahl(min % 60, 'Minute', 'Minuten') : ''];
  return `${name}, noch ${worte.filter(Boolean).join(' ')}`;
}

/** „Ton aus": Der Timer bleibt stehen, läutet aber nicht mehr. */
export function stelleStill(id) {
  const t = findeTimer(id);
  if (!t || t.still) return;
  t.still = true;
  speichern();
}

/** „Ton aus" am Telefon: Alle abgelaufenen Timer verstummen zugleich, auch die anderer Gerichte. */
export function stelleAlleStill(jetzt = Date.now()) {
  const laut = z.timer.filter((t) => !t.still && abgelaufen(t, jetzt));
  if (!laut.length) return;
  laut.forEach((t) => { t.still = true; });
  speichern();
}

/** Den Timer ab jetzt noch einmal `minuten` laufen lassen; danach läutet er wieder. */
export function verlaengereTimer(id, minuten, jetzt = Date.now()) {
  const t = findeTimer(id);
  if (!t) return;
  t.ende = jetzt + minuten * 60000;
  delete t.still;
  speichern();
}

/**
 * „Fertig": Die Timer der gekochten Teile enden, wenn sie abgelaufen sind oder ihr Teil schon weiter war. Was am Ende
 * eines Teils noch läuft (kalt stellen), läuft weiter. Liefert, wie man sie zurückholt.
 */
export function beendeGekochteTimer(r, bausteine, vorgang, jetzt = Date.now()) {
  const weg = bausteine.flatMap((b) => timerDesTeils(r, b, vorgang)
    .filter((t) => abgelaufen(t, jetzt) || t.id !== schrittKey(r, b, b.schritte.at(-1))));
  weg.forEach((t) => beendeTimer(t.id));
  return () => weg.forEach(setzeTimerZurueck);
}

/** Beim Start: Timer aussortieren, deren Rezept es nicht mehr gibt oder die abgelaufen sind und deren Teil fehlt. */
export function raeumeTimer(jetzt = Date.now()) {
  const da = timerListe().filter((t) => timerOrt(t).b || !abgelaufen(t, jetzt));
  if (da.length === z.timer.length) return;
  z.timer = da;
  speichern();
}

const quittiert = (t, jetzt) => !!t.still && abgelaufen(t, jetzt);

/** Ein neues Kochen dieser Teile beginnt: Was ein beendetes an Timern hinterlassen hat und bemerkt ist, endet. */
export function raeumeVorgaenger(r, bausteine, jetzt = Date.now()) {
  const vorbei = (t) => !z.kochen[t.vorgang] && quittiert(t, jetzt) && bausteine.some((b) => vomTeil(t, r, b));
  if (!z.timer.some(vorbei)) return;
  z.timer = z.timer.filter((t) => !vorbei(t));
  speichern();
}

/** Beim Verlassen des Kochmodus: Abgelaufene Timer ohne laufendes Kochen enden, wenn sie bemerkt wurden. */
export function raeumeQuittierte(jetzt = Date.now()) {
  const lose = (t) => {
    const stand = z.kochen[t.vorgang];
    // `nurTimer` ohne `um`: Der Vorgang entstand nur beim Ansehen dieses Timers.
    return !stand || (stand.nurTimer && !stand.um);
  };
  const bleibt = z.timer.filter((t) => !(quittiert(t, jetzt) && lose(t)));
  if (bleibt.length === z.timer.length) return;
  z.timer = bleibt;
  speichern();
}

export const restSekunden = (t, jetzt = Date.now()) => Math.max(0, Math.ceil((t.ende - jetzt) / 1000));
export const abgelaufen = (t, jetzt = Date.now()) => t.ende <= jetzt;
export const abgelaufeneIds = (jetzt = Date.now()) => z.timer.filter((t) => abgelaufen(t, jetzt)).map((t) => t.id);
/** Höchstens eine Minute lang nach dem Ablauf wird geläutet. */
export const klingelt = (jetzt = Date.now()) => z.timer.some((t) => !t.still && abgelaufen(t, jetzt) && jetzt - t.ende < 60000);

/** Ist der Ablauf eine Ansage wert? Ein längst abgelaufener, quittierter Timer (aus einer Sicherung) nicht. */
export const anzusagen = (t, jetzt = Date.now()) => !t.still || jetzt - t.ende < 60000;

/** 90 → „1:30", 3600 → „1:00:00". */
export function uhrText(s) {
  const h = Math.floor(s / 3600);
  const m = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  return `${h ? `${h}:` : ''}${m}:${String(s % 60).padStart(2, '0')}`;
}

const zweistellig = (n) => String(n).padStart(2, '0');

/** Unter einer Stunde „12:04", bis zehn Stunden „2:15 Std.", darüber „18 Std.": So passt die Zeit groß in jede Kapsel. */
function zeitText(s, runde) {
  if (s < 3600) return uhrText(s);
  if (s > 36000) return `${Math.round(s / 3600)} Std.`;
  const min = runde(s / 60);
  return `${Math.floor(min / 60)}:${zweistellig(min % 60)} Std.`;
}

/** Restzeit eines Timers; nach dem Ablauf die Zeit seitdem, „+1:12". */
export const ablageZeit = (t, jetzt = Date.now()) => (abgelaufen(t, jetzt)
  ? `+${zeitText(Math.floor((jetzt - t.ende) / 1000), Math.floor)}` : zeitText(restSekunden(t, jetzt), Math.ceil));
