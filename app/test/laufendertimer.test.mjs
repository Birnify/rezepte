// Kein laufender Timer verschwindet stumm: „Weiter" beendet frühere Timer desselben Teils und sagt es auf der nächsten Karte.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const f = await import('../js/modell/kochfolge.js');

const MIN = 60000;
const T = 1e12;
const schritt = (id, extra = {}) => ({ id, text: `Schritt ${id}.`, timer: null, ...extra });
const teil = (id, schritte) => ({ id, name: id === 'sauce' ? 'Sauce' : 'Teig', zutaten: [], schritte });
const r = {
  id: 'mantu', titel: 'Mantu', kategorie: 'Hauptspeise', portionen: 2,
  bausteine: [
    teil('sauce', [schritt('s01', { timer: 5, frei: false }), schritt('s02'), schritt('s03', { timer: 30, frei: true }), schritt('s04')]),
    teil('teig', [schritt('s01'), schritt('s02')])
  ]
};
function neu() {
  Object.assign(z, { kochen: {}, timer: [], plan: [], erledigt: {} });
  daten.rezepte = [r];
  f.beginneFolge(r, r.bausteine, T);
  f.starteSchrittTimer(r, r.bausteine, 'mantu/sauce/s01', T);
}
const bild = (um) => f.kochBild(r, r.bausteine, um);
const blockVon = (um) => { const b = bild(um); return (b.karte ?? b.pause).wechsel; };
const weiter = (um) => assert.ok(f.weiter(r, r.bausteine, um));

test('Zweimal „Weiter" bei laufendem Timer: Die nächste Karte sagt, dass er beendet ist, und holt ihn zurück', () => {
  neu();
  weiter(T + MIN);
  assert.equal(z.timer.length, 1, 'der erste Tipp lässt ihn laufen');
  weiter(T + 2 * MIN);
  assert.equal(z.timer.length, 0);
  assert.deepEqual([blockVon(T + 2 * MIN).titel, blockVon(T + 2 * MIN).grund], ['Timer Sauce beendet', 'Er lief noch 3:00.']);
  assert.ok(f.zuruecknehmen(r, r.bausteine, T + 2.5 * MIN));
  assert.deepEqual([z.timer.map((t) => [t.id, t.ende]), bild(T + 2.5 * MIN).karte.key], [[['mantu/sauce/s01', T + 5 * MIN]], 'mantu/sauce/s02']);
});

test('Startet derselbe Tipp eine Wartezeit, endet sie mit „Rückgängig" wieder', () => {
  neu();
  f.jetztMachen(r, r.bausteine, 'mantu/sauce/s03', T + MIN);
  weiter(T + MIN);
  assert.deepEqual(z.timer.map((t) => t.id), ['mantu/sauce/s03']);
  assert.ok(f.zuruecknehmen(r, r.bausteine, T + 2 * MIN));
  assert.deepEqual(z.timer.map((t) => t.id), ['mantu/sauce/s01']);
});

test('Abgelaufen oder in der letzten Minute: wie bisher ohne Meldung', () => {
  for (const um of [T + 4.5 * MIN, T + 6 * MIN]) {
    neu();
    weiter(um);
    weiter(um);
    assert.deepEqual([z.timer.length, blockVon(um)?.art === 'ruecknahme'], [0, false]);
  }
});

test('Zurückgeblättert: Auch ein länger getaner Schritt hat seinen Timer noch, und der übersteht den Weg zurück', () => {
  neu();
  weiter(T + 6 * MIN); // s01
  weiter(T + 6 * MIN); // s02
  weiter(T + 6 * MIN); // s03 wartet, der Teig ist dran
  assert.equal(bild(T + 6 * MIN).karte.key, 'mantu/teig/s01');
  f.ansehen(r, r.bausteine, 'mantu/sauce/s01', T + 7 * MIN);
  const { neben } = bild(T + 7 * MIN);
  assert.deepEqual(neben.map((n) => [n.art, n.text]), [['timerStarten', 'Timer 5 Min. starten']]);
  assert.ok(f.starteSchrittTimer(r, r.bausteine, 'mantu/sauce/s01', T + 7 * MIN));
  f.zurAktuellen(r, r.bausteine, T + 7 * MIN);
  assert.equal(z.timer.find((t) => t.id === 'mantu/sauce/s01').ende, T + 12 * MIN);
  weiter(T + 8 * MIN);
  assert.ok(z.timer.some((t) => t.id === 'mantu/sauce/s01'), 'ein Schritt in einem anderen Teil beendet ihn nicht');
});
