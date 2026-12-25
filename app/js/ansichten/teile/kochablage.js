// Die Ablage neben (quer) oder unter (hoch) der Kochkarte am Tablet: Timer, Zutaten des Schritts, Danach.
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../../kern/blatt.js';
import { esc, minutenText, portionenText } from '../../helfer.js';
import { rezept, baustein, faktor, portionen } from '../../modell/rezepte.js';
import { schrittText, listenText } from '../../modell/kochen.js';
import { zutatenImSchritt } from '../../modell/schrittzutaten.js';
import { timerAblage, timerZeile, timerId, laeuft, ablageZeit } from '../../modell/timer.js';
import * as timer from './timer.js';
import { punkt, zutatZeile } from '../../ui/bausteine.js';
import { kreuz, uhr, pfeilRechts } from '../../ui/icons.js';
import { mitRueckgaengig } from '../../ui/hinweis.js';

const BLAETTER = ['zutaten', 'timer'];
export const ablageBlattOffen = () => BLAETTER.includes(offenesBlatt()?.art);

// Tippsperre: Nach jeder Änderung im Timer-Block nimmt er eine Sekunde lang keine Tipps an.
const SPERRE = 1000;
let gesperrtBis = 0;
let ordnung = null; // Reihenfolge der Timer beim letzten Zeichnen
const sperre = () => { gesperrtBis = Date.now() + SPERRE; };
const wennFrei = (tun) => (ziel) => (Date.now() < gesperrtBis ? false : tun(ziel));

function merkeOrdnung({ abgelaufen, eigener, uebrige }) {
  const ids = (liste) => liste.map((t) => t.id).join();
  const laufende = [...(eigener ? [eigener] : []), ...uebrige].sort((a, b) => a.ende - b.ende);
  const neu = `${ids(abgelaufen)}|${ids(laufende)}`;
  if (ordnung != null && neu !== ordnung) sperre();
  ordnung = neu;
}
/** Beim Verlassen des Kochmodus. */
export function vergissOrdnung() {
  ordnung = null;
  gesperrtBis = 0;
}

const teilVon = (t) => baustein(rezept(t.rezept), t.baustein);
const zeit = (t) => `<b class="ablagezeit" data-rest="${esc(t.id)}">${ablageZeit(t)}</b>`;
const pfeil = `<span class="pfeil">${pfeilRechts}</span>`;

function abgelaufenKarte(t, rid) {
  const b = teilVon(t);
  const name = esc(b.name);
  return `<div class="abgelaufen">
      <button type="button" class="sprungflaeche" data-aktion="timerSprung" data-key="${esc(t.id)}" aria-label="${name}: Timer abgelaufen, zum Schritt"></button>
      ${punkt(b, 40)}<span class="abgelaufen-name" lang="de">${name}</span><span class="abgelaufen-wort">abgelaufen</span>
      ${zeit(t)}<button type="button" class="aus" data-aktion="timerAus" data-key="${esc(t.id)}" aria-label="${name}: Timer aus">Aus</button>
      <span class="timersatz">${esc(timerZeile(t, rid))}</span></div>`;
}

/** Fester Platz für den Timer des Schritts. Ist er abgelaufen, steht er oben und der Platz entfällt. */
function eigenerPlatz(r, schritt, eigener) {
  if (eigener) {
    return `<div class="eigener"><span class="spalte"><span class="ueberzeit">Dieser Schritt</span>${zeit(eigener)}</span>`
      + '<button type="button" class="beenden" data-aktion="timerEnde">Beenden</button></div>';
  }
  if (!schritt.timer || laeuft(r.id, schritt.nr)) return '';
  return `<button type="button" class="eigener start" data-aktion="timerStart">${uhr}Timer ${minutenText(schritt.timer)} Min. starten</button>`;
}

function laufZeile(t, rid) {
  const b = teilVon(t);
  return `<button type="button" class="laufzeile" data-aktion="timerSprung" data-key="${esc(t.id)}">
      <span class="laufkopf">${punkt(b, 40)}<span class="laufname" lang="de">${esc(b.name)}</span>${zeit(t)}</span>
      <span class="timersatz">${esc(timerZeile(t, rid))}</span></button>`;
}

/** Der dringendste mit Name und Zeit; die ganze Zeile öffnet das Blatt mit allen. */
function eingeklappt(uebrige) {
  const [t] = uebrige;
  const b = teilVon(t);
  const mehr = uebrige.length > 1 ? `<span class="mehr">+${uebrige.length - 1}</span>` : '';
  return `<button type="button" class="eingeklappt" data-aktion="timerBlatt">${punkt(b, 32)}`
    + `<span class="laufname" lang="de">${esc(b.name)}</span>${zeit(t)}${mehr}${pfeil}</button>`;
}

function timerBlock(r, schritt, ablage) {
  const { abgelaufen, eigener, uebrige } = ablage;
  const teile = [
    abgelaufen.length ? `<div class="abgelaufene">${abgelaufen.map((t) => abgelaufenKarte(t, r.id)).join('')}</div>` : '',
    eigenerPlatz(r, schritt, eigener),
    uebrige.length ? `<div class="uebrige">${uebrige.map((t) => laufZeile(t, r.id)).join('')}</div>${eingeklappt(uebrige)}` : ''
  ].join('');
  return teile && `<div class="timerblock">${teile}</div>`;
}

function schrittBlock(r, schritt) {
  const f = faktor(r);
  const n = schritt.b.zutaten.length;
  if (!n) return '';
  const zutaten = zutatenImSchritt(schritt, schritt.b, f);
  const zeilen = zutaten.map((x) => `<div class="schrittzutat"><b>${esc(x.text)}</b><span lang="de">${esc(x.name)}</span></div>`);
  const titel = `Dieser Schritt${f === 1 ? '' : ` · ${portionenText(portionen(r))}`}`;
  return `<div class="schrittteil">${zeilen.length ? `<h2>${titel}</h2>` : ''}
      <div class="schrittzutaten${zeilen.length ? '' : ' ohne'}">${zeilen.join('')}
        <button type="button" class="alle" data-aktion="zutaten" aria-label="Alle ${n} Zutaten">
          <span class="allewort"><span id="weitere" hidden></span><span>Alle ${n}<span class="zutatenwort"> ${n === 1 ? 'Zutat' : 'Zutaten'}</span></span></span>${pfeil}</button>
      </div></div>`;
}

function danachBlock(r, naechster) {
  if (!naechster) return '';
  return `<div class="danach"><h2>Danach</h2><p lang="de">${esc(schrittText(r, naechster).replaceAll('**', ''))}</p></div>`;
}

export function kochAblage(r, schritt, naechster) {
  const ablage = timerAblage(r.id, schritt.nr);
  merkeOrdnung(ablage);
  return `<aside class="ablage" aria-label="Timer und Zutaten">${timerBlock(r, schritt, ablage)}${schrittBlock(r, schritt)}`
    + `${danachBlock(r, naechster)}</aside>`;
}

const blattRahmen = (name, klasse, inhalt) => `<div class="ablageblatt ${klasse}" role="dialog" aria-label="${esc(name)}" tabindex="-1">
    <div class="kartenkopf"><h2>${esc(name)}</h2><button type="button" class="rund" data-aktion="blattZu" aria-label="Schließen">${kreuz}</button></div>
    <div class="blattliste">${inhalt}</div></div><div class="abdeckung" data-aktion="blattZu"></div>`;

/** Blatt über der Ablage, ohne Abdeckung: Abgelaufene Timer und Blättern bleiben bedienbar. Den Platz setzt `legeBlatt`. */
export function ablageBlatt(r, schritt) {
  const art = offenesBlatt()?.art;
  if (art === 'zutaten') {
    return blattRahmen(schritt.b.name, 'zutatenliste', schritt.b.zutaten.map((x) => zutatZeile(x, faktor(r))).join(''));
  }
  if (art !== 'timer') return '';
  const { eigener, uebrige } = timerAblage(r.id, schritt.nr);
  const laufende = [...(eigener ? [eigener] : []), ...uebrige].sort((a, b) => a.ende - b.ende);
  return blattRahmen('Alle Timer', 'timerliste', laufende.map((t) => laufZeile(t, r.id)).join(''));
}

export function ablageAktionen(r, schritt, bausteine) {
  return {
    timerStart: wennFrei(() => {
      timer.starten(r, schritt, listenText(bausteine));
      sperre();
      return true;
    }),
    timerEnde: wennFrei(() => {
      const zurueck = timer.beenden(timerId(r.id, schritt.nr));
      sperre();
      mitRueckgaengig('Timer beendet', zurueck);
      return true;
    }),
    timerAus: wennFrei((ziel) => {
      timer.beenden(ziel.dataset.key);
      sperre();
      return true;
    }),
    timerSprung: wennFrei((ziel) => {
      const id = ziel.dataset.key;
      sperre();
      schliesseBlatt(() => timer.springe(id));
      return false;
    }),
    timerBlatt: wennFrei(() => {
      oeffneBlatt({ art: 'timer' });
      sperre();
      return true;
    })
  };
}

// Läuft ein Timer ab, darf kein Blatt der Ablage davor liegen.
timer.beiAblauf(() => {
  if (document.querySelector('.ablage') && ablageBlattOffen()) schliesseBlatt();
});
