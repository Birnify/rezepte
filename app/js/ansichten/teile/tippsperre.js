// Tippsperre im Kochmodus: Nach jedem Kartenwechsel und immer, wenn bei den Knöpfen oder Timern etwas erscheint oder
// verschwindet, nehmen sie eine Sekunde lang keinen Tipp an. Ein Doppeltipp trifft so nie das, was gerade nachrückt.
const DAUER = 1000;
let gesperrtBis = 0;
let gezeigt = null;

/** Bei jedem Zeichnen aufrufen; `kennung` beschreibt, was gerade zum Antippen dasteht. Auch das erste Mal sperrt. */
export function merkeKennung(kennung) {
  if (kennung !== gezeigt) gesperrtBis = Date.now() + DAUER;
  gezeigt = kennung;
}

/** Beim Verlassen des Kochmodus. */
export const vergissKennung = () => { gezeigt = null; };

/** Umhüllt eine Aktion: Während der Sperre geschieht nichts. */
export const wennFrei = (tun) => (ziel) => (Date.now() < gesperrtBis ? false : tun(ziel));
