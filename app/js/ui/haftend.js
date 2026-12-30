// „Ganzes Rezept“: Köpfe, die beim Rollen oben haften (`.teilkopf`), und daneben der Zurück-Pfeil. Erst wenn ein Kopf haftet, bekommt er
// Linie und Deckung unter der Statusleiste und rückt am Telefon neben den Pfeil (app.css).
let wache = null;

/** Sobald die Seite rollt, wird aus der Kapsel mit dem Zielnamen der runde Pfeil. */
const zeigeGerollt = () => document.querySelector('.kopfzeile:has(+ .ganzseite)')?.classList.toggle('gerollt', window.scrollY > 8);
globalThis.window?.addEventListener?.('scroll', zeigeGerollt, { passive: true });

/** Nach jedem Zeichnen der Seite; die Köpfe sind dann neue Elemente. */
export function beobachteHaftende() {
  wache?.disconnect();
  const koepfe = [...document.querySelectorAll('.teilkopf')];
  if (!koepfe.length || typeof IntersectionObserver === 'undefined') return;
  zeigeGerollt();
  // Ein haftender Kopf steht genau an der oberen Kante; um 1 px verkleinert, ragt er dort hinaus.
  const oben = parseFloat(getComputedStyle(koepfe[0]).top) || 0;
  // Nach dem Neuzeichnen gleich richtig, ohne dass der Kopf noch einmal zur Seite rückt; Bewegung gibt es erst danach.
  const lagen = koepfe.map((k) => k.getBoundingClientRect());
  koepfe.forEach((k, i) => k.classList.toggle('haftet', lagen[i].top <= oben + 1 && lagen[i].bottom > oben + 1));
  requestAnimationFrame(() => requestAnimationFrame(() => koepfe.forEach((k) => k.classList.add('bewegt'))));
  wache = new IntersectionObserver((eintraege) => {
    for (const { target, boundingClientRect, intersectionRatio } of eintraege) target.classList.toggle('haftet', intersectionRatio > 0 && intersectionRatio < 1 && boundingClientRect.top <= oben + 1);
  }, { rootMargin: `-${oben + 1}px 0px 0px 0px`, threshold: [0, 0.5, 0.9, 1] });
  koepfe.forEach((k) => wache.observe(k));
}
