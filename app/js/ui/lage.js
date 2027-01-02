// Lage des Bildschirms: 'telefon', 'hoch' oder 'quer'. Die Grenzen stehen allein in app.css (Variable `--lage`).
let gelesen = null; // wofür zuletzt gezeichnet wurde

export function lage() {
  gelesen = getComputedStyle(document.documentElement).getPropertyValue('--lage').trim() || 'telefon';
  return gelesen;
}

/** Ab der Tablet-Grenze stehen die Seiten in zwei Spalten. */
export const breit = () => lage() !== 'telefon';

/** Zu niedrig für eine Kochkarte mit festem Fuß (Telefon quer, 200 % Zoom)? */
export const istNiedrig = () => getComputedStyle(document.documentElement).getPropertyValue('--niedrig').trim() === '1';

/** Ist neben der Karte Platz für ein Foto im Kopf? Nicht im niedrigen Fenster und nicht bei großem Zoom. */
export const platzFuerBand = () => getComputedStyle(document.documentElement).getPropertyValue('--bandplatz').trim() === '1';

/** Ruft `tun()`, sobald die Lage nicht mehr die zuletzt gezeichnete ist (Drehen, Fenstergröße). */
const horcher = [];
export function beiLagewechsel(tun) {
  if (horcher.push(tun) > 1) return;
  window.addEventListener('resize', () => {
    const vorher = gelesen;
    if (vorher && lage() !== vorher) horcher.forEach((x) => x());
  });
}
