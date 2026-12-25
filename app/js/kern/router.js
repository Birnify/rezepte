// Hash → Ansicht und der Weg zurück. Die Tabelle wird beim Start übergeben; der Router selbst kennt keine Ansicht.
//
// Jeder Verlaufseintrag trägt in history.state seine Stelle `i` in dieser App-Sitzung und `von`, die Adresse davor.
// So weiß jede Seite, wohin „Zurück" führt, auch nach Neuladen.
let routen = new Map();
let standard = null;
let letzter = null; // zuletzt gezeigter Eintrag: { i, hash }
let unterwegs = false;

/**
 * routen: Map von erstem Hash-Teil zu (restliche Teile) → [ansicht, werte] oder null.
 * standard: [ansicht, werte] für alles Unbekannte.
 */
export function richteRoutenEin(tabelle) {
  routen = tabelle.routen;
  standard = tabelle.standard;
  window.addEventListener('popstate', () => { unterwegs = false; });
}

const entschluesselt = (teil) => {
  try { return decodeURIComponent(teil); } catch { return teil; }
};

/** Die Teile einer Adresse, z. B. ['kochen', 'huhn', 'jus']. */
export const teile = (hash) => hash.replace(/^#\/?/, '').split('/').map(entschluesselt);

export function finde(hash) {
  const [bereich, ...rest] = teile(hash);
  return routen.get(bereich)?.(rest) || standard;
}

/** Wie die Seite hinter der Adresse heißt (`titel` der Ansicht). */
export function nameVon(hash) {
  const [ansicht, werte] = finde(hash);
  return ansicht.titel?.(...werte) || '';
}

/** Vor jedem Zeichnen: einen neuen Verlaufseintrag beschriften. Liefert Stelle, Adresse und ob er neu ist. */
export function erfasse() {
  const neu = history.state?.i == null;
  if (neu) history.replaceState({ i: letzter ? letzter.i + 1 : 0, von: letzter ? letzter.hash : null }, '');
  letzter = { i: history.state.i, hash: location.hash };
  return { ...letzter, neu };
}

/** Adresse des vorigen Eintrags; null, wenn die App auf dieser Seite begonnen hat. */
export const woher = () => history.state?.von ?? null;

export const gehe = (hash) => { location.hash = hash; };

/** Die Adresse tauschen, ohne einen Verlaufseintrag anzulegen. */
export function ersetze(hash) {
  const { i = 0, von = null } = history.state || {};
  history.replaceState({ i, von }, '', hash);
  window.dispatchEvent(new Event('neuzeichnen'));
}

/** Einen Schritt zurück; hat die App auf dieser Seite begonnen, zur Elternseite. */
export function zurueck(rueckfall) {
  if (unterwegs) return;
  if (!(history.state?.i > 0)) { ersetze(rueckfall); return; }
  unterwegs = true;
  setTimeout(() => { unterwegs = false; }, 1000);
  history.back();
}

/** Die Seite hat sich erledigt: nach `hash`, ohne sie oder eine Doppelung im Verlauf zu lassen. */
export const verlasse = (hash) => (woher() === hash ? zurueck(hash) : ersetze(hash));
