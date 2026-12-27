// Wann auf eine neue Fassung gewechselt wird (Tabelle in konzept-verbesserung.md 11.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { z } = await import('../js/modell/stand.js');
const { sollWechseln, sollPruefen, kochLage, beiUnbekanntemRezept } = await import('../js/modell/fassung.js');
const MIN = 60000;
const ruhig = { imKochablauf: false, kochvorgang: false, timer: false };
const vorn = { ...ruhig, verdeckt: 31 * MIN, reiter: true, blatt: false };

test('Tabelle: Start, Fortsetzen, zweites Fenster', () => {
  const faelle = [
    ['start', ruhig, true],
    ['start', { ...ruhig, kochvorgang: true }, false],
    ['wunsch', ruhig, true],
    ['wunsch', { ...ruhig, kochvorgang: true }, false],
    ['wunsch', { ...ruhig, timer: true }, false],
    ['start', { ...ruhig, timer: true }, false],
    ['start', { ...ruhig, imKochablauf: true }, false],
    ['fortsetzen', vorn, true],
    ['fortsetzen', { ...vorn, verdeckt: 30 * MIN }, false],
    ['fortsetzen', { ...vorn, reiter: false }, false],
    ['fortsetzen', { ...vorn, blatt: true }, false],
    ['fortsetzen', { ...vorn, kochvorgang: true }, false],
    ['fortsetzen', { ...vorn, timer: true }, false],
    ['fremd', ruhig, true],
    ['fremd', { ...ruhig, imKochablauf: true }, false],
    ['fremd', { ...ruhig, kochvorgang: true }, true], // Kochmodus verlassen, Kochvorgang ruht
    ['fremd', { ...ruhig, timer: true }, false]
  ];
  for (const [anlass, lage, soll] of faelle) assert.equal(sollWechseln(anlass, lage), soll, `${anlass} ${JSON.stringify(lage)}`);
});

test('kochLage liest den Stand ohne Rezeptdaten', () => {
  const jetzt = 1_000_000_000;
  const lage = (kochen, timer) => { Object.assign(z, { kochen, timer }); return kochLage(jetzt); };
  assert.deepEqual(lage({}, []), { kochvorgang: false, timer: false });
  assert.equal(lage({ a: { fertig: ['x'], um: jetzt - 60 * MIN } }, []).kochvorgang, true);
  assert.equal(lage({ a: { fertig: [], um: jetzt } }, []).kochvorgang, false, 'auf Schritt 1 ist nichts begonnen');
  assert.equal(lage({ a: { fertig: ['x'], um: jetzt - 25 * 60 * MIN } }, []).kochvorgang, false, 'liegen geblieben');
  assert.equal(lage({ a: { fertig: ['x'] } }, []).kochvorgang, false, 'ohne Zeit');
  assert.equal(lage({}, [{ id: 'a:0', ende: jetzt + 1 }]).timer, true);
  assert.equal(lage({}, [{ id: 'a:0', ende: jetzt - 1000 }]).timer, true, 'läutet');
  assert.equal(lage({}, [{ id: 'a:0', ende: jetzt - 600 * MIN }]).timer, true, 'läutet nach Stunden noch');
  assert.equal(lage({}, [{ id: 'a:0', ende: jetzt - 1000, still: true }]).timer, false, 'Ton aus');
  Object.assign(z, { kochen: {}, timer: [] });
});

test('gefragt wird beim Zurückkehren höchstens stündlich', () => {
  assert.equal(sollPruefen(0, 59 * MIN), false);
  assert.equal(sollPruefen(0, 60 * MIN), true);
});

test('unbekanntes Rezept: erst eine neue Fassung, dann die Meldung', () => {
  assert.equal(beiUnbekanntemRezept({ neue: 'keine', darf: true }), 'fehlt');
  assert.equal(beiUnbekanntemRezept({ neue: 'bereit', darf: true }), 'wechseln');
  assert.equal(beiUnbekanntemRezept({ neue: 'bereit', darf: false }), 'spaeter', 'beim Kochen oder mit Timer wechselt nichts');
  assert.equal(beiUnbekanntemRezept({ neue: 'unterwegs', darf: true }), 'spaeter');
});
