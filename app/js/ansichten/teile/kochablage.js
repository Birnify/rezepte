// Die Ablage neben (quer) oder unter (hoch) der Kochkarte am Tablet: Timer, Zutaten des Schritts, Danach.
import { offenesBlatt } from '../../kern/blatt.js';
import { esc, kurz } from '../../helfer.js';
import { faktor } from '../../modell/rezepte.js';
import { zutatAngabe } from '../../modell/beugung.js';
import { punkt, zutatZeile, pfeil } from '../../ui/bausteine.js';
import { kreuz, uhr } from '../../ui/icons.js';
import { zeit, ofenFlaeche, schrittTitel, pausenDann, sachPunkt, zweckText } from './kochteile.js';
import { tonzeile } from './fusstimer.js';
import { wegwischbar } from './timerwisch.js';
import { erstLesen } from '../../modell/gesehen.js';

/** Läutend rot mit eigenem „Ton aus", danach weiß mit rotem Rand, bis der Teil dran war (entwurf-vorschau/V-A35, V-A43). */
function abgelaufenKarte(t) {
  const name = esc(t.name);
  const sprung = `data-aktion="timerSprung" data-key="${esc(t.id)}" aria-label="${name} abgelaufen, Teil vorholen"`;
  if (!t.tonAus) {
    return wegwischbar(t.id, `<button type="button" class="abgelaufen still wisch-zeile" ${sprung}>${punkt(t.b, 40)}<span class="spalte"><b lang="de">${name}</b><span class="abgelaufenwort">abgelaufen</span></span>`
      + `${zeit(t, 'ablagezeit abgelaufenwort')}</button>`);
  }
  return wegwischbar(t.id, `<div class="abgelaufen wisch-zeile" role="group" aria-label="Timer abgelaufen"><button type="button" class="sprungflaeche" ${sprung}></button>
      <span class="abgelaufenkopf">${punkt(t.b, 40)}<span class="abgelaufentext"><b lang="de">${name}</b><span>abgelaufen</span></span></span>
      <span class="abgelaufenfuss">${zeit(t, 'ablagezeit')}<button type="button" class="aus" data-aktion="tonAus" data-key="${esc(t.id)}" aria-label="Ton aus, ${name}">Ton aus</button></span>
      ${t.zustand ? `<span class="timersatz">${esc(t.zustand)}</span>` : ''}</div>`);
}

/** Verdrängt „Noch nicht fertig" die Nebenaktion unter der Karte, steht „Ohne Timer weiter" hier. */
const ohneTimerKnopf = ({ neben }) => (neben.findIndex((x) => x.art === 'ohneTimer') > 0
  ? `<button type="button" class="eigener start" data-aktion="kochNeben" data-key="ohneTimer"${erstLesen('ohneTimer') ? ' data-erst-lesen' : ''}>Ohne Timer weiter</button>` : '');

/**
 * Fester Platz für den Timer des Schritts. Der Warteschritt startet mit dem Hauptknopf und ist mit der Nebenaktion früher fertig,
 * hier steht die Zeit und „Abbrechen" für den Fehlstart. Ist der Timer abgelaufen, steht er oben und der Platz entfällt.
 */
function eigenerPlatz(bild) {
  const { aktuell, karte: { timer } } = bild;
  if (!timer) return '';
  if (timer.zustand === 'laeuft') {
    const beenden = `<button type="button" class="beenden" data-aktion="timerEnde">${timer.frei ? 'Abbrechen' : 'Beenden'}</button>`;
    return wegwischbar(timer.id, `<div class="eigener wisch-zeile"><span class="spalte"><span class="ueberzeit">Dieser Schritt</span>${zeit(timer, 'ablagezeit')}</span>${beenden}</div>`);
  }
  if (timer.startbar) return `<button type="button" class="eigener start" data-aktion="timerStart">${uhr}${timer.frei ? '' : 'Timer '}${timer.dauer} starten</button>`;
  return timer.frei && timer.zustand === 'offen' && aktuell
    ? `<div class="timerankuendigung"><b>Timer ${timer.dauer}</b><span>startet mit dem Knopf unten</span></div>${ohneTimerKnopf(bild)}` : '';
}

const laufZeile = (t) => wegwischbar(t.id, `<button type="button" class="laufzeile wisch-zeile" data-aktion="timerSprung" data-key="${esc(t.id)}">
      <span class="laufkopf">${punkt(t.b, 40)}<span class="laufname" lang="de">${esc(t.name)}</span>${zeit(t, 'ablagezeit')}</span>
      <span class="timersatz">${esc(t.zustand)}</span></button>`);

/** Der dringendste mit Name und Zeit; die ganze Zeile öffnet das Blatt mit allen. */
function eingeklappt(kapseln) {
  const [t] = kapseln;
  const mehr = kapseln.length > 1 ? `<span class="mehr">+${kapseln.length - 1}</span>` : '';
  return wegwischbar(t.id, `<button type="button" class="eingeklappt wisch-zeile" data-aktion="timerBlatt">${punkt(t.b, 32)}`
    + `<span class="laufname" lang="de">${esc(t.name)}</span>${zeit(t, 'ablagezeit')}${mehr}${pfeil}</button>`, 'zuklappbar');
}

function timerBlock(bild) {
  const { leisten, kapseln, karte, ton } = bild;
  const teile = [
    ton || leisten.length ? `<div class="abgelaufene">${ton ? tonzeile(ton, 'tonAn') : ''}${leisten.map(abgelaufenKarte).join('')}</div>` : '',
    karte ? eigenerPlatz(bild) : '',
    kapseln.length ? `<div class="uebrige">${kapseln.map(laufZeile).join('')}</div>${eingeklappt(kapseln)}` : ''
  ].join('');
  return teile && `<div class="timerblock">${teile}</div>`;
}

const zutatenZeilen = (zutaten) => zutaten.map((x) => `<div class="schrittzutat">${x.text ? `<b>${esc(x.text)}</b>` : ''}<span lang="de">${esc(x.name)}${zweckText(x)}</span></div>`).join('');

function schrittBlock(r, { b, zutaten }) {
  const n = b.zutaten.length;
  if (!n) return '';
  return `<div class="schrittteil">${zutaten.length ? `<h2>${schrittTitel(r)}</h2>` : ''}
      <div class="schrittzutaten${zutaten.length ? '' : ' ohne'}">${zutatenZeilen(zutaten)}
        <button type="button" class="alle" data-aktion="alleZutaten" aria-label="Alle ${n} Zutaten">
          <span class="allewort"><span id="weitere" hidden></span><span>Alle ${n}<span class="zutatenwort"> ${n === 1 ? 'Zutat' : 'Zutaten'}</span></span></span>${pfeil}</button>
      </div></div>`;
}

function danachBlock(danach) {
  if (!danach) return '';
  const wechsel = danach.wechselZu ? `<span class="danachwechsel">${sachPunkt(danach.sache, danach.b, 32)}<span class="spalte"><b lang="de">${danach.gericht ? '' : 'Wechsel zu '}${esc(danach.wechselZu)}</b>${danach.gericht ? `<small lang="de">${esc(danach.gericht)}</small>` : ''}</span></span>` : '';
  return `<div class="danach"><h2>Danach</h2>${wechsel}<p lang="de">${esc(danach.satz)}</p></div>`;
}

/** Menü, auf der Gang-Karte und in der Pause vor dem Anrichten: wann welcher Gang serviert wird (entwurf-vorschau V-C47, V-C48). */
const gaengeBlock = (gaenge) => (gaenge.length ? `<div class="schrittteil"><h2>Gänge</h2><div class="schrittzutaten gaenge">${gaenge
  .map((g) => `<div class="schrittzutat">${g.zeit ? `<b>${g.zeit}</b>` : ''}<span lang="de">${esc(g.gerichte.map(kurz).join(', '))}</span>${g.zustand ? `<small>${g.zustand}</small>` : ''}</div>`).join('')}</div></div>` : '');

function pausenBlock(pause, ofen, gaenge) {
  const { anrichten, bereit, gericht } = pause;
  const dann = pausenDann(pause);
  const spaeter = !dann && pause.dann ? danachBlock({ b: pause.dann.b, sache: pause.dann.sache, wechselZu: (pause.dann.sache ?? pause.dann.b).name, satz: pause.dann.satz.replaceAll('**', ''), gericht }) : '';
  const bereitlegen = dann?.zutaten.length
    ? `<div class="schrittteil"><h2>Dafür bereitlegen</h2><div class="schrittzutaten">${zutatenZeilen(dann.zutaten)}</div></div>` : '';
  return (anrichten && !bereit ? gaengeBlock(gaenge) : '') + bereitlegen + ofenFlaeche(ofen) + spaeter;
}

export function kochAblage(r, bild) {
  const { karte, pause, danach } = bild;
  return `<aside class="ablage" aria-label="Timer und Zutaten">${timerBlock(bild)}`
    + `${karte ? schrittBlock(r, karte) + (bild.art === 'gang' ? gaengeBlock(bild.gaenge) : '') + danachBlock(danach) : pausenBlock(pause, bild.ablauf.ofen, bild.gaenge)}</aside>`;
}

const blattRahmen = (name, klasse, inhalt) => `<div class="ablageblatt ${klasse}" role="dialog" aria-label="${esc(name)}" tabindex="-1">
    <div class="kartenkopf"><h2>${esc(name)}</h2><button type="button" class="rund" data-aktion="blattZu" aria-label="Schließen">${kreuz}</button></div>
    <div class="blattliste">${inhalt}</div></div><div class="abdeckung" data-aktion="blattZu"></div>`;

/** Blatt über der Ablage, ohne Abdeckung: Abgelaufene Timer und Blättern bleiben bedienbar. Den Platz setzt `legeBlatt`. */
export function ablageBlatt(r, { karte, kapseln }) {
  const art = offenesBlatt()?.art;
  if (art === 'zutaten' && karte) {
    return blattRahmen(karte.b.name, 'zutatenliste', karte.b.zutaten.map((x) => zutatZeile(zutatAngabe(x, faktor(r)))).join(''));
  }
  return art === 'timer' ? blattRahmen('Alle Timer', 'timerliste', kapseln.map(laufZeile).join('')) : '';
}
