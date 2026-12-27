// Wiederverwendbare HTML-Bausteine ohne Fachlogik.
import { esc, mengeText, zutatMenge, tagKurz, wochentag, alsDatum, portionenText } from '../helfer.js';
import { haken, pfeilRechts } from './icons.js';

/** Foto mit Farbring; ohne Foto Kreis in der Farbe mit Anfangsbuchstabe. */
export function punkt(b, groesse = 48, ring = 'ring') {
  const stil = `--g:${groesse}px;--farbe:${esc(b.farbe || '#6E7480')}`;
  const klasse = `punkt ${ring}`;
  if (b.bild) return `<img class="${klasse}" style="${stil}" src="${esc(b.bild)}" alt="" data-buchstabe="${esc(b.name[0])}">`;
  return ersatz(klasse, stil, b.name[0]);
}

export function ersatz(klasse, stil, buchstabe) {
  const m = /--farbe:#([0-9a-f]{6})/i.exec(stil);
  const [r, g, bl] = m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : [0, 0, 0];
  const hell = 0.299 * r + 0.587 * g + 0.114 * bl > 160;
  return `<span class="${klasse} buchstabe${hell ? ' hell' : ''}" style="${stil}" aria-hidden="true">${esc(buchstabe)}</span>`;
}

/** Für das error-Ereignis eines Bildes, das nicht lädt. */
export function ersetzeFehlendesFoto(ereignis) {
  const img = ereignis.target;
  if (img.tagName !== 'IMG') return;
  if (img.dataset.buchstabe) img.outerHTML = ersatz(img.className, img.getAttribute('style'), img.dataset.buchstabe);
  else if ('ersatz' in img.dataset) img.outerHTML = `<span class="${img.className} ohne-bild" aria-hidden="true"></span>`;
}

/** Kopf- und Kartenbilder; fehlt das Foto, bleibt eine ruhige Fläche. */
export const foto = (r, klasse, zusatz = '') => (r.bild
  ? `<img class="${klasse}" src="${esc(r.bild)}" alt="" ${zusatz} data-ersatz>`
  : `<span class="${klasse} ohne-bild" aria-hidden="true"></span>`);

export const pfeil = `<span class="pfeil">${pfeilRechts}</span>`;

const kaestchen = (aktion, key, an, zusatz = '') =>
  `<input type="checkbox" class="cb" data-aktion="${aktion}" data-key="${esc(key)}"${an ? ' checked' : ''}${zusatz}>`;

/** Kästchen rechts in Zeilen, die selbst woandershin führen; `gross`: 64 px Trefferfläche. */
export const hakenKnopf = ({ aktion, key, an, label, gross }) => `<label class="haken-knopf${gross ? ' gross' : ''}">
  ${kaestchen(aktion, key, an, ` aria-label="${esc(label)}"`)}
  <span class="box" aria-hidden="true">${haken}</span></label>`;

/** Zeile mit Häkchen. */
export function hakenZeile({ aktion, key, an, name, unter, rechts }) {
  return `<label class="zeile">
    ${kaestchen(aktion, key, an)}
    <span class="box" aria-hidden="true">${haken}</span>
    <span class="zeile-text"><span>${esc(name)}</span>${unter ? `<small>${esc(unter)}</small>` : ''}</span>
    ${rechts ? `<span class="menge">${esc(rechts)}</span>` : ''}</label>`;
}

/** Zeile mit Foto; das Häkchen steht rechts. */
export function fotoHakenZeile({ aktion, key, an, r, name, unter }) {
  return `<label class="zeile gross-zeile">${foto(r, 'zeilenbild', 'width="48" height="48"')}
        <span class="zeile-text"><b>${esc(name)}</b><small>${unter}</small></span>
        ${kaestchen(aktion, key, an)}
        <span class="box" aria-hidden="true">${haken}</span></label>`;
}

/** Ein Teil zum Wählen: Foto mit Farbring und runder Haken rechts. `b`: { name, farbe, bild }. */
export function teilHakenZeile({ aktion, key, an, b, unter }) {
  return `<label class="zeile gross-zeile teilzeile">${punkt(b)}
        <span class="zeile-text"><b>${esc(b.name)}</b><small>${esc(unter)}</small></span>
        ${kaestchen(aktion, key, an)}
        <span class="box kreis" aria-hidden="true">${haken}</span></label>`;
}

export function zutatZeile(x, faktor) {
  const vorbereitung = x.vorbereitung ? `<small>${esc(x.vorbereitung)}</small>` : '';
  return `<div class="zeile"><span class="zeile-text"><span>${esc(x.name)}</span>${vorbereitung}</span>`
    + `<span class="menge">${esc(mengeText(zutatMenge(x, faktor), x.einheit))}</span></div>`;
}

/** Bei anderer Portionszahl: Schritttexte und Gefäße werden nicht umgerechnet. */
export function mengenHinweis(r, faktor, klasse = 'neben') {
  if (faktor === 1) return '';
  return `<p class="${klasse}">Mengen im Text gelten für ${portionenText(r.portionen)}.${faktor >= 2 ? ' Topf- und Pfannengröße prüfen.' : ''}</p>`;
}

/** Ein Tag in Wochenleiste oder Datumsauswahl. */
export function tagKnopf(iso, an, aktion, inhalt = '') {
  return `<button type="button" class="tag" data-aktion="${aktion}" data-key="${iso}" aria-pressed="${an}" aria-label="${tagKurz(iso)}">
  <span class="klein">${wochentag(iso)}</span><b>${alsDatum(iso).getDate()}</b>${inhalt}</button>`;
}

/** Blatt von unten; ein Tipp daneben löst die Aktion `blattZu` aus. */
export const bogen = (name, inhalt, klasse = 'bogen') => `<div class="abdeckung" data-aktion="blattZu"></div>
  <div class="${klasse}" role="dialog" aria-modal="true" aria-label="${esc(name)}" tabindex="-1">`
  + `${klasse === 'bogen' ? '<span class="griff" aria-hidden="true"></span>' : ''}${inhalt}</div>`;

/** Derselbe Hinweis in Plan und Einkauf. */
export const LEERER_PLAN = 'Noch nichts geplant. Öffne ein Rezept und tippe auf „Einplanen".';
