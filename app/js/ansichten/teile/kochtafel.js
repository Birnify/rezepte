// Kochmodus am Tablet: die Karte mit Satz und Knöpfen, daneben oder darunter die Ablage.
import { esc, fett } from '../../helfer.js';
import { kreuz, aktionsSymbol, liste as listeSymbol } from '../../ui/icons.js';
import {
  fortschritt, kopfZeichen, kopfGericht, laeuftBloecke, pausenHinweise, pausenDann, restAngabe, rueckText, umgerechnetZeile, gradFest, wechselBlock, farbBlock, mitUhr, kochKnoepfe, warnZeile, ofenZiel
} from './kochteile.js';
import { bandFoto, bandGericht } from './fotoband.js';
import { kochAblage } from './kochablage.js';
import { erstLesen } from '../../modell/gesehen.js';
import { OFFEN_LASSEN, weckerSatz } from './tonhinweis.js';

/**
 * Die Kartenaktion; ein Timer, bei dem man dabeibleibt, steht dagegen in der Ablage. Reicht quer der Platz nicht, rückt
 * „Noch nicht fertig" als `verschiebbar` in die Ablage (kochanzeige.js) und steht dort zweizeilig.
 */
const nebenKnopf = ({ neben }) => neben.filter((x) => !x.amSchritt).slice(0, 1)
  .map(({ art, text, bis }) => `<button type="button" class="tafelknopf neben-aktion${art === 'laenger' ? ' verschiebbar' : ''}" data-aktion="kochNeben" data-key="${art}"${erstLesen(art) ? ' data-erst-lesen' : ''}>`
    + `<span>${mitUhr(esc(text), bis).replace(' · ', '<span class="trenner"> · </span>')}</span></button>`).join('');

const hinweise = (texte, wecker) => texte.map((h) => `<p class="kochhinweis" lang="de">${gradFest(fett(h))}</p>`).join('')
  + (wecker ? `<p class="kochhinweis">${weckerSatz(wecker)}</p>` : '');

/** Satz mit Hinweisen; `zusatz` steht dazwischen. */
const satzFlaeche = (karte, name, zusatz = '') => `<div id="satzflaeche" class="satzflaeche" role="group" tabindex="-1" data-name="${esc(name)}" aria-label="${esc(name)}"><p id="satz" lang="de">${fett(karte.satz)}</p>`
  + `${zusatz}${warnZeile(karte.warnung, 'kochhinweis')}${hinweise(karte.hinweise, karte.wecker)}</div>`;

/** Der Satz der Pause und was danach kommt. */
function pausenFlaeche(pause) {
  const { wechsel, satz, uhrBis, ofen, zurueckgestellt, wecker } = pause;
  const dann = pausenDann(pause);
  const spaeter = zurueckgestellt.map((x) => `<p class="zurueckgestellt" lang="de">${esc(x.text)}</p>`).join('');
  return `${wechselBlock({ wechsel })}<div id="satzflaeche" class="satzflaeche" role="group" tabindex="-1" data-name="Pause" aria-label="Pause"><p id="satz" lang="de">${mitUhr(fett(satz), uhrBis)}</p>${laeuftBloecke(pause, 'ablagezeit')}${hinweise(pausenHinweise(pause, OFFEN_LASSEN), wecker)}`
    + `<div class="pausenteil">${ofenZiel(ofen?.ziel)}${dann ? farbBlock(dann.b, dann.titel, dann.satz.replaceAll('**', '')) : ''}${spaeter}</div></div>`;
}

/** So lange Wörter („Schokoladencreme") passen quer nicht neben Restzeit und Ende. */
const LANGES_WORT = /[^\s-]{14}/;

function kopf(r, bild, ziel) {
  const { karte, zaehler, rest } = bild;
  const { noch, fertig, lang } = restAngabe(rest);
  // Ein langes Wort im Namen, langes Ende oder langer Zähler („Nachsehen · 18 von 29 erledigt"): Wird es eng, steht die Restzeit darunter.
  return `<div class="tafelkopf${lang ? ' lang' : ''}${karte?.nachsehen || LANGES_WORT.test(karte?.sache.name) ? ' weit' : ''}">${bandFoto(bild)}
      <button type="button" class="rund" data-aktion="kochZu" aria-label="Schließen, zurück: ${esc(ziel)}">${kreuz}</button>
      ${kopfZeichen(bild)}
      <div class="spalte tafelname"><h1 id="kochname" lang="de">${karte ? esc(karte.sache.name) : 'Pause'}</h1>${kopfGericht(bild)}<span class="bandzeile">${bandGericht(r, bild)}<span id="kochzahl">${zaehler}</span></span></div>
      <div class="spalte tafelzeit"><b id="restfertig">${fertig}</b><span id="restnoch">${noch}</span></div>
      <button type="button" class="rund" data-aktion="folgeBlatt" data-key="ablauf" aria-label="Ablauf">${listeSymbol}</button></div>`;
}

function tafelKnopf({ text, symbol, symbolRechts, aktion, aus, klasse, label }) {
  const bild = symbol ? aktionsSymbol(symbol, !!klasse) : '';
  return `<button type="button" class="tafelknopf ${klasse}" data-aktion="${aktion}"${label ? ` aria-label="${label}"` : ''}${aus ? ' disabled' : ''}>`
    + `${symbolRechts ? '' : bild}<span>${esc(text)}</span>${symbolRechts ? bild : ''}</button>`;
}

const REST_LESEN = { text: 'Rest lesen', symbol: 'runter', aktion: 'restLesen', label: 'Rest lesen, Rest der Karte zeigen', klasse: 'rand restlesen' };

/** Nach dem Sprung in ein anderes Gericht ist „Fertig" hell: Wer nur nachsieht, schließt nicht versehentlich ab. */
function knoepfe(r, bild) {
  const { merke } = bild;
  const rueck = merke
    ? `<button type="button" class="tafelknopf rand" data-aktion="zurStelle">${aktionsSymbol('zurueck', true)}<span>${rueckText(r.id, merke)}</span></button>` : '';
  const [zurueck, haupt] = kochKnoepfe(bild);
  // Hier ist Platz für den Pfeil, am Telefon nicht.
  const pfeil = bild.haupt.art === 'schonWeiter' ? { symbol: 'weiter', symbolRechts: true } : {};
  const dunkel = haupt.haupt && !(merke && bild.haupt.art === 'fertig');
  return `<div class="tafelfuss">${rueck}${nebenKnopf(bild)}<div class="tafelpaar">`
    + `${tafelKnopf({ ...zurueck, klasse: '' })}${tafelKnopf({ ...haupt, ...pfeil, klasse: dunkel ? 'haupt' : 'rand' })}${tafelKnopf(REST_LESEN)}</div></div>`;
}

/** `ziel`: Name der Seite, zu der das Kreuz führt; `quer`: Ablage neben statt unter der Karte. */
export function kochTafel(r, bild, { ziel, quer }) {
  const { karte } = bild;
  // Der Wechselblock steht vor der Satzfläche, die den Fokus bekommt; deshalb nennt ihn ihr Name.
  const name = [bild.zaehler, karte?.wechsel?.titel].filter(Boolean).join('. ');
  const inhalt = karte ? wechselBlock(karte) + satzFlaeche(karte, name, umgerechnetZeile(r, 'umgerechnet')) : pausenFlaeche(bild.pause);
  const ablage = kochAblage(r, bild);
  return `<div class="kochtafel ${quer ? 'quer' : 'hoch'}"><div class="kochkarte">${kopf(r, bild, ziel)}
      ${fortschritt(bild)}${inhalt}${quer ? '' : ablage}${knoepfe(r, bild)}</div>${quer ? ablage : ''}</div>`;
}
