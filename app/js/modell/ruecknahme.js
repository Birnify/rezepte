// „Rückgängig": nimmt nur zurück, was die Handlung selbst geändert hat. Was danach geschehen ist (ein Haken, ein Timer),
// bleibt stehen. Lässt sich beides nicht vereinbaren, wird nichts zurückgenommen, und die Oberfläche sagt es: ganz oder gar nicht.
import { z, speichern } from './stand.js';
import { gerichteIn, ausKey } from './vorgang.js';
import { timerOrt, istPausenTimer } from './timer.js';

const istObjekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

function gleich(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => gleich(x, b[i]));
  if (!istObjekt(a) || !istObjekt(b)) return false;
  const felder = Object.keys({ ...a, ...b });
  return felder.every((f) => gleich(a[f], b[f]));
}

/** Aus vorher, nachher und heute der Wert ohne die eigene Änderung. Wurde er seither geändert, bleibt er, wie er heute ist. */
function ohneEigenes(vor, nach, heute) {
  if (gleich(vor, nach)) return heute;
  if (gleich(heute, nach)) return vor;
  if (!istObjekt(heute) || [vor, nach].some((x) => x !== undefined && !istObjekt(x))) return heute;
  const ergebnis = {};
  for (const feld of Object.keys({ ...vor, ...heute })) {
    const wert = ohneEigenes(vor?.[feld], nach?.[feld], heute[feld]);
    if (wert !== undefined) ergebnis[feld] = wert;
  }
  return vor === undefined && !Object.keys(ergebnis).length ? undefined : ergebnis;
}

/** Hat jemand seither genau das geändert, was die Handlung geändert hat? Steht es wieder wie davor, ist nichts mehr zurückzunehmen. */
function beides(vor, nach, heute) {
  if (gleich(vor, nach) || gleich(heute, nach) || gleich(heute, vor)) return false;
  if (!istObjekt(heute) || [vor, nach].some((x) => x !== undefined && !istObjekt(x))) return true;
  return Object.keys({ ...vor, ...nach }).some((feld) => beides(vor?.[feld], nach?.[feld], heute[feld]));
}

const mitId = (liste, id) => liste.find((x) => x.id === id);

/** Der Plan eintragsweise. Zurückgeholtes kommt an seine alte Stelle. */
function planOhneEigenes(vor, nach, heute) {
  const finde = (liste, x) => liste.find((y) => y.rezept === x.rezept);
  const bleibt = heute.map((h) => ohneEigenes(finde(vor, h), finde(nach, h), h)).filter(Boolean);
  vor.forEach((v, stelle) => {
    if (!finde(heute, v) && !finde(nach, v)) bleibt.splice(stelle, 0, v);
  });
  return bleibt;
}

const termin = (e) => e && { datum: e.datum, zeit: e.zeit, tage: e.tage || {}, menue: e.menue, haupt: e.haupt };
const eintragVon = (stand, rid) => stand.plan.find((e) => e.rezept === rid);

/** Wurde ein Plan-Eintrag, den die Handlung geändert hat, seither noch einmal geändert? Zwei Termine lassen sich nicht mischen. */
function planPasst(vor, nach, heute) {
  const alle = [...new Set([...vor.plan, ...nach.plan].map((e) => e.rezept))];
  return alle.every((rid) => {
    const [v, n, h] = [vor, nach, heute].map((stand) => termin(eintragVon(stand, rid)));
    return gleich(v, n) || gleich(h, n);
  });
}

const begonnen = (stand, id) => stand.kochen[id].fertig?.length > 0 || stand.timer.some((t) => t.vorgang === id);

/**
 * Jedes Gericht hat höchstens einen Kochvorgang. Käme einer zurück, dessen Gericht inzwischen neu gekocht wird, geht der
 * begonnene vor: { entfaellt } nennt die Vorgänge, die weichen, null: Beide sind begonnen, das lässt sich nicht vereinbaren.
 */
function kochenPasst(vor, nach, heute) {
  const entfaellt = new Set();
  for (const alt of Object.keys(vor.kochen).filter((id) => !nach.kochen[id] && !heute.kochen[id])) {
    const seine = gerichteIn(vor.kochen[alt]);
    for (const neu of Object.keys(heute.kochen).filter((id) => !nach.kochen[id] && gerichteIn(heute.kochen[id]).some((rid) => seine.includes(rid)))) {
      if (!begonnen(vor, alt)) entfaellt.add(alt);
      else if (!begonnen(heute, neu)) entfaellt.add(neu);
      else return null;
    }
  }
  return { entfaellt };
}

// ---------- Kochvorgänge und ihre Timer ----------

/** Was nur sagt, welche Karte zu sehen ist: Blättern und Ansehen ändern sonst nichts. */
const GEZEIGT = ['jetzt', 'vorher', 'unterbrochen', 'verlauf', 'ansicht', 'platz', 'ausPause', 'erschienen', 'merke'];
/** Listen ohne Wiederholung, Eintrag für Eintrag zurückzunehmen. */
const LISTEN = ['fertig', 'teile', 'bekannt', 'gerichte'];

/** Wurde in diesem Kochen seit `nach` nur geblättert? */
const nurGesehen = (nach, heute) => Object.keys({ ...nach, ...heute }).every((feld) => [...GEZEIGT, 'um', 'ruecknahme'].includes(feld) || gleich(heute[feld], nach[feld]));

const teilIn = (key) => key.slice(0, key.lastIndexOf('/'));
const unterschied = (a = [], b = []) => [...a.filter((x) => !b.includes(x)), ...b.filter((x) => !a.includes(x))];

function mischeListe(vor = [], nach = [], heute = []) {
  const liste = heute.filter((x) => vor.includes(x) || !nach.includes(x));
  vor.forEach((x, stelle) => { if (!nach.includes(x) && !liste.includes(x)) liste.splice(stelle, 0, x); });
  return liste;
}

/** Folgt `neu` im selben Teil auf `key` (oder ist es derselbe Schritt)? Was das Rezept in dessen Wartezeit legt, gehört nicht dazu. */
function folgtAuf(key, neu) {
  if (teilIn(key) !== teilIn(neu)) return false;
  const { b, schritt } = timerOrt({ id: key });
  const { schritt: spaeter } = timerOrt({ id: neu });
  if (!schritt || !spaeter) return true;
  const { bid, sid } = ausKey(key);
  return b.schritte.indexOf(spaeter) >= b.schritte.indexOf(schritt) && spaeter.waehrend !== `${bid}/${sid}`;
}

/** Die Schritte, an denen die Handlung etwas geändert hat: Haken oder Timer. Den Timer der Pause stellt die Kochfolge selbst. */
function beruehrte(vor, nach) {
  const ids = [...new Set([...vor.timer, ...nach.timer].filter((t) => !istPausenTimer(t)).map((t) => t.id))];
  const timer = ids.filter((id) => !gleich(mitId(vor.timer, id), mitId(nach.timer, id)));
  const beide = Object.keys(vor.kochen).filter((id) => nach.kochen[id]);
  return { timer, schritte: [...timer, ...beide.flatMap((id) => unterschied(vor.kochen[id].fertig, nach.kochen[id].fertig))] };
}

/** Der Teil darf nicht wieder warten, wenn er seither weitergekocht oder abgehakt ist, sein Kochen endete oder der Ofen neu gestellt wurde. */
function kochstandPasst(vor, nach, heute, { timer, schritte }) {
  const neu = Object.entries(heute.kochen).flatMap(([id, s]) => s.fertig.filter((key) => !(nach.kochen[id] ?? vor.kochen[id])?.fertig.includes(key)));
  if (schritte.some((key) => neu.some((x) => folgtAuf(key, x)))) return false;
  const abgehakt = (stand, key) => { const { rid, bid } = ausKey(key); return !!stand.erledigt[rid]?.[bid]; };
  if (schritte.some((key) => abgehakt(heute, key) && !abgehakt(nach, key))) return false;
  const timerPasst = timer.every((id) => {
    const [v, n, h] = [vor, nach, heute].map((stand) => mitId(stand.timer, id));
    if (v && !n) return !h && !(nach.kochen[v.vorgang] && !heute.kochen[v.vorgang]);
    return !!h && (v ? !beides(v, n, h) : gleich(h, n));
  });
  if (!timerPasst) return false;
  const vorgangPasst = Object.keys(nach.kochen).every((id) => {
    const [v, n, h] = [vor, nach, heute].map((stand) => stand.kochen[id]);
    if (gleich(v, n) || gleich(h, n)) return true;
    if (!v) return !h || nurGesehen(n, h);
    if (!h) return gleich(v.fertig, n.fertig); // das Kochen ist inzwischen vorbei; was nicht begonnen war, bleibt im Plan offen
    const dazu = n.teile.filter((x) => !v.teile.includes(x));
    if (h.fertig.some((key) => !n.fertig.includes(key) && dazu.includes(teilIn(key)))) return false;
    return Object.keys({ ...v, ...n }).filter((feld) => ![...GEZEIGT, ...LISTEN, 'um', 'ruecknahme'].includes(feld)).every((feld) => !beides(v[feld], n[feld], h[feld]));
  });
  if (!vorgangPasst) return false;
  const amOfen = timer.some((id) => timerOrt({ id }).schritt?.geraet) || ((timer.length || !gleich(vor.kochen, nach.kochen)) && !gleich(vor.ofen, nach.ofen));
  return !amOfen || gleich(heute.ofen?.gestellt, nach.ofen?.gestellt);
}

function vorgangOhneEigenes(v, n, h, schritte) {
  if (gleich(v, n)) return h;
  if (!v || !h) return undefined;
  if (gleich(h, n)) return v;
  // Hat erst die Handlung die Karte gewechselt, und wurde seither nur geblättert, geht es zur alten Karte zurück.
  const zurAlten = nurGesehen(n, h) && !gleich(v.jetzt, n.jetzt);
  const s = {};
  for (const feld of Object.keys({ ...v, ...n, ...h })) {
    const [a, b, c] = [v, n, h].map((x) => x[feld]);
    if (GEZEIGT.includes(feld)) s[feld] = zurAlten ? a : c;
    else if (LISTEN.includes(feld)) s[feld] = a || b || c ? mischeListe(a, b, c) : undefined;
    else if (feld === 'ruecknahme') s[feld] = gleich(b, c) ? a : undefined; // ihr Stand kennt diese Rücknahme nicht
    else s[feld] = ohneEigenes(a, b, c);
    if (s[feld] === undefined) delete s[feld];
  }
  // Der Teil wartet wieder: Seine nächste Karte und die Pause bestimmt die Kochfolge neu.
  if (!zurAlten && h.jetzt !== v.jetzt && h.jetzt != null && (h.jetzt === 'pause' || schritte.some((key) => teilIn(key) === teilIn(h.jetzt)))) {
    for (const feld of ['jetzt', 'ansicht', 'platz', 'ausPause']) delete s[feld];
  }
  return s;
}

function timerOhneEigenes(vor, nach, heute) {
  const bleibt = heute.map((h) => {
    const [v, n] = [mitId(vor, h.id), mitId(nach, h.id)];
    if (istPausenTimer(h) && !gleich(h, n)) return h;
    return !v && n ? null : v && n ? ohneEigenes(v, n, h) : h;
  }).filter(Boolean);
  vor.forEach((v, stelle) => { if (!mitId(heute, v.id) && !mitId(nach, v.id)) bleibt.splice(stelle, 0, v); });
  return bleibt;
}

/** Hier verlören sich Angaben still. `einkauf` ordnet sich bei jedem Speichern selbst. */
const EIGENE_ANGABEN = ['erledigt', 'portionen', 'vonMir'];

function nimmZurueck(vor, nach) {
  const heute = structuredClone(z);
  const kochen = kochenPasst(vor, nach, heute);
  const beruehrt = beruehrte(vor, nach);
  if (!kochen || !planPasst(vor, nach, heute) || !kochstandPasst(vor, nach, heute, beruehrt)) return false;
  if (EIGENE_ANGABEN.some((feld) => beides(vor[feld], nach[feld], heute[feld]))) return false;
  const alt = structuredClone(vor);
  for (const feld of Object.keys(alt)) {
    if (feld === 'plan') z.plan = planOhneEigenes(alt.plan, nach.plan, heute.plan);
    else if (feld === 'timer') z.timer = timerOhneEigenes(alt.timer, nach.timer, heute.timer);
    else if (feld === 'ofen') z.ofen = (gleich(alt.ofen, nach.ofen) || !gleich(heute.ofen, nach.ofen) ? heute : alt).ofen; // grad, art und um gehören zusammen
    else if (feld === 'kochen') {
      const ids = Object.keys({ ...alt.kochen, ...heute.kochen });
      const einzeln = ids.map((id) => {
        const [v, n, h] = [alt, nach, heute].map((stand) => stand.kochen[id]);
        return [id, v && !n ? v : vorgangOhneEigenes(v, n, h, beruehrt.schritte)];
      });
      z.kochen = Object.fromEntries(einzeln.filter(([id, s]) => s && !kochen.entfaellt.has(id)));
    } else z[feld] = ohneEigenes(alt[feld], nach[feld], heute[feld]) ?? {};
  }
  speichern();
  return true;
}

/**
 * Eine Handlung ausführen und merken, was sie ändert: { ergebnis, rueckgaengig }. `rueckgaengig()` liefert, ob es ging;
 * bei `false` ist nichts verändert, weil seither genau daran weitergemacht wurde (neuer Termin, neues Kochen, der Teil weitergekocht, der
 * Ofen neu gestellt). Bei `true` ist alles zurück, was die Handlung geändert hat, und alles spätere bleibt; Blättern zählt nicht.
 */
export function mitRuecknahme(tun) {
  const vor = structuredClone(z);
  const ergebnis = tun();
  const nach = structuredClone(z);
  return { ergebnis, rueckgaengig: () => nimmZurueck(vor, nach) };
}
