// Was am Tablet und am Telefon weicht, wenn der Platz nicht reicht.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { waehleRang, waehleTelefon, waehleQuer, schrittAmGriff, mussEinpassen, MINDESTHOEHE } = await import('../js/modell/rangfolge.js');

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
  assert.deepEqual(knapp, { satz: 40, eng: 3, rechts: false, passt: false });
  assert.deepEqual(waehleQuer((w) => w.satz === 48), { satz: 48, eng: 0, rechts: false, passt: true });
  assert.deepEqual(waehleQuer(() => false, [1]), { satz: 40, eng: 1, rechts: false, passt: false }, 'beim Ziehen bleibt die Engstufe');
});

test('Quer: „Noch nicht fertig" rückt in die rechte Spalte, bevor Restzeit und Wechselblock weichen', () => {
  const versucht = [];
  waehleQuer((w) => { versucht.push(`${w.eng}${w.rechts ? ' rechts' : ''}`); return false; }, undefined, true);
  assert.deepEqual(versucht.slice(2), ['0', '1', '1 rechts', '2 rechts', '3 rechts']);
});

test('Telefon: Wechselblock, Kopf, Fließzeile, Satz 30 px, engere Abstände, zuletzt „Rest lesen"', () => {
  const versucht = [];
  const knapp = waehleTelefon((stufe) => { versucht.push(stufe); return false; });
  assert.deepEqual(versucht, [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(knapp, { stufe: 5, passt: false, seite: false });
  assert.deepEqual(waehleTelefon(() => true), { stufe: 0, passt: true, seite: false });
  assert.deepEqual(waehleTelefon((stufe) => stufe >= 2), { stufe: 2, passt: true, seite: false });
});

test('Telefon, niedriges Fenster: gleich die knappen Stufen, sonst rollt die ganze Seite', () => {
  const versucht = [];
  const knapp = waehleTelefon((stufe) => { versucht.push(stufe); return false; }, true);
  assert.deepEqual(versucht, [4, 5]);
  assert.deepEqual(knapp, { stufe: 5, passt: false, seite: true });
  assert.deepEqual(waehleTelefon(() => true, true), { stufe: 4, passt: true, seite: false });
});

test('Balkengriff: kleine Bewegung bleibt beim Schritt, die Enden sind fest', () => {
  assert.equal(schrittAmGriff(3, 0.04, 9), 3);
  assert.equal(schrittAmGriff(3, 0.12, 9), 4);
  assert.equal(schrittAmGriff(3, -0.9, 9), 0);
  assert.equal(schrittAmGriff(3, 0.9, 9), 8);
});

test('Telefon: Bleibt der Karte zu wenig Höhe, rollt die ganze Seite statt „Rest lesen" ohne Text', () => {
  assert.deepEqual(waehleTelefon(() => false, false, () => 0), { stufe: 5, passt: false, seite: true });
  assert.equal(waehleTelefon(() => false, false, () => MINDESTHOEHE - 1).seite, true);
  assert.equal(waehleTelefon(() => false, false, () => MINDESTHOEHE).seite, false);
  assert.equal(waehleTelefon(() => true, false, () => 40).seite, false, 'eine kurze Karte, die passt, bleibt');
});

test('Neu eingepasst wird, wenn sich Karte oder Inhalt ändern, nicht aber, wenn die ganze Seite rollt', () => {
  const da = { breite: 390, niedrig: false, seite: false, karte: 300, inhalt: 300 };
  assert.equal(mussEinpassen(null, da), true);
  assert.equal(mussEinpassen(da, { ...da }), false);
  assert.equal(mussEinpassen(da, { ...da, karte: 274 }), true, 'die Zeile darüber wurde höher');
  assert.equal(mussEinpassen(da, { ...da, inhalt: 340 }), true);
  const seite = { ...da, seite: true };
  assert.equal(mussEinpassen(seite, { ...seite, karte: 200 }), false, 'Safari fährt seine Leisten aus');
  assert.equal(mussEinpassen(seite, { ...seite, breite: 844 }), true);
  assert.equal(mussEinpassen(seite, { ...seite, niedrig: true }), true);
});
