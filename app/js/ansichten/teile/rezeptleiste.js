// Aktionsreihe unter Rezept und Baustein: Einkauf, Planen, Kochen.
import { z, speichern } from '../../kern/zustand.js';
import { planEintrag, planListe, inDenPlan } from '../../modell/plan.js';
import { anzahl } from '../../helfer.js';
import { band } from '../../ui/leisten.js';
import { hinweis } from '../../ui/hinweis.js';

export const kochBand = (r) => band([
  { text: 'Einkauf', symbol: 'einkauf', href: '#/einkauf', aktion: 'einkaufFuer' },
  planEintrag(r)
    ? { text: 'Im Plan', symbol: 'plan', href: `#/plan/${r.id}` }
    : { text: 'Planen', symbol: 'plan', aktion: 'planFuer' },
  { text: 'Kochen', symbol: 'kochen', href: `#/bereit/${r.id}`, haupt: true }
]);

export const bandAktionen = (r) => ({
  einkaufFuer: () => { z.einkaufRezept = r.id; speichern(); },
  planFuer: () => {
    inDenPlan(r.id);
    speichern();
    const n = planListe().length;
    hinweis(`Im Plan · ${anzahl(n, 'Gericht', 'Gerichte')}`, { knopf: 'Zum Plan', href: '#/plan', dauer: 5000 });
    return true;
  }
});
