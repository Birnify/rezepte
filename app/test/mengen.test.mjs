// Mengenrechnung und die Übergabe an die Einkaufsdienste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept } from './umgebung.mjs';

const h = await import('../js/helfer.js');
const { setzePortionen } = await import('../js/modell/rezepte.js');
const { picnicText } = await import('../js/dienste/picnic.js');
const { bringLink } = await import('../js/dienste/bring.js');
const { EINKAUFSDIENSTE } = await import('../js/dienste/einkaufsdienste.js');

test('skaliere rundet küchentauglich', () => {
  assert.equal(h.skaliere(100, 1, 'g'), 100);
  assert.equal(h.skaliere(100, 2.6, 'g'), 260);
  assert.equal(h.skaliere(33, 2, 'g'), 65);
  assert.equal(h.skaliere(7, 2, 'ml'), 14);
  assert.equal(h.skaliere(3, 1.1, 'g'), 3.5);
  assert.equal(h.skaliere(1, 1.33, 'kg'), 1.35000000000000009);
  assert.equal(h.skaliere(3, 0.4, 'Stück'), 1);
  assert.equal(h.skaliere(0.5, 0.5, 'Bund'), 0.25);
  assert.equal(h.skaliere(1, 0.5, 'Dose'), 0.5);
  assert.equal(h.skaliere(0.5, 0.5, 'Zehe'), 0.5);
  assert.equal(h.skaliere(null, 2, 'g'), null);
});

test('zutatMenge und mengeText', () => {
  assert.equal(h.zutatMenge({ menge: 3, skalierung: 'fest' }, 4), 3);
  assert.equal(h.zutatMenge({ menge: 3, skalierung: 'ganz' }, 0.5), 2);
  assert.equal(h.zutatMenge({ menge: null }, 4), null);
  assert.equal(h.mengeText(1500, 'g'), '1,5 kg');
  assert.equal(h.mengeText(2000, 'ml'), '2 l');
  assert.equal(h.mengeText(null, 'etwas'), 'etwas');
  assert.equal(h.mengeText(2, ''), '2');
  assert.equal(h.gerichte(1), '1 Gericht');
  assert.equal(h.gerichte(3, 'Gerichten'), '3 Gerichten');
});

test('picnicText: Kopf mit Portionen, je Zeile Menge und Name', () => {
  const r = { ...probeRezept('p'), kurztitel: 'Huhn' };
  const zeilen = [{ menge: 500, einheit: 'g', name: 'Mehl' }, { menge: null, einheit: '', name: 'Salz' }];
  assert.equal(picnicText([r], zeilen), 'Picnic-Warenkorb für Huhn (2 Portionen):\n- 500 g Mehl\n- Salz');
});

test('bringLink: Rezeptseite, Grund- und Wunschmenge', () => {
  globalThis.location = { href: 'https://beispiel.test/rezepte/#/einkauf' };
  const r = probeRezept('huhn');
  setzePortionen(r, 4);
  const url = new URL(bringLink(r));
  assert.equal(url.origin + url.pathname, 'https://api.getbring.com/rest/bringrecipes/deeplink');
  assert.deepEqual(Object.fromEntries(url.searchParams),
    { url: 'https://beispiel.test/rezepte/r/huhn/', source: 'web', baseQuantity: '2', requestedQuantity: '4' });
});

test('jeder Einkaufsdienst ist vollständig beschrieben', () => {
  for (const d of EINKAUFSDIENSTE) {
    assert.ok(d.id && d.name && d.symbol && typeof d.uebergeben === 'function', d.id);
    assert.ok(d.art === 'direkt' || (d.art === 'blatt' && d.hinweis), d.id);
  }
});
