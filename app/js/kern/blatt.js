// Das eine Blatt, das von unten über einer Ansicht liegen kann. Was darin steht, bestimmt die Ansicht.
// Ein offenes Blatt ist ein eigener Verlaufseintrag (gleiche Adresse): Zurück-Wischen schließt es.
let offen = null;
let ruecknahme = false; // unser eigenes history.back() ist noch unterwegs
let nachRuecknahme = null;

export const offenesBlatt = () => offen;

/**
 * Zwei Griffe darf ein Blatt mitbringen, für jedes Schließen ohne Wahl (Kreuz, Abdeckung, Escape, Zurück-Wischen): `zurueck()` liefert true, wenn es
 * dafür im Blatt eine Ansicht zurückging; dann bleibt es offen. `verlassen({ weiter })` läuft, wenn es dabei zuging; `weiter`: siehe `loeseBlattAb`.
 */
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

/** Schließen, ohne etwas gewählt zu haben; erst geht es im Blatt zurück. */
export function verlasseBlatt() {
  if (offen?.zurueck?.()) return;
  const war = offen;
  schliesseBlatt();
  war?.verlassen?.({ weiter: false });
}

/** Ein Tipp im Blatt führt woandershin, in ein anderes Blatt oder auf eine andere Seite: `gehe()` tut es, danach erfährt das alte Blatt davon. */
export function loeseBlattAb(gehe) {
  const war = offen;
  const ergebnis = gehe();
  war?.verlassen?.({ weiter: true });
  return ergebnis;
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
  if (offen.zurueck?.()) { markiere(); return true; }
  const war = offen;
  offen = null;
  war.verlassen?.({ weiter: false });
  return true;
}

/** Escape wirkt wie ein Tipp neben das Blatt; die Taste ist damit verbraucht. */
export function schliesseMitEscape(ereignis) {
  const abdeckung = ereignis.key === 'Escape' && document.querySelector('.abdeckung');
  if (!abdeckung) return;
  ereignis.preventDefault();
  abdeckung.click();
}
