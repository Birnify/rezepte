// Bereitstellen: welche Teile, abzuhakende Zutaten, Geräte und für welchen Tag.
import { heute, portionenText } from '../helfer.js';
import { z, speichern } from './stand.js';
import { erledigt, faktor, portionen } from './rezepte.js';
import { terminFuer, tagVon, geplant } from './plan.js';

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
export function portionenHinweis(r) {
  const f = faktor(r);
  if (f === 1) return '';
  return `für ${portionenText(portionen(r))}${f >= 2 ? ' · Topf- und Pfannengröße prüfen' : ''}`;
}

/** Für welchen Tag: ohne genannte Liste heute; bei einer Liste ihr gemeinsamer Plantag, falls er nicht heute ist. */
export function fuerWann(r, { bausteine, genannt }) {
  if (!genannt) return 'heute';
  const t = terminFuer(r);
  const tage = t ? [...new Set(bausteine.map((b) => tagVon(t, b)))] : [];
  return tage.length === 1 && tage[0] > heute() ? tage[0] : null;
}

/** Teile, die etwas brauchen, nur, wenn das Gebrauchte erledigt, gekauft oder mitgewählt ist. */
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
 * Die Teile zum Wählen in der Reihenfolge des Rezepts: [{ b, vorgewaehlt, erledigt, tag }]. Vorgewählt ist, was laut
 * Auswahl (`kochAuswahl`) dran ist; was der Koch selbst ausgesucht hat, bleibt ganz. `tag`: für einen späteren Tag geplant.
 */
export function teileZurWahl(r, { bausteine, ausgesucht }) {
  const vorgewaehlt = ausgesucht ? bausteine : ohneUnfertige(r, bausteine);
  const selbst = geplant(r);
  const t = terminFuer(r);
  return r.bausteine.filter((b) => selbst.includes(b) || bausteine.includes(b)).map((b) => {
    const fertig = erledigt(r, b);
    const tag = t && !fertig ? tagVon(t, b) : null;
    return { b, vorgewaehlt: vorgewaehlt.includes(b), erledigt: fertig, tag: tag > heute() ? tag : null };
  });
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
