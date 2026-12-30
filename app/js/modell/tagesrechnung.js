// Arbeit und Dauer (konzept-verbesserung.md 6.2): je Teil, je Tag und je Rezept, dazu die Warnungen, wenn ein Termin so nicht zu
// halten ist. Gerechnet wird überall mit derselben Vorausberechnung der Kochfolge (kochfolge.js). Ändert nichts am Stand.
//
//   Arbeit      die Minuten Arbeit, wie sie im Rezept stehen; an Angefangenem nur der offene Anteil
//   insgesamt   bis zum letzten Handgriff und bis alles gegart ist. Was danach nur noch kühlt, ruht oder zieht, steht dahinter
//               (`danach`); wird das Gericht an dem Tag gegessen, gehört es zum Tag
import { heute, tagPlus, tagMinus, tagDatum, wochentag, alsDatum, isoTag, kurz, dauer } from '../helfer.js';
import { rezept, arbeitVon } from './rezepte.js';
import { gegenText, rundeUhr, richtwert } from './kochen.js';
import { neueTeile, teileJetzt, ofenJetzt, kochstelle, schrittMinuten, folgeDauer, vorausberechnung, gartNoch, ruhewort, gaengePlan, mitMenue, MINDESTPUFFER } from './kochfolge.js';
import { aktiverVorgang, gleicherTermin } from './lebenslauf.js';
import { vorgang } from './vorgang.js';
import { servierzeiten, istGangKey, fuerSich, mitGaengen, legungAus } from './menue.js';
import { AUS } from './ofen.js';
import { offener } from './kochteil.js';
import { planListe, probeEintrag, probeWahl, inPlanfolge, menues, terminFuer, tagVon, vorschlagTag, moeglicheTage } from './plan.js';
import { STANDARD_ZEIT } from './stand.js';
import { posten, postenAmTag, zuTun, arbeitDer, zuFrueh } from './tagesplan.js';

const MINUTE = 60000;
/** Erst ab so viel Verspätung wird gewarnt: Genauer ist die Rechnung nicht. */
const SPIEL = 10 * MINUTE;
/** So viel früher muss es ohne den belegten Ofen gehen, damit er der Grund ist; so viel später muss ein Termin etwas machen, damit er schuld ist. */
const DEUTLICH = 30 * MINUTE;
/** An einem künftigen Tag beginnt niemand früher; gewarnt wird nur, was selbst dann nicht reicht. */
const FRUEH = 8 * 60;
/** Bis dahin wird an einem Vorbereitungstag gearbeitet. */
const SPAET = 22 * 60;
const LANGES_WARTEN = 12 * 60;
/** Kürzeres Ruhen am Ende eines Teils nennt seine Zeile nicht, in Minuten. */
const KURZES_RUHEN = 15;
const EIN_TAG = 24 * 60;

const KEIN_OFEN = { fremd: [] };
const runde5 = (min) => Math.max(5, Math.round(min / 5) * 5);

const minutenVon = (zeit = STANDARD_ZEIT) => { const [h, m] = zeit.split(':').map(Number); return h * 60 + m; };
/** Der Zeitpunkt an einem Tag; `minuten` seit Mitternacht. */
const um = (iso, minuten) => { const d = alsDatum(iso); d.setHours(0, minuten); return d.getTime(); };

/**
 * Diese Teile im Wechsel, begonnen um `start`: { handgriff, gar, je, sperren }. `handgriff`: wann der letzte getan ist, `gar`: wann
 * dazu nichts mehr gart; `je`: Teil → { b, beginn, fertig, wartet }. `fertig`: mit seiner letzten Wartezeit, `wartet` ist diese
 * ({ schritt, bis }) oder null. `stelle`: wo das laufende Kochen steht (`kochstelle`).
 */
function lauf(teile, start, ofen = KEIN_OFEN, oben = false, stelle = null) {
  const da = stelle?.start && teile.some((t) => t.id === stelle.start.teil) ? stelle.start : null;
  const { eintraege, sperren } = vorausberechnung(teile, da, { ...stelle?.merk, ofen }, start, oben);
  // Wartet ein Teil nur noch, ist er fertig, wenn sein Timer endet, auch wenn das schon war.
  const je = new Map(teile.map((t) => [t.id, { b: t.b, beginn: null, fertig: Math.max(offener(t) ? start : 0, ...t.warten.values()), wartet: null }]));
  let handgriff = start;
  let gar = Math.max(start, ...teile.flatMap((t) => [...t.warten].filter(([key]) => gartNoch(t.schritte.find((s) => s.key === key))).map(([, ende]) => ende)));
  for (const { schritt, um: beginn, bis, wartetBis, nachsehen, uebersprungen } of eintraege) {
    if (nachsehen || uebersprungen) continue;
    const x = je.get(schritt.teil);
    x.beginn ??= beginn;
    x.fertig = Math.max(x.fertig, bis, wartetBis ?? 0);
    if (wartetBis != null && wartetBis >= x.fertig) x.wartet = { schritt, bis: wartetBis };
    else if (bis >= x.fertig) x.wartet = null;
    handgriff = Math.max(handgriff, bis);
    if (wartetBis != null && gartNoch(schritt)) gar = Math.max(gar, wartetBis);
  }
  return { handgriff, gar: Math.max(handgriff, gar), je, sperren };
}
const fertigVon = ({ je }, schluessel) => Math.max(...schluessel.map((x) => je.get(x)?.fertig ?? 0));

const jeTeil = new WeakMap();
/**
 * Ein Teil für sich: { arbeit, insgesamt, danach }; `insgesamt` null, wenn es nicht mehr ist als die Arbeit. `danach`: was er am Ende
 * nur noch ruht ({ minuten, tun: „kühlen" }), sonst null.
 */
export function teilZeit(r, b) {
  if (!jeTeil.has(b)) {
    const arbeit = arbeitVon(b);
    const x = lauf(neueTeile(r, [b]), 0);
    const minuten = richtwert(Math.max(arbeit, x.gar / MINUTE));
    const ruht = x.je.get(`${r.id}/${b.id}`)?.wartet;
    // Lief die Wartezeit schon neben dem Garen, zählt hier nur, was davon übrig ist.
    const rest = ruht ? Math.min(ruht.schritt.timer, (ruht.bis - x.gar) / MINUTE) : 0;
    const danach = rest >= KURZES_RUHEN ? { minuten: richtwert(rest), tun: ruhewort(ruht.schritt).tun } : null;
    jeTeil.set(b, { arbeit, insgesamt: minuten - arbeit >= 5 ? minuten : null, danach });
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

/** Was von der Arbeit noch offen ist: der Anteil der offenen Schritte, gerechnet mit ihren Minuten (`schrittMinuten`). */
function offeneArbeit(p, t) {
  const alle = arbeitVon(p.b);
  const minuten = (schritte) => schritte.reduce((summe, s) => summe + schrittMinuten(s), 0);
  const [ganz, getan] = t ? [minuten(t.schritte), minuten(t.schritte.filter((s) => t.erledigt.has(s.key)))] : [0, 0];
  return getan ? runde5((alle * (ganz - getan)) / ganz) : alle;
}

const uhr = (zeit) => new Date(zeit).toLocaleTimeString('de-DE', { hour: 'numeric', minute: '2-digit' });
const wannTag = (tag) => (tag > tagMinus(heute(), 7) && tag < tagPlus(heute(), 7) ? wochentag(tag) : tagDatum(tag));
/** „So 14:00", nach mehr als einer Woche „So 9.1. 14:00" */
const tagUhr = (zeit) => `${wannTag(isoTag(new Date(zeit)))} ${uhr(zeit)}`;

/** Diese Teile, als bräuchten sie keinen Ofen. */
const ohneOfen = (teile, betroffen) => teile.map((t) => (betroffen(t) ? { ...t, schritte: t.schritte.map((s) => ({ ...s, geraet: undefined })) } : t));
const gerichtVon = (teil) => teil.split('/')[0];

/** Wann das Gericht auf dem Tisch stehen soll: beim Menü mit seinem Gang, sonst zur Essenszeit. */
function servierUm({ datum, zeit, rezept: rid }, menue) {
  const gang = menue && servierzeiten(menue).find((g) => g.gerichte.some((r) => r.id === rid));
  return gang?.um ?? um(datum, minutenVon(zeit));
}
/** Der Puffer vor „Anfangen um", in Minuten: 10 % der Vorbereitung, mindestens 10. */
const pufferFuer = (minuten) => Math.max(MINDESTPUFFER, runde5(minuten / 10));

/** So viel früher oder später darf ein geplanter Teil fertig werden, wenn dafür später begonnen wird. */
const GLEICH = 2 * MINUTE;
/** Plan des Menüs → { zu, um }: Die Ansichten fragen beim Zeichnen mehrmals nach demselben Beginn. */
const beginne = new WeakMap();
/**
 * Die Vorbereitung passt oft in die Wartezeiten der geplanten Teile: der späteste Beginn zwischen `frueh` (alles Übrige davor) und `spaet` (das
 * erste Geplante), bei dem jeder geplante Teil trotzdem so fertig wird, als wäre alles Übrige schon getan, und das Übrige bis `essen`. Das muss auch
 * gelten, wenn man um `puffer` ms früher anfängt, wie es der Vorschlag sagt.
 */
function spaetesterBeginn(teile, frueh, spaet, essen, puffer) {
  if (spaet - frueh < 5 * MINUTE || !teile.some((t) => t.ab)) return frueh;
  const enden = (start) => { const { je } = lauf(teile, start, KEIN_OFEN, true); return teile.map((t) => je.get(t.id).fertig); };
  const soll = enden(frueh);
  const gleich = (um, i) => (teile[i].ab ? Math.abs(um - soll[i]) <= GLEICH : um <= Math.max(soll[i], essen));
  const passt = (start) => [start, rundeUhr(start - puffer)].every((ab) => enden(ab).every(gleich));
  let [gut, zuSpaet] = [frueh, spaet];
  while (zuSpaet - gut > 5 * MINUTE) {
    const mitte = (gut + zuSpaet) / 2;
    if (passt(mitte)) gut = mitte; else zuSpaet = mitte;
  }
  return gut;
}

/**
 * Was am Esstag dieses Gerichts und aller mit demselben Termin offen ist, von vorn geplant: { liste (Posten), teile, essen, plan }; null, wenn nichts offen ist.
 * Die Ordnung der Gänge kommt aus den Einträgen in `alle`, nicht aus dem Plan: So lässt sie sich ausprobieren. `ohneOfen`: siehe `gaengePlan`.
 */
export function esstagPlan(r, alle, { ohneOfen = false } = {}) {
  const e = alle.find((p) => p.r === r)?.e;
  if (!e) return null;
  const amTermin = alle.filter((p) => gleicherTermin(p.e, e));
  const liste = amTermin.filter((p) => zuTun(p) && (p.tag === e.datum || (e.datum === heute() && p.tag < e.datum)));
  if (!liste.length) return null;
  const essen = um(e.datum, minutenVon(e.zeit));
  const teile = teileAusPosten(liste, neueTeile);
  const legung = legungAus([...new Set(amTermin.map((p) => p.e))], e);
  return { liste, teile, essen, plan: gaengePlan({ datum: e.datum, zeit: e.zeit, gerichte: [...new Set(amTermin.map((p) => p.r))], ...legung, ohneOfen }, teile, essen) };
}

/**
 * „Anfangen um" für das Gericht oder, wenn es zu einem Menü gehört, für das ganze Menü (konzept-verbesserung.md 6.1):
 * { um, puffer, gaenge }. Dieselbe Zeit nennt die Warnung („Du müsstest um …“). So spät, wie die geplanten Teile es erlauben (`spaetesterBeginn`), minus `puffer` (Minuten), gerechnet mit den oberen
 * Werten und nur mit dem, was am Esstag offen ist. `um` ist wie jede geschätzte Uhrzeit gerundet und kann vorbei sein; `gaenge`:
 * die Servierzeiten, dazu `wird` und `belegt` aus `menuePlan`. null ohne Termin, wenn am Esstag nichts offen ist oder schon gekocht wird.
 */
export function anfangenUm(r, alle = posten()) {
  const am = esstagPlan(r, alle);
  if (!am || imGang(am.liste).length) return null;
  const { essen, teile, plan } = am;
  const { teile: anrichten, gaenge } = plan;
  const beginn = Math.min(essen, ...[...anrichten.values()].map((x) => x.ab));
  const vorher = teile.filter((t) => !anrichten.has(t.id));
  const minuten = vorher.length ? fertigVon(lauf(vorher, 0, KEIN_OFEN, true), vorher.map((t) => t.id)) / MINUTE : 0;
  const puffer = pufferFuer(minuten);
  const zu = teile.map((t) => t.id).join();
  if (beginne.get(plan)?.zu !== zu) beginne.set(plan, { zu, um: spaetesterBeginn(mitGaengen(teile, plan), beginn - minuten * MINUTE, beginn, essen, puffer * MINUTE) });
  return { um: rundeUhr(beginne.get(plan).um - puffer * MINUTE), puffer, gaenge: gaenge.map(({ name, art, gerichte, um: wann, wird, belegt }) => ({ name, art, gerichte, um: wann, wird, belegt })) };
}

/**
 * Die Gerichte, die an ihrem Esstag zu spät kämen, das späteste zuerst: [{ art, e, text, grund, verspaetet, beginn }]. Was erst nach
 * einem Gericht gegessen wird und noch nicht begonnen ist, hält es nicht auf. `mitNamen`: ob die Warnung das Gericht nennt.
 */
function esstagWarnungen(gegessen, { start, ofen, heutig, jetzt, teile: alle, stelle, mitNamen, menueVon, anfang }) {
  const eintraege = [...new Set(gegessen.map((p) => p.e))];
  const fertigUm = (y, e) => fertigVon(y, gegessen.filter((p) => p.e === e).map(schluessel));
  return eintraege.map((e) => {
    const plan = anfang(e);
    // Fängt man rechtzeitig an und ein Gang kommt trotzdem zu spät, liegt es am Menü: Früher anfangen hilft nicht.
    if (plan && plan.um >= start - SPIEL) {
      const gang = plan.gaenge.find((g) => g.gerichte[0].id === e.rezept);
      if (gang && gang.wird > gang.um + SPIEL) {
        const wo = gang.belegt && gerichtVon(gang.belegt) !== e.rezept ? `Der Ofen ist vorher belegt (${kurz(rezept(gerichtVon(gang.belegt)))}).` : null;
        return { art: 'essen', e, text: `${gang.name || 'Essen'} so erst ca. ${uhr(rundeUhr(gang.wird))}.`, grund: wo, verspaetet: gang.wird - gang.um, beginn: plan.um };
      }
      if (plan.gaenge.some((g) => g.gerichte.some((r) => r.id === e.rezept) && g.wird > g.um + SPIEL)) return null;
    }
    const soll = servierUm(e, menueVon(e));
    const vorher = new Set(eintraege.filter((y) => minutenVon(y.zeit) <= minutenVon(e.zeit)).map((y) => y.rezept));
    const teile = alle.filter((t) => vorher.has(istGangKey(t.id) ? t.b.gericht.id : gerichtVon(t.id)) || t.erledigt.size || t.offenBis != null);
    const x = lauf(teile, start, ofen, false, stelle);
    const fertig = fertigUm(x, e);
    if (fertig <= soll + SPIEL) return null;
    // Im Menü wartet jeder Gang auf den davor: Kommt er nur mit ihm zu spät, sagt es dessen Warnung.
    const davor = menueVon(e) ? eintraege.filter((y) => menueVon(y) === menueVon(e)).map((y) => ({ y, soll: servierUm(y, menueVon(y)) })).filter((y) => y.soll < soll) : [];
    if (davor.some((y) => fertigUm(x, y.y) - y.soll >= fertig - soll - SPIEL)) return null;
    // Der Ofen ist nur der Grund, wenn er einen Schritt dieses Gerichts aufhält und es ohne ihn rechtzeitig oder deutlich früher fertig wäre.
    const eigene = (teil) => gerichtVon(teil) === e.rezept;
    const [sperre] = x.sperren.filter((y) => eigene(y.schritt.teil)).sort((a, b) => (b.bis - b.von) - (a.bis - a.von));
    const ohne = sperre && fertigUm(lauf(ohneOfen(teile, (t) => eigene(t.id)), start, ofen, false, stelle), e);
    const amOfen = sperre && (ohne <= soll + SPIEL || ohne <= fertig - DEUTLICH);
    const ende = rundeUhr(fertig);
    const wird = `ca. ${isoTag(new Date(ende)) === e.datum ? uhr(ende) : tagUhr(ende)} statt ${uhr(soll)}.`;
    const wer = mitNamen(e) ? `${kurz(rezept(e.rezept))}: ` : '';
    const ab = start === jetzt ? 'jetzt' : isoTag(new Date(start)) === e.datum ? uhr(start) : tagUhr(start);
    const satz = heutig ? `So wird es ${wird}` : `Selbst ab ${ab} wird es ${wird}`;
    return {
      art: 'essen', e, text: wer ? wer + satz[0].toLowerCase() + satz.slice(1) : satz, grund: amOfen ? ofenSatz(sperre) : null,
      verspaetet: fertig - soll, beginn: plan?.um ?? soll - (fertig - start)
    };
  }).filter(Boolean).sort((a, b) => `${a.e.datum} ${a.e.zeit}`.localeCompare(`${b.e.datum} ${b.e.zeit}`) || b.verspaetet - a.verspaetet); // was zuerst gegessen wird, steht oben
}

function ofenSatz({ schritt, belegt: x, bis }) {
  const fremd = gerichtVon(x.teil) !== gerichtVon(schritt.teil);
  const wer = [...new Set([fremd && (x.gericht ?? kurz(rezept(gerichtVon(x.teil)))), x.b.name].filter(Boolean))].join(', ');
  const womit = x.art === AUS ? 'zum Auskühlen' : `bei ${x.grad} °C`;
  return `${schritt.b.name}: Der Ofen ist bis ca. ${uhr(rundeUhr(bis))} ${womit} belegt (${wer}).`;
}

/**
 * Teile, die erst an einem späteren Tag drankommen als ein Teil von `tag`, der sie braucht (nur von Hand so zu legen):
 * [{ art, e, text, grund }]. Überfälliges ist heute dran.
 */
function reihenfolgeWarnungen(alle, offen, tag) {
  const spaeter = alle.filter((q) => zuTun(q) && q.tag > tag);
  return spaeter.map((q) => ({ q, fuer: offen.filter((p) => p.e === q.e && p.b.braucht?.includes(q.b.id)) })).filter(({ fuer }) => fuer.length)
    .map(({ q, fuer }) => ({
      art: `reihenfolge/${q.b.id}`, e: q.e, text: `${q.b.name} liegt erst am ${wannTag(q.tag).replace(/\.?$/, '.')}`,
      grund: `Gebraucht für: ${fuer.map((p) => p.b.name).join(', ')}.`
    }));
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

/** Teile, die an ihrem Vorbereitungstag nicht rechtzeitig fertig werden, je Gericht eine Warnung: [{ art, e, text, grund, verspaetet }]. */
function vorabWarnungen(alle, liste, x, heutig) {
  const spaet = liste.map((p) => ({ p, ...x.je.get(schluessel(p)) })).filter(({ fertig }) => fertig)
    .map((y) => ({ ...y, soll: gebrauchtUm(alle, heutig ? { ...y.p, tag: heute() } : y.p) })).filter(({ fertig, soll }) => fertig > soll + SPIEL)
    .sort((a, b) => a.soll - b.soll);
  return [...new Set(spaet.map(({ p }) => p.e))].map((e) => {
    const [{ p, fertig, soll, wartet }, ...weitere] = spaet.filter((y) => y.p.e === e);
    const lange = wartet?.schritt.timer >= LANGES_WARTEN ? wartet.schritt.timer : 0;
    const grund = [
      lange ? `Mindestens ${dauer(lange)} ${heutig ? 'Den Termin verschieben.' : 'Entweder früher beginnen oder den Termin verschieben.'}` : '',
      weitere.length ? `Dazu ${weitere.length === 1 ? '1 weiterer Teil' : `${weitere.length} weitere Teile`}: ${weitere.map((y) => y.p.b.name).join(', ')}` : ''
    ].filter(Boolean).join(' ');
    return { art: 'vorab', e, text: `${p.b.name}: erst ${tagUhr(rundeUhr(fertig))} fertig, gebraucht ${tagUhr(rundeUhr(soll))}.`, grund: grund || null, verspaetet: fertig - soll };
  });
}

/** Was danach nur noch ruht: „Danach kühlt noch: Panna cotta bis morgen 7:30." Leer ohne. */
function danachText(liste, x, ende, heutig, jetzt) {
  const rest = liste.map((p) => ({ name: p.b.name, wartet: x.je.get(schluessel(p))?.wartet })).filter(({ wartet }) => wartet?.bis > ende)
    .map(({ name, wartet }) => {
      const bis = heutig ? `bis ${gegenText(wartet.bis, jetzt).replace('gegen ', '')}` : dauer(richtwert(wartet.schritt.timer));
      return { tut: ruhewort(wartet.schritt).tut, text: `${name} ${bis}` };
    });
  if (!rest.length) return '';
  const einig = rest.every((y) => y.tut === rest[0].tut) ? rest[0].tut : 'laufen';
  return `Danach ${einig} noch: ${rest.map((y) => y.text).join(', ')}`.replace(/\.?$/, '.');
}

/**
 * Die Vorgänge, in denen an diesen Posten schon gekocht wird: [{ r, id, bausteine }]; der eines Menüs steht einmal da, mit allen Gerichten.
 * Für die Rechnung zählt nur ein begonnener.
 */
const imGang = (liste) => [...new Set([...new Set(liste.map((p) => p.r))].flatMap((r) => {
  const aktiv = aktiverVorgang(r);
  return aktiv && liste.some((p) => p.r === r && aktiv.bausteine.includes(p.b)) ? [aktiv.id] : [];
}))].map(vorgang);

/**
 * Was ein Tag verlangt: { arbeit, insgesamt, laeuftBis, fertig, danach, warnungen }, null, wenn nichts offen ist. `arbeit` 0: Es wartet nur
 * noch etwas. `insgesamt` null, wenn es nicht mehr ist als die Arbeit; reicht es über 24 Stunden, steht stattdessen `laeuftBis` („Do 10:55").
 * `fertig` (nur heute): { gegen, um, spaetestens, begonnen }, wann der Tag geschafft ist, wenn man jetzt beginnt, und bei weiten Spannen, wann
 * spätestens; `begonnen`: Daran wird schon gekocht, es gilt das Ende, das auch die Kochkarte nennt. `warnungen`: [{ art, e, text, grund, … }].
 * `mitNamen`: welche Gerichte (Plan-Einträge) eine Warnung beim Namen nennt; sonst alle, sobald mehrere gegessen werden.
 */
export function tagesRechnung(alle, tag, jetzt = Date.now(), mitNamen = null) {
  const heutig = tag === heute();
  const liste = postenAmTag(alle, tag).filter((p) => !p.fertig && (heutig || !p.wartet));
  if (!liste.length) return null;
  const offen = liste.filter(zuTun);
  const isst = (p) => p.e.datum === tag;
  const essen = liste.filter(isst);
  const frueheste = Math.min(...essen.map((p) => minutenVon(p.e.zeit)));
  const start = heutig ? jetzt : Math.max(jetzt, um(tag, Math.min(FRUEH, frueheste - 120)));
  const einzeln = teileAusPosten(liste, heutig ? (r, bausteine) => teileJetzt(r, bausteine, jetzt) : neueTeile);
  // Ein Menü ist zu spät, wenn ein Gang zu spät kommt; dafür zählt die Folge mit ihren Servierzeiten.
  // Ein Gericht für sich wartet wie im Kochmodus mit dem Anrichten.
  const eintraege = [...new Set(essen.map((p) => p.e))];
  const mehrere = menues(eintraege);
  const einzelne = eintraege.filter((e) => !mehrere.some((m) => gleicherTermin(m, e))).map((e) => fuerSich(e, rezept(e.rezept))).filter(Boolean);
  const gemeinsam = [...mehrere, ...einzelne];
  const imMenue = gemeinsam.reduce((alleTeile, m) => mitMenue(m, alleTeile, start), einzeln);
  const menueVon = (e) => gemeinsam.find((m) => gleicherTermin(m, e)) ?? null;
  const ofen = heutig ? ofenJetzt(einzeln, jetzt) : KEIN_OFEN;
  const gang = heutig ? imGang(liste) : [];
  const teile = gang.length ? imMenue : einzeln;
  const stelle = gang.length ? kochstelle(gang[0].id, jetzt) : null;
  const x = lauf(teile, start, ofen, false, stelle);
  const bis = (y) => Math.max(y.gar, fertigVon(y, essen.map(schluessel)));
  const geschaetzt = offen.reduce((n, p) => n + offeneArbeit(p, teile.find((t) => t.id === schluessel(p))), 0);
  const rest = (bis(x) - start) / MINUTE;
  // Wird schon gekocht, gilt die Restzeit der Folge wie auf der Kochkarte; die geschätzte Arbeit schiebt das Ende nicht hinaus.
  const arbeit = gang.length ? Math.min(geschaetzt, Math.max(0, runde5(rest))) : geschaetzt;
  const genau = gang.length ? rest : Math.max(arbeit, rest);
  const minuten = richtwert(genau);
  const dauern = gang.map(({ r, id, bausteine }) => folgeDauer(r, bausteine, jetzt, id)).filter(Boolean);
  const ende = Math.max(rundeUhr(start + genau * MINUTE, jetzt), ...dauern.map((d) => d.fertigUm));
  const spaet = heutig ? Math.max(rundeUhr(bis(lauf(teile, start, ofen, true, stelle))), ...dauern.map((d) => d.spaetestens ?? 0)) : 0;
  const namen = mitNamen ?? (() => new Set(essen.map((p) => p.e)).size > 1);
  return {
    arbeit, insgesamt: offen.length && minuten - arbeit >= 5 && genau <= EIN_TAG ? minuten : null,
    laeuftBis: offen.length && genau > EIN_TAG ? tagUhr(ende) : null,
    fertig: heutig && offen.length ? { gegen: gegenText(ende, jetzt), spaetestens: spaet - ende >= 60 * MINUTE ? spaet : null, um: ende, begonnen: gang.length > 0 } : null,
    danach: danachText(offen.filter((p) => !isst(p)), x, Math.max(bis(x), heutig ? ende : 0), heutig, jetzt),
    warnungen: [
      ...esstagWarnungen(essen, { start, ofen, heutig, jetzt, teile: imMenue, stelle, mitNamen: namen, menueVon, anfang: (e) => anfangenUm(rezept(e.rezept), alle) }), ...reihenfolgeWarnungen(alle, offen, tag),
      ...vorabWarnungen(alle, liste.filter((p) => !isst(p) && p.e.datum > tag), x, heutig)
    ]
  };
}

const RUHIG = 60000;
/** „1. Gang 19:00 · 2. Gang 19:30 · 3. Gang 20:15" */
export const gaengeText = (gaenge) => gaenge.map((g) => `${g.name} ${uhr(g.um)}`).join(' · ');
/**
 * Der Vorschlag in Worten: { text, unter }. „Anfangen um 16:20", an einem anderen Tag als `tag` „Anfangen Sa 21:35"; ist die Zeit gerade
 * vorbei und trotzdem alles zu schaffen, „Jetzt anfangen". null, wenn der Termin so nicht zu halten ist (`zuSpaet`): Dann sagt es die
 * Warnung, und ein Vorschlag mit Puffer daneben widerspräche ihr.
 */
export function anfangAngabe(an, tag, zuSpaet, jetzt = Date.now(), wort = 'um') {
  if (!an || zuSpaet) return null;
  if (an.um + RUHIG > jetzt) {
    const wann = isoTag(new Date(an.um)) === tag ? `${wort} ${uhr(an.um)}` : tagUhr(an.um);
    return { text: `Anfangen ${wann}`, unter: `Vorschlag, mit ${dauer(an.puffer)} Puffer.` };
  }
  return { text: 'Jetzt anfangen', unter: 'Der Puffer ist fast aufgebraucht.' };
}

/**
 * Was an einem Tag gegessen wird, je Termin: [{ name, gerichte, zeiten, anfang, zeit }], das nächste Essen zuerst. `zeiten`: die Servierzeiten
 * eines Menüs; `anfang`: siehe `anfangAngabe`, null, wenn nichts zu tun ist. `warnungen`: die des Tages.
 */
export function esstage(alle, tag, warnungen, jetzt = Date.now()) {
  const eintraege = [...new Set(alle.filter((p) => p.e.datum === tag).map((p) => p.e))];
  const gemeinsam = menues(eintraege);
  const allein = eintraege.filter((e) => !gemeinsam.some((m) => gleicherTermin(m, e)));
  const termine = [...gemeinsam, ...allein.map((e) => ({ titel: kurz(rezept(e.rezept)), gerichte: [rezept(e.rezept)], gaenge: [], zeit: e.zeit }))];
  return termine.sort((a, b) => a.zeit.localeCompare(b.zeit)).map((m) => {
    const liste = alle.filter((p) => m.gerichte.includes(p.r) && zuTun(p) && (p.tag === tag || (tag === heute() && p.tag < tag)));
    const zuSpaet = warnungen.some((w) => w.art === 'essen' && m.gerichte.some((r) => r.id === w.e.rezept));
    return {
      name: m.titel, gerichte: m.gerichte, zeit: m.zeit, zeiten: m.gaenge.length > 1 ? gaengeText(m.gaenge) : '',
      anfang: liste.length ? anfangAngabe(anfangenUm(m.gerichte[0], alle), tag, zuSpaet, jetzt) : null
    };
  });
}
/** Wann das Gericht dieses Eintrags serviert wird („19:30"): im Menü mit seinem Gang. */
export const servierZeit = (e) => uhr(servierUm(e, menues(planListe().filter((x) => gleicherTermin(x, e)))[0]));

/** „Du müsstest um 9:20 anfangen, jetzt ist es 10:00."; lag das vor heute, mit dem Tag. */
export function anfangText(beginn, jetzt) {
  const zeit = rundeUhr(beginn);
  const tag = isoTag(new Date(zeit));
  if (tag === heute()) return `Du müsstest um ${uhr(zeit)} anfangen, jetzt ist es ${uhr(jetzt)}.`;
  return `Du hättest ${tag === tagMinus(heute(), 1) ? 'gestern' : `am ${wannTag(tag)}`} um ${uhr(zeit)} anfangen müssen.`;
}

/**
 * Wie der Plan mit diesem Termin aussähe, ohne ihn zu setzen: { tage, warnungen }. `tage`: worauf sich die Vorbereitung verteilt (ohne den
 * Esstag), `anfang`: „Anfangen um“ am Esstag (`anfangenUm`), `warnungen`: [{ text, grund }], was dadurch neu oder deutlich später zu spät kommt; ein anderes Gericht wird dabei genannt.
 * `gleich`: im Blatt gewählt, ob mehrere Hauptspeisen gleichzeitig kommen (null: nicht gewählt).
 */
export function terminProbe(ids, datum, zeit, jetzt = Date.now(), gleich = null) {
  if (!ids.length) return { tage: [], anfang: null, warnungen: [] };
  const bisher = planListe().filter((e) => !ids.includes(e.rezept));
  const dann = probeWahl(inPlanfolge([...bisher, ...ids.map((rid) => probeEintrag(rid, datum, zeit, ids))]), { datum, zeit }, gleich);
  const neu = dann.filter((e) => ids.includes(e.rezept));
  const [andere, alle] = [posten(bisher), posten(dann)];
  const eigene = alle.filter((p) => neu.includes(p.e));
  const tage = [...new Set(eigene.filter((p) => zuTun(p) || p.wartet).map((p) => (p.tag < heute() ? heute() : p.tag)))].sort();
  const warnungen = tage.flatMap((tag) => {
    const vorher = tagesRechnung(andere, tag, jetzt)?.warnungen ?? [];
    const schon = (w) => vorher.some((v) => v.art === w.art && v.e.rezept === w.e.rezept && (w.verspaetet ?? 0) < (v.verspaetet ?? 0) + DEUTLICH);
    return (tagesRechnung(alle, tag, jetzt, (e) => ids.length > 1 || !neu.includes(e))?.warnungen ?? []).filter((w) => !schon(w));
  }).sort((a, b) => neu.includes(b.e) - neu.includes(a.e));
  return {
    tage: tage.filter((tag) => tag !== datum),
    anfang: anfangenUm(rezept(ids[0]), alle),
    warnungen: warnungen.map(({ art, e, text, grund, beginn }) => {
      const anfang = art === 'essen' && neu.includes(e) && datum === heute() && beginn < jetzt ? anfangText(beginn, jetzt) : null;
      return { text, grund: [anfang, grund].filter(Boolean).join(' ') || null };
    })
  };
}

/**
 * Käme der Teil an diesem Tag zu spät? `da`: sein Posten, `iso`: der Tag. Ja, wenn ihn ein anderer schon früher braucht, wenn seinetwegen eine
 * Warnung dazukommt oder deutlich schlimmer wird oder wenn er auch ganz allein nicht fertig würde.
 */
function kaemeZuSpaet(alle, da, iso, jetzt) {
  const gebraucht = alle.filter((q) => q.e === da.e && !q.fertig && q.b.braucht?.includes(da.b.id)).map((q) => (q.tag < heute() ? heute() : q.tag));
  if (gebraucht.some((tag) => tag < iso)) return true;
  const warnt = (liste) => (tagesRechnung(liste, iso, jetzt)?.warnungen ?? []).filter((w) => w.e === da.e && ['essen', 'vorab'].includes(w.art));
  const dort = { ...da, tag: iso };
  const uebrige = alle.filter((p) => p !== da);
  const mit = warnt([...uebrige, dort]);
  if (!mit.length) return false;
  const ohne = warnt(uebrige);
  return mit.some((w) => !ohne.some((v) => v.art === w.art && w.verspaetet < v.verspaetet + DEUTLICH)) || warnt([dort]).length > 0;
}

/**
 * Alles für „… machen am": { tage, zuFrueh }. `tage`: [{ iso, gewaehlt, vorschlag, esstag, zuSpaet, anfang, minuten }]. `zuSpaet`: Dort würde
 * der Teil nicht mehr rechtzeitig fertig; `anfang`: am Esstag, wann man dann beginnt („anfangen um 14:20"); `minuten`: Arbeit, die dort schon liegt.
 */
export function tagesWahl(r, b, jetzt = Date.now()) {
  const t = terminFuer(r);
  const alle = posten();
  const da = alle.find((p) => p.r === r && p.b === b);
  const vorbei = t.datum < heute();
  const tage = moeglicheTage(t, b).map((iso) => {
    const esstag = iso === t.datum;
    const zuSpaet = !vorbei && !!da && zuTun(da) && kaemeZuSpaet(alle, da, iso, jetzt);
    const an = esstag && da && !zuSpaet ? anfangAngabe(anfangenUm(r, alle.map((p) => (p === da ? { ...p, tag: iso } : p))), iso, false, jetzt) : null;
    return {
      iso, gewaehlt: iso === tagVon(t, b), vorschlag: iso === vorschlagTag(t, b), esstag, zuSpaet, anfang: an ? an.text[0].toLowerCase() + an.text.slice(1) : null,
      minuten: arbeitDer(alle.filter((p) => p !== da && zuTun(p) && p.tag === iso))
    };
  });
  // Käme der Teil an jedem Tag zu spät, bleibt keiner gesperrt: Die Warnung im Plan sagt, um wie viel es später wird.
  const alleZuSpaet = tage.length > 0 && tage.every((x) => x.zuSpaet);
  return { tage: alleZuSpaet ? tage.map((x) => ({ ...x, zuSpaet: false })) : tage, zuFrueh: zuFrueh(t, b), vorbei };
}
