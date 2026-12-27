// Arbeit und Dauer in Worten (konzept-verbesserung.md 6.2; Maße: entwurf-vorschau V-C11 bis V-C20).
import { dauer, esc } from '../../helfer.js';
import { weckzeit } from '../../modell/kochen.js';
import { teilZeit } from '../../modell/tagesrechnung.js';

/**
 * „25 Min. Arbeit · 2 Std. 30 Min. insgesamt · dann 6 Std. kühlen", umbrochen wird hinter dem Punkt; ohne Wartezeit nur „25 Min.".
 * Reicht ein Tag über 24 Stunden, „… Arbeit · läuft bis Do 10:55". `stark`: die Arbeit halbfett.
 */
export function arbeitText({ arbeit, insgesamt, laeuftBis, danach }, stark = false) {
  const weiter = [
    laeuftBis ? `läuft bis ${laeuftBis}` : insgesamt != null && `${dauer(insgesamt)} insgesamt`,
    danach?.tun && `dann ${dauer(danach.minuten)} ${danach.tun}`
  ].filter(Boolean);
  const vorn = weiter.length ? `${dauer(arbeit)} Arbeit` : dauer(arbeit);
  return [vorn, ...weiter].map((x, i, alle) => {
    const text = i < alle.length - 1 ? `${x} ·` : x;
    return stark && !i ? `<b class="ganz">${text}</b>` : `<span class="ganz">${text}</span>`;
  }).join(' ');
}
export const teilArbeit = (r, b) => arbeitText(teilZeit(r, b));

const wann = (um) => weckzeit(um).replace(/^heute /, '');
/** „fertig gegen 17:30"; reichen die Spannen des Rezepts um Stunden weiter, „fertig frühestens 17:30, spätestens 21:00". */
export const fertigText = ({ gegen, um, spaetestens }) => (spaetestens ? `fertig frühestens ${wann(um)}, spätestens ${wann(spaetestens)}` : `fertig ${gegen}`);

/** Die Fläche „Anfangen um 16:20 / Vorschlag, mit 15 Min. Puffer." auf der Tageskarte; `name`: wovon die Rede ist, wenn an dem Tag mehrmals gegessen wird. */
export const anfangFlaeche = ({ text, unter }, name = '') => `<div class="anfangflaeche"><b>${esc(text)}</b><small>${esc(name ? `${name}: ${unter[0].toLowerCase()}${unter.slice(1)}` : unter)}</small></div>`;
