// Zeichnet Ansicht, Leiste und Blatt und verteilt Ereignisse auf Aktionen, Wahlen und Eingaben.
import { finde } from './router.js';
import { schliesseMitEscape } from './blatt.js';

const el = (id) => document.getElementById(id);
const globaleAktionen = new Map();
const nachlaeufer = [];
let route = null;
let ansicht = null;
let bild = null;

/** Aktion, die in jeder Ansicht gilt. Liefert sie true, wird neu gezeichnet. */
export const registriereAktion = (name, tun) => { globaleAktionen.set(name, tun); };
/** Läuft nach jedem Zeichnen, noch vor dem danach() der Ansicht. */
export const nachDemZeichnen = (tun) => { nachlaeufer.push(tun); };

/** Damit der Tastaturfokus das Neuzeichnen derselben Seite übersteht. */
function stelleFokusHer({ aktion, key }) {
  const schluessel = key ? `[data-key="${CSS.escape(key)}"]` : '';
  document.querySelector(`[data-aktion="${aktion}"]${schluessel}`)?.focus({ preventScroll: true });
}

function zeichne() {
  const [neu, werte] = finde(location.hash);
  const gewechselt = route !== location.hash;
  const rolle = gewechselt ? 0 : window.scrollY;
  const fokus = !gewechselt && document.activeElement?.dataset;
  if (ansicht && ansicht !== neu) ansicht.verlassen?.();
  ansicht = neu;
  route = location.hash;
  bild = neu.zeichne(...werte);
  document.body.dataset.ansicht = neu.vollbild ? 'kochen' : 'seite';
  el('ansicht').innerHTML = bild.html;
  el('leiste').innerHTML = bild.leiste || '';
  el('blatt').innerHTML = bild.blatt || '';
  window.scrollTo(0, rolle);
  nachlaeufer.forEach((tun) => tun());
  bild.danach?.();
  if (fokus?.aktion) stelleFokusHer(fokus);
}

/** Nach Änderungen außerhalb einer Ansichts-Aktion (Wischen, Rückgängig). */
export const neuZeichnen = () => window.dispatchEvent(new Event('neuzeichnen'));

/** Im Sekundentakt: nur Ansichten mit `takt` zeichnen sich neu. */
export const takten = () => { if (ansicht?.takt) zeichne(); };

async function ausfuehren(ziel) {
  const name = ziel.dataset.aktion;
  const tun = globaleAktionen.get(name) || ansicht.aktionen?.[name] || bild.aktionen?.[name];
  if (tun && (await tun(ziel)) === true) zeichne();
}

function beiKlick(ereignis) {
  const ziel = ereignis.target.closest('[data-aktion]');
  if (ziel && ziel.type !== 'checkbox') ausfuehren(ziel);
}

function beiAenderung(ereignis) {
  const ziel = ereignis.target;
  if (ziel.type === 'checkbox' && ziel.dataset.aktion) ausfuehren(ziel);
  else if (ziel.dataset.wahl && bild.wahlen?.[ziel.dataset.wahl]?.(ziel)) zeichne();
}

export function verteileEreignisse() {
  document.addEventListener('click', beiKlick);
  document.addEventListener('change', beiAenderung);
  document.addEventListener('input', (e) => ansicht.eingaben?.[e.target.dataset.eingabe]?.(e.target));
  window.addEventListener('keydown', schliesseMitEscape);
}

/** Erst aufrufen, wenn die Daten geladen sind. */
export function starteBuehne() {
  window.addEventListener('hashchange', zeichne);
  window.addEventListener('neuzeichnen', zeichne);
  zeichne();
}
