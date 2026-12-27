// Eine Kapsel mit Tastaturfokus rollt ins Bild; ein Tipp mit dem Finger rollt nichts.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const horcher = {};
const reihe = { classList: { toggle() {} }, addEventListener: (art, tun) => { horcher[art] = tun; }, scrollLeft: 0, clientWidth: 1, scrollWidth: 1 };
globalThis.document = { querySelector: () => reihe };
const { zeigeObMehr } = await import('../js/ui/kapselreihe.js');

test('Fokus per Tastatur rollt die Kapsel ins Bild', () => {
  const gerollt = [];
  const kapsel = (tastatur) => ({ matches: () => tastatur, scrollIntoView: (wie) => gerollt.push(wie) });
  zeigeObMehr();
  horcher.focusin({ target: kapsel(false) });
  assert.equal(gerollt.length, 0);
  horcher.focusin({ target: kapsel(true) });
  assert.deepEqual(gerollt, [{ block: 'nearest', inline: 'nearest' }]);
});
