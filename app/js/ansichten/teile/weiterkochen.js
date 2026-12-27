// Die Kapsel „Weiterkochen" in der unteren Zone.
import { registriereAktion } from '../../kern/buehne.js';
import { adresse } from '../../adressen.js';
import { kurz } from '../../helfer.js';
import { laufendesKochen } from '../../modell/kochen.js';
import { verwerfeKochen } from '../../modell/vorgang.js';
import { stelleText } from '../../modell/kochfolge.js';
import { mitRueckgaengig } from '../../ui/hinweis.js';

export function weiterkochen() {
  const k = laufendesKochen();
  if (!k) return null;
  return { titel: kurz(k.r), stelle: stelleText(k.r, k.bausteine), href: adresse.kochen(k.id), key: k.id };
}

registriereAktion('weiterWeg', (ziel) => {
  const zurueckholen = verwerfeKochen(ziel.dataset.key);
  if (!zurueckholen) return false;
  mitRueckgaengig('Weiterkochen verworfen', zurueckholen);
  return true;
});
