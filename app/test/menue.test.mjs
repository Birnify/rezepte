// Das Menü eines Termins (konzept-verbesserung.md 6.1): Gänge, Servierzeiten, gemeinsamer Kochvorgang, Rückwärtsplanung, „Anfangen um".
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { mitIds } from './umgebung.mjs';

const { daten, hakeAb, portionen, setzePortionen, erledigt } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const { heute, tagPlus } = await import('../js/helfer.js');
const m = await import('../js/modell/menue.js');
const plan = await import('../js/modell/plan.js');
const k = await import('../js/modell/kochen.js');
const v = await import('../js/modell/vorgang.js');
const leben = await import('../js/modell/lebenslauf.js');
const f = await import('../js/modell/kochfolge.js');
const { vertraegt } = await import('../js/modell/ofen.js');
const { posten } = await import('../js/modell/tagesplan.js');
const { anfangenUm, tagesRechnung, terminProbe } = await import('../js/modell/tagesrechnung.js');
const { timerBis } = await import('../js/modell/schrittangaben.js');
const { fertigGekocht } = await import('../js/modell/abschluss.js');
const { laeuftGerade } = await import('../js/modell/laeuftgerade.js');
const { laufAngabe } = await import('../js/modell/laufend.js');
const { menuePortionen } = await import('../js/modell/portionen.js');
const { bereinigt } = await import('../js/modell/pruefung.js');

const MIN = 60000;
const uhr = (h, min = 0) => { const d = new Date(); d.setHours(h, min, 0, 0); return d.getTime(); };
const zeit = (um) => new Date(um).toLocaleTimeString('de-DE', { hour: 'numeric', minute: '2-digit' });
const ORDNER = new URL('../../rezepte/', import.meta.url);
const alle = readdirSync(ORDNER).filter((x) => x.endsWith('.json')).map((x) => JSON.parse(readFileSync(new URL(x, ORDNER), 'utf8')));
for (const r of alle) for (const b of r.bausteine) for (const s of b.schritte) { const bis = timerBis(s); if (bis) s.timerBis = bis; }
const BETE = 'rote-bete-salzkruste';
const GANS = 'gans-mit-rosa-brust-confierten';
const RAVIOLO = 'eigelb-raviolo';
const FONDANT = 'schokoladenfondant-mit-fluessigem-kern-sterne';
const mit = (id) => { const r = alle.find((x) => x.id === id); assert.ok(r, id); return r; };

const kunst = (id, kategorie, teile = { a: [{}] }, braucht = {}) => ({ id, kategorie, titel: id.toUpperCase(), portionen: 2, bausteine: Object.entries(teile).map(([bid, schritte]) => ({
  id: bid, name: `${id} ${bid}`, arbeit: schritte.length, zutaten: [], braucht: braucht[bid], vorab: { tage: 0, lagerung: null, hinweis: null },
  schritte: mitIds(schritte).map((s) => ({ text: `${bid} ${s.id}`, waehrend: null, ...s }))
})) });
function neu(...rezepte) {
  daten.rezepte = rezepte;
  Object.assign(z, { plan: [], erledigt: {}, kochen: {}, timer: [], ofen: {}, portionen: {}, auslaufend: {}, bereit: {} });
  return rezepte;
}
/** Alle an den Tisch, heute um 19:00; Teile für frühere Tage sind erledigt. */
function menueHeute(...rezepte) {
  neu(...rezepte);
  plan.setzeTermin(rezepte.map((r) => r.id), heute(), '19:00');
  for (const r of rezepte) for (const b of r.bausteine) if (b.vorab?.tage && b !== m.anrichtenVon(r)) hakeAb(r, b.id, true);
  return plan.menueVon(rezepte[0]);
}
/** Den Vorgang ab `um` kochen, wie es die App tut: [{ um, art, key, teil }]. Jeder Schritt braucht seine geschätzte Zeit. */
function kocheDurch(id, um, { bis = () => false } = {}) {
  const liste = [];
  let jetzt = um;
  f.beginneFolge(v.vorgang(id).r, v.vorgang(id).bausteine, um); // wie der Kochmodus beim Betreten
  for (let n = 0; n < 900; n++) {
    const { r, bausteine } = v.vorgang(id);
    const bild = f.kochBild(r, bausteine, jetzt);
    const karte = bild.karte ?? bild.pause;
    liste.push({ um: jetzt, art: bild.art, key: bild.karte?.key ?? null, nachsehen: !!bild.karte?.nachsehen, bild, schritt: bild.karte?.schritt });
    if (bild.haupt.art === 'fertig' || bis(bild)) return { liste, ende: jetzt, r, bausteine };
    assert.ok(karte, 'Karte oder Pause');
    if (bild.art === 'pause') {
      assert.ok(bild.pause.bereit || bild.pause.weiterUm > jetzt, `Pause ohne Ende: ${r.id}`);
      if (!bild.pause.bereit) jetzt = bild.pause.weiterUm;
      f.weiter(r, bausteine, jetzt);
      continue;
    }
    if (!bild.karte.nachsehen && !(bild.karte.schritt.timer && bild.karte.schritt.frei)) jetzt += f.schrittMinuten(bild.karte.schritt) * MIN;
    assert.ok(f.weiter(r, bausteine, jetzt), `${r.id}: ${bild.karte.key}`);
  }
  throw new Error('kommt nicht ans Ende');
}

test('Gänge: Kategorie sagt den Gang, Beilagen und Soßen gehen zur Hauptspeise davor, Backen und Fonds haben keinen', () => {
  const r = (id, kategorie) => kunst(id, kategorie);
  const gaenge = (...liste) => m.gaengeVon(liste).map((g) => [g.name, ...g.gerichte.map((x) => x.id)]);
  assert.deepEqual(gaenge(r('d', 'Dessert'), r('h', 'Hauptspeise'), r('b', 'Beilage'), r('s', 'Soßen'), r('v', 'Vorspeise'), r('brot', 'Backen')),
    [['Vorspeise', 'v'], ['Hauptgang', 'h', 'b', 's'], ['Dessert', 'd']]);
  assert.deepEqual(gaenge(r('x', 'Beilage'), r('h1', 'Hauptspeise'), r('b1', 'Beilage'), r('h2', 'Hauptspeise'), r('b2', 'Soßen')),
    [['1. Hauptgang', 'h1', 'x', 'b1'], ['2. Hauptgang', 'h2', 'b2']]);
  assert.deepEqual(gaenge(r('v', 'Vorspeise'), r('b', 'Beilage'), r('s', 'Soßen')), [['Vorspeise', 'v'], ['Hauptgang', 'b', 's']]);
  assert.deepEqual(gaenge(r('v', 'Vorspeise'), r('d', 'Dessert')), [['Vorspeise', 'v'], ['Dessert', 'd']]);
  assert.deepEqual(gaenge(r('f', 'Fonds'), r('b', 'Backen')), []);
});

test('Servierzeiten: 19:00, ein Gang 30 Minuten danach, das Dessert 45', () => {
  const zeiten = (...arten) => m.servierzeiten({ datum: heute(), zeit: '19:00', gerichte: arten.map((a, i) => kunst(`r${i}`, a)) }).map((g) => zeit(g.um));
  assert.deepEqual(zeiten('Vorspeise', 'Hauptspeise', 'Dessert'), ['19:00', '19:30', '20:15']);
  assert.deepEqual(zeiten('Hauptspeise', 'Hauptspeise'), ['19:00', '19:30']);
  assert.deepEqual(zeiten('Vorspeise', 'Dessert'), ['19:00', '19:45']);
  assert.deepEqual(zeiten('Dessert'), ['19:00']);
});

test('Ein Menü sind nur Gerichte mit demselben Tag und derselben Uhrzeit', () => {
  const [a, b, c] = neu(kunst('a', 'Vorspeise'), kunst('b', 'Hauptspeise'), kunst('c', 'Dessert'));
  plan.setzeTermin(['a', 'b'], heute(), '19:00');
  plan.setzeTermin(['c'], heute(), '20:00');
  assert.deepEqual(plan.menueVon(a).gerichte, [a, b]);
  assert.equal(plan.menueVon(c), null);
  assert.equal(plan.menues().length, 1);
});

test('Anrichten: der Teil des Esstags, der andere braucht, sonst der letzte', () => {
  assert.equal(m.anrichtenVon(mit(BETE)).id, 'anrichten');
  assert.equal(m.anrichtenVon(mit(GANS)).id, 'anrichten');
  const r = kunst('x', 'Hauptspeise', { a: [{}], b: [{}], c: [{}] }, { b: ['a'] });
  assert.equal(m.anrichtenVon(r).id, 'b');
  assert.equal(m.anrichtenVon(kunst('y', 'Hauptspeise', { a: [{}], b: [{}] })).id, 'b');
});

// ---------- Die Folge ----------

const drei = () => menueHeute(mit(BETE), mit(GANS), mit(FONDANT));
/** Das Menü so vorausberechnet, wie es ab `um` gekocht würde, mit oberen Werten. */
function voraus(menue, um) {
  const teile = f.mitMenue(menue, menue.gerichte.flatMap((r) => f.neueTeile(r, k.faelligHeute(r))), um);
  return { teile, eintraege: f.vorausberechnung(teile, null, {}, um, true).eintraege };
}
const starte = (menue, um) => k.kocheTeile(menue, k.menueFaellig(menue), um);

test('Rote Bete, Gans, Dessert: ein Vorgang; die Bete wird angerichtet, während die Gans gart und ruht, die Gans beginnt lange vor der Vorspeise', () => {
  const menue = drei();
  const an = anfangenUm(mit(BETE));
  assert.deepEqual(an.gaenge.map((g) => `${g.name} ${zeit(g.um)}`), ['Vorspeise 19:00', 'Hauptgang 19:30', 'Dessert 20:15']);
  const id = starte(menue, an.um);
  assert.equal(Object.keys(z.kochen).length, 1);
  assert.match(id, new RegExp(`^menue-${heute()}-1900~`));
  assert.equal(v.vorgang(id).r.kurztitel ?? v.vorgang(id).r.titel, `Menü ${new Date().toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')} 19:00`);
  const { liste, r, bausteine, ende } = kocheDurch(id, an.um);
  const um = (key) => liste.find((e) => e.key === key && !e.nachsehen).um;
  const bete = um(`${BETE}/anrichten/s02`);
  assert.ok(um(`${GANS}/anrichten/s04`) < bete, 'die Gans ist schon im Ofen gewesen');
  const [vorspeise, haupt] = liste.filter((e) => e.art === 'gang');
  assert.ok(um(`${GANS}/anrichten/s07`) >= vorspeise.um, 'gegrillt wird erst nach der Vorspeise');
  assert.ok(Math.abs(vorspeise.um - uhr(19)) <= 10 * MIN, zeit(vorspeise.um));
  assert.ok(um(`${FONDANT}/backen/s04`) > haupt.um);
  assert.ok(Math.abs(ende - uhr(20, 15)) <= 10 * MIN, zeit(ende));
  // Gang-Karte
  assert.equal(vorspeise.bild.karte.satz, 'Vorspeise servieren.');
  assert.equal(vorspeise.bild.haupt.text, 'Weiter');
  assert.equal(vorspeise.bild.karte.timer, null);
  assert.equal(vorspeise.bild.karte.wechsel.titel, 'Danach Gans mit Jus');
  assert.match(vorspeise.bild.karte.wechsel.grund, /^fertig gegen 19:\d\d$/);
  assert.match(vorspeise.bild.zaehler, /^\d+ von \d+ erledigt$/);
  assert.equal(vorspeise.bild.gesamt, r.bausteine.filter((b) => bausteine.includes(b)).flatMap((b) => b.schritte).length, 'Gang-Karten zählen nicht mit');
  // Pause
  const pause = liste.find((e) => e.bild.pause?.anrichten?.gang === 'Vorspeise').bild.pause;
  assert.match(pause.satz, /^Alles vorbereitet\. Anrichten ab \*\*18:\d\d\*\*\.$/);
  // Fertig: alles abgehakt, alle Gerichte aus dem Plan, „Rückgängig" holt es zurück
  const { ausDemPlan, rueckgaengig } = fertigGekocht(r, bausteine, ende);
  assert.ok(ausDemPlan);
  assert.deepEqual([z.plan.length, Object.keys(z.kochen).length], [0, 0]);
  rueckgaengig();
  assert.deepEqual([z.plan.length, Object.keys(z.kochen).length], [3, 1]);
});

test('Gans und Fondant: Der Ofen heizt für das Dessert erst, wenn die Gans heraus ist', () => {
  const menue = menueHeute(mit(GANS), mit(FONDANT));
  const { liste } = kocheDurch(starte(menue, uhr(16)), uhr(16));
  const stelle = (key) => liste.findIndex((e) => e.key === key);
  assert.ok(stelle(`${FONDANT}/backen/s01`) > stelle(`${GANS}/anrichten/s08`));
});

test('Die Pause vor dem Anrichten: „Jetzt schon weiter" beginnt es, ein einzelnes Gericht hat sie nicht', () => {
  const menue = menueHeute(mit(BETE), mit(GANS));
  const id = starte(menue, uhr(14));
  const { r, bausteine } = v.vorgang(id);
  f.beginneFolge(r, bausteine, uhr(14));
  assert.match(f.kochBild(r, bausteine, uhr(14)).pause.satz, /^Alles vorbereitet\. Anrichten ab \*\*16:\d\d\*\*\.$/);
  assert.ok(f.schonWeiter(r, bausteine, uhr(14)));
  assert.equal(f.kochBild(r, bausteine, uhr(14)).karte.key.split('/')[0], GANS);
  menueHeute(mit(GANS));
  const allein = v.vorgang(k.oeffneVorgang(mit(GANS), k.faelligHeute(mit(GANS)), uhr(10)));
  assert.equal(allein.s?.anlass?.art ?? z.kochen[allein.id].anlass.art, 'gericht');
  assert.equal(f.kochBild(allein.r, allein.bausteine, uhr(10)).art, 'schritt');
});

test('Hauptspeise mit Beilage und Soße: ein Gang, keine Gang-Karte, alle sind zur selben Zeit fertig', () => {
  const w = (timer) => ({ timer, frei: true });
  const menue = menueHeute(kunst('fisch', 'Hauptspeise', { a: [{}, w(20), {}] }), kunst('reis', 'Beilage', { a: [{}, w(30), {}] }), kunst('jus', 'Soßen', { a: [{}, w(60), {}] }));
  assert.equal(menue.gaenge.length, 1);
  const { liste, ende } = kocheDurch(starte(menue, uhr(17)), uhr(17));
  assert.equal(liste.filter((e) => e.art === 'gang').length, 0);
  assert.ok(Math.abs(ende - uhr(19)) <= 10 * MIN, zeit(ende));
});

test('Raviolo und Gans: zwei Gänge; Vorspeise und Dessert ohne Hauptspeise: auch', () => {
  for (const [a, b, namen] of [[RAVIOLO, GANS, ['1. Hauptgang']], [BETE, FONDANT, ['Vorspeise']]]) {
    const menue = menueHeute(mit(a), mit(b));
    const an = anfangenUm(mit(a));
    const { liste } = kocheDurch(starte(menue, an.um), an.um);
    assert.deepEqual(liste.filter((e) => e.art === 'gang').map((e) => e.bild.karte.b.name), namen);
  }
});

const ARTEN = ['Vorspeise', 'Hauptspeise', 'Dessert', 'Beilage', 'Soßen', 'Backen', 'Fonds'];
/** 30 Rezepte aus allen Kategorien, dazu die großen. */
const stichprobe = (() => {
  const je = ARTEN.map((a) => alle.filter((r) => r.kategorie === a));
  const reihum = Array.from({ length: 30 }, (_, i) => je.map((l) => l[i])).flat().filter(Boolean);
  return [...new Set([mit(BETE), mit(GANS), mit(FONDANT), mit(RAVIOLO), ...reihum])].slice(0, 30);
})();

test('Alle Paare aus 30 Rezepten: Jedes Menü kommt ans Ende, kein Schlussstück vor dem Gang davor, kein Ofen-Konflikt, der erste Gang pünktlich', () => {
  assert.equal(stichprobe.length, 30);
  const paare = stichprobe.flatMap((a, i) => stichprobe.slice(i + 1).map((b) => [a, b]));
  assert.equal(paare.length, 435);
  for (const [a, b] of paare) {
    const wer = `${a.id} + ${b.id}`;
    const menue = menueHeute(a, b);
    const an = anfangenUm(a);
    assert.equal(anfangenUm(b).um, an.um, wer);
    const { teile, eintraege } = voraus(menue, an.um);
    const getan = eintraege.filter((e) => !e.nachsehen);
    assert.ok(teile.flatMap((t) => t.schritte).every((s) => getan.some((e) => e.schritt.key === s.key)), `${wer}: ans Ende`);
    for (const t of teile.filter((x) => x.nach)) {
      const serviert = getan.find((e) => e.schritt.teil === t.nach).um;
      const zuFrueh = getan.filter((e) => e.schritt.teil === t.id && e.um < serviert && !e.uebersprungen && m.imSchlussstueck(t, e.schritt, teile));
      // Was aus dem Ofen muss, wartet nie.
      assert.deepEqual(zuFrueh.filter((e) => !t.schritte.some((s) => s.geraet && s.nr < e.schritt.nr)).map((e) => e.schritt.key), [], wer);
    }
    const imOfen = getan.filter((e) => e.schritt.geraet?.grad && e.wartetBis).map((e) => ({ ...e.schritt.geraet, teil: e.schritt.teil, von: e.um, bis: e.wartetBis, key: e.schritt.key }));
    for (const x of imOfen) for (const y of imOfen) assert.ok(x.teil === y.teil || x.bis <= y.von || y.bis <= x.von || vertraegt(x, y), `${wer}: ${x.key} und ${y.key}`);
    const [gang] = menue.gaenge;
    if (!gang) continue;
    const enden = getan.filter((e) => gang.gerichte.some((r) => e.schritt.teil === `${r.id}/${m.anrichtenVon(r).id}`)).flatMap((e) => [e.bis ?? 0, e.wartetBis ?? 0]);
    assert.ok(Math.max(...enden) - gang.um <= 10 * MIN, `${wer}: erster Gang ${zeit(Math.max(...enden))}`);
  }
});

test('Einige Paare Karte für Karte bis „Fertig"', () => {
  for (let i = 0; i < stichprobe.length; i += 2) {
    const menue = menueHeute(stichprobe[i], stichprobe[i + 1]);
    const an = anfangenUm(stichprobe[i]);
    const { r, bausteine, ende } = kocheDurch(starte(menue, an.um), an.um);
    fertigGekocht(r, bausteine, ende);
    assert.deepEqual(z.kochen, {}); // was am Ende noch kühlt, wartet ohne Vorgang weiter
    assert.ok(z.plan.every((e) => z.timer.some((t) => t.id.startsWith(`${e.rezept}/`))), r.id);
  }
});

// ---------- „Anfangen um" und Warnung ----------

test('„Anfangen um": auch für ein einzelnes Gericht; nicht, wenn schon gekocht wird, nichts offen ist oder kein Termin steht', () => {
  const [r] = neu(kunst('solo', 'Hauptspeise', { vor: Array(30).fill({}), a: [{}, { timer: 60, frei: true }, {}] }, { a: ['vor'] }));
  assert.equal(anfangenUm(r), null);
  plan.setzeTermin(['solo'], heute(), '19:00');
  const an = anfangenUm(r);
  assert.equal(an.puffer, 10);
  assert.ok(Math.abs(an.um - uhr(17, 15)) <= 5 * MIN, zeit(an.um)); // 19:00 − 62 (Anrichten) − 30 (Vorbereitung) − 10
  plan.setzeTermin(['solo'], tagPlus(heute(), 3), '19:00');
  assert.equal(anfangenUm(r).um - an.um, new Date(`${tagPlus(heute(), 3)}T12:00`) - new Date(`${heute()}T12:00`));
  plan.setzeTermin(['solo'], heute(), '19:00');
  const id = k.oeffneVorgang(r, r.bausteine);
  f.weiter(r, r.bausteine);
  assert.equal(v.vorgang(id).id, id);
  assert.equal(anfangenUm(r), null, 'es wird schon gekocht');
  z.kochen = {};
  r.bausteine.forEach((b) => hakeAb(r, b.id, true));
  assert.equal(anfangenUm(r), null, 'nichts mehr offen');
});

test('Wer zur vorgeschlagenen Zeit anfängt, bekommt keine Warnung; wer viel zu spät dran ist, eine für das Menü mit derselben Uhrzeit', () => {
  drei();
  const an = anfangenUm(mit(BETE));
  assert.deepEqual(tagesRechnung(posten(), heute(), an.um).warnungen, []);
  const { warnungen } = tagesRechnung(posten(), heute(), uhr(18, 30));
  const w = warnungen.find((x) => x.text.startsWith('Gans mit Jus'));
  assert.match(w.text, /^Gans mit Jus: so wird es ca\. 2\d:\d\d statt 19:30\.$/);
  assert.equal(w.beginn, an.um);
  const probe = terminProbe([BETE, GANS, FONDANT], heute(), '19:00', uhr(18, 30));
  assert.ok(probe.warnungen.some((x) => x.grund.startsWith(`Du müsstest um ${zeit(an.um)} anfangen`)));
});

test('Während das Menü kocht, nennt der Plan dasselbe Ende wie die Kochkarte', () => {
  const menue = drei();
  const id = starte(menue, uhr(16, 30));
  const { r, bausteine } = v.vorgang(id);
  f.beginneFolge(r, bausteine, uhr(16, 30));
  f.schonWeiter(r, bausteine, uhr(16, 30));
  f.weiter(r, bausteine, uhr(16, 31));
  assert.equal(tagesRechnung(posten(), heute(), uhr(16, 40)).fertig.gegen, f.kochBild(r, bausteine, uhr(16, 40)).rest.gegen);
});

// ---------- Übernahme ----------

/** Die Gans wird für sich gekocht, im Ofen läuft ein Timer; Liefert Kennung und Karte. */
function gansAllein() {
  const g = mit(GANS);
  neu(mit(BETE), g);
  plan.setzeTermin([GANS], heute(), '19:00');
  for (const r of daten.rezepte) for (const b of r.bausteine) if (b.vorab?.tage) hakeAb(r, b.id, true);
  const id = k.oeffneVorgang(g, k.faelligHeute(g), uhr(17));
  const { r, bausteine } = v.vorgang(id);
  f.beginneFolge(r, bausteine, uhr(17));
  while (!z.timer.length) f.weiter(r, bausteine, uhr(17));
  f.weiter(r, bausteine, uhr(17, 1));
  return { id, r, bausteine, karte: f.kochBild(r, bausteine, uhr(17, 2)).karte.key };
}

test('Kommt ein Gericht zum Termin dazu, geht das laufende Kochen in das Menü über: gleiche Kennung, Karte, Timer, nichts doppelt', () => {
  const { id, karte } = gansAllein();
  const [fertig, timer] = [[...z.kochen[id].fertig], structuredClone(z.timer)];
  const { rueckgaengig } = plan.setzeTermin([BETE], heute(), '19:00');
  assert.deepEqual(z.kochen[id].anlass, { art: 'menue', datum: heute(), zeit: '19:00' });
  assert.deepEqual([Object.keys(z.kochen), z.timer, z.kochen[id].fertig], [[id], timer, fertig]);
  assert.equal(v.vorgang(id).r, mit(GANS), 'noch wird nur sie gekocht');
  assert.equal(f.kochBild(v.vorgang(id).r, v.vorgang(id).bausteine, uhr(17, 2)).karte.key, karte);
  assert.equal(k.kocheTeile(mit(BETE), k.faelligHeute(mit(BETE)), uhr(17, 3)), id, 'die Rote Bete kommt in denselben Vorgang');
  const { r, bausteine } = v.vorgang(id);
  assert.deepEqual(v.gerichteIn(z.kochen[id]).sort(), [BETE, GANS].sort());
  assert.equal(f.kochBild(r, bausteine, uhr(17, 4)).karte.key, karte, 'die Karte bleibt');
  assert.deepEqual(z.timer, timer);
  assert.ok(kocheDurch(id, uhr(17, 4)).ende);
  assert.ok(rueckgaengig());
  assert.deepEqual([z.plan.length, z.kochen[id].teile.length], [1, bausteine.length], 'weitergekocht: Der Vorgang bleibt ganz');
});

test('Ein Stand von früher mit gemeinsamem Termin und Einzelvorgang kocht weiter, bis das zweite Gericht dazukommt', () => {
  const { id, r, bausteine, karte } = gansAllein();
  z.plan.push({ ...z.plan[0], rezept: BETE }); // so lag es im Speicher: niemand hat den Vorgang umgestellt
  leben.ordneKochstand();
  assert.equal(z.kochen[id].anlass.art, 'gericht');
  assert.equal(f.kochBild(r, bausteine, uhr(17, 2)).karte.key, karte);
  assert.equal(k.kocheTeile(mit(BETE), k.faelligHeute(mit(BETE)), uhr(17, 3)), id);
  assert.deepEqual([Object.keys(z.kochen).length, z.timer.length], [1, 1]);
});

test('Nacheinander bereitgestellt, ohne schon zu kochen: Jedes „Los geht\'s" legt sein Gericht dazu', () => {
  const menue = drei();
  const ids = menue.gerichte.map((r) => k.kocheTeile(r, k.faelligHeute(r), uhr(16)));
  assert.equal(new Set(ids).size, 1);
  assert.deepEqual(v.gerichteIn(z.kochen[ids[0]]), [BETE, GANS, FONDANT]);
  const [r] = menue.gerichte;
  k.kocheTeile(r, k.faelligHeute(r).slice(0, 1), uhr(16));
  assert.equal(z.kochen[ids[0]].teile.filter((t) => t.startsWith(BETE)).length, 1, 'noch einmal gewählt: gilt neu');
  assert.equal(v.gerichteIn(z.kochen[ids[0]]).length, 3);
});

test('Zwei laufende Vorgänge gehen ineinander auf: Getanes und Timer von beiden, die Karte des zuletzt benutzten', () => {
  const w = { timer: 60, frei: true };
  const [a, b] = neu(kunst('a', 'Vorspeise', { x: [{}, w, {}] }), kunst('b', 'Hauptspeise', { y: [{}, w, {}, {}] }));
  const ids = [a, b].map((r, i) => {
    const id = k.oeffneVorgang(r, r.bausteine, uhr(17));
    f.weiter(r, r.bausteine, uhr(17, i)); f.weiter(r, r.bausteine, uhr(17, i + 1));
    return id;
  });
  plan.setzeTermin(['a', 'b'], heute(), '19:00');
  assert.deepEqual(Object.keys(z.kochen), [ids[1]]);
  assert.deepEqual(z.timer.map((t) => t.vorgang), [ids[1], ids[1]]);
  assert.deepEqual([...z.kochen[ids[1]].fertig].sort(), ['a/x/s01', 'a/x/s02', 'b/y/s01', 'b/y/s02']);
  assert.ok(kocheDurch(ids[1], uhr(17, 5)).ende);
});

test('Termine ändern: Das ganze Menü wandert mit; geht ein Gericht heraus, bleibt Begonnenes, und aus dem Rest wird wieder ein einzelnes Kochen', () => {
  const { id } = gansAllein();
  plan.setzeTermin([BETE], heute(), '19:00');
  k.kocheTeile(mit(BETE), k.faelligHeute(mit(BETE)), uhr(17, 3));
  plan.setzeTermin([BETE, GANS], heute(), '20:00');
  assert.equal(z.kochen[id].anlass.zeit, '20:00');
  assert.equal(v.gerichteIn(z.kochen[id]).length, 2, 'nichts verlässt den Vorgang');
  plan.setzeTermin([BETE], tagPlus(heute(), 2), '20:00');
  assert.deepEqual(z.kochen[id].anlass, { art: 'gericht', rezept: GANS });
  assert.equal(z.kochen[id].gerichte, undefined);
  assert.equal(z.timer.length, 1);
});

test('Aus dem Plan genommen: Nur die Teile dieses Gerichts verlassen das gemeinsame Kochen', () => {
  const { id } = gansAllein();
  plan.setzeTermin([BETE], heute(), '19:00');
  k.kocheTeile(mit(BETE), k.faelligHeute(mit(BETE)), uhr(17, 3));
  plan.ausDemPlan(BETE);
  assert.deepEqual(v.gerichteIn(z.kochen[id]), [GANS]);
  assert.equal(z.timer.length, 1);
});

test('Fertig mit offenem Rest: Nur das ganz gekochte Gericht verlässt den Plan, die Meldung nennt es', () => {
  const menue = menueHeute(kunst('a', 'Vorspeise'), kunst('b', 'Hauptspeise', { x: [{}], y: [{}] }, { y: ['x'] }));
  const [a, b] = menue.gerichte;
  const id = k.kocheTeile(menue, [a.bausteine[0], b.bausteine[0]], uhr(18));
  const { r, bausteine, ende } = kocheDurch(id, uhr(18));
  const { text, ausDemPlan } = fertigGekocht(r, bausteine, ende);
  assert.equal(ausDemPlan, false);
  assert.match(text, /^A gekocht/);
  assert.deepEqual(z.plan.map((e) => e.rezept), ['b']);
  assert.ok(erledigt(b, b.bausteine[0]) && !erledigt(b, b.bausteine[1]));
});

// ---------- Portionen ----------

test('Portionen am Termin: gedreht gilt für alle, sonst bleibt jede Zahl; wer dazukommt, übernimmt die des Termins', () => {
  const [a, b, c, brot] = neu(kunst('a', 'Vorspeise'), kunst('b', 'Hauptspeise'), kunst('c', 'Dessert'), kunst('brot', 'Backen'));
  setzePortionen(a, 6);
  setzePortionen(b, 4);
  assert.equal(plan.setzeTermin(['a', 'b'], heute(), '19:00').zahl, null);
  assert.deepEqual([a, b].map((r) => portionen(r)), [6, 4], 'nichts ändert sich still');
  assert.equal(plan.setzeTermin(['c'], heute(), '19:00').zahl, null, 'uneinig: keine Zahl zu übernehmen');
  const uneinig = menuePortionen(plan.menueVon(a));
  assert.deepEqual([uneinig.zahl, uneinig.zahlen, uneinig.weniger, uneinig.mehr], [null, [6, 4, 2], 6, 6], 'der erste Tipp gleicht an die größte an');
  assert.equal(plan.setzeTermin(['a'], heute(), '19:00', 6).zahl, 6);
  assert.equal(menuePortionen(plan.menueVon(a)).zahl, 6);
  assert.deepEqual([a, b, c].map((r) => portionen(r)), [6, 6, 6]);
  plan.setzeTermin(['brot'], heute(), '19:00');
  assert.equal(portionen(brot), 2, 'Backen rechnet nicht in Gästen');
  plan.ausDemPlan('c');
  setzePortionen(c, 2);
  const neuDabei = plan.setzeTermin(['c'], heute(), '19:00');
  assert.deepEqual([neuDabei.zahl, portionen(c)], [6, 6], 'mit Meldung übernommen');
});

// ---------- Übergabe, Sicherung, Prüfung, Anzeige ----------

test('Prüfung, Sicherung und Übergabe behalten den Menü-Vorgang, wie er ist', async () => {
  globalThis.window ??= { addEventListener() {} };
  const { alsSicherung, liesSicherung, standUebersicht } = await import('../js/modell/sicherung.js');
  const { macheLinks, liesPaket } = await import('../js/modell/uebergabe.js');
  const { packe, entpacke } = await import('../js/dienste/packen.js');
  const { adresse, paketAus } = await import('../js/adressen.js');
  const menue = drei();
  const id = starte(menue, uhr(16, 30));
  const { r, bausteine } = v.vorgang(id);
  let n = 0;
  kocheDurch(id, uhr(16, 30), { bis: (bild) => bild.art === 'gang' || ++n > 400 });
  f.weiter(r, bausteine, uhr(19)); // serviert
  const s = z.kochen[id];
  assert.ok(s.fertig.some(m.istGangKey) || s.verlauf.some(m.istGangKey));
  const { ruecknahme, ...ohne } = structuredClone(s);
  const { ruecknahme: _, ...geprueft } = bereinigt(structuredClone(z)).stand.kochen[id];
  assert.deepEqual(geprueft, ohne);
  assert.match(JSON.stringify(standUebersicht(z, uhr(19))), /Menü/);
  const gelesen = liesSicherung(alsSicherung(uhr(19)).text, uhr(19));
  assert.deepEqual(gelesen.stand.kochen[id].fertig, ohne.fertig);
  const links = await macheLinks({ packe, alsUrl: (p) => `https://x.test/${adresse.uebernahme(p)}` }, uhr(19));
  const paket = await liesPaket(paketAus(links.link.url), entpacke, uhr(19));
  assert.equal(paket.art, 'gut');
  const { stand } = paket;
  const da = stand.kochen[id];
  assert.deepEqual([da.anlass, da.gerichte, da.teile, da.fertig], [ohne.anlass, ohne.gerichte, ohne.teile, ohne.fertig]);
});

test('Geändertes Rezept im laufenden Menü: Ein neuer Schritt vor der erreichten Stelle gilt als erledigt, alles andere bleibt', async () => {
  const { gleicheRezepteAb } = await import('../js/modell/umwandlung.js');
  const w = { timer: 60, frei: true };
  const menue = menueHeute(kunst('a', 'Vorspeise', { x: [{}, {}, {}] }), kunst('b', 'Hauptspeise', { y: [{}, w, {}, {}] }));
  const id = starte(menue, uhr(20));
  const { r, bausteine } = v.vorgang(id);
  let n = 0;
  kocheDurch(id, uhr(20), { bis: (bild) => bild.art === 'gang' || ++n > 50 });
  const vorher = structuredClone(z.kochen[id]);
  assert.equal(vorher.jetzt, 'gang/a/s01');
  r.gerichte[1].bausteine[0].schritte.splice(1, 0, { id: 's09', text: 'neu', waehrend: null });
  gleicheRezepteAb();
  const s = z.kochen[id];
  assert.equal(s.jetzt, 'gang/a/s01');
  assert.ok(vorher.fertig.every((key) => s.fertig.includes(key)));
  assert.ok(s.bekannt.includes('b/y/s09'));
  assert.equal(s.fertig.includes('b/y/s09'), vorher.fertig.includes('b/y/s02'));
  assert.ok(kocheDurch(id, uhr(20, 30)).ende && bausteine.length === 2);
});

test('„Läuft gerade" nennt das Menü einmal; das Bereitstellen jedes Gerichts kennt das gemeinsame Kochen', () => {
  const menue = drei();
  const id = starte(menue, Date.now());
  const { r, bausteine } = v.vorgang(id);
  f.beginneFolge(r, bausteine);
  if (f.kochBild(r, bausteine).art === 'pause') f.schonWeiter(r, bausteine);
  f.weiter(r, bausteine);
  const { vorgaenge } = laeuftGerade();
  assert.equal(vorgaenge.length, 1);
  assert.match(vorgaenge[0].titel, /^Menü .* 19:00$/);
  for (const x of menue.gerichte) assert.equal(laufAngabe(x).id, id);
});
