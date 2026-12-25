// Lage des Bildschirms: 'telefon', 'hoch' oder 'quer'. Die Grenzen stehen allein in app.css (Variable `--lage`).
let gelesen = null; // wofür zuletzt gezeichnet wurde

export function lage() {
  gelesen = getComputedStyle(document.documentElement).getPropertyValue('--lage').trim() || 'telefon';
  return gelesen;
}

/** Ruft `tun()`, sobald die Lage nicht mehr die zuletzt gezeichnete ist (Drehen, Fenstergröße). */
export function beiLagewechsel(tun) {
  window.addEventListener('resize', () => {
    const vorher = gelesen;
    if (vorher && lage() !== vorher) tun();
  });
}
