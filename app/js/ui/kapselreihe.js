// Die Kapselreihe der Übersicht läuft rechts aus, solange dort noch Kapseln kommen (`mehr`, siehe app.css). Eine Kapsel mit
// Tastaturfokus rollt ganz ins Bild, auch aus dem Auslauf heraus.
const wache = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(([{ target }]) => pruefe(target));

function pruefe(reihe) {
  reihe.classList.toggle('mehr', reihe.scrollLeft + reihe.clientWidth < reihe.scrollWidth - 4);
}

/** Nach jedem Zeichnen der Seite; die Reihe ist dann ein neues Element. */
export function zeigeObMehr() {
  const reihe = document.querySelector('.chips');
  if (!reihe) return;
  reihe.addEventListener('scroll', () => pruefe(reihe), { passive: true });
  reihe.addEventListener('focusin', ({ target }) => {
    if (target.matches(':focus-visible')) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  wache?.disconnect();
  wache?.observe(reihe);
  pruefe(reihe);
}
