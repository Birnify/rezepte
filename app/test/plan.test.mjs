// Modell-Funktionen des Plans. Aufruf: node --test app/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { speicher, probeRezept } from './umgebung.mjs';

speicher['rezepte.zustand'] = JSON.stringify({ termin: { rezept: 'a', datum: '2099-03-10', zeit: '19:30' }, planRezept: 'b' });

const { z, speichern } = await import('../js/modell/stand.js');
const r = await import('../js/modell/rezepte.js');
const m = await import('../js/modell/plan.js');
const { setzeAuswahl, gewaehlt } = await import('../js/modell/gedeckt.js');
const { einkaufsAuftrag } = await import('../js/modell/einkaufsauftrag.js');
const { heute, tagMinus, tagPlus, tagDatum, tagKnapp, wochentag } = await import('../js/helfer.js');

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
  assert.equal(weg.rueckgaengig(), true);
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

test('Termin ändern behält Häkchen; von Hand gelegte Tage behalten ihren Abstand zum Termin', () => {
  m.setzeTag(a, jus, '2099-03-08');
  r.hakeAb(a, 'teig', true);
  m.setzeTermin(['a'], '2099-03-10', '18:00');
  assert.deepEqual(m.terminFuer(a).tage, { jus: '2099-03-08' });
  m.setzeTermin(['a'], '2099-03-12', '18:00');
  assert.deepEqual(m.terminFuer(a).tage, { jus: '2099-03-10' }, 'weiter 2 Tage vorher');
  assert.equal(m.tagVon(m.terminFuer(a), teig), '2099-03-11', 'Vorschlag neu berechnet');
  m.setzeTermin(['a'], '2099-03-05', '18:00');
  assert.deepEqual(m.terminFuer(a).tage, { jus: '2099-03-03' });
  assert.equal(z.erledigt.a.teig, true);
  m.setzeTermin(['a'], null);
  assert.equal(z.erledigt.a.teig, true, 'auch beim Entfernen des Termins');
  m.setzeTermin(['a'], tagMinus(heute(), 3), '18:00');
  m.setzeTermin(['a'], '2099-03-12', '18:00');
  assert.equal(z.erledigt.a.teig, true, 'auch nach einem vergangenen Termin');
});

test('Termin verschieben: Umgelegtes wird genannt, Unmögliches fällt auf den Vorschlag, Rückgängig stellt alles her', () => {
  const am = (n) => tagPlus(heute(), n);
  m.ausDemPlan('c');
  const c = r.rezept('c');
  m.setzeTermin(['c'], am(5), '18:00');
  m.setzeTag(c, jus, am(4));
  const { umgelegt, rueckgaengig } = m.setzeTermin(['c'], am(8), '19:00');
  assert.deepEqual(umgelegt, [{ name: 'Jus', tag: am(7) }]);
  assert.equal(m.terminText(am(8), umgelegt), `Termin ${tagDatum(am(8))} · Jus neu gelegt auf ${tagDatum(am(7))}`);
  rueckgaengig();
  const { datum, zeit, tage } = m.terminFuer(c);
  assert.deepEqual({ datum, zeit, tage }, { datum: am(5), zeit: '18:00', tage: { jus: am(4) } });

  m.setzeTag(c, jus, am(2)); // Vorschlag, 3 Tage vorher
  m.setzeTag(c, teig, am(5)); // am Esstag statt am Vortag
  m.setzeTag(c, jus, am(3));
  const frueher = m.setzeTermin(['c'], am(1), '18:00');
  assert.deepEqual(m.terminFuer(c).tage, { teig: am(1) }, 'Jus läge in der Vergangenheit: Vorschlag');
  assert.equal(m.tagVon(m.terminFuer(c), jus), am(0));
  assert.equal(m.terminText(am(1), frueher.umgelegt), `Termin ${tagDatum(am(1))} · Jus neu gelegt auf ${wochentag(am(0))} · Teig neu gelegt auf ${wochentag(am(1))}`);
  assert.deepEqual(m.setzeTermin(['c'], am(1), '20:00').umgelegt, [], 'nur die Uhrzeit');
  m.ausDemPlan('c');
  m.setzeTermin(['c'], am(2), '18:00').rueckgaengig();
  assert.equal(m.planEintrag(c), null, 'neu Eingeplantes ist wieder weg');
});

test('Zutaten-Auswahl des Plans: Abgehaktes bleibt; offen wird, was das neue Gericht braucht; Unnötiges wird vergessen', () => {
  const mit = (id, ...namen) => {
    const x = probeRezept(id);
    x.bausteine[0].zutaten = namen.map((name) => ({ menge: 100, einheit: 'g', name }));
    return x;
  };
  const alle = r.daten.rezepte;
  const plan = z.plan;
  r.daten.rezepte = [mit('p', 'Mehl', 'Zwiebeln'), mit('q', 'Zwiebeln', 'Lauch'), mit('s', 'Reis')];
  z.plan = [];
  z.einkauf = {};
  // Was da ist, je Posten; `wagen` kommt hier nicht vor.
  const auswahl = () => Object.fromEntries(Object.entries(z.einkauf['*']?.gedeckt ?? {}).map(([key, { habe }]) => [key, habe]));
  m.inDenPlan('p');
  setzeAuswahl(einkaufsAuftrag().stand, 'mehl|g', false);
  setzeAuswahl(einkaufsAuftrag().stand, 'zwiebeln|g', false);
  m.inDenPlan('s');
  assert.deepEqual(auswahl(), { 'mehl|g': 100, 'zwiebeln|g': 100 }, 'auch vom einen Gericht zur Liste für zwei');
  m.waehleFuerEinkauf('p', false);
  m.waehleFuerEinkauf('p', true);
  assert.deepEqual(auswahl(), { 'mehl|g': 100, 'zwiebeln|g': 100 }, 'der Haken am Gericht ändert nur die Anzeige');
  m.inDenPlan('q');
  assert.deepEqual(auswahl(), { 'mehl|g': 100, 'zwiebeln|g': 100 }, 'was da ist, bleibt da');
  assert.equal(offen(null, 'zwiebeln|g'), true, 'mehr Zwiebeln: Der Rest ist offen');
  setzeAuswahl('*', 'lauch|g', false);
  const weg = m.ausDemPlan('p');
  assert.deepEqual(auswahl(), { 'zwiebeln|g': 100, 'lauch|g': 100 }, 'Mehl braucht keiner mehr; die Zwiebeln reichen jetzt');
  assert.equal(weg.rueckgaengig(), true);
  assert.deepEqual(auswahl(), { 'mehl|g': 100, 'zwiebeln|g': 100, 'lauch|g': 100 });
  m.ausDemPlan('p');
  m.ausDemPlan('s');
  assert.deepEqual(auswahl(), { 'zwiebeln|g': 100, 'lauch|g': 100 }, 'auch von zwei Gerichten zurück zu einem');
  m.ausDemPlan('q');
  m.inDenPlan('q');
  assert.deepEqual(auswahl(), {}, 'ein neuer Durchgang beginnt leer');
  r.daten.rezepte = alle;
  z.plan = plan;
});

/** Ein eigener kleiner Plan für einen Test. */
function mitGerichten(gerichte, tun) {
  const alle = r.daten.rezepte;
  const vorher = structuredClone(z);
  r.daten.rezepte = Object.entries(gerichte).map(([id, namen]) => {
    const x = probeRezept(id);
    x.bausteine[0].zutaten = namen.map((name) => ({ menge: 100, einheit: 'g', name }));
    return x;
  });
  Object.assign(z, { plan: [], einkauf: {}, erledigt: {}, bereit: {}, kochen: {} });
  try { tun(); } finally { r.daten.rezepte = alle; Object.assign(z, vorher); }
}
const offen = (rid, key) => gewaehlt(einkaufsAuftrag(rid).stand, key, false);

test('Termin setzen und „Rückgängig": genau der Stand davor', () => {
  mitGerichten({ p: ['Mehl'], q: ['Lauch'] }, () => {
    r.hakeAb(r.rezept('p'), 'jus', true);
    setzeAuswahl('p', 'mehl|g', false);
    z.bereit.p = { 'jus:0': true };
    const anlass = { art: 'gericht', rezept: 'p' };
    z.kochen = { 'p~1': { anlass, teile: ['p/jus'], fertig: [] } };
    const pruefe = (ids, was) => {
      const davor = structuredClone(z);
      const { rueckgaengig } = m.setzeTermin(ids, tagPlus(heute(), 3), '18:00');
      assert.notDeepEqual(z, davor);
      rueckgaengig();
      assert.deepEqual(z, davor, was);
    };
    pruefe(['p'], 'neu eingeplant');
    pruefe(['p', 'q'], 'zwei neue');
    m.inDenPlan('q');
    setzeAuswahl('q', 'lauch|g', false);
    pruefe(['p'], 'zweites Gericht dazu');
    m.setzeTermin(['q'], tagPlus(heute(), 5), '19:00');
    m.setzeTag(r.rezept('q'), r.rezept('q').bausteine[1], tagPlus(heute(), 5));
    pruefe(['q'], 'nur verschoben');
  });
});

test('„Kaufen <Gericht>" behält die Abwahl, wenn ein zweites Gericht kommt und geht', () => {
  mitGerichten({ p: ['Mehl', 'Zwiebeln'], q: ['Reis'] }, () => {
    m.inDenPlan('p');
    setzeAuswahl('p', 'mehl|g', false);
    m.inDenPlan('q');
    assert.equal(offen('p', 'mehl|g'), false);
    assert.equal(offen(null, 'mehl|g'), false);
    setzeAuswahl('p', 'zwiebeln|g', false);
    m.ausDemPlan('q');
    assert.equal(offen('p', 'mehl|g'), false);
    assert.equal(offen('p', 'zwiebeln|g'), false, 'inzwischen dort abgewählt');
    m.inDenPlan('q');
    setzeAuswahl('*', 'mehl|g', true);
    m.ausDemPlan('q');
    assert.equal(offen('p', 'mehl|g'), true, 'beide Seiten zeigen dieselbe Liste');
  });
});

test('ein Gericht, für das noch nicht eingekauft wird, öffnet nichts', () => {
  mitGerichten({ p: ['Zwiebeln'], q: ['Zwiebeln'] }, () => {
    m.inDenPlan('p');
    setzeAuswahl('p', 'zwiebeln|g', false);
    m.setzeTermin(['q'], tagPlus(heute(), 10), '19:00');
    assert.equal(offen(null, 'zwiebeln|g'), false);
    m.waehleFuerEinkauf('q', true);
    assert.equal(offen(null, 'zwiebeln|g'), true, 'jetzt kommt sein Bedarf dazu');
    setzeAuswahl('*', 'zwiebeln|g', false);
    m.waehleFuerEinkauf('q', false);
    m.waehleFuerEinkauf('q', true);
    assert.equal(offen(null, 'zwiebeln|g'), false, 'aus und wieder an ändert nichts');
  });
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

test('tagKnapp: in den nächsten 7 Tagen ohne Monat, sonst mit', () => {
  const am = (n) => tagPlus(heute(), n);
  assert.equal(tagKnapp('2099-01-02'), 'Fr 2.1.');
  assert.equal(tagKnapp(am(7)), tagDatum(am(7)));
  assert.match(tagKnapp(am(6)), /^\w\w \d+\.$/);
  assert.equal(tagKnapp(am(-1)), tagDatum(am(-1)));
});
