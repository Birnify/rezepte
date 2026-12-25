// Timer-Modell.
import test from 'node:test';
import assert from 'node:assert/strict';
import { speicher, probeRezept } from './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const t = await import('../js/modell/timer.js');

const r = probeRezept('a');
daten.rezepte = [r];
const b = r.bausteine[0];

test('starten, ablaufen, läuten, beenden', () => {
  assert.equal(t.hatTimer(), false);
  t.starteTimer(r, { nr: 0, b, timer: 2 }, 'jus', 1000);
  assert.ok(speicher['rezepte.zustand'].includes('"a:0"'));
  const eins = t.findeTimer('a:0');
  assert.equal(eins.ende, 121000);
  assert.ok(t.laeuft('a', 0));
  assert.ok(t.laeuftNoch('a', 0, 120999) && !t.laeuftNoch('a', 0, 121000));
  assert.equal(t.restSekunden(eins, 1500), 120);
  assert.equal(t.restSekunden(eins, 999999), 0);
  assert.equal(t.anzahlAbgelaufen(121000), 1);
  assert.ok(!t.klingelt(120000) && t.klingelt(121000) && !t.klingelt(181000));
  t.beendeTimer('a:0');
  assert.equal(t.hatTimer(), false);
});

test('uhrText', () => {
  assert.deepEqual([0, 9, 90, 600, 3600, 3723].map(t.uhrText), ['0:00', '0:09', '1:30', '10:00', '1:00:00', '1:02:03']);
});

test('bezugSchritt: nur ein früherer, dessen Timer noch läuft', () => {
  const heutige = [{ nr: 0, b }, { nr: 1, b, waehrend: 0 }];
  assert.equal(t.bezugSchritt(r, heutige[1], heutige), null);
  t.starteTimer(r, { nr: 0, b, timer: 5 }, 'jus');
  assert.equal(t.bezugSchritt(r, heutige[1], heutige), heutige[0]);
  assert.equal(t.bezugSchritt(r, heutige[0], heutige), null);
  t.beendeTimer('a:0');
});
