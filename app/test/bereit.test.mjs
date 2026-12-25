// Bereitstellen am Tablet: Zähler mit Geräten und die Portionszeile.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept } from './umgebung.mjs';

const b = await import('../js/modell/bereit.js');
const { setzePortionen } = await import('../js/modell/rezepte.js');

test('Zähler: Zutaten und Geräte zusammen; der Stand am Telefon zählt nur Zutaten', () => {
  const r = probeRezept('zaehler');
  r.bausteine[0].zutaten = [{ name: 'a' }, { name: 'b' }];
  r.bausteine[0].geraete = ['Sieb'];
  r.bausteine[1].geraete = ['Sieb', 'Topf'];
  const teile = r.bausteine.slice(0, 2);
  assert.deepEqual(b.bereitZaehler(r, teile), { fertig: 0, gesamt: 4 });
  b.setzeBereit(r, 'jus:0', true);
  b.setzeBereit(r, b.geraetSchluessel('Sieb'), true);
  assert.deepEqual(b.bereitZaehler(r, teile), { fertig: 2, gesamt: 4 });
  const stand = b.bereitStand(r, { bausteine: teile, genannt: false });
  assert.deepEqual([stand.fertig, stand.gesamt], [1, 2]);
});

test('Portionszeile: nur bei anderer Zahl, ab doppelter Menge mit Gefäßhinweis', () => {
  const r = probeRezept('portionen');
  assert.equal(b.portionenHinweis(r), '');
  setzePortionen(r, 3);
  assert.equal(b.portionenHinweis(r), 'für 3 Portionen');
  setzePortionen(r, 4);
  assert.equal(b.portionenHinweis(r), 'für 4 Portionen · Topf- und Pfannengröße prüfen');
  setzePortionen(r, 1);
  assert.equal(b.portionenHinweis(r), 'für 1 Portion');
});
