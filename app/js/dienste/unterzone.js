// Die untere Zone jeder Seite: Die Ansicht sagt in `leiste`, was sie braucht ({ reiter, aktionen, art }),
// hier kommen Bereich, Zahl im Plan und das laufende Kochen dazu.
import { speichern } from '../kern/zustand.js';
import { registriereAktion, neuZeichnen } from '../kern/buehne.js';
import { bereich, teile } from '../kern/router.js';
import { kurz } from '../helfer.js';
import { planListe } from '../modell/plan.js';
import { laufendesKochen, verwerfeKochen } from '../modell/kochen.js';
import { untereLeiste, weiterKapsel } from '../ui/leisten.js';
import { hinweis } from '../ui/hinweis.js';

function weiterkochen() {
  const k = laufendesKochen();
  if (!k) return '';
  const ziel = `${k.r.id}/${k.liste}`;
  return weiterKapsel({ titel: kurz(k.r), schritt: k.i + 1, href: `#/kochen/${ziel}`, key: ziel });
}

/** Nach jedem Zeichnen. „Weiterkochen" steht nur dort, wo auch die Reiter stehen. */
export function zeichnen({ leiste }) {
  document.getElementById('leiste').innerHTML = leiste
    ? untereLeiste({ ...leiste, reiter: leiste.reiter && { aktiv: bereich(), imPlan: planListe().length } })
    : '';
  document.getElementById('weiterkochen').innerHTML = leiste?.reiter ? weiterkochen() : '';
}

// Ein Reiter führt zur Hauptansicht; steht man schon dort, rollt er nach oben.
registriereAktion('bereich', (ziel, ereignis) => {
  if (teile(location.hash).join('/') !== teile(ziel.getAttribute('href')).join('/')) return;
  ereignis.preventDefault();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

registriereAktion('weiterWeg', (ziel) => {
  const [rid, liste] = ziel.dataset.key.split('/');
  const zurueck = verwerfeKochen(rid, liste);
  if (!zurueck) return false;
  speichern();
  hinweis('Weiterkochen verworfen', { knopf: 'Rückgängig', dauer: 5000, tun: () => { zurueck(); speichern(); neuZeichnen(); } });
  return true;
});
