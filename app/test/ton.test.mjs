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
  assert.deepEqual([ton.tonGesperrt(), gemeldet], [false, 2], 'der Tipp und der Wechsel');
  gebaut[0].setze('interrupted');
  assert.deepEqual([ton.tonGesperrt(), gemeldet], [true, 3]);
  ton.tonFreigeben();
  assert.deepEqual([ton.tonGesperrt(), gebaut.length], [false, 1]);
  gebaut[0].setze('closed');
  ton.tonFreigeben();
  assert.deepEqual([ton.tonGesperrt(), gebaut.length], [false, 2]);
});

test('geht der Ton nicht frei, weicht die Ton-Zeile dem „Ton aus"; beim Wiederkommen gilt es neu', () => {
  geht = false;
  gebaut.at(-1).setze('suspended');
  assert.equal(ton.tonGesperrt(), true);
  ton.tonFreigeben();
  assert.equal(ton.tonGesperrt(), false);
  horcher.visibilitychange();
  assert.equal(ton.tonGesperrt(), true);
});

test('das Ende eines Wischens gibt nichts frei: Die Ton-Zeile bleibt, bis wirklich getippt ist', () => {
  horcher.visibilitychange();
  const vorher = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { userActivation: { isActive: false } }, configurable: true });
  ton.tonFreigeben();
  assert.equal(ton.tonGesperrt(), true, 'gewischt');
  Object.defineProperty(globalThis, 'navigator', { value: { userActivation: { isActive: true } }, configurable: true });
  ton.tonFreigeben();
  assert.equal(ton.tonGesperrt(), false, 'getippt');
  if (vorher) Object.defineProperty(globalThis, 'navigator', vorher); else delete globalThis.navigator;
  horcher.visibilitychange();
});

test('nach der Rückkehr läuft der Ton ohne Tipp weiter, wenn der Browser es zulässt', () => {
  geht = true;
  gebaut.at(-1).setze('interrupted');
  document.visibilityState = 'hidden';
  horcher.visibilitychange();
  assert.equal(ton.tonGesperrt(), true, 'verdeckt wird nichts versucht');
  document.visibilityState = 'visible';
  horcher.visibilitychange();
  assert.equal(ton.tonGesperrt(), false);
});

test('Konstruktor oder resume wirft, oder resume liefert kein Promise: Ein Tipp, und die Ton-Zeile weicht', () => {
  const [Vorher, daVor] = [window.AudioContext, gebaut.at(-1).state];
  const { resume } = Kontext.prototype;
  const pruefe = (was) => {
    gebaut.at(-1).setze('closed');
    assert.equal(ton.tonGesperrt(), true, was);
    let gemeldet = 0;
    ton.beiTonwechsel(() => { gemeldet++; });
    ton.tonFreigeben();
    assert.deepEqual([ton.tonGesperrt(), gemeldet], [false, 1], was);
    horcher.visibilitychange();
    ton.tonFreigeben();
    assert.equal(ton.tonGesperrt(), false, `${was}, nach der Rückkehr`);
  };
  try {
    window.AudioContext = class { constructor() { throw new Error('kein Ton'); } };
    pruefe('Konstruktor wirft');
    window.AudioContext = Kontext;
    Kontext.prototype.resume = () => { throw new Error('kein Ton'); };
    pruefe('resume wirft');
    Kontext.prototype.resume = () => undefined;
    pruefe('resume liefert nichts');
  } finally { Object.assign(window, { AudioContext: Vorher }); Kontext.prototype.resume = resume; gebaut.at(-1).setze(daVor); }
});

test('Wiedergabe nur während des Läutens; ohne diese Funktion, ohne Ton und ohne Vibration stört nichts', () => {
  const vorher = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const setze = (value) => Object.defineProperty(globalThis, 'navigator', { configurable: true, value });
  try {
    const gesetzt = [];
    setze({ audioSession: { set type(x) { gesetzt.push(x); } } });
    gebaut.at(-1).setze('suspended');
    ton.tonRuhe();
    ton.ton();
    ton.ton();
    ton.tonRuhe();
    ton.tonRuhe();
    assert.deepEqual(gesetzt, ['playback', 'auto']);
    setze({});
    delete window.AudioContext;
    ton.ton();
    ton.tonRuhe();
    ton.tonFreigeben();
    assert.equal(ton.tonGesperrt(), false);
  } finally { if (vorher) Object.defineProperty(globalThis, 'navigator', vorher); else delete globalThis.navigator; }
});
