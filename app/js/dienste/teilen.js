// Weitergeben: Teilen-Menü oder Zwischenablage, zur Not zum Abschreiben anzeigen.
import { hinweis } from '../ui/hinweis.js';

/** In die Zwischenablage; geht das nicht, zum Abschreiben anzeigen. Liefert, ob kopiert ist. */
export async function kopiere(text, frage = 'Link zum Kopieren:') {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    window.prompt(frage, text);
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
