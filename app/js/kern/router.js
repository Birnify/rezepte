// Hash → Ansicht und der Weg zurück. Die Tabelle wird beim Start übergeben; der Router selbst kennt keine Seite.
//
// Jeder Verlaufseintrag trägt in history.state seine Stelle `i` in dieser App-Sitzung und `von`, die Adresse davor.
// So weiß jede Seite, wohin „Zurück" führt, auch nach Neuladen. Dazu `bereich`: unter welchem Reiter man ist.
import { adressTeile } from '../adressen.js';

let routen = new Map();
let standard = null;
let reiter = [];
let letzter = null; // zuletzt gezeigter Eintrag: { i, hash, bereich }
let unterwegs = false;

/**
 * routen: Map von erstem Hash-Teil zu (restliche Teile) → [ansicht, werte, statt?, meldung?] oder null.
 * standard: [ansicht, werte] für alles Unbekannte. bereiche: die Reiter, der erste ist die Startseite.
 */
export function richteRoutenEin(tabelle) {
  routen = tabelle.routen;
  standard = tabelle.standard;
  reiter = tabelle.bereiche;
  window.addEventListener('popstate', () => { unterwegs = false; });
}

export const bereiche = () => reiter;

/**
 * [ansicht, werte, statt?, meldung?]: `statt` ist die Adresse der gezeigten Seite, wenn die verlangte es nicht (mehr) gibt,
 * `meldung` sagt es dem Leser.
 */
export function finde(hash) {
  const alle = adressTeile(hash);
  const [erster, ...rest] = alle;
  return routen.get(erster)?.(rest) || (alle.join('/') ? [...standard, reiter[0].adresse] : standard);
}

/**
 * Der Bereich einer Seite: Die Ansicht nennt ihn in `bereich` (Text oder Funktion der Werte). Nennt sie keinen, bleibt
 * der, aus dem man kommt (`vorher`; nach Neuladen ohne Merker: der erste).
 */
export function bereichVon(hash, vorher) {
  const [ansicht, werte] = finde(hash);
  const eigen = typeof ansicht.bereich === 'function' ? ansicht.bereich(...werte) : ansicht.bereich;
  return eigen || vorher || reiter[0].id;
}

/** Der Bereich der gezeigten Seite. */
export const aktiverBereich = () => history.state?.bereich || bereichVon(location.hash);

/** Die Adresse stillschweigend berichtigen, ohne neu zu zeichnen. */
export function berichtige(hash) {
  const stand = history.state;
  history.replaceState(stand && { ...stand, bereich: bereichVon(hash, stand.bereich) }, '', hash);
}

/** Wie die Seite hinter der Adresse heißt (`titel` der Ansicht). */
export function nameVon(hash) {
  const [ansicht, werte] = finde(hash);
  return ansicht.titel?.(...werte) || '';
}

/** Vor jedem Zeichnen: einen neuen Verlaufseintrag beschriften. Liefert Stelle, Adresse und ob er neu ist. */
export function erfasse() {
  const neu = history.state?.i == null;
  if (neu) {
    history.replaceState({ i: letzter ? letzter.i + 1 : 0, von: letzter ? letzter.hash : null, bereich: bereichVon(location.hash, letzter?.bereich) }, '');
  }
  letzter = { i: history.state.i, hash: location.hash, bereich: aktiverBereich() };
  return { ...letzter, neu };
}

/** Adresse des vorigen Eintrags; null, wenn die App auf dieser Seite begonnen hat. */
export const woher = () => history.state?.von ?? null;

/** Etwas am Verlaufseintrag dieser Seite ablegen: Es übersteht ein Neuladen, steht in keiner Adresse und geht mit `ersetze`. */
export const legeAb = (wert) => history.replaceState({ ...history.state, ablage: wert }, '');
export const abgelegt = () => history.state?.ablage ?? null;

export const gehe = (hash) => { location.hash = hash; };

/** Die Adresse tauschen, ohne einen Verlaufseintrag anzulegen. */
export function ersetze(hash) {
  const { i = 0, von = null } = history.state || {};
  history.replaceState({ i, von, bereich: bereichVon(hash, history.state?.bereich) }, '', hash);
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
