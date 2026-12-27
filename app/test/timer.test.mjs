// Timer-Modell.
import test from 'node:test';
import assert from 'node:assert/strict';
import { speicher, probeRezept } from './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const t = await import('../js/modell/timer.js');

const r = probeRezept('a');
daten.rezepte = [r];
const schritt = { key: 'a/jus/s01', timer: 2 };

test('starten, ablaufen, läuten, beenden', () => {
  assert.equal(t.hatTimer(), false);
  t.starteTimer(schritt, 'a~1', 1000);
  assert.ok(speicher['rezepte.zustand'].includes('"a/jus/s01"'));
  const eins = t.findeTimer('a/jus/s01');
  assert.deepEqual(eins, { id: 'a/jus/s01', vorgang: 'a~1', ende: 121000, dauer: 2 });
  assert.equal(t.restSekunden(eins, 1500), 120);
  assert.equal(t.restSekunden(eins, 999999), 0);
  assert.deepEqual([t.abgelaufeneIds(120999), t.abgelaufeneIds(121000)], [[], ['a/jus/s01']]);
  assert.ok(!t.klingelt(120000) && t.klingelt(121000) && !t.klingelt(181000));
  t.beendeTimer('a/jus/s01');
  assert.equal(t.hatTimer(), false);
});

test('uhrText', () => {
  assert.deepEqual([0, 9, 90, 600, 3600, 3723].map(t.uhrText), ['0:00', '0:09', '1:30', '10:00', '1:00:00', '1:02:03']);
});

test('beenden lässt sich zurücknehmen, ein neu gestarteter bleibt', () => {
  t.starteTimer(schritt, 'a~1', 1000);
  const zurueck = t.beendeTimer('a/jus/s01');
  assert.equal(t.hatTimer(), false);
  zurueck();
  assert.equal(t.findeTimer('a/jus/s01').ende, 121000);
  zurueck();
  assert.equal(t.timerListe().length, 1, 'nicht doppelt');
  t.beendeTimer('a/jus/s01');
});

test('ablageZeit: Rest zweistellig, danach die Zeit seit dem Ablauf', () => {
  const x = { ende: 3600000 };
  assert.deepEqual([0, 1000, 3090000, 3600000, 3672900].map((jetzt) => t.ablageZeit(x, jetzt)), ['1:00:00', '59:59', '08:30', '+0:00', '+1:12']);
});


test('Name der Kapsel: Restzeit auf Minuten genau', () => {
  const mitRest = (sekunden) => t.kapselName({ id: 'a/jus/s01', ende: 1000 * sekunden }, 0);
  assert.equal(mitRest(720), 'Jus, noch 12 Minuten');
  assert.equal(mitRest(661), 'Jus, noch 12 Minuten', 'innerhalb der Minute gleich');
  assert.equal(mitRest(20), 'Jus, noch 1 Minute');
  assert.equal(mitRest(3600), 'Jus, noch 1 Stunde');
  assert.equal(mitRest(7500), 'Jus, noch 2 Stunden 5 Minuten');
  assert.equal(mitRest(-5), 'Jus, abgelaufen');
});
