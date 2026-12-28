// Der Portionsregler auf der Rezeptseite und im Termin-Blatt: was er zeigt, wann er gesperrt ist, und welcher Satz darunter steht.
// Die Zahl selbst steht in `z.portionen` (rezepte.js); wann sie wieder die des Rezepts wird, sagt `gibPortionenFrei` (lebenslauf.js).
import { tagDatum, kurz, portionenZahl } from '../helfer.js';
import { z } from './stand.js';
import { portionen, naechstePortionen, passendeZahl, ansatzHinweis, setzePortionen } from './rezepte.js';
import { topfHinweis } from './topf.js';
import { abgelaufen } from './timer.js';
import { aktiverVorgang, liegtGeblieben, wartet, wartenderTeil } from './lebenslauf.js';
import { zaehltMit } from './menue.js';

/** Beim Kochen und solange danach noch der Timer eines Teils läuft, bleiben die Mengen, wie sie sind: warum der Regler gesperrt ist, sonst null. */
export function portionenSperre(r, jetzt = Date.now()) {
  const aktiv = aktiverVorgang(r);
  if (!aktiv) {
    const wartend = r.bausteine.find((b) => wartet(r, b) && !abgelaufen(wartenderTeil(r, b).timer, jetzt));
    return wartend ? `${wartend.name} wartet noch. Die Menge lässt sich danach wieder ändern.` : null;
  }
  return `${liegtGeblieben(aktiv.id, jetzt) ? 'Ein begonnenes Kochen ist noch offen' : 'Wird gerade gekocht'}. Die Menge lässt sich danach wieder ändern.`;
}

/**
 * { zahl, weniger, mehr, saetze } für die Zahl `n`; `weniger` und `mehr` sind die nächsten Zahlen oder null, wenn es dort nicht
 * weitergeht. `mitTermin`: dazu der Satz, dass die Zahl auch für den Termin gilt.
 */
export function portionenWahl(r, { n: gewuenscht = portionen(r), mitTermin = false } = {}) {
  const n = passendeZahl(r, gewuenscht);
  const sperre = portionenSperre(r);
  const zu = (richtung) => { const x = naechstePortionen(r, richtung, n); return sperre || x === n ? null : x; };
  const datum = mitTermin && z.plan.find((e) => e.rezept === r.id)?.datum;
  const saetze = sperre ? [sperre] : [ansatzHinweis(r, n), topfHinweis(r, n), datum && `Gilt auch für den Termin am ${tagDatum(datum)}`];
  return { zahl: n, weniger: zu(-1), mehr: zu(1), saetze: saetze.filter(Boolean) };
}

/** Die Zahl, auf die alle diese Gerichte gestellt sind, sonst null. Es zählt, was dasteht: 1,9 heißt „2". */
export function gemeinsameZahl(gerichte) {
  const groesste = Math.max(...gerichte.map((r) => portionen(r)));
  return gerichte.length && gerichte.every((r) => portionenZahl(portionen(r)) === portionenZahl(groesste)) ? groesste : null;
}

/**
 * „Für wie viele?" am Termin eines Menüs: { zahl, zahlen, weniger, mehr, saetze } für die Zahl `n` (null: noch nicht gedreht). Stehen
 * die Gerichte verschieden, ist `zahl` null, `zahlen` nennt sie („6 · 6 · 2"), und der erste Tipp gleicht an die größte an. Gesetzt
 * wird mit `setzeTermin(…, zahl)`. Je Gericht, für das der Topf seines Rezepts nicht reicht, sagt es ein Satz.
 */
export function menuePortionen(menue, n = null) {
  const gerichte = menue.gerichte.filter(zaehltMit);
  const zahlen = gerichte.map((r) => portionen(r));
  const groesste = Math.max(...zahlen);
  const einig = gemeinsameZahl(gerichte) != null;
  // Gedreht wird möglichst an einem mit ganzer Grundmenge.
  const frei = gerichte.filter((r) => !portionenSperre(r)).sort((a, b) => Number.isInteger(b.portionen) - Number.isInteger(a.portionen));
  const toepfe = (n) => frei.map((r) => [r, topfHinweis(r, n ?? portionen(r))]).filter(([, satz]) => satz).map(([r, satz]) => `${kurz(r)}: ${satz}`);
  const saetze = gerichte.filter((r) => !frei.includes(r)).map((r) => `${kurz(r)}: ${portionenSperre(r)}`);
  if (!frei.length) return { zahl: einig ? groesste : null, zahlen, weniger: null, mehr: null, saetze };
  if (n == null && !einig) return { zahl: null, zahlen, weniger: groesste, mehr: groesste, saetze: [...toepfe(), ...saetze] };
  const { zahl, weniger, mehr } = portionenWahl(frei[0], { n: n ?? groesste });
  return { zahl, zahlen, weniger, mehr, saetze: [ansatzHinweis(frei[0], zahl), ...toepfe(zahl), ...saetze].filter(Boolean) };
}

/** Ein Tipp auf − oder +; ändert nichts, solange gekocht wird. */
export function stellePortionen(r, richtung) {
  const { weniger, mehr } = portionenWahl(r);
  const neu = richtung < 0 ? weniger : mehr;
  if (neu != null) setzePortionen(r, neu);
}
