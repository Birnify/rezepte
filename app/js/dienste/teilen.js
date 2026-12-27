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

/** In die Zwischenablage; geht das nicht, zum Abschreiben anzeigen. Liefert, ob kopiert ist. */
export async function kopiere(url) {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    window.prompt('Link zum Kopieren:', url);
    return false;
  }
}

/** Der Text aus der Zwischenablage; null, wenn der Browser oder der Nutzer es nicht erlaubt. */
export async function ausZwischenablage() {
  try { return await navigator.clipboard.readText(); } catch { return null; }
}

/**
 * Einen Verweis weitergeben: Teilen-Menü mit Titel; ohne das in die Zwischenablage. `still`: „Link kopiert." sagt der Aufrufer.
 * Liefert 'geteilt', 'abgebrochen', 'kopiert' oder 'gezeigt'.
 */
export async function teileLink(titel, url, { still } = {}) {
  if (navigator.share) {
    try { await navigator.share({ title: titel, url }); return 'geteilt'; } catch (e) { if (e.name === 'AbortError') return 'abgebrochen'; }
  }
  if (!await kopiere(url)) return 'gezeigt';
  if (!still) hinweis('Link kopiert.');
  return 'kopiert';
}
