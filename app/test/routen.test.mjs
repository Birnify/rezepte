// Adressen des Kochmodus: Was es nicht mehr gibt, beginnt kein neues Kochen. Aufruf: node --test app/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { mitIds, probeRezept, speicher } from './umgebung.mjs';
import { baueVerlauf } from './verlauf.mjs';

baueVerlauf('');
globalThis.document ??= { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.window.matchMedia ??= globalThis.matchMedia;

const { tabelle } = await import('../js/routen.js');
const { bereit } = await import('../js/ansichten/bereit.js');
const { kochen } = await import('../js/ansichten/kochen.js');
const { uebernahme } = await import('../js/ansichten/uebernahme.js');
const router = await import('../js/kern/router.js');
const { z } = await import('../js/modell/stand.js');
const { daten } = await import('../js/modell/rezepte.js');
const { oeffneVorgang } = await import('../js/modell/kochen.js');
const { fertigGekocht } = await import('../js/modell/abschluss.js');

const r = probeRezept('huhn');
r.bausteine.forEach((b) => { b.schritte = mitIds([{ text: `${b.id} 1` }, { text: `${b.id} 2` }]); });
daten.rezepte = [r];
router.richteRoutenEin(tabelle);

test('Übergabe: Das Paket geht an die Seite und verlässt sofort die Adresse', () => {
  assert.deepEqual(router.finde('#/uebernahme/1pAbc'), [uebernahme, ['1pAbc'], '#/uebernahme']);
  assert.deepEqual(router.finde('#/uebernahme'), [uebernahme, []]);
});

test('laufender Vorgang: seine Adresse zeigt ihn', () => {
  const id = oeffneVorgang(r, r.bausteine);
  assert.deepEqual(router.finde(`#/kochen/${id}`), [kochen, [id]]);
});

test('beendeter oder unbekannter Vorgang führt zum Bereitstellen, ohne etwas anzulegen oder zu speichern', () => {
  const id = oeffneVorgang(r, r.bausteine);
  fertigGekocht(r, r.bausteine);
  const vorher = JSON.stringify([z, speicher]);
  for (const kennung of [id, 'huhn~nie']) {
    const [ansicht, werte, statt] = router.finde(`#/kochen/${kennung}`);
    assert.deepEqual([ansicht === bereit, werte, statt], [true, ['huhn'], '#/bereit/huhn']);
    ansicht.betreten(...werte);
    ansicht.zeichne(...werte);
  }
  assert.equal(JSON.stringify([z, speicher]), vorher);
  assert.equal(router.finde('#/kochen/weg~1')[2], '#/', 'auch das Rezept fehlt');
});

test('Adressen von früher behalten ihr Ziel', () => {
  assert.deepEqual(router.finde('#/kochen/huhn/jus,teig'), [kochen, [null, 'huhn', 'jus,teig']]);
  assert.deepEqual(router.finde('#/kochen/huhn'), [kochen, [null, 'huhn', undefined]]);
});

test('unbekanntes Rezept: die Übersicht mit Meldung, unter jeder Adresse; Unsinn ohne Meldung', () => {
  const satz = 'Dieses Rezept gibt es nicht mehr.';
  for (const hash of ['#/rezept/weg', '#/rezept/weg/jus', '#/bereit/weg', '#/kochen/weg~1', '#/kochen/weg/jus', '#/plan/weg', '#/einkauf/weg']) {
    const [ansicht, werte, statt, meldung] = router.finde(hash);
    assert.deepEqual([ansicht.titel(), werte, statt, meldung], ['Rezepte', [], '#/', satz], hash);
  }
  for (const hash of ['', '#/nix', '#/rezept', '#/plan/huhn', '#/rezept/huhn/weg']) assert.equal(router.finde(hash)[3], undefined, hash);
});
