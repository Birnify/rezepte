// Mehrere Timer, als Endzeit gespeichert: Sie laufen über Ansichtswechsel und Neuladen weiter.
// `uebrig`: stammt aus einem beendeten Kochgang, dessen Teil neu begonnen wurde; gehört zu keinem Kochen mehr.
// `still`: Es wird nicht mehr geläutet („Ton aus", oder die Karte des Teils ist erschienen).
import { z, speichern } from './stand.js';
import { rezept, baustein } from './rezepte.js';
import { kochSchritte, listenText } from './kochen.js';

export const timerId = (rid, nr) => `${rid}:${nr}`;
const vorhanden = (t) => !!baustein(rezept(t.rezept), t.baustein);

/** Alle Timer, deren Baustein es noch gibt. */
export const timerListe = () => z.timer.filter(vorhanden);
export const findeTimer = (id) => z.timer.find((t) => t.id === id);
export const hatTimer = () => z.timer.length > 0;

/** `liste`: die Bausteine des Kochens, aus dem der Timer stammt. Ein übrig gebliebener desselben Schritts endet. */
export function starteTimer(r, schritt, liste, jetzt = Date.now()) {
  const ende = jetzt + Math.round(schritt.timer * 60) * 1000;
  const id = timerId(r.id, schritt.nr);
  z.timer = z.timer.filter((t) => t.id !== id);
  z.timer.push({ id, rezept: r.id, baustein: schritt.b.id, nr: schritt.nr, liste, ende });
  speichern();
}

/** Einen beendeten Timer mit seiner alten Endzeit wieder aufnehmen; ein inzwischen neu gestarteter bleibt. */
export function setzeTimerZurueck(timer) {
  if (!timer || findeTimer(timer.id)) return;
  z.timer.push(timer);
  speichern();
}

/** Liefert, wie man den Timer zurückholt. */
export function beendeTimer(id) {
  const weg = findeTimer(id);
  z.timer = z.timer.filter((t) => t.id !== id);
  speichern();
  return () => setzeTimerZurueck(weg);
}

/** Stammt der Timer aus dem Kochen dieser Liste? Ganz alte Timer nennen keine und zählen dazu. */
export const gehoertZu = (t, rid, liste) => t.rezept === rid && !t.uebrig && (t.liste == null || t.liste === liste);
export const timerDesTeils = (rid, bid, liste) => z.timer.filter((t) => t.baustein === bid && gehoertZu(t, rid, liste));

/** „Ton aus": Der Timer bleibt stehen, läutet aber nicht mehr. */
export function stelleStill(id) {
  const t = findeTimer(id);
  if (!t || t.still) return;
  t.still = true;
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
export function beendeGekochteTimer(r, bausteine, jetzt = Date.now()) {
  const schritte = kochSchritte(r, bausteine);
  const weg = bausteine.flatMap((b) => {
    const letzte = schritte.findLast((s) => s.b.id === b.id)?.nr;
    return timerDesTeils(r.id, b.id, listenText(bausteine)).filter((t) => abgelaufen(t, jetzt) || t.nr !== letzte);
  });
  weg.forEach((t) => beendeTimer(t.id));
  return () => weg.forEach(setzeTimerZurueck);
}

/** Timer, deren Rezept oder Baustein es nicht mehr gibt, aussortieren. */
export function raeumeTimer() {
  const da = timerListe();
  if (da.length === z.timer.length) return;
  z.timer = da;
  speichern();
}

const quittiert = (t, jetzt) => !!t.still && abgelaufen(t, jetzt);

/** Ein neues Kochen beginnt: Timer seiner Teile aus einem beendeten laufen für sich weiter; Quittierte enden. */
export function loeseUebrige(r, bausteine, jetzt = Date.now()) {
  const liste = listenText(bausteine);
  const uebrig = (t) => t.rezept === r.id && bausteine.some((b) => b.id === t.baustein)
    && (gehoertZu(t, r.id, liste) || !z.kochen[r.id]?.[t.liste]);
  const lose = z.timer.filter(uebrig);
  if (!lose.length) return;
  lose.forEach((t) => { t.uebrig = true; });
  z.timer = z.timer.filter((t) => !(t.uebrig && quittiert(t, jetzt)));
  speichern();
}

/** Beim Verlassen des Kochmodus: Abgelaufene Timer ohne laufendes Kochen enden, wenn sie bemerkt wurden. */
export function raeumeQuittierte(jetzt = Date.now()) {
  const lose = (t) => {
    const stand = z.kochen[t.rezept]?.[t.liste];
    // `nurTimer` ohne `um`: Der Stand entstand nur beim Ansehen dieses Timers.
    return t.uebrig || (t.liste != null && (!stand || (stand.nurTimer && !stand.um)));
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

/** 90 → „1:30", 3600 → „1:00:00". */
export function uhrText(s) {
  const h = Math.floor(s / 3600);
  const m = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  return `${h ? `${h}:` : ''}${m}:${String(s % 60).padStart(2, '0')}`;
}

const zweistellig = (n) => String(n).padStart(2, '0');

/** Anzeige in der Ablage: „08:30", „1:20:00"; nach dem Ablauf die Zeit seitdem, „+1:12". */
export function ablageZeit(t, jetzt = Date.now()) {
  if (abgelaufen(t, jetzt)) return `+${uhrText(Math.floor((jetzt - t.ende) / 1000))}`;
  const s = restSekunden(t, jetzt);
  return s < 3600 ? `${zweistellig(Math.floor(s / 60))}:${zweistellig(s % 60)}` : uhrText(s);
}
