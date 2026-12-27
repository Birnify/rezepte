// Rezeptdaten und das, was je Rezept auf diesem Gerät eingestellt oder abgehakt ist.
import { anzahl, kurz } from '../helfer.js';
import { z, speichern } from './stand.js';

/** `schrittnummern`: die eingefrorene Tabelle für alte Kochstände, siehe umwandlung.js. */
export const daten = { stand: null, rezepte: [], vorrat: [], schrittnummern: {} };
/** Den Inhalt von `daten.json` übernehmen. Ohne die Tabelle stammt er aus einer Fassung vor den Schritt-IDs und passt nicht. */
export function uebernimmDaten({ stand, rezepte, vorrat, schrittnummern }) {
  if (!Object.keys(schrittnummern || {}).length) throw new Error('daten.json ist älter als die App: Die Schrittnummern fehlen.');
  Object.assign(daten, { stand, rezepte: rezepte || [], vorrat: vorrat || [], schrittnummern });
}
export const rezept = (id) => daten.rezepte.find((r) => r.id === id);
export const baustein = (r, id) => r?.bausteine.find((b) => b.id === id);

export const portionen = (r) => z.portionen[r.id] || r.portionen;
export const faktor = (r) => portionen(r) / r.portionen;

/** Nächste Portionszahl; richtung ist -1 oder 1. Backen: nur halbe, einfache, doppelte Menge. */
export function naechstePortionen(r, richtung) {
  const n = portionen(r);
  if (r.kategorie !== 'Backen') return Math.min(48, Math.max(1, n + richtung));
  const stufen = [r.portionen / 2, r.portionen, r.portionen * 2];
  return stufen[Math.min(2, Math.max(0, stufen.indexOf(n) + richtung))];
}
export function setzePortionen(r, n) {
  z.portionen[r.id] = n;
  speichern();
}

export const erledigt = (r, b) => !!z.erledigt[r.id]?.[b.id];
/** Einen Teil abhaken oder das Häkchen zurücknehmen. */
export function hakeAb(r, bid, an) {
  (z.erledigt[r.id] ||= {})[bid] = an;
  speichern();
}

export const tageText = (n) => (n === 0 ? 'am Tag' : n === 1 ? 'am Vortag' : `bis ${n} Tage vorher`);
export const haeltText = (n) => `hält ${anzahl(n, 'Tag', 'Tage')}`;

/** Arbeitsminuten eines Bausteins; fehlt die Angabe, grob aus der Zahl der Handgriffe geschätzt. */
export const arbeitVon = (b) => b.arbeit || Math.max(5, Math.round((b.schritte.filter((x) => !x.timer).length * 2) / 5) * 5);

/** Suche in Titeln, Bausteinnamen und Zutaten, eingeschränkt auf die Kategorie (null: alle). */
export function passt(r, suche, kategorie) {
  if (kategorie && r.kategorie !== kategorie) return false;
  const q = suche.trim().toLocaleLowerCase('de');
  if (!q) return true;
  return [r.titel, r.kurztitel, r.untertitel, ...r.bausteine.flatMap((b) => [b.name, ...b.zutaten.map((x) => x.name)])]
    .some((t) => (t || '').toLocaleLowerCase('de').includes(q));
}

/** Die Treffer in der Reihenfolge ihrer Namen. */
export const trefferListe = (suche, kategorie) => daten.rezepte.filter((r) => passt(r, suche, kategorie))
  .sort((a, b) => kurz(a).localeCompare(kurz(b), 'de'));

const lose = new Map();
/** Eine Zufallszahl je Rezept, fest für die Sitzung. */
const los = (id) => lose.get(id) ?? (lose.set(id, Math.random()), lose.get(id));

/** Karussell: zuerst `vorn` (falls da), dann bis zu 8 zufällige mit Foto, wenn `mitZufall`. */
export function karussellWahl(liste, vorn, mitZufall, wuerfel = los) {
  const rest = mitZufall ? liste.filter((r) => r !== vorn && r.bild).sort((a, b) => wuerfel(a.id) - wuerfel(b.id)).slice(0, 8) : [];
  return [...(vorn ? [vorn] : []), ...rest];
}
