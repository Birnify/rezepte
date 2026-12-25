// Der Plan: welche Gerichte, wann gegessen und an welchem Tag welcher Baustein gemacht wird.
import { z, einkaufStand } from '../kern/zustand.js';
import { heute, tagMinus, tagPlus, tagKurz } from '../helfer.js';
import { rezept, erledigt, arbeitVon } from './rezepte.js';
import { wirdGekauft } from './einkauf.js';

/** Plan-Einträge, die zu einem vorhandenen Rezept gehören. */
export const planListe = () => z.plan.filter((e) => rezept(e.rezept));
export const planEintrag = (r) => z.plan.find((e) => e.rezept === r.id) || null;
/** Eintrag des Rezepts, wenn er ein Essensdatum hat. */
export const terminFuer = (r) => { const e = planEintrag(r); return e?.datum ? e : null; };
/** Nach Essensdatum und Uhrzeit; ohne Datum ans Ende. */
export const nachDatum = (a, b) => `${a.datum || '9'} ${a.zeit}`.localeCompare(`${b.datum || '9'} ${b.zeit}`);
/** Der Eintrag mit dem nächsten Essensdatum ab heute. */
export const termin = () => planListe().filter((e) => e.datum >= heute()).sort(nachDatum)[0] || null;

/** Vorschlag: so früh wie haltbar, aber nie vor dem Tag, an dem der Termin gesetzt wurde. */
export function vorschlagTag(t, b) {
  const tag = tagMinus(t.datum, b.vorab?.tage || 0);
  return t.ab && tag < t.ab ? (t.ab > t.datum ? t.datum : t.ab) : tag;
}
/** Tag, an dem der Baustein gemacht wird: verschoben oder wie vorgeschlagen. */
export const tagVon = (t, b) => t.tage?.[b.id] || vorschlagTag(t, b);
/** Bausteine, die selbst gemacht werden. */
export const geplant = (r) => r.bausteine.filter((b) => !wirdGekauft(r, b));

/** Die Zutaten-Auswahl der Sammelliste gilt nur, solange dieselben Gerichte im Plan sind. */
function vergissSammelAuswahl() {
  if (z.einkauf['*']) z.einkauf['*'].auswahl = {};
}

/** Ein neuer Durchgang: Häkchen, Bereitstellen und Einkaufsauswahl beginnen von vorn; ein laufendes Kochen bleibt. */
function neuBeginnen(rid) {
  delete z.erledigt[rid];
  delete z.bereit[rid];
  const laufend = Object.entries(z.kochen[rid] || {}).filter(([, s]) => s.um && s.i > 0);
  if (laufend.length) z.kochen[rid] = Object.fromEntries(laufend);
  else delete z.kochen[rid];
  if (z.einkauf[rid]) z.einkauf[rid].auswahl = {};
  vergissSammelAuswahl();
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

/** Was der Knopf „Einplanen" zeigt: noch frei, im Plan ohne Termin oder mit Termin. */
export function einplanStand(rid) {
  const e = z.plan.find((x) => x.rezept === rid);
  if (!e) return { art: 'frei' };
  return e.datum ? { art: 'termin', datum: e.datum } : { art: 'geplant' };
}

/** Gegen den ungewollten Doppeltipp: kurz nach dem Ablegen löst derselbe Knopf nichts aus. */
export const zuSchnell = (abgelegtUm, jetzt = Date.now()) => jetzt - abgelegtUm < 600;

/** Aus dem Plan nehmen. Liefert, was zum Rückgängigmachen nötig ist. */
export function ausDemPlan(rid) {
  const stelle = z.plan.findIndex((e) => e.rezept === rid);
  if (stelle < 0) return null;
  const [eintrag] = z.plan.splice(stelle, 1);
  const stand = z.erledigt[rid];
  delete z.erledigt[rid];
  const sammel = z.einkauf['*']?.auswahl;
  vergissSammelAuswahl();
  return { eintrag, stelle, stand, sammel };
}

export function zurueckInDenPlan({ eintrag, stelle, stand, sammel }) {
  z.plan = z.plan.filter((e) => e.rezept !== eintrag.rezept);
  z.plan.splice(stelle, 0, eintrag);
  if (stand) z.erledigt[eintrag.rezept] = stand;
  if (sammel) einkaufStand('*').auswahl = sammel;
}

/**
 * Essenstermin setzen (datum null: entfernen). Häkchen bleiben. Bei neuem Datum werden die Vorschläge neu berechnet;
 * von Hand gelegte Tage, die danach lägen, verfallen.
 */
export function setzeTermin(ids, datum, zeit) {
  for (const rid of ids) {
    const e = inDenPlan(rid);
    if (e.datum !== datum) {
      e.ab = heute();
      if (datum) e.tage = Object.fromEntries(Object.entries(e.tage || {}).filter(([, tag]) => tag <= datum));
    }
    e.datum = datum;
    if (zeit) e.zeit = zeit;
  }
}

export function setzeTag(r, b, datum) {
  const e = terminFuer(r);
  if (!e) return;
  if (datum === vorschlagTag(e, b)) delete e.tage[b.id];
  else e.tage[b.id] = datum;
}

/** Alle geplanten Bausteine aller Gerichte mit Termin, je mit ihrem Tag. */
export const posten = () => planListe().filter((e) => e.datum).flatMap((e) => {
  const r = rezept(e.rezept);
  return geplant(r).map((b) => ({ e, r, b, tag: tagVon(e, b), fertig: erledigt(r, b) }));
});
export const arbeit = (liste) => liste.reduce((n, p) => n + arbeitVon(p.b), 0);

/** Posten eines Tages; heute stehen offene, überfällige davor und sind mit `alt` markiert. */
export function postenAmTag(alle, tag) {
  const ueberfaellig = tag === heute()
    ? alle.filter((p) => p.tag < tag && !p.fertig).sort((a, b) => a.tag.localeCompare(b.tag)).map((p) => ({ ...p, alt: true }))
    : [];
  return [...ueberfaellig, ...alle.filter((p) => p.tag === tag)];
}

/** Was bei einem Gericht als Nächstes dran ist. */
export function naechstes(e, r) {
  const alle = geplant(r);
  const offen = alle.filter((b) => !erledigt(r, b));
  if (!offen.length) return 'alles erledigt';
  if (alle.every((b) => tagVon(e, b) === e.datum)) return 'alles am Tag';
  const tag = offen.map((b) => tagVon(e, b)).sort()[0];
  const wann = tag < heute() ? 'überfällig' : tag === heute() ? 'heute' : tag === tagPlus(heute(), 1) ? 'morgen' : tagKurz(tag);
  return `${wann}: ${offen.filter((b) => tagVon(e, b) === tag).map((b) => b.name).join(', ')}`;
}

/** Tage, auf die sich die Vorbereitung bei einem Essen am `datum` verteilen würde (ohne den Esstag). */
export function vorbereitungsTage(ids, datum) {
  const tage = new Set();
  for (const id of ids) {
    for (const b of geplant(rezept(id))) {
      const tag = tagMinus(datum, b.vorab?.tage || 0);
      if (tag !== datum && tag >= heute()) tage.add(tag);
    }
  }
  return [...tage].sort();
}

/** Tage, an denen der Baustein gemacht werden kann. Liegt das Essen schon zurück, bleibt nur der Esstag. */
export function moeglicheTage(t, b) {
  const frueh = tagMinus(t.datum, b.vorab?.tage || 0);
  const ab = frueh > heute() ? frueh : heute();
  const tage = [];
  for (let iso = ab < t.datum ? ab : t.datum; iso <= t.datum; iso = tagPlus(iso, 1)) tage.push(iso);
  return tage;
}
