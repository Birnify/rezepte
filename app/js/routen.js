// Welche Adresse welche Ansicht zeigt und welche Reiter es gibt. Die einzige Liste aller Ansichten und Bereiche.
import { adresse } from './adressen.js';
import { gerichte } from './helfer.js';
import { rezept, baustein } from './modell/rezepte.js';
import { vorgang, gerichtAus } from './modell/vorgang.js';
import { istMenueName } from './modell/menue.js';
import { planListe, planEintrag, menues } from './modell/plan.js';
import { uebersicht } from './ansichten/uebersicht.js';
import { rezeptSeite } from './ansichten/rezept.js';
import { ganzesRezept } from './ansichten/ganz.js';
import { bausteinSeite } from './ansichten/baustein.js';
import { plan } from './ansichten/plan.js';
import { gericht } from './ansichten/gericht.js';
import { einkauf } from './ansichten/einkauf.js';
import { bereit } from './ansichten/bereit.js';
import { kochen } from './ansichten/kochen.js';
import { uebernahme } from './ansichten/uebernahme.js';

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

/** Das Rezept gibt es nicht (mehr): die Übersicht sagt es. Beim Start sieht app.js vorher nach einer neuen Fassung. */
const fehlt = () => [uebersicht, [], adresse.rezepte(), 'Dieses Rezept gibt es nicht mehr.'];

/**
 * Ein Gericht oder das Menü eines Termins („menue-2026-12-27-1900"); ist es umgelegt oder gekocht, führt die Adresse zum Plan. Zweiter Teil
 * (wahlfrei): die Bausteine, die gekocht werden, als Liste „jus,teig".
 */
function bereitstellen([rid, liste]) {
  if (rezept(rid)) return [bereit, [rid, liste]];
  if (istMenueName(rid)) return menues().some((m) => m.id === rid) ? [bereit, [rid]] : [plan, [], adresse.plan()];
  return rid ? fehlt() : null;
}

/**
 * Der Vorgang. Gibt es ihn nicht mehr, führt die Adresse zum Bereitstellen seines Gerichts: Sie allein beginnt kein neues
 * Kochen. Eine Adresse von früher nennt statt der Kennung Rezept und Bausteinliste; die Ansicht findet den Vorgang dazu.
 */
function kochvorgang([kennung, liste]) {
  if (vorgang(kennung)) return [kochen, [kennung]];
  if (rezept(kennung)) return [kochen, [null, kennung, liste]];
  const rid = gerichtAus(kennung);
  if (rezept(rid)) return [bereit, [rid], adresse.bereit(rid)];
  if (istMenueName(rid)) return [plan, [], adresse.plan()]; // ein beendetes Menü
  return rid ? fehlt() : null;
}

export const tabelle = {
  bereiche,
  standard: [uebersicht, []],
  routen: new Map([
    ['plan', ([rid]) => {
      if (rezept(rid) && planEintrag(rezept(rid))) return [gericht, [rid]];
      if (rid && !rezept(rid)) return fehlt();
      return rid ? [plan, [], adresse.plan()] : [plan, []];
    }],
    ['einkauf', ([rid]) => {
      if (rezept(rid)) return [einkauf, [rid]];
      return rid ? fehlt() : [einkauf, []];
    }],
    ['rezept', ([rid, bid]) => {
      if (!rezept(rid)) return rid ? fehlt() : null;
      if (bid === 'ganz') return [ganzesRezept, [rid]];
      if (bid && baustein(rezept(rid), bid)) return [bausteinSeite, [rid, bid]];
      return bid ? [rezeptSeite, [rid], adresse.rezept(rid)] : [rezeptSeite, [rid]];
    }],
    ['bereit', bereitstellen],
    ['kochen', kochvorgang],
    // Das Paket ist der halbe Haushalt: Es bleibt nicht in Adresszeile, Verlauf und Teilen-Menü stehen.
    ['uebernahme', ([paket]) => (paket ? [uebernahme, [paket], adresse.uebernahme()] : [uebernahme, []])]
  ])
};
