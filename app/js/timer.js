// Mehrere Timer; laufen über Ansichts- und Schrittwechsel und Neuladen weiter (gespeichert als Endzeit).
import { z, speichern } from './zustand.js';
import { rezept, baustein } from './modell.js';
import { esc } from './helfer.js';
import { punkt } from './ui.js';

let audio = null;
let letzterTon = 0;
let geaendert = () => {};

const id = (rid, nr) => `${rid}:${nr}`;
export const laeuft = (rid, nr) => z.timer.some((t) => t.id === id(rid, nr));
/** Gestartet und noch nicht abgelaufen. */
export const laeuftNoch = (rid, nr) => z.timer.some((t) => t.id === id(rid, nr) && t.ende > Date.now());

/** Muss aus einer Berührung heraus aufgerufen werden, sonst bleibt der Ton stumm. */
export function tonFreigeben() {
  try {
    const Kontext = window.AudioContext || window.webkitAudioContext;
    if (!audio && Kontext) audio = new Kontext();
    if (audio?.state === 'suspended') audio.resume();
  } catch { /* ohne Ton */ }
}

function ton() {
  if (audio?.state === 'running') {
    for (let i = 0; i < 3; i++) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      const t = audio.currentTime + i * 0.3;
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.35, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + 0.25);
    }
  }
  navigator.vibrate?.([300, 150, 300]);
}

export function starten(r, schritt) {
  tonFreigeben();
  z.timer.push({ id: id(r.id, schritt.nr), rezept: r.id, baustein: schritt.b.id, nr: schritt.nr, ende: Date.now() + Math.round(schritt.timer * 60) * 1000 });
  speichern();
  zeichnen();
}

export function beenden(timerId) {
  z.timer = z.timer.filter((t) => t.id !== timerId);
  speichern();
  zeichnen();
  geaendert();
}

const rest = (t) => Math.max(0, Math.ceil((t.ende - Date.now()) / 1000));
const uhrzeit = (s) => {
  const h = Math.floor(s / 3600);
  const m = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  return `${h ? `${h}:` : ''}${m}:${String(s % 60).padStart(2, '0')}`;
};

let gezeigt = '';
export function zeichnen() {
  const leiste = document.getElementById('timerleiste');
  const liste = z.timer.filter((t) => baustein(rezept(t.rezept), t.baustein));
  const schluessel = liste.map((t) => `${t.id}:${rest(t) === 0}`).join('|');
  if (schluessel !== gezeigt) {
    gezeigt = schluessel;
    leiste.innerHTML = liste.map((t) => {
      const b = baustein(rezept(t.rezept), t.baustein);
      const um = rest(t) === 0;
      return `<button type="button" class="kapsel${um ? ' um' : ''}" data-aktion="kapsel" data-key="${esc(t.id)}" aria-label="${esc(b.name)}: ${um ? 'Timer abgelaufen, antippen zum Beenden' : 'Timer läuft, zum Schritt springen'}">
        ${punkt(b, 36, 'weiss')}<span class="kapsel-name">${esc(b.name)}</span><span class="kapsel-zeit" data-zeit="${esc(t.id)}"></span></button>`;
    }).join('');
    document.documentElement.style.setProperty('--timer-h', `${liste.length * 60}px`);
  }
  for (const el of leiste.querySelectorAll('[data-zeit]')) {
    const t = liste.find((x) => x.id === el.dataset.zeit);
    if (t) el.textContent = rest(t) ? uhrzeit(rest(t)) : 'fertig';
  }
}

export function takt(beiAenderung) {
  geaendert = beiAenderung;
  const abgelaufen = () => z.timer.filter((t) => t.ende <= Date.now()).length;
  let zuletzt = abgelaufen();
  setInterval(() => {
    zeichnen();
    const jetzt = abgelaufen();
    if (jetzt > zuletzt) { zuletzt = jetzt; geaendert(); }
    zuletzt = jetzt;
    // höchstens eine Minute lang alle 2 Sekunden läuten
    const um = z.timer.some((t) => t.ende <= Date.now() && Date.now() - t.ende < 60000);
    if (um && Date.now() - letzterTon > 1900) { letzterTon = Date.now(); ton(); }
  }, 500);
  document.addEventListener('pointerdown', () => { if (z.timer.length) tonFreigeben(); });
  zeichnen();
}
