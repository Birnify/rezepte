// Übergabe an Picnic: Die Liste geht als Text in die Zwischenablage, Claude füllt damit den Warenkorb. Bestellt wird hier nichts.
import { mengeText, portionenText, kurz } from '../helfer.js';
import { portionen } from '../modell/rezepte.js';
import { hinweis } from '../ui/hinweis.js';
import { kopiere } from './teilen.js';

export function picnicText(rezepte, zeilen) {
  const kopf = rezepte.map((r) => `${kurz(r)} (${portionenText(portionen(r))})`).join(', ');
  return [`Picnic-Warenkorb für ${kopf}:`,
    ...zeilen.map((x) => `- ${[x.menge != null ? mengeText(x.menge, x.einheit) : '', x.name].filter(Boolean).join(' ')}`)].join('\n');
}

export const picnic = {
  id: 'picnic',
  name: 'Picnic',
  symbol: 'picnic',
  art: 'direkt', // übergibt die offenen Zeilen sofort
  haupt: true,
  async uebergeben({ rezepte, zeilen }) {
    if (await kopiere(picnicText(rezepte, zeilen), 'Liste zum Kopieren:')) hinweis('Liste kopiert. In Claude einfügen – Claude füllt den Picnic-Warenkorb.');
  }
};
