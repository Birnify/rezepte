// Verbindet die Timer (Modell) mit Ton, Ansage und allen Zeiten, die im Takt weiterzählen.
import { sicher } from '../../kern/einstieg.js';
import { seitenlage } from '../../kern/buehne.js';
import { gesperrt } from '../../modell/stand.js';
import * as timer from '../../modell/timer.js';
import { istKochablauf } from '../../adressen.js';
import { ton, tonRuhe, tonFreigeben, beiTonwechsel } from '../../dienste/ton.js';
import { halteWach } from '../../dienste/wach.js';
import { zeitHtml } from '../../ui/zeit.js';
import { zeichneZeile } from './unterezeile.js';
import { schreibeWeckzeiten } from './tonhinweis.js';

let letzterTon = 0;
let abgelaufen = () => {};
let tonGewechselt = () => {};

/** Breiter als „+9:59": Neben einer zweiten Kapsel rückt „abgelaufen" dann nach oben. */
export const istLang = (text) => text.length > 5;

/** Die Zeile über der Aktionsreihe, alle laufenden Zeiten auf der Seite und im Blatt und das Wachhalten; auch nach jedem Zeichnen. */
export function schreibeZeiten() {
  halteWach(timer.sollWachBleiben(istKochablauf(location.hash) || seitenlage().wach));
  zeichneZeile();
  schreibeWeckzeiten();
  // Der Name wechselt nur je Minute, damit nicht jede Sekunde etwas Neues zum Vorlesen da ist.
  for (const el of document.querySelectorAll('[data-name]')) {
    const t = timer.findeTimer(el.dataset.name);
    const name = t && (el.dataset.namevor || '') + timer.kapselName(t) + (el.dataset.namezusatz || '');
    if (name && el.getAttribute('aria-label') !== name) el.setAttribute('aria-label', name);
  }
  // Zeiten je Timer (`data-rest`) und Uhren bis zu einem Zeitpunkt (`data-bis`)
  for (const el of document.querySelectorAll('[data-rest]')) {
    const t = timer.findeTimer(el.dataset.rest);
    const text = t && timer.ablageZeit(t);
    if (!t || el.textContent === text) continue;
    el.innerHTML = zeitHtml(text);
    el.toggleAttribute('data-lang', istLang(text));
  }
  for (const el of document.querySelectorAll('[data-bis]')) {
    el.textContent = timer.uhrText(timer.restSekunden({ ende: Number(el.dataset.bis) }));
  }
}

/** Einmal je Timer; #ablaufansage ist nicht zu sehen und wird nur vorgelesen. */
function sageAblaufAn(ids) {
  const namen = ids.map(timer.findeTimer).filter((t) => timer.anzusagen(t)).map((t) => timer.timerTeil(t).name);
  if (!namen.length) return;
  document.getElementById('ablaufansage').textContent = namen.map((name) => `${name} abgelaufen`).join('. ');
}

/** Was geschieht, sobald ein Timer abläuft, noch vor dem Neuzeichnen. */
export const beiAblauf = (tun) => { abgelaufen = tun; };
/** Was geschieht, wenn der Ton gesperrt oder frei wird. */
export const beiTon = (tun) => { tonGewechselt = tun; };

function laeute() {
  if (!timer.laeutet()) { tonRuhe(); return; }
  const seit = Date.now() - letzterTon;
  // Der Takt trifft die 2 s nicht genau; eine zurückgestellte Uhr hält das Läuten nicht auf.
  if (seit >= 0 && seit < timer.laeutAbstand() - 100) return;
  letzterTon = Date.now();
  ton();
}

export function takt(beiAenderung) {
  sicher(() => timer.raeumeTimer(), { still: true });
  let zuletzt = timer.abgelaufeneIds();
  let uhr;
  const schlag = () => sicher(() => {
    // Unter der Seite „aktualisiert" ist „Ton aus" nicht zu erreichen: Nach dem Neuladen läutet der Timer weiter.
    if (gesperrt()) { clearInterval(uhr); tonRuhe(); return; }
    schreibeZeiten();
    const vorher = zuletzt;
    zuletzt = timer.abgelaufeneIds();
    const neue = zuletzt.filter((id) => !vorher.includes(id));
    if (neue.length) { sageAblaufAn(neue); abgelaufen(); beiAenderung(); }
    if (!gesperrt()) laeute();
  }, { still: true });
  uhr = setInterval(schlag, 500);
  // Im Hintergrund steht der Takt still: Bei der Rückkehr gilt sofort, was inzwischen abgelaufen ist.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    letzterTon = 0;
    schlag();
  });
  for (const art of ['pageshow', 'focus']) window.addEventListener(art, schlag);
  for (const art of ['click', 'touchend']) document.addEventListener(art, () => { if (timer.hatTimer()) tonFreigeben(); });
  // Wird der Ton frei, läutet es gleich, nicht erst nach dem Abstand.
  beiTonwechsel(() => { letzterTon = 0; sicher(schreibeZeiten, { still: true }); tonGewechselt(); });
  schreibeZeiten();
}
