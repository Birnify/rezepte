// Die untere Zone (Aktionsreihe, Reiter, Kapsel „Weiterkochen") und die Zurück-Knöpfe.
import { esc } from '../helfer.js';
import { nameVon, woher } from '../kern/router.js';
import { reiterSymbol, aktionsSymbol, pfeilLinks, kreuz, teilenSymbol } from './icons.js';

/** Wie die Seite heißt, zu der „Zurück" führt. */
export const herkunftName = (rueckfall) => nameVon(woher() ?? rueckfall);

const herkunftVerweis = (rueckfall, klasse, inhalt) => `<a class="${klasse}" href="${esc(rueckfall)}" data-aktion="herkunft" `
  + `aria-label="Zurück: ${esc(herkunftName(rueckfall))}">${inhalt}</a>`;

/** Nur der Pfeil, für Flächen über Fotos. `rueckfall` ist die Elternseite, falls die App hier begonnen hat. */
export const zurueckKnopf = (rueckfall, klasse = '') => herkunftVerweis(rueckfall, `rund ${klasse}`, pfeilLinks);

/** Kopfzeile mit Pfeil und Zielname. */
export const zurueckZeile = (rueckfall, rechts = '') => `<div class="kopfzeile">`
  + `${herkunftVerweis(rueckfall, 'zurueck', `${pfeilLinks}<span>${esc(herkunftName(rueckfall))}</span>`)}${rechts}</div>`;

/** Runder Knopf „Teilen"; die Aktion `teilen` liefert die Ansicht. */
export const teilenKnopf = (name, klasse = '') => `<button type="button" class="rund teilenknopf ${klasse}" data-aktion="teilen" `
  + `aria-label="${esc(name)} teilen">${teilenSymbol}</button>`;

/**
 * Eine Aktion: { text, symbol?, symbolRechts?, href | aktion, haupt, kurz, label, aus, extern, ersetzen }.
 * `kurz` steht statt `text`, wenn der Platz nicht reicht; `symbolRechts`: das Symbol steht hinter dem Text.
 */
function aktionsKnopf({ text, kurz, label, symbol, symbolRechts, href, aktion, haupt, extern, ersetzen, aus }) {
  const klasse = `aktion${haupt ? ' haupt' : ''}${kurz ? ' lang-oder-kurz' : ''}`;
  const wort = kurz ? `<span class="wort-lang">${esc(text)}</span><span class="wort-kurz">${esc(kurz)}</span>` : `<span>${esc(text)}</span>`;
  const name = label ? ` aria-label="${esc(label)}"` : '';
  const bild = symbol ? aktionsSymbol(symbol, haupt) : '';
  const inhalt = symbolRechts ? `${wort}${bild}` : `${bild}${wort}`;
  const tun = aktion ? ` data-aktion="${aktion}"` : '';
  if (href && !aus) {
    const ziel = `${extern ? ' target="_blank" rel="noopener"' : ''}${ersetzen ? ' data-ersetzen' : ''}`;
    return `<a class="${klasse}" href="${esc(href)}"${ziel}${tun}${name}>${inhalt}</a>`;
  }
  return `<button type="button" class="${klasse}"${tun}${name}${aus ? ' disabled' : ''}>${inhalt}</button>`;
}

/** Zahl am Reiter; `marke` = { zahl, text }. */
const markeHtml = ({ zahl, text }) => `<span class="anzahl" aria-label="${text}">${zahl}</span>`;

function reiterKnopf({ id, name, symbol, adresse, marke }, aktiv) {
  const an = id === aktiv;
  return `<a class="reiter-knopf"${an ? ' aria-current="page"' : ''} href="${adresse}" data-aktion="bereich">`
    + `${reiterSymbol(symbol, an)}<span>${name}</span>${marke?.zahl ? markeHtml(marke) : ''}</a>`;
}

/** Die Aktionsreihe; `art` 'schritte' macht alle Knöpfe gleich breit und höher. */
export const aktionsReihe = (aktionen, art = '') => `<div class="aktionen ${art}">${aktionen.map(aktionsKnopf).join('')}</div>`;

/** Aktionsreihe über den Reitern. `reiter` ({ aktiv, orte }) fehlt im Kochablauf. */
export function untereLeiste({ aktionen = [], reiter }) {
  const reihe = aktionen.length ? aktionsReihe(aktionen) : '';
  const orte = reiter
    ? `<nav class="reiter" aria-label="Hauptbereiche">${reiter.orte.map((o) => reiterKnopf(o, reiter.aktiv)).join('')}</nav>`
    : '';
  return reihe + orte;
}

/** Schmale Kapsel zum laufenden Kochen; das Kreuz verwirft es. */
export const weiterKapsel = ({ titel, stelle, href, key }) => `<div class="weiterkapsel">`
  + `<a href="${esc(href)}" aria-label="Weiterkochen: ${esc(titel)}, ${esc(stelle)}"><span class="weiter-wort">Weiterkochen ·</span><span class="weiter-titel">${esc(titel)}</span><span>· ${esc(stelle)}</span></a>`
  + `<button type="button" data-aktion="weiterWeg" data-key="${esc(key)}" aria-label="Weiterkochen verwerfen">${kreuz}</button></div>`;
