// Aktionsreihe unter Rezept und Baustein: Kaufen, Einplanen, Kochen (am Baustein nur diesen), dazu das Terminblatt.
import { speichern } from '../../kern/zustand.js';
import { offenesBlatt } from '../../kern/blatt.js';
import { anzahl, heute, tagKurz, tagKnapp } from '../../helfer.js';
import { planListe, inDenPlan, einplanStand, zuSchnell } from '../../modell/plan.js';
import { hinweis } from '../../ui/hinweis.js';
import { oeffneTermin, terminBlatt, blattAktionen } from './terminblatt.js';

let abgelegtUm = 0;

/** Der mittlere Knopf zeigt den Zustand, sobald das Gericht im Plan ist. Er navigiert nie. */
function einplanKnopf(r) {
  const { art, datum } = einplanStand(r.id);
  if (art === 'frei') return { text: 'Einplanen', symbol: 'einplanen', aktion: 'planFuer' };
  const termin = art === 'termin';
  return {
    text: termin ? tagKnapp(datum) : 'Geplant',
    label: termin ? `Geplant für ${tagKurz(datum)}, Termin ändern` : 'Geplant, Termin setzen',
    symbol: 'geplant',
    aktion: 'geplant'
  };
}

export const rezeptAktionsreihe = (r, bid) => [
  { text: 'Kaufen', symbol: 'kaufen', href: `#/einkauf/${r.id}` },
  einplanKnopf(r),
  {
    ...(bid ? { text: 'Diesen Teil kochen', kurz: 'Teil kochen' } : { text: 'Kochen' }),
    symbol: 'kochen', href: `#/bereit/${r.id}${bid ? `/${bid}` : ''}`, haupt: true
  }
];

export const rezeptBlatt = () => (offenesBlatt()?.art === 'termin' ? terminBlatt() : '');

export const rezeptAktionen = (r) => ({
  ...blattAktionen,
  planFuer: () => {
    inDenPlan(r.id);
    speichern();
    abgelegtUm = Date.now();
    const n = planListe().length;
    hinweis(`Im Plan · ${anzahl(n, 'Gericht', 'Gerichte')}`, { knopf: 'Zum Plan', href: '#/plan', dauer: 5000 });
    return true;
  },
  geplant: () => {
    if (zuSchnell(abgelegtUm)) return false;
    oeffneTermin([r.id], false, heute());
    return true;
  }
});
