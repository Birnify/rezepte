import { esc, mengeText, zutatMenge } from './helfer.js';
import { bandSymbol, haken, pfeilLinks, pfeilRechts } from './icons.js';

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

/** Kopf- und Kartenbilder; fehlt das Foto, bleibt eine ruhige Fläche. */
export const foto = (r, klasse, zusatz = '') => (r.bild
  ? `<img class="${klasse}" src="${esc(r.bild)}" alt="" ${zusatz} data-ersatz>`
  : `<span class="${klasse} ohne-bild" aria-hidden="true"></span>`);

export const pfeil = `<span class="pfeil">${pfeilRechts}</span>`;

export const zurueckKnopf = (ziel, text = 'Zurück', klasse = '') =>
  `<a class="rund ${klasse}" href="${ziel}" aria-label="${text}">${pfeilLinks}</a>`;

function eintrag({ text, symbol, href, aktion, haupt, extern }) {
  const klasse = `band-knopf${haupt ? ' haupt' : ''}`;
  const inhalt = `${bandSymbol(symbol, haupt)}${text}`;
  if (href) {
    const ziel = extern ? ' target="_blank" rel="noopener"' : '';
    return `<a class="${klasse}" href="${esc(href)}"${ziel}${aktion ? ` data-aktion="${aktion}"` : ''}>${inhalt}</a>`;
  }
  return `<button type="button" class="${klasse}" data-aktion="${aktion}">${inhalt}</button>`;
}

export const band = (eintraege) => `<div class="band">${eintraege.map(eintrag).join('')}</div>`;

export const reiter = (aktiv) => `<nav class="band" aria-label="Hauptbereiche">${[
  ['rezepte', 'Rezepte', '#/'], ['plan', 'Plan', '#/plan'], ['einkauf', 'Einkauf', '#/einkauf']
].map(([s, text, href]) => `<a class="band-knopf${s === aktiv ? ' haupt' : ''}"${s === aktiv ? ' aria-current="page"' : ''} href="${href}"${s === 'einkauf' ? ' data-aktion="einkaufGeplant"' : ''}>${bandSymbol(s, s === aktiv)}${text}</a>`).join('')}</nav>`;

/** Zeile mit Häkchen. */
export function hakenZeile({ aktion, key, an, name, unter, rechts, vor = '', klasse = '', label }) {
  return `<label class="zeile ${klasse}">${vor}
    <input type="checkbox" class="cb" data-aktion="${aktion}" data-key="${esc(key)}"${an ? ' checked' : ''}${label ? ` aria-label="${esc(label)}"` : ''}>
    ${klasse.includes('haken-rechts') ? '' : `<span class="box" aria-hidden="true">${haken}</span>`}
    <span class="zeile-text"><span>${esc(name)}</span>${unter ? `<small>${esc(unter)}</small>` : ''}</span>
    ${rechts ? `<span class="menge">${esc(rechts)}</span>` : ''}
    ${klasse.includes('haken-rechts') ? `<span class="box" aria-hidden="true">${haken}</span>` : ''}</label>`;
}

export const zutatZeile = (x, faktor) =>
  `<div class="zeile"><span class="zeile-text"><span>${esc(x.name)}</span>${x.vorbereitung ? `<small>${esc(x.vorbereitung)}</small>` : ''}</span><span class="menge">${esc(mengeText(zutatMenge(x, faktor), x.einheit))}</span></div>`;

/** Bei anderer Portionszahl: Schritttexte und Gefäße werden nicht umgerechnet. */
export function mengenHinweis(r, faktor, klasse = 'neben') {
  if (faktor === 1) return '';
  const n = r.portionen === 1 ? '1 Portion' : `${r.portionen} Portionen`;
  return `<p class="${klasse}">Mengen im Text gelten für ${n}.${faktor >= 2 ? ' Topf- und Pfannengröße prüfen.' : ''}</p>`;
}

let uhr;
export function hinweis(text) {
  const el = document.getElementById('hinweis');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(uhr);
  uhr = setTimeout(() => { el.hidden = true; }, 3000);
}
