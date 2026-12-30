// Zufallslauf über alles, was sich über die Meldung zurücknehmen lässt (`mitRuecknahme`), mit Blättern und weiteren Handlungen dazwischen.
// Meldet „Rückgängig" Erfolg, ist zurück, was die Handlung geändert hat, und alles Spätere steht noch da; sonst hat sich nichts geändert.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import './umgebung.mjs';

const { daten, erledigt, setzePortionen } = await import('../js/modell/rezepte.js');
const { z, istVorgang } = await import('../js/modell/stand.js');
const kochen = await import('../js/modell/kochen.js');
const { vorgang } = await import('../js/modell/vorgang.js');
const plan = await import('../js/modell/plan.js');
const { setzeTermine, zieheTeilAufTag } = await import('../js/modell/verteilen.js');
const { setzeEssen } = await import('../js/modell/hauptwahl.js');
const { wartenderTeil } = await import('../js/modell/lebenslauf.js');
const f = await import('../js/modell/kochfolge.js');
const t = await import('../js/modell/timer.js');
const a = await import('../js/modell/abschluss.js');
const { heute, tagPlus } = await import('../js/helfer.js');

const MIN = 60000;
const ordner = new URL('../../rezepte/', import.meta.url);
const alle = readdirSync(ordner).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(readFileSync(new URL(n, ordner), 'utf8')));
const NUR_SEHEN = ['zurueck', 'ansehen', 'aktuelle'];

function wuerfel(saat) {
  let x = saat;
  return () => { x = (x * 48271) % 2147483647; return x / 2147483647; };
}

/** Der Stand als flache Liste Angabe → Wert, ohne das, was nur die gezeigte Karte sagt, und ohne die Timer der Pause (die stellt die Kochfolge). */
function flach(stand) {
  const aus = new Map();
  for (const [id, s] of Object.entries(stand.kochen)) for (const feld of ['fertig', 'teile']) for (const key of s[feld]) aus.set(`${id} ${feld} ${key}`, true);
  for (const id of Object.keys(stand.kochen)) aus.set(`${id} da`, true);
  for (const x of stand.timer.filter((y) => !t.istPausenTimer(y))) for (const feld of ['vorgang', 'ende', 'still', 'frueh', 'ohne']) aus.set(`timer ${x.id} ${feld}`, x[feld]);
  for (const e of stand.plan) for (const feld of ['datum', 'zeit', 'tage', 'menue', 'haupt']) aus.set(`plan ${e.rezept} ${feld}`, JSON.stringify(e[feld] ?? null));
  for (const [rid, teile] of Object.entries(stand.erledigt)) for (const [bid, x] of Object.entries(teile)) if (x) aus.set(`erledigt ${rid}/${bid}`, x);
  for (const [rid, n] of Object.entries(stand.portionen)) aus.set(`portionen ${rid}`, n);
  return new Map([...aus].filter(([, x]) => x !== undefined));
}

/** Null, wenn es stimmt; sonst die erste Angabe, die nicht passt. */
function pruefe(vor, nach, spaeter, jetzt) {
  const [v, n, h, j] = [vor, nach, spaeter, jetzt].map(flach);
  // Ein nur geöffnetes Kochen weicht dem begonnenen desselben Gerichts.
  const leer = (stand, id) => stand.kochen[id] && !stand.kochen[id].fertig.length && !stand.timer.some((x) => x.vorgang === id);
  const gewichen = [...Object.keys(spaeter.kochen).filter((id) => !nach.kochen[id] && leer(spaeter, id)), ...Object.keys(vor.kochen).filter((id) => !nach.kochen[id] && leer(vor, id))].filter((id) => !jetzt.kochen[id]);
  const beendet = Object.keys(nach.kochen).filter((id) => !spaeter.kochen[id]);
  for (const angabe of new Set([...v.keys(), ...n.keys(), ...h.keys(), ...j.keys()])) {
    // Ist das Kochen selbst inzwischen vorbei, kommen seine nicht begonnenen Teile nur in den Plan zurück.
    if (beendet.some((id) => angabe.startsWith(`${id} teile`))) continue;
    if (gewichen.some((id) => angabe.startsWith(`${id} `))) continue;
    const soll = v.get(angabe) === n.get(angabe) ? h.get(angabe) : v.get(angabe);
    if (j.get(angabe) !== soll) return `${angabe}: ${j.get(angabe)} statt ${soll}`;
  }
  return null;
}

function spiele(saat, zahl) {
  const zufall = wuerfel(saat);
  const waehle = (liste) => liste[Math.floor(zufall() * liste.length)];
  let um = new Date().setHours(9, 0, 0, 0);
  const gerichte = [...new Set([waehle(alle), waehle(alle)])];
  daten.rezepte = gerichte;
  Object.assign(z, { kochen: {}, timer: [], plan: [], erledigt: {}, bereit: {}, ofen: {}, portionen: {}, einkauf: {}, vonMir: {}, auslaufend: {} });
  for (const r of gerichte) if (zufall() < 0.7) plan.setzeTermin([r.id], heute(), '19:00');
  const oeffne = () => { for (const r of gerichte) if (!Object.values(z.kochen).some((s) => s.teile.some((x) => x.startsWith(`${r.id}/`)))) { const id = kochen.oeffneVorgang(r, r.bausteine, um); const w = id && vorgang(id); if (w) f.beginneFolge(w.r, w.bausteine, um); } };
  oeffne();
  const einer = () => { const ids = Object.keys(z.kochen).filter((id) => vorgang(id)?.bausteine.length); return ids.length ? vorgang(waehle(ids)) : null; };
  const weiter = () => {
    const w = einer();
    if (!w) return false;
    const b = f.kochBild(w.r, w.bausteine, um);
    if (!b) return false;
    if (b.haupt.art === 'starten' && zufall() < 0.3) return f.ohneTimer(w.r, w.bausteine, um);
    if (b.karte && b.neben.some((x) => x.art === 'timerStarten') && zufall() < 0.6) return f.starteSchrittTimer(w.r, w.bausteine, b.karte.key, um);
    if (b.pause && !b.pause.bereit) return f.schonWeiter(w.r, w.bausteine, um);
    return f.weiter(w.r, w.bausteine, um);
  };
  const irgendwas = {
    weiter,
    zurueck: () => { const w = einer(); return w && f.zurueckBlaettern(w.r, w.bausteine, um); },
    ansehen: () => { const w = einer(); const b = w && f.kochBild(w.r, w.bausteine, um); return b && f.ansehen(w.r, w.bausteine, waehle(b.folge).key, um); },
    aktuelle: () => { const w = einer(); return w && f.zurAktuellen(w.r, w.bausteine, um); },
    tonAus: () => t.stelleAlleStill(um),
    ruecknahme: () => { const w = einer(); return w && f.zuruecknehmen(w.r, w.bausteine, um); },
    oeffnen: oeffne
  };
  const timer = () => waehle(z.timer)?.id;
  const zurueckzunehmen = {
    timerWeg: () => z.timer.length && a.nimmTimerWeg(timer(), um),
    timerBeenden: () => z.timer.length && a.beendeEinzeln(timer(), um),
    schonFertig: () => z.timer.length && a.fertigEinzeln(timer(), um),
    haken: () => { const r = waehle(gerichte); const b = waehle(r.bausteine); return a.setzeHaken(r, b.id, !erledigt(r, b), um); },
    erledigt: () => { for (const r of gerichte) for (const b of r.bausteine) if (wartenderTeil(r, b)) return a.erledigeWartenden(r, b, um); return null; },
    fertig: () => { const w = einer(); return w && zufall() < 0.3 && a.fertigGekocht(w.r, w.bausteine, um); },
    verwerfen: () => { const w = einer(); return w && zufall() < 0.3 && a.verwirf(w.id, um); },
    alles: () => zufall() < 0.2 && a.beendeAlles(),
    ausDemPlan: () => plan.ausDemPlan(waehle(gerichte).id),
    termin: () => plan.setzeTermin([waehle(gerichte).id], tagPlus(heute(), Math.floor(zufall() * 3)), waehle(['18:00', '19:00']), waehle([null, 2, 4])),
    essen: () => setzeEssen([waehle(gerichte).id], tagPlus(heute(), Math.floor(zufall() * 3)), '19:00', waehle([null, 3]), {}, um),
    verteilen: () => setzeTermine(gerichte.map((r) => ({ rezept: r.id, datum: tagPlus(heute(), Math.floor(zufall() * 3)) })), '19:00'),
    teilTag: () => { const r = waehle(gerichte); return zieheTeilAufTag(r.id, waehle(r.bausteine).id, tagPlus(heute(), Math.floor(zufall() * 3)), um); }
  };
  for (let i = 0; i < 45; i += 1) {
    um += zufall() * 5 * MIN;
    if (zufall() < 0.6) { weiter(); f.ordnePausen(um); continue; }
    const name = waehle(Object.keys(zurueckzunehmen));
    const vor = structuredClone(z);
    const getan = zurueckzunehmen[name]();
    if (!getan) continue;
    const nach = structuredClone(z);
    const wege = [];
    for (let n = Math.floor(zufall() * 5); n > 0; n -= 1) {
      um += zufall() * MIN;
      const nur = zufall() < 0.4 ? waehle(NUR_SEHEN) : waehle([...Object.keys(irgendwas), 'weiter', 'weiter', ...Object.keys(zurueckzunehmen)]);
      (irgendwas[nur] ?? zurueckzunehmen[nur])();
      f.ordnePausen(um);
      wege.push(nur);
    }
    const spaeter = structuredClone(z);
    const wo = `Saat ${saat}, ${i}: ${name}, dann ${wege.join(', ') || 'nichts'} (${gerichte.map((r) => r.id).join(' + ')})`;
    const ging = getan.rueckgaengig();
    zahl[ging] = (zahl[ging] ?? 0) + 1;
    if (!ging) {
      assert.deepEqual(structuredClone(z), spaeter, `${wo}: nicht gegangen, aber etwas ist geändert`);
      assert.ok(!wege.every((x) => NUR_SEHEN.includes(x)), `${wo}: Blättern hindert nie`);
    } else assert.equal(pruefe(vor, nach, spaeter, z), null, wo);
    f.ordnePausen(um);
    for (const [id, s] of Object.entries(z.kochen)) {
      assert.ok(istVorgang(s), wo);
      const w = vorgang(id);
      if (w?.bausteine.length) f.kochBild(w.r, w.bausteine, um);
    }
  }
}

test('Rückgabewert und Wirkung von „Rückgängig" stimmen immer überein', () => {
  const zahl = {};
  const saat = Number(process.env.SAAT) || 1;
  for (let i = 0; i < (Number(process.env.LAEUFE) || 150); i += 1) spiele(saat * 1000 + i * 37 + 1, zahl);
  assert.ok(zahl.true > 200 && zahl.false > 20, JSON.stringify(zahl));
});
