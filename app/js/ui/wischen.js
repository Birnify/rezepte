// Zeile nach links wegwischen; senkrechtes Scrollen bleibt beim Browser (touch-action: pan-y).
// Vom Aufsetzen bis zum Ende wird nicht neu gezeichnet: Ein Timer, der dabei abläuft, nähme sonst die Zeile unter dem Finger weg.
import { haltZeichnenAn, lassZeichnen, wartetZeichnen, nachDemZeichnen } from '../kern/buehne.js';
import { sicher } from '../kern/einstieg.js';

const GLEITEN = 200;
const TIPP = 60; // ms, bis nach dem Loslassen der Klick da war

/** Die eine laufende Geste: { huelle, zeile, id, x, y, quer }. */
let wisch = null;
/** Steigt mit jeder Geste: Was danach noch aussteht, gilt nur, wenn keine neue begonnen hat. */
let nummer = 0;
let eingerichtet = false;

const lasse = () => { if (!wisch) lassZeichnen('wischen'); };

/** Nichts geschieht: Die Zeile geht an ihren Platz zurück. */
function brichAb() {
  if (!wisch) return;
  const { huelle, zeile, quer } = wisch;
  wisch = null;
  if (!quer) { if (wartetZeichnen()) setTimeout(lasse, TIPP); else lasse(); return; }
  const meine = nummer;
  zeile.classList.remove('zieht');
  zeile.style.transform = '';
  // Die rote Fläche bleibt, bis die Zeile wieder an ihrem Platz ist.
  setTimeout(() => {
    if (meine === nummer || wisch?.huelle !== huelle || !wisch.quer) huelle.classList.remove('offen');
    lasse();
  }, GLEITEN);
}

function richteEin() {
  if (eingerichtet) return;
  eingerichtet = true;
  // Losgelassen neben der Zeile, die Zeile verschwunden oder die Seite gewechselt: nichts bleibt hängen.
  for (const art of ['pointerup', 'pointercancel']) window.addEventListener(art, (e) => { if (e.pointerId === wisch?.id) brichAb(); });
  for (const art of ['hashchange', 'popstate', 'pagehide', 'blur']) window.addEventListener(art, brichAb);
  document.addEventListener('visibilitychange', () => { if (document.hidden) brichAb(); });
  nachDemZeichnen(() => { if (wisch && !wisch.huelle.isConnected) brichAb(); });
}

/** huelle enthält eine .wisch-zeile; beiEntfernen läuft, wenn weit genug gewischt wurde. */
export function wischbar(huelle, beiEntfernen) {
  richteEin();
  const zeile = huelle.querySelector('.wisch-zeile');
  let gewischt = false;
  const meiner = (e) => wisch?.huelle === huelle && wisch.id === e.pointerId;

  const beginne = (e) => {
    // Ein zweiter Finger auf der Zeile: Das ist kein Wisch mehr.
    if (!e.isPrimary) { if (wisch?.huelle === huelle) brichAb(); return; }
    brichAb(); // das Loslassen davor ging verloren
    gewischt = false;
    if (e.button !== 0) return;
    nummer += 1;
    wisch = { huelle, zeile, id: e.pointerId, x: e.clientX, y: e.clientY, quer: false };
    haltZeichnenAn('wischen');
  };
  const ziehe = (e) => {
    if (!meiner(e)) return;
    const dx = e.clientX - wisch.x;
    if (!wisch.quer) {
      const dy = e.clientY - wisch.y;
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      gewischt = true;
      if (Math.abs(dy) >= Math.abs(dx)) { brichAb(); return; }
      wisch.quer = true;
      try { huelle.setPointerCapture(e.pointerId); } catch { /* der Zeiger ist schon fort */ }
      huelle.classList.add('offen');
      zeile.classList.add('zieht');
    }
    zeile.style.transform = `translateX(${Math.min(0, dx)}px)`;
  };
  const beende = (e) => {
    if (!meiner(e)) return;
    if (!wisch.quer || wisch.x - e.clientX <= huelle.offsetWidth / 3) { brichAb(); return; }
    wisch = null;
    zeile.classList.remove('zieht');
    zeile.style.transform = 'translateX(-100%)';
    // Erst handeln, dann zeichnen: ein Bild für beides.
    const weg = () => { try { sicher(beiEntfernen); } finally { lasse(); } };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) weg();
    else setTimeout(weg, GLEITEN);
  };

  huelle.addEventListener('pointerdown', beginne);
  huelle.addEventListener('pointermove', ziehe);
  huelle.addEventListener('pointerup', beende);
  huelle.addEventListener('pointercancel', (e) => { if (meiner(e)) brichAb(); });
  // Nach einem Wisch darf der Klick weder zur Seite des Gerichts führen noch die Aktion der Zeile auslösen.
  huelle.addEventListener('click', (e) => {
    if (gewischt) { e.preventDefault(); e.stopPropagation(); }
    gewischt = false;
  });
}
