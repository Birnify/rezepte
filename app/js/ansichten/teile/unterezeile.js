// Die eine Zeile über der Aktionsreihe und die Ablaufzeile in jedem modalen Blatt (Maße: entwurf-vorschau V-B01 bis V-B09,
// V-B32 bis V-B34). Was sie zeigt, sagt modell/unterezeile.js; hier wird sie gezeichnet, auch zwischen zwei Seitenzeichnungen.
import { registriereAktion, seitenlage } from '../../kern/buehne.js';
import { offenesBlatt } from '../../kern/blatt.js';
import { aenderungen } from '../../kern/zustand.js';
import { lesung } from '../../kern/einstieg.js';
import { adresse } from '../../adressen.js';
import { esc } from '../../helfer.js';
import { untereZeile } from '../../modell/unterezeile.js';
import { stelleAlleStill, abgelaufeneIds } from '../../modell/timer.js';
import { tonGesperrt, tonFreigeben } from '../../dienste/ton.js';
import { zeilenSymbol } from '../../ui/icons.js';
import { laeutzeile } from './fusstimer.js';

const RUHE = 1000; // so lange nimmt eine Zeile, die gerade erschienen ist, keinen Tipp an

const zeit = (t) => `<b class="zonenzeit" data-rest="${esc(t.id)}"></b>`;

const tonZeile = ({ um, titel, dazu, name }) => `<button type="button" class="tonzeile${um ? ' um' : ''}" data-aktion="tonEin" aria-label="${name}">
    ${zeilenSymbol('tonaus')}<span><b>${titel}</b> <span class="tonpunkt">·</span> <span class="tondazu">${dazu}</span></span></button>`;

/** Rechts neben „Weiterkochen" oder, ohne Kochvorgang, über die ganze Breite. */
function timerKapsel(t) {
  if (!t) return '<button type="button" class="zonenkapsel timerkapsel leer" data-aktion="laeuftGerade">Läuft gerade</button>';
  return `<button type="button" class="zonenkapsel timerkapsel${t.um ? ' um' : ''}" data-aktion="laeuftGerade" data-name="${esc(t.id)}" data-namezusatz=", ${esc(t.dazu)}">
    <span class="kapselkopf"><span class="kapselname">${esc(t.teil)}</span>${t.weitere ? `<span>+${t.weitere}</span>` : ''}</span>${zeit(t)}</button>`;
}

/** Bei 200 % Zoom ist nur für eine Kapsel Platz; app.css zeigt dann sie. */
const schmaleKapsel = (t) => `<button type="button" class="zonenkapsel schmalkapsel" data-aktion="laeuftGerade"${t
  ? ` data-namevor="Weiterkochen, " data-name="${esc(t.id)}" data-namezusatz=", ${esc(t.dazu)}"` : ' aria-label="Weiterkochen, Läuft gerade öffnen"'}>
    <b>Weiterkochen</b>${t ? zeit(t) : ''}</button>`;

function kochZeile({ vorgang: v, timer: t }) {
  if (!v) return `<div class="kochzeile">${timerKapsel(t)}</div>`;
  return `<div class="kochzeile mitvorgang"><a class="zonenkapsel weiterkapsel" href="${esc(adresse.kochen(v.id))}" aria-label="Weiterkochen: ${esc(v.titel)}, ${esc(v.stelle)}">
    <b>Weiterkochen</b><small><span>${esc(v.titel)}</span><span> · ${esc(v.stelle)}</span></small></a>${timerKapsel(t)}${schmaleKapsel(t)}</div>`;
}

const ablaufZeile = (zeile, fest) => laeutzeile(
  zeile, fest ? null : `data-aktion="ablaufZiel"${zeile.zahl > 1 ? '' : ` data-key="${esc(zeile.timer.id)}"`}`, 'ablaufAus'
);

const ARTEN = { ton: tonZeile, ablauf: ablaufZeile, kochen: kochZeile };

/** Mehrere abgelaufene führen ins Blatt „Läuft gerade"; ist es schon offen, führt der linke Teil nirgendwohin. */
const alsHtml = (zeile, imBlatt) => (zeile
  ? ARTEN[zeile.art](zeile, imBlatt && zeile.zahl > 1 && offenesBlatt()?.art === 'laeuft') : '');

const neu = () => ({ wo: null, art: null, el: null, html: '', bis: 0 });
const orte = { zone: neu(), blatt: neu() };
let nachTonAus = false; // Das iPhone gibt einem angetippten Knopf keinen Fokus; nach „Ton aus" soll er auf den Nachbarn

/**
 * Den Platz `el` füllen, wenn sich etwas geändert hat. `wo`: Seite oder Blatt; rückt dort eine andere Zeile unter den Finger,
 * nimmt `ruhend` eine Sekunde lang keinen Tipp an.
 */
function setze(ort, el, ruhend, wo, zeile, html) {
  const art = zeile?.art ?? null;
  if (ort.wo !== wo) ort.bis = 0;
  else if (ort.art !== art) ort.bis = Date.now() + RUHE;
  if (ort.el !== el || ort.html !== html) {
    const fokus = el.contains(document.activeElement) || (nachTonAus && ort === orte.zone);
    el.innerHTML = html;
    if (fokus) ['.timerkapsel', '.schmalkapsel', 'button, a'].map((was) => el.querySelector(was)).find((x) => x?.offsetWidth)?.focus({ preventScroll: true });
  }
  if (ort.bis > Date.now()) ruhend.dataset.ruht = ort.bis;
  Object.assign(ort, { wo, art, el, html });
}

let geschrieben = '';

/** Nach jedem Zeichnen und im Takt. Ohne Änderung bleibt alles stehen; die Zeiten schreibt teile/timer.js. */
export function zeichneZeile() {
  const blatt = document.querySelector('#blatt [data-ablauf]');
  const ton = tonGesperrt();
  const nurAblauf = !seitenlage().reiter;
  // Der Kochmodus hat seine eigene Zeile im Fuß.
  const kochend = !!document.querySelector('.kochmodus, .kochtafel');
  const schluessel = [location.hash, kochend, nurAblauf, ton, aenderungen(), lesung(), abgelaufeneIds().join()].join('|');
  if (schluessel === geschrieben && orte.blatt.el === blatt) return;
  geschrieben = schluessel;
  const zeile = kochend ? null : untereZeile({ tonGesperrt: ton, nurAblauf });
  const zone = document.getElementById('zeile');
  setze(orte.zone, zone, zone, location.hash, zeile, alsHtml(zeile, false));
  if (blatt) {
    const imBlatt = untereZeile({ tonGesperrt: ton, nurAblauf: true });
    setze(orte.blatt, blatt, blatt.closest('[role="dialog"]'), offenesBlatt(), imBlatt, alsHtml(imBlatt, true));
  } else orte.blatt = neu();
  nachTonAus = false;
}

registriereAktion('tonEin', () => { tonFreigeben(); });
registriereAktion('ablaufAus', () => { nachTonAus = true; stelleAlleStill(); return true; });
