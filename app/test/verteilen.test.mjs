// Blatt „Auf Tage verteilen": mehrere Termine mit einer Rücknahme, das Weiterspringen und die Texte. Aufruf: node --test app/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept } from './umgebung.mjs';

const { z } = await import('../js/modell/stand.js');
const r = await import('../js/modell/rezepte.js');
const plan = await import('../js/modell/plan.js');
const v = await import('../js/modell/verteilen.js');
const { heute, tagPlus, tagDatum, tagKurz } = await import('../js/helfer.js');

r.daten.rezepte = ['a', 'b', 'c', 'd'].map((id) => ({ ...probeRezept(id), titel: id.toUpperCase() }));
const am = (n) => tagPlus(heute(), n);
const terminVon = (id) => { const e = plan.planEintrag(r.rezept(id)); return e && [e.datum, e.zeit]; };
function leer(...ids) {
  Object.assign(z, { plan: [], einkauf: {}, erledigt: {}, bereit: {}, kochen: {}, portionen: {}, timer: [] });
  ids.forEach(plan.inDenPlan);
}

test('setzeTermine: zwei Tage, eine Rücknahme stellt alles wieder her', () => {
  leer('a', 'b', 'c');
  const davor = structuredClone(z);
  const { rueckgaengig, umgelegt } = v.setzeTermine([{ rezept: 'a', datum: am(3) }, { rezept: 'b', datum: am(5) }], '18:30');
  assert.deepEqual(terminVon('a'), [am(3), '18:30']);
  assert.deepEqual(terminVon('b'), [am(5), '18:30']);
  assert.deepEqual(terminVon('c'), [null, '19:00'], 'ohne Tag bleibt ohne Termin');
  assert.deepEqual(umgelegt, []);
  assert.equal(plan.menues().length, 0);
  assert.equal(rueckgaengig(), true);
  assert.deepEqual(z, davor);
});

test('setzeTermine: zwei Gerichte am selben Tag werden ein Menü; ohne Uhrzeit gilt die übliche', () => {
  leer('a', 'b', 'c');
  const davor = structuredClone(z);
  const { rueckgaengig } = v.setzeTermine([{ rezept: 'c', datum: am(4) }, { rezept: 'a', datum: am(2) }, { rezept: 'b', datum: am(4) }], '');
  assert.deepEqual(['a', 'b', 'c'].map(terminVon), [[am(2), '19:00'], [am(4), '19:00'], [am(4), '19:00']]);
  assert.deepEqual(plan.menues().map((m) => m.gerichte.map((x) => x.id)), [['b', 'c']]);
  assert.equal(rueckgaengig(), true);
  assert.deepEqual(z, davor);
});

test('setzeTermine: wer zu einem Termin im Plan kommt, übernimmt dessen Zahl; die Rücknahme nimmt auch sie zurück', () => {
  leer('a', 'b', 'c');
  plan.setzeTermin(['c'], am(6), '19:00', 6);
  const davor = structuredClone(z);
  const { zahl, rueckgaengig } = v.setzeTermine([{ rezept: 'a', datum: am(6) }], '19:00');
  assert.equal(zahl, 6);
  assert.equal(r.portionen(r.rezept('a')), 6);
  rueckgaengig();
  assert.deepEqual(z, davor);
});

test('setzeTermine: Rückgängig geht nicht mehr, wenn ein Termin inzwischen anders gesetzt ist', () => {
  leer('a', 'b');
  const { rueckgaengig } = v.setzeTermine([{ rezept: 'a', datum: am(3) }, { rezept: 'b', datum: am(5) }], '19:00');
  plan.setzeTermin(['b'], am(8), '19:00');
  assert.equal(rueckgaengig(), false);
  assert.deepEqual(terminVon('a'), [am(3), '19:00'], 'nichts verändert');
});

test('Weiterspringen: das nächste ohne Tag, notfalls von vorn; haben alle einen, bleibt das aktive', () => {
  const ids = ['a', 'b', 'c'];
  assert.equal(v.naechstesAktive(ids, { a: am(1) }, 'a'), 'b');
  assert.equal(v.naechstesAktive(ids, { a: am(1), b: am(2) }, 'a'), 'c', 'überspringt Vergebenes');
  assert.equal(v.naechstesAktive(ids, { b: am(2), c: am(3) }, 'c'), 'a', 'von vorn');
  assert.equal(v.naechstesAktive(ids, { a: am(1), b: am(2), c: am(3) }, 'b'), 'b', 'alle vergeben');
});

test('ordneZu: zuordnen springt weiter, derselbe Tag noch einmal nimmt ihn weg, ein anderer Tag ersetzt ihn', () => {
  const ids = ['a', 'b', 'c'];
  let blatt = { ids, tage: {}, aktiv: 'a' };
  const tippe = (datum) => { const neu = v.ordneZu(blatt, datum); blatt = { ...blatt, tage: neu.tage, aktiv: neu.aktiv }; return neu.ansage; };
  assert.equal(tippe(am(1)), `A: ${tagKurz(am(1))} Jetzt B.`);
  assert.deepEqual([blatt.tage, blatt.aktiv], [{ a: am(1) }, 'b']);
  tippe(am(1));
  assert.deepEqual([blatt.tage, blatt.aktiv], [{ a: am(1), b: am(1) }, 'c'], 'derselbe Tag für ein zweites Gericht');
  blatt.aktiv = 'a';
  assert.equal(tippe(am(1)), 'A: kein Tag mehr.');
  assert.deepEqual([blatt.tage, blatt.aktiv], [{ b: am(1) }, 'a'], 'weggenommen, kein Weiterspringen');
  tippe(am(2));
  assert.equal(blatt.aktiv, 'c');
  assert.equal(tippe(am(3)), `C: ${tagKurz(am(3))}`, 'alle haben einen Tag');
  assert.equal(blatt.aktiv, 'c');
  tippe(am(4));
  assert.deepEqual([blatt.tage.c, blatt.aktiv], [am(4), 'c'], 'ein anderer Tag ersetzt');
  const vorher = z.plan;
  z.plan = [{ rezept: 'a', datum: null }, { rezept: 'b', datum: null }, { rezept: 'c', datum: null }];
  assert.deepEqual(v.zuordnungVon(blatt), [{ rezept: 'a', datum: am(2) }, { rezept: 'b', datum: am(1) }, { rezept: 'c', datum: am(4) }]);
  // Was inzwischen einen Termin hat oder nicht mehr im Plan steht, setzt das Blatt nicht mehr.
  z.plan = [{ rezept: 'a', datum: null }, { rezept: 'b', datum: am(9) }];
  assert.deepEqual(v.zuordnungVon(blatt), [{ rezept: 'a', datum: am(2) }]);
  z.plan = vorher;
});

test('Unterzeile: kein Tag, Tag mit Portionen, „zusammen mit" aus Blatt und Plan', () => {
  leer('a', 'b', 'c', 'd');
  plan.setzeTermin(['d'], am(2), '19:00');
  const blatt = { ids: ['a', 'b', 'c'], tage: { a: am(1), b: am(1), c: am(2) }, aktiv: 'a', zeit: '19:00' };
  assert.equal(v.unterzeile({ ...blatt, tage: {} }, 'a'), 'noch kein Tag');
  assert.equal(v.unterzeile({ ...blatt, tage: { a: am(1) } }, 'a'), `${tagDatum(am(1))} · 2 Portionen`);
  assert.equal(v.unterzeile(blatt, 'a'), `${tagDatum(am(1))} · 2 Portionen · zusammen mit B`);
  assert.equal(v.unterzeile(blatt, 'c'), `${tagDatum(am(2))} · 2 Portionen · zusammen mit D`, 'schon im Plan');
  assert.equal(v.unterzeile({ ...blatt, zeit: '20:00' }, 'c'), `${tagDatum(am(2))} · 2 Portionen`, 'andere Uhrzeit: kein gemeinsames Essen');
  const voll = { ...blatt, tage: { a: am(2), b: am(2), c: am(2) } };
  assert.equal(v.unterzeile(voll, 'a'), `${tagDatum(am(2))} · 2 Portionen · zusammen mit B und 2 weitere`);
  assert.equal(v.unterzeile({ ...voll, tage: { a: am(2), b: am(2) } }, 'a'), `${tagDatum(am(2))} · 2 Portionen · zusammen mit B und 1 weiteres`);
  plan.setzeTermin(['d'], am(2), '19:00', 6);
  assert.equal(v.unterzeile(blatt, 'c'), `${tagDatum(am(2))} · 6 Portionen · zusammen mit D`, 'übernimmt die Zahl des Termins');
});

test('Texte: Hauptaktion und Meldung', () => {
  assert.equal(v.hauptText(0), 'Termine setzen');
  assert.equal(v.hauptText(1), '1 Termin setzen');
  assert.equal(v.hauptText(3), '3 Termine setzen');
  const zu = [{ rezept: 'a', datum: am(9) }, { rezept: 'b', datum: am(8) }, { rezept: 'c', datum: am(12) }];
  assert.equal(v.termineText(zu, {}), `3 Termine gesetzt · ${tagDatum(am(8))} bis ${tagDatum(am(12))}`);
  assert.equal(v.termineText([zu[0], { rezept: 'b', datum: am(9) }], {}), `2 Termine gesetzt · ${tagDatum(am(9))}`);
  assert.equal(v.termineText([zu[0]], { umgelegt: [], zahl: null }), plan.terminText(am(9), []));
  assert.equal(v.termineText([zu[0]], { umgelegt: [], zahl: 6 }), plan.terminText(am(9), [], 6));
});

test('verteilBild: Zeilen, Namen für den Bildschirmleser, Hauptaktion, an wen ein Tag vergeben ist', () => {
  leer('a', 'b', 'c');
  const blatt = { ids: ['a', 'b', 'c'], tage: { a: am(3), c: am(3) }, aktiv: 'b', zeit: '19:00' };
  const bild = v.verteilBild(blatt);
  assert.deepEqual(bild.zeilen.map((x) => [x.id, x.aktiv, x.datum]), [['a', false, am(3)], ['b', true, null], ['c', false, am(3)]]);
  assert.deepEqual(bild.zeilen.map((x) => x.ansage), [`A, ${tagKurz(am(3))}`, 'B, noch kein Tag', `C, ${tagKurz(am(3))}`]);
  assert.equal(bild.zeilen[1].unter, 'noch kein Tag');
  assert.equal(bild.aktivName, 'B');
  assert.equal(bild.haupt, '2 Termine setzen');
  assert.equal(bild.gewarnt, false);
  assert.deepEqual(v.vergebenAn(blatt, am(3)), ['A', 'C']);
  assert.deepEqual(v.vergebenAn({ ...blatt, aktiv: 'a' }, am(3)), ['C'], 'ohne das aktive Gericht');
  assert.deepEqual(v.vergebenAn(blatt, am(4)), []);
});

test('verteilBild: Warnung je Gericht, wenn der Termin so nicht zu halten ist', () => {
  const lang = { id: 'lang', titel: 'Lang', portionen: 2, bausteine: [{ id: 't', name: 'T', arbeit: 10, zutaten: [], vorab: { tage: 0, lagerung: null, hinweis: null },
    schritte: [{ id: 's01', text: 'Schmoren.', timer: 600, frei: true, waehrend: null }, { id: 's02', text: 'Anrichten.', waehrend: null }] }] };
  const alle = r.daten.rezepte;
  r.daten.rezepte = [...alle, lang];
  try {
    leer('a', 'lang');
    const jetzt = new Date(); jetzt.setHours(10, 0, 0, 0);
    const bild = v.verteilBild({ ids: ['a', 'lang'], tage: { lang: heute() }, aktiv: 'a', zeit: '12:00' }, jetzt.getTime());
    assert.equal(bild.gewarnt, true);
    const [, zeile] = bild.zeilen;
    assert.ok(zeile.warnung.text, 'die erste Warnung');
    assert.equal(zeile.mehr, '');
    assert.ok(zeile.ansage.startsWith(`Lang, ${tagKurz(heute())}, ${zeile.warnung.text}`));
    assert.equal(bild.zeilen[0].warnung, null);
  } finally { r.daten.rezepte = alle; }
});
