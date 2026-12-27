// Regeln für Meldungen (konzept-verbesserung.md 3.7): eine zur Zeit, eine neue ersetzt die alte, keine Zeitgrenze. Eine
// Meldung bleibt, bis man sie schließt, ihre Aktion tippt, die Seite wechselt oder etwas ändert.

/**
 * So lange gehören ein Seitenwechsel und Speichern noch zu der Handlung, die die Meldung ausgelöst hat („Fertig" verlässt die
 * Seite), außer es wird inzwischen etwas anderes angetippt (`neueHandlung`).
 */
const FOLGE = 1500;

/**
 * ort: die Adresse; stand: Zähler der Handlungen, die den gespeicherten Stand geändert haben. `nurHier`: Die Meldung geht nie mit auf eine andere
 * Seite („Im Plan · 3 Gerichte" hat auf der Planseite nichts zu suchen).
 */
export const neueMeldung = (inhalt, { ort, stand, nurHier = false }, jetzt = Date.now()) => ({ ...inhalt, ort, stand, nurHier, um: jetzt });

/** Nach jedem Zeichnen: die Meldung, wie sie weiter gilt, oder null. */
export function gilt(meldung, { ort, stand }, jetzt = Date.now()) {
  if (!meldung || (meldung.ort === ort && meldung.stand === stand)) return meldung;
  const gewechselt = meldung.ort !== ort;
  if (meldung.vorbei || jetzt - meldung.um > FOLGE || (gewechselt && (meldung.nurHier || meldung.mitgegangen))) return null;
  return { ...meldung, ort, stand, mitgegangen: meldung.mitgegangen || gewechselt };
}

/** Etwas anderes ist angetippt: Was jetzt folgt, gehört nicht mehr zu der Handlung, die sie ausgelöst hat. */
export const neueHandlung = (meldung) => meldung && { ...meldung, vorbei: true };
