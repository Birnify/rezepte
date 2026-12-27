// Kochmodus am Tablet: die Karte mit Satz und Knöpfen, daneben oder darunter die Ablage.
import { esc, fett } from '../../helfer.js';
import { punkt } from '../../ui/bausteine.js';
import { kreuz, uhr, aktionsSymbol, liste as listeSymbol } from '../../ui/icons.js';
import {
  fortschritt, restAngabe, rueckText, umgerechnetZeile, wechselBlock, farbBlock, mitUhr, kochKnoepfe, nebenKnoepfe
} from './kochteile.js';
import { kochAblage } from './kochablage.js';

/** Satz mit Hinweisen; `zusatz` steht dazwischen. */
const satzFlaeche = (karte, zusatz = '') => `<div id="satzflaeche" class="satzflaeche"><p id="satz" lang="de">${fett(karte.satz)}</p>`
  + `${zusatz}${karte.hinweise.map((h) => `<p class="kochhinweis" lang="de">${esc(h)}</p>`).join('')}</div>`;

/** Der Satz der Pause und was danach kommt. */
function pausenFlaeche({ satz, weiterUm, bereit, dann, zurueckgestellt }) {
  const spaeter = zurueckgestellt.map((x) => `<p class="zurueckgestellt" lang="de">${esc(x.text)}</p>`).join('');
  return `<div id="satzflaeche" class="satzflaeche"><p id="satz" lang="de">${mitUhr(fett(satz), bereit ? null : weiterUm)}</p>`
    + `<div class="pausenteil">${dann ? farbBlock(dann.b, dann.titel, dann.satz.replaceAll('**', '')) : ''}${spaeter}</div></div>`;
}

function kopf({ karte, zaehler, rest }, ziel) {
  const { noch, fertig, lang } = restAngabe(rest);
  // Langes Ende oder langer Zähler („Nachsehen · 18 von 29 erledigt"): Wird es eng, steht die Restzeit darunter.
  return `<div class="tafelkopf${lang ? ' lang' : ''}${karte?.nachsehen ? ' weit' : ''}">
      <button type="button" class="rund" data-aktion="kochZu" aria-label="Schließen, zurück: ${esc(ziel)}">${kreuz}</button>
      ${karte ? punkt(karte.b, 56) : `<span class="pausenpunkt">${uhr}</span>`}
      <div class="spalte tafelname"><h1 id="kochname" lang="de">${karte ? esc(karte.b.name) : 'Pause'}</h1><span id="kochzahl">${zaehler}</span></div>
      <div class="spalte tafelzeit"><b id="restfertig">${fertig}</b><span id="restnoch">${noch}</span></div>
      <button type="button" class="rund" data-aktion="folgeBlatt" data-key="ablauf" aria-label="Ablauf">${listeSymbol}</button></div>`;
}

function tafelKnopf({ text, symbol, symbolRechts, aktion, aus, klasse }) {
  const bild = symbol ? aktionsSymbol(symbol, !!klasse) : '';
  return `<button type="button" class="tafelknopf ${klasse}" data-aktion="${aktion}"${aus ? ' disabled' : ''}>`
    + `${symbolRechts ? '' : bild}<span>${esc(text)}</span>${symbolRechts ? bild : ''}</button>`;
}

/** Nach dem Sprung in ein anderes Gericht ist „Fertig" hell: Wer nur nachsieht, schließt nicht versehentlich ab. */
function knoepfe(r, bild) {
  const { merke } = bild;
  const rueck = merke
    ? `<button type="button" class="tafelknopf rand" data-aktion="zurStelle">${aktionsSymbol('zurueck', true)}<span>${rueckText(r.id, merke)}</span></button>` : '';
  const [zurueck, haupt] = kochKnoepfe(bild);
  // Hier ist Platz für den Pfeil, am Telefon nicht.
  const pfeil = bild.haupt.art === 'schonWeiter' ? { symbol: 'weiter', symbolRechts: true } : {};
  const dunkel = haupt.haupt && !(merke && bild.haupt.art === 'fertig');
  return `<div class="tafelfuss">${rueck}${nebenKnoepfe(bild, 'tafelknopf')}<div class="tafelpaar">`
    + `${tafelKnopf({ ...zurueck, klasse: '' })}${tafelKnopf({ ...haupt, ...pfeil, klasse: dunkel ? 'haupt' : 'rand' })}</div></div>`;
}

/** `ziel`: Name der Seite, zu der das Kreuz führt; `quer`: Ablage neben statt unter der Karte. */
export function kochTafel(r, bild, { ziel, quer }) {
  const { karte } = bild;
  const inhalt = karte ? wechselBlock(karte) + satzFlaeche(karte, umgerechnetZeile(r, 'umgerechnet')) : pausenFlaeche(bild.pause);
  const ablage = kochAblage(r, bild);
  return `<div class="kochtafel ${quer ? 'quer' : 'hoch'}"><div class="kochkarte">${kopf(bild, ziel)}
      ${fortschritt(bild)}${inhalt}${quer ? '' : ablage}${knoepfe(r, bild)}</div>${quer ? ablage : ''}</div>`;
}
