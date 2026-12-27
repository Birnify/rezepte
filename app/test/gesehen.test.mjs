// „Rest lesen": Wann gilt eine Karte als gelesen, und was ist bis dahin gesperrt?
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { neuerLeser, erstLesen, neueSperre } = await import('../js/modell/gesehen.js');

const karte = (mehr = {}) => ({ karte: { key: 'r/a/s01', satz: 'Backen.', hinweise: ['Goldbraun.'], ...mehr } });
const pause = (satz, mehr = {}) => ({ karte: null, pause: { satz, dann: null, zurueckgestellt: [], laeuft: [], ...mehr } });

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
  assert.equal(leser.zeige(pause('Weiter in 9:59.', { laeuft: [{ satz: 'Teig ruhen lassen.', hinweise: [] }] })), true);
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
  assert.deepEqual(['jetztMachen', 'laenger', 'timerStarten', 'timerBeenden'].map(erstLesen), [true, true, true, false]);
});

test('„Rest lesen" entfällt, sobald nichts mehr überläuft oder die ganze Seite rollt', () => {
  const leser = neuerLeser();
  leser.zeige(karte());
  const knapp = { passt: false, seite: false };
  assert.equal(leser.misst(knapp), false);
  assert.equal(leser.ungelesen, true);
  assert.equal(leser.misst({ passt: true, seite: false }), true, 'meldet, dass der Knopf eben gewechselt hat');
  assert.deepEqual([leser.ungelesen, leser.gesehen], [false, true]);
  assert.equal(leser.misst(knapp), false);
  assert.equal(leser.ungelesen, false, 'ganz gesehen bleibt gesehen');

  leser.vergiss();
  leser.zeige(karte());
  leser.misst(knapp);
  assert.equal(leser.misst({ passt: false, seite: true }), true);
  assert.deepEqual([leser.ungelesen, leser.gesehen], [false, false]);
  leser.misst(knapp);
  assert.equal(leser.sah(), true);
  assert.equal(leser.sah(), false, 'nur einmal');
});

test('nach dem Lesen ist nur gesperrt, was erst danach geht; „Ton aus", „Timer beenden" und „Zurück" nicht', () => {
  const sperre = neueSperre(1000);
  sperre.nachLesen(5000);
  assert.deepEqual([sperre.rest(5400, true), sperre.rest(5400)], [600, 0]);
  sperre.alles(5200);
  assert.deepEqual([sperre.rest(5400, true), sperre.rest(5400)], [800, 800]);
  assert.deepEqual([sperre.rest(6200, true), sperre.rest(6200)], [0, 0]);
});

test('Tippsperre: wird die Uhr zurückgestellt, gilt die Sperre nicht weiter', () => {
  const sperre = neueSperre(1000);
  sperre.alles(10000);
  assert.equal(sperre.rest(10000 - 3600000), 0);
  assert.equal(sperre.rest(10400), 600);
  assert.equal(sperre.rest(11000), 0);
});

test('in der Pause zählt ein neuer laufender Schritt als neuer Text', () => {
  const leser = neuerLeser();
  const laeuft = (satz) => ({ laeuft: [{ satz, hinweise: [] }] });
  leser.zeige(pause('Weiter in 9:59.', laeuft('Köcheln.')));
  leser.sah();
  assert.equal(leser.zeige(pause('Weiter in 9:58.', laeuft('Köcheln.'))), false);
  assert.equal(leser.zeige(pause('Weiter in 9:57.', laeuft('Köcheln, dabei rühren.'))), true);
});
