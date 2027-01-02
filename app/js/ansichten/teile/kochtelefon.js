// Kochmodus am Telefon: Kopf, Balken, Restzeit, die Karte und der Fuß mit Timern, Kartenaktion und den zwei Knöpfen
// (Aufbau und Maße: konzept-verbesserung.md 1.1, entwurf-vorschau/V-A01 bis V-A60). Was bei wenig Platz weicht, steuert
// `data-stufe` an `.kochmodus`; gewählt wird sie in kochanzeige.js.
import { esc, fett, portionenText } from '../../helfer.js';
import { erstLesen } from '../../modell/gesehen.js';
import { andereZahl, portionen } from '../../modell/rezepte.js';
import { kartenAktion } from '../../modell/kochfuss.js';
import { pfeil } from '../../ui/bausteine.js';
import { liste as listeSymbol, uhr, aktionsSymbol } from '../../ui/icons.js';
import {
  fortschritt, kopfZeichen, kopfGericht, laeuftBloecke, pausenHinweise, pausenDann, restAngabe, rueckText, schrittTitel, gradFest, restHtml, mitUhr, wechselBlock, farbBlock, kochKnoepfe, warnZeile, ofenZiel, zweckText
} from './kochteile.js';
import { bandFoto, bandGericht } from './fotoband.js';
import { fussTimer } from './fusstimer.js';
import { OFFEN_LASSEN, weckerSatz } from './tonhinweis.js';

/**
 * Ein Kopf für alle Fassungen: mit Fotoband, zwei Zeilen oder eine; welche, entscheidet app.css nach Band und Stufe. Eine andere Portionszahl
 * steht hier, solange sie nicht über den Mengen des Schritts steht: Sie weicht nie ganz.
 */
function kopf(r, bild, kreuzKnopf, zahl) {
  const { art, karte, zaehler, zaehlerKurz } = bild;
  return `<div class="kochkopf">${bandFoto(bild)}${kreuzKnopf}
    ${kopfZeichen(bild)}
    <h1 id="kochname" lang="de">${karte ? esc(karte.sache.name) : 'Pause'}</h1>${kopfGericht(bild)}
    <button type="button" class="kochzahl" data-aktion="folgeBlatt" data-key="ablauf" aria-label="${[zaehler, zahl].filter(Boolean).join(', ')}, Ablauf öffnen">`
    + `<span class="kochstand"><span class="bandzeile">${bandGericht(r, bild)}<span id="kochzahl"><span>${zaehler}</span><span>${zaehlerKurz}</span></span></span>${zahl ? `<span class="kochportionen">${zahl}</span>` : ''}</span>${pfeil}</button>
    <button type="button" class="rund" data-aktion="folgeBlatt" ${art === 'gang' ? 'data-key="ablauf" aria-label="Ablauf"' : 'data-key="zutaten" aria-label="Zutaten und Ablauf"'}>${listeSymbol}</button></div>`;
}

function restZeile(rest) {
  const { noch, fertig, lang } = restAngabe(rest);
  return `<p class="restzeit${lang ? ' lang' : ''}"><span id="restnoch">${restHtml(noch)}</span><span id="restfertig">${restHtml(fertig)}</span></p>`;
}

/** Nach dem Sprung zum Timer eines anderen Gerichts: ein Tipp führt an die verlassene Stelle. */
const rueckZeile = (rid, merke) => (merke
  ? `<button type="button" class="rueckzeile" data-aktion="zurStelle">${rueckText(rid, merke)}</button>` : '');

/** Mengen als Zeilen und als Fließzeile; zu sehen ist je nach Stufe eine davon. Ausgelassen wird nie etwas. */
function mengen(zutaten, titel = '') {
  if (!zutaten.length) return '';
  const menge = (x) => (x.text ? `<b>${esc(x.text)}</b>` : '');
  const zeilen = zutaten.map((x) => `<p>${menge(x)}<span>${esc(x.name)}${zweckText(x)}</span></p>`).join('');
  const fluss = zutaten.map((x) => `<span>${menge(x)}${x.text ? '&nbsp;' : ''}${esc(x.name)}${zweckText(x)}</span>`).join(' · ');
  return `<div class="mengen">${titel}${zeilen}</div><p class="mengenfluss">${fluss}</p>`;
}

/** Alles, was man vor dem Handeln wissen muss, in einem Block. Die Reihenfolge bestimmt das Modell. */
const hinweisBlock = (hinweise, wecker, warnung) => (hinweise.length || wecker || warnung ? `<div class="hinweisblock">${warnZeile(warnung)}${hinweise
  .map((h) => `<p lang="de">${gradFest(fett(h))}</p>`).join('')}${wecker ? `<p>${weckerSatz(wecker)}</p>` : ''}</div>` : '');

/** Gesperrt, bis die Karte gelesen ist; der Grund steht dann im Knopf. */
const LESEZEILE = `<span class="erst-lesen">${aktionsSymbol('runter', true)}erst Rest lesen</span>`;

/**
 * Eine Kartenaktion („Noch nicht fertig · 5 Min. länger", „Timer beenden …", „Timer 8 Min. starten"): im Fuß über Zurück und Weiter,
 * `inKarte` unter den Mengen, wenn dort schon eine wichtigere steht.
 */
function aktionsKnopf({ art, text, bis }, inKarte) {
  const lesen = erstLesen(art);
  return `<button type="button" class="breitknopf${inKarte ? ' karten' : ''}" data-aktion="kochNeben" data-key="${art}"${lesen ? ' data-erst-lesen' : ''}>`
    + `<span>${inKarte && art !== 'ohneTimer' ? uhr : ''}<span>${mitUhr(esc(text), bis)}</span></span>${lesen ? LESEZEILE : ''}</button>`;
}

const schrittInhalt = (r, { karte, gericht }, verdraengt) => `${wechselBlock(karte, gericht)}<div class="satzteil"><p id="satz" lang="de">${fett(karte.satz)}</p>`
  + `${hinweisBlock(karte.hinweise, karte.wecker, karte.warnung)}</div>${mengen(karte.zutaten, andereZahl(r) ? `<h2 class="kleintitel schritttitel">${schrittTitel(r)}</h2>` : '')}${verdraengt.map((x) => aktionsKnopf(x, true)).join('')}`;

function pausenInhalt(pause) {
  const { wechsel, satz, uhrBis, ofen, zurueckgestellt, wecker } = pause;
  const dann = pausenDann(pause);
  const spaeter = zurueckgestellt.map((x) => `<p class="zurueckgestellt" lang="de">${esc(x.text)}</p>`).join('');
  const bereitlegen = dann?.zutaten.length ? `<div><h2 class="kleintitel">Dafür bereitlegen</h2>${mengen(dann.zutaten)}</div>` : '';
  return `${wechselBlock({ wechsel })}<div class="satzteil"><p id="satz" lang="de">${mitUhr(fett(satz), uhrBis)}</p>${laeuftBloecke(pause, 'timerzeit', true)}${hinweisBlock(pausenHinweise(pause, OFFEN_LASSEN), wecker)}</div>${ofenZiel(ofen?.ziel)}`
    + `${dann ? farbBlock(dann.b, dann.titel, dann.satz.replaceAll('**', '')) : ''}${spaeter}${bereitlegen}`;
}

function schrittKnopf({ text, kurz, eng, symbol, symbolRechts, aktion, haupt, aus, label, klasse = '' }) {
  const bild = symbol ? aktionsSymbol(symbol, haupt) : '';
  const wort = eng ? `<span class="weit">${esc(kurz || text)}</span><span class="eng">${esc(eng)}</span>` : `<span>${esc(kurz || text)}</span>`;
  return `<button type="button" class="schrittknopf ${klasse}${haupt ? ' haupt' : ''}" data-aktion="${aktion}"${label ? ` aria-label="${label}"` : ''}${aus ? ' disabled' : ''}>`
    + `${symbolRechts ? '' : bild}${wort}${symbolRechts ? bild : ''}</button>`;
}

const REST_LESEN = { text: 'Rest lesen', symbol: 'runter', aktion: 'restLesen', label: 'Rest lesen, Rest des Schritts zeigen', klasse: 'restlesen' };

/** Rechts stehen zwei Knöpfe am selben Platz; `ungelesen` an `.kochmodus` (lesestand.js) entscheidet, welcher zu sehen ist. */
function knopfpaar(bild) {
  const [zurueck, haupt] = kochKnoepfe(bild);
  return `<div class="schrittpaar">${schrittKnopf(zurueck)}${schrittKnopf(haupt)}${schrittKnopf(REST_LESEN)}</div>`;
}

export function kochTelefon(r, bild, kreuzKnopf) {
  const { fuss, karte: verdraengt } = kartenAktion(bild.neben);
  return `<div class="kochmodus" data-stufe="0">${kopf(r, bild, kreuzKnopf, andereZahl(r) ? portionenText(portionen(r)) : '')}${fortschritt(bild)}${restZeile(bild.rest)}${rueckZeile(r.id, bild.merke)}
      <div class="kochkarte-rolle" id="kochkarte" role="group" tabindex="-1" data-name="${bild.zaehler}" aria-label="${bild.zaehler}">
        <div class="kochkarte-innen">${bild.karte ? schrittInhalt(r, bild, verdraengt) : pausenInhalt(bild.pause)}</div></div>
      <div class="kochfuss">${fussTimer(bild.ton || bild.timerZeile)}${fuss ? aktionsKnopf(fuss, false) : ''}${knopfpaar(bild)}</div></div>`;
}
