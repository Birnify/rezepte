// Gericht aus dem Plan nehmen, mit „Rückgängig".
import { ausDemPlan } from '../../modell/plan.js';
import { lesung } from '../../kern/einstieg.js';
import { mitRueckgaengig } from '../../ui/hinweis.js';

// Kurz nacheinander Entferntes: „Rückgängig" holt das zuletzt Entfernte, dann die davor.
const stapel = [];
let angeboten = 0;
let gelesen = 0;

function anbieten(text) {
  angeboten = Date.now();
  mitRueckgaengig(text, zurueckholen);
}

function zurueckholen() {
  const weg = stapel.pop();
  if (!weg) return true;
  if (!weg.rueckgaengig()) { stapel.length = 0; return false; }
  if (stapel.length) anbieten(`Zurückgeholt · noch ${stapel.length} entfernt`);
  return true;
}

export function entfernen(rid) {
  const weg = ausDemPlan(rid);
  if (!weg) return;
  // Was vor dem Neulesen entfernt wurde, passt nicht mehr zum Stand: Ein anderes Fenster kann es neu eingeplant haben.
  if (Date.now() - angeboten > 5000 || lesung() !== gelesen) stapel.length = 0;
  gelesen = lesung();
  stapel.push(weg);
  anbieten('Aus dem Plan genommen');
}
