// Welche Ansicht des Einkaufs zuletzt offen war und wie weit sie gerollt ist (konzept-verbesserung.md 7.1).
//
// Das gehört diesem Gerät, nicht dem Stand: Es steht auf einem eigenen Zettel (kern/zustand.js) und geht weder in die Sicherung noch in
// die Übergabe. Das Telefon steht im Laden, das Tablet in der Küche; wer den Plan überträgt, will dort nicht mitten in der Liste landen.
import { oeffneZettel } from '../kern/zustand.js';

const zettel = oeffneZettel('rezepte.einkaufsblick');

/** 'bestellen' oder 'laden' */
export const einkaufsAnsicht = () => (zettel.lies().ansicht === 'laden' ? 'laden' : 'bestellen');
export const waehleAnsicht = (ansicht) => zettel.schreibe({ ansicht });

/** Der Rollstand der Einkaufsliste in Pixeln. */
export const einkaufsRolle = () => (zettel.lies().rolle > 0 ? zettel.lies().rolle : 0);
export const merkeEinkaufsRolle = (y) => { if (Math.round(y) !== einkaufsRolle()) zettel.schreibe({ rolle: Math.round(y) }); };
