// Der Stand eines Teils auf Plan, Gericht und beim Bereitstellen: was ein wartender Teil sagt und was der Haken tut.
import { esc } from '../../helfer.js';
import { wartetAngabe } from '../../modell/kochen.js';
import { wartenderTeil } from '../../modell/lebenslauf.js';
import { setzeHaken } from '../../modell/abschluss.js';
import { timerUnter } from '../../ui/bausteine.js';
import { mitRueckgaengig } from '../../ui/hinweis.js';

/** „wartet · fertig gegen 18:40", nach dem Ablauf rot „abgelaufen". */
export function wartetUnter(r, b) {
  const { text, um } = wartetAngabe(wartenderTeil(r, b));
  return timerUnter(esc(text), um);
}

/** Zählt seine Wartezeit nur still mit („Ohne Timer weiter")? */
export const ohneTimer = (r, b) => !!wartenderTeil(r, b)?.timer.ohne;

/** Abhaken. Läuft für den Teil noch ein Timer, endet er, und das wird gesagt. */
export function hakeTeilAb(r, bid, an) {
  const { text, rueckgaengig } = setzeHaken(r, bid, an);
  if (text) mitRueckgaengig(text, rueckgaengig);
}
