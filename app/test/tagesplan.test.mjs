// Tagesliste, nächste Schritte, mögliche Tage und der Einkaufsauftrag.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept } from './umgebung.mjs';

const { daten, hakeAb } = await import('../js/modell/rezepte.js');
const plan = await import('../js/modell/plan.js');
const m = await import('../js/modell/tagesplan.js');
const { tagesWahl } = await import('../js/modell/tagesrechnung.js');
const { einkaufsAuftrag, gebrauchtAb } = await import('../js/modell/einkaufsauftrag.js');
const { heute, tagPlus, tagMinus } = await import('../js/helfer.js');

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

test('nachGericht: das nächste Essen zuerst, Erledigtes am Ende seines Gerichts', () => {
  plan.setzeTermin(['a'], am(3), '19:00');
  plan.setzeTermin(['b'], am(1), '19:00');
  hakeAb(a, 'jus', true);
  const gruppen = m.nachGericht(m.posten());
  assert.deepEqual(gruppen.map((g) => [g.r.id, g.posten.map((p) => p.b.id)]), [['b', ['jus', 'teig', 'teller']], ['a', ['teig', 'teller', 'jus']]]);
  assert.deepEqual(m.teileNachTag(a, null).map((x) => x.id), ['teig', 'teller', 'jus']);
  hakeAb(a, 'jus', false);
  plan.ausDemPlan('a');
  plan.ausDemPlan('b');
});

test('moeglicheTage: ab Haltbarkeit, nie vor heute, ist das Essen vorbei, heute und die Tage danach', () => {
  assert.deepEqual(m.moeglicheTage({ datum: am(10) }, jus), [am(7), am(8), am(9), am(10)]);
  assert.deepEqual(m.moeglicheTage({ datum: am(1) }, jus), [am(0), am(1)]);
  assert.deepEqual(m.moeglicheTage({ datum: am(5) }, teller), [am(5)]);
  assert.deepEqual(m.moeglicheTage({ datum: am(-2) }, jus), [0, 1, 2, 3, 4, 5, 6].map(am));
});

test('Tagesliste, Markierung, Gliederung und Tageswahl', () => {
  plan.setzeTermin(['a'], am(3), '19:00');
  plan.inDenPlan('b');
  const alle = m.posten();
  const { datiert, offen } = m.planGliederung();
  assert.deepEqual(offen.map((e) => e.rezept), ['b']);
  assert.deepEqual(datiert.map((e) => [e.rezept, e.datum, e.zeit]), [['a', am(3), '19:00']]);
  assert.deepEqual(m.tagArt(am(3), alle, datiert), { essen: true, vorab: false });
  assert.deepEqual(m.tagArt(heute(), alle, datiert), { essen: false, vorab: true });
  assert.deepEqual(m.tagArt(am(1), alle, datiert), { essen: false, vorab: false });
  assert.deepEqual(m.fortschritt(a), { fertig: 0, von: 3 });
  assert.deepEqual(m.teileNachTag(a, null).map((x) => x.id), ['jus', 'teig', 'teller']);
  const wahl = tagesWahl(a, teig);
  assert.deepEqual(wahl.tage.map((t) => [t.iso, t.vorschlag, t.esstag]), [[am(2), true, false], [am(3), false, true]]);
  assert.equal(wahl.zuFrueh, am(1));
});

test('Vergangener Termin: überfällig, solange etwas offen ist; der Teil lässt sich auf heute oder später legen', () => {
  plan.setzeTermin(['a'], am(-2), '19:00');
  const e = plan.terminFuer(a);
  assert.ok(m.istUeberfaellig(e));
  const wahl = tagesWahl(a, jus);
  assert.deepEqual([wahl.vorbei, wahl.tage[0].iso, wahl.tage.some((t) => t.zuSpaet || t.esstag)], [true, heute(), false]);
  plan.setzeTag(a, jus, am(1));
  assert.equal(plan.tagVon(plan.terminFuer(a), jus), am(1));
  assert.ok(!m.istUeberfaellig({ ...e, datum: heute() }));
  plan.setzeTermin(['a'], am(3), '19:00');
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
  assert.equal(einkaufsAuftrag(null).stand, '*', 'auch bei einem Gericht die Liste des Plans');
});

test('Zeichen im Termin-Blatt: wie im Plan, aber ohne die Gerichte, die gerade ihren Termin bekommen', async () => {
  const { tagArtOhne, tagArtText } = await import('../js/modell/tagesplan.js');
  const { z } = await import('../js/modell/stand.js');
  const { daten } = await import('../js/modell/rezepte.js');
  const { heute, tagPlus } = await import('../js/helfer.js');
  const [vorher, rezepte] = [z.plan, daten.rezepte];
  const teil = (id, tage) => ({ id, name: id, vorab: { tage }, arbeit: 10, zutaten: [], schritte: [{ id: 's01', text: 'Tun.', timer: null }] });
  daten.rezepte = [{ id: 'marken-a', titel: 'A', portionen: 2, bausteine: [teil('jus', 2), teil('anrichten', 0)] }, { id: 'marken-b', titel: 'B', portionen: 2, bausteine: [teil('anrichten', 0)] }];
  const [esstag, btag] = [tagPlus(heute(), 5), tagPlus(heute(), 3)];
  z.plan = [{ rezept: 'marken-a', datum: esstag, zeit: '19:00' }, { rezept: 'marken-b', datum: btag, zeit: '19:00' }];
  try {
    const alle = tagArtOhne(new Set());
    assert.deepEqual([alle(esstag), alle(btag)], [{ essen: true, vorab: false }, { essen: true, vorab: true }]);
    // Wird A gerade terminiert, zählen sein Esstag und sein Vorbereitungstag nicht.
    const ohneA = tagArtOhne(new Set(['marken-a']));
    assert.deepEqual([ohneA(esstag), ohneA(btag)], [{ essen: false, vorab: false }, { essen: true, vorab: false }]);
    assert.equal(tagArtText(alle(btag)), 'Essen geplant, Vorbereitung offen');
    assert.equal(tagArtText(ohneA(esstag)), '');
  } finally { z.plan = vorher; daten.rezepte = rezepte; }
});

test('tagesListe: jeder Tag einmal, Essen und Vorbereitung getrennt', () => {
  for (const id of ['a', 'b']) plan.ausDemPlan(id);
  const kurz = (dazu) => m.tagesListe(m.posten(), m.planGliederung().datiert, dazu)
    .map((x) => [x.tag, x.essen.map((g) => g.r.id), x.vorab.map((g) => [g.r.id, g.posten.map((p) => p.b.id)])]);
  assert.deepEqual(kurz(), [[heute(), [], []]], 'heute steht immer da');
  plan.setzeTermin(['a'], am(3), '19:00');
  plan.setzeTag(a, jus, am(1));
  plan.setzeTag(a, teig, am(1));
  plan.setzeTermin(['b'], am(1), '19:00');
  assert.deepEqual(kurz(), [[heute(), [], [['b', ['jus', 'teig']]]], [am(1), ['b'], [['a', ['jus', 'teig']]]], [am(3), ['a'], []]]);
  assert.deepEqual(kurz(am(2)).map((x) => x[0]), [heute(), am(1), am(2), am(3)], 'der angetippte leere Tag kommt dazu');
  plan.setzeTag(a, teller, am(1));
  assert.deepEqual(kurz()[2], [am(3), ['a'], []], 'der Esstag bleibt stehen, auch wenn an ihm nichts zu kochen ist');
  plan.ausDemPlan('a');
  plan.ausDemPlan('b');
});

test('tagesListe: Überfälliges steht heute, das Essen von gestern unter Essen', () => {
  plan.setzeTermin(['a'], am(1), '19:00');
  const e = plan.planEintrag(a);
  e.tage = { jus: am(-1), teig: am(1), teller: am(1) };
  let [h] = m.tagesListe(m.posten(), m.planGliederung().datiert);
  assert.deepEqual([h.tag, h.essen, h.vorab.map((g) => g.posten.map((p) => [p.b.id, p.alt]))], [heute(), [], [[['jus', true]]]]);
  e.datum = am(-1);
  e.tage = {};
  [h] = m.tagesListe(m.posten(), m.planGliederung().datiert);
  assert.deepEqual([h.essen.map((g) => g.r.id), h.vorab], [['a'], []]);
  plan.ausDemPlan('a');
});
