// Meldungen: eine zur Zeit, fest am oberen Fensterrand, ohne Zeitgrenze (Regeln: kern/meldung.js). Liegt ein modales Blatt
// offen, steht die Meldung darin. Vorgelesen wird sie einmal, über `#hinweis`; die sichtbare Karte ist keine Live-Region.
import { neuZeichnen } from '../kern/buehne.js';
import { sicher, lesung } from '../kern/einstieg.js';
import { Veraltet, handlungen } from '../kern/zustand.js';
import { neueMeldung, gilt, neueHandlung } from '../kern/meldung.js';
import { kreuz } from './icons.js';

let da = null; // die gezeigte Meldung: { text, knopf, href, tun, karte, … }

const lage = () => ({ ort: location.hash, stand: handlungen() });

function element(name, klasse, eltern) {
  const el = document.createElement(name);
  el.className = klasse;
  eltern.append(el);
  return el;
}

/** Der getippte Knopf verschwindet: Der Fokus geht an die Überschrift der Seite oder ins Blatt, nicht verloren. */
function gibFokusAb() {
  const ziel = document.querySelector('#blatt [role="dialog"]') || document.querySelector('#ansicht h1');
  if (!ziel || (document.activeElement && document.activeElement !== document.body)) return;
  ziel.tabIndex = -1;
  ziel.focus({ preventScroll: true });
}

function schliesse() {
  da = null;
  zeigeMeldung();
}

function baueKarte({ text, knopf, href, tun }) {
  const karte = document.createElement('div');
  karte.className = `meldungskarte${knopf ? ' mitknopf' : ''}${knopf?.length > 12 ? ' langerknopf' : ''}`;
  element('span', 'meldungstext', karte).textContent = text;
  if (knopf) {
    const k = element(href ? 'a' : 'button', 'meldungsknopf', karte);
    if (href) k.href = href; else k.type = 'button';
    k.textContent = knopf;
    k.addEventListener('click', () => { schliesse(); sicher(() => tun?.()); gibFokusAb(); });
  }
  const zu = element('button', 'meldungzu', karte);
  zu.type = 'button';
  zu.setAttribute('aria-label', 'Meldung schließen');
  zu.innerHTML = kreuz;
  zu.addEventListener('click', () => { schliesse(); gibFokusAb(); });
  return karte;
}

/** Die Karte an ihren Platz stellen: ins offene modale Blatt, sonst an den oberen Rand. */
function zeigeMeldung() {
  const oben = document.getElementById('meldung');
  const imBlatt = document.querySelector('#blatt [data-meldung]');
  const platz = imBlatt || oben;
  for (const el of [oben, imBlatt]) if (el && (el !== platz || !da)) el.replaceChildren();
  if (da && da.karte.parentNode !== platz) platz.replaceChildren(da.karte);
  oben.hidden = !da || platz !== oben;
  document.documentElement.style.setProperty('--meldung-h', `${oben.hidden ? 0 : oben.offsetHeight + 8}px`);
}

/** Nach jedem Zeichnen: Gilt die Meldung noch, und ist ihr Platz noch da? */
/** Schließt die Meldung, die gerade steht: wenn das, was sie sagt, nicht mehr stimmt. */
export const schliesseMeldung = () => { if (da) schliesse(); };

export function pruefeMeldung() {
  if (!da) return;
  const weiter = gilt(da, lage());
  if (!weiter) document.getElementById('hinweis').textContent = '';
  da = weiter;
  zeigeMeldung();
}

/** Nur vorlesen. Leeren und neu setzen: Auch derselbe Satz wird noch einmal vorgelesen. */
export function sage(text) {
  const ansage = document.getElementById('hinweis');
  ansage.textContent = '';
  ansage.textContent = text;
}

/**
 * Eine Meldung zeigen; sie ersetzt die vorige. Mit Knopf (`tun`) oder Verweis (`href`); `nurHier`: nie auf einer anderen
 * Seite. Liefert sie, für `istGezeigt`. Gleich nach `sageVoll` bleibt dessen Meldung stehen.
 */
export function hinweis(text, { knopf, href, tun, nurHier } = {}) {
  if (da?.voll && !da.vorbei && geradeGemeldet()) return null;
  da = neueMeldung({ text, karte: baueKarte({ text, knopf, href, tun }) }, { ...lage(), nurHier });
  const { um } = da;
  sage(text);
  zeigeMeldung();
  return um;
}

const VOLL = 'Nicht gespeichert: Der Speicher des Geräts ist voll.';
/**
 * Das Speichern ging nicht. Kommt nach allem, was die Handlung selbst meldet („Im Plan"), und ersetzt es: Es stimmt nicht. Steht es
 * schon da, wird es nicht noch einmal vorgelesen.
 */
export function sageVoll() {
  queueMicrotask(() => {
    if (da?.voll) { da = { ...da, um: Date.now(), vorbei: false }; return; }
    hinweis(VOLL);
    da = { ...da, voll: true };
  });
}

/** Steht diese Meldung noch da? `um` hat `hinweis` geliefert. */
export const istGezeigt = (um) => da?.um === um;
/** Ist gerade eben etwas gemeldet worden? Dann geht eine Meldung der Route nicht darüber. */
export const geradeGemeldet = () => !!da && Date.now() - da.um < 1500;

/**
 * Meldung mit „Rückgängig": `zuruecknehmen` stellt den alten Stand her, danach wird neu gezeichnet. Hat inzwischen ein
 * anderes Fenster etwas geändert, passt das Gemerkte nicht mehr zum Stand: Dann wird nichts zurückgenommen. Liefert
 * `zuruecknehmen` false, ging es nicht mehr, und das wird gesagt.
 */
export function mitRueckgaengig(text, zuruecknehmen) {
  const war = lesung();
  return hinweis(text, {
    knopf: 'Rückgängig',
    tun: () => {
      if (lesung() !== war) throw new Veraltet('„Rückgängig" gehört zu einem älteren Stand.');
      if (zuruecknehmen() === false) hinweis('Seitdem wurde etwas geändert. Rückgängig geht nicht mehr.');
      neuZeichnen();
    }
  });
}

/** Bei jedem Tipp, bevor er wirkt. Ein Tipp ins Leere ist keine Handlung. */
export function beiTipp(ereignis) {
  if (da && ereignis.target.closest('a, button, input, label, [data-aktion]')) da = neueHandlung(da);
}

/** Escape schließt erst das Blatt, dann die Meldung. */
export function schliesseMeldungMitEscape(ereignis) {
  if (ereignis.key === 'Escape' && da && !ereignis.defaultPrevented) { schliesse(); gibFokusAb(); }
}
