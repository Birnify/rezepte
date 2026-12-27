// Die Kapselreihe der Übersicht läuft rechts aus, solange dort noch Kapseln kommen (`mehr`, siehe app.css).
const wache = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(([{ target }]) => pruefe(target));

function pruefe(reihe) {
  reihe.classList.toggle('mehr', reihe.scrollLeft + reihe.clientWidth < reihe.scrollWidth - 4);
}

/** Nach jedem Zeichnen der Seite; die Reihe ist dann ein neues Element. */
export function zeigeObMehr() {
  const reihe = document.querySelector('.chips');
  if (!reihe) return;
  reihe.addEventListener('scroll', () => pruefe(reihe), { passive: true });
  wache?.disconnect();
  wache?.observe(reihe);
  pruefe(reihe);
}
