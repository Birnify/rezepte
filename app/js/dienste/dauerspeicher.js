// Wie sicher der Speicher dieser Seite ist: den Browser bitten, ihn nicht von selbst zu leeren, und sagen, wie es steht.
// Eine Ablehnung und Browser ohne diese Funktion bleiben folgenlos.
let gefragt = false;

/** Nach dem Einplanen aufrufen: Erst ab dann gibt es etwas zu verlieren. Fragt höchstens einmal je Start. */
export async function bitteUmDauerspeicher() {
  if (gefragt) return;
  gefragt = true;
  try {
    const { storage } = navigator;
    if (!storage?.persist || await storage.persisted?.()) return;
    await storage.persist();
  } catch { /* dann eben nicht */ }
}

/** Behält der Browser den Speicher auf Dauer? Ohne Auskunft gilt: nein. */
export async function istDauerhaft() {
  try { return await navigator.storage.persisted() === true; } catch { return false; }
}

/**
 * Läuft die App am iPhone oder iPad in Safari statt vom Home-Bildschirm? Dort löscht der Browser nach 7 Tagen ohne Besuch.
 * Andere Browser und Geräte: false, der Rat dazu passt dort nicht. Das iPad gibt sich als Mac aus, hat aber Berührpunkte.
 */
export function inSafari({ userAgent = '', maxTouchPoints = 0, eigenstaendig = false }) {
  if (eigenstaendig) return false;
  const geraet = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  return geraet && /Version\/[\d.]+.*Safari\//.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|Brave/.test(userAgent);
}

export const nutztSafari = () => inSafari({
  userAgent: navigator.userAgent,
  maxTouchPoints: navigator.maxTouchPoints,
  eigenstaendig: navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches
});
