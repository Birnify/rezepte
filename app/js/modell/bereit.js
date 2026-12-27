// Bereitstellen: welche Teile, abzuhakende Zutaten, Geräte und für welchen Tag.
import { heute, portionenText } from '../helfer.js';
import { z, speichern } from './stand.js';
import { erledigt, faktor, portionen } from './rezepte.js';
import { terminFuer, tagVon, geplant } from './plan.js';
import { teilKey, schrittKey } from './vorgang.js';
import { aktiverVorgang, begonneneTeile, timerVon, wartenderTeil } from './lebenslauf.js';
import { timerOrt } from './timer.js';

export const bereitHaken = (r) => z.bereit[r.id] || {};
export function setzeBereit(r, key, an) {
  (z.bereit[r.id] ||= {})[key] = an;
  speichern();
}

/** Schlüssel aller Zutaten, die beim Bereitstellen abzuhaken sind. */
export const bereitSchluessel = (bausteine) => bausteine.flatMap((b) => b.zutaten.map((x, i) => `${b.id}:${i}`));

/** Geräte nur für die gekochten Bausteine; ohne Angaben an den Bausteinen die des Rezepts. */
export function geraeteFuer(r, bausteine) {
  return r.bausteine.some((b) => b.geraete?.length)
    ? [...new Set(bausteine.flatMap((b) => b.geraete || []))]
    : r.geraete || [];
}

export const geraetSchluessel = (name) => `geraet:${name}`;

/** Zähler am Tablet: dort sind auch die Geräte abzuhaken. */
export function bereitZaehler(r, bausteine) {
  const haken = bereitHaken(r);
  const zeilen = [...bereitSchluessel(bausteine), ...geraeteFuer(r, bausteine).map(geraetSchluessel)];
  return { fertig: zeilen.filter((k) => haken[k]).length, gesamt: zeilen.length };
}

/** Bei anderer Portionszahl der Satz unter dem Titel, sonst leer. */
export const portionenHinweis = (r) => (portionen(r) === r.portionen ? '' : `für ${portionenText(portionen(r))}`);

/** Was bei größerer Menge anders ist, ab der anderthalbfachen: Sätze für die graue Zeile „Größere Menge". */
export function groessereMenge(r) {
  const f = faktor(r);
  if (f < 1.5) return [];
  return ['Aufkochen und Einkochen dauern länger. Es gilt das Fertig-Zeichen, nicht die Zeit.', ...(f >= 2 ? ['Topf- und Pfannengröße prüfen.'] : [])];
}

/** Für welchen Tag: ohne genannte Liste heute; bei einer Liste ihr gemeinsamer Plantag, falls er nicht heute ist. */
export function fuerWann(r, { bausteine, genannt }) {
  if (!genannt) return 'heute';
  const t = terminFuer(r);
  const tage = t ? [...new Set(bausteine.map((b) => tagVon(t, b)))] : [];
  return tage.length === 1 && tage[0] > heute() ? tage[0] : null;
}

/** Teile, die etwas brauchen, nur, wenn das Gebrauchte erledigt, gekauft oder mitgewählt ist; wartet es noch, ist es nicht da. */
function ohneUnfertige(r, bausteine) {
  const zuMachen = geplant(r).filter((b) => !erledigt(r, b));
  let wahl = bausteine;
  for (;;) {
    const bleibt = wahl.filter((b) => !zuMachen.some((x) => x !== b && b.braucht?.includes(x.id) && !wahl.includes(x)));
    if (bleibt.length === wahl.length) return wahl;
    wahl = bleibt;
  }
}

/**
 * Die Teile zum Wählen in der Reihenfolge des Rezepts: [{ b, vorgewaehlt, erledigt, tag, laeuft, wartet }]. Vorgewählt ist,
 * was laut Auswahl (`kochAuswahl`) dran ist; was der Koch selbst ausgesucht hat, bleibt ganz. `tag`: für einen späteren Tag
 * geplant. `laeuft` ({ timer }): begonnen im laufenden Kochen und deshalb fest gewählt; `timer` endet als nächster oder ist
 * null. `wartet`: siehe `wartenderTeil`; der Teil lässt sich nicht wählen. `wartetAuf` ({ b, timer, fertig }): Ein Teil, den
 * dieser braucht, wartet noch; wählen lässt er sich trotzdem.
 */
export function teileZurWahl(r, { bausteine, ausgesucht }) {
  const vorgewaehlt = ausgesucht ? bausteine : ohneUnfertige(r, bausteine);
  const selbst = geplant(r);
  const t = terminFuer(r);
  const aktiv = aktiverVorgang(r);
  const begonnen = aktiv ? begonneneTeile(aktiv.id) : new Set();
  const eigene = aktiv ? timerVon(aktiv.id).sort((x, y) => x.ende - y.ende) : [];
  const wartende = new Map(r.bausteine.filter((b) => !begonnen.has(teilKey(r, b))).map((b) => [b, wartenderTeil(r, b)]));
  /** Im laufenden Kochen ist alles getan, nur die letzte Wartezeit läuft noch. */
  const nurTimer = (b) => {
    const timer = eigene.find((x) => timerOrt(x).b === b);
    const getan = b.schritte.every((s) => z.kochen[aktiv?.id]?.fertig.includes(schrittKey(r, b, s)));
    return timer && getan ? { timer, fertig: true } : null;
  };
  const wartetAuf = (b) => r.bausteine.filter((x) => b.braucht?.includes(x.id) && selbst.includes(x) && !erledigt(r, x))
    .map((x) => ({ b: x, ...(wartende.get(x) || nurTimer(x)) })).find((x) => x.timer) || null;
  return r.bausteine.filter((b) => selbst.includes(b) || bausteine.includes(b) || wartende.get(b)).map((b) => {
    const laeuft = begonnen.has(teilKey(r, b)) ? { timer: eigene.find((x) => timerOrt(x).b === b) || null } : null;
    const fertig = erledigt(r, b);
    const tag = t && !fertig ? tagVon(t, b) : null;
    return { b, vorgewaehlt: vorgewaehlt.includes(b), erledigt: fertig, tag: tag > heute() ? tag : null, laeuft, wartet: wartende.get(b) || null, wartetAuf: fertig || laeuft ? null : wartetAuf(b) };
  });
}

/** Der Hauptknopf: `laufend` sind die Teile des laufenden Kochens (null ohne). */
export function losText(laufend, bausteine) {
  if (!laufend) return 'Los geht\'s';
  return bausteine.every((b) => laufend.includes(b)) ? 'Weiterkochen' : 'Dazunehmen und weiterkochen';
}

/** Zähler am Telefon: nur die Zutaten. */
export function bereitStand(r, bausteine) {
  const haken = bereitHaken(r);
  const zeilen = bereitSchluessel(bausteine);
  return { fertig: zeilen.filter((k) => haken[k]).length, gesamt: zeilen.length };
}

/** Was schon abgehakt ist, mit Lagerort. */
export const schonErledigt = (r) => r.bausteine.filter((b) => erledigt(r, b))
  .map((b) => (b.vorab?.lagerung ? `${b.name} (${b.vorab.lagerung})` : b.name));
