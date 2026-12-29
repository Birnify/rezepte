// Blatt „Auf Tage verteilen": mehrere Gerichte ohne Termin in einem Zug auf verschiedene Tage legen.
// Der Stand des Blatts ist flüchtig: { ids (Reihenfolge wie im Plan), tage { rezept: datum }, aktiv (Rezept-ID), zeit }.
import { tagDatum, tagKurz, kurz, portionenText, tageAbHeute, wochentag, alsDatum } from '../helfer.js';
import { STANDARD_ZEIT } from './stand.js';
import { rezept, baustein, erledigt, portionen, passendeZahl } from './rezepte.js';
import { planListe, setzeTermin, setzeTag, tagVon, terminFuer, terminText, zahlFuerTermin } from './plan.js';
import { wartet } from './lebenslauf.js';
import { mitRuecknahme } from './ruecknahme.js';
import { portionenSperre } from './portionen.js';
import { zaehltMit } from './menue.js';
import { terminProbe, tagesWahl } from './tagesrechnung.js';
import { tagArtOhne } from './tagesplan.js';

const uhr = (zeit) => zeit || STANDARD_ZEIT;

/**
 * Mehrere Termine auf einmal: `zuordnung` = [{ rezept, datum }], `zeit` gilt für alle. Je Tag werden seine Gerichte zusammen gesetzt
 * (wie `setzeTermin`, also als Menü mit gemeinsamer Zahl). Liefert { umgelegt, zahl, rueckgaengig }: **eine** Rücknahme für alles;
 * `zahl` nur, wenn sie sich überall gleich geändert hat.
 */
export function setzeTermine(zuordnung, zeit) {
  const tage = [...new Set(zuordnung.map((x) => x.datum))].sort();
  // `setzeTermin` merkt sich selbst je Aufruf einen Rückweg; hier zählt nur der äußere über alle Tage.
  const { ergebnis, rueckgaengig } = mitRuecknahme(() => tage.map((datum) =>
    setzeTermin(zuordnung.filter((x) => x.datum === datum).map((x) => x.rezept), datum, uhr(zeit))));
  const zahlen = [...new Set(ergebnis.map((e) => e.zahl))];
  return { umgelegt: ergebnis.flatMap((e) => e.umgelegt), zahl: zahlen.length === 1 ? zahlen[0] : null, rueckgaengig };
}

/** Die Zuordnung des Blatts in der Reihenfolge der Gerichte: [{ rezept, datum }]; Gerichte ohne Tag fehlen. */
/** Noch ohne Termin im Plan? Was inzwischen herausgenommen oder anderswo terminiert wurde (zweites Fenster, „Rückgängig"), setzt das Blatt nicht mehr. */
const nochOffen = (rid) => planListe().some((e) => e.rezept === rid && !e.datum);
export const zuordnungVon = ({ ids, tage }) => ids.filter((rid) => tage[rid] && nochOffen(rid)).map((rid) => ({ rezept: rid, datum: tage[rid] }));

/** Wer nach einer Zuordnung dran ist: das nächste Gericht ohne Tag hinter dem aktiven, notfalls von vorn; haben alle einen, bleibt das aktive. */
export function naechstesAktive(ids, tage, aktiv) {
  const stelle = ids.indexOf(aktiv);
  const reihe = [...ids.slice(stelle + 1), ...ids.slice(0, stelle + 1)];
  return reihe.find((rid) => !tage[rid]) ?? aktiv;
}

/**
 * Ein Tipp auf einen Tag: Er gehört jetzt dem aktiven Gericht, und das nächste ohne Tag wird aktiv. Hatte das aktive Gericht diesen Tag
 * schon, verliert es ihn und bleibt aktiv. Liefert { tage, aktiv, ansage }; `ansage` ist der Satz für den Bildschirmleser.
 */
export function ordneZu({ ids, tage, aktiv }, datum) {
  const name = kurz(rezept(aktiv));
  if (tage[aktiv] === datum) {
    const { [aktiv]: weg, ...rest } = tage;
    return { tage: rest, aktiv, ansage: `${name}: kein Tag mehr.` };
  }
  const neu = { ...tage, [aktiv]: datum };
  const dran = naechstesAktive(ids, neu, aktiv);
  return { tage: neu, aktiv: dran, ansage: `${name}: ${tagKurz(datum)}${dran === aktiv ? '' : ` Jetzt ${kurz(rezept(dran))}.`}` };
}

/**
 * Ein Gericht wurde auf einen Tag gezogen: Der Tag gehört jetzt diesem Gericht (`rid`), gleich welches aktiv war, und es geht weiter wie
 * beim Tippen (das nächste ohne Tag hinter ihm wird aktiv). Ziehen nimmt nie einen Tag weg: Auf den eigenen Tag gezogen, ändert sich
 * nichts, und es kommt null. Sonst { tage, aktiv, ansage }.
 */
export function legeAuf({ ids, tage }, rid, datum) {
  if (!ids.includes(rid) || !datum || tage[rid] === datum) return null;
  const neu = { ...tage, [rid]: datum };
  const dran = naechstesAktive(ids, neu, rid);
  return { tage: neu, aktiv: dran, ansage: `${kurz(rezept(rid))}: ${tagKurz(datum)}${dran === rid ? '' : ` Jetzt ${kurz(rezept(dran))}.`}` };
}

/**
 * Das Tagesfeld beim Ziehen: zwei Wochen ab heute, je Tag { iso, oben („Heute", „Di"), zahl („29."), essen, vorab }. Punkt und Ring
 * zeigen den Plan ohne die gezogenen Gerichte (`ohne`: Rezept-IDs), wie in den Tagesreihen der Blätter.
 */
export function ziehTage(ohne, anzahl = 14) {
  const art = tagArtOhne(new Set(ohne));
  return tageAbHeute(anzahl).map((iso, i) => ({ iso, oben: i ? wochentag(iso) : 'Heute', zahl: `${alsDatum(iso).getDate()}.`, ...art(iso) }));
}

/** Die Meldung nach dem Ablegen im Plan: „Risotto: Termin Do 31.12. · 6 Portionen", dahinter die erste Warnung, die der Termin auslöst. */
export const ziehText = (r, datum, { umgelegt = [], zahl = null } = {}, warnung = null) =>
  [`${kurz(r)}: ${terminText(datum, umgelegt, zahl)}`, warnung?.text].filter(Boolean).join(' · ');

/**
 * Ein Gericht im Plan wurde auf einen Tag gezogen: Es bekommt diesen Termin zu seiner bisherigen Uhrzeit (sonst der üblichen). Liegt es
 * schon dort oder nicht mehr im Plan, geschieht nichts, und es kommt null. Sonst { text, rueckgaengig } für die Meldung; gewarnt wird wie
 * im Termin-Blatt (`terminProbe`, vor dem Setzen gefragt).
 */
export function zieheAufTag(rid, datum, jetzt = Date.now()) {
  const e = planListe().find((x) => x.rezept === rid);
  if (!e || !datum || e.datum === datum) return null;
  const zeit = uhr(e.zeit);
  const [warnung = null] = terminProbe([rid], datum, zeit, jetzt).warnungen;
  const { rueckgaengig, ...ergebnis } = setzeTermin([rid], datum, zeit);
  return { text: ziehText(rezept(rid), datum, ergebnis, warnung), rueckgaengig };
}

/** Der Teil, wenn er sich auf einen anderen Tag legen lässt (wie am Tagesknopf der Gerichtseite): { r, b, t, frei (seine möglichen Tage) }; sonst null. */
function verschiebbar(rid, bid, jetzt) {
  const r = rezept(rid);
  const b = r && baustein(r, bid);
  const t = r && terminFuer(r);
  if (!b || !t || erledigt(r, b) || wartet(r, b)) return null;
  return { r, b, t, frei: tagesWahl(r, b, jetzt).tage.filter((x) => !x.zuSpaet).map((x) => x.iso) };
}

/**
 * Das Tagesfeld für einen einzelnen Teil: { tage (wie `ziehTage`, dazu `gesperrt`, wo der Teil nicht gemacht werden kann), eigen, satz }.
 * Null, wenn sich der Teil nicht verschieben lässt.
 */
export function ziehTeilTage(rid, bid, jetzt = Date.now()) {
  const x = verschiebbar(rid, bid, jetzt);
  if (!x) return null;
  const eigen = tagVon(x.t, x.b);
  const andere = x.frei.filter((iso) => iso !== eigen);
  const satz = andere.length ? `Möglich bis ${tagDatum(x.frei.at(-1))} Daneben loslassen bricht ab` : 'Dieser Teil geht nur an diesem Tag';
  return { tage: ziehTage([]).map((tag) => ({ ...tag, gesperrt: !x.frei.includes(tag.iso) })), eigen, satz };
}

/** Ein Teil im Plan wurde auf einen Tag gezogen: { text, rueckgaengig }; null, wenn er dort schon liegt oder dort nicht geht. */
export function zieheTeilAufTag(rid, bid, datum, jetzt = Date.now()) {
  const x = verschiebbar(rid, bid, jetzt);
  if (!x || !x.frei.includes(datum) || tagVon(x.t, x.b) === datum) return null;
  const { rueckgaengig } = mitRuecknahme(() => setzeTag(x.r, x.b, datum));
  return { text: `${x.b.name}: ${tagDatum(datum)}`, rueckgaengig };
}

/** Die Gerichte, die an diesem Tag zur selben Uhrzeit schon gegessen werden: im Blatt zugeordnet oder im Plan. */
function tischgenossen({ ids, tage, zeit }, rid) {
  const datum = tage[rid];
  const imBlatt = ids.filter((x) => x !== rid && tage[x] === datum);
  const imPlan = planListe().filter((e) => !ids.includes(e.rezept) && e.datum === datum && e.zeit === uhr(zeit)).map((e) => e.rezept);
  return [...imBlatt, ...imPlan].map(rezept);
}

/** Für wie viele das Gericht an seinem Tag gekocht würde: Wer zu einem Termin im Plan dazukommt, übernimmt dessen Zahl (wie `setzeTermin`). */
function zahlAm({ ids, tage, zeit }, rid) {
  const r = rezept(rid);
  const n = zahlFuerTermin(ids.filter((x) => tage[x] === tage[rid]), tage[rid], uhr(zeit));
  return n != null && zaehltMit(r) && !portionenSperre(r) ? passendeZahl(r, n) : portionen(r);
}

/** Die Unterzeile eines Gerichts: „noch kein Tag" oder „Sa 2.1. · 4 Portionen · zusammen mit Risotto und 1 weiteres". */
export function unterzeile(blatt, rid) {
  if (!blatt.tage[rid]) return 'noch kein Tag';
  const [erstes, ...mehr] = tischgenossen(blatt, rid);
  const dazu = erstes && `zusammen mit ${kurz(erstes)}${mehr.length ? ` und ${mehr.length} ${mehr.length > 1 ? 'weitere' : 'weiteres'}` : ''}`;
  return [tagDatum(blatt.tage[rid]), portionenText(zahlAm(blatt, rid)), dazu].filter(Boolean).join(' · ');
}

/** Die Hauptaktion: „Termine setzen" ohne Zuordnung, sonst „1 Termin setzen", „3 Termine setzen". */
export const hauptText = (n) => (n ? `${n} ${n === 1 ? 'Termin' : 'Termine'} setzen` : 'Termine setzen');

/**
 * Die Meldung nach dem Setzen: bei einem Termin wie `terminText`, sonst „3 Termine gesetzt · Sa 2.1. bis Di 5.1.", liegen alle am
 * selben Tag, „2 Termine gesetzt · Sa 2.1.". `ergebnis`: was `setzeTermine` geliefert hat.
 */
export function termineText(zuordnung, { umgelegt = [], zahl = null } = {}) {
  if (zuordnung.length === 1) return terminText(zuordnung[0].datum, umgelegt, zahl);
  const tage = zuordnung.map((x) => x.datum).sort();
  const [von, bis] = [tage[0], tage.at(-1)];
  return `${zuordnung.length} Termine gesetzt · ${tagDatum(von)}${bis === von ? '' : ` bis ${tagDatum(bis)}`}`;
}

/** An wen der Tag in diesem Blatt vergeben ist, ohne das aktive Gericht: die Namen. */
export const vergebenAn = ({ ids, tage, aktiv }, datum) => ids.filter((rid) => rid !== aktiv && tage[rid] === datum).map((rid) => kurz(rezept(rid)));

/**
 * Alles, was das Blatt zeigt: { zeilen, aktivName, haupt, gewarnt }. Je Zeile { id, r, name, aktiv, datum, unter, ansage, warnung, mehr }:
 * `warnung` ist die erste Warnung { text, grund } oder null, `mehr` der Satz „und 2 weitere Warnungen" oder ''. Gewarnt wird je Gericht
 * für sich (`terminProbe`); was sich die neu verteilten Gerichte gegenseitig antun, zeigt erst der Plan.
 */
export function verteilBild(blatt, jetzt = Date.now()) {
  const zeilen = blatt.ids.map((rid) => {
    const r = rezept(rid);
    const datum = blatt.tage[rid] ?? null;
    const [warnung = null, ...weitere] = datum ? terminProbe([rid], datum, uhr(blatt.zeit), jetzt).warnungen : [];
    const mehr = weitere.length ? `und ${weitere.length} weitere ${weitere.length > 1 ? 'Warnungen' : 'Warnung'}` : '';
    const ansage = [kurz(r), datum ? tagKurz(datum) : 'noch kein Tag', warnung && [warnung.text, mehr].filter(Boolean).join(', ')].filter(Boolean).join(', ');
    return { id: rid, r, name: kurz(r), aktiv: rid === blatt.aktiv, datum, unter: unterzeile(blatt, rid), ansage, warnung, mehr };
  });
  return {
    zeilen,
    aktivName: kurz(rezept(blatt.aktiv)),
    haupt: hauptText(zuordnungVon(blatt).length),
    gewarnt: zeilen.some((x) => x.warnung)
  };
}
