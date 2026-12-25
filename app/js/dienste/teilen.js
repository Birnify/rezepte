// Text weitergeben: Teilen-Menü; ohne das in die Zwischenablage, zur Not zum Abschreiben anzeigen.
import { hinweis } from '../ui/hinweis.js';

export async function teilen(text, { kopiert = 'Text kopiert.', frage = 'Text zum Kopieren:' } = {}) {
  if (navigator.share) {
    try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(text);
    hinweis(kopiert);
  } catch {
    window.prompt(frage, text);
  }
}
