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
  assert.equal(t.restSekunden(eins, 1500), 120);
  assert.equal(t.restSekunden(eins, 999999), 0);
  assert.deepEqual([t.abgelaufeneIds(120999), t.abgelaufeneIds(121000)], [[], ['a:0']]);
  assert.ok(!t.klingelt(120000) && t.klingelt(121000) && !t.klingelt(181000));
  t.beendeTimer('a:0');
  assert.equal(t.hatTimer(), false);
});

test('uhrText', () => {
  assert.deepEqual([0, 9, 90, 600, 3600, 3723].map(t.uhrText), ['0:00', '0:09', '1:30', '10:00', '1:00:00', '1:02:03']);
});

test('beenden lässt sich zurücknehmen, ein neu gestarteter bleibt', () => {
  t.starteTimer(r, { nr: 0, b, timer: 2 }, 'jus', 1000);
  const zurueck = t.beendeTimer('a:0');
  assert.equal(t.hatTimer(), false);
  zurueck();
  assert.equal(t.findeTimer('a:0').ende, 121000);
  zurueck();
  assert.equal(t.timerListe().length, 1, 'nicht doppelt');
  t.beendeTimer('a:0');
});

test('ablageZeit: Rest zweistellig, danach die Zeit seit dem Ablauf', () => {
  const x = { ende: 3600000 };
  assert.deepEqual([0, 1000, 3090000, 3600000, 3672900].map((jetzt) => t.ablageZeit(x, jetzt)), ['1:00:00', '59:59', '08:30', '+0:00', '+1:12']);
});

