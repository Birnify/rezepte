// Dauerhafter Speicher: einmal je Start gefragt, und nichts daran kann stören.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';
import { fenster } from './fenster.mjs';

let zaehler = 0;
/** Ein frischer Start der App in einem Browser mit diesem `storage`; bittet zweimal. */
async function bitte(storage) {
  const vorher = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { storage } });
  try {
    const { bitteUmDauerspeicher } = await fenster(`d${++zaehler}`, 'dienste/dauerspeicher.js');
    await bitteUmDauerspeicher();
    await bitteUmDauerspeicher();
  } finally {
    if (vorher) Object.defineProperty(globalThis, 'navigator', vorher); else delete globalThis.navigator;
  }
}

test('fragt einmal je Start, aber nicht, wenn der Speicher schon dauerhaft ist', async () => {
  let gefragt = 0;
  const persist = async () => { gefragt++; return false; };
  await bitte({ persist, persisted: async () => false });
  assert.equal(gefragt, 1);
  await bitte({ persist });
  assert.equal(gefragt, 2);
  await bitte({ persist, persisted: async () => true });
  assert.equal(gefragt, 2);
});

test('ohne die Funktion oder mit Fehler geschieht nichts', async () => {
  await bitte(undefined);
  await bitte({});
  await bitte({ persist: () => { throw new Error('nein'); } });
  await bitte({ persist: async () => { throw new Error('nein'); } });
});
