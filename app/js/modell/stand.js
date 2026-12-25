// Der gespeicherte Stand: Grundwerte und die Umwandlung alter Stände.
// `z` lesen und ändern nur die Module in modell/; alle anderen rufen deren Funktionen.
import { oeffneSpeicher } from '../kern/zustand.js';

export const STANDARD_ZEIT = '19:00';

const LEER = { portionen: {}, plan: [], erledigt: {}, einkauf: {}, bereit: {}, kochen: {}, timer: [] };

/** Ein einzelner Termin und die Vorauswahl werden zu Plan-Einträgen. */
function terminZuPlan(stand) {
  const lege = (rid, datum, zeit) => {
    if (rid && !stand.plan.some((e) => e.rezept === rid)) stand.plan.push({ rezept: rid, datum, zeit: zeit || STANDARD_ZEIT, tage: {} });
  };
  lege(stand.termin?.rezept, stand.termin?.datum || null, stand.termin?.zeit);
  lege(stand.planRezept, null);
  delete stand.termin;
  delete stand.planRezept;
}

/** Der gemerkte Einzel-Einkauf entfällt. */
function ohneEinzelEinkauf(stand) {
  delete stand.einkaufRezept;
}

/** Der Kochstand hängt an der Liste der Bausteine. */
function kochStandJeListe(stand) {
  for (const [rid, s] of Object.entries(stand.kochen)) {
    if (s?.schluessel != null) stand.kochen[rid] = { [s.schluessel]: { i: s.i } };
  }
}

/** Neue Umwandlungen hinten anhängen; jede muss auch auf neue Stände folgenlos anwendbar sein. */
export const FORM = { leer: LEER, schritte: [terminZuPlan, ohneEinzelEinkauf, kochStandJeListe] };

export const { z, speichern } = oeffneSpeicher('rezepte.zustand', FORM);
