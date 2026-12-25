// Welche Adresse welche Ansicht zeigt. Die einzige Liste aller Ansichten.
import { rezept, baustein } from './modell/rezepte.js';
import { planEintrag } from './modell/plan.js';
import { uebersicht } from './ansichten/uebersicht.js';
import { rezeptSeite } from './ansichten/rezept.js';
import { bausteinSeite } from './ansichten/baustein.js';
import { plan } from './ansichten/plan.js';
import { gericht } from './ansichten/gericht.js';
import { einkauf } from './ansichten/einkauf.js';
import { bereit } from './ansichten/bereit.js';
import { kochen } from './ansichten/kochen.js';

const mitRezept = (ansicht) => ([rid]) => (rezept(rid) ? [ansicht, [rid]] : null);

export const tabelle = {
  standard: [uebersicht, []],
  routen: new Map([
    ['plan', ([rid]) => (rezept(rid) && planEintrag(rezept(rid)) ? [gericht, [rid]] : [plan, []])],
    ['einkauf', () => [einkauf, []]],
    ['rezept', ([rid, bid]) => {
      if (!rezept(rid)) return null;
      return bid && baustein(rezept(rid), bid) ? [bausteinSeite, [rid, bid]] : [rezeptSeite, [rid]];
    }],
    ['bereit', mitRezept(bereit)],
    ['kochen', mitRezept(kochen)]
  ])
};
