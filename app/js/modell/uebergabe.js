// Übergabe an ein anderes Gerät: den Stand für einen Link kurz fassen, einen Link prüfen und übernehmen
// (konzept-verbesserung.md 10.1). Verdichten und entpacken übergibt der Aufrufer (dienste/packen.js).
//
// Paket (der Teil hinter „#/uebernahme/"): FASSUNG, dann „p" oder „u" und der gepackte Text. Der Text ist JSON mit kurzen Namen:
//   f Format des Stands   v Zeitpunkt (ms); alle Zeiten im Stand stehen als Abstand dazu
//   p { Rezept: Portionen }           g Plan: [{ r, d, z, t, a, e }]      e { Rezept: [erledigte Teile] }
//   z { Liste: { Teil: zukaufen } }   a { Liste: [[angehakt], [abgehakt]] }   b { Rezept: { Teil: '0-3,5', '': [andere] } }
//   k { Vorgang: Felder nach VORGANG }  t Timer: [{ i, v, e, d, s }]
// Leeres fehlt. Was hier keinen kurzen Namen hat, steht mit „_" davor unter seinem vollen: So geht kein neues Feld verloren.
//
// Nie im Paket: Felder des Stands, die oben nicht stehen (Notizen, Sterne, Kochdaten, letzte Sicherung). Das Übernehmen fasst
// sie nicht an. Auch „Rückgängig" auf der Kochkarte und nur geöffnete Vorgänge bleiben zurück.
import { istAdresse } from '../adressen.js';
import { z, FORM } from './stand.js';
import { gerichtAus } from './vorgang.js';
import { hatBegonnen } from './lebenslauf.js';
import { pruefeStand, quittiereAbgelaufene, tauscheAus } from './sicherung.js';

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
function ausLaeufen(text) {
  return text.split(',').flatMap((lauf) => {
    const [, a, b = a] = /^(\d{1,4})(?:-(\d{1,4}))?$/.exec(lauf);
    return Array.from({ length: b - a + 1 }, (_, i) => Number(a) + i);
  });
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
function schritteLang(text, teile) {
  return text.split(' ').filter(Boolean).flatMap((gruppe) => {
    if (gruppe === 'p') return ['pause'];
    if (gruppe[0] === '=') return [decodeURIComponent(gruppe.slice(1))];
    const [stelle, nummern] = gruppe.split(':');
    if (!teile[stelle]) throw new Error('unbekannter Teil');
    return ausLaeufen(nummern).map((n) => `${teile[stelle]}/${schrittId(n)}`);
  });
}

// ---------- Felder umbenennen ----------

/** Wie ein Feld kurz heißt und sich umrechnet: { name, hin?, her? }; `u` trägt { vom, teile }. */
const gleich = (x) => x;
const zeit = { hin: (x, { vom }) => x - vom, her: (x, { vom }) => x + vom };
const schritte = { hin: (x, { teile }) => schritteKurz(x, teile), her: (x, { teile }) => schritteLang(x, teile) };
const schritt = { hin: (x, { teile }) => schritteKurz([x], teile), her: (x, { teile }) => schritteLang(x, teile)[0] };
const mitSchritt = (feld, zahl) => ({
  hin: (x, u) => [schritt.hin(x[feld], u), x[zahl]],
  her: ([a, b], u) => ohneLeere({ [feld]: schritt.her(a, u), [zahl]: b })
});
const PLAN = { rezept: { name: 'r' }, datum: { name: 'd' }, zeit: { name: 'z' }, tage: { name: 't' }, ab: { name: 'a' }, einkauf: { name: 'e' } };
const TIMER = { id: { name: 'i' }, vorgang: { name: 'v' }, ende: { name: 'e', ...zeit }, dauer: { name: 'd' }, still: { name: 's' } };
const VORGANG = {
  anlass: { name: 'a' }, teile: { name: 't' }, fertig: { name: 'f', ...schritte }, bekannt: { name: 'b', ...schritte },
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
function vorgangLang({ a, t, ...rest }, id, vom) {
  const rid = gerichtAus(id);
  const teile = t.map((x) => (x.includes('/') ? x : `${rid}/${x}`));
  const s = { anlass: a ?? { art: 'gericht', rezept: rid }, teile, ...langNach(VORGANG, { vom, teile })(rest) };
  if (!istAdresse(s.von)) delete s.von; // dorthin führt später ein Knopf
  return s;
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
const bereitLang = ({ '': sonst, ...teile }) => alsHaken([
  ...Object.entries(teile).flatMap(([teil, nummern]) => ausLaeufen(nummern).map((n) => `${teil}:${n}`)), ...(sonst ?? [])
]);

// ---------- Paket schreiben ----------

/** Die Gerichte, um die es in einem Stand geht: im Plan, im Kochen oder mit einem Timer. */
const betroffen = ({ plan, kochen, timer }) => new Set([
  ...plan.map((e) => e.rezept), ...Object.values(kochen).map((s) => s.anlass.rezept), ...timer.map((t) => t.id.split('/')[0])
]);

/** Der Stand als Text, ohne die Teile in `ohne`; ändert nichts. */
export function alsPaketText(ohne = [], vom = Date.now()) {
  const kochen = Object.fromEntries(Object.entries(z.kochen).filter(([id, s]) => !s.nurTimer && hatBegonnen(id)));
  const dabei = betroffen({ ...z, kochen });
  const nur = (feld, ...dazu) => Object.fromEntries(Object.entries(z[feld]).filter(([rid]) => dabei.has(rid) || dazu.includes(rid)));
  const einkauf = nur('einkauf', '*');
  return JSON.stringify({
    f: FORM.format,
    v: vom,
    ...ohneLeere({
      p: nur('portionen'),
      g: z.plan.map((e) => kurzNach(PLAN)({ ...e, tage: leer(e.tage) ? undefined : e.tage })),
      e: jeEintrag(nur('erledigt'), (teile) => angehakt(teile)),
      z: jeEintrag(einkauf, ({ zukauf }) => zukauf),
      a: ohne.includes('auswahl') ? null : jeEintrag(einkauf, ({ auswahl }) => (leer(auswahl) ? null : [angehakt(auswahl), angehakt(auswahl, false)])),
      b: ohne.includes('bereit') ? null : jeEintrag(nur('bereit'), bereitKurz),
      k: jeEintrag(kochen, (s, id) => vorgangKurz(s, id, vom)),
      t: z.timer.map(kurzNach(TIMER, { vom }))
    })
  });
}

/**
 * Die Links zu diesem Stand: { link, code }, je { url, ohne } oder null, wenn auch das Kürzeste zu lang ist. `code` ist für den
 * QR-Code. `ohne` nennt, was fehlt ('bereit', 'auswahl'). `packe`: siehe dienste/packen.js; `alsUrl` macht aus dem Paket die Adresse.
 */
export async function macheLinks({ packe, alsUrl }, vom = Date.now()) {
  const voll = alsPaketText([], vom);
  const gibtEs = (was) => alsPaketText([was], vom) !== voll;
  const alle = await Promise.all(STUFEN.map(async (ohne) => (
    { ohne: ohne.filter(gibtEs), url: alsUrl(`${FASSUNG}${await packe(alsPaketText(ohne, vom))}`) })));
  const bis = (laenge) => alle.find(({ url }) => url.length <= laenge) ?? null;
  return { link: bis(LINK_HOECHSTENS), code: bis(CODE_HOECHSTENS) };
}

// ---------- Paket lesen und übernehmen ----------

function alsStand(p) {
  const { v: vom } = p;
  const einkauf = {};
  for (const liste of Object.keys({ ...p.z, ...p.a })) {
    const [an, ab] = p.a?.[liste] ?? [];
    einkauf[liste] = { zukauf: p.z?.[liste] ?? {}, auswahl: { ...alsHaken(an), ...alsHaken(ab, false) } };
  }
  return {
    portionen: p.p ?? {},
    plan: (p.g ?? []).map((e) => ({ tage: {}, ...langNach(PLAN)(e) })),
    erledigt: jeEintrag(p.e, (teile) => alsHaken(teile)),
    einkauf,
    bereit: jeEintrag(p.b, bereitLang),
    kochen: jeEintrag(p.k, (s, id) => vorgangLang(s, id, vom)),
    timer: (p.t ?? []).map(langNach(TIMER, { vom }))
  };
}

/**
 * Ein Paket lesen, ohne etwas zu ändern. Es ist fremde Eingabe und läuft durch dieselbe Prüfung wie eine Sicherung:
 * { art: 'gut', stand, vom, verloren, frisch }, { art: 'neuer' } oder { art: 'unlesbar' }. `frisch`: Was inzwischen abgelaufen
 * ist, läutet nach dem Übernehmen. `entpacke` wirft bei Unlesbarem. Kann der Browser gar nicht entpacken, ist es 'zuAlt'.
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
  return geprueft ? { art: 'gut', ...geprueft, vom: p.v, frisch: jetzt - p.v < FRISCH } : unlesbar;
}

/**
 * Plan, Erledigtes, Bereitstellen, Kochen und Timer werden ersetzt; Portionen und „selbst machen oder zukaufen" nur bei den
 * Gerichten, die kommen. Wer hier den Plan verlässt, verliert wie sonst auch seine Haken im Einkauf. Alles andere bleibt.
 */
function vereint(neu) {
  const hier = structuredClone(z);
  const kommt = betroffen(neu);
  const geht = betroffen(hier);
  const uebrig = (feld) => Object.fromEntries(Object.entries(hier[feld]).filter(([rid]) => rid !== '*' && !kommt.has(rid)));
  const einkauf = uebrig('einkauf');
  for (const rid of Object.keys(einkauf)) if (geht.has(rid)) einkauf[rid].auswahl = {};
  const { plan, erledigt, bereit, kochen, timer } = neu;
  return {
    ...hier, plan, erledigt, bereit, kochen, timer,
    portionen: { ...uebrig('portionen'), ...neu.portionen },
    einkauf: { ...einkauf, ...neu.einkauf },
    laeuten: { endlos: true }
  };
}

/** Den Plan dieses Geräts durch den gelesenen (`art: 'gut'`) ersetzen; Ergebnis wie `ladeSicherung`. */
export function uebernimm({ stand, frisch }, jetzt = Date.now()) {
  const neu = vereint(structuredClone(stand));
  if (!frisch) quittiereAbgelaufene(neu, jetzt);
  return tauscheAus(neu, jetzt);
}
