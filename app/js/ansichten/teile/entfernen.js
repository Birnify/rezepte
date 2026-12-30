// Gericht aus dem Plan nehmen, mit „Rückgängig".
import { ausDemPlan } from '../../modell/plan.js';
import { lesung } from '../../kern/einstieg.js';
import { rezept } from '../../modell/rezepte.js';
import { kurz } from '../../helfer.js';
import { mitRueckgaengig, istGezeigt } from '../../ui/hinweis.js';

// Nacheinander Entferntes, solange die Meldung steht: „Rückgängig" holt das zuletzt Entfernte, dann die davor.
const stapel = [];
let angeboten = null; // die Meldung dazu
let gelesen = 0;

function anbieten(text) {
  angeboten = mitRueckgaengig(text, zurueckholen);
}

function zurueckholen() {
  const weg = stapel.pop();
  if (!weg) return true;
  // Geht es bei diesem nicht mehr, sind die übrigen trotzdem noch zurückzuholen.
  const ging = weg.rueckgaengig();
  if (stapel.length) anbieten(`${ging ? 'Zurückgeholt' : `${weg.name} geht nicht mehr zurück`} · noch ${stapel.length} entfernt`);
  return ging || stapel.length > 0;
}

export function entfernen(rid) {
  const weg = ausDemPlan(rid);
  if (!weg) return;
  // Was vor dem Neulesen entfernt wurde, passt nicht mehr zum Stand: Ein anderes Fenster kann es neu eingeplant haben.
  if (!istGezeigt(angeboten) || lesung() !== gelesen) stapel.length = 0;
  gelesen = lesung();
  const name = kurz(rezept(rid));
  stapel.push({ ...weg, name });
  anbieten([`${name} aus dem Plan genommen`, weg.timer && `${weg.timer} Timer beendet`, weg.mengen].filter(Boolean).join(' · '));
}
