// Die eine Timerzeile im Fuß des Kochmodus am Telefon (Maße: entwurf-vorschau/V-A32): der dringendste laufende Timer, die
// rote Ablaufzeile oder ihre quittierte Fassung. Was sie zeigt, sagt `timerZeile` in modell/kochfuss.js. Ist der Ton gesperrt,
// steht dort stattdessen die Ton-Zeile (`tonZeile` in modell/unterezeile.js).
import { esc } from '../../helfer.js';
import { punkt } from '../../ui/bausteine.js';
import { weitereTimer } from '../../modell/kochfuss.js';
import { zeilenSymbol } from '../../ui/icons.js';
import { zeit } from './kochteile.js';

const sprung = (t) => `data-aktion="timerSprung" data-key="${esc(t.id)}"`;
/** Name mit Restzeit in Minuten; `kapselName` im Takt (teile/timer.js) schreibt ihn, `dazu` steht dahinter. */
const name = (t, dazu) => `data-name="${esc(t.id)}" data-namezusatz=", ${dazu}"`;
const wort = (text) => `<span class="fusswort">${text}</span>`;

const laufend = ({ timer: t, weitere }) => `<div class="fusstimer"><button type="button" class="laufkapsel" ${sprung(t)} ${name(t, 'Schritt ansehen')}>
      ${punkt(t.b, 40)}<span class="laufkapselname" lang="de">${esc(t.name)}</span>${zeit(t)}</button>
    ${weitere ? `<button type="button" class="laufkapsel mehr" data-aktion="timerBlatt" aria-label="${weitereTimer(weitere)}">+${weitere}</button>` : ''}</div>`;

/** Links zum Teil, bei mehreren ins Blatt „Läuft gerade". */
const ziel = ({ zahl, timer }) => (zahl > 1 ? 'data-aktion="timerBlatt"' : sprung(timer));

/** Name und „abgelaufen" oben, Zeit unten; gekürzt wird höchstens der Name. */
function abgelaufenText({ kopf, zahl, zusatz, laufen, timer }) {
  const oben = zahl > 1 ? `<b>${kopf}</b>${laufen ? wort(`· ${laufen}`) : ''}` : `<b class="kuerzbar" lang="de">${esc(kopf)}</b>${wort('abgelaufen')}`;
  const daneben = zahl > 1 ? `<span class="kuerzbar" lang="de">${esc(zusatz)}</span>` : laufen ? wort(laufen) : '';
  return `<span class="fussoben">${oben}</span><span class="fussunten${zahl > 1 ? ' mitname' : ''}">${zeit(timer)}${daneben}</span>`;
}

/**
 * Rot, solange es läutet; dieselbe Zeile im Kochmodus und überall sonst (unterezeile.js). `links`: Attribute des linken
 * Knopfs, null: Er führt nirgendwohin; `aus`: die Aktion von „Ton aus".
 */
export function laeutzeile(zeile, links = ziel(zeile), aus = 'tonAus') {
  const text = abgelaufenText(zeile);
  return `<div class="laeutzeile" role="group" aria-label="Timer abgelaufen">${links == null ? `<div class="fusslinks">${text}</div>`
    : `<button type="button" class="fusslinks" ${links} aria-label="${esc(zeile.name)}">${text}</button>`}
      <button type="button" class="tonaus" data-aktion="${aus}" aria-label="${zeile.tonName}"><span>Ton aus</span></button></div>`;
}

/** Hülle um einen abgelaufenen, stummen Timer: Er lässt sich nach links wegwischen (`wischbar` hängt die Ansicht an). */
export const wegwischbar = (id, zeile) => `<div class="wisch timerwisch" data-timerweg="${esc(id)}"><span class="wisch-flaeche" aria-hidden="true">Entfernen</span>${zeile}</div>`;

/** Nach „Ton aus": roter Rand, bis der Teil dran war; daneben der nächste laufende Timer mit Zeit. */
function quittiert(zeile) {
  const { zahl, kopf, zusatz, timer, daneben: t, weitere } = zeile;
  const unten = zahl > 1 ? `<span class="fussunten mitname">${zeit(timer)}<span class="kuerzbar" lang="de">${esc(zusatz)}</span></span>`
    : `${wort('abgelaufen')}${zeit(timer)}`;
  const alle = `${weitere ? `${weitereTimer(weitere)}, ` : ''}Läuft gerade öffnen`;
  const kapsel = t ? `<button type="button" class="nebenkapsel" data-aktion="timerBlatt" ${name(t, alle)}>
      <span class="fussoben">${punkt(t.b, 18)}<span class="kuerzbar" lang="de">${esc(t.name)}</span></span><span class="fussunten">${zeit(t)}${weitere ? wort(`+${weitere}`) : ''}</span></button>` : '';
  const knopf = `<button type="button" class="quittiert${zahl > 1 ? ' mehrere' : ' wisch-zeile'}${t ? ' daneben' : ''}" ${ziel(zeile)} aria-label="${esc(zeile.name)}">
      <span class="${zahl > 1 ? '' : 'kuerzbar '}quittiertname" lang="de">${esc(kopf)}</span>${unten}</button>`;
  return `<div class="fusstimer">${zahl > 1 ? knopf : wegwischbar(timer.id, knopf)}${kapsel}</div>`;
}

/** Der Ton ist gesperrt: Die ganze Zeile ist ein Knopf (V-A52, V-A53, V-B03); `aktion` gibt ihn frei. */
export const tonzeile = ({ um, titel, dazu, name: ansage }, aktion) => `<button type="button" class="tonzeile${um ? ' um' : ''}" data-aktion="${aktion}" aria-label="${ansage}">
    ${zeilenSymbol('tonaus')}<span><b>${titel}</b> <span class="tonpunkt">·</span> <span class="tondazu">${dazu}</span></span></button>`;

const ARTEN = { ton: (zeile) => tonzeile(zeile, 'tonAn'), laeuft: laufend, laeutet: (zeile) => laeutzeile(zeile), quittiert };
export const fussTimer = (zeile) => (zeile ? `<div class="timerplatz">${ARTEN[zeile.art](zeile)}</div>` : '');
