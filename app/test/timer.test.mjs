// Timer-Modell.
import test from 'node:test';
import assert from 'node:assert/strict';
import { speicher, probeRezept } from './umgebung.mjs';

const { daten, setzePortionen } = await import('../js/modell/rezepte.js');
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

test('Ablage: Abgelaufene, der des Schritts, die übrigen nach Restzeit', () => {
  const start = (nr, minuten) => t.starteTimer(r, { nr, b, timer: minuten }, 'jus', 0);
  start(0, 40); start(1, 5); start(2, 20); start(3, 1); start(4, 2);
  const nummern = (liste) => liste.map((x) => x.nr);
  const a = t.timerAblage('a', 2, 3 * 60000);
  assert.deepEqual(nummern(a.abgelaufen), [3, 4], 'am längsten abgelaufen zuerst');
  assert.equal(a.eigener.nr, 2);
  assert.deepEqual(nummern(a.uebrige), [1, 0]);
  const b2 = t.timerAblage('a', 3, 3 * 60000);
  assert.equal(b2.eigener, null, 'abgelaufen steht er oben');
  assert.deepEqual(nummern(b2.uebrige), [1, 2, 0]);
  assert.equal(t.timerAblage('anderes', 2, 0).eigener, null);
  for (let nr = 0; nr < 5; nr++) t.beendeTimer(`a:${nr}`);
});

test('ablageZeit: Rest zweistellig, danach die Zeit seit dem Ablauf', () => {
  const x = { ende: 3600000 };
  assert.deepEqual([0, 1000, 3090000, 3600000, 3672900].map((jetzt) => t.ablageZeit(x, jetzt)), ['1:00:00', '59:59', '08:30', '+0:00', '+1:12']);
});

test('timerZeile: Satz des Schritts mit umgerechneten Mengen, sonst der Name des anderen Gerichts', () => {
  const s = { id: 's', titel: 'Sellerie mit Butter', kurztitel: 'Sellerie', portionen: 2, bausteine: [
    { id: 'x', name: 'X', zutaten: [{ name: 'Butter', menge: 20, einheit: 'g' }], schritte: [{ text: 'Vor' }, { text: '**20 g** Butter bei **180 °C** schmelzen.' }] }] };
  daten.rezepte = [r, s];
  assert.equal(t.timerZeile({ rezept: 's', nr: 1 }, 's'), '20 g Butter bei 180 °C schmelzen.');
  setzePortionen(s, 4);
  assert.equal(t.timerZeile({ rezept: 's', nr: 1 }, 's'), '40 g Butter bei 180 °C schmelzen.');
  assert.equal(t.timerZeile({ rezept: 's', nr: 1 }, 'a'), 'Sellerie');
  assert.equal(t.timerZeile({ rezept: 's', nr: 9 }, 's'), '');
});
