// Gespeicherter Stand und seine Migration.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { ausText: lies } = await import('../js/kern/zustand.js');
const { z, FORM } = await import('../js/modell/stand.js');
const ausText = (text, beiDefekt) => lies(text, FORM, beiDefekt);

test('leerer oder unlesbarer Speicher ergibt den leeren Stand', () => {
  for (const text of [null, '', 'kein json']) assert.deepEqual(ausText(text).plan, []);
  assert.deepEqual(Object.keys(z), ['portionen', 'plan', 'erledigt', 'einkauf', 'bereit', 'kochen', 'timer', 'sicherung', 'laeuten', 'ofen', 'vonMir', 'auslaufend']);
});

test('Unlesbares geht zum Sichern, Lesbares und Leeres nicht', () => {
  const gesichert = [];
  const sichere = (t) => gesichert.push(t);
  for (const text of [null, '', '{}', '{"plan":[]}']) ausText(text, sichere);
  assert.deepEqual(gesichert, []);
  for (const text of ['kaputt', '{"plan":7}']) assert.deepEqual(ausText(text, sichere).plan, []);
  assert.deepEqual(gesichert, ['kaputt', '{"plan":7}']);
});

test('Migration: Termin und Vorauswahl werden Plan-Einträge, ohne Doppelte', () => {
  const stand = ausText(JSON.stringify({ termin: { rezept: 'a', datum: '2099-01-02' }, planRezept: 'a' }));
  assert.deepEqual(stand.plan, [{ rezept: 'a', datum: '2099-01-02', zeit: '19:00', tage: {} }]);
  assert.ok(!('termin' in stand) && !('planRezept' in stand));
});

test('neue Felder werden ergänzt, vorhandene bleiben', () => {
  const stand = ausText(JSON.stringify({ portionen: { a: 4 } }));
  assert.equal(stand.portionen.a, 4);
  assert.deepEqual(stand.timer, []);
});

test('Migration: der gemerkte Einzel-Einkauf entfällt, der Kochstand hängt an der Bausteinliste', () => {
  const stand = ausText(JSON.stringify({ einkaufRezept: 'weg', kochen: { a: { schluessel: 'jus,teig', i: 4 } } }));
  assert.ok(!('einkaufRezept' in stand));
  assert.deepEqual(stand.kochen.a, { 'jus,teig': { i: 4 } });
});

test('Voller Speicher: `speichern` liefert false und meldet es an einer Stelle; `ersetze` meldet selbst', async () => {
  const { oeffneSpeicher, beiVollemSpeicher } = await import('../js/kern/zustand.js');
  const { setItem } = localStorage;
  const s = oeffneSpeicher('voll', { format: 1, leer: { a: [] }, schritte: [] });
  let gemeldet = 0;
  beiVollemSpeicher(() => { gemeldet += 1; });
  try {
    assert.equal(s.speichern(), true);
    assert.equal(gemeldet, 0);
    localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
    s.z.a.push(1);
    assert.equal(s.speichern(), false);
    assert.equal(gemeldet, 1);
    assert.deepEqual(s.z.a, [1], 'gekocht wird weiter');
    assert.equal(s.ersetze({ a: [2] }), false);
    assert.equal(gemeldet, 1);
  } finally {
    localStorage.setItem = setItem;
    beiVollemSpeicher(() => {});
  }
});
