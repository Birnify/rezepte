// Welche Adresse welche Ansicht zeigt und welche Reiter es gibt. Die einzige Liste aller Ansichten und Bereiche.
import { adresse } from './adressen.js';
import { gerichte } from './helfer.js';
import { rezept, baustein } from './modell/rezepte.js';
import { vorgang, gerichtAus } from './modell/vorgang.js';
import { planListe, planEintrag } from './modell/plan.js';
import { uebersicht } from './ansichten/uebersicht.js';
import { rezeptSeite } from './ansichten/rezept.js';
import { bausteinSeite } from './ansichten/baustein.js';
import { plan } from './ansichten/plan.js';
import { gericht } from './ansichten/gericht.js';
import { einkauf } from './ansichten/einkauf.js';
import { bereit } from './ansichten/bereit.js';
import { kochen } from './ansichten/kochen.js';

/** Die Zahl der Gerichte im Plan am Reiter „Plan". */
const imPlan = () => {
  const n = planListe().length;
  return { zahl: n, text: `${gerichte(n)} im Plan` };
};

/** Die Reiter von links nach rechts; der erste ist die Startseite. */
export const bereiche = [
  { id: 'rezepte', name: 'Rezepte', symbol: 'rezepte', adresse: adresse.rezepte(), zuruecksetzen: uebersicht.zuruecksetzen },
  { id: 'plan', name: 'Plan', symbol: 'plan', adresse: adresse.plan(), zuruecksetzen: plan.zuruecksetzen, marke: imPlan },
  { id: 'einkauf', name: 'Einkauf', symbol: 'einkauf', adresse: adresse.einkauf(), zuruecksetzen: einkauf.zuruecksetzen }
];

// Zweiter Teil (wahlfrei): die Bausteine, die gekocht werden, als Liste „jus,teig".
const mitRezept = (ansicht) => ([rid, liste]) => (rezept(rid) ? [ansicht, [rid, liste]] : null);

/**
 * Der Vorgang. Gibt es ihn nicht mehr, führt die Adresse zum Bereitstellen seines Gerichts: Sie allein beginnt kein neues
 * Kochen. Eine Adresse von früher nennt statt der Kennung Rezept und Bausteinliste; die Ansicht findet den Vorgang dazu.
 */
function kochvorgang([kennung, liste]) {
  if (vorgang(kennung)) return [kochen, [kennung]];
  if (rezept(kennung)) return [kochen, [null, kennung, liste]];
  const rid = gerichtAus(kennung);
  return rezept(rid) ? [bereit, [rid], adresse.bereit(rid)] : null;
}

export const tabelle = {
  bereiche,
  standard: [uebersicht, []],
  routen: new Map([
    ['plan', ([rid]) => {
      if (rezept(rid) && planEintrag(rezept(rid))) return [gericht, [rid]];
      return rid ? [plan, [], adresse.plan()] : [plan, []];
    }],
    ['einkauf', ([rid]) => {
      if (rezept(rid)) return [einkauf, [rid]];
      return rid ? [einkauf, [], adresse.einkauf()] : [einkauf, []];
    }],
    ['rezept', ([rid, bid]) => {
      if (!rezept(rid)) return null;
      if (bid && baustein(rezept(rid), bid)) return [bausteinSeite, [rid, bid]];
      return bid ? [rezeptSeite, [rid], adresse.rezept(rid)] : [rezeptSeite, [rid]];
    }],
    ['bereit', mitRezept(bereit)],
    ['kochen', kochvorgang]
  ])
};
