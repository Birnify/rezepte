// Adressen bauen und lesen.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { adresse, adressTeile, lies, istKochablauf } = await import('../js/adressen.js');

test('jede Adresse hat die gewohnte Form', () => {
  assert.equal(adresse.rezepte(), '#/');
  assert.equal(adresse.plan(), '#/plan');
  assert.equal(adresse.rezept('huhn'), '#/rezept/huhn');
  assert.equal(adresse.baustein('huhn', 'jus'), '#/rezept/huhn/jus');
  assert.equal(adresse.gericht('huhn'), '#/plan/huhn');
  assert.equal(adresse.einkauf(), '#/einkauf');
  assert.equal(adresse.einkauf('huhn'), '#/einkauf/huhn');
  assert.equal(adresse.bereit('huhn'), '#/bereit/huhn');
  assert.equal(adresse.bereit('huhn', 'jus'), '#/bereit/huhn/jus');
  assert.equal(adresse.kochen('huhn', 'jus,teig'), '#/kochen/huhn/jus,teig');
  assert.equal(adresse.kochen('huhn', ['jus', 'teig']), '#/kochen/huhn/jus,teig');
  assert.equal(adresse.teilen('huhn'), 'r/huhn/');
  assert.equal(adresse.teilen('huhn', 'jus & co'), 'r/huhn/?teil=jus%20%26%20co');
});

test('hin und zurück, auch mit Zeichen, die kodiert werden müssen', () => {
  const rid = 'soße & brot/1';
  assert.deepEqual(adressTeile(adresse.baustein(rid, '100%')), ['rezept', rid, '100%']);
  assert.deepEqual(lies(adresse.kochen(rid, ['ä b', 'c'])), { seite: 'kochen', rid, rest: 'ä b,c' });
  assert.deepEqual(adressTeile('#/rezept/%E0%A4'), ['rezept', '%E0%A4'], 'Unlesbares bleibt stehen');
});

test('Kochablauf', () => {
  assert.ok(istKochablauf(adresse.bereit('a')) && istKochablauf(adresse.kochen('a', 'x')));
  assert.ok(!istKochablauf(adresse.plan()) && !istKochablauf(''));
});
