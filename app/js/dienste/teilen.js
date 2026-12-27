// Text weitergeben: Teilen-Menü; ohne das in die Zwischenablage, zur Not zum Abschreiben anzeigen.
import { hinweis } from '../ui/hinweis.js';

export async function teilen(text, { kopiert = 'Text kopiert.', frage = 'Text zum Kopieren:', dauer } = {}) {
  if (navigator.share) {
    try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(text);
    hinweis(kopiert, { dauer });
  } catch {
    window.prompt(frage, text);
  }
}

/**
 * Einen Verweis weitergeben: Teilen-Menü mit Titel; ohne das in die Zwischenablage.
 * Liefert 'geteilt', 'abgebrochen', 'kopiert' oder 'gezeigt'.
 */
export async function teileLink(titel, url) {
  if (navigator.share) {
    try { await navigator.share({ title: titel, url }); return 'geteilt'; } catch (e) { if (e.name === 'AbortError') return 'abgebrochen'; }
  }
  try {
    await navigator.clipboard.writeText(url);
    hinweis('Link kopiert');
    return 'kopiert';
  } catch {
    window.prompt('Link zum Kopieren:', url);
    return 'gezeigt';
  }
}
