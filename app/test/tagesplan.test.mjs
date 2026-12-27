// Tagesliste, nächste Schritte, mögliche Tage und der Einkaufsauftrag.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept } from './umgebung.mjs';

const { daten, hakeAb } = await import('../js/modell/rezepte.js');
const plan = await import('../js/modell/plan.js');
const m = await import('../js/modell/tagesplan.js');
const { einkaufsAuftrag, gebrauchtAb } = await import('../js/modell/einkaufsauftrag.js');
const { heute, tagPlus, tagMinus, tagKurz } = await import('../js/helfer.js');

daten.rezepte = ['a', 'b'].map(probeRezept);
const [a, b] = daten.rezepte;
const [jus, teig, teller] = a.bausteine;
const am = (n) => tagPlus(heute(), n);

test('postenAmTag: heute stehen offene, überfällige davor', () => {
  const alle = [
    { tag: am(-1), fertig: false, n: 'gestern' }, { tag: am(-2), fertig: false, n: 'vorgestern' },
    { tag: am(-1), fertig: true, n: 'erledigt' }, { tag: heute(), fertig: true, n: 'heute' }, { tag: am(1), fertig: false, n: 'morgen' }
  ];
  assert.deepEqual(m.postenAmTag(alle, heute()).map((p) => [p.n, !!p.alt]), [['vorgestern', true], ['gestern', true], ['heute', false]]);
  assert.deepEqual(m.postenAmTag(alle, am(1)).map((p) => p.n), ['morgen']);
  assert.equal(m.tagOderHeute(null), heute());
  assert.equal(m.tagOderHeute(am(-3)), heute());
  assert.equal(m.tagOderHeute(am(3)), am(3));
});

test('naechstes: alles am Tag, heute, morgen, später, überfällig, erledigt', () => {
  const wann = (datum, tage = {}) => m.naechstes({ datum, tage }, a);
  assert.equal(wann(am(3)), 'heute: Jus');
  assert.equal(wann(am(4)), 'morgen: Jus');
  assert.equal(wann(am(9)), `${tagKurz(am(6))}: Jus`);
  assert.equal(wann(am(9), { jus: am(-1) }), 'überfällig: Jus');
  assert.equal(wann(am(9), { jus: am(9), teig: am(9) }), 'alles am Tag');
  [jus, teig, teller].forEach((x) => hakeAb(a, x.id, true));
  assert.equal(wann(am(9)), 'alles erledigt');
  [jus, teig, teller].forEach((x) => hakeAb(a, x.id, false));
});

test('moeglicheTage: ab Haltbarkeit, nie vor heute, nach dem Essen nur der Esstag', () => {
  assert.deepEqual(m.moeglicheTage({ datum: am(10) }, jus), [am(7), am(8), am(9), am(10)]);
  assert.deepEqual(m.moeglicheTage({ datum: am(1) }, jus), [am(0), am(1)]);
  assert.deepEqual(m.moeglicheTage({ datum: am(5) }, teller), [am(5)]);
  assert.deepEqual(m.moeglicheTage({ datum: am(-2) }, jus), [am(-2)]);
});

test('vorbereitungsTage: ohne Esstag und Vergangenes, je Tag einmal', () => {
  assert.deepEqual(m.vorbereitungsTage(['a', 'b'], am(10)), [am(7), am(9)]);
  assert.deepEqual(m.vorbereitungsTage(['a'], am(1)), [am(0)]);
  assert.deepEqual(m.vorbereitungsTage(['a'], am(0)), []);
});

test('Tagesliste, Markierung, Gliederung und Tageswahl', () => {
  plan.setzeTermin(['a'], am(3), '19:00');
  plan.inDenPlan('b');
  const alle = m.posten();
  assert.equal(m.tagesListe(alle, heute()).minuten, 5);
  const { datiert, offen, tage } = m.planGliederung();
  assert.deepEqual(offen.map((e) => e.rezept), ['b']);
  assert.deepEqual(tage.map((t) => [t.datum, t.zeit, t.gerichte.length]), [[am(3), '19:00', 1]]);
  assert.equal(m.tagArt(am(3), alle, datiert), 'essen');
  assert.equal(m.tagArt(heute(), alle, datiert), 'vorab');
  assert.equal(m.tagArt(am(1), alle, datiert), null);
  assert.deepEqual(m.fortschritt(a), { fertig: 0, von: 3 });
  assert.deepEqual(m.teileNachTag(a, null).map((x) => x.id), ['jus', 'teig', 'teller']);
  const wahl = m.tagesWahl(a, teig);
  assert.deepEqual(wahl.tage.map((t) => [t.iso, t.vorschlag, t.esstag]), [[am(2), true, false], [am(3), false, true]]);
  assert.equal(wahl.zuFrueh, am(1));
});

test('Einkaufsauftrag: ein Rezept, der Plan, und ab wann gebraucht', () => {
  const einzel = einkaufsAuftrag('b');
  assert.equal(einzel.fest, b);
  assert.equal(einzel.stand, 'b');
  assert.deepEqual(einzel.eintraege, []);
  const sammel = einkaufsAuftrag(undefined);
  assert.equal(sammel.stand, '*');
  assert.equal(sammel.einzeln, null);
  assert.deepEqual(sammel.rezepte, [a, b]);
  assert.equal(gebrauchtAb([a, b]), tagMinus(am(3), 3));
  assert.equal(gebrauchtAb([b]), null);
  plan.ausDemPlan('b');
  assert.equal(einkaufsAuftrag(null).stand, 'a', 'nur ein Gericht: dessen Auswahl');
});
