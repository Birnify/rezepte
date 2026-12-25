// Selbstblätterndes Karussell.
let takt = null;

/** Blättert alle 5 Sekunden weiter; hört auf, sobald man selbst wischt oder tippt. */
export function karussellStarten() {
  clearInterval(takt);
  const k = document.getElementById('karussell');
  if (!k || k.children.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const halt = () => clearInterval(takt);
  k.addEventListener('pointerdown', halt, { once: true });
  k.addEventListener('wheel', halt, { once: true, passive: true });
  takt = setInterval(() => {
    if (!k.isConnected) return clearInterval(takt);
    const weiter = k.scrollLeft + k.clientWidth >= k.scrollWidth - 4 ? 0 : k.scrollLeft + k.clientWidth + 12;
    k.scrollTo({ left: weiter, behavior: 'smooth' });
  }, 5000);
}
