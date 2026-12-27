// Arbeit und Dauer (konzept-verbesserung.md 6.2): je Teil, je Tag und je Rezept, dazu die Warnungen, wenn ein Termin so nicht zu
// halten ist. Gerechnet wird überall mit derselben Vorausberechnung der Kochfolge (kochfolge.js). Ändert nichts am Stand.
//
//   Arbeit      die Minuten Arbeit, wie sie im Rezept stehen; an Angefangenem nur der offene Anteil
//   insgesamt   bis zum letzten Handgriff. Was danach nur noch kühlt oder zieht, steht dahinter (`danach`); wird das Gericht an dem
//               Tag gegessen, gehört es dazu
import { heute, tagPlus, tagDatum, wochentag, alsDatum, isoTag, kurz, dauer } from '../helfer.js';
import { rezept, arbeitVon } from './rezepte.js';
import { gegenText } from './kochen.js';
import { neueTeile, teileJetzt, ofenJetzt, vorausberechnung, zustandText } from './kochfolge.js';
import { AUS } from './ofen.js';
import { offener } from './kochteil.js';
import { planListe, probeEintrag } from './plan.js';
import { STANDARD_ZEIT } from './stand.js';
import { posten, postenAmTag, zuTun } from './tagesplan.js';

const MINUTE = 60000;
/** Erst ab so viel Verspätung wird gewarnt: Genauer ist die Rechnung nicht. */
const SPIEL = 10 * MINUTE;
/** An einem künftigen Tag beginnt niemand früher; gewarnt wird nur, was selbst dann nicht reicht. */
const FRUEH = 8 * 60;
/** Bis dahin wird an einem Vorbereitungstag gearbeitet. */
const SPAET = 22 * 60;
const LANGES_WARTEN = 12 * 60;

const KEIN_OFEN = { fremd: [] };
const runde5 = (min) => Math.max(5, Math.round(min / 5) * 5);
/** Wie die Restzeit: auf 5 Minuten, ab 10 Stunden auf volle Stunden. */
const richtwert = (min) => (min < 600 ? runde5(min) : Math.round(min / 60) * 60);

const minutenVon = (zeit = STANDARD_ZEIT) => { const [h, m] = zeit.split(':').map(Number); return h * 60 + m; };
/** Der Zeitpunkt an einem Tag; `minuten` seit Mitternacht. */
const um = (iso, minuten) => { const d = alsDatum(iso); d.setHours(0, minuten); return d.getTime(); };

/**
 * Diese Teile im Wechsel, begonnen um `start`: { handgriff, je, sperren }. `handgriff`: wann der letzte getan ist; `je`: Teil →
 * { b, beginn, fertig, wartet }. `fertig`: mit seiner letzten Wartezeit, `wartet` ist diese ({ schritt, bis }) oder null.
 */
function lauf(teile, start, ofen = KEIN_OFEN, oben = false) {
  const { eintraege, sperren } = vorausberechnung(teile, null, { ofen }, start, oben);
  const je = new Map(teile.map((t) => [t.id, { b: t.b, beginn: null, fertig: Math.max(start, ...t.warten.values()), wartet: null }]));
  let handgriff = start;
  for (const { schritt, um: beginn, bis, wartetBis, nachsehen, uebersprungen } of eintraege) {
    if (nachsehen || uebersprungen) continue;
    const x = je.get(schritt.teil);
    x.beginn ??= beginn;
    x.fertig = Math.max(x.fertig, bis, wartetBis ?? 0);
    if (wartetBis != null && wartetBis >= x.fertig) x.wartet = { schritt, bis: wartetBis };
    else if (bis >= x.fertig) x.wartet = null;
    handgriff = Math.max(handgriff, bis);
  }
  return { handgriff, je, sperren };
}
const fertigVon = ({ je }, schluessel) => Math.max(...schluessel.map((x) => je.get(x)?.fertig ?? 0));

const jeTeil = new WeakMap();
/** Ein Teil für sich: { arbeit, insgesamt }; `insgesamt` null, wenn es nicht mehr ist als die Arbeit. */
export function teilZeit(r, b) {
  if (!jeTeil.has(b)) {
    const arbeit = arbeitVon(b);
    const minuten = richtwert(Math.max(arbeit, lauf(neueTeile(r, [b]), 0).handgriff / MINUTE));
    jeTeil.set(b, { arbeit, insgesamt: minuten - arbeit >= 5 ? minuten : null });
  }
  return jeTeil.get(b);
}

/** Ein Rezept: { arbeit, gesamt, amTag }. `gesamt`: alles in einem Zug bis zum Servieren, `amTag`: nur der letzte Tag. */
export function rezeptZeiten(r) {
  const arbeit = (liste) => liste.reduce((n, b) => n + arbeitVon(b), 0);
  const letzter = Math.min(...r.bausteine.map((b) => b.vorab?.tage || 0));
  const bisServieren = (liste) => {
    const teile = neueTeile(r, liste);
    const x = lauf(teile, 0);
    return richtwert(Math.max(arbeit(liste), x.handgriff / MINUTE, ...teile.map((t) => x.je.get(t.id).fertig / MINUTE)));
  };
  return { arbeit: arbeit(r.bausteine), gesamt: bisServieren(r.bausteine), amTag: bisServieren(r.bausteine.filter((b) => (b.vorab?.tage || 0) === letzter)) };
}

/** Minuten, bis der letzte Handgriff dieser Teile getan ist, von Anfang an gerechnet. */
export const folgeMinuten = (r, bausteine) => lauf(neueTeile(r, bausteine), 0).handgriff / MINUTE;

const schluessel = (p) => `${p.r.id}/${p.b.id}`;
/** Die Teile dieser Posten, je Gericht zusammen gelesen. */
const teileAusPosten = (liste, lies) => [...new Set(liste.map((p) => p.r))].flatMap((r) => lies(r, liste.filter((p) => p.r === r).map((p) => p.b)));

/** Was von der Arbeit noch offen ist: im Verhältnis der Handgriffe. */
function offeneArbeit(p, t) {
  const alle = arbeitVon(p.b);
  const handgriffe = t?.schritte.filter((s) => !s.timer) ?? [];
  const offen = handgriffe.filter((s) => !t.erledigt.has(s.key)).length;
  return offen === handgriffe.length ? alle : runde5((alle * offen) / handgriffe.length);
}

const uhr = (zeit) => new Date(zeit).toLocaleTimeString('de-DE', { hour: 'numeric', minute: '2-digit' });
const auf5 = (zeit) => Math.ceil(zeit / (5 * MINUTE)) * 5 * MINUTE;
const ab5 = (zeit) => Math.floor(zeit / (5 * MINUTE)) * 5 * MINUTE;
/** „So 14:00", nach mehr als einer Woche „So 9.1. 14:00" */
function tagUhr(zeit) {
  const tag = isoTag(new Date(zeit));
  return `${tag < tagPlus(heute(), 7) ? wochentag(tag) : tagDatum(tag)} ${uhr(zeit)}`;
}

/** Ein Ende auf 5 Minuten; überall gleich gerundet, damit Kopf und Warnung dieselbe Uhrzeit nennen. */
const gerundet = (start, ende) => Math.round((start + runde5((ende - start) / MINUTE) * MINUTE) / (5 * MINUTE)) * 5 * MINUTE;

const ohneOfen = (teile) => teile.map((t) => ({ ...t, schritte: t.schritte.map((s) => ({ ...s, geraet: undefined })) }));

/** Das Gericht, das an seinem Esstag am weitesten zu spät käme: { text, grund, verspaetet, beginn }, sonst null. */
function esstagWarnung(gegessen, { start, ofen, heutig, lies }) {
  if (!gegessen.some(zuTun)) return null;
  const teile = teileAusPosten(gegessen, lies);
  const eintraege = [...new Set(gegessen.map((p) => p.e))];
  const zuSpaet = (x) => eintraege.map((e) => {
    const soll = um(e.datum, minutenVon(e.zeit));
    const fertig = fertigVon(x, gegessen.filter((p) => p.e === e).map(schluessel));
    return { e, soll, fertig, verspaetet: fertig - soll };
  }).sort((a, b) => b.verspaetet - a.verspaetet)[0];
  const x = lauf(teile, start, ofen);
  const { e, soll, fertig, verspaetet } = zuSpaet(x);
  if (verspaetet <= SPIEL) return null;
  const amOfen = x.sperren.length && zuSpaet(lauf(ohneOfen(teile), start)).verspaetet < verspaetet - SPIEL
    ? [...x.sperren].sort((a, b) => (b.bis - b.von) - (a.bis - a.von))[0] : null;
  const zeiten = new Set(eintraege.map((y) => y.zeit));
  const ende = gerundet(start, fertig);
  const wann = isoTag(new Date(ende)) === e.datum ? uhr(ende) : tagUhr(ende);
  const wird = `ca. ${wann} statt ${uhr(soll)}.`;
  const wer = zeiten.size > 1 ? `${kurz(rezept(e.rezept))}: ` : '';
  return {
    text: heutig ? `${wer}${wer ? 'so' : 'So'} wird es ${wird}` : `${wer}${wer ? 'selbst' : 'Selbst'} ab ${uhr(start)} wird es ${wird}`,
    grund: amOfen ? ofenSatz(amOfen, eintraege.length > 1) : null, verspaetet, beginn: soll - (fertig - start)
  };
}

function ofenSatz({ schritt, belegt: x, bis }, mehrere) {
  const gericht = mehrere ? kurz(rezept(schritt.teil.split('/')[0])) : schritt.b.name;
  const womit = x.art === AUS ? 'zum Auskühlen' : `bei ${x.grad} °C`;
  return `${gericht}: Der Ofen ist bis ca. ${uhr(auf5(bis))} ${womit} belegt (${x.gericht ? `${x.gericht}, ` : ''}${x.b.name}).`;
}

/** Wann der Teil spätestens da sein muss: wenn der erste beginnt, der ihn braucht; braucht ihn keiner, zum Essen. */
function gebrauchtUm(alle, p) {
  const { e, r, b } = p;
  const essen = um(e.datum, minutenVon(e.zeit));
  const braucht = alle.filter((q) => q.r === r && !q.fertig && q.b.braucht?.includes(b.id));
  if (!braucht.length) return essen;
  // Am selben Tag folgt er in der Kochfolge gleich danach; was dadurch zu spät wird, sagt jener Teil.
  const spaeter = braucht.filter((q) => q.tag > p.tag);
  if (spaeter.length < braucht.length) return Infinity;
  return Math.min(...spaeter.map((q) => {
    const amTag = alle.filter((x) => x.r === r && x.tag === q.tag && !x.fertig);
    const x = lauf(neueTeile(r, amTag.map((y) => y.b)), 0);
    const [schluss, bis] = q.tag === e.datum ? [essen, fertigVon(x, amTag.map(schluessel))] : [um(q.tag, SPAET), x.handgriff];
    return schluss - (bis - (x.je.get(schluessel(q))?.beginn ?? 0));
  }));
}

/** Teile, die an ihrem Vorbereitungstag nicht rechtzeitig fertig werden: { text, grund }, sonst null. */
function vorabWarnung(alle, liste, x, heutig) {
  const spaet = liste.map((p) => ({ p, ...x.je.get(schluessel(p)) })).filter(({ fertig }) => fertig)
    .map((y) => ({ ...y, soll: gebrauchtUm(alle, heutig ? { ...y.p, tag: heute() } : y.p) })).filter(({ fertig, soll }) => fertig > soll + SPIEL)
    .sort((a, b) => a.soll - b.soll);
  if (!spaet.length) return null;
  const [{ p, fertig, soll, wartet }, ...weitere] = spaet;
  const lange = wartet?.schritt.timer >= LANGES_WARTEN ? wartet.schritt.timer : 0;
  const grund = [
    lange ? `Mindestens ${dauer(lange)} ${heutig ? 'Den Termin verschieben.' : 'Entweder früher beginnen oder den Termin verschieben.'}` : '',
    weitere.length ? `Dazu ${weitere.length === 1 ? '1 weiterer Teil' : `${weitere.length} weitere Teile`}: ${weitere.map((y) => y.p.b.name).join(', ')}` : ''
  ].filter(Boolean).join(' ');
  return { text: `${p.b.name}: erst ${tagUhr(auf5(fertig))} fertig, gebraucht ${tagUhr(ab5(soll))}.`, grund: grund || null };
}

const TUT = { 'im Kühlschrank': 'kühlt', 'kühlt ab': 'kühlt', 'im Tiefkühler': 'gefriert', 'im Ofen': 'gart', 'im Wasserbad': 'gart', 'unter Druck': 'gart', wartet: 'ruht', 'geht auf': 'geht', 'tropft ab': 'tropft' };
/** Was nach dem letzten Handgriff noch läuft: „Danach kühlt noch: Panna cotta bis morgen 7:30." Leer ohne. */
function danachText(liste, x, ende, start, heutig, jetzt) {
  const rest = liste.map((p) => ({ name: p.b.name, wartet: x.je.get(schluessel(p))?.wartet })).filter(({ wartet }) => wartet?.bis > ende)
    .map(({ name, wartet }) => {
      const zustand = zustandText(wartet.schritt);
      const bis = heutig ? `bis ${gegenText(auf5(wartet.bis), jetzt).replace('gegen ', '')}` : dauer(richtwert(wartet.schritt.timer));
      return { tut: TUT[zustand] ?? zustand, text: `${name} ${bis}` };
    });
  if (!rest.length) return '';
  const einig = rest.every((y) => y.tut === rest[0].tut) ? rest[0].tut : 'laufen';
  return `Danach ${einig} noch: ${rest.map((y) => y.text).join(', ')}`.replace(/\.?$/, '.');
}

/**
 * Was ein Tag verlangt: { arbeit, insgesamt, fertig, danach, warnungen }, null, wenn nichts zu tun ist. `insgesamt` null, wenn es nicht
 * mehr ist als die Arbeit; `fertig` (nur heute): { gegen, spaetestens }, wann der letzte Handgriff getan ist, wenn man jetzt beginnt, und
 * bei weiten Spannen, wann spätestens; `begonnen`: Daran wird schon gekocht. `warnungen`: [{ text, grund, … }].
 */
export function tagesRechnung(alle, tag, jetzt = Date.now()) {
  const heutig = tag === heute();
  const liste = postenAmTag(alle, tag).filter((p) => !p.fertig && (heutig || !p.wartet));
  const offen = liste.filter(zuTun);
  if (!offen.length) return null;
  const isst = (p) => p.e.datum === tag;
  const essen = liste.filter(isst);
  const frueheste = Math.min(...essen.map((p) => minutenVon(p.e.zeit)));
  const start = heutig ? jetzt : um(tag, Math.min(FRUEH, frueheste - 120));
  const lies = heutig ? (r, bausteine) => teileJetzt(r, bausteine, jetzt) : neueTeile;
  const teile = teileAusPosten(liste, lies);
  const ofen = heutig ? ofenJetzt(teile, jetzt) : KEIN_OFEN;
  const x = lauf(teile, start, ofen);
  const bis = (y) => Math.max(y.handgriff, fertigVon(y, essen.map(schluessel)));
  const arbeit = offen.reduce((n, p) => n + offeneArbeit(p, teile.find((t) => t.id === schluessel(p))), 0);
  const minuten = richtwert(Math.max(arbeit, (bis(x) - start) / MINUTE));
  const ende = gerundet(start, Math.max(bis(x), start + arbeit * MINUTE));
  const spaet = heutig ? bis(lauf(teile, start, ofen, true)) : 0;
  return {
    arbeit, insgesamt: minuten - arbeit >= 5 ? minuten : null,
    fertig: heutig ? { gegen: gegenText(ende, jetzt), spaetestens: spaet - ende >= 60 * MINUTE ? auf5(spaet) : null, um: ende, begonnen: teile.some((t) => offener(t) && t.erledigt.size) } : null,
    danach: danachText(offen.filter((p) => !isst(p)), x, bis(x), start, heutig, jetzt),
    warnungen: [esstagWarnung(essen, { start, ofen, heutig, lies }), vorabWarnung(alle, offen.filter((p) => !isst(p) && p.e.datum > tag), x, heutig)].filter(Boolean)
  };
}

/**
 * Wie der Plan mit diesem Termin aussähe, ohne ihn zu setzen: { tage, warnung }. `tage`: worauf sich die Vorbereitung verteilt (ohne den
 * Esstag), `warnung`: die erste, die diese Gerichte auslösen, sonst null.
 */
export function terminProbe(ids, datum, zeit, jetzt = Date.now()) {
  const neu = ids.map((rid) => probeEintrag(rid, datum, zeit));
  const alle = posten([...planListe().filter((e) => !ids.includes(e.rezept)), ...neu]);
  const eigene = alle.filter((p) => neu.includes(p.e));
  const tage = [...new Set(eigene.filter((p) => zuTun(p) || p.wartet).map((p) => (p.tag < heute() ? heute() : p.tag)))].sort();
  let warnung = null;
  for (const tag of tage) {
    // Was andere Gerichte an ihrem Termin schon zu spät macht, ist nicht die Folge von diesem.
    [warnung = null] = tagesRechnung(alle.filter((p) => neu.includes(p.e) || p.e.datum !== tag || p.e.datum === datum), tag, jetzt)?.warnungen ?? [];
    if (warnung) break;
  }
  const anfang = warnung?.beginn && datum === heute() && warnung.beginn < jetzt ? `Du müsstest um ${uhr(ab5(warnung.beginn))} anfangen, jetzt ist es ${uhr(jetzt)}.` : null;
  return { tage: tage.filter((tag) => tag !== datum), warnung: warnung && { text: warnung.text, grund: [anfang, warnung.grund].filter(Boolean).join(' ') || null } };
}
