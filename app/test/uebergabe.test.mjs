// Übergabe an ein anderes Gerät: Paket packen und lesen, Längenstufen, fremde Eingabe, Übernehmen und Rückgängig.
import test from 'node:test';
import assert from 'node:assert/strict';
import { speicher, mitIds } from './umgebung.mjs';
import { fenster } from './fenster.mjs';

const { adresse, paketAus } = await import('../js/adressen.js');
const { packe, entpacke } = await import('../js/dienste/packen.js');

const PLATZ = 'rezepte.zustand';
const T = Date.UTC(2026, 11, 26, 12);
const MIN = 60000;
localStorage.removeItem = (k) => { delete speicher[k]; };
globalThis.window = { addEventListener() {} };

const rezept = (id) => ({ id, titel: id, portionen: 2, bausteine: [
  { id: 'a', name: 'A', zutaten: [], schritte: mitIds([{ text: 'a1' }, { text: 'a2', timer: 30, frei: true }, { text: 'a3' }]) },
  { id: 'b', name: 'B', zutaten: [], schritte: mitIds([{ text: 'b1' }, { text: 'b2' }]) }
] });
const IDS = ['r', 'eins', 'zwei', ...Array.from({ length: 40 }, (_, i) => `gericht-mit-einem-langen-namen-${(i * 7919).toString(36)}-${i}`)];

let zaehler = 0;
/** Ein eigenes Gerät: eigene Module, leerer Speicher (`bleibt`: der vorhandene). */
async function geraet(bleibt = false) {
  if (!bleibt) for (const k of Object.keys(speicher)) delete speicher[k];
  const name = `u${++zaehler}`;
  const m = (pfad) => fenster(name, pfad);
  const f = {
    stand: await m('modell/stand.js'), plan: await m('modell/plan.js'), folge: await m('modell/kochfolge.js'), sicherung: await m('modell/sicherung.js'),
    uebergabe: await m('modell/uebergabe.js'), abschluss: await m('modell/abschluss.js'), kochen: await m('modell/kochen.js')
  };
  const { daten } = await m('modell/rezepte.js');
  Object.assign(daten, { stand: '2026-12-26T08:00:00.000Z', rezepte: IDS.map(rezept), schrittnummern: { r: ['a/s01'] } });
  (await m('modell/umwandlung.js')).wandleAltenStand();
  f.r = daten.rezepte[0];
  return f;
}

/** Plan, Portionen, Haken, laufendes Kochen und ein Timer. */
async function vollesGeraet() {
  const f = await geraet();
  f.plan.inDenPlan('r');
  f.plan.setzeTermin(['eins'], '2099-01-02', '18:30');
  Object.assign(f.stand.z, {
    portionen: { r: 4, zwei: 9 }, erledigt: { eins: { a: true } }, bereit: { r: { 'a:0': true, 'a:1': true, 'a:3': true, 'geraet:Topf': true } },
    einkauf: { '*': { zukauf: {}, auswahl: { salz: false, 'öl': true } }, r: { zukauf: { b: true }, auswahl: {} } },
    eigenes: { stern: 5, notiz: 'geheim' }
  });
  f.folge.weiter(f.r, f.r.bausteine, T); // a1 getan
  f.folge.weiter(f.r, f.r.bausteine, T); // startet 30 Minuten
  assert.equal(f.stand.z.timer.length, 1);
  return f;
}
const alsUrl = (paket) => `https://birnify.github.io/rezepte/${adresse.uebernahme(paket)}`;
const links = (f, vom = T) => f.uebergabe.macheLinks({ packe, alsUrl }, vom);
const lies = (f, url, jetzt = T) => f.uebergabe.liesPaket(paketAus(url), entpacke, jetzt);
const ohneRuecknahme = (kochen) => Object.fromEntries(Object.entries(kochen).map(([id, { ruecknahme, ...s }]) => [id, s]));
const stelle = (f) => f.folge.kochBild(f.r, f.r.bausteine, T);
const still = async (tun) => { const { warn } = console; console.warn = () => {}; try { return await tun(); } finally { console.warn = warn; } };

test('hin und zurück: Plan, Haken, Kochen, Timer und Portionen kommen gleich an, die Endzeiten auf die Millisekunde', async () => {
  const a = await vollesGeraet();
  const { link, code } = await links(a);
  assert.deepEqual([link.ohne, code.ohne], [[], []]);
  const alt = structuredClone(a.stand.z);
  const karte = stelle(a);
  const b = await geraet();
  const gelesen = await lies(b, `Schau: ${link.url} – bis gleich`);
  assert.deepEqual([gelesen.art, gelesen.vom, gelesen.verloren, gelesen.frisch], ['gut', T, false, true]);
  assert.deepEqual(speicher, {}, 'Ansehen schreibt nichts');
  assert.equal(b.uebergabe.uebernimm(gelesen, T).art, 'geladen');
  for (const feld of ['plan', 'erledigt', 'bereit', 'timer', 'einkauf']) assert.deepEqual(b.stand.z[feld], alt[feld], feld);
  assert.deepEqual(ohneRuecknahme(b.stand.z.kochen), ohneRuecknahme(alt.kochen));
  assert.deepEqual(b.stand.z.portionen, { r: 4 }, 'nur Gerichte, um die es geht');
  assert.ok(Object.keys(karte).length > 3);
  assert.deepEqual(stelle(b), karte, 'dieselbe Karte');
  assert.deepEqual(JSON.parse(speicher[PLATZ]).timer, alt.timer);
});

test('Notizen und Sterne verlassen das Gerät nicht', async () => {
  const a = await vollesGeraet();
  const text = a.uebergabe.alsPaketText([], T);
  assert.ok(!/geheim|stern|eigenes|sicherung|zwei/.test(text), text);
});

test('Übernehmen lässt Notizen, Sterne und fremde Gerichte des Zielgeräts stehen; „Rückgängig" bringt alles zurück', async () => {
  const { link } = await links(await vollesGeraet());
  const b = await geraet();
  b.plan.inDenPlan('zwei');
  Object.assign(b.stand.z, { portionen: { r: 7, zwei: 3 }, eigenes: { stern: 2 }, einkauf: { zwei: { zukauf: { a: true }, auswahl: { mehl: false } }, r: { zukauf: { a: true }, auswahl: {} } } });
  b.stand.speichern();
  const vorher = structuredClone(b.stand.z);
  const { rueckgaengig } = b.uebergabe.uebernimm(await lies(b, link.url), T);
  assert.deepEqual(b.stand.z.plan.map((e) => e.rezept), ['r', 'eins']);
  assert.deepEqual(b.stand.z.eigenes, { stern: 2 });
  assert.deepEqual(b.stand.z.portionen, { r: 4, zwei: 3 });
  assert.deepEqual(b.stand.z.einkauf.zwei, { zukauf: { a: true }, auswahl: {} }, 'wer den Plan verlässt, verliert seine Haken');
  assert.deepEqual(b.stand.z.einkauf.r, { zukauf: { b: true }, auswahl: {} });
  assert.ok(speicher['rezepte.zustand.ersetzt'], 'die Kopie liegt da');
  rueckgaengig();
  for (const feld of ['plan', 'portionen', 'einkauf', 'kochen', 'timer', 'eigenes']) assert.deepEqual(b.stand.z[feld], vorher[feld], feld);
});

test('Felder, die das Paket nicht kennt, gehen mit', async () => {
  const a = await vollesGeraet();
  a.stand.z.plan[0].neuesFeld = { x: 1 };
  Object.values(a.stand.z.kochen)[0].spaeter = 'ja';
  const b = await geraet();
  const { stand } = await lies(b, (await links(a)).link.url);
  assert.deepEqual([stand.plan[0].neuesFeld, Object.values(stand.kochen)[0].spaeter], [{ x: 1 }, 'ja']);
});

test('Längenstufen: erst fallen die Bereit-Haken, dann die im Einkauf, dann der Code, dann der Link', async () => {
  const f = await vollesGeraet();
  const { CODE_HOECHSTENS, LINK_HOECHSTENS } = f.uebergabe;
  // Zufälliges lässt sich nicht verdichten; fester Startwert, damit der Test immer dasselbe sieht
  let x = 1;
  const wirr = () => (x = (x * 48271) % 2147483647).toString(36);
  const viele = (n) => Object.fromEntries(Array.from({ length: n }, () => [wirr(), true]));
  f.stand.z.bereit.r = viele(200);
  let l = await links(f);
  assert.deepEqual([l.code.ohne, l.link.ohne], [['bereit'], []]);
  f.stand.z.einkauf['*'].auswahl = viele(200);
  l = await links(f);
  assert.deepEqual([l.code.ohne, l.link.ohne], [['bereit', 'auswahl'], []]);
  assert.ok(l.code.url.length <= CODE_HOECHSTENS && l.link.url.length <= LINK_HOECHSTENS);
  const b = await geraet();
  const { stand } = await lies(b, l.code.url);
  assert.deepEqual([stand.bereit, stand.einkauf, stand.plan.length], [{}, { r: { zukauf: { b: true }, auswahl: {} } }, 2]);
  f.stand.z.bereit = {};
  assert.deepEqual((await links(f)).code.ohne, ['auswahl'], 'genannt wird nur, was es gibt');
  f.stand.z.portionen.r = 4;
  for (const id of IDS.slice(3)) f.stand.z.plan.push({ rezept: id, datum: null, tage: { [wirr()]: wirr(), [wirr()]: wirr(), [wirr()]: wirr() } });
  l = await links(f);
  assert.equal(l.code, null);
  assert.ok(l.link);
  for (const e of f.stand.z.plan) e.tage = viele(30);
  assert.deepEqual(await links(f), { link: null, code: null });
});

test('Abgeschnittenes, Verändertes, Fremdes und Neueres wird abgelehnt und ändert nichts', async () => {
  const a = await vollesGeraet();
  const paket = paketAus((await links(a)).link.url);
  const p = JSON.parse(a.uebergabe.alsPaketText([], T));
  const mit = async (angaben) => `1${await packe(JSON.stringify({ ...p, ...angaben }))}`;
  const vorher = [structuredClone(a.stand.z), { ...speicher }];
  const unlesbar = {
    leer: '', fehlt: undefined, wort: 'hallo', nurKopf: '1p', packung: `1x${paket.slice(2)}`, null: `1${await packe('null')}`, liste: `1${await packe('[]')}`,
    keinJson: `1${await packe('{')}`, ohneFormat: await mit({ f: undefined }), formatText: await mit({ f: '2' }), ohneZeit: await mit({ v: 'neulich' }),
    planText: await mit({ g: 'x' }), planZahl: await mit({ g: [7] }), datum: await mit({ g: [{ r: 'r', d: 7 }] }), portionen: await mit({ p: { r: 'viele' } }),
    vorgang: await mit({ k: { r: 7 } }), lauf: await mit({ b: { r: { a: '1-x' } } }), zuLang: `1u${'A'.repeat(8000)}`,
    bombe: `1${await packe(' '.repeat(5_000_000))}`
  };
  for (let n = 1; n < paket.length; n += 7) unlesbar[`bis ${n}`] = paket.slice(0, n);
  for (let n = 2; n < paket.length; n += 5) unlesbar[`anders ${n}`] = paket.slice(0, n) + (paket[n] === 'A' ? 'B' : 'A') + paket.slice(n + 1);
  await still(async () => {
    for (const [name, x] of Object.entries(unlesbar)) assert.deepEqual(await a.uebergabe.liesPaket(x, entpacke, T), { art: 'unlesbar' }, name);
    for (const x of [`2${paket.slice(1)}`, '12zganz-anders', await mit({ f: 3 }), await mit({ f: 3, g: 'x' })]) {
      assert.deepEqual(await a.uebergabe.liesPaket(x, entpacke, T), { art: 'neuer' }, x.slice(0, 12));
    }
  });
  assert.deepEqual([a.stand.z, { ...speicher }], vorher);
});

test('ein Verweis, der aus der App führt, kommt nicht mit', async () => {
  const a = await vollesGeraet();
  for (const [von, da] of [['#/plan', '#/plan'], ['javascript:alert(1)', undefined], ['https://boese.example/', undefined]]) {
    Object.values(a.stand.z.kochen)[0].von = von;
    const { stand } = await lies(a, (await links(a)).link.url);
    assert.equal(Object.values(stand.kochen)[0].von, da);
  }
});

test('Browser ohne Verdichten: Der Link geht ungepackt; ohne Entpacken gibt es eine eigene Absage', async () => {
  const a = await vollesGeraet();
  const { CompressionStream: C, DecompressionStream: D } = globalThis;
  const gepackt = (await links(a)).link.url;
  try {
    globalThis.CompressionStream = undefined;
    globalThis.DecompressionStream = undefined;
    const offen = (await links(a)).link.url;
    assert.equal(paketAus(offen).slice(0, 2), '1u');
    assert.equal((await lies(a, offen)).art, 'gut');
    assert.deepEqual(await lies(a, gepackt), { art: 'zuAlt' });
  } finally { Object.assign(globalThis, { CompressionStream: C, DecompressionStream: D }); }
});

test('Timer, die unterwegs ablaufen, läuten; aus einem alten Link läutet nichts', async () => {
  const a = await vollesGeraet();
  const ende = a.stand.z.timer[0].ende;
  for (const [vom, laeutet] of [[ende - 2 * MIN, true], [ende - 90 * MIN, false]]) {
    const { url } = (await links(a, vom)).link;
    const b = await geraet();
    const jetzt = ende + MIN;
    b.uebergabe.uebernimm(await lies(b, url, jetzt), jetzt);
    assert.equal(b.stand.z.timer[0].ende, ende);
    assert.equal(!b.stand.z.timer[0].still, laeutet, laeutet ? 'frisch' : 'alt');
    a.stand.z.timer[0].ende = ende;
  }
});

test('nur geöffnetes Kochen und „Rückgängig" der Kochkarte bleiben zurück', async () => {
  const a = await geraet();
  a.plan.inDenPlan('r');
  a.kochen.oeffneVorgang(a.r, a.r.bausteine);
  assert.equal(JSON.parse(a.uebergabe.alsPaketText([], T)).k, undefined);
  const { stand } = await lies(await vollesGeraet(), (await links(await vollesGeraet())).link.url);
  assert.ok(Object.values(stand.kochen).every((s) => !('ruecknahme' in s)));
});

test('„Hier Kochen und Timer beenden" lässt Plan und Haken stehen und geht zurück', async () => {
  const a = await vollesGeraet();
  const vorher = structuredClone(a.stand.z);
  const { text, rueckgaengig } = a.abschluss.beendeAlles();
  assert.equal(text, 'Hier beendet: 1 Kochvorgang und 1 Timer');
  assert.deepEqual([a.stand.z.kochen, a.stand.z.timer, a.stand.z.plan, a.stand.z.bereit], [{}, [], vorher.plan, vorher.bereit]);
  rueckgaengig();
  assert.deepEqual([a.stand.z.kochen, a.stand.z.timer], [vorher.kochen, vorher.timer]);
});
