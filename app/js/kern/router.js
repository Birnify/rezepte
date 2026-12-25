// Hash → Ansicht. Die Tabelle wird beim Start übergeben; der Router selbst kennt keine Ansicht.
let routen = new Map();
let standard = null;

/**
 * routen: Map von erstem Hash-Teil zu (restliche Teile) → [ansicht, werte] oder null.
 * standard: [ansicht, werte] für alles Unbekannte.
 */
export function richteRoutenEin(tabelle) {
  routen = tabelle.routen;
  standard = tabelle.standard;
}

const entschluesselt = (teil) => {
  try { return decodeURIComponent(teil); } catch { return teil; }
};

export function finde(hash) {
  const [bereich, ...rest] = hash.replace(/^#\/?/, '').split('/').map(entschluesselt);
  return routen.get(bereich)?.(rest) || standard;
}

export const gehe = (hash) => { location.hash = hash; };
