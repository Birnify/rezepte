// Die Zeile über der Aktionsreihe und das Blatt „Läuft gerade": was wann dasteht.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mitIds } from './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const plan = await import('../js/modell/plan.js');
const k = await import('../js/modell/kochen.js');
const v = await import('../js/modell/vorgang.js');
const f = await import('../js/modell/kochfolge.js');
const t = await import('../js/modell/timer.js');
const a = await import('../js/modell/abschluss.js');
const { untereZeile, tonZeile } = await import('../js/modell/unterezeile.js');
const { laeuftGerade } = await import('../js/modell/laeuftgerade.js');
const { heute } = await import('../js/helfer.js');

const T = Date.now();
const um = (m) => T + m * 60000;
const TAG = 24 * 60;
const teil = (id, schritte) => ({ id, name: id.toUpperCase(), arbeit: 10, zutaten: [], schritte: mitIds(schritte).map((s, i) => ({ text: `${id}${i + 1}`, waehrend: null, ...s })) });
const gericht = (id) => ({ id, titel: id, portionen: 2, bausteine: [
  teil('oel', [{}, { timer: 30, frei: true, fertig: 'es klar ist' }]),
  teil('teig', [{ timer: 45, frei: true }, {}]), teil('teller', [{}, {}])
] });
const [eins, zwei] = ['eins', 'zwei'].map(gericht);
const [oel, teig, teller] = eins.bausteine;

function neu() {
  daten.rezepte = [eins, zwei];
  Object.assign(z, { kochen: {}, timer: [], plan: [], erledigt: {}, bereit: {} });
}
function koche(r, bausteine, n, ab = 0) {
  const id = k.oeffneVorgang(r, bausteine, um(ab));
  for (let i = 0; i < n; i++) f.weiter(r, v.vorgang(id).bausteine, um(ab));
  return id;
}
function oelWartet(r = eins) {
  koche(r, [r.bausteine[0]], 2);
  a.fertigGekocht(r, [r.bausteine[0]], um(0));
}
const knoepfe = (x) => x.knoepfe.map((y) => y.art);

test('Zeile: nichts, nur Kochvorgang, nur Timer, beides, „+n"', () => {
  neu();
  assert.equal(untereZeile({}, um(0)), null);
  const id = koche(eins, [teller], 1);
  assert.deepEqual(untereZeile({}, um(0)), { art: 'kochen', vorgang: { id, titel: 'eins', stelle: 'Schritt 2 von 2' }, timer: null });
  oelWartet(zwei);
  const beides = untereZeile({}, um(1));
  assert.deepEqual([beides.vorgang.id, beides.timer.teil, beides.timer.weitere], [id, 'OEL', 0]);
  k.kocheTeile(eins, [teller, teig], um(1));
  t.starteTimer({ key: 'eins/teig/s01', timer: 45 }, id, um(1));
  assert.equal(untereZeile({}, um(1)).timer.weitere, 1);
  a.verwirf(id);
  assert.deepEqual([untereZeile({}, um(1)).vorgang, untereZeile({}, um(1)).timer.teil], [null, 'OEL']);
});

test('Zeile: Ein läutender Timer verdrängt alles, bis „Ton aus", ohne Zeitgrenze; danach steht er in der Kapsel', () => {
  neu();
  const id = koche(eins, [teig, teller], 1);
  const zeile = untereZeile({}, um(45) + 3600000);
  assert.deepEqual([zeile.art, zeile.zahl, zeile.ziel, zeile.laufen], ['ablauf', 1, 'kochen', '· Weiterkochen']);
  t.stelleAlleStill(um(46));
  const danach = untereZeile({}, um(46));
  assert.deepEqual([danach.art, danach.vorgang.id, danach.timer.um], ['kochen', id, true]);
});

test('Zeile: Ein wartender Teil und mehrere abgelaufene führen ins Blatt; „Ton aus" stellt alle stumm', () => {
  neu();
  oelWartet();
  const eine = untereZeile({}, um(31));
  assert.deepEqual([eine.ziel, eine.laufen, eine.name], ['blatt', '· Nachsehen', 'OEL abgelaufen, Nachsehen']);
  oelWartet(zwei);
  const beide = untereZeile({}, um(31));
  assert.deepEqual([beide.zahl, beide.ziel, beide.laufen], [2, 'blatt', '']);
  t.stelleAlleStill(um(31));
  assert.equal(untereZeile({}, um(31)).art, 'kochen');
});

test('Zeile in Blättern und beim Bereitstellen (`nurAblauf`): nur Ton und Ablauf', () => {
  neu();
  oelWartet();
  assert.equal(untereZeile({ nurAblauf: true }, um(1)), null);
  assert.equal(untereZeile({ nurAblauf: true }, um(31)).art, 'ablauf');
});

test('Ton-Zeile: nur mit laufendem oder läutendem Timer; sie geht vor', () => {
  neu();
  assert.equal(untereZeile({ tonGesperrt: true }, um(0)), null);
  oelWartet();
  assert.deepEqual([untereZeile({ tonGesperrt: true }, um(1)).titel, untereZeile({ tonGesperrt: true }, um(1)).um], ['Ton ist aus', false]);
  const laut = untereZeile({ tonGesperrt: true, nurAblauf: true }, um(31));
  assert.deepEqual([laut.art, laut.titel, laut.dazu], ['ton', 'Timer abgelaufen', 'tippen für Ton']);
  t.stelleAlleStill(um(31));
  assert.equal(untereZeile({ tonGesperrt: true }, um(31)).art, 'kochen', 'bemerkt: Es gibt nichts zu läuten');
});

test('Ton-Zeile im Kochmodus: am Telefon wie überall, am Tablet nennt sie nur den Ton', () => {
  neu();
  assert.equal(tonZeile(true, { jetzt: um(0) }), null);
  oelWartet();
  assert.equal(tonZeile(false, { jetzt: um(1) }), null);
  assert.deepEqual([tonZeile(true, { jetzt: um(1) }).um, tonZeile(true, { jetzt: um(31) }).um], [false, true]);
  assert.equal(tonZeile(true, { nurTon: true, jetzt: um(31) }).titel, 'Ton ist aus');
  t.stelleAlleStill(um(31));
  assert.equal(tonZeile(true, { nurTon: true, jetzt: um(31) }), null);
});

test('Blatt: Ein laufender Timer über 6 Stunden nennt den Wecker', () => {
  neu();
  oelWartet();
  z.timer.push({ id: 'zwei/oel/s02', vorgang: null, ende: um(TAG), dauer: TAG });
  assert.deepEqual(laeuftGerade(um(1)).timer.map((x) => x.wecker), [null, { ende: um(TAG) }]);
  assert.equal(laeuftGerade(um(TAG + 1)).timer[1].wecker, null);
});

test('Blatt: abgelaufene zuerst, dann Vorgänge, dann Liegengebliebenes', () => {
  neu();
  oelWartet();
  const id = koche(zwei, [zwei.bausteine[1]], 1, 10);
  const { timer, vorgaenge, liegen } = laeuftGerade(um(31));
  assert.deepEqual(timer.map((x) => [x.name, x.zustand, x.gericht]), [['OEL', 'abgelaufen', 'eins'], ['TEIG', 'wartet', '']]);
  assert.deepEqual([vorgaenge.map((x) => [x.id, x.stelle, x.verwerfen]), liegen], [[[id, 'Pause · TEIG', 'beendet 1 Timer']], []]);
  const spaeter = laeuftGerade(um(60 + 2 * TAG));
  assert.deepEqual([spaeter.vorgaenge.length, spaeter.liegen.length], [0, 1]);
  assert.match(spaeter.liegen[0].stelle, / · seit /);
});

test('Blatt: Knöpfe je Timer; „Erledigt" ist nach dem Ablauf die Hauptaktion', () => {
  neu();
  oelWartet();
  const vor = laeuftGerade(um(1)).timer[0];
  assert.deepEqual([knoepfe(vor), vor.zeichen], [['erledigt', 'zumTeil'], ['**Fertig, wenn** es klar ist.']]);
  const nach = laeuftGerade(um(31)).timer[0];
  assert.deepEqual([knoepfe(nach), nach.knoepfe[1].haupt], [['laenger', 'erledigt'], true]);
  koche(zwei, [zwei.bausteine[1]], 1);
  assert.deepEqual(knoepfe(laeuftGerade(um(1)).timer[1]), ['schonFertig', 'abbrechen', 'zumTeil']);
});

test('„Timer beenden": im Kochen ist der Warteschritt wieder offen; Rückgängig bringt beides zurück', () => {
  neu();
  const id = koche(eins, [teig], 1);
  const vorher = structuredClone(z.kochen[id]);
  const getan = a.beendeEinzeln('eins/teig/s01', um(1));
  assert.deepEqual([getan.text, z.timer, z.kochen[id].fertig], ['Timer TEIG beendet', [], []]);
  assert.equal(z.kochen[id].ruecknahme, undefined);
  assert.equal(getan.rueckgaengig(), true);
  assert.deepEqual([z.timer.length, z.kochen[id].fertig], [1, vorher.fertig]);
  assert.equal(a.beendeEinzeln('gibts/nicht/s01'), null);
});

test('„Schon fertig" im Blatt: Der Teil geht weiter; Rückgängig bringt den Timer zurück; nach dem Ablauf gibt es das nicht', () => {
  neu();
  const id = koche(eins, [teig], 1);
  const [vorher] = structuredClone(z.timer);
  const getan = a.fertigEinzeln('eins/teig/s01', um(1));
  assert.equal(getan.text, 'TEIG: Schon fertig');
  assert.deepEqual([z.timer[0].ende, z.timer[0].still, z.kochen[id].ruecknahme], [um(1), true, undefined]);
  assert.equal(a.fertigEinzeln('eins/teig/s01', um(2)), null);
  assert.equal(getan.rueckgaengig(), true);
  assert.deepEqual(z.timer, [vorher]);
  assert.equal(a.fertigEinzeln('gibts/nicht/s01'), null);
});

test('„Timer beenden" ohne Vorgang beendet nur den Timer', () => {
  neu();
  plan.setzeTermin(['eins'], heute());
  oelWartet();
  assert.equal(a.beendeEinzeln('eins/oel/s02', um(1)).text, 'Timer OEL beendet');
  assert.deepEqual([z.timer, z.erledigt.eins?.oel], [[], undefined]);
});

test('Es läutet nur, was auch eine Zeile mit „Ton aus" hat: für jeden Timer, zu jeder Zeit', () => {
  neu();
  oelWartet();
  koche(zwei, [zwei.bausteine[1]], 1);
  z.timer.push({ id: 'gibtsnicht/x/s01', vorgang: null, ende: um(5), dauer: 5 }, { id: 'eins/weg/s09', vorgang: null, ende: um(7), dauer: 7 });
  for (let m = 0; m < 90; m += 1) {
    const zeile = untereZeile({ nurAblauf: true }, um(m));
    assert.equal(t.laeutet(um(m)), zeile?.art === 'ablauf', `Minute ${m}`);
  }
});

test('Wegwischen: Jeder Timer geht, auch ein laufender und ein läutender (timerweg.test.mjs); Karte und erledigte Schritte bleiben, „Rückgängig" holt ihn zurück', () => {
  neu();
  const id = koche(eins, [teig, teller], 1);
  const key = 'eins/teig/s01';
  for (const minute of [1, 50]) {
    const { rueckgaengig } = a.nimmTimerWeg(key, um(minute));
    assert.equal(z.timer.length, 0);
    assert.equal(rueckgaengig(), true);
  }
  t.stelleStill(key);
  const { jetzt: karte, fertig } = structuredClone(z.kochen[id]);
  const getan = a.nimmTimerWeg(key, um(50));
  assert.deepEqual([getan.text, z.timer, z.kochen[id].jetzt, z.kochen[id].fertig], ['TEIG gilt als fertig', [], karte, fertig]);
  assert.equal(f.kochBild(eins, v.vorgang(id).bausteine, um(50)).leisten.length, 0);
  assert.equal(getan.rueckgaengig(), true);
  assert.deepEqual([z.timer.length, z.timer[0].still, z.kochen[id].fertig], [1, true, fertig]);
  assert.equal(a.nimmTimerWeg('gibts/nicht/s01'), null);
});
