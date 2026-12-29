// Zeile nach links wegwischen; senkrechtes Scrollen bleibt beim Browser (touch-action: pan-y).
import { sicher } from '../kern/einstieg.js';

/** huelle enthält eine .wisch-zeile; beiEntfernen läuft, wenn weit genug gewischt wurde. */
export function wischbar(huelle, beiEntfernen) {
  const zeile = huelle.querySelector('.wisch-zeile');
  let start = null;
  let quer = false;
  let gewischt = false;

  const zurueck = () => {
    start = null;
    quer = false;
    zeile.classList.remove('zieht');
    zeile.style.transform = '';
    // Die rote Fläche bleibt, bis die Zeile wieder an ihrem Platz ist.
    setTimeout(() => { if (!quer) huelle.classList.remove('offen'); }, 200);
  };
  const beginne = (e) => {
    gewischt = false;
    start = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
  };
  const ziehe = (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    if (!quer) {
      const dy = e.clientY - start.y;
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      gewischt = true;
      if (Math.abs(dy) >= Math.abs(dx)) { start = null; return; }
      quer = true;
      huelle.setPointerCapture(e.pointerId);
      huelle.classList.add('offen');
      zeile.classList.add('zieht');
    }
    zeile.style.transform = `translateX(${Math.min(0, dx)}px)`;
  };
  const beende = (e) => {
    if (!quer || start.x - e.clientX <= huelle.offsetWidth / 3) return zurueck();
    start = null;
    zeile.classList.remove('zieht');
    zeile.style.transform = 'translateX(-100%)';
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) sicher(beiEntfernen);
    else setTimeout(() => sicher(beiEntfernen), 200);
  };

  huelle.addEventListener('pointerdown', beginne);
  huelle.addEventListener('pointermove', ziehe);
  huelle.addEventListener('pointerup', beende);
  huelle.addEventListener('pointercancel', zurueck);
  // Nach einem Wisch darf der Klick weder zur Seite des Gerichts führen noch die Aktion der Zeile auslösen.
  huelle.addEventListener('click', (e) => {
    if (gewischt) { e.preventDefault(); e.stopPropagation(); }
    gewischt = false;
  });
}
