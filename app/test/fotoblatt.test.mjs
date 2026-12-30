// Das Foto der Rezeptseite bildschirmfüllend. Aufruf: node --test app/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

globalThis.window ??= { addEventListener() {} };
globalThis.history ??= { state: null, pushState(stand) { this.state = stand; }, back() {} };

const { fotoKnopf, fotoBlatt, fotoAktionen } = await import('../js/ansichten/teile/fotoblatt.js');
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

test('öffnet füllend, ein Tipp zeigt das ganze Foto und wieder zurück', () => {
  assert.equal(fotoAktionen.fotoGross(knopf({ naturalWidth: 1200, naturalHeight: 800 })), true);
  assert.match(fotoBlatt(r), /class="fotobuehne" style="--v:1.5"/);
  assert.match(fotoBlatt(r), /src="bilder\/a.jpg"/);
  assert.match(fotoBlatt(r), /data-aktion="blattZu" aria-label="Foto schließen"/);
  fotoAktionen.fotoGanz();
  assert.match(fotoBlatt(r), /fotobuehne ganzesfoto/);
  fotoAktionen.fotoGanz();
  assert.doesNotMatch(fotoBlatt(r), /ganzesfoto/);
  verwerfeBlatt();
  assert.equal(fotoBlatt(r), '');
});
