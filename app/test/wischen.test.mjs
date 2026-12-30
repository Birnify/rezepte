// Der Wisch zum Entfernen (ui/wischen.js): zweiter Finger, verlorener Zeiger, und ein Zeichnen mitten in der Geste.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const amFenster = {};
globalThis.window ??= {};
globalThis.window.addEventListener = (art, tun) => { (amFenster[art] ??= []).push(tun); };
globalThis.document ??= {};
globalThis.document.addEventListener ??= () => {};
globalThis.matchMedia = () => ({ matches: true });
const buehne = await import('../js/kern/buehne.js');
const { wischbar } = await import('../js/ui/wischen.js');

class Teil {
  horcher = {}; style = {}; klassen = new Set(); isConnected = true; offsetWidth = 300;
  classList = { add: (k) => this.klassen.add(k), remove: (k) => this.klassen.delete(k) };
  addEventListener(art, tun) { this.horcher[art] = tun; }
  setPointerCapture() {}
}
function zeile() {
  const innen = new Teil();
  const huelle = Object.assign(new Teil(), { querySelector: () => innen, weg: 0, innen });
  wischbar(huelle, () => { huelle.weg += 1; });
  const los = (art, x, mehr = {}) => {
    const e = { isPrimary: true, button: 0, pointerId: 1, clientX: x, clientY: 0, preventDefault() {}, stopPropagation() {}, ...mehr };
    huelle.horcher[art](e);
    if (art === 'pointerup' || art === 'pointercancel') amFenster[art].forEach((tun) => tun(e));
  };
  return { huelle, innen, los };
}
const warte = (ms = 230) => new Promise((fertig) => { setTimeout(fertig, ms); });

test('Ein zweiter Finger auf der Zeile bricht den Wisch ab: kein Fehler, die Zeile steht wieder, nichts ist entfernt', async () => {
  const { huelle, innen, los } = zeile();
  los('pointerdown', 280);
  los('pointermove', 100);
  assert.ok(huelle.klassen.has('offen'));
  los('pointerdown', 20, { isPrimary: false, pointerId: 2 });
  los('pointermove', 60);
  los('pointermove', 30, { pointerId: 2 });
  los('pointerup', 60);
  los('pointerup', 30, { pointerId: 2 });
  await warte();
  assert.deepEqual([huelle.weg, innen.style.transform, [...innen.klassen], [...huelle.klassen]], [0, '', [], []]);
  los('pointerdown', 280);
  los('pointermove', 100);
  los('pointerup', 100);
  assert.equal(huelle.weg, 1, 'der nächste Wisch geht');
});

test('Abbruch durch den Browser, Loslassen neben der Zeile und Seitenwechsel setzen die Zeile zurück', async () => {
  for (const ende of [(x) => x.los('pointercancel', 100), () => amFenster.pointerup.forEach((tun) => tun({ pointerId: 1 })), () => amFenster.hashchange.at(-1)({})]) {
    const x = zeile();
    x.los('pointerdown', 280);
    x.los('pointermove', 100);
    ende(x);
    await warte();
    assert.deepEqual([x.huelle.weg, x.innen.style.transform, [...x.huelle.klassen]], [0, '', []]);
  }
});

test('Vom Aufsetzen bis zum Entfernen wird nicht gezeichnet, danach einmal', async () => {
  const { huelle, los } = zeile();
  const folge = [];
  los('pointerdown', 280);
  buehne.sobaldGezeichnetWird(() => folge.push(`gezeichnet nach ${huelle.weg}`));
  los('pointermove', 100);
  assert.deepEqual(folge, []);
  los('pointerup', 100);
  assert.deepEqual(folge, ['gezeichnet nach 1']);
  // Ein Tipp: Gleich nach dem Klick geht es weiter.
  los('pointerdown', 280);
  buehne.sobaldGezeichnetWird(() => folge.push('nach dem Tipp'));
  los('pointerup', 280);
  assert.equal(folge.length, 1, 'erst der Klick');
  await warte(90);
  assert.deepEqual([folge.length, huelle.weg], [2, 1]);
});
