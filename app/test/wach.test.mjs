// Bildschirm wach halten: ohne Lücke von Bereitstellen in den Kochmodus, und nie über die Kochseiten hinaus.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const sperren = [];
let sichtbarkeit = () => {};
globalThis.document = { visibilityState: 'visible', addEventListener: (_, tun) => { sichtbarkeit = tun; } };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { wakeLock: {
  async request() {
    const s = { offen: true, melde: null, addEventListener: (_, tun) => { s.melde = tun; }, release() { s.offen = false; setTimeout(() => s.melde?.()); } };
    sperren.push(s);
    return s;
  }
} } });
const { wachhalten, wachBeenden } = await import('../js/dienste/wach.js');
const offene = () => sperren.filter((s) => s.offen).length;
const ruhe = () => new Promise((fertig) => { setTimeout(fertig, 5); });

test('mehrfaches Anfordern hält eine Sperre', async () => {
  wachhalten();
  wachhalten();
  await ruhe();
  await wachhalten();
  assert.equal(sperren.length, 1);
});

test('nächste Kochseite: verlassen und gleich wieder anfordern lässt den Bildschirm wach', async () => {
  wachBeenden();
  wachhalten();
  await ruhe();
  assert.equal(offene(), 1);
});

test('verlassen, bevor die Sperre da ist: Sie wird gleich wieder frei', async () => {
  wachBeenden();
  await ruhe();
  wachhalten();
  wachBeenden();
  await ruhe();
  assert.equal(offene(), 0);
});

test('nach dem Zurückkehren in die App neu, aber nur auf einer Kochseite', async () => {
  await wachhalten();
  sperren.at(-1).release(); // das System gibt sie beim Verdecken frei
  await ruhe();
  sichtbarkeit();
  await ruhe();
  assert.equal(offene(), 1);
  wachBeenden();
  sichtbarkeit();
  await ruhe();
  assert.equal(offene(), 0);
});
