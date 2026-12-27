// Meldungen: eine zur Zeit, ohne Zeitgrenze, bis man handelt.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { neueMeldung, gilt, neueHandlung } = await import('../js/kern/meldung.js');
const T = 1_000_000;
const hier = { ort: '#/plan', stand: 3 };

test('Eine Meldung bleibt ohne Zeitgrenze, solange nichts geschieht', () => {
  const m = neueMeldung({ text: 'x' }, hier, T);
  assert.equal(gilt(m, hier, T + 86400000), m);
  assert.equal(gilt(null, hier, T), null);
});

test('Seitenwechsel oder eine Änderung beenden sie', () => {
  const m = neueMeldung({ text: 'x' }, hier, T);
  assert.equal(gilt(m, { ...hier, ort: '#/' }, T + 5000), null);
  assert.equal(gilt(m, { ...hier, stand: 4 }, T + 5000), null);
});

test('Was zur auslösenden Handlung gehört, beendet sie nicht; danach gilt der neue Ort', () => {
  const m = neueMeldung({ text: 'x' }, hier, T);
  const weiter = gilt(m, { ort: '#/', stand: 5 }, T + 500);
  assert.deepEqual([weiter.text, weiter.ort, weiter.stand, weiter.um], ['x', '#/', 5, T]);
  assert.equal(gilt(weiter, { ort: '#/', stand: 5 }, T + 60000), weiter);
});

test('`nurHier` geht nie auf eine andere Seite mit', () => {
  const m = neueMeldung({ text: 'x' }, { ...hier, nurHier: true }, T);
  assert.equal(gilt(m, { ...hier, ort: '#/' }, T + 100), null);
  assert.ok(gilt(m, { ...hier, stand: 4 }, T + 100));
});

test('Ein angetippter Reiter gleich danach beendet sie; ohne Wechsel bleibt sie stehen', () => {
  const m = neueHandlung(neueMeldung({ text: 'x' }, hier, T));
  assert.equal(gilt(m, hier, T + 60000), m);
  assert.equal(gilt(m, { ...hier, ort: '#/einkauf' }, T + 400), null);
  assert.equal(neueHandlung(null), null);
});

test('Sie geht nur einmal mit: Ein zweiter Seitenwechsel (Zurückwischen) gehört nicht mehr zur Handlung', () => {
  const m = gilt(neueMeldung({ text: 'x' }, hier, T), { ...hier, ort: '#/' }, T + 200);
  assert.equal(gilt(m, hier, T + 900), null);
});
