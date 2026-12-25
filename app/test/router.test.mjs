// Router mit nachgebautem Verlauf: Zurück, Ersetzen, Verlassen und der Bereich.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';
import { baueVerlauf } from './verlauf.mjs';

const verlauf = baueVerlauf('');
const router = await import('../js/kern/router.js');

const start = { bereich: 'haus', titel: () => 'Start' };
const liste = { bereich: (id) => (id ? null : 'liste'), titel: () => 'Liste' };
const blatt = { titel: (n) => `Blatt ${n}` };
let neu = 0;
window.addEventListener('neuzeichnen', () => { neu++; });
router.richteRoutenEin({
  bereiche: [{ id: 'haus', adresse: '#/' }, { id: 'liste', adresse: '#/liste' }],
  standard: [start, []],
  routen: new Map([
    ['liste', ([id]) => [liste, id ? [id] : []]],
    ['blatt', ([n]) => (n ? [blatt, [n]] : null)]
  ])
});

/** Wie die Bühne: nach jedem Wechsel den Eintrag beschriften. */
const gehe = (hash) => { router.gehe(hash); return router.erfasse(); };

test('finde: Unbekanntes wird zur Startseite und berichtigt', () => {
  assert.deepEqual(router.finde(''), [start, []]);
  assert.deepEqual(router.finde('#/nix'), [start, [], '#/']);
  assert.deepEqual(router.finde('#/blatt'), [start, [], '#/']);
  assert.equal(router.nameVon('#/blatt/7'), 'Blatt 7');
});

test('Bereich: die Ansicht nennt ihn, sonst bleibt der bisherige', () => {
  assert.equal(router.bereichVon('#/liste', 'haus'), 'liste');
  assert.equal(router.bereichVon('#/liste/a', 'haus'), 'haus');
  assert.equal(router.bereichVon('#/blatt/1', 'liste'), 'liste');
  assert.equal(router.bereichVon('#/blatt/1'), 'haus', 'ohne Merker der erste');
});

test('erfasse, zurueck, ersetze, verlasse', () => {
  assert.deepEqual(router.erfasse(), { i: 0, hash: '', bereich: 'haus', neu: true });
  assert.equal(router.woher(), null);
  assert.equal(gehe('#/liste').bereich, 'liste');
  const eintrag = gehe('#/blatt/1');
  assert.equal(eintrag.i, 2);
  assert.equal(eintrag.bereich, 'liste');
  assert.equal(router.woher(), '#/liste');

  router.ersetze('#/blatt/2');
  assert.equal(neu, 1);
  assert.equal(location.hash, '#/blatt/2');
  assert.equal(verlauf.anzahl(), 3, 'kein neuer Eintrag');
  assert.equal(router.woher(), '#/liste');

  router.verlasse('#/liste');
  assert.equal(verlauf.stelle(), 1, 'war schon der vorige Eintrag: zurück');
  assert.equal(location.hash, '#/liste');

  gehe('#/blatt/3');
  router.verlasse('#/');
  assert.equal(location.hash, '#/', 'anderes Ziel: Seite getauscht');
  assert.equal(verlauf.stelle(), 2);
});

test('zurueck: ein Doppeltipp geht nur einen Schritt; am Anfang zur Elternseite', () => {
  router.zurueck('#/liste');
  assert.equal(verlauf.stelle(), 1);
  verlauf.melde('popstate');
  router.zurueck('#/liste');
  assert.equal(verlauf.stelle(), 0);
  verlauf.melde('popstate');
  router.zurueck('#/liste');
  assert.equal(location.hash, '#/liste');
  assert.equal(verlauf.stelle(), 0);
});
