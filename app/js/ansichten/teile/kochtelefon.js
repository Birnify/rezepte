// Kochmodus am Telefon: Kopf, Balken, Restzeit, die Karte und der Fuß mit Timern, Kartenaktion und den zwei Knöpfen
// (Aufbau und Maße: konzept-verbesserung.md 1.1, entwurf-vorschau/V-A01 bis V-A60). Was bei wenig Platz weicht, steuert
// `data-stufe` an `.kochmodus`; gewählt wird sie in kochanzeige.js.
import { esc, fett, anzahl } from '../../helfer.js';
import { erstLesen } from '../../modell/gesehen.js';
import { punkt, pfeil } from '../../ui/bausteine.js';
import { liste as listeSymbol, uhr, aktionsSymbol } from '../../ui/icons.js';
import {
  fortschritt, restAngabe, rueckText, umgerechnetZeile, mitUhr, zeit, wechselBlock, farbBlock, kochKnoepfe, timerZeile
} from './kochteile.js';

/** Ein Kopf für beide Fassungen, zwei Zeilen oder eine; welche, entscheidet app.css nach der Stufe. */
const kopf = ({ karte, zaehler, zaehlerKurz }, kreuzKnopf) => `<div class="kochkopf">${kreuzKnopf}
    ${karte ? punkt(karte.b, 56) : `<span class="pausenpunkt">${uhr}</span>`}
    <h1 id="kochname" lang="de">${karte ? esc(karte.b.name) : 'Pause'}</h1>
    <button type="button" class="kochzahl" data-aktion="folgeBlatt" data-key="ablauf" aria-label="${zaehler}, Ablauf öffnen">`
    + `<span id="kochzahl"><span>${zaehler}</span><span>${zaehlerKurz}</span></span>${pfeil}</button>
    <button type="button" class="rund" data-aktion="folgeBlatt" data-key="zutaten" aria-label="Zutaten und Ablauf">${listeSymbol}</button></div>`;

function restZeile(rest) {
  const { noch, fertig } = restAngabe(rest);
  return `<p class="restzeit"><span id="restnoch">${noch}</span><span id="restfertig">${fertig}</span></p>`;
}

/** Nach dem Sprung zum Timer eines anderen Gerichts: ein Tipp führt an die verlassene Stelle. */
const rueckZeile = (rid, merke) => (merke
  ? `<button type="button" class="rueckzeile" data-aktion="zurStelle">${rueckText(rid, merke)}</button>` : '');

/** Mengen als Zeilen und als Fließzeile; zu sehen ist je nach Stufe eine davon. Ausgelassen wird nie etwas. */
function mengen(zutaten) {
  if (!zutaten.length) return '';
  const menge = (x) => (x.text ? `<b>${esc(x.text)}</b>` : '');
  const zeilen = zutaten.map((x) => `<p>${menge(x)}<span>${esc(x.name)}</span></p>`).join('');
  const fluss = zutaten.map((x) => `<span>${menge(x)}${x.text ? '&nbsp;' : ''}${esc(x.name)}</span>`).join(' · ');
  return `<div class="mengen">${zeilen}</div><p class="mengenfluss">${fluss}</p>`;
}

/** Alles, was man vor dem Handeln wissen muss, in einem Block. Die Reihenfolge bestimmt das Modell. */
const hinweisBlock = (hinweise) => (hinweise.length ? `<div class="hinweisblock">${hinweise
  .map((h) => `<p lang="de">${esc(h).replace(/^(Fertig, wenn|Vorher prüfen:|Aufbewahren:)/, '<b>$1</b>').replace(/(\d) °C/g, '$1&nbsp;°C')}</p>`).join('')}</div>` : '');

/** Gesperrt, bis die Karte gelesen ist; der Grund steht dann im Knopf. */
const LESEZEILE = `<span class="erst-lesen">${aktionsSymbol('runter', true)}erst Rest lesen</span>`;

/** Timer, bei dem man dabeibleibt: starten oder beenden auf der Karte. Der Warteschritt startet mit dem Hauptknopf. */
function timerKnopf({ timer }) {
  if (!timer || timer.frei) return '';
  if (timer.zustand === 'laeuft') {
    const text = mitUhr('Timer beenden · läuft noch 0:00', timer.ende);
    return `<button type="button" class="breitknopf karten" data-aktion="timerEnde"><span>${uhr}<span>${text}</span></span></button>`;
  }
  return timer.startbar
    ? `<button type="button" class="breitknopf karten" data-aktion="timerStart" data-erst-lesen><span>${uhr}Timer ${timer.dauer}</span>${LESEZEILE}</button>` : '';
}

const schrittInhalt = (r, karte) => `${wechselBlock(karte)}<div class="satzteil"><p id="satz" lang="de">${fett(karte.satz)}</p>`
  + `${umgerechnetZeile(r, 'umgerechnet')}${hinweisBlock(karte.hinweise)}</div>${mengen(karte.zutaten)}${timerKnopf(karte)}`;

function pausenInhalt({ satz, weiterUm, bereit, dann, zurueckgestellt, ausserdem }) {
  const spaeter = zurueckgestellt.map((x) => `<p class="zurueckgestellt" lang="de">${esc(x.text)}</p>`).join('');
  const bereitlegen = dann?.zutaten.length ? `<div><h2 class="kleintitel">Dafür bereitlegen</h2>${mengen(dann.zutaten)}</div>` : '';
  const wartet = ausserdem.length
    ? `<div><h2 class="kleintitel">${dann ? 'Außerdem wartet' : 'Wartet noch'}</h2><div class="karte">${ausserdem.map(timerZeile).join('')}</div></div>` : '';
  return `<div class="satzteil"><p id="satz" lang="de">${mitUhr(fett(satz), bereit ? null : weiterUm)}</p></div>`
    + `${dann ? farbBlock(dann.b, dann.titel, dann.satz.replaceAll('**', '')) : ''}${spaeter}${bereitlegen}${wartet}`;
}

/** Abgelaufen, während man etwas anderes tut: Ein Tipp holt den Teil vor, „Ton aus" stellt nur das Läuten ab. */
function ablaufLeiste(t) {
  const name = esc(t.name);
  const aus = t.tonAus ? `<button type="button" class="tonaus" data-aktion="tonAus" data-key="${esc(t.id)}" aria-label="${name}: Ton aus">Ton aus</button>` : '';
  return `<div class="ablaufleiste"><button type="button" class="sprungflaeche" data-aktion="timerSprung" data-key="${esc(t.id)}" aria-label="${name}: Timer abgelaufen, zum Teil"></button>
      ${punkt(t.b, 40, 'weiss')}<span class="ablauftext"><b lang="de">${name}</b>`
    + `<span class="ablaufseit">${t.zustand ? `<span>${esc(t.zustand)}</span>` : ''}<span class="ablaufzeitpunkt">abgelaufen ${zeit(t)}</span></span></span>${aus}</div>`;
}

/** Der dringendste Timer als Kapsel, die übrigen hinter „+n". */
function kapselZeile(kapseln) {
  if (!kapseln.length) return '';
  const [t] = kapseln;
  const mehr = kapseln.length > 1
    ? `<button type="button" class="kapsel mehr" data-aktion="timerBlatt" aria-label="${anzahl(kapseln.length - 1, 'weiterer Timer', 'weitere Timer')}">+${kapseln.length - 1}</button>` : '';
  return `<div class="kochkapseln"><button type="button" class="kapsel" data-aktion="timerSprung" data-key="${esc(t.id)}" data-name="${esc(t.id)}">
      ${punkt(t.b, 36, 'weiss')}<span class="kapsel-name">${esc(t.name)}</span>${zeit(t, 'kapsel-zeit')}</button>${mehr}</div>`;
}

/** Die Kartenaktion über Zurück und Weiter („Noch nicht fertig · 5 Min. länger", „Timer beenden …", „Rückgängig"). */
const kartenAktion = ({ art, text, bis }) => `<button type="button" class="breitknopf" data-aktion="kochNeben" data-key="${art}"${erstLesen(art) ? ' data-erst-lesen' : ''}>`
  + `<span>${mitUhr(esc(text), bis)}</span>${erstLesen(art) ? LESEZEILE : ''}</button>`;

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
  const leisten = bild.leisten.length ? `<div class="ablaufleisten">${bild.leisten.map(ablaufLeiste).join('')}</div>` : '';
  return `<div class="kochmodus" data-stufe="0">${kopf(bild, kreuzKnopf)}${fortschritt(bild)}${restZeile(bild.rest)}${rueckZeile(r.id, bild.merke)}
      <div class="kochkarte-rolle" id="kochkarte" role="group" tabindex="-1" data-name="${bild.zaehler}" aria-label="${bild.zaehler}">
        <div class="kochkarte-innen">${bild.karte ? schrittInhalt(r, bild.karte) : pausenInhalt(bild.pause)}</div></div>
      <div class="kochfuss">${leisten}${kapselZeile(bild.kapseln)}${bild.neben.map(kartenAktion).join('')}${knopfpaar(bild)}</div></div>`;
}
