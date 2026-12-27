// Arbeit und Dauer in Worten (konzept-verbesserung.md 6.2; Maße: entwurf-vorschau V-C11 bis V-C20).
import { dauer } from '../../helfer.js';
import { weckzeit } from '../../modell/kochen.js';
import { teilZeit } from '../../modell/tagesrechnung.js';

/** „25 Min. Arbeit · 2 Std. 30 Min. insgesamt", umbrochen wird hinter dem Punkt; ohne Wartezeit nur „25 Min.". `stark`: die Arbeit halbfett. */
export function arbeitText({ arbeit, insgesamt }, stark = false) {
  const vorn = insgesamt == null ? dauer(arbeit) : `${dauer(arbeit)} Arbeit ·`;
  return `${stark ? `<b class="ganz">${vorn}</b>` : `<span class="ganz">${vorn}</span>`}${insgesamt == null ? '' : ` <span class="ganz">${dauer(insgesamt)} insgesamt</span>`}`;
}
export const teilArbeit = (r, b) => arbeitText(teilZeit(r, b));

const wann = (um) => weckzeit(um).replace(/^heute /, '');
/** „fertig gegen 17:30"; reichen die Spannen des Rezepts um Stunden weiter, „fertig frühestens 17:30, spätestens 21:00". */
export const fertigText = ({ gegen, um, spaetestens }) => (spaetestens ? `fertig frühestens ${wann(um)}, spätestens ${wann(spaetestens)}` : `fertig ${gegen}`);
