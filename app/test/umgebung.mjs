// Gemeinsame Vorbereitung für die Tests unter Node: ES-Module ohne package.json und ein Speicher im Arbeitsspeicher.
import { register } from 'node:module';

register(`data:text/javascript,${encodeURIComponent(`export function load(url, kontext, weiter) {
  return weiter(url, url.includes('/app/js/') ? { ...kontext, format: 'module' } : kontext);
}`)}`);

export const speicher = {};
globalThis.localStorage = {
  getItem: (k) => speicher[k] ?? null,
  setItem: (k, w) => { speicher[k] = String(w); }
};

/** Schritte mit IDs versehen („s01", „s02" …). */
export const mitIds = (schritte) => schritte.map((s, i) => ({ id: `s${String(i + 1).padStart(2, '0')}`, ...s }));

/** Kleines Rezept mit drei Bausteinen (3 Tage vorher, Vortag, am Tag). */
export const probeRezept = (id) => ({ id, titel: id, portionen: 2, bausteine: [
  { id: 'jus', name: 'Jus', vorab: { tage: 3 }, zutaten: [], schritte: [] },
  { id: 'teig', name: 'Teig', vorab: { tage: 1 }, zutaten: [], schritte: [] },
  { id: 'teller', name: 'Teller', vorab: { tage: 0 }, zutaten: [], schritte: [] }
] });
