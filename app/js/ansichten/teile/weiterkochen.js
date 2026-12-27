// Die Kapsel „Weiterkochen" in der unteren Zone.
import { registriereAktion } from '../../kern/buehne.js';
import { adresse } from '../../adressen.js';
import { kurz } from '../../helfer.js';
import { laufendesKochen } from '../../modell/kochen.js';
import { timerVon } from '../../modell/lebenslauf.js';
import { verwirf } from '../../modell/abschluss.js';
import { stelleText } from '../../modell/kochfolge.js';
import { mitRueckgaengig } from '../../ui/hinweis.js';

export function weiterkochen() {
  const k = laufendesKochen();
  if (!k) return null;
  return { titel: kurz(k.r), stelle: stelleText(k.r, k.bausteine), href: adresse.kochen(k.id), key: k.id, timer: timerVon(k.id).length };
}

/** „Verwerfen" an der Kapsel und beim Bereitstellen (`data-key`: der Vorgang). */
registriereAktion('verwerfen', (ziel) => {
  const weg = verwirf(ziel.dataset.key);
  if (!weg) return false;
  mitRueckgaengig(weg.text, weg.rueckgaengig);
  return true;
});
