// Das eine Blatt, das von unten über einer Ansicht liegen kann. Was darin steht, bestimmt die Ansicht.
// Ein offenes Blatt ist ein eigener Verlaufseintrag (gleiche Adresse): Zurück-Wischen schließt es.
let offen = null;
let ruecknahme = false; // unser eigenes history.back() ist noch unterwegs
let nachRuecknahme = null;

export const offenesBlatt = () => offen;

const markiere = () => history.pushState({ ...history.state, blatt: true }, '');

export function oeffneBlatt(blatt) {
  if (!offen && !ruecknahme) markiere();
  offen = blatt;
}

/** Schließen per Kreuz, Abdeckung, Escape oder nach einer Wahl: der Verlaufseintrag geht mit. */
export function schliesseBlatt(danach) {
  const war = offen;
  offen = null;
  if (war && history.state?.blatt && !ruecknahme) {
    ruecknahme = true;
    nachRuecknahme = danach;
    history.back();
  } else danach?.(); // `danach` erst, wenn der Verlauf wieder auf der Seite steht
}

/** Beim Seitenwechsel: das Blatt verschwindet, der Verlauf ist schon woanders. */
export const verwerfeBlatt = () => { offen = null; };

/** Nach jeder Bewegung im Verlauf. Liefert true, wenn neu gezeichnet werden muss. */
export function verlaufGeaendert() {
  if (ruecknahme) {
    ruecknahme = false;
    if (offen && !history.state?.blatt) markiere();
    const danach = nachRuecknahme;
    nachRuecknahme = null;
    danach?.();
    return false;
  }
  if (history.state?.blatt) {
    // Der Eintrag eines längst geschlossenen Blatts wird übersprungen.
    if (!offen) history.back();
    return false;
  }
  if (!offen) return false;
  offen = null;
  return true;
}

/** Escape wirkt wie ein Tipp neben das Blatt; die Taste ist damit verbraucht. */
export function schliesseMitEscape(ereignis) {
  const abdeckung = ereignis.key === 'Escape' && document.querySelector('.abdeckung');
  if (!abdeckung) return;
  ereignis.preventDefault();
  abdeckung.click();
}
