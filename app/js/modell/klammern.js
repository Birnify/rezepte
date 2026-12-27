// Zahlen in Rezepttexten, die zu keiner Zutat gehören (konzept-verbesserung.md 4.2): `{120}` wächst mit den Portionen,
// `{=2}` bleibt stehen. Jeder gezeigte, durchsuchte oder gebaute Text geht hier oder durch `satzUmgerechnet`.
import { skaliere } from '../helfer.js';
import { beuge, mengeSpanne } from './beugung.js';

/** Männliche Hauptwörter, vor denen ein Beiwort steht: „in 2 tiefe Teller" → „in 1 tiefen Teller". */
const MAENNLICH = ['Teller', 'Riegel', 'Ring', 'Bogen', 'Abschnitt', 'Teigling', 'Knödel', 'Würfel', 'Pfannkuchen', 'Fladen'];

/** Der Text, wie er bei der Portionszahl des Rezepts dasteht: `{120}` wird 120, `{=2}` wird 2. */
export const ohneKlammern = (text) => text.replace(/\{=?([^{}]*)\}/g, '$1');

/** Gleich lang, aber ohne Klammern und Zahlen darin: Die Stellen im Text bleiben, wo sie sind. */
export const maskiere = (text) => text.replace(/\{[^{}]*\}/g, (m) => '_'.repeat(m.length));

// Hinter der Zahl: die Einheit, sonst höchstens ein Beiwort und das Hauptwort. Dazwischen darf Fettung enden.
const WAECHST = /\{(\d+(?:,\d+)?)(?:\s*[–-]\s*(\d+(?:,\d+)?))?\}(?:(\s*)(kg|g|ml|l|EL|TL|Prisen?)(?!\p{L})|(\**\s+)(\p{Ll}+e\s+)?(\p{Lu}\p{L}+))?/gu;

/** Der Text mit aufgelösten Klammern. Mit Einheit wird gerundet wie bei Zutaten, ohne auf ganze Stück aufgerundet. */
export function loeseKlammern(text, faktor = 1) {
  if (!text || !text.includes('{')) return text;
  if (faktor === 1) return ohneKlammern(text);
  return ohneKlammern(text.replace(WAECHST, (roh, a, b, abstand, einheit, luecke = '', beiwort = '', wort = '') => {
    const zahlen = [a, b].filter(Boolean).map((x) => Number(x.replace(',', '.')));
    if (einheit) return mengeSpanne(zahlen.map((n) => skaliere(n, faktor, einheit)), einheit);
    const ganze = zahlen.map((n) => Math.max(1, Math.ceil(n * faktor - 1e-9)));
    const gebeugt = beuge(wort, ganze.at(-1));
    const eins = ganze.at(-1) === 1 && MAENNLICH.includes(gebeugt);
    return `${mengeSpanne(ganze)}${luecke}${eins ? beiwort.replace(/e(\s+)$/, 'en$1') : beiwort}${gebeugt}`;
  }));
}
