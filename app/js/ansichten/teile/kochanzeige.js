// Alles am Kochmodus, was das Gerät und das fertige DOM betrifft: Bildschirm wach, Schriftgröße, Fortschrittsbalken.
import { fett } from '../../helfer.js';

// Eine Größe für alle Schritte; nur wenn der Text nicht passt, eine Stufe kleiner.
const STUFEN = [34, 30];
let sperre = null;
let wach = false;

export async function wachhalten() {
  wach = true;
  try {
    if (navigator.wakeLock && !sperre && document.visibilityState === 'visible') {
      sperre = await navigator.wakeLock.request('screen');
      sperre.addEventListener('release', () => { sperre = null; });
      if (!wach) sperre.release();
    }
  } catch { /* z. B. Stromsparmodus */ }
}
export function wachBeenden() {
  wach = false;
  sperre?.release();
}
document.addEventListener('visibilitychange', () => { if (wach) wachhalten(); });

/** Erste Stufe, bei der der Satz ohne Überlauf passt. */
export function passeSchriftAn() {
  const flaeche = document.getElementById('satzflaeche');
  const satz = document.getElementById('satz');
  if (!flaeche) return;
  flaeche.classList.remove('rollt');
  for (const px of STUFEN) {
    satz.style.fontSize = `${px}px`;
    const zuBreit = satz.scrollWidth > satz.clientWidth + 1
      || [...satz.querySelectorAll('strong')].some((s) => s.offsetWidth > satz.clientWidth);
    if (!zuBreit && flaeche.scrollHeight <= flaeche.clientHeight + 1) return;
  }
  flaeche.classList.add('rollt');
}
window.addEventListener('resize', passeSchriftAn);

/** Balken, Zähler, Name und Satz auf den Schritt `ziel` stellen, ohne neu zu zeichnen. */
function zeigeSchritt(balken, heutige, ziel) {
  // Hinweis, Timerknopf und Restzeit gehören zum alten Schritt.
  balken.parentElement.classList.add('schrittvorschau');
  balken.firstElementChild.style.width = `${((ziel + 1) / heutige.length) * 100}%`;
  document.getElementById('kochzahl').textContent = `Schritt ${ziel + 1} von ${heutige.length}`;
  document.getElementById('kochname').textContent = heutige[ziel].b.name;
  document.getElementById('satz').innerHTML = fett(heutige[ziel].text);
  passeSchriftAn();
}

/**
 * Fortschrittsbalken ziehen: zeigt beim Ziehen den Schritt unter dem Finger, beim Loslassen wird dorthin gesprungen.
 * Bricht das System die Berührung ab, bleibt man stehen (`beiAbbruch` zeichnet die Seite wieder her).
 */
export function balkenZiehen(heutige, aktuell, beiSprung, beiAbbruch) {
  const balken = document.getElementById('fortschritt');
  if (!balken) return;
  const n = heutige.length;
  const begrenzt = (i) => Math.min(n - 1, Math.max(0, i));
  let ziel = null;
  const zeige = (e) => {
    const r = balken.getBoundingClientRect();
    ziel = begrenzt(Math.floor(((e.clientX - r.left) / r.width) * n));
    zeigeSchritt(balken, heutige, ziel);
  };
  const springe = () => {
    if (ziel == null) return;
    const i = ziel;
    ziel = null;
    beiSprung(i);
  };
  balken.addEventListener('pointerdown', (e) => { balken.setPointerCapture(e.pointerId); balken.classList.add('zieht'); zeige(e); });
  balken.addEventListener('pointermove', (e) => { if (ziel != null) zeige(e); });
  balken.addEventListener('pointerup', springe);
  balken.addEventListener('pointercancel', () => {
    if (ziel == null) return;
    ziel = null;
    beiAbbruch();
  });
  balken.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    ziel = begrenzt(aktuell() + d);
    springe();
  });
}
