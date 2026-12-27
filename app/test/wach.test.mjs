// Bildschirm wach halten: eine Sperre, ohne Lücke, neu nach jedem Entzug; und die Auskunft, ob das Gerät es kann.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const sperren = [];
const horcher = {};
let antwort = 'ja'; // oder 'nein'
let gefragt = 0;
const wakeLock = {
  async request() {
    gefragt++;
    if (antwort === 'nein') throw new Error('NotAllowedError');
    const s = { offen: true, melde: null, addEventListener: (_, tun) => { s.melde = tun; }, release() { s.offen = false; setTimeout(() => s.melde?.()); } };
    sperren.push(s);
    return s;
  }
};
globalThis.document = { visibilityState: 'visible', addEventListener: (art, tun) => { horcher[art] = tun; } };
const geraet = {};
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: geraet });
const { halteWach, haeltNichtWach, beiWachwechsel } = await import('../js/dienste/wach.js');
const { geraetName } = await import('../js/dienste/geraet.js');
const offene = () => sperren.filter((s) => s.offen).length;
const ruhe = () => new Promise((fertig) => { setTimeout(fertig, 5); });
let gemeldet = 0;
beiWachwechsel(() => { gemeldet++; });

test('ohne Wake Lock: Das Gerät hält nicht wach, und nichts wirft', async () => {
  halteWach(true);
  horcher.visibilitychange();
  await ruhe();
  assert.equal(haeltNichtWach(), true);
  halteWach(false);
  geraet.wakeLock = wakeLock;
  assert.equal(haeltNichtWach(), false);
});

test('mehrfaches Anfordern hält eine Sperre', async () => {
  halteWach(true);
  halteWach(true);
  await ruhe();
  halteWach(true);
  await ruhe();
  assert.equal(sperren.length, 1);
});

test('kurz nicht und gleich wieder: Der Bildschirm bleibt wach', async () => {
  halteWach(false);
  halteWach(true);
  await ruhe();
  assert.equal(offene(), 1);
});

test('nicht mehr nötig, bevor die Sperre da ist: Sie wird gleich wieder frei', async () => {
  halteWach(false);
  await ruhe();
  halteWach(true);
  halteWach(false);
  await ruhe();
  assert.equal(offene(), 0);
});

test('entzogen: beim nächsten Takt oder beim Zurückkehren neu, aber nur, wenn noch nötig', async () => {
  halteWach(true);
  await ruhe();
  sperren.at(-1).release(); // das System nimmt sie weg
  await ruhe();
  assert.equal(offene(), 0);
  halteWach(true);
  await ruhe();
  assert.equal(offene(), 1);
  sperren.at(-1).release();
  document.visibilityState = 'hidden';
  await ruhe();
  const vorher = gefragt;
  halteWach(true);
  await ruhe();
  assert.equal(gefragt, vorher, 'verdeckt wird nicht gefragt');
  document.visibilityState = 'visible';
  horcher.visibilitychange();
  await ruhe();
  assert.equal(offene(), 1);
  halteWach(false);
  horcher.visibilitychange();
  await ruhe();
  assert.equal(offene(), 0);
});

test('abgelehnt: Die App sagt es, fragt nicht in jedem Takt und beim nächsten Tipp wieder', async () => {
  antwort = 'nein';
  gemeldet = 0;
  gefragt = 0;
  geraet.userActivation = { hasBeenActive: false };
  halteWach(true);
  await ruhe();
  assert.deepEqual([haeltNichtWach(), gemeldet], [false, 0], 'noch nie getippt: Das sagt nichts über das Gerät');
  geraet.userActivation.hasBeenActive = true;
  for (let i = 0; i < 5; i++) { halteWach(true); await ruhe(); }
  assert.equal(gefragt, 1);
  horcher.click();
  await ruhe();
  assert.deepEqual([haeltNichtWach(), gemeldet, gefragt], [true, 1, 2]);
  antwort = 'ja';
  horcher.click();
  await ruhe();
  assert.deepEqual([haeltNichtWach(), gemeldet, offene()], [false, 2, 1]);
  halteWach(false);
});

test('Name des Geräts', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
  assert.deepEqual([{ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)' }, { userAgent: mac, maxTouchPoints: 5 }, { userAgent: mac }, {}].map((x) => geraetName(x)),
    ['iPhone', 'iPad', 'Gerät', 'Gerät']);
});
