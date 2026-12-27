// Modell-Funktionen der Rezepte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept } from './umgebung.mjs';

const r = await import('../js/modell/rezepte.js');

test('arbeitVon: Angabe gilt, sonst Schätzung aus Handgriffen und Dabeibleiben auf 5 Minuten, mindestens 5', () => {
  assert.equal(r.arbeitVon({ arbeit: 7, schritte: [] }), 7);
  assert.equal(r.arbeitVon({ schritte: [] }), 5);
  assert.equal(r.arbeitVon({ schritte: Array(6).fill({}) }), 10);
  assert.equal(r.arbeitVon({ schritte: [...Array(6).fill({}), { timer: 30, frei: true }] }), 10, 'Hände frei zählt nicht');
  assert.equal(r.arbeitVon({ schritte: [...Array(6).fill({}), { timer: 30, frei: false }] }), 40, 'Dabeibleiben ist Arbeit');
});

test('Portionen: begrenzt, Backen nur halb, einfach, doppelt', () => {
  const rezept = probeRezept('p');
  assert.equal(r.naechstePortionen(rezept, 1), 3);
  r.setzePortionen(rezept, 1);
  assert.equal(r.naechstePortionen(rezept, -1), 1);
  const kuchen = { ...probeRezept('k'), kategorie: 'Backen' };
  assert.equal(r.naechstePortionen(kuchen, 1), 4);
  assert.equal(r.naechstePortionen(kuchen, -1), 1);
});

test('portionenText: Einzahl und Mehrzahl', async () => {
  const { portionenText } = await import('../js/helfer.js');
  assert.equal(portionenText(1), '1 Portion');
  assert.equal(portionenText(4), '4 Portionen');
  assert.equal(portionenText(0.5), '0,5 Portionen');
});
