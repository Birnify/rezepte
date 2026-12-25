// Mehrere Timer, als Endzeit gespeichert: Sie laufen über Ansichtswechsel und Neuladen weiter.
import { z, speichern } from './stand.js';
import { rezept, baustein } from './rezepte.js';
import { ausListe, listenText, kochAuswahl, kochSchritte, standEintrag, schrittText } from './kochen.js';
import { kurz } from '../helfer.js';

export const timerId = (rid, nr) => `${rid}:${nr}`;
const vorhanden = (t) => !!baustein(rezept(t.rezept), t.baustein);

/** Alle Timer, deren Baustein es noch gibt. */
export const timerListe = () => z.timer.filter(vorhanden);
export const findeTimer = (id) => z.timer.find((t) => t.id === id);
export const laeuft = (rid, nr) => !!findeTimer(timerId(rid, nr));
/** Gestartet und noch nicht abgelaufen. */
export const laeuftNoch = (rid, nr, jetzt = Date.now()) => findeTimer(timerId(rid, nr))?.ende > jetzt;
export const hatTimer = () => z.timer.length > 0;

/** `liste`: die Bausteine des Kochens, aus dem der Timer stammt. */
export function starteTimer(r, schritt, liste, jetzt = Date.now()) {
  const ende = jetzt + Math.round(schritt.timer * 60) * 1000;
  z.timer.push({ id: timerId(r.id, schritt.nr), rezept: r.id, baustein: schritt.b.id, nr: schritt.nr, liste, ende });
  speichern();
}

/** Liefert, wie man den Timer zurückholt; ein inzwischen neu gestarteter bleibt. */
export function beendeTimer(id) {
  const weg = findeTimer(id);
  z.timer = z.timer.filter((t) => t.id !== id);
  speichern();
  return () => {
    if (!weg || findeTimer(id)) return;
    z.timer.push(weg);
    speichern();
  };
}

/** Timer, deren Rezept oder Baustein es nicht mehr gibt, aussortieren. */
export function raeumeTimer() {
  const da = timerListe();
  if (da.length === z.timer.length) return;
  z.timer = da;
  speichern();
}

export const restSekunden = (t, jetzt = Date.now()) => Math.max(0, Math.ceil((t.ende - jetzt) / 1000));
export const abgelaufen = (t, jetzt = Date.now()) => t.ende <= jetzt;
export const anzahlAbgelaufen = (jetzt = Date.now()) => z.timer.filter((t) => abgelaufen(t, jetzt)).length;
/** Höchstens eine Minute lang nach dem Ablauf wird geläutet. */
export const klingelt = (jetzt = Date.now()) => z.timer.some((t) => abgelaufen(t, jetzt) && jetzt - t.ende < 60000);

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

/**
 * Die Timer für die Ablage neben Schritt `nr` von Rezept `rid`: `abgelaufen` (am längsten zuerst), `eigener` (der noch
 * laufende dieses Schritts oder null) und `uebrige` (die kürzeste Restzeit zuerst).
 */
export function timerAblage(rid, nr, jetzt = Date.now()) {
  const alle = timerListe().sort((a, b) => a.ende - b.ende);
  const laufende = alle.filter((t) => !abgelaufen(t, jetzt));
  const id = timerId(rid, nr);
  return {
    abgelaufen: alle.filter((t) => abgelaufen(t, jetzt)),
    eigener: laufende.find((t) => t.id === id) || null,
    uebrige: laufende.filter((t) => t.id !== id)
  };
}

/** Zweite Zeile eines Timers: der Satz seines Schritts, bei einem anderen Gericht als `rid` dessen Name. */
export function timerZeile(t, rid) {
  const r = rezept(t.rezept);
  if (r.id !== rid) return kurz(r);
  const schritt = kochSchritte(r, r.bausteine).find((x) => x.nr === t.nr);
  return schritt ? schrittText(r, schritt).replaceAll('**', '') : '';
}

/** Der frühere Schritt desselben Durchgangs, während dessen Timer dieser Schritt erledigt wird; sonst null. */
export function bezugSchritt(r, schritt, heutige) {
  if (schritt.waehrend == null || schritt.waehrend >= schritt.nr) return null;
  return heutige.find((x) => x.nr === schritt.waehrend && laeuftNoch(r.id, x.nr)) || null;
}

/** In welchem Kochen der Schritt eines Timers liegt: das offene, das beim Start, ein begonnenes, das heutige. */
function listeFuer(r, timer, offen) {
  const hat = (liste) => !!liste && ausListe(r, liste).some((b) => b.id === timer.baustein);
  if (offen?.rid === r.id && hat(offen.liste)) return offen.liste;
  const heutige = listenText(kochAuswahl(r, null).bausteine);
  return [timer.liste, ...Object.keys(z.kochen[r.id] || {}), heutige].find(hat) || timer.baustein;
}

/**
 * Zum Schritt eines Timers springen und die verlassene Stelle merken. `offen` ist das gerade gezeigte Kochen
 * ({ rid, liste }) oder null. Liefert { rid, liste } des Ziels, null ohne passenden Schritt.
 */
export function springeZuTimer(timer, offen) {
  const r = rezept(timer.rezept);
  if (!r) return null;
  const bausteine = ausListe(r, listeFuer(r, timer, offen));
  const liste = listenText(bausteine);
  const i = kochSchritte(r, bausteine).findIndex((x) => x.nr === timer.nr);
  if (i < 0) return null;
  const vorher = z.kochen[r.id]?.[liste]?.i;
  const s = standEintrag(r.id, liste);
  const woanders = offen && !(offen.rid === r.id && offen.liste === liste);
  if (woanders) s.merke = { ...offen, i: z.kochen[offen.rid]?.[offen.liste]?.i ?? 0 };
  else if (!s.merke && vorher != null && vorher !== i) s.merke = { rid: r.id, liste, i: vorher };
  if (s.merke?.rid === r.id && s.merke.liste === liste && s.merke.i === i) delete s.merke;
  s.i = i;
  s.um = Date.now();
  speichern();
  return { rid: r.id, liste };
}
