// Das ganze Rezept zum Lesen: Ablauf, Wartezeiten, „währenddessen", Geräte, Notizen, Adresse und Rückweg.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import './umgebung.mjs';
import { baueVerlauf } from './verlauf.mjs';

const verlauf = baueVerlauf('#/rezept/eigelb-raviolo');
globalThis.document ??= { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.window.matchMedia ??= globalThis.matchMedia;
globalThis.getComputedStyle ??= () => ({ getPropertyValue: () => 'telefon' });

const { daten } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const g = await import('../js/modell/ganzesrezept.js');
const { tabelle } = await import('../js/routen.js');
const { ganzesRezept } = await import('../js/ansichten/ganz.js');
const { bausteinSeite } = await import('../js/ansichten/baustein.js');
const { rezeptSeite } = await import('../js/ansichten/rezept.js');
const { adresse } = await import('../js/adressen.js');
const router = await import('../js/kern/router.js');

const ordner = new URL('../../rezepte/', import.meta.url);
daten.rezepte = readdirSync(ordner).filter((n) => n.endsWith('.json') && !n.startsWith('_')).map((n) => JSON.parse(readFileSync(new URL(n, ordner), 'utf8'))).filter((r) => r.bausteine);
const r = (id) => daten.rezepte.find((x) => x.id === id);
const [BOEUF, RAVIOLO] = [r('boeuf-bourguignon'), r('eigelb-raviolo')];
router.richteRoutenEin(tabelle);
const teil = (x, id) => x.bausteine.find((b) => b.id === id);
const texte = (x, id) => teil(x, id).schritte.map((s) => g.nebenbei(x, teil(x, id), s));

test('Ablauf: der früheste Tag zuerst, jeder Teil einmal', () => {
  z.einkauf = {};
  assert.deepEqual(g.ablauf(RAVIOLO).map((t) => t.wort), ['3 Tage vorher', 'am Vortag', 'am Tag']);
  for (const x of daten.rezepte) assert.equal(g.ablauf(x).flatMap((t) => t.teile).length, x.bausteine.length, x.id);
});

test('ein gekaufter Teil steht ohne Zeiten da, seine Schritte zählen nicht; selbst gemacht zählen sie', () => {
  z.einkauf = {};
  const nudelteig = () => g.ablauf(RAVIOLO).flatMap((t) => t.teile).find((t) => t.b.id === 'nudelteig');
  const alle = RAVIOLO.bausteine.reduce((n, b) => n + b.schritte.length, 0);
  assert.deepEqual([nudelteig().gekauft, nudelteig().zeit], [true, null]);
  assert.equal(g.schrittZahl(RAVIOLO), alle - teil(RAVIOLO, 'nudelteig').schritte.length);
  z.einkauf = { 'eigelb-raviolo': { zukauf: { nudelteig: false }, auswahl: {} } };
  assert.equal(nudelteig().gekauft, false);
  assert.equal(g.schrittZahl(RAVIOLO), alle);
  z.einkauf = {};
});

test('die Wartezeit im Ablauf: ab 15 Minuten, nur Ruhen, nie Garen', () => {
  const b = (...schritte) => ({ schritte });
  const s = (timer, text, frei = true) => ({ timer, frei, text });
  assert.equal(g.laengstesRuhen(b(s(14, 'Im Kühlschrank kalt stellen.'))), null);
  assert.equal(g.laengstesRuhen(b(s(120, 'Auf **Stufe 3** schmoren.'), s(20, '20 Minuten ruhen lassen.'))), '20 Min. ruhen');
  assert.equal(g.laengstesRuhen(b(s(60, '60 Minuten ruhen lassen.', false))), null);
  assert.equal(g.laengstesRuhen(b(s(1440, '**24–48 Stunden** in den Kühlschrank stellen.'))), '24–48 Std. kühlen');
});

test('Zeitspannen', () => {
  assert.deepEqual([[45], [8, 10], [720, 1440], [60, 75], [0.5]].map((x) => g.zeitspanne(...x)), ['45 Min.', '8–10 Min.', '12–24 Std.', '1 Std.–1 Std. 15 Min.', '0:30 Min.']);
  assert.equal(g.haendeFrei({ timer: 5, frei: false, text: '' }), null);
});

test('„währenddessen": nur am ersten Schritt einer Folge, mit Tag, wenn der andere Teil früher dran ist', () => {
  const zwiebeln = texte(BOEUF, 'perlzwiebeln');
  assert.equal(zwiebeln[0], 'geht auch am Vortag, zusammen mit: Schmorfleisch & Sauce');
  assert.deepEqual(zwiebeln.slice(1).filter(Boolean), []);
  assert.deepEqual(texte(RAVIOLO, 'fuellung').filter((x) => x?.startsWith('geht auch')), [], 'mehr als einen Tag vorher: kein Rat');
  const schnitzel = daten.rezepte.find((x) => x.id.startsWith('wiener-schnitzel-mit-peter'));
  assert.ok(texte(schnitzel, 'vorbereiten').includes('währenddessen läuft: Salzkartoffeln'));
});

test('eine Wartezeit im selben Teil nennt den Schritt', () => {
  const x = { id: 'x', bausteine: [{ id: 'a', name: 'A', schritte: [{ id: 's01', text: 'A' }, { id: 's02', timer: 20, frei: true, text: 'Garen.' }, { id: 's03', waehrend: 'a/s02', text: 'B' }, { id: 's04', waehrend: 'a/s02', text: 'C' }] }] };
  assert.deepEqual(texte(x, 'a'), [null, null, 'währenddessen: Schritt 2 läuft', null]);
});

test('Geräte: auch die ohne Teil; wird ein Teil gekauft, nur die der übrigen', () => {
  assert.ok(g.geraete(BOEUF).includes('Edelstahlpfanne'));
  const x = { id: 'x', geraete: ['Topf', 'Nudelmaschine'], bausteine: [{ id: 'a', geraete: ['Topf'], schritte: [], zukaufen: null }, { id: 'b', geraete: ['Nudelmaschine'], schritte: [], zukaufen: { name: 'Teig' } }] };
  assert.deepEqual(g.geraete(x), ['Topf']);
});

test('der Bildnachweis steht nicht unter den Notizen', () => {
  assert.deepEqual(g.notizenVon({ notizen: ['Reste halten.', 'Bild: https://beispiel.test/a.jpg (CC BY 4.0)'] }), { notizen: ['Reste halten.'], nachweise: ['Bild: https://beispiel.test/a.jpg (CC BY 4.0)'] });
  for (const x of daten.rezepte) assert.ok(!g.notizenVon(x).notizen.some((n) => n.includes('http')), x.id);
  assert.deepEqual(g.notizenVon({}), { notizen: [], nachweise: [] });
});

test('Adresse: „ganz" zeigt das ganze Rezept; ein fehlendes Rezept führt zur Übersicht', () => {
  assert.deepEqual(router.finde(adresse.ganz('boeuf-bourguignon')), [ganzesRezept, ['boeuf-bourguignon']]);
  assert.equal(router.finde(adresse.ganz('gibtesnicht'))[2], adresse.rezepte());
  assert.equal(router.nameVon(adresse.ganz('boeuf-bourguignon')), 'Ganzes Rezept');
});

test('jedes Rezept lässt sich als Ganzes zeichnen, ohne rohe Klammern oder Sternchen und ohne den Stand zu ändern', () => {
  const vorher = JSON.stringify(z);
  for (const x of daten.rezepte) {
    const { html } = ganzesRezept.zeichne(x.id);
    assert.equal(html.match(/class="zeile schritt"/g).length, g.schrittZahl(x), x.id);
    assert.doesNotMatch(html, /\*\*|\{=?[\d,a-zäöü]+\}|undefined|\bnull\b|NaN/, x.id);
  }
  assert.equal(JSON.stringify(z), vorher);
});

test('ein Rezept mit einem Teil: kein Ablauf, kein Teilkopf', () => {
  const { html } = ganzesRezept.zeichne('beurre-blanc-sterne-niveau');
  assert.match(html, /Zutaten und Schritte/);
  assert.doesNotMatch(html, /zumTeil|teilkopf/);
});

test('die Rezeptseite nennt den Weg und dieselbe Schrittzahl', () => {
  assert.match(rezeptSeite.zeichne('eigelb-raviolo').html, new RegExp(`href="#/rezept/eigelb-raviolo/ganz"><b class="zeile-text">Ganzes Rezept</b><small>${g.schrittZahl(RAVIOLO)} Schritte`));
});

test('die Teilseite beginnt aus dem ganzen Rezept bei den Schritten, danach wieder bei den Zutaten', () => {
  const gedrueckt = () => /data-key="(\w+)" aria-pressed="true"/.exec(bausteinSeite.zeichne('eigelb-raviolo', 'jus').html)[1];
  const geheZu = (hash) => { location.hash = hash; router.erfasse(); };
  const [ganz, jus] = [adresse.ganz('eigelb-raviolo'), adresse.baustein('eigelb-raviolo', 'jus')];
  router.erfasse();
  geheZu(jus);
  bausteinSeite.betreten('eigelb-raviolo');
  assert.equal(gedrueckt(), 'zutaten');
  geheZu(ganz);
  geheZu(jus);
  bausteinSeite.betreten('eigelb-raviolo');
  assert.equal(gedrueckt(), 'schritte');
  assert.match(bausteinSeite.zeichne('eigelb-raviolo', 'jus').html, /Zurück: Ganzes Rezept/);
  geheZu(adresse.rezept('eigelb-raviolo'));
  geheZu(jus);
  bausteinSeite.betreten('eigelb-raviolo');
  assert.equal(gedrueckt(), 'zutaten');
  assert.ok(verlauf.anzahl() > 4);
});
