// Der Portionsregler auf der Rezeptseite und im Termin-Blatt: was er zeigt, wann er gesperrt ist, und welcher Satz darunter steht.
// Die Zahl selbst steht in `z.portionen` (rezepte.js); wann sie wieder die des Rezepts wird, sagt `gibPortionenFrei` (lebenslauf.js).
import { tagDatum } from '../helfer.js';
import { z } from './stand.js';
import { portionen, naechstePortionen, ansatzHinweis, setzePortionen } from './rezepte.js';
import { abgelaufen } from './timer.js';
import { aktiverVorgang, liegtGeblieben, wartet, wartenderTeil } from './lebenslauf.js';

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
export function portionenWahl(r, { n = portionen(r), mitTermin = false } = {}) {
  const sperre = portionenSperre(r);
  const zu = (richtung) => { const x = naechstePortionen(r, richtung, n); return sperre || x === n ? null : x; };
  const datum = mitTermin && z.plan.find((e) => e.rezept === r.id)?.datum;
  const saetze = sperre ? [sperre] : [ansatzHinweis(r, n), datum && `Gilt auch für den Termin am ${tagDatum(datum)}`];
  return { zahl: n, weniger: zu(-1), mehr: zu(1), saetze: saetze.filter(Boolean) };
}

/** Ein Tipp auf − oder +; ändert nichts, solange gekocht wird. */
export function stellePortionen(r, richtung) {
  const { weniger, mehr } = portionenWahl(r);
  const neu = richtung < 0 ? weniger : mehr;
  if (neu != null) setzePortionen(r, neu);
}
