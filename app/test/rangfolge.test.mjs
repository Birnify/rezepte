// Was am Tablet weicht, wenn der Platz nicht reicht.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { waehleRang, waehleTelefon, waehleQuer, schrittAmGriff } = await import('../js/modell/rangfolge.js');

test('passt alles, bleibt alles stehen', () => {
  assert.deepEqual(waehleRang({ zutaten: 3 }, () => true), { satz: 56, weg: 0, zutaten: 3, passt: true });
});

test('erst weicht alles andere, dann wird der Satz kleiner; Platz, der dann übrig ist, wird genutzt', () => {
  const versucht = [];
  const wahl = waehleRang({ zutaten: 3 }, (w) => { versucht.push(`${w.satz}/${w.weg}`); return w.satz === 48 && w.weg >= 1; });
  assert.deepEqual(versucht, ['56/0', '56/1', '56/2', '56/3', '56/4', '48/0', '48/1']);
  assert.deepEqual(wahl, { satz: 48, weg: 1, zutaten: 3, passt: true });
});

test('zuletzt werden Zutaten ausgelassen, mindestens drei bleiben', () => {
  assert.deepEqual(waehleRang({ zutaten: 7 }, (w) => w.zutaten <= 5), { satz: 40, weg: 4, zutaten: 5, passt: true });
  assert.deepEqual(waehleRang({ zutaten: 7 }, () => false), { satz: 40, weg: 4, zutaten: 3, passt: false });
  assert.deepEqual(waehleRang({ zutaten: 2 }, () => false), { satz: 40, weg: 4, zutaten: 2, passt: false });
});

test('nur die Ablage, ohne Satz', () => {
  assert.deepEqual(waehleRang({ saetze: [null], zutaten: 0 }, (w) => w.weg === 3), { satz: null, weg: 3, zutaten: 0, passt: true });
});

test('Quer: erst wird der Satz kleiner, dann rückt der Rest zusammen, zuletzt weichen Restzeit und Wechselblock', () => {
  const versucht = [];
  const knapp = waehleQuer((w) => { versucht.push(`${w.satz}/${w.eng}`); return false; });
  assert.deepEqual(versucht, ['56/0', '48/0', '40/0', '40/1', '40/2', '40/3']);
  assert.deepEqual(knapp, { satz: 40, eng: 3, passt: false });
  assert.deepEqual(waehleQuer((w) => w.satz === 48), { satz: 48, eng: 0, passt: true });
  assert.deepEqual(waehleQuer(() => false, [1]), { satz: 40, eng: 1, passt: false }, 'beim Ziehen bleibt die Engstufe');
});

test('Telefon: erst kleinere Schrift, dann die Zutaten eingeklappt, zuletzt rollen', () => {
  const versucht = [];
  const knapp = waehleTelefon((w) => { versucht.push(`${w.satz}${w.zu ? 'zu' : ''}`); return false; });
  assert.deepEqual(versucht, ['34', '30', '34zu', '30zu']);
  assert.deepEqual(knapp, { satz: 30, zu: true, passt: false });
  assert.deepEqual(waehleTelefon((w) => w.satz === 30), { satz: 30, zu: false, passt: true });
});

test('Balkengriff: kleine Bewegung bleibt beim Schritt, die Enden sind fest', () => {
  assert.equal(schrittAmGriff(3, 0.04, 9), 3);
  assert.equal(schrittAmGriff(3, 0.12, 9), 4);
  assert.equal(schrittAmGriff(3, -0.9, 9), 0);
  assert.equal(schrittAmGriff(3, 0.9, 9), 8);
});
