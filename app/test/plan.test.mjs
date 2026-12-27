// Modell-Funktionen des Plans. Aufruf: node --test app/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { speicher, probeRezept } from './umgebung.mjs';

speicher['rezepte.zustand'] = JSON.stringify({ termin: { rezept: 'a', datum: '2099-03-10', zeit: '19:30' }, planRezept: 'b' });

const { z, speichern } = await import('../js/modell/stand.js');
const r = await import('../js/modell/rezepte.js');
const m = await import('../js/modell/plan.js');
const { heute, tagMinus } = await import('../js/helfer.js');

r.daten.rezepte = ['a', 'b', 'c', 'd'].map(probeRezept);
r.daten.schrittnummern = { a: [] };
(await import('../js/modell/umwandlung.js')).wandleAltenStand(); // wie beim Start der App
const a = r.rezept('a');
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
  assert.equal(m.terminFuer(r.rezept('b')), null);
});

test('in den Plan legen, herausnehmen, rückgängig', () => {
  z.erledigt.c = { jus: true };
  m.inDenPlan('c');
  m.inDenPlan('c');
  assert.equal(z.plan.filter((e) => e.rezept === 'c').length, 1);
  assert.equal(z.erledigt.c, undefined, 'neuer Durchgang beginnt leer');
  m.setzeTermin(['c'], '2099-04-01', '18:00');
  m.setzeTag(r.rezept('c'), jus, '2099-03-31');
  r.hakeAb(r.rezept('c'), 'teig', true);
  const stelle = z.plan.findIndex((e) => e.rezept === 'c');
  const weg = m.ausDemPlan('c');
  assert.equal(m.planEintrag(r.rezept('c')), null);
  assert.equal(z.erledigt.c, undefined);
  m.zurueckInDenPlan(weg);
  assert.equal(z.plan.findIndex((e) => e.rezept === 'c'), stelle);
  assert.deepEqual(m.planEintrag(r.rezept('c')).tage, { jus: '2099-03-31' });
  assert.deepEqual(z.erledigt.c, { teig: true });
  m.ausDemPlan('c');
  assert.equal(m.ausDemPlan('c'), null);
});

test('Termin für mehrere Gerichte; der nächste ab heute zählt', () => {
  m.setzeTermin(['b', 'd'], '2099-02-01', '20:00');
  for (const id of ['b', 'd']) {
    assert.equal(m.terminFuer(r.rezept(id)).datum, '2099-02-01');
    assert.equal(m.terminFuer(r.rezept(id)).zeit, '20:00');
  }
  assert.equal(m.termin().datum, '2099-02-01');
  m.setzeTermin(['d'], tagMinus(heute(), 2), '20:00');
  assert.equal(m.termin().rezept, 'b', 'Vergangenes zählt nicht');
  m.setzeTermin(['b'], null);
  assert.equal(m.terminFuer(r.rezept('b')), null);
  assert.ok(m.planEintrag(r.rezept('b')), 'Gericht bleibt im Plan');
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

test('Termin ändern behält Häkchen; nur Tage nach dem neuen Esstag verfallen', () => {
  m.setzeTag(a, jus, '2099-03-08');
  r.hakeAb(a, 'teig', true);
  m.setzeTermin(['a'], '2099-03-10', '18:00');
  assert.deepEqual(m.terminFuer(a).tage, { jus: '2099-03-08' });
  m.setzeTermin(['a'], '2099-03-12', '18:00');
  assert.deepEqual(m.terminFuer(a).tage, { jus: '2099-03-08' }, 'liegt noch vor dem Essen');
  assert.equal(m.tagVon(m.terminFuer(a), teig), '2099-03-11', 'Vorschlag neu berechnet');
  m.setzeTermin(['a'], '2099-03-05', '18:00');
  assert.deepEqual(m.terminFuer(a).tage, {});
  assert.equal(z.erledigt.a.teig, true);
  m.setzeTermin(['a'], null);
  assert.equal(z.erledigt.a.teig, true, 'auch beim Entfernen des Termins');
  m.setzeTermin(['a'], tagMinus(heute(), 3), '18:00');
  m.setzeTermin(['a'], '2099-03-12', '18:00');
  assert.equal(z.erledigt.a.teig, true, 'auch nach einem vergangenen Termin');
});

test('Sammelliste: die Auswahl beginnt neu, wenn ein Gericht kommt, geht oder neu beginnt', () => {
  const sammel = () => (z.einkauf['*'] ||= { zukauf: {}, auswahl: {} });
  const merke = () => { sammel().auswahl = { 'mehl|g': false }; };
  merke();
  m.inDenPlan('d');
  assert.deepEqual(sammel().auswahl, { 'mehl|g': false }, 'war schon im Plan');
  const weg = m.ausDemPlan('d');
  assert.deepEqual(sammel().auswahl, {});
  merke();
  m.inDenPlan('d');
  assert.deepEqual(sammel().auswahl, {});
  m.zurueckInDenPlan(weg);
  assert.deepEqual(sammel().auswahl, { 'mehl|g': false }, 'Rückgängig stellt die Auswahl vor dem Herausnehmen her');
});

test('Einplanen lässt ein laufendes Kochen stehen', () => {
  m.ausDemPlan('d');
  const anlass = { art: 'gericht', rezept: 'd' };
  const laufend = { anlass, teile: ['d/jus'], fertig: ['d/jus/s01'], um: 1 };
  z.kochen = { 'd~1': laufend, 'd~2': { anlass, teile: ['d/teig'], fertig: [] } };
  z.bereit.d = { 'jus:0': true };
  m.inDenPlan('d');
  assert.deepEqual(z.kochen, { 'd~1': laufend });
  assert.equal(z.bereit.d, undefined);
});

test('vorschlagTag: so früh wie haltbar, nie vor dem Tag der Terminwahl, nie nach dem Esstag', () => {
  const t = { datum: '2099-05-10' };
  assert.equal(m.vorschlagTag(t, jus), '2099-05-07');
  assert.equal(m.vorschlagTag(t, { id: 'x' }), '2099-05-10', 'ohne Angabe am Esstag');
  assert.equal(m.vorschlagTag({ ...t, ab: '2099-05-09' }, jus), '2099-05-09');
  assert.equal(m.vorschlagTag({ ...t, ab: '2099-05-12' }, jus), '2099-05-10');
});
