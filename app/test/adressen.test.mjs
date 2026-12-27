// Adressen bauen und lesen.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { adresse, adressTeile, lies, istKochablauf, istAdresse, paketAus } = await import('../js/adressen.js');

test('das Paket einer Übergabe: aus jedem Text herausgelesen, sonst nichts', () => {
  assert.equal(adresse.uebernahme('1pAb-_9'), '#/uebernahme/1pAb-_9');
  assert.equal(adresse.uebernahme(), '#/uebernahme');
  assert.equal(paketAus('Hier: https://x.example/rezepte/#/uebernahme/1pAb-_9, Gruß'), '1pAb-_9');
  for (const text of [null, '', 'Hallo', '#/uebernahme/', 'https://x.example/?uebernahme=1p']) assert.equal(paketAus(text), null);
  assert.deepEqual(['#/plan', '#plan', 'javascript:1', undefined].map(istAdresse), [true, false, false, false]);
});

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
  assert.equal(adresse.bereit('huhn', ['jus', 'teig']), '#/bereit/huhn/jus,teig');
  assert.equal(adresse.kochen('huhn~k3x1'), '#/kochen/huhn~k3x1');
  assert.equal(adresse.teilen('huhn'), 'r/huhn/');
  assert.equal(adresse.teilen('huhn', 'jus & co'), 'r/huhn/?teil=jus%20%26%20co');
});

test('hin und zurück, auch mit Zeichen, die kodiert werden müssen', () => {
  const rid = 'soße & brot/1';
  assert.deepEqual(adressTeile(adresse.baustein(rid, '100%')), ['rezept', rid, '100%']);
  assert.deepEqual(lies(adresse.bereit(rid, ['ä b', 'c'])), { seite: 'bereit', rid, rest: 'ä b,c' });
  assert.deepEqual(adressTeile('#/rezept/%E0%A4'), ['rezept', '%E0%A4'], 'Unlesbares bleibt stehen');
});

test('Kochablauf', () => {
  assert.ok(istKochablauf(adresse.bereit('a')) && istKochablauf(adresse.kochen('a', 'x')));
  assert.ok(!istKochablauf(adresse.plan()) && !istKochablauf(''));
});
