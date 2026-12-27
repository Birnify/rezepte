// Aktionsreihe unter Rezept und Baustein: Kaufen, Einplanen, Kochen (am Teil nur dieses), dazu das Terminblatt.
import { gerichte, heute, tagKurz, tagKnapp } from '../../helfer.js';
import { adresse } from '../../adressen.js';
import { planListe, inDenPlan, einplanStand, zuSchnell } from '../../modell/plan.js';
import { hinweis } from '../../ui/hinweis.js';
import { bitteUmDauerspeicher } from '../../dienste/dauerspeicher.js';
import { ladeGeplanteFotos } from '../../dienste/fotos.js';
import { teileLink } from '../../dienste/teilen.js';
import { oeffneTermin, blattAktionen } from './terminblatt.js';

let abgelegtUm = 0;

/** Der mittlere Knopf zeigt den Zustand, sobald das Gericht im Plan ist. Er navigiert nie. */
function einplanKnopf(r) {
  const { art, datum } = einplanStand(r.id);
  if (art === 'frei') return { text: 'Einplanen', symbol: 'einplanen', aktion: 'einplanen' };
  const termin = art === 'termin';
  return {
    text: termin ? tagKnapp(datum) : 'Geplant',
    label: termin ? `Geplant für ${tagKurz(datum)}, Termin ändern` : 'Geplant, Termin setzen',
    symbol: 'geplant',
    aktion: 'terminAendern'
  };
}

export const rezeptAktionsreihe = (r) => [
  { text: 'Kaufen', symbol: 'kaufen', href: adresse.einkauf(r.id) },
  einplanKnopf(r),
  { text: 'Kochen', symbol: 'kochen', href: adresse.bereit(r.id), haupt: true }
];
/** Kaufen und Termin gelten dem ganzen Gericht und stehen dort. */
export const teilAktionsreihe = (r, b) => [{ text: 'Teil kochen', symbol: 'kochen', href: adresse.bereit(r.id, b.id), haupt: true }];

export const rezeptAktionen = (r, b) => ({
  ...blattAktionen(),
  teilen: () => {
    const name = b ? `${b.name} (${r.kurztitel || r.titel})` : r.kurztitel || r.titel;
    teileLink(name, new URL(adresse.teilen(r.id, b?.id), document.baseURI).href);
    return false;
  },
  einplanen: () => {
    inDenPlan(r.id);
    bitteUmDauerspeicher();
    ladeGeplanteFotos();
    abgelegtUm = Date.now();
    hinweis(`Im Plan · ${gerichte(planListe().length)}`, { knopf: 'Zum Plan', href: adresse.plan(), nurHier: true });
    return true;
  },
  terminAendern: () => {
    if (zuSchnell(abgelegtUm)) return false;
    oeffneTermin([r.id], false, heute());
    return true;
  }
});
