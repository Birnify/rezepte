// Gericht aus dem Plan nehmen, mit „Rückgängig".
import { ausDemPlan, zurueckInDenPlan } from '../../modell/plan.js';
import { mitRueckgaengig } from '../../ui/hinweis.js';

// Kurz nacheinander Entferntes: „Rückgängig" holt das zuletzt Entfernte, dann die davor.
const stapel = [];
let angeboten = 0;

function anbieten(text) {
  angeboten = Date.now();
  mitRueckgaengig(text, zurueckholen);
}

function zurueckholen() {
  const weg = stapel.pop();
  if (!weg) return;
  zurueckInDenPlan(weg);
  if (stapel.length) anbieten(`Zurückgeholt · noch ${stapel.length} entfernt`);
}

export function entfernen(rid) {
  const weg = ausDemPlan(rid);
  if (!weg) return;
  if (Date.now() - angeboten > 5000) stapel.length = 0;
  stapel.push(weg);
  anbieten('Aus dem Plan genommen');
}
