// Übergabe an ein anderes Gerät: den Stand für einen Link kurz fassen, einen Link prüfen und übernehmen
// (konzept-verbesserung.md 10.1). Verdichten und entpacken übergibt der Aufrufer (dienste/packen.js).
//
// Paket (der Teil hinter „#/uebernahme/"): FASSUNG, dann „p" oder „u" und der gepackte Text. Der Text ist JSON mit kurzen Namen:
//   f Format des Stands   v Zeitpunkt (ms); alle Zeiten im Stand stehen als Abstand dazu
//   p { Rezept: Portionen }           g Plan: [{ r, d, z, t, a, e, m }]      e { Rezept: [erledigte Teile] }
//   z { Liste: { Teil: zukaufen } }   a { Liste: [[angehakt], [abgehakt]] }   b { Rezept: { Teil: '0-3,5', '': [andere] } }
//   h { Liste: { Posten: [habe ich, im Wagen, auf der Liste] } }   was vom Einkauf da ist (gedeckt.js), ohne die Nullen am Ende
//   k { Vorgang: Felder nach VORGANG }  t Timer: [{ i, v, e, d, s }]   o was wegen der Länge fehlt: 'b' und 'a' (a und h)
// `m` ist der selbst gelegte Gang als [Gang, Abstand oder 0]; der Termin dazu steht schon in `d` und `z`. Ältere Fassungen lassen ihn fallen.
// Leeres fehlt. Was hier keinen kurzen Namen hat, steht mit „_" davor unter seinem vollen. Der Empfänger nimmt davon, was seine
// Prüfung (pruefung.js) kennt; alles andere lässt er fallen.
//
// Nie im Paket: Felder des Stands, die oben nicht stehen (`vonMir`: Notizen, Sterne, Kochtage; letzte Sicherung). Das Übernehmen fasst
// sie nicht an. Auch „Rückgängig" auf der Kochkarte und nur geöffnete Vorgänge bleiben zurück.
import { z, FORM } from './stand.js';
import { gerichtAus, gerichteIn, ausKey } from './vorgang.js';
import { hatBegonnen } from './lebenslauf.js';
import { geordneterEinkauf, PLAN_LISTE } from './gedeckt.js';
import { pruefeStand, quittiereAbgelaufene, tauscheAus } from './sicherung.js';
import { GRENZEN } from './pruefung.js';
import { ordnungAus, ordnungFuer, wahlAus } from './menue.js';

/** Zählt hoch, wenn sich der Aufbau des Pakets so ändert, dass diese Fassung es nicht mehr läse. */
const FASSUNG = 1;
/**
 * Zeichen. Ein Code mit 1200 Zeichen hat höchstens 117 Felder je Seite; bei 320 px Breite sind das 2,3 px je Feld, und
 * größer lässt er sich dort nicht zeigen. Längere Links kürzen manche Apps, dann bleibt die Sicherung als Datei.
 */
export const CODE_HOECHSTENS = 1200;
export const LINK_HOECHSTENS = 8000;
/** So lange nach dem Kopieren läutet auf dem neuen Gerät, was inzwischen abgelaufen ist. Danach ist der Link ein alter Stand. */
const FRISCH = 3600000;
/** Was wegfällt, wenn der Link zu lang wird, der Reihe nach. */
const STUFEN = [[], ['bereit'], ['bereit', 'auswahl']];
const WEGGELASSEN = { bereit: 'b', auswahl: 'a' };

/** So alt darf ein Paket sein, wenn es das Gerät verlässt; das offene Blatt packt danach neu. */
const HALTBAR = 30000;
/** So lange steht derselbe QR-Code; öfter zu wechseln störte das Scannen. */
const CODE_HALTBAR = 3 * 60000;

const istObjekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const leer = (x) => x == null || (typeof x === 'object' && !Object.keys(x).length);
const ohneLeere = (objekt) => Object.fromEntries(Object.entries(objekt).filter(([, x]) => !leer(x)));
const jeEintrag = (objekt, tun) => ohneLeere(Object.fromEntries(Object.entries(objekt ?? {}).map(([k, x]) => [k, tun(x, k)])));
/** Die Schlüssel, die `true` tragen. */
const angehakt = (objekt, an = true) => Object.keys(objekt).filter((k) => !!objekt[k] === an);
const alsHaken = (liste, an = true) => Object.fromEntries((liste ?? []).map((k) => [k, an]));

// ---------- Läufe: [0,1,2,5] ↔ „0-2,5" ----------

function laeufe(zahlen) {
  const teile = [];
  for (const n of zahlen) {
    const letzter = teile.at(-1);
    if (letzter && letzter[1] === n - 1) letzter[1] = n; else teile.push([n, n]);
  }
  return teile.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join();
}
/**
 * Wie viel ein Paket beim Lesen noch entfalten darf. Ein Lauf ist kurz und kann für Tausende Einträge stehen; gezählt wird
 * deshalb vor dem Entfalten. Wirft, sobald es zu viel ist.
 */
function vorrat() {
  let rest = GRENZEN.eintraege;
  return (n) => { if ((rest -= n) < 0) throw new Error('zu viele Einträge'); };
}
function ausLaeufen(text, nimm) {
  const zahlen = [];
  for (const lauf of text.split(',')) {
    const [a, b = a] = /^(\d{1,4})(?:-(\d{1,4}))?$/.exec(lauf).slice(1).filter(Boolean).map(Number);
    const n = b - a + 1;
    if (n < 1 || n > GRENZEN.lauf) throw new Error('kein Lauf');
    nimm(n);
    for (let i = a; i <= b; i++) zahlen.push(i);
  }
  return zahlen;
}

// ---------- Schritte: „huhn/jus/s03" als Nummer des Teils im Vorgang und Nummer des Schritts ----------

const schrittId = (n) => `s${String(n).padStart(2, '0')}`;

/** ['r/a/s01', 'r/a/s02', 'pause', 'r/b/s01'] → „0:1-2 p 1:1"; was anders heißt, steht mit „=" ausgeschrieben da. */
function schritteKurz(keys, teile) {
  const gruppen = [];
  for (const key of keys) {
    const [, teil, nr] = /^(.*)\/s(\d{2,4})$/.exec(key) ?? [];
    const stelle = teile.indexOf(teil);
    if (stelle < 0 || schrittId(Number(nr)) !== `s${nr}`) gruppen.push({ text: key === 'pause' ? 'p' : `=${encodeURIComponent(key)}` });
    else if (gruppen.at(-1)?.stelle === stelle) gruppen.at(-1).nummern.push(Number(nr));
    else gruppen.push({ stelle, nummern: [Number(nr)] });
  }
  return gruppen.map((g) => g.text ?? `${g.stelle}:${laeufe(g.nummern)}`).join(' ');
}
function schritteLang(text, teile, nimm) {
  return text.split(' ').filter(Boolean).flatMap((gruppe) => {
    if (gruppe === 'p' || gruppe[0] === '=') {
      nimm(1);
      return [gruppe === 'p' ? 'pause' : decodeURIComponent(gruppe.slice(1))];
    }
    const [stelle, nummern] = gruppe.split(':');
    if (!teile[stelle]) throw new Error('unbekannter Teil');
    return ausLaeufen(nummern, nimm).map((n) => `${teile[stelle]}/${schrittId(n)}`);
  });
}

// ---------- Felder umbenennen ----------

/** Wie ein Feld kurz heißt und sich umrechnet: { name, hin?, her? }; `u` trägt { vom, teile }, beim Lesen auch `nimm` (vorrat). */
const gleich = (x) => x;
const zeit = { hin: (x, { vom }) => x - vom, her: (x, { vom }) => x + vom };
const schritte = { hin: (x, { teile }) => schritteKurz(x, teile), her: (x, { teile, nimm }) => schritteLang(x, teile, nimm) };
const schritt = { hin: (x, { teile }) => schritteKurz([x], teile), her: (x, { teile, nimm }) => schritteLang(x, teile, nimm)[0] };
const mitSchritt = (feld, zahl) => ({
  hin: (x, u) => [schritt.hin(x[feld], u), x[zahl]],
  her: ([a, b], u) => ohneLeere({ [feld]: schritt.her(a, u), [zahl]: b })
});
const PLAN = { rezept: { name: 'r' }, datum: { name: 'd' }, zeit: { name: 'z' }, tage: { name: 't' }, ab: { name: 'a' }, einkauf: { name: 'e' }, menue: { name: 'm' }, haupt: { name: 'h' } };
const TIMER = { id: { name: 'i' }, vorgang: { name: 'v' }, ende: { name: 'e', ...zeit }, dauer: { name: 'd' }, still: { name: 's' } };
const VORGANG = {
  anlass: { name: 'a' }, gerichte: { name: 'g' }, teile: { name: 't' }, fertig: { name: 'f', ...schritte }, bekannt: { name: 'b', ...schritte },
  verlauf: { name: 'v', ...schritte }, erschienen: { name: 'e', ...schritte }, jetzt: { name: 'j', ...schritt },
  ansicht: { name: 'n', ...mitSchritt('karte', 'ab') }, platz: { name: 'p', ...mitSchritt('key', 'stelle') },
  vorher: { name: 'o' }, unterbrochen: { name: 'u' }, ausPause: { name: 'q' }, merke: { name: 'm' }, von: { name: 'w' },
  begonnen: { name: 's', ...zeit }, um: { name: 'h', ...zeit }
};

const kurzNach = (felder, u = {}) => (objekt) => Object.fromEntries(Object.entries(objekt).filter(([, x]) => x !== undefined).map(([feld, x]) => {
  const { name = `_${feld}`, hin = gleich } = Object.hasOwn(felder, feld) ? felder[feld] : {};
  return [name, x === null ? null : hin(x, u)];
}));
const langNach = (felder, u = {}) => (objekt) => Object.fromEntries(Object.entries(objekt).flatMap(([kurz, x]) => {
  if (kurz[0] === '_') return [[kurz.slice(1), x]];
  const [feld, { her = gleich }] = Object.entries(felder).find(([, { name }]) => name === kurz) ?? ['', {}];
  return feld ? [[feld, x === null ? null : her(x, u)]] : [];
}));

// ---------- Plan-Eintrag ----------

/** Ein Gang und eine Wahl, die für einen anderen Termin galten, bleiben zurück. */
function planKurz(e) {
  const { menue, haupt, ...rest } = e;
  const gilt = !!ordnungAus([e], e);
  const gleich = wahlAus([e], e);
  return kurzNach(PLAN)({ ...rest, tage: leer(e.tage) ? undefined : e.tage, menue: gilt ? [menue.gang, menue.abstand ?? 0] : undefined, haupt: gleich == null ? undefined : Number(gleich) });
}
function planLang(kurz) {
  const { menue, haupt, ...e } = { tage: {}, ...langNach(PLAN)(kurz) };
  const an = ordnungFuer(e.datum, e.zeit);
  return { ...e, ...(Array.isArray(menue) && { menue: { gang: menue[0], abstand: menue[1] || null, an } }), ...([0, 1].includes(haupt) && { haupt: { gleich: !!haupt, an } }) };
}

// ---------- Kochvorgang und Bereitstellen ----------

/** Das Gericht steht schon in der Kennung; Teile stehen ohne es da. */
function vorgangKurz({ ruecknahme, anlass, teile, ...s }, id, vom) {
  const vorn = `${gerichtAus(id)}/`;
  const ueblich = anlass.art === 'gericht' && `${anlass.rezept}/` === vorn && Object.keys(anlass).length === 2;
  return {
    ...(!ueblich && { a: anlass }),
    t: teile.map((t) => (t.startsWith(vorn) ? t.slice(vorn.length) : t)),
    ...kurzNach(VORGANG, { vom, teile })(s)
  };
}
function vorgangLang({ a, t, ...rest }, id, { vom, nimm }) {
  const rid = gerichtAus(id);
  const teile = t.map((x) => (x.includes('/') ? x : `${rid}/${x}`));
  return { anlass: a ?? { art: 'gericht', rezept: rid }, teile, ...langNach(VORGANG, { vom, teile, nimm })(rest) };
}

function bereitKurz(haken) {
  const kurz = {};
  const sonst = [];
  for (const key of angehakt(haken)) {
    const [, teil, nr] = /^(.+):(\d{1,4})$/.exec(key) ?? [];
    if (teil && String(Number(nr)) === nr) (kurz[teil] ||= []).push(Number(nr)); else sonst.push(key);
  }
  return ohneLeere({ ...jeEintrag(kurz, (n) => laeufe(n.sort((a, b) => a - b))), '': sonst });
}
const bereitLang = ({ '': sonst, ...teile }, nimm) => alsHaken([
  ...Object.entries(teile).flatMap(([teil, nummern]) => ausLaeufen(nummern, nimm).map((n) => `${teil}:${n}`)), ...(sonst ?? [])
]);

/** { habe: 150, wagen: true } ↔ [150, true] */
const GEDECKT = ['habe', 'wagen', 'will'];
function gedecktKurz(s) {
  const werte = GEDECKT.map((feld) => s[feld] || 0);
  while (!werte.at(-1) && werte.length) werte.pop();
  return werte;
}
const gedecktLang = (werte) => Object.fromEntries(GEDECKT.map((feld, i) => [feld, werte[i]]).filter(([, x]) => x));

// ---------- Paket schreiben ----------

/** Die Gerichte, um die es in einem Stand geht: im Plan, im Kochen oder mit einem Timer. */
const betroffen = ({ plan, kochen, timer }) => new Set([
  ...plan.map((e) => e.rezept), ...Object.values(kochen).flatMap(gerichteIn), ...timer.map((t) => ausKey(t.id).rid)
]);

/** Der Stand als Text, ohne die Teile in `ohne`; ändert nichts. Was davon wirklich fehlt, sagt das Paket dem Empfänger. */
export function alsPaketText(ohne = [], vom = Date.now()) {
  const kochen = Object.fromEntries(Object.entries(z.kochen).filter(([id, s]) => !s.nurTimer && hatBegonnen(id)));
  const dabei = betroffen({ ...z, kochen });
  const nur = (feld, ...dazu) => Object.fromEntries(Object.entries(z[feld]).filter(([rid]) => dabei.has(rid) || dazu.includes(rid)));
  const einkauf = nur('einkauf', '*');
  const haken = {
    auswahl: ohneLeere({
      a: jeEintrag(einkauf, ({ auswahl }) => (leer(auswahl) ? null : [angehakt(auswahl), angehakt(auswahl, false)])),
      h: jeEintrag(einkauf, ({ gedeckt }) => jeEintrag(gedeckt, gedecktKurz))
    }),
    bereit: jeEintrag(nur('bereit'), bereitKurz)
  };
  const fehlt = ohne.filter((was) => !leer(haken[was]));
  return JSON.stringify({
    f: FORM.format,
    v: vom,
    ...ohneLeere({
      p: nur('portionen'),
      g: z.plan.map(planKurz),
      e: jeEintrag(nur('erledigt'), (teile) => angehakt(teile)),
      z: jeEintrag(einkauf, ({ zukauf }) => zukauf),
      ...(ohne.includes('auswahl') ? {} : haken.auswahl),
      b: ohne.includes('bereit') ? null : haken.bereit,
      o: fehlt.map((was) => WEGGELASSEN[was]),
      k: jeEintrag(kochen, (s, id) => vorgangKurz(s, id, vom)),
      t: z.timer.map(kurzNach(TIMER, { vom }))
    })
  });
}

/**
 * Die Links zu diesem Stand: { link, code, vom }, je { url, ohne } oder null, wenn auch das Kürzeste zu lang ist. `code` ist für den
 * QR-Code. `ohne` nennt, was fehlt ('bereit', 'auswahl'). `packe`: siehe dienste/packen.js; `alsUrl` macht aus dem Paket die Adresse.
 */
export async function macheLinks({ packe, alsUrl }, vom = Date.now()) {
  const voll = alsPaketText([], vom);
  const gibtEs = (was) => alsPaketText([was], vom) !== voll;
  const alle = await Promise.all(STUFEN.map(async (ohne) => (
    { ohne: ohne.filter(gibtEs), url: alsUrl(`${FASSUNG}${await packe(alsPaketText(ohne, vom))}`) })));
  const bis = (laenge) => alle.find(({ url }) => url.length <= laenge) ?? null;
  return { link: bis(LINK_HOECHSTENS), code: bis(CODE_HOECHSTENS), vom };
}

/**
 * Muss neu gepackt werden, bevor etwas hinausgeht? `links` aus `macheLinks`, `von` und `stand`: Kennung des Stands, zu dem sie
 * gehören, und des heutigen. Sonst zählte „frisch" ab dem Öffnen des Blatts statt ab dem Kopieren.
 */
export const mussNeuPacken = (links, von, stand, jetzt = Date.now()) => !links || von !== stand || Math.abs(jetzt - links.vom) >= HALTBAR;
/** Soll der gezeigte QR-Code (`gezeigt`, wie `links`) dem neu gepackten weichen? */
export const codeVeraltet = (gezeigt, von, stand, jetzt = Date.now()) => !gezeigt || von !== stand || Math.abs(jetzt - gezeigt.vom) >= CODE_HALTBAR;

// ---------- Paket lesen und übernehmen ----------

function alsStand(p) {
  const { v: vom } = p;
  const nimm = vorrat();
  const einkauf = Object.fromEntries(Object.keys({ ...p.z, ...p.a, ...p.h }).map((liste) => {
    const [an, ab] = p.a?.[liste] ?? [];
    const gedeckt = jeEintrag(p.h?.[liste], gedecktLang);
    return [liste, { zukauf: p.z?.[liste] ?? {}, auswahl: { ...alsHaken(an), ...alsHaken(ab, false) }, ...(!leer(gedeckt) && { gedeckt }) }];
  }));
  return {
    portionen: p.p ?? {},
    plan: (p.g ?? []).map(planLang),
    erledigt: jeEintrag(p.e, (teile) => alsHaken(teile)),
    einkauf,
    bereit: jeEintrag(p.b, (haken) => bereitLang(haken, nimm)),
    kochen: jeEintrag(p.k, (s, id) => vorgangLang(s, id, { vom, nimm })),
    timer: (p.t ?? []).map(langNach(TIMER, { vom }))
  };
}

/**
 * Ein Paket lesen, ohne etwas zu ändern. Es ist fremde Eingabe und läuft durch dieselbe Prüfung wie eine Sicherung:
 * { art: 'gut', stand, vom, verloren, frisch, ohne }, { art: 'neuer' } oder { art: 'unlesbar' }. `frisch`: Was inzwischen abgelaufen
 * ist, läutet nach dem Übernehmen. `entpacke` wirft bei Unlesbarem. `ohne`: was der Absender
 * wegen der Länge weglassen musste ('bereit', 'auswahl'). Kann der Browser gar nicht entpacken, ist es 'zuAlt'.
 */
export async function liesPaket(paket, entpacke, jetzt = Date.now()) {
  const unlesbar = { art: 'unlesbar' };
  const [, fassung, gepackt] = /^(\d{1,3})([a-z][\w-]+)$/.exec(paket ?? '') ?? [];
  if (!gepackt || paket.length > LINK_HOECHSTENS) return unlesbar;
  if (Number(fassung) > FASSUNG) return { art: 'neuer' };
  let p;
  try { p = JSON.parse(await entpacke(gepackt)); } catch (fehler) {
    return fehler.name === 'KannNichtEntpacken' ? { art: 'zuAlt' } : unlesbar;
  }
  if (!istObjekt(p) || !Number.isInteger(p.f) || p.f < 1 || !Number.isFinite(p.v)) return unlesbar;
  if (p.f > FORM.format) return { art: 'neuer' };
  let stand;
  try { stand = alsStand(p); } catch { return unlesbar; }
  const geprueft = pruefeStand(stand, p.f, jetzt);
  const ohne = Object.keys(WEGGELASSEN).filter((was) => Array.isArray(p.o) && p.o.includes(WEGGELASSEN[was]));
  return geprueft ? { art: 'gut', ...geprueft, vom: p.v, frisch: jetzt - p.v < FRISCH, ohne } : unlesbar;
}

/**
 * Plan, Erledigtes, Bereitstellen, Kochen und Timer werden ersetzt; Portionen und „selbst machen oder zukaufen" nur bei den
 * Gerichten, die kommen. Wer hier den Plan verlässt, verliert wie sonst auch seine Haken im Einkauf und seine Portionszahl.
 * Alles andere bleibt, auch Sterne und Notizen.
 *
 * Bei Gerichten, die es hier schon gab, bleiben auch die Haken, die das Paket nicht mitbringt: im Einkauf immer (sonst kaufte man
 * doppelt), beim Bereitstellen nur, wenn der Absender sie weglassen musste (`ohne`); sonst ist dort nichts bereitgestellt.
 */
function vereint(neu, ohne) {
  const hier = structuredClone(z);
  const kommt = betroffen(neu);
  const geht = betroffen(hier);
  const uebrig = (feld) => Object.fromEntries(Object.entries(hier[feld]).filter(([rid]) => rid !== '*' && !kommt.has(rid)));
  const eigener = geordneterEinkauf();
  const einkauf = uebrig('einkauf');
  for (const rid of Object.keys(einkauf)) if (geht.has(rid)) einkauf[rid] = { zukauf: einkauf[rid].zukauf, auswahl: {} };
  const hierGeplant = new Set(hier.plan.map((e) => e.rezept));
  const beide = [...kommt].filter((rid) => geht.has(rid));
  const eigene = (feld, namen) => Object.fromEntries(namen.filter((k) => hier[feld][k]).map((k) => [k, hier[feld][k]]));
  const { plan, erledigt, kochen, timer } = neu;
  Object.assign(einkauf, neu.einkauf);
  // Bringt das Paket nichts mit, bleibt, was hier schon da ist; `tauscheAus` passt es an den neuen Plan an.
  const bringtMit = Object.values(neu.einkauf).some((e) => !leer(e.auswahl) || !leer(e.gedeckt));
  if (!bringtMit && eigener[PLAN_LISTE]) einkauf[PLAN_LISTE] = structuredClone(eigener[PLAN_LISTE]);
  return {
    ...hier, plan, erledigt, kochen, timer, einkauf,
    bereit: ohne.includes('bereit') ? eigene('bereit', beide) : neu.bereit,
    portionen: { ...Object.fromEntries(Object.entries(uebrig('portionen')).filter(([rid]) => !hierGeplant.has(rid) && !hier.auslaufend[rid])), ...neu.portionen },
    auslaufend: {},
    laeuten: { endlos: true }, ofen: {} // wie der Ofen dort zuletzt stand, ist nicht bekannt
  };
}

/** Den Plan dieses Geräts durch den gelesenen (`art: 'gut'`) ersetzen; Ergebnis wie `ladeSicherung`. */
export function uebernimm({ stand, frisch, ohne = [] }, jetzt = Date.now()) {
  const neu = vereint(structuredClone(stand), ohne);
  if (!frisch) quittiereAbgelaufene(neu, jetzt);
  return tauscheAus(neu, jetzt);
}
