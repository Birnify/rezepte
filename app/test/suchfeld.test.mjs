// Solange im Suchfeld geschrieben wird, trägt `body` die Klasse `tippt`; senkrechtes Ziehen schließt die Tastatur, Wischen nicht.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const klassen = new Set();
const mitHorchern = (mehr) => { const h = {}; return { h, addEventListener: (art, tun) => { h[art] = tun; }, ...mehr }; };
const seite = mitHorchern({});
const feld = mitHorchern({
  closest: () => seite,
  focus() { document.activeElement = feld; feld.h.focus(); },
  blur() { document.activeElement = null; feld.h.blur(); }
});
globalThis.document = mitHorchern({
  activeElement: null,
  querySelector: () => feld,
  body: { classList: { toggle: (k, an) => klassen[an ? 'add' : 'delete'](k) } }
});
const { bindeSuchfeld } = await import('../js/ui/suchfeld.js');
const gerufen = [];
bindeSuchfeld({ beginne: () => gerufen.push('beginne'), escape: () => gerufen.push('escape') });

const finger = (x, y) => ({ touches: [{ clientX: x, clientY: y }] });
const ziehe = (x, y) => { document.h.touchstart(finger(100, 300)); document.h.touchmove(finger(100 + x, 300 + y)); };

test('Der Fokus beginnt die Suche, die Leiste kommt erst nach dem Klick zurück', async () => {
  feld.focus();
  assert.deepEqual([gerufen, klassen.has('tippt')], [['beginne'], true]);
  feld.blur();
  assert.ok(klassen.has('tippt'));
  await new Promise((weiter) => { setTimeout(weiter, 330); });
  assert.ok(!klassen.has('tippt'));
});

test('Senkrecht gezogen schließt die Tastatur, quer gewischt oder kaum bewegt nicht', () => {
  feld.focus();
  ziehe(-80, 20);
  ziehe(0, 8);
  assert.equal(document.activeElement, feld);
  ziehe(5, -40);
  assert.equal(document.activeElement, null);
});

test('Enter verlässt das Feld, Escape geht an die Seite; während einer Eingabe über die Vorschläge gilt beides nicht', () => {
  const taste = (key, isComposing = false) => feld.h.keydown({ key, isComposing, preventDefault() {}, stopPropagation() {} });
  feld.focus();
  taste('Enter', true);
  assert.equal(document.activeElement, feld);
  taste('Enter');
  assert.equal(document.activeElement, null);
  taste('Escape');
  assert.equal(gerufen.at(-1), 'escape');
});

test('Ein Tipp auf einen Knopf nimmt dem Feld nicht den Fokus, ein Tipp auf eine Karte schon', () => {
  let gehalten = 0;
  const tipp = (knopf) => seite.h.mousedown({ target: { closest: () => knopf }, preventDefault() { gehalten += 1; } });
  feld.focus();
  tipp(null);
  assert.equal(gehalten, 0);
  tipp({});
  assert.equal(gehalten, 1);
});
