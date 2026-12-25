// Modell-Funktionen des Plans. Aufruf: node --test app/test/plan.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// Die App-Dateien sind ES-Module ohne package.json; Node bekommt das hier gesagt.
register(`data:text/javascript,${encodeURIComponent(`export function load(url, kontext, weiter) {
  return weiter(url, url.includes('/app/js/') ? { ...kontext, format: 'module' } : kontext);
}`)}`);

const speicher = {
  'rezepte.zustand': JSON.stringify({ termin: { rezept: 'a', datum: '2099-03-10', zeit: '19:30' }, planRezept: 'b' })
};
globalThis.localStorage = {
  getItem: (k) => speicher[k] ?? null,
  setItem: (k, w) => { speicher[k] = String(w); }
};

const { z, speichern } = await import('../js/zustand.js');
const m = await import('../js/modell.js');
const { heute, tagMinus } = await import('../js/helfer.js');

const rezept = (id) => ({ id, titel: id, portionen: 2, bausteine: [
  { id: 'jus', vorab: { tage: 3 }, zutaten: [], schritte: [] },
  { id: 'teig', vorab: { tage: 1 }, zutaten: [], schritte: [] },
  { id: 'teller', vorab: { tage: 0 }, zutaten: [], schritte: [] }
] });
m.daten.rezepte = ['a', 'b', 'c', 'd'].map(rezept);
const a = m.rezept('a');
const [jus, teig] = a.bausteine;

test('alter Stand wird übernommen und die alten Felder verschwinden', () => {
  assert.deepEqual(z.plan, [
    { rezept: 'a', datum: '2099-03-10', zeit: '19:30', tage: {} },
    { rezept: 'b', datum: null, zeit: '19:00', tage: {} }
  ]);
  assert.ok(!('termin' in z) && !('planRezept' in z));
  speichern();
  assert.ok(!speicher['rezepte.zustand'].includes('planRezept'));
  assert.equal(m.terminFuer(a).zeit, '19:30');
  assert.equal(m.terminFuer(m.rezept('b')), null);
});

test('in den Plan legen, herausnehmen, rückgängig', () => {
  z.erledigt.c = { jus: true };
  m.inDenPlan('c');
  m.inDenPlan('c');
  assert.equal(z.plan.filter((e) => e.rezept === 'c').length, 1);
  assert.equal(z.erledigt.c, undefined, 'neuer Durchgang beginnt leer');
  m.setzeTermin(['c'], '2099-04-01', '18:00');
  m.setzeTag(m.rezept('c'), jus, '2099-03-31');
  m.hakeAb(m.rezept('c'), 'teig', true);
  const stelle = z.plan.findIndex((e) => e.rezept === 'c');
  const weg = m.ausDemPlan('c');
  assert.equal(m.planEintrag(m.rezept('c')), null);
  assert.equal(z.erledigt.c, undefined);
  m.zurueckInDenPlan(weg);
  assert.equal(z.plan.findIndex((e) => e.rezept === 'c'), stelle);
  assert.deepEqual(m.planEintrag(m.rezept('c')).tage, { jus: '2099-03-31' });
  assert.deepEqual(z.erledigt.c, { teig: true });
  m.ausDemPlan('c');
  assert.equal(m.ausDemPlan('c'), null);
});

test('Termin für mehrere Gerichte; der nächste ab heute zählt', () => {
  m.setzeTermin(['b', 'd'], '2099-02-01', '20:00');
  for (const id of ['b', 'd']) {
    assert.equal(m.terminFuer(m.rezept(id)).datum, '2099-02-01');
    assert.equal(m.terminFuer(m.rezept(id)).zeit, '20:00');
  }
  assert.equal(m.termin().datum, '2099-02-01');
  m.setzeTermin(['d'], tagMinus(heute(), 2), '20:00');
  assert.equal(m.termin().rezept, 'b', 'Vergangenes zählt nicht');
  m.setzeTermin(['b'], null);
  assert.equal(m.terminFuer(m.rezept('b')), null);
  assert.ok(m.planEintrag(m.rezept('b')), 'Gericht bleibt im Plan');
});

test('tagVon mit und ohne Verschiebung', () => {
  const t = m.terminFuer(a);
  assert.equal(m.tagVon(t, jus), '2099-03-07');
  assert.equal(m.tagVon(t, teig), '2099-03-09');
  m.setzeTag(a, jus, '2099-03-08');
  assert.equal(m.tagVon(t, jus), '2099-03-08');
  assert.equal(m.tagVon(t, teig), '2099-03-09');
  m.setzeTag(a, jus, '2099-03-07');
  assert.deepEqual(t.tage, {}, 'zurück auf den Vorschlag speichert nichts');
});

test('Verschiebungen verfallen nur bei neuem Datum', () => {
  m.setzeTag(a, jus, '2099-03-08');
  m.hakeAb(a, 'teig', true);
  m.setzeTermin(['a'], '2099-03-10', '18:00');
  assert.deepEqual(m.terminFuer(a).tage, { jus: '2099-03-08' });
  m.setzeTermin(['a'], '2099-03-12', '18:00');
  assert.deepEqual(m.terminFuer(a).tage, {});
  assert.equal(m.tagVon(m.terminFuer(a), jus), '2099-03-09');
  assert.equal(z.erledigt.a.teig, true, 'Abgehaktes bleibt beim Verschieben eines kommenden Essens');
});
