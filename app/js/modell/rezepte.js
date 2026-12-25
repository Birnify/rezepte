// Rezeptdaten und das, was je Rezept auf diesem Gerät eingestellt oder abgehakt ist.
import { z } from '../kern/zustand.js';

export const daten = { stand: null, rezepte: [], vorrat: [] };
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
export const setzePortionen = (r, n) => { z.portionen[r.id] = n; };

export const erledigt = (r, b) => !!z.erledigt[r.id]?.[b.id];
export const hakeAb = (r, bid, an) => { (z.erledigt[r.id] ||= {})[bid] = an; };

export const tageText = (n) => (n === 0 ? 'am Tag' : n === 1 ? 'am Vortag' : `bis ${n} Tage vorher`);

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
