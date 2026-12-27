// „Rest lesen": Wann gilt eine Karte als gelesen, und was ist bis dahin gesperrt?
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { neuerLeser, erstLesen } = await import('../js/modell/gesehen.js');

const karte = (mehr = {}) => ({ karte: { key: 'r/a/s01', satz: 'Backen.', hinweise: ['Goldbraun.'], ...mehr } });
const pause = (satz, mehr = {}) => ({ karte: null, pause: { satz, dann: null, zurueckgestellt: [], ausserdem: [], ...mehr } });

test('eine neue Karte ist ungelesen, dieselbe bleibt gelesen', () => {
  const leser = neuerLeser();
  assert.equal(leser.zeige(karte()), true);
  assert.equal(leser.gesehen, false);
  leser.sah();
  assert.equal(leser.zeige(karte()), false);
  assert.equal(leser.gesehen, true);
  assert.equal(leser.zeige(karte({ key: 'r/a/s02' })), true);
  assert.equal(leser.gesehen, false);
});

test('ein neuer Timer macht die Karte nicht ungelesen, ein neuer Hinweis schon', () => {
  const leser = neuerLeser();
  leser.zeige(karte({ timer: null }));
  leser.sah();
  assert.equal(leser.zeige({ ...karte({ timer: { zustand: 'laeuft' } }), kapseln: [{}], leisten: [{}] }), false);
  assert.equal(leser.gesehen, true);
  assert.equal(leser.zeige(karte({ hinweise: ['Vorher prüfen: weich.', 'Goldbraun.'] })), true);
  assert.equal(leser.gesehen, false);
});

test('in der Pause zählt die laufende Uhr nicht als neuer Text', () => {
  const leser = neuerLeser();
  leser.zeige(pause('Weiter in 12:30.'));
  leser.sah();
  assert.equal(leser.zeige(pause('Weiter in 9:59.')), false);
  assert.equal(leser.gesehen, true);
  assert.equal(leser.zeige(pause('Weiter in 9:59.', { ausserdem: [{ id: 'x' }] })), true);
});

test('nach dem Verlassen wird neu gelesen', () => {
  const leser = neuerLeser();
  leser.zeige(karte());
  leser.sah();
  leser.vergiss();
  assert.equal(leser.zeige(karte()), true);
  assert.equal(leser.gesehen, false);
});

test('gesperrt ist nur, was beginnt oder weiterführt', () => {
  assert.deepEqual(['jetztMachen', 'laenger', 'timerBeenden', 'zuruecknehmen'].map(erstLesen), [true, true, false, false]);
});
