// Die gezeichnete Zeile über der Aktionsreihe und in Blättern: was nach einem Wechsel ruht, und was „Ton aus" stehen lässt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mitIds } from './umgebung.mjs';
import { baueVerlauf } from './verlauf.mjs';
import { Teil, meldungsText } from './seite.mjs';

baueVerlauf('#/plan');
Object.assign(window, { scrollY: 0, scrollTo() {} });
const teile = new Map();
let platz = null; // die Ablaufzeile im offenen Blatt
globalThis.document = {
  body: new Teil(), documentElement: new Teil(), visibilityState: 'visible', addEventListener() {},
  getElementById: (id) => { if (!teile.has(id)) teile.set(id, new Teil()); return teile.get(id); },
  createElement: () => new Teil(), querySelectorAll: () => [],
  querySelector: (was) => (was === '#blatt [data-ablauf]' ? platz : null)
};
class Kontext { constructor() { this.state = 'suspended'; } async resume() { this.state = 'running'; } }
window.AudioContext = Kontext;

const { daten } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const t = await import('../js/modell/timer.js');
const plan = await import('../js/modell/plan.js');
const ton = await import('../js/dienste/ton.js');
const { oeffneBlatt } = await import('../js/kern/blatt.js');
const { zeichneZeile } = await import('../js/ansichten/teile/unterezeile.js');
const { mitRueckgaengig, pruefeMeldung, beiTipp } = await import('../js/ui/hinweis.js');
daten.rezepte = [{ id: 'r', titel: 'r', portionen: 2, bausteine: [{ id: 'a', name: 'A', zutaten: [], schritte: mitIds([{ text: 'a1', timer: 30, frei: true }]) }] }];
const key = 'r/a/s01';
const ruht = (el) => Number(el.dataset.ruht ?? 0) > Date.now();

test('Der erste Tipp gibt den Ton frei: Nichts ruht, weder das Blatt noch der leere Platz', () => {
  t.starteTimer({ key, timer: 30 }, null);
  oeffneBlatt({ art: 'termin' });
  const dialog = new Teil();
  platz = Object.assign(new Teil(), { closest: () => dialog });
  zeichneZeile();
  assert.match(platz.innerHTML, /Ton ist aus/);
  ton.tonFreigeben();
  zeichneZeile();
  assert.equal(platz.innerHTML, '');
  assert.deepEqual([ruht(platz), ruht(dialog)], [false, false]);
});

test('Rückt eine Zeile nach, ruht nur sie; verschwindet sie wieder, endet auch das', () => {
  const dialog = new Teil();
  platz.closest = () => dialog;
  z.timer[0].ende = Date.now() - 1000;
  zeichneZeile();
  assert.match(platz.innerHTML, /Ton aus/);
  assert.deepEqual([ruht(platz), ruht(dialog)], [true, false]);
  t.stelleAlleStill();
  zeichneZeile();
  assert.equal(platz.innerHTML, '');
  assert.equal(ruht(platz), false);
});

test('„Ton aus" lässt die Meldung mit „Rückgängig" stehen, die nächste Änderung beendet sie', () => {
  t.starteTimer({ key, timer: 30 }, null, Date.now() - 31 * 60000);
  plan.inDenPlan('r');
  mitRueckgaengig('Im Plan', () => true);
  const tippe = () => beiTipp({ target: { closest: () => ({}) } });
  tippe();
  t.stelleAlleStill();
  pruefeMeldung();
  const karte = document.getElementById('meldung');
  assert.equal(meldungsText(karte), 'Im Plan');
  tippe();
  t.beendeTimer(key);
  pruefeMeldung();
  assert.equal(karte.kinder.length, 0);
});

test('Ein Tipp ins Leere beendet nichts, ein getippter Reiter gleich danach schon', () => {
  mitRueckgaengig('Im Plan', () => true);
  beiTipp({ target: { closest: () => null } });
  location.hash = '#/';
  pruefeMeldung();
  const karte = document.getElementById('meldung');
  assert.equal(meldungsText(karte), 'Im Plan', '„Fertig" führt selbst weiter');
  mitRueckgaengig('Im Plan', () => true);
  beiTipp({ target: { closest: () => ({}) } });
  location.hash = '#/einkauf';
  pruefeMeldung();
  assert.equal(karte.kinder.length, 0);
});
