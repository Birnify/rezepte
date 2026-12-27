// Übergabe an Picnic: Die Liste geht als Text an Claude, Claude füllt den Warenkorb.
import { mengeText, portionenText, kurz } from '../helfer.js';
import { portionen } from '../modell/rezepte.js';
import { teilen } from './teilen.js';

export function picnicText(rezepte, zeilen) {
  const kopf = rezepte.map((r) => `${kurz(r)} (${portionenText(portionen(r))})`).join(', ');
  return [`Picnic-Warenkorb für ${kopf}:`,
    ...zeilen.map((x) => `- ${[x.menge != null ? mengeText(x.menge, x.einheit) : '', x.name].filter(Boolean).join(' ')}`)].join('\n');
}

export const picnic = {
  id: 'picnic',
  name: 'Picnic',
  symbol: 'picnic',
  art: 'direkt', // übergibt die angehakten Zeilen sofort
  haupt: true,
  uebergeben: ({ rezepte, zeilen }) => teilen(picnicText(rezepte, zeilen),
    {
      kopiert: 'Liste kopiert. In Claude einfügen – Claude füllt den Picnic-Warenkorb.', dauer: 10000, frage: 'Liste zum Kopieren:'
    })
};
