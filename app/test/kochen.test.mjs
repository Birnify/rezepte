// Bereitstellen und Kochen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept } from './umgebung.mjs';

const { daten, hakeAb } = await import('../js/modell/rezepte.js');
const k = await import('../js/modell/kochen.js');

test('restzeit: Timer zählen ihre Dauer, Schritte während eines Timers nichts, der Rest anteilig', () => {
  const b = { arbeit: 12, schritte: [{}, { timer: 30 }, { waehrend: 1 }, {}] };
  const schritte = b.schritte.map((s) => ({ ...s, b }));
  assert.equal(k.restzeit(schritte, 0), 6 + 30 + 6);
  assert.equal(k.restzeit(schritte, 2), 6);
  assert.equal(k.restzeit(schritte, 4), 0);
  const lang = { arbeit: 90, schritte: [{}] };
  assert.equal(k.restzeit([{ b: lang }], 0), 10, 'höchstens 10 Minuten je Schritt');
});

test('kochStand und springeZu: nur Schritte fälliger Bausteine', () => {
  const r = probeRezept('k');
  r.bausteine.forEach((b) => { b.schritte = [{ text: b.id }]; });
  daten.rezepte = [r];
  hakeAb(r, 'jus', true);
  assert.deepEqual(k.kochStand(r).heutige.map((s) => s.nr), [1, 2]);
  assert.ok(k.springeZu('k', 2));
  assert.equal(k.kochStand(r).s.i, 1);
  assert.ok(!k.springeZu('k', 0));
});
