// Zahlen in Rezepttexten, die zu keiner Zutat gehören (konzept-verbesserung.md 4.2): `{120}` wächst mit den Portionen,
// `{=2}` bleibt stehen. Jeder gezeigte, durchsuchte oder gebaute Text geht hier oder durch `satzUmgerechnet`.
// Dazu die Beugung: aus „2 Kugeln" wird „1 Kugel".
import { skaliere, mengeText } from '../helfer.js';

/** Einzahl und Mehrzahl; das zweite Wort steht auch hinter einer Null oder einem Bereich. */
const MEHRZAHL = [['Zweig', 'Zweige'], ['Zehe', 'Zehen'], ['Scheibe', 'Scheiben'], ['Blatt', 'Blätter'], ['Prise', 'Prisen'],
  ['Dose', 'Dosen'], ['Ei', 'Eier'], ['Tomate', 'Tomaten'], ['Orange', 'Orangen'], ['Zitrone', 'Zitronen'],
  ['Zwiebel', 'Zwiebeln'], ['Schalotte', 'Schalotten'], ['Karotte', 'Karotten'], ['Gurke', 'Gurken'],
  ['Portion', 'Portionen'], ['Stück', 'Stücke'], ['Kugel', 'Kugeln'], ['Platte', 'Platten'], ['Teigling', 'Teiglinge'],
  ['Schale', 'Schalen'], ['Abschnitt', 'Abschnitte'], ['Bogen', 'Bögen'], ['Umdrehung', 'Umdrehungen'], ['Ring', 'Ringe'],
  ['Dessertring', 'Dessertringe'], ['Schlauchstück', 'Schlauchstücke'], ['Handtuch', 'Handtücher'], ['Bahn', 'Bahnen'],
  ['Roulade', 'Rouladen'], ['Fladen', 'Fladen'], ['Form', 'Formen'], ['Glas', 'Gläser']];
/** Dritter Fall der Mehrzahl: „auf 2 Tellern". Nur für die Einzahl. */
const DRITTER_FALL = [['Teller', 'Tellern'], ['Förmchen', 'Förmchen'], ['Stück', 'Stücken'], ['Riegel', 'Riegeln']];
/** Männliche Hauptwörter, vor denen ein Beiwort steht: „in 2 tiefe Teller" → „in 1 tiefen Teller". */
const MAENNLICH = ['Teller', 'Riegel', 'Ring', 'Bogen', 'Abschnitt', 'Teigling', 'Knödel', 'Würfel', 'Pfannkuchen', 'Fladen'];

/** Einzahl oder Mehrzahl eines Zähl- oder Hauptworts passend zur Zahl. */
export function beuge(wort, n) {
  for (const [eins, viele] of MEHRZAHL) {
    if (n > 1 && wort === eins) return viele;
    if (n > 0 && n <= 1 && wort === viele) return eins;
  }
  return n > 0 && n <= 1 ? DRITTER_FALL.find(([, viele]) => viele === wort)?.[0] ?? wort : wort;
}

/** „2 Zweige", „1,5 kg", „2–3 EL"; fallen beide Enden zusammen, steht eine Zahl da. */
export function mengeSpanne(zahlen, einheit) {
  const e = beuge(einheit || '', zahlen.at(-1));
  const texte = zahlen.map((n) => mengeText(n, e));
  if (texte.length === 1 || texte[0] === texte[1]) return texte[0];
  const [a, b] = texte.map((t) => t.split(' '));
  return a[1] === b[1] ? `${a[0]}–${texte[1]}` : `${texte[0]}–${texte[1]}`;
}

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
