// Logik hinter der unteren Zone: Bereich merken, Knopf „Einplanen", laufendes Kochen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept, mitIds } from './umgebung.mjs';

// Die Ansichten melden beim Laden Horcher an; ohne Browser reicht eine Attrappe.
globalThis.window = { addEventListener() {} };
globalThis.document = { addEventListener() {} };

const { bereichVon, richteRoutenEin } = await import('../js/kern/router.js');
const { tabelle } = await import('../js/routen.js');
const { daten, hakeAb } = await import('../js/modell/rezepte.js');
richteRoutenEin(tabelle);
daten.rezepte.push(probeRezept('huhn'));
const plan = await import('../js/modell/plan.js');
const k = await import('../js/modell/kochen.js');
const folge = await import('../js/modell/kochfolge.js');
const blaettern = (r, bausteine, n) => { for (let i = 0; i < n; i++) folge.weiter(r, bausteine); };
const { fertigGekocht, verwirf } = await import('../js/modell/abschluss.js');
const { untereZeile } = await import('../js/modell/unterezeile.js');
const { laeuftGerade } = await import('../js/modell/laeuftgerade.js');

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
  r.bausteine.forEach((b) => { b.schritte = mitIds([{ text: `${b.id} 1` }, { text: `${b.id} 2` }]); });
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

test('laufendes Kochen: ab „Los geht\'s", das neueste, nicht wenn beendet oder verworfen', async () => {
  const a = neu('lauf-a');
  const b = neu('lauf-b');
  folge.beginneFolge(a, a.bausteine);
  assert.deepEqual([k.laufendesKochen().r.id, k.laufendesKochen().i], ['lauf-a', 0], 'noch kein Schritt getan');
  assert.equal(untereZeile().vorgang.id, k.laufendesKochen().id);
  assert.deepEqual(laeuftGerade().vorgaenge.map((x) => x.id), [k.laufendesKochen().id], 'dort lässt es sich verwerfen');
  assert.equal(untereZeile({}, Date.now() + 25 * 3600000), null, 'nach einem Tag ohne Handlung entfällt die Zeile');
  blaettern(a, a.bausteine, 3);
  assert.equal(k.laufendesKochen().r.id, 'lauf-a');
  assert.equal(k.laufendesKochen().i, 3);
  await new Promise((fertig) => setTimeout(fertig, 5));
  blaettern(b, [b.bausteine[0]], 1);
  assert.deepEqual(k.laufendesKochen().bausteine.map((x) => x.id), ['jus']);
  hakeAb(b, 'jus', true);
  assert.equal(k.laufendesKochen().r.id, 'lauf-a', 'alles abgehakt zählt nicht');
  const { id } = k.laufendesKochen();
  const zurueck = verwirf(id);
  assert.equal(k.laufendesKochen(), null);
  zurueck.rueckgaengig();
  assert.equal(k.laufendesKochen().i, 3);
  fertigGekocht(a, a.bausteine);
  assert.equal(k.laufendesKochen(), null, 'nach „Fertig"');
  assert.equal(verwirf(id), null);
});
