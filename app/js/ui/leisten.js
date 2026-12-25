// Die Leisten unten (Aktionsreihe, Reiter) und der Zurück-Knopf.
import { esc, anzahl } from '../helfer.js';
import { bandSymbol, pfeilLinks } from './icons.js';

export const zurueckKnopf = (ziel, text = 'Zurück', klasse = '') =>
  `<a class="rund ${klasse}" href="${ziel}" aria-label="${text}">${pfeilLinks}</a>`;

function eintrag({ text, symbol, href, aktion, haupt, extern, zusatz = '' }) {
  const klasse = `band-knopf${haupt ? ' haupt' : ''}`;
  const inhalt = `${bandSymbol(symbol, haupt)}${text}${zusatz}`;
  if (href) {
    const ziel = extern ? ' target="_blank" rel="noopener"' : '';
    return `<a class="${klasse}" href="${esc(href)}"${ziel}${aktion ? ` data-aktion="${aktion}"` : ''}>${inhalt}</a>`;
  }
  return `<button type="button" class="${klasse}" data-aktion="${aktion}">${inhalt}</button>`;
}

export const band = (eintraege) => `<div class="band">${eintraege.map(eintrag).join('')}</div>`;

const BEREICHE = [
  { symbol: 'rezepte', text: 'Rezepte', href: '#/' },
  { symbol: 'plan', text: 'Plan', href: '#/plan' },
  { symbol: 'einkauf', text: 'Einkauf', href: '#/einkauf', aktion: 'einkaufGeplant' }
];

const planMarke = (n) => `<span class="anzahl" aria-label="${anzahl(n, 'Gericht', 'Gerichte')} im Plan">${n}</span>`;

function reiterKnopf({ symbol, text, href, aktion }, aktiv, imPlan) {
  const an = symbol === aktiv;
  const hier = an ? ' aria-current="page"' : '';
  const tun = aktion ? ` data-aktion="${aktion}"` : '';
  const marke = symbol === 'plan' && imPlan ? planMarke(imPlan) : '';
  return `<a class="band-knopf${an ? ' haupt' : ''}"${hier} href="${href}"${tun}>${bandSymbol(symbol, an)}${text}${marke}</a>`;
}

/** Reiter der Hauptbereiche; imPlan ist die Zahl der Gerichte im Plan. */
export const reiter = (aktiv, imPlan) =>
  `<nav class="band" aria-label="Hauptbereiche">${BEREICHE.map((b) => reiterKnopf(b, aktiv, imPlan)).join('')}</nav>`;
