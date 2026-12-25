// Übergabe an Picnic: Die Liste geht als Text an Claude, Claude füllt den Warenkorb.
import { mengeText, anzahl, kurz } from '../helfer.js';
import { portionen } from '../modell/rezepte.js';
import { hinweis } from '../ui/hinweis.js';

export function picnicText(rezepte, zeilen) {
  const kopf = rezepte.map((r) => `${kurz(r)} (${anzahl(portionen(r), 'Portion', 'Portionen')})`).join(', ');
  return [`Picnic-Warenkorb für ${kopf}:`,
    ...zeilen.map((x) => `- ${[x.menge != null ? mengeText(x.menge, x.einheit) : '', x.name].filter(Boolean).join(' ')}`)].join('\n');
}

/** Teilen-Menü; ohne das in die Zwischenablage, zur Not zum Abschreiben anzeigen. */
export async function teilen(text) {
  if (navigator.share) {
    try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(text);
    hinweis('Liste kopiert. Jetzt Claude geben.');
  } catch {
    window.prompt('Liste zum Kopieren:', text);
  }
}
