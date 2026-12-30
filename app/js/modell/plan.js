// Der Plan: welche Gerichte, wann gegessen und an welchem Tag welcher Baustein gemacht wird.
import { heute, tagMinus, tagPlus, tageZwischen, tagDatum, wochentag, portionenText } from '../helfer.js';
import { z, speichern, STANDARD_ZEIT } from './stand.js';
import { rezept, erledigt, portionen, passendeZahl, setzePortionen } from './rezepte.js';
import { gerichteIn, setzeTeile } from './vorgang.js';
import { alsGericht, anrichtenVon, gaengeVon, gangKey, hatGang, istGangKey, ordnungAus, ordnungFuer, servierzeiten, zaehltMit } from './menue.js';
import { gleicherTermin, hatBegonnen, menueVorgang, nurBegonnenes, wartendeTimer, gibPortionenFrei } from './lebenslauf.js';
import { mitRuecknahme } from './ruecknahme.js';
import { portionenSperre, gemeinsameZahl } from './portionen.js';
import { wirdGekauft } from './einkauf.js';
import { leereAuswahl } from './gedeckt.js';

/** Plan-Einträge, die zu einem vorhandenen Rezept gehören. */
export const planListe = () => z.plan.filter((e) => rezept(e.rezept));
export const planEintrag = (r) => z.plan.find((e) => e.rezept === r.id) || null;
/** Eintrag des Rezepts, wenn er ein Essensdatum hat. */
export const terminFuer = (r) => { const e = planEintrag(r); return e?.datum ? e : null; };
/** Nach Essensdatum und Uhrzeit; ohne Datum ans Ende. */
export const nachDatum = (a, b) => `${a.datum || '9'} ${a.zeit}`.localeCompare(`${b.datum || '9'} ${b.zeit}`);
/** Der Eintrag mit dem nächsten Essensdatum ab heute. */
export const termin = () => planListe().filter((e) => e.datum >= heute()).sort(nachDatum)[0] || null;

const alsMenue = ({ datum, zeit }, eintraege) => { const r = alsGericht({ datum, zeit, gerichte: eintraege.map((x) => rezept(x.rezept)), ordnung: ordnungAus(eintraege, { datum, zeit }) }); return { ...r, gaenge: servierzeiten(r) }; };
/**
 * Die Menüs im Plan: Gerichte mit demselben Datum und derselben Uhrzeit, wie `alsGericht` (menue.js) und dazu `gaenge`
 * ([{ name, art, gerichte, um }]), nach Termin. `plan`: Einträge; ein Gericht allein ist kein Menü.
 */
export function menues(plan = planListe()) {
  const datiert = plan.filter((e) => e.datum && rezept(e.rezept));
  return datiert.filter((e, i) => datiert.findIndex((x) => gleicherTermin(x, e)) === i).sort(nachDatum)
    .map((e) => alsMenue(e, datiert.filter((x) => gleicherTermin(x, e)))).filter((m) => m.gerichte.length > 1);
}
/** Das Menü, zu dem das Gericht im Plan gehört, oder null. */
export function menueVon(r) {
  const e = terminFuer(r);
  return (e && menues(planListe().filter((x) => gleicherTermin(x, e)))[0]) || null;
}

/**
 * Was aus selbst gelegten Gängen wird, wenn die Gerichte `ids` diesen Termin bekommen: Gericht → sein neues `menue` oder undefined. Wandert ein
 * ganzes Menü auf einen freien Termin, bleibt seine Ordnung; ein einzelnes Gericht, das umzieht, verliert seinen Gang. Wer schon dort isst, behält ihn.
 */
function mitgenommen(ids, datum, zeit) {
  const liste = planListe().filter((e) => hatGang(rezept(e.rezept))); // Brot am selben Termin zählt nicht zum Menü
  const eigene = liste.filter((e) => ids.includes(e.rezept));
  const da = (e) => datum && e.datum === datum && (!zeit || e.zeit === zeit);
  const ziehen = eigene.filter((e) => !da(e));
  const frei = datum && !liste.some((e) => da(e) && !ziehen.includes(e));
  const ganze = ziehen.filter((e, i) => e.datum && ziehen.findIndex((x) => gleicherTermin(x, e)) === i).map((e) => liste.filter((x) => gleicherTermin(x, e)))
    .filter((alle) => alle.length > 1 && alle.every((e) => ziehen.includes(e)) && ordnungAus(alle, alle[0]));
  const bleibt = frei && ganze.length === 1 ? ganze[0] : [];
  return (rid) => {
    const e = eigene.find((x) => x.rezept === rid);
    if (!e || da(e)) return e?.menue;
    return bleibt.includes(e) && ordnungAus([e], e) ? { ...e.menue, an: ordnungFuer(datum, zeit ?? e.zeit) } : undefined;
  };
}
/** Den selbst gelegten Gang setzen oder, ohne `menue`, wieder dem Vorschlag überlassen. */
export const setzeGang = (e, menue) => { if (menue) e.menue = menue; else delete e.menue; return e; };

/** Das Menü, das mit diesem Termin entstünde, auch ohne ihn zu setzen: die Gerichte `ids` und wer schon dann isst; null, wenn es nur eines wäre. */
export function menueMit(ids, datum, zeit) {
  const andere = planListe().filter((e) => !ids.includes(e.rezept));
  const gangVon = mitgenommen(ids, datum, zeit);
  const dazu = ids.map((rid) => setzeGang({ ...(planListe().find((e) => e.rezept === rid) ?? { rezept: rid }), datum, zeit }, gangVon(rid)));
  const reihe = planListe().map((e) => e.rezept);
  const alle = [...andere, ...dazu].filter((e) => gleicherTermin(e, { datum, zeit })).sort((a, b) => (reihe.indexOf(a.rezept) + 1 || 1e6) - (reihe.indexOf(b.rezept) + 1 || 1e6));
  return menues(alle)[0] ?? null;
}

/** Vorschlag: so früh wie haltbar, aber nie vor dem Tag, an dem der Termin gesetzt wurde. */
export function vorschlagTag(t, b) {
  const tag = tagMinus(t.datum, b.vorab?.tage || 0);
  return t.ab && tag < t.ab ? (t.ab > t.datum ? t.datum : t.ab) : tag;
}
/** Tag, an dem der Baustein gemacht wird: verschoben oder wie vorgeschlagen. */
export const tagVon = (t, b) => t.tage?.[b.id] || vorschlagTag(t, b);
/** Bausteine, die selbst gemacht werden. */
export const geplant = (r) => r.bausteine.filter((b) => !wirdGekauft(r, b));

/** Ein neuer Durchgang: Häkchen und Bereitstellen beginnen von vorn; ein laufendes Kochen bleibt, ebenso, was in „Kaufen" abgewählt ist. */
function neuBeginnen(rid) {
  delete z.erledigt[rid];
  delete z.bereit[rid];
  for (const [id, s] of Object.entries(z.kochen)) {
    if (hatBegonnen(id) || !gerichteIn(s).includes(rid)) continue;
    if (rezept(rid)) setzeTeile(id, rezept(rid), []);
    if (!rezept(rid) || !s.teile.length) delete z.kochen[id];
  }
}

function eintragOderNeu(rid) {
  let e = z.plan.find((x) => x.rezept === rid);
  if (!e) {
    neuBeginnen(rid);
    e = { rezept: rid, datum: null, zeit: STANDARD_ZEIT, tage: {} };
    z.plan.push(e);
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

/**
 * Aus dem Plan nehmen. Begonnene Teile eines laufenden Kochens bleiben in ihm, die übrigen verlassen es; die Timer wartender
 * Teile enden, neu eingeplant beginnt das Gericht von vorn. Es gilt wieder die Portionszahl des Rezepts (`gibPortionenFrei`).
 * Liefert null, wenn das Gericht nicht im Plan war, sonst { timer (wie viele endeten), rueckgaengig } (siehe `mitRuecknahme`).
 */
export function ausDemPlan(rid) {
  const stelle = z.plan.findIndex((e) => e.rezept === rid);
  if (stelle < 0) return null;
  const { ergebnis, rueckgaengig } = mitRuecknahme(() => haltServiert(() => {
    z.plan.splice(stelle, 1);
    leereAuswahl(rid);
    delete z.erledigt[rid];
    const wartend = rezept(rid) ? wartendeTimer(rezept(rid)) : [];
    z.timer = z.timer.filter((t) => !wartend.includes(t));
    if (rezept(rid)) nurBegonnenes(rezept(rid));
    ordneMenues();
    gibPortionenFrei(rid);
    speichern();
    return wartend.length;
  }));
  return { timer: ergebnis, rueckgaengig };
}

/** So viele Tage ab heute stehen zur Wahl, wenn das Essen schon zurückliegt. */
const NACHHOLEN = 7;
/** Tage, an denen der Teil gemacht werden kann: ab heute, nicht länger vorher als er hält, spätestens am Esstag; ist der vorbei, die nächsten Tage. */
export function moeglicheTage(t, b) {
  const frueh = tagMinus(t.datum, b.vorab?.tage || 0);
  const ab = frueh > heute() ? frueh : heute();
  const bis = t.datum < heute() ? tagPlus(heute(), NACHHOLEN - 1) : t.datum;
  const tage = [];
  for (let iso = ab; iso <= bis; iso = tagPlus(iso, 1)) tage.push(iso);
  return tage;
}

/**
 * Von Hand gelegte Tage behalten ihren Abstand zum Termin (`war`: das alte Datum). Wo das nicht geht, gilt wieder der
 * Vorschlag. Liefert die offenen Teile, die dadurch auf einem anderen Tag liegen: [{ name, tag }].
 */
function legeTageNeu(e, war) {
  const r = rezept(e.rezept);
  const vorher = e.tage || {};
  const abstand = war ? tageZwischen(war, e.datum) : 0;
  e.tage = {};
  const umgelegt = [];
  for (const b of r.bausteine.filter((x) => vorher[x.id])) {
    const tag = vorher[b.id];
    const neu = tagPlus(tag, abstand);
    if (neu !== vorschlagTag(e, b) && moeglicheTage(e, b).includes(neu)) e.tage[b.id] = neu;
    if (tagVon(e, b) !== tag && !erledigt(r, b) && !wirdGekauft(r, b)) umgelegt.push({ name: b.name, tag: tagVon(e, b) });
  }
  return umgelegt;
}

/** Wie der Eintrag des Gerichts mit diesem Termin aussähe; der Plan bleibt, wie er ist. `ids`: alle, die ihn zusammen bekommen. */
export function probeEintrag(rid, datum, zeit, ids = [rid]) {
  const da = z.plan.find((x) => x.rezept === rid);
  const e = setzeGang({ ...(da ?? { rezept: rid, datum: null, tage: {} }), datum, zeit }, mitgenommen(ids, datum, zeit)(rid));
  if (da?.datum === datum) return e;
  e.ab = heute();
  legeTageNeu(e, da?.datum);
  return e;
}

/** Ein Menü-Vorgang, dessen Gerichte alle in `ids` sind, zieht mit ihnen auf den neuen Termin um. Liefert die Gerichte darin. */
function nimmKochenMit(ids, datum, zeit) {
  const mit = Object.values(z.kochen).filter((s) => s.anlass.art === 'menue' && gerichteIn(s).every((rid) => ids.includes(rid)));
  for (const s of mit) s.anlass = { ...s.anlass, datum, zeit: datum ? zeit ?? s.anlass.zeit : null };
  return mit.flatMap(gerichteIn);
}

/**
 * Nach einer Änderung am Plan: Werden Gerichte zum Menü, geht ihr laufendes Kochen in den gemeinsamen Vorgang über; ist nur noch eines
 * übrig, wird daraus wieder ein Vorgang dieses Gerichts. Die Kennung bleibt. Speichert nicht.
 */
function ordneMenues(jetzt = Date.now()) {
  for (const m of menues()) menueVorgang(m, null, jetzt);
  for (const s of Object.values(z.kochen).filter((x) => x.anlass.art === 'menue')) {
    const drin = gerichteIn(s);
    const amTermin = planListe().filter((e) => gleicherTermin(e, s.anlass)).map((e) => e.rezept);
    // Ein verlegtes Gericht, von dem nur Vorbereitung übrig ist, hat hier keinen Gang mehr.
    const mitAnrichten = drin.filter((rid) => rezept(rid) && s.teile.includes(`${rid}/${anrichtenVon(rezept(rid)).id}`));
    const alle = new Set([...amTermin, ...mitAnrichten]);
    if (drin.length === 1 && amTermin.every((rid) => rid === drin[0])) {
      s.anlass = { art: 'gericht', rezept: drin[0] };
      delete s.gerichte;
    } else s.gerichte = [...new Set([...(s.gerichte ?? []), ...alle])].filter((rid) => alle.has(rid)).sort((a, b) => stelleImPlan(a) - stelleImPlan(b));
  }
}
/** Die Gänge eines laufenden Menüs mit der Ordnung, die jetzt im Plan steht, je Gang die IDs seiner Gerichte. */
const gaengeIn = (s) => gaengeVon((s.gerichte ?? []).map(rezept).filter(Boolean), ordnungAus(z.plan, s.anlass)).map((g) => g.gerichte.map((r) => r.id));
/**
 * `tun` ändert den Plan. Was in einem laufenden Kochen schon serviert ist, bleibt es, auch wenn sein Gang danach nach einem anderen Gericht heißt:
 * Sonst erschiene seine Karte noch einmal.
 */
function haltServiert(tun) {
  const vorher = Object.entries(z.kochen).filter(([, s]) => s.anlass.art === 'menue' && s.fertig.some(istGangKey))
    .map(([id, s]) => [id, gaengeIn(s).filter((ids) => s.fertig.includes(gangKey(ids[0]))).flat()]);
  const ergebnis = tun();
  for (const [id, serviert] of vorher) {
    const s = z.kochen[id];
    if (s?.anlass.art !== 'menue') continue;
    const fehlen = gaengeIn(s).filter((ids) => ids.every((rid) => serviert.includes(rid)) && !s.fertig.includes(gangKey(ids[0])));
    s.fertig.splice(s.fertig.findLastIndex(istGangKey) + 1, 0, ...fehlen.map((ids) => gangKey(ids[0])));
  }
  return ergebnis;
}
const stelleImPlan = (rid) => { const i = z.plan.findIndex((e) => e.rezept === rid); return i < 0 ? Infinity : i; };

/** Die gemeinsame Zahl der anderen Gerichte dieses Termins; null, wenn es keine gibt oder sie sich unterscheiden. */
function zahlAmTermin(ids, datum, zeit) {
  return gemeinsameZahl(planListe().filter((e) => gleicherTermin(e, { datum, zeit }) && !ids.includes(e.rezept)).map((e) => rezept(e.rezept)).filter(zaehltMit));
}
/** Wessen Portionen sich mit diesem Termin ändern: { zahl, gerichte }. */
function neueZahl(ids, datum, zeit, zahl) {
  const eigene = ids.map(rezept);
  const partner = datum ? planListe().filter((e) => gleicherTermin(e, { datum, zeit }) && !ids.includes(e.rezept)).map((e) => rezept(e.rezept)) : [];
  // Am Termin gedreht: Die Zahl gilt für das ganze Menü. Sonst übernimmt nur, wer neu dazukommt, die Zahl des Termins.
  const gedreht = zahl != null;
  const alle = eigene.length + partner.length > 1 ? [...eigene, ...(gedreht ? partner : [])].filter(zaehltMit) : eigene;
  const neue = zahl == null && datum ? eigene.filter((r) => !gleicherTermin(planEintrag(r) ?? {}, { datum, zeit })).filter(zaehltMit) : [];
  const gilt = zahl ?? (neue.length ? zahlAmTermin(ids, datum, zeit) : null);
  return { zahl: gilt, gerichte: gilt == null ? [] : (zahl == null ? neue : alle).filter((r) => portionen(r) !== passendeZahl(r, gilt) && !portionenSperre(r)) };
}
/** Für wie viele die Gerichte `ids` an diesem Termin gekocht werden, wenn im Blatt auf `zahl` gedreht ist (null: gar nicht); null, wenn jedes bleibt, wie es ist. */
export const zahlFuerTermin = (ids, datum, zeit, zahl = null) => neueZahl(ids, datum, zeit, zahl).zahl;

/**
 * Essenstermin setzen (datum null: entfernen). Häkchen bleiben. Bei neuem Datum werden die Vorschläge neu berechnet und
 * von Hand gelegte Tage mitgenommen, selbst gelegte Gänge nur mit dem ganzen Menü (`mitgenommen`); auf einen anderen Tag gelegt, verlassen nicht begonnene Teile das laufende Kochen. `zahl`:
 * für wie viele, im Menü für alle Gerichte des Termins (null: bleibt, wie es ist; wer zu einem bestehenden Termin kommt, übernimmt
 * dessen Zahl); wird gerade gekocht, bleiben die Mengen. Liefert { umgelegt, zahl (nur, wenn sie sich geändert hat), rueckgaengig }.
 */
export function setzeTermin(ids, datum, zeit, zahl = null) {
  const { ergebnis, rueckgaengig } = mitRuecknahme(() => haltServiert(() => {
    const gangVon = mitgenommen(ids, datum, zeit ?? null);
    const neueGaenge = new Map(ids.map((rid) => [rid, gangVon(rid)])); // vor der ersten Änderung gefragt
    const { zahl: neu, gerichte: anders } = neueZahl(ids, datum, zeit ?? null, zahl);
    const wandert = nimmKochenMit(ids, datum, zeit ?? null);
    const umgelegt = ids.flatMap((rid) => {
      const e = eintragOderNeu(rid);
      const war = e.datum;
      e.datum = datum;
      if (zeit) e.zeit = zeit;
      setzeGang(e, neueGaenge.get(rid));
      if (war === datum) return [];
      e.ab = heute();
      if (war && datum && !wandert.includes(rid)) nurBegonnenes(rezept(rid));
      return datum ? legeTageNeu(e, war) : [];
    });
    ordneMenues();
    anders.forEach((r) => setzePortionen(r, neu));
    speichern();
    // Bleiben alle an ihrer Grenze stehen, ist das die Zahl.
    return { umgelegt, zahl: anders.length ? Math.max(...anders.map((r) => portionen(r))) : null };
  }));
  return { ...ergebnis, rueckgaengig };
}

/** Die Meldung nach dem Setzen: „Termin Mo 28.12. · 6 Portionen · Jus neu gelegt auf Sa". */
export function terminText(datum, umgelegt, zahl = null) {
  const wann = (tag) => (tag < tagPlus(heute(), 7) ? wochentag(tag) : tagDatum(tag));
  const teile = umgelegt.length > 2 ? `${umgelegt.length} Teile neu gelegt`
    : umgelegt.map(({ name, tag }) => `${name} neu gelegt auf ${wann(tag)}`).join(' · ');
  return [`Termin ${tagDatum(datum)}`, zahl != null && portionenText(zahl).replace(' ', '\u00a0'), teile].filter(Boolean).join(' · ');
}

export function setzeTag(r, b, datum) {
  const e = terminFuer(r);
  if (!e) return;
  if (datum === vorschlagTag(e, b)) delete e.tage[b.id];
  else e.tage[b.id] = datum;
  speichern();
}

/**
 * Womit das Terminblatt beginnt. `mitListe`: mehrere Gerichte, ohne eigenen bisherigen Termin. Ist die Uhrzeit heute schon vorbei,
 * ist morgen vorgewählt.
 */
export function terminVorgabe(ids, mitListe, vorgabe, jetzt = new Date()) {
  const e = mitListe ? null : planEintrag(rezept(ids[0]));
  const zeit = e?.zeit || STANDARD_ZEIT;
  const vorbei = vorgabe === heute() && zeit <= jetzt.toTimeString().slice(0, 5);
  return {
    datum: e?.datum >= heute() ? e.datum : vorbei ? tagPlus(vorgabe, 1) : vorgabe,
    zeit,
    entfernbar: !!e?.datum,
    imPlan: !!e
  };
}

/** Das Häkchen eines Gerichts auf der Einkaufsseite. Es ändert nur, was die Liste zeigt; was schon da ist, bleibt gemerkt. */
export function waehleFuerEinkauf(rid, an) {
  z.plan.find((x) => x.rezept === rid).einkauf = an;
  speichern();
}
