// Lage des Bildschirms: 'telefon', 'hoch' oder 'quer'. Die Grenzen stehen allein in app.css (Variable `--lage`).
let gelesen = null; // wofür zuletzt gezeichnet wurde

export function lage() {
  gelesen = getComputedStyle(document.documentElement).getPropertyValue('--lage').trim() || 'telefon';
  return gelesen;
}

/** Zu niedrig für eine Kochkarte mit festem Fuß (Telefon quer, 200 % Zoom)? */
export const istNiedrig = () => getComputedStyle(document.documentElement).getPropertyValue('--niedrig').trim() === '1';

/** Ruft `tun()`, sobald die Lage nicht mehr die zuletzt gezeichnete ist (Drehen, Fenstergröße). */
export function beiLagewechsel(tun) {
  window.addEventListener('resize', () => {
    const vorher = gelesen;
    if (vorher && lage() !== vorher) tun();
  });
}
