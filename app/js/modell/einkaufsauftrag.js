// Wofür die Einkaufsseite gerade einkauft.
import { rezept, erledigt } from './rezepte.js';
import { einkaufsWahl } from './einkauf.js';
import { PLAN_LISTE } from './gedeckt.js';
import { planListe, nachDatum, terminFuer, geplant, tagVon } from './plan.js';

/**
 * Mit `rid` nur dieses Rezept (`fest`), sonst die gewählten Gerichte aus dem Plan. `einzeln` ist das eine Rezept, wenn
 * die Liste nur eines meint; `stand` ist die Liste, wie gedeckt.js sie kennt (ein Rezept oder der Plan).
 */
export function einkaufsAuftrag(rid) {
  const fest = rezept(rid) || null;
  const eintraege = fest ? [] : [...planListe()].sort(nachDatum);
  const rezepte = fest ? [fest] : einkaufsWahl(eintraege).map((e) => rezept(e.rezept));
  const einzeln = fest || (eintraege.length === 1 ? rezepte[0] || null : null);
  return { fest, eintraege, rezepte, einzeln, stand: fest ? fest.id : PLAN_LISTE };
}

/** Eingekauft sein muss vor dem ersten Tag, an dem etwas vorbereitet wird; ohne Termine null. */
export function gebrauchtAb(rezepte) {
  return rezepte.flatMap((r) => {
    const t = terminFuer(r);
    return t ? geplant(r).filter((b) => !erledigt(r, b)).map((b) => tagVon(t, b)) : [];
  }).sort()[0] || null;
}
