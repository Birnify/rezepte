// „Fertig" am Ende des Kochens.
import { anzahl } from '../helfer.js';
import { z, speichern } from './stand.js';
import { erledigt, hakeAb } from './rezepte.js';
import { planEintrag, geplant, ausDemPlan, zurueckInDenPlan } from './plan.js';
import { listenText } from './kochen.js';
import { beendeGekochteTimer } from './timer.js';

/**
 * Kochstand und Bereitstellen leeren, erledigte Timer beenden und, wenn das Gericht im Plan ist, die gekochten Bausteine abhaken.
 * Ist damit alles erledigt, verlässt das Gericht den Plan. Liefert die Zahl der neu abgehakten, ob es den Plan
 * verlassen hat und wie man alles zurücknimmt.
 */
export function fertigGekocht(r, bausteine, jetzt = Date.now()) {
  const liste = listenText(bausteine);
  const stand = z.kochen[r.id]?.[liste];
  if (stand) delete z.kochen[r.id][liste];
  const timerZurueck = beendeGekochteTimer(r, bausteine, jetzt);
  const bereit = z.bereit[r.id];
  delete z.bereit[r.id];
  const imPlan = !!planEintrag(r);
  const neu = imPlan ? bausteine.filter((b) => !erledigt(r, b)) : [];
  neu.forEach((b) => hakeAb(r, b.id, true));
  const teile = imPlan ? geplant(r) : [];
  let weg = null;
  let andere = null;
  if (teile.length && teile.every((b) => erledigt(r, b))) {
    andere = z.kochen[r.id];
    delete z.kochen[r.id];
    weg = ausDemPlan(r.id);
  }
  speichern();
  return {
    anzahl: neu.length,
    ausDemPlan: !!weg,
    rueckgaengig() {
      if (weg) zurueckInDenPlan(weg);
      if (andere) z.kochen[r.id] = andere;
      neu.forEach((b) => hakeAb(r, b.id, false));
      if (stand) (z.kochen[r.id] ||= {})[liste] = stand;
      timerZurueck();
      if (bereit) z.bereit[r.id] = bereit;
      speichern();
    }
  };
}

/** Die Meldung zum Abschluss; null, wenn sich am Plan nichts geändert hat. */
export function abschlussText({ anzahl: teile, ausDemPlan: weg }) {
  if (weg) return 'Gekocht · aus dem Plan genommen';
  return teile ? `${anzahl(teile, 'Teil', 'Teile')} erledigt` : null;
}
