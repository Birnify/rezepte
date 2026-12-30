// Das Rezeptfoto groß, hoch und quer: zuerst ganz und mittig auf Schwarz, dann mit zwei Fingern größer und mit einem verschoben.
// Es liegt als Blatt über der Rezeptseite: Kreuz, Zurück-Wischen und Escape schließen es.
import { esc, kurz } from '../../helfer.js';
import { bogen } from '../../ui/bausteine.js';
import { kreuz } from '../../ui/icons.js';
import { oeffneBlatt, offenesBlatt } from '../../kern/blatt.js';

/** Seitenverhältnis der erzeugten Fotos (1216 × 832), falls das Foto im Kopf noch nicht geladen ist. */
const VERHAELTNIS = 1216 / 832;

const offen = () => (offenesBlatt()?.art === 'foto' ? offenesBlatt() : null);

/** Der Knopf um das Foto im Kopf; ohne Foto bleibt es bei der ruhigen Fläche. */
export const fotoKnopf = (r, foto) => (r.bild
  ? `<button type="button" class="fotoknopf" data-aktion="fotoGross" aria-label="Foto groß zeigen">${foto}</button>`
  : foto);

/** Die Bühne füllt den Bildschirm; darin steht das Foto so groß, wie es ganz hineinpasst. */
export function fotoBlatt(r) {
  const blatt = offen();
  if (!blatt) return '';
  return bogen(`Foto: ${kurz(r)}`, `<div class="fotobuehne" style="--v:${blatt.verhaeltnis}">`
    + `<button type="button" data-aktion="fotoZoom" aria-label="Foto vergrößern oder ganz zeigen"><img src="${esc(r.bild)}" alt="" decoding="sync" draggable="false"></button></div>`
    + `<button type="button" class="rund glas fotozu" data-aktion="blattZu" aria-label="Foto schließen">${kreuz}</button>`, 'fotoblatt');
}

const GANZ = { z: 1, x: 0, y: 0 };
const GROESSTE = 5;
const DOPPELT = 2.5; // Vergrößerung beim Doppeltipp
const DOPPELTIPP = 350; // ms zwischen zwei Tipps
const RUHE = 8; // px, bis aus dem Tipp ein Verschieben wird

/**
 * Die Lage in ihren Grenzen: nie kleiner als ganz, nie so weit verschoben, dass neben dem Foto unnötig Rand entsteht.
 * `z`: Vergrößerung; `x`, `y`: Versatz der Fotomitte zur Bildschirmmitte. `buehne`, `foto`: { b, h }, das Foto unvergrößert.
 */
export function begrenzt({ z, x, y }, buehne, foto) {
  const gross = Math.min(GROESSTE, Math.max(1, z));
  const rand = (wert, weit, platz) => { const frei = Math.max(0, (weit * gross - platz) / 2); return Math.min(frei, Math.max(-frei, wert)) || 0; };
  return { z: gross, x: rand(x, foto.b, buehne.b), y: rand(y, foto.h, buehne.h) };
}

/** Auf `z` vergrößert, und zwar so, dass die Stelle unter `punkt` (von der Bildschirmmitte aus) bei `nach` landet. */
export function gezoomt(lage, z, punkt, nach = punkt) {
  const gross = Math.min(GROESSTE, Math.max(1, z));
  return { z: gross, x: nach.x - (punkt.x - lage.x) * gross / lage.z, y: nach.y - (punkt.y - lage.y) * gross / lage.z };
}

/** Bringt das Foto in eine Lage; ohne Angabe in die gemerkte (nach dem Zeichnen und nach dem Drehen). */
function stelle(lage, weich = false) {
  const blatt = offen();
  const knopf = document.querySelector('.fotobuehne > button');
  const img = knopf?.querySelector('img');
  if (!blatt || !img) return;
  blatt.lage = begrenzt(lage ?? blatt.lage, { b: knopf.clientWidth, h: knopf.clientHeight }, { b: img.offsetWidth, h: img.offsetHeight });
  const { z, x, y } = blatt.lage;
  img.classList.toggle('weich', weich);
  img.style.transform = z === 1 ? '' : `translate(${x}px, ${y}px) scale(${z})`;
}

/** Von der Bildschirmmitte aus gerechnet. */
const vonMitte = (x, y) => ({ x: x - window.innerWidth / 2, y: y - window.innerHeight / 2 });

/** Finger, die auf dem Foto liegen: Kennung → Stelle. Einer verschiebt, zwei vergrößern um ihre Mitte. */
let finger = new Map();
let bewegt = 0; // px seit dem Aufsetzen; ab RUHE folgt aus dem Loslassen kein Tipp mehr
let letzterTipp = 0;

const griff = () => {
  const [a, b] = [...finger.values()];
  return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, weit: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, weit: 0 };
};

function bewege(e) {
  const blatt = offen();
  if (!blatt || !finger.has(e.pointerId)) return;
  const vorher = griff();
  finger.set(e.pointerId, vonMitte(e.clientX, e.clientY));
  const jetzt = griff();
  bewegt += Math.hypot(jetzt.x - vorher.x, jetzt.y - vorher.y) + Math.abs(jetzt.weit - vorher.weit);
  if (finger.size > 2 || (finger.size === 1 && bewegt < RUHE)) return;
  stelle(gezoomt(blatt.lage, blatt.lage.z * (vorher.weit ? jetzt.weit / vorher.weit : 1), vorher, jetzt));
}

/** Nach jedem Zeichnen der Rezeptseite: Griffe anbringen und die Lage wiederherstellen. */
export function richteFoto() {
  const knopf = document.querySelector('.fotobuehne > button');
  if (!knopf) return;
  finger = new Map();
  knopf.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (!finger.size) bewegt = 0;
    finger.set(e.pointerId, vonMitte(e.clientX, e.clientY));
    try { knopf.setPointerCapture(e.pointerId); } catch { /* der Zeiger ist schon fort */ }
  });
  knopf.addEventListener('pointermove', bewege);
  for (const art of ['pointerup', 'pointercancel', 'lostpointercapture']) knopf.addEventListener(art, (e) => finger.delete(e.pointerId));
  // Am Rechner: Mausrad.
  knopf.addEventListener('wheel', (e) => {
    e.preventDefault();
    const { lage } = offen() ?? {};
    if (lage) stelle(gezoomt(lage, lage.z * Math.exp(-e.deltaY / 400), vonMitte(e.clientX, e.clientY)));
  }, { passive: false });
  stelle();
}

window.addEventListener('resize', () => stelle());

export const fotoAktionen = {
  fotoGross: (knopf) => {
    const img = knopf.querySelector('img');
    if (!img) return false; // das Foto lädt nicht
    letzterTipp = 0;
    oeffneBlatt({ art: 'foto', lage: GANZ, verhaeltnis: img.naturalHeight ? img.naturalWidth / img.naturalHeight : VERHAELTNIS });
    return true;
  },
  /** Doppeltipp, oder die Taste am Knopf (`detail` 0): vergrößert an dieser Stelle, vergrößert wird wieder ganz. Zeichnet nicht neu. */
  fotoZoom: (knopf, e) => {
    const blatt = offen();
    if (!blatt) return false;
    const taste = !e?.detail;
    if (!taste && bewegt >= RUHE) { letzterTipp = 0; return false; }
    const jetzt = Date.now();
    // `detail` 2: Der Browser hat selbst einen Doppeltipp gezählt; nach einem schnellen Wischer verschluckt er den ersten Klick.
    if (!taste && e.detail !== 2 && jetzt - letzterTipp > DOPPELTIPP) { letzterTipp = jetzt; return false; }
    letzterTipp = 0;
    stelle(blatt.lage.z > 1 ? GANZ : gezoomt(GANZ, DOPPELT, taste ? { x: 0, y: 0 } : vonMitte(e.clientX, e.clientY)), true);
    return false;
  }
};
