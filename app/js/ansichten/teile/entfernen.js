// Gericht aus dem Plan nehmen, mit „Rückgängig".
import { speichern } from '../../kern/zustand.js';
import { neuZeichnen } from '../../kern/buehne.js';
import { ausDemPlan, zurueckInDenPlan } from '../../modell/plan.js';
import { hinweis } from '../../ui/hinweis.js';

export function entfernen(rid) {
  const weg = ausDemPlan(rid);
  if (!weg) return;
  speichern();
  hinweis('Aus dem Plan genommen', {
    knopf: 'Rückgängig',
    dauer: 5000,
    tun: () => { zurueckInDenPlan(weg); speichern(); neuZeichnen(); }
  });
}
