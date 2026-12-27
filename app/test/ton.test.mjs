// Ton: gesperrt ist, was der Browser wirklich angehalten hat; ein vergeblicher Versuch hält „Ton aus" nicht verdeckt.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const horcher = {};
globalThis.document = { visibilityState: 'visible', addEventListener: (art, tun) => { horcher[art] = tun; } };
let gebaut = [];
let geht = true;
class Kontext {
  constructor() { this.state = 'suspended'; gebaut.push(this); }
  setze(state) { this.state = state; this.onstatechange?.(); }
  async resume() { if (geht) this.setze('running'); }
}
globalThis.window = {};
const ton = await import('../js/dienste/ton.js');

test('ohne Tonausgabe im Browser ist nichts gesperrt', () => assert.equal(ton.tonGesperrt(), false));

test('gesperrt bis zum ersten Tipp, nach Sperre oder Anruf wieder; ein geschlossener wird neu angelegt', () => {
  window.AudioContext = Kontext;
  let gemeldet = 0;
  ton.beiTonwechsel(() => { gemeldet++; });
  assert.equal(ton.tonGesperrt(), true);
  ton.tonFreigeben();
  assert.deepEqual([ton.tonGesperrt(), gemeldet], [false, 1]);
  gebaut[0].setze('interrupted');
  assert.deepEqual([ton.tonGesperrt(), gemeldet], [true, 2]);
  ton.tonFreigeben();
  assert.deepEqual([ton.tonGesperrt(), gebaut.length], [false, 1]);
  gebaut[0].setze('closed');
  ton.tonFreigeben();
  assert.deepEqual([ton.tonGesperrt(), gebaut.length], [false, 2]);
});

test('geht der Ton nicht frei, weicht die Ton-Zeile nach einer Sekunde; beim Wiederkommen gilt es neu', (t) => {
  let danach;
  t.mock.method(globalThis, 'setTimeout', (tun) => { danach = tun; });
  geht = false;
  gebaut.at(-1).setze('suspended');
  ton.tonFreigeben();
  assert.equal(ton.tonGesperrt(), true);
  danach();
  assert.equal(ton.tonGesperrt(), false);
  horcher.visibilitychange();
  assert.equal(ton.tonGesperrt(), true);
  geht = true;
});
