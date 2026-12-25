// Gericht aus dem Plan nehmen, mit „Rückgängig".
import { speichern } from '../../kern/zustand.js';
import { neuZeichnen } from '../../kern/buehne.js';
import { ausDemPlan, zurueckInDenPlan } from '../../modell/plan.js';
import { hinweis } from '../../ui/hinweis.js';

const DAUER = 5000;
// Kurz nacheinander Entferntes: „Rückgängig" holt das zuletzt Entfernte, dann die davor.
const stapel = [];
let angeboten = 0;

function anbieten(text) {
  angeboten = Date.now();
  hinweis(text, { knopf: 'Rückgängig', dauer: DAUER, tun: zurueckholen });
}

function zurueckholen() {
  const weg = stapel.pop();
  if (!weg) return;
  zurueckInDenPlan(weg);
  speichern();
  neuZeichnen();
  if (stapel.length) anbieten(`Zurückgeholt · noch ${stapel.length} entfernt`);
}

export function entfernen(rid) {
  const weg = ausDemPlan(rid);
  if (!weg) return;
  speichern();
  if (Date.now() - angeboten > DAUER) stapel.length = 0;
  stapel.push(weg);
  anbieten('Aus dem Plan genommen');
}
