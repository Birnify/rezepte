// Köpfe, die beim Rollen oben haften (`.teilkopf`): Erst dann bekommen sie Linie und Deckung unter der Statusleiste (app.css).
let wache = null;

/** Nach jedem Zeichnen der Seite; die Köpfe sind dann neue Elemente. */
export function beobachteHaftende() {
  wache?.disconnect();
  const koepfe = document.querySelectorAll('.teilkopf');
  if (!koepfe.length || typeof IntersectionObserver === 'undefined') return;
  // Ein haftender Kopf steht genau an der oberen Kante; um 1 px verkleinert, ragt er dort hinaus.
  const oben = parseFloat(getComputedStyle(koepfe[0]).top) || 0;
  wache = new IntersectionObserver((eintraege) => {
    for (const { target, boundingClientRect, intersectionRatio } of eintraege) target.classList.toggle('haftet', intersectionRatio > 0 && intersectionRatio < 1 && boundingClientRect.top <= oben + 1);
  }, { rootMargin: `-${oben + 1}px 0px 0px 0px`, threshold: [0, 0.5, 0.9, 1] });
  koepfe.forEach((k) => wache.observe(k));
}
