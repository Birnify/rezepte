// Logik hinter der unteren Zone: Bereich merken, Knopf „Einplanen", laufendes Kochen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept } from './umgebung.mjs';

const { bereichVon } = await import('../js/kern/router.js');
const { daten, hakeAb } = await import('../js/modell/rezepte.js');
const plan = await import('../js/modell/plan.js');
const k = await import('../js/modell/kochen.js');

test('Bereich: Hauptansichten setzen ihn, Rezept und Kochen behalten ihn', () => {
  assert.equal(bereichVon('#/', 'plan'), 'rezepte');
  assert.equal(bereichVon('', 'einkauf'), 'rezepte');
  assert.equal(bereichVon('#/plan', 'rezepte'), 'plan');
  assert.equal(bereichVon('#/plan/huhn', 'rezepte'), 'plan');
  assert.equal(bereichVon('#/einkauf', 'plan'), 'einkauf');
  assert.equal(bereichVon('#/einkauf/huhn', 'plan'), 'plan', '„Kaufen" wechselt den Bereich nicht');
  assert.equal(bereichVon('#/einkauf/huhn', 'rezepte'), 'rezepte');
  for (const hash of ['#/rezept/huhn', '#/rezept/huhn/jus', '#/bereit/huhn', '#/kochen/huhn/jus']) {
    assert.equal(bereichVon(hash, 'plan'), 'plan', hash);
    assert.equal(bereichVon(hash, undefined), 'rezepte', `${hash} nach Neuladen ohne Merker`);
  }
});

/** Rezept mit je zwei Schritten. */
function neu(id) {
  const r = probeRezept(id);
  r.bausteine.forEach((b) => { b.schritte = [{ text: `${b.id} 1` }, { text: `${b.id} 2` }]; });
  daten.rezepte.push(r);
  return r;
}

test('Einplanen-Knopf: frei, geplant, Termin; Doppeltipp wird geschluckt', () => {
  neu('knopf');
  assert.deepEqual(plan.einplanStand('knopf'), { art: 'frei' });
  plan.inDenPlan('knopf');
  assert.deepEqual(plan.einplanStand('knopf'), { art: 'geplant' });
  plan.setzeTermin(['knopf'], '2099-12-27', '19:00');
  assert.deepEqual(plan.einplanStand('knopf'), { art: 'termin', datum: '2099-12-27' });
  assert.equal(plan.zuSchnell(1000, 1599), true);
  assert.equal(plan.zuSchnell(1000, 1600), false);
  assert.equal(plan.zuSchnell(0), false);
});

test('laufendes Kochen: erst nach dem Blättern, das neueste, nicht wenn beendet oder verworfen', async () => {
  const a = neu('lauf-a');
  const b = neu('lauf-b');
  const standA = k.kochStand(a, a.bausteine).s;
  assert.equal(k.laufendesKochen(), null, 'nur geöffnet');
  k.blaettere(standA, 3);
  assert.equal(k.laufendesKochen().r.id, 'lauf-a');
  assert.equal(k.laufendesKochen().i, 3);
  await new Promise((fertig) => setTimeout(fertig, 5));
  k.blaettere(k.kochStand(b, [b.bausteine[0]]).s, 1);
  assert.equal(k.laufendesKochen().liste, 'jus');
  hakeAb(b, 'jus', true);
  assert.equal(k.laufendesKochen().r.id, 'lauf-a', 'alles abgehakt zählt nicht');
  const zurueck = k.verwerfeKochen('lauf-a', 'jus,teig,teller');
  assert.equal(k.laufendesKochen(), null);
  zurueck();
  assert.equal(k.laufendesKochen().i, 3);
  k.fertigGekocht(a, a.bausteine);
  assert.equal(k.laufendesKochen(), null, 'nach „Fertig"');
  assert.equal(k.verwerfeKochen('lauf-a', 'jus,teig,teller'), null);
});
