// Ableitungen aus Rezeptdaten und Gerätezustand. Kein DOM.
import { z, einkaufStand } from './zustand.js';
import { heute, tagMinus, skaliere } from './helfer.js';

export const daten = { stand: null, rezepte: [], vorrat: [] };
export const rezept = (id) => daten.rezepte.find((r) => r.id === id);
export const baustein = (r, id) => r?.bausteine.find((b) => b.id === id);

export const portionen = (r) => z.portionen[r.id] || r.portionen;
export const faktor = (r) => portionen(r) / r.portionen;

/** Essenstermin, falls er zu einem vorhandenen Rezept gehört. */
export const termin = () => (z.termin && rezept(z.termin.rezept) ? z.termin : null);
export const terminFuer = (r) => (termin()?.rezept === r.id ? termin() : null);

export const erledigt = (r, b) => !!z.erledigt[r.id]?.[b.id];

/** Anzeige im Einkauf: Zukaufen ist die Voreinstellung. */
export const zukaufGewaehlt = (r, b) => !!b.zukaufen && (einkaufStand(r.id).zukauf[b.id] ?? true);
/** Aus Plan und Kochen fällt ein Baustein erst, wenn Zukaufen ausdrücklich angetippt wurde (Entwurf zeigt ihn sonst). */
export const wirdGekauft = (r, b) => !!b.zukaufen && einkaufStand(r.id).zukauf[b.id] === true;

export const tagVon = (t, b) => tagMinus(t.datum, b.vorab?.tage || 0);
export const geplant = (r) => r.bausteine.filter((b) => !wirdGekauft(r, b));

/** Heute fällige, offene Bausteine. Ohne Termin: alle offenen. Ist heute noch nichts fällig: der nächste Plantag. */
export function faellig(r) {
  const offen = geplant(r).filter((b) => !erledigt(r, b));
  const t = terminFuer(r);
  if (!t) return offen;
  const jetzt = offen.filter((b) => tagVon(t, b) <= heute());
  if (jetzt.length || !offen.length) return jetzt;
  const naechster = offen.map((b) => tagVon(t, b)).sort()[0];
  return offen.filter((b) => tagVon(t, b) === naechster);
}

export const tageText = (n) => (n === 0 ? 'am Tag' : n === 1 ? 'am Vortag' : `bis ${n} Tage vorher`);

export function istVorrat(zutat) {
  if (zutat.vorrat) return true;
  const n = zutat.name.toLowerCase();
  return daten.vorrat.some((v) => { const x = v.toLowerCase(); return x === n || x === n.split(',')[0]; });
}

/** Einkaufszeilen: gleiche Zutaten zusammengefasst, erledigte Bausteine ausgenommen. */
export function einkaufsListe(r) {
  const f = faktor(r);
  const kaufen = new Map();
  const vorrat = new Map();
  const nimm = (ziel, zutat, woher) => {
    let menge = skaliere(zutat.menge, f, zutat.einheit);
    let einheit = zutat.einheit || '';
    if (menge != null && einheit === 'kg') { menge *= 1000; einheit = 'g'; }
    if (menge != null && einheit === 'l') { menge *= 1000; einheit = 'ml'; }
    const key = `${zutat.name.toLowerCase()}|${einheit.toLowerCase()}`;
    let zeile = ziel.get(key);
    if (!zeile) ziel.set(key, (zeile = { key, name: zutat.name, einheit, menge: null, teile: [] }));
    if (menge != null) zeile.menge = Math.round(((zeile.menge || 0) + menge) * 100) / 100;
    zeile.teile.push({ menge, einheit, woher });
  };
  for (const b of r.bausteine) {
    if (erledigt(r, b)) continue;
    if (zukaufGewaehlt(r, b)) { nimm(kaufen, b.zukaufen, b.name); continue; }
    for (const zutat of b.zutaten) nimm(istVorrat(zutat) ? vorrat : kaufen, zutat, b.name);
  }
  return { kaufen: [...kaufen.values()], vorrat: [...vorrat.values()] };
}

/** Zu kaufen ist vorab angehakt, Vorrat vorab abgewählt. */
export const gewaehlt = (rid, key, ausVorrat) => einkaufStand(rid).auswahl[key] ?? !ausVorrat;

export function kochSchritte(r, bausteine) {
  const alle = r.bausteine.flatMap((b) => b.schritte.map((s) => ({ ...s, b })));
  alle.forEach((s, i) => { s.nr = i; });
  const ids = new Set(bausteine.map((b) => b.id));
  return { alle, heutige: alle.filter((s) => ids.has(s.b.id)) };
}

/** Termin setzen; bei anderem Rezept oder vergangenem Termin beginnt der Stand des Rezepts neu. */
export function setzeTermin(neu) {
  const alt = z.termin;
  if (neu && (!alt || alt.rezept !== neu.rezept || alt.datum < heute())) {
    delete z.erledigt[neu.rezept];
    delete z.bereit[neu.rezept];
    delete z.kochen[neu.rezept];
    if (z.einkauf[neu.rezept]) z.einkauf[neu.rezept].auswahl = {};
  }
  z.termin = neu;
  z.einkaufRezept = null;
}
