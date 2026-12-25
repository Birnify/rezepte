// Bereitstellen: abzuhakende Zutaten, Geräte und für welchen Tag.
import { heute, portionenText } from '../helfer.js';
import { z, speichern } from './stand.js';
import { erledigt, faktor, portionen } from './rezepte.js';
import { terminFuer, tagVon } from './plan.js';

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
function fuerWann(r, bausteine, genannt) {
  if (!genannt) return 'heute';
  const t = terminFuer(r);
  const tage = t ? [...new Set(bausteine.map((b) => tagVon(t, b)))] : [];
  return tage.length === 1 && tage[0] > heute() ? tage[0] : null;
}

/** { fuer: 'heute' | Datum | null, vorlauf: Tage (null: gemischt), fertig, gesamt } */
export function bereitStand(r, { bausteine, genannt }) {
  const haken = bereitHaken(r);
  const zeilen = bereitSchluessel(bausteine);
  const vorlaeufe = [...new Set(bausteine.map((b) => b.vorab?.tage || 0))];
  return {
    fuer: fuerWann(r, bausteine, genannt),
    vorlauf: vorlaeufe.length === 1 ? vorlaeufe[0] : null,
    fertig: zeilen.filter((k) => haken[k]).length,
    gesamt: zeilen.length
  };
}

/** Was schon abgehakt ist, mit Lagerort. */
export const schonErledigt = (r) => r.bausteine.filter((b) => erledigt(r, b))
  .map((b) => (b.vorab?.lagerung ? `${b.name} (${b.vorab.lagerung})` : b.name));
