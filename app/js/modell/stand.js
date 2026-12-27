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

const istObjekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/**
 * Trägt der umgewandelte Stand, was die App beim Zeichnen voraussetzt? Nur das wird geprüft: Ein zu strenger Blick legte
 * einen brauchbaren Plan beiseite.
 */
const gueltig = (stand) => stand.plan.every((e) => istObjekt(e) && typeof e.rezept === 'string')
  && stand.timer.every((t) => istObjekt(t) && typeof t.id === 'string' && Number.isFinite(t.ende))
  && ['erledigt', 'einkauf', 'bereit', 'kochen'].every((feld) => Object.values(stand[feld]).every(istObjekt))
  && Object.values(stand.kochen).every((listen) => Object.values(listen).every(istObjekt));

/**
 * Neue Umwandlungen hinten anhängen; jede muss auch auf neue Stände folgenlos anwendbar sein.
 * `format`: zählt hoch, sobald eine ältere Fassung der App den Stand nicht mehr richtig lesen könnte. Sie schreibt dann
 * nichts mehr und bittet um Neuladen. Stände ohne Nummer sind Format 1.
 */
export const FORM = { format: 1, leer: LEER, schritte: [terminZuPlan, ohneEinzelEinkauf, kochStandJeListe], gueltig };

export const { z, speichern, neuLesen, gesperrt, beschaedigt } = oeffneSpeicher('rezepte.zustand', FORM);
