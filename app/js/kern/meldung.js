// Regeln für Meldungen (konzept-verbesserung.md 3.7): eine zur Zeit, eine neue ersetzt die alte, keine Zeitgrenze. Eine
// Meldung bleibt, bis man sie schließt, ihre Aktion tippt, die Seite wechselt oder etwas ändert.

/** So lange gehören Seitenwechsel und Speichern noch zu der Handlung, die die Meldung ausgelöst hat („Fertig" verlässt die Seite). */
const FOLGE = 1500;

/**
 * ort: die Adresse; stand: Zähler der Änderungen am gespeicherten Stand. `nurHier`: Die Meldung geht nie mit auf eine andere
 * Seite („Im Plan · 3 Gerichte" hat auf der Planseite nichts zu suchen).
 */
export const neueMeldung = (inhalt, { ort, stand, nurHier = false }, jetzt = Date.now()) => ({ ...inhalt, ort, stand, nurHier, um: jetzt });

/** Nach jedem Zeichnen: die Meldung, wie sie weiter gilt, oder null. */
export function gilt(meldung, { ort, stand }, jetzt = Date.now()) {
  if (!meldung || (meldung.ort === ort && meldung.stand === stand)) return meldung;
  if (jetzt - meldung.um > FOLGE || (meldung.nurHier && meldung.ort !== ort)) return null;
  return { ...meldung, ort, stand };
}
