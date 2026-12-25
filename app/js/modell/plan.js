// Der Plan: welche Gerichte, wann gegessen und an welchem Tag welcher Baustein gemacht wird.
import { heute, tagMinus } from '../helfer.js';
import { z, speichern, STANDARD_ZEIT } from './stand.js';
import { rezept } from './rezepte.js';
import { wirdGekauft, auswahlVon, ersetzeAuswahl, leereAuswahl } from './einkauf.js';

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
const vergissSammelAuswahl = () => leereAuswahl('*');

/** Ein neuer Durchgang: Häkchen, Bereitstellen und Einkaufsauswahl beginnen von vorn; ein laufendes Kochen bleibt. */
function neuBeginnen(rid) {
  delete z.erledigt[rid];
  delete z.bereit[rid];
  const laufend = Object.entries(z.kochen[rid] || {}).filter(([, s]) => s.um && s.i > 0);
  if (laufend.length) z.kochen[rid] = Object.fromEntries(laufend);
  else delete z.kochen[rid];
  leereAuswahl(rid);
  vergissSammelAuswahl();
}

function eintragOderNeu(rid) {
  let e = z.plan.find((x) => x.rezept === rid);
  if (!e) {
    neuBeginnen(rid);
    z.plan.push((e = { rezept: rid, datum: null, zeit: STANDARD_ZEIT, tage: {} }));
  }
  return e;
}

/** Rezept ohne Termin in den Plan legen; ist es schon drin, bleibt alles wie es ist. */
export function inDenPlan(rid) {
  const e = eintragOderNeu(rid);
  speichern();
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
  const sammel = auswahlVon('*');
  vergissSammelAuswahl();
  speichern();
  return { eintrag, stelle, stand, sammel };
}

export function zurueckInDenPlan({ eintrag, stelle, stand, sammel }) {
  z.plan = z.plan.filter((e) => e.rezept !== eintrag.rezept);
  z.plan.splice(stelle, 0, eintrag);
  if (stand) z.erledigt[eintrag.rezept] = stand;
  if (sammel) ersetzeAuswahl('*', sammel);
  speichern();
}

/**
 * Essenstermin setzen (datum null: entfernen). Häkchen bleiben. Bei neuem Datum werden die Vorschläge neu berechnet;
 * von Hand gelegte Tage, die danach lägen, verfallen.
 */
export function setzeTermin(ids, datum, zeit) {
  for (const rid of ids) {
    const e = eintragOderNeu(rid);
    if (e.datum !== datum) {
      e.ab = heute();
      if (datum) e.tage = Object.fromEntries(Object.entries(e.tage || {}).filter(([, tag]) => tag <= datum));
    }
    e.datum = datum;
    if (zeit) e.zeit = zeit;
  }
  speichern();
}

export function setzeTag(r, b, datum) {
  const e = terminFuer(r);
  if (!e) return;
  if (datum === vorschlagTag(e, b)) delete e.tage[b.id];
  else e.tage[b.id] = datum;
  speichern();
}

/** Womit das Terminblatt beginnt. `mitListe`: mehrere Gerichte, ohne eigenen bisherigen Termin. */
export function terminVorgabe(ids, mitListe, vorgabe) {
  const e = mitListe ? null : planEintrag(rezept(ids[0]));
  return {
    datum: e?.datum >= heute() ? e.datum : vorgabe,
    zeit: e?.zeit || STANDARD_ZEIT,
    entfernbar: !!e?.datum,
    imPlan: !!e
  };
}

/** Das Häkchen eines Gerichts auf der Einkaufsseite. */
export function waehleFuerEinkauf(rid, an) {
  z.plan.find((x) => x.rezept === rid).einkauf = an;
  speichern();
}
