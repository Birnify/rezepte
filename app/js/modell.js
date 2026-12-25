// Ableitungen aus Rezeptdaten und Gerätezustand. Kein DOM.
import { z, einkaufStand } from './zustand.js';
import { heute, tagMinus, zutatMenge } from './helfer.js';

export const daten = { stand: null, rezepte: [], vorrat: [] };
export const rezept = (id) => daten.rezepte.find((r) => r.id === id);
export const baustein = (r, id) => r?.bausteine.find((b) => b.id === id);

export const portionen = (r) => z.portionen[r.id] || r.portionen;
export const faktor = (r) => portionen(r) / r.portionen;

/** Plan-Einträge, die zu einem vorhandenen Rezept gehören. */
export const planListe = () => z.plan.filter((e) => rezept(e.rezept));
export const planEintrag = (r) => z.plan.find((e) => e.rezept === r.id) || null;
/** Eintrag des Rezepts, wenn er ein Essensdatum hat. */
export const terminFuer = (r) => { const e = planEintrag(r); return e?.datum ? e : null; };
/** Der Eintrag mit dem nächsten Essensdatum ab heute. */
export const termin = () => planListe().filter((e) => e.datum >= heute())
  .sort((a, b) => `${a.datum} ${a.zeit}`.localeCompare(`${b.datum} ${b.zeit}`))[0] || null;

export const erledigt = (r, b) => !!z.erledigt[r.id]?.[b.id];

/** Anzeige im Einkauf: Zukaufen ist die Voreinstellung. */
export const zukaufGewaehlt = (r, b) => !!b.zukaufen && (einkaufStand(r.id).zukauf[b.id] ?? true);
/** Aus Plan und Kochen fällt ein Baustein erst, wenn Zukaufen ausdrücklich angetippt wurde (Entwurf zeigt ihn sonst). */
export const wirdGekauft = (r, b) => !!b.zukaufen && einkaufStand(r.id).zukauf[b.id] === true;

/** Vorschlag: so früh wie haltbar, aber nie vor dem Tag, an dem der Termin gesetzt wurde. */
export function vorschlagTag(t, b) {
  const tag = tagMinus(t.datum, b.vorab?.tage || 0);
  return t.ab && tag < t.ab ? (t.ab > t.datum ? t.datum : t.ab) : tag;
}
/** Tag, an dem der Baustein gemacht wird: verschoben oder wie vorgeschlagen. */
export const tagVon = (t, b) => t.tage?.[b.id] || vorschlagTag(t, b);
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

/** Einkaufszeilen für ein oder mehrere Rezepte: gleiche Zutaten zusammengefasst, erledigte Bausteine ausgenommen. */
export function einkaufsListe(rezepte) {
  const liste = [].concat(rezepte);
  const mehrere = liste.length > 1;
  const kaufen = new Map();
  const vorrat = new Map();
  const nimm = (ziel, zutat, woher, f) => {
    let menge = zutatMenge(zutat, f);
    let einheit = zutat.einheit || '';
    if (menge != null && einheit === 'kg') { menge *= 1000; einheit = 'g'; }
    if (menge != null && einheit === 'l') { menge *= 1000; einheit = 'ml'; }
    const key = `${zutat.name.toLowerCase()}|${einheit.toLowerCase()}`;
    let zeile = ziel.get(key);
    if (!zeile) ziel.set(key, (zeile = { key, name: zutat.name, einheit, menge: null, teile: [] }));
    if (menge != null) zeile.menge = Math.round(((zeile.menge || 0) + menge) * 100) / 100;
    // Bei mehreren Gerichten steht je Gericht eine Herkunft, sonst je Baustein.
    const teil = zeile.teile.find((x) => x.woher === woher);
    if (teil && teil.menge != null && menge != null) teil.menge = Math.round((teil.menge + menge) * 100) / 100;
    else if (!teil) zeile.teile.push({ menge, einheit, woher });
  };
  for (const r of liste) {
    const f = faktor(r);
    for (const b of r.bausteine) {
      const woher = mehrere ? (r.kurztitel || r.titel) : b.name;
      if (erledigt(r, b)) continue;
      if (zukaufGewaehlt(r, b)) { nimm(kaufen, b.zukaufen, woher, f); continue; }
      for (const zutat of b.zutaten) nimm(istVorrat(zutat) ? vorrat : kaufen, zutat, woher, f);
    }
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

/** Ein neuer Durchgang: abgehakte Bausteine, Bereitstellen, Kochstand und Einkaufsauswahl beginnen von vorn. */
function neuBeginnen(rid) {
  delete z.erledigt[rid];
  delete z.bereit[rid];
  delete z.kochen[rid];
  if (z.einkauf[rid]) z.einkauf[rid].auswahl = {};
}

/** Rezept ohne Termin in den Plan legen; ist es schon drin, bleibt alles wie es ist. */
export function inDenPlan(rid) {
  let e = z.plan.find((x) => x.rezept === rid);
  if (!e) {
    neuBeginnen(rid);
    z.plan.push((e = { rezept: rid, datum: null, zeit: '19:00', tage: {} }));
  }
  return e;
}

/** Aus dem Plan nehmen. Liefert, was zum Rückgängigmachen nötig ist. */
export function ausDemPlan(rid) {
  const stelle = z.plan.findIndex((e) => e.rezept === rid);
  if (stelle < 0) return null;
  const [eintrag] = z.plan.splice(stelle, 1);
  const stand = z.erledigt[rid];
  delete z.erledigt[rid];
  return { eintrag, stelle, stand };
}

export function zurueckInDenPlan({ eintrag, stelle, stand }) {
  z.plan = z.plan.filter((e) => e.rezept !== eintrag.rezept);
  z.plan.splice(stelle, 0, eintrag);
  if (stand) z.erledigt[eintrag.rezept] = stand;
}

/** Essenstermin setzen (datum null: entfernen). Bei neuem Datum verfallen verschobene Tage. */
export function setzeTermin(ids, datum, zeit) {
  for (const rid of ids) {
    const e = inDenPlan(rid);
    if (e.datum && e.datum < heute() && e.datum !== datum) neuBeginnen(rid);
    if (e.datum !== datum) { e.tage = {}; e.ab = heute(); }
    e.datum = datum;
    if (zeit) e.zeit = zeit;
  }
  z.einkaufRezept = null;
}

export function setzeTag(r, b, datum) {
  const e = terminFuer(r);
  if (!e) return;
  if (datum === vorschlagTag(e, b)) delete e.tage[b.id];
  else e.tage[b.id] = datum;
}

export const hakeAb = (r, bid, an) => { (z.erledigt[r.id] ||= {})[bid] = an; };

/** Arbeitsminuten eines Bausteins; fehlt die Angabe, grob aus der Zahl der Handgriffe geschätzt. */
export const arbeitVon = (b) => b.arbeit || Math.max(5, Math.round((b.schritte.filter((x) => !x.timer).length * 2) / 5) * 5);

/**
 * Geschätzte Restzeit in Minuten ab Schritt i (einschließlich). Schritte mit Timer zählen ihre Timerdauer,
 * Schritte während eines Timers nichts, alle anderen ihren Anteil an der Arbeitszeit des Bausteins.
 */
export function restzeit(schritte, i) {
  let summe = 0;
  for (const s of schritte.slice(i)) {
    if (s.timer) summe += s.timer;
    else if (s.waehrend == null) {
      const ohne = s.b.schritte.filter((x) => !x.timer && x.waehrend == null).length || 1;
      summe += Math.min(10, Math.max(1, arbeitVon(s.b) / ohne));
    }
  }
  return summe;
}
