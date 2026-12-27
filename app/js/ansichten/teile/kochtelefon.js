// Kochmodus am Telefon: eine Karte, darunter Leisten, Kapseln und die zwei Knöpfe.
import { esc, anzahl } from '../../helfer.js';
import { punkt, pfeil } from '../../ui/bausteine.js';
import { aktionsReihe } from '../../ui/leisten.js';
import { liste as listeSymbol, uhr } from '../../ui/icons.js';
import {
  fortschritt, restAngabe, rueckText, umgerechnetZeile, mitUhr, zeit, wechselBlock, satzFlaeche, pausenFlaeche, kochKnoepfe,
  nebenKnoepfe, timerZeile
} from './kochteile.js';

const titel = ({ karte, zaehler }) => `<div class="titelzeile">${karte ? punkt(karte.b, 56) : `<span class="pausenpunkt">${uhr}</span>`}`
  + `<div class="spalte"><h1 class="kochname" id="kochname">${karte ? esc(karte.b.name) : 'Pause'}</h1><span id="kochzahl">${zaehler}</span></div></div>`;

function restZeile(rest) {
  const { noch, fertig } = restAngabe(rest);
  return `<p class="restzeit"><span id="restnoch">${noch}</span><span id="restfertig">${fertig}</span></p>`;
}

/** Nach dem Sprung zum Timer eines anderen Gerichts: ein Tipp führt an die verlassene Stelle. */
const rueckZeile = (rid, merke) => (merke
  ? `<button type="button" class="rueckzeile" data-aktion="zurStelle">${rueckText(rid, merke)}</button>` : '');

const mengenZeilen = (zutaten) => zutaten.map((x) => `<p>${x.text ? `<b>${esc(x.text)}</b>` : ''}<span>${esc(x.name)}</span></p>`).join('');

/** Die Zutaten des Schritts mit Mengen; wird es eng, klappt `passeSchriftAn` sie zu einer Zeile ein (Klasse `zu`). */
function satzZutaten({ zutaten }) {
  if (!zutaten.length) return '';
  return `<div class="satzzutaten" id="satzzutaten">${mengenZeilen(zutaten)}`
    + `<button type="button" data-aktion="folgeBlatt" data-key="zutaten"><span>${anzahl(zutaten.length, 'Zutat', 'Zutaten')}</span>${pfeil}</button></div>`;
}

/** Timer, bei dem man dabeibleibt: starten oder beenden auf der Karte. Der Warteschritt startet mit dem Hauptknopf. */
function timerKnopf({ timer }) {
  if (!timer || timer.frei) return '';
  if (timer.zustand === 'laeuft') {
    const text = mitUhr('Timer beenden · läuft noch 0:00', timer.ende);
    return `<button type="button" class="timerknopf" data-aktion="timerEnde">${uhr}<span>${text}</span></button>`;
  }
  return timer.startbar
    ? `<button type="button" class="timerknopf" data-aktion="timerStart">${uhr}Timer ${timer.dauer}</button>` : '';
}

function schrittInhalt(r, karte) {
  return `${umgerechnetZeile(r, 'neben')}${wechselBlock(karte)}${satzFlaeche(karte)}${satzZutaten(karte)}${timerKnopf(karte)}`;
}

function pausenInhalt(pause) {
  const zutaten = pause.dann?.zutaten || [];
  const bereitlegen = zutaten.length ? `<h2 class="kleintitel">Dafür bereitlegen</h2><div class="satzzutaten">${mengenZeilen(zutaten)}</div>` : '';
  const wartet = pause.ausserdem.length
    ? `<h2 class="kleintitel">${pause.dann ? 'Außerdem wartet' : 'Wartet noch'}</h2><div class="karte">${pause.ausserdem.map(timerZeile).join('')}</div>` : '';
  return pausenFlaeche(pause, bereitlegen + wartet);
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

export function kochTelefon(r, bild, kreuzKnopf) {
  return `<div class="kochmodus">
      <div class="kochkopf">${kreuzKnopf}<button type="button" class="rund" data-aktion="folgeBlatt" data-key="zutaten" aria-label="Zutaten und Ablauf">${listeSymbol}</button></div>
      <div class="kochinhalt">${titel(bild)}${rueckZeile(r.id, bild.merke)}${fortschritt(bild)}${restZeile(bild.rest)}
        ${bild.karte ? schrittInhalt(r, bild.karte) : pausenInhalt(bild.pause)}</div>
      <div class="kochfuss">${bild.leisten.length ? `<div class="ablaufleisten">${bild.leisten.map(ablaufLeiste).join('')}</div>` : ''}${nebenKnoepfe(bild, 'nebenkapsel')}${kapselZeile(bild.kapseln)}
        ${aktionsReihe(kochKnoepfe(bild), 'schritte')}</div></div>`;
}
