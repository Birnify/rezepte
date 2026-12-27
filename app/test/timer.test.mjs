// Timer-Modell.
import test from 'node:test';
import assert from 'node:assert/strict';
import { speicher, probeRezept } from './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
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
  assert.ok(!t.laeutet(120000) && t.laeutet(121000));
  assert.ok(t.laeutet(121000 + 48 * 3600000), 'ohne Zeitgrenze');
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

test('„Ton aus" stellt alle abgelaufenen stumm, laufende nicht', () => {
  t.starteTimer(schritt, 'a~1', 1000);
  t.starteTimer({ key: 'a/jus/s02', timer: 1 }, 'a~2', 1000);
  t.starteTimer({ key: 'a/jus/s03', timer: 9 }, 'a~1', 1000);
  t.stelleAlleStill(200000);
  assert.deepEqual(['s01', 's02', 's03'].map((x) => !!t.findeTimer(`a/jus/${x}`).still), [true, true, false]);
  assert.equal(t.laeutet(200000), false);
  const vorher = { ...t.findeTimer('a/jus/s01') };
  t.verlaengereTimer('a/jus/s01', 5, 200000);
  t.stelleTimerHer(vorher);
  assert.deepEqual(t.findeTimer('a/jus/s01'), vorher);
  assert.equal(t.timerListe().length, 3);
  ['a/jus/s01', 'a/jus/s02', 'a/jus/s03'].forEach((id) => t.beendeTimer(id));
});

test('ablageZeit: über einer Stunde ohne Sekunden, nach dem Ablauf die Zeit seitdem', () => {
  const nach = (minuten) => t.ablageZeit({ ende: minuten * 60000 }, 0);
  assert.deepEqual([60.1, 134.5, 600, 1080, 1440, -75.5].map(nach), ['1:01 Std.', '2:15 Std.', '10:00 Std.', '18 Std.', '24 Std.', '+1:15 Std.']);
  const x = { ende: 3600000 };
  assert.deepEqual([0, 1000, 3090000, 3600000, 3672900].map((jetzt) => t.ablageZeit(x, jetzt)), ['1:00 Std.', '59:59', '8:30', '+0:00', '+1:12']);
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

const MIN = 60000;
const leer = () => Object.assign(z, { timer: [], kochen: {}, laeuten: {} });

test('Geläutet wird in der ersten Minute dicht, danach alle 10 s; ein zweiter Ablauf läutet wieder dicht', () => {
  leer();
  t.starteTimer(schritt, 'a~1', 0);
  assert.deepEqual([2 * MIN, 3 * MIN - 1, 3 * MIN, 600 * MIN].map((x) => t.laeutAbstand(x)), [2000, 2000, 10000, 10000]);
  t.starteTimer({ key: 'a/jus/s02', timer: 5 }, 'a~1', 0);
  assert.deepEqual([5 * MIN, 6 * MIN].map((x) => t.laeutAbstand(x)), [2000, 10000]);
});

test('Umstellung: Was in der früheren Fassung nach einer Minute verstummt ist, bleibt still; einmal, und nur Altes', () => {
  leer();
  const alt = (n, ende) => ({ id: `a/jus/s0${n}`, vorgang: 'a~1', ende, dauer: 1 });
  z.timer = [alt(1, 0), alt(2, 9.5 * MIN), alt(3, 20 * MIN)];
  t.stelleAlteStill(10 * MIN);
  assert.deepEqual(z.timer.map((x) => !!x.still), [true, false, false], 'der eben abgelaufene läutet weiter');
  t.stelleAlteStill(60 * MIN);
  assert.deepEqual(z.timer.map((x) => !!x.still), [true, false, false], 'ab jetzt endet kein Läuten mehr von selbst');
  leer();
  t.stelleAlteStill(0);
  assert.deepEqual(z.laeuten, {}, 'ohne Timer wird nichts gespeichert');
  t.starteTimer(schritt, 'a~1', 0);
  t.stelleAlteStill(600 * MIN);
  assert.ok(t.laeutet(600 * MIN), 'ein mit dieser Fassung gestarteter läutet nach Stunden noch, auch nach einem Neustart');
});

test('Wachhalten: im Kochablauf immer, sonst für Timer bis 6 Stunden und solange es läutet', () => {
  leer();
  assert.deepEqual([t.sollWachBleiben(true, 0), t.sollWachBleiben(false, 0)], [true, false]);
  const mit = (minuten, jetzt) => { leer(); t.starteTimer({ ...schritt, timer: minuten }, 'a~1', 0); return t.sollWachBleiben(false, jetzt * MIN); };
  assert.deepEqual([mit(360, 0), mit(361, 0), mit(1440, 1430)], [true, false, false], 'es zählt die Dauer, nicht der Rest');
  assert.equal(mit(1440, 1441), true, 'er läutet: Ginge der Bildschirm aus, verstummte er');
  t.stelleAlleStill(1441 * MIN);
  assert.equal(t.sollWachBleiben(false, 1441 * MIN), false);
  t.verlaengereTimer('a/jus/s01', 5, 1441 * MIN);
  assert.equal(t.sollWachBleiben(false, 1442 * MIN), true, 'die 5 Minuten dazu sind kurz');
  z.timer = [{ id: 'gibtsnicht/x/s01', vorgang: null, ende: MIN, dauer: 1 }];
  assert.equal(t.sollWachBleiben(false, 0), true, 'auch ein Timer eines unbekannten Rezepts läutet');
});
