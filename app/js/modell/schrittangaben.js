// Was ein Schritt außer seinem Satz sagt: Warnung, Fertig-Zeichen, Lagerzeile und Zeitspanne (konzept-verbesserung.md 1.1 und
// 1.8). Die Zeilen tragen Fettung als **…** und sind für die eingestellten Portionen umgerechnet.
import { faktor, gerichtVon } from './rezepte.js';
import { satzUmgerechnet } from './schrittzutaten.js';

const umgerechnet = (r, b, text) => { const x = gerichtVon(r, b); return text ? satzUmgerechnet(text, b, faktor(x), x.portionen) : null; };
const zeilen = (...liste) => liste.filter(Boolean);

/** Der Satz eines Schritts. */
export const schrittSatz = (r, b, s) => umgerechnet(r, b, s.text);
/** Warnung oder „dabei …". */
export const hinweisZeile = (r, b, s) => umgerechnet(r, b, s.hinweis);
/** „Fertig, wenn der Sellerie weich ist." Im Rezept steht nur der Nebensatz. */
export const fertigZeile = (r, b, s) => (s?.fertig ? `**Fertig, wenn** ${umgerechnet(r, b, s.fertig)}.` : null);
/** Dasselbe auf der Karte danach: „Vorher: fertig, wenn der Sellerie weich ist." */
export const vorherZeile = (r, b, s) => (s?.fertig ? `**Vorher:** fertig, wenn ${umgerechnet(r, b, s.fertig)}.` : null);
/** „Aufbewahren: Kühlschrank · abgedeckt". Ohne Lagerort ist `vorab.hinweis` eine Angabe für den Plan und steht nicht auf der Karte. */
export const lagerZeile = (b) => (b.vorab?.lagerung ? `**Aufbewahren:** ${zeilen(b.vorab.lagerung, b.vorab.hinweis).join(' · ')}` : null);

/** Wer nach der Wartezeit dieses Schritts nachsieht: das Fertig-Zeichen (sonst der Hinweis) und am Ende des Teils die Lagerzeile. */
export const nachsehZeilen = (r, b, s, mitLager = true) => (s ? zeilen(
  fertigZeile(r, b, s) ?? hinweisZeile(r, b, s), mitLager && s === b.schritte.at(-1) && lagerZeile(b)
) : []);

const MINUTEN = [[/^sek/i, 1 / 60], [/^min/i, 1], [/^(std|stunde)/i, 60], [/^tag/i, 1440]];
/**
 * Das obere Ende der Zeitspanne, auf deren unteres der Timer gestellt ist: „**20–30 Minuten**" mit `timer` 20 ergibt 30, sonst
 * null. Kein Feld von Hand: werkzeug/bauen.mjs trägt es als `timerBis` in daten.json ein.
 */
export function timerBis({ text, timer }) {
  if (!timer) return null;
  for (const [, a, b, einheit] of text.replaceAll('**', '').matchAll(/(\d+(?:,\d+)?)\s*[–-]\s*(\d+(?:,\d+)?)\s*(Sek|Min|Std|Stunde|Tag)/gi)) {
    const je = MINUTEN.find(([muster]) => muster.test(einheit))[1];
    const [von, bis] = [a, b].map((x) => Number(x.replace(',', '.')) * je);
    if (Math.abs(von - timer) < 0.01 && bis > von) return bis;
  }
  return null;
}
