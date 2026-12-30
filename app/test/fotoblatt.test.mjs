// Das Foto der Rezeptseite bildschirmfüllend. Aufruf: node --test app/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

globalThis.window ??= { addEventListener() {} };
globalThis.history ??= { state: null, pushState(stand) { this.state = stand; }, back() {} };

const { fotoKnopf, fotoBlatt, fotoAktionen, begrenzt, gezoomt } = await import('../js/ansichten/teile/fotoblatt.js');
const { offenesBlatt, verwerfeBlatt } = await import('../js/kern/blatt.js');
const r = { id: 'a', titel: 'Käse "Test"', kurztitel: 'Käse', bild: 'bilder/a.jpg' };
const knopf = (img) => ({ querySelector: () => img });

test('ohne Foto gibt es keinen Knopf, und ein Foto, das nicht lädt, öffnet nichts', () => {
  assert.equal(fotoKnopf({ ...r, bild: null }, '<span></span>'), '<span></span>');
  assert.match(fotoKnopf(r, '<img>'), /data-aktion="fotoGross" aria-label="Foto groß zeigen"><img>/);
  assert.equal(fotoAktionen.fotoGross(knopf(null)), false);
  assert.equal(offenesBlatt(), null);
  assert.equal(fotoBlatt(r), '');
});

test('öffnet mit dem ganzen Foto, das Kreuz schließt', () => {
  assert.equal(fotoAktionen.fotoGross(knopf({ naturalWidth: 1200, naturalHeight: 800 })), true);
  assert.deepEqual(offenesBlatt().lage, { z: 1, x: 0, y: 0 });
  assert.match(fotoBlatt(r), /class="fotobuehne" style="--v:1.5"/);
  assert.match(fotoBlatt(r), /src="bilder\/a.jpg"/);
  assert.match(fotoBlatt(r), /data-aktion="blattZu" aria-label="Foto schließen"/);
  verwerfeBlatt();
  assert.equal(fotoBlatt(r), '');
});

const hoch = { b: 390, h: 844 };
const foto = { b: 390, h: 260 };

test('ganz gezeigt lässt sich das Foto weder verkleinern noch verschieben', () => {
  assert.deepEqual(begrenzt({ z: 0.4, x: 80, y: -50 }, hoch, foto), { z: 1, x: 0, y: 0 });
});

test('vergrößert geht es bis zum Fotorand; solange die Höhe passt, bleibt es senkrecht mittig', () => {
  assert.deepEqual(begrenzt({ z: 2, x: 900, y: 900 }, hoch, foto), { z: 2, x: 195, y: 0 });
  assert.deepEqual(begrenzt({ z: 4, x: -900, y: -900 }, hoch, foto), { z: 4, x: -585, y: -98 });
  assert.equal(begrenzt({ z: 40, x: 0, y: 0 }, hoch, foto).z, 5);
});

test('beim Vergrößern bleibt die Stelle unter den Fingern, wo sie ist, und wandert mit ihnen', () => {
  assert.deepEqual(gezoomt({ z: 1, x: 0, y: 0 }, 2, { x: 100, y: 40 }), { z: 2, x: -100, y: -40 });
  assert.deepEqual(gezoomt({ z: 2, x: -100, y: -40 }, 2, { x: 0, y: 0 }, { x: 30, y: 10 }), { z: 2, x: -70, y: -30 });
});
