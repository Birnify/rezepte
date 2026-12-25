// Die Kapsel „Weiterkochen" in der unteren Zone.
import { registriereAktion } from '../../kern/buehne.js';
import { adresse } from '../../adressen.js';
import { kurz } from '../../helfer.js';
import { laufendesKochen, verwerfeKochen } from '../../modell/kochen.js';
import { mitRueckgaengig } from '../../ui/hinweis.js';

export function weiterkochen() {
  const k = laufendesKochen();
  if (!k) return null;
  return { titel: kurz(k.r), schritt: k.i + 1, href: adresse.kochen(k.r.id, k.liste), key: `${k.r.id}/${k.liste}` };
}

registriereAktion('weiterWeg', (ziel) => {
  const [rid, liste] = ziel.dataset.key.split('/');
  const zurueckholen = verwerfeKochen(rid, liste);
  if (!zurueckholen) return false;
  mitRueckgaengig('Weiterkochen verworfen', zurueckholen);
  return true;
});
