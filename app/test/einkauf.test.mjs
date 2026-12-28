// Einkaufsliste.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const e = await import('../js/modell/einkauf.js');
const { z } = await import('../js/modell/stand.js');

const zutat = (menge, einheit, name, mehr) => ({ menge, einheit, name, ...mehr });
const rezept = (id, bausteine) => ({ id, titel: `Titel ${id}`, kurztitel: id, portionen: 2, bausteine });
daten.vorrat = ['Salz'];
const a = rezept('A', [
  { id: 'eins', name: 'Eins', zutaten: [zutat(1, 'kg', 'Mehl'), zutat(2, 'g', 'Salz')] },
  { id: 'zwei', name: 'Zwei', zutaten: [zutat(200, 'g', 'Mehl'), zutat(null, '', 'Pfeffer', { vorrat: true })] }
]);
const b = rezept('B', [
  { id: 'eins', name: 'Eins', zutaten: [zutat(300, 'g', 'mehl'), zutat(100, 'ml', 'Milch')] },
  { id: 'fond', name: 'Fond', zukaufen: zutat(500, 'ml', 'Fond'), zutaten: [zutat(1, '', 'Knochen')] }
]);

test('einkaufsListe fasst gleiche Zutaten mehrerer Gerichte zusammen und nennt das Gericht', () => {
  const { kaufen, vorrat } = e.einkaufsListe([a, b]);
  const mehl = kaufen.find((x) => x.key === 'mehl|g');
  assert.equal(mehl.menge, 1500);
  assert.deepEqual(mehl.teile.map((t) => [t.woher, t.menge]), [['A', 1200], ['B', 300]]);
  assert.deepEqual(kaufen.map((x) => x.name), ['Mehl', 'Milch', 'Fond'], 'Zukaufen ist voreingestellt');
  assert.deepEqual(vorrat.map((x) => x.name), ['Salz', 'Pfeffer']);
});

test('einkaufsListe für ein Gericht nennt den Baustein; Erledigtes und Selbstgemachtes zählen richtig', () => {
  const mehl = e.einkaufsListe(a).kaufen[0];
  assert.deepEqual(mehl.teile.map((t) => t.woher), ['Eins', 'Zwei']);
  z.erledigt.A = { eins: true };
  assert.equal(e.einkaufsListe(a).kaufen[0].menge, 200);
  z.einkauf.B = { zukauf: { fond: false }, auswahl: {} };
  assert.ok(e.einkaufsListe(b).kaufen.some((x) => x.name === 'Knochen'));
  z.portionen.B = 4;
  assert.equal(e.einkaufsListe(b).kaufen[0].menge, 600);
});

test('Vorrat nur beim vollen Namen', () => {
  assert.ok(e.istVorrat(zutat(1, 'g', 'salz')));
  assert.ok(!e.istVorrat(zutat(1, 'g', 'Salz, grob')));
  assert.ok(e.istVorrat(zutat(1, 'g', 'Salz, grob', { vorrat: true })));
});

test('Einheiten werden zusammengezählt und passend gebeugt', () => {
  const r = rezept('E', [{ id: 'x', name: 'X', zutaten: [
    zutat(1, 'Zehe', 'Knoblauch'), zutat(2, 'Zehen', 'Knoblauch'),
    zutat(0.5, 'Zweige', 'Rosmarin'), zutat(0.5, 'Zweig', 'Rosmarin'),
    zutat(2, 'Stk.', 'Anis'), zutat(1, 'Stück', 'Anis'), zutat(1, 'Blatt', 'Gelatine'), zutat(2, 'Blatt', 'Gelatine'),
    zutat(1, 'Prisen', 'Zimt'), zutat(2, 'Dose', 'Tomaten')
  ] }]);
  assert.deepEqual(e.einkaufsListe(r).kaufen.map((x) => [x.menge, x.einheit]),
    [[3, 'Zehen'], [1, 'Zweig'], [3, 'Stück'], [3, 'Blätter'], [1, 'Prise'], [2, 'Dosen']]);
});

test('Zukaufen ist voreingestellt, für Liste und Plan gleich', async () => {
  const { geplant } = await import('../js/modell/plan.js');
  const r = rezept('F', [b.bausteine[1], b.bausteine[0]]);
  assert.ok(e.wirdGekauft(r, r.bausteine[0]));
  assert.ok(!e.wirdGekauft(r, r.bausteine[1]));
  assert.deepEqual(geplant(r).map((x) => x.id), ['eins']);
  z.einkauf.F = { zukauf: { fond: false }, auswahl: {} };
  assert.deepEqual(geplant(r).map((x) => x.id), ['fond', 'eins']);
});

test('Einkauf-Vorauswahl: die nächsten 7 Tage und alles ohne Termin; Antippen gilt', async () => {
  const { heute, tagPlus, tagMinus } = await import('../js/helfer.js');
  const eintrag = (name, inTagen, mehr) => ({ rezept: name, datum: inTagen == null ? null : tagPlus(heute(), inTagen), zeit: '19:00', ...mehr });
  const wahl = (...liste) => e.einkaufsWahl(liste).map((x) => x.rezept);
  assert.deepEqual(wahl(eintrag('bald', 3), eintrag('spaet', 20), eintrag('offen', null)), ['bald', 'offen']);
  assert.deepEqual(wahl(eintrag('spaeter', 30), eintrag('frueher', 9), eintrag('offen', null)), ['offen']);
  assert.deepEqual(wahl(eintrag('erstes', null), eintrag('zweites', null)), ['erstes', 'zweites']);
  assert.deepEqual(wahl(eintrag('siebter', 7), eintrag('achter', 8)), ['siebter']);
  assert.ok(e.erstSpaeter(eintrag('achter', 8)) && !e.erstSpaeter(eintrag('siebter', 7)) && !e.erstSpaeter(eintrag('offen', null)));
  assert.deepEqual(wahl({ rezept: 'alt', datum: tagMinus(heute(), 2), zeit: '19:00' }, eintrag('offen', null)), ['offen']);
  assert.deepEqual(wahl(eintrag('einzig', null)), ['einzig']);
  assert.deepEqual(wahl(eintrag('einzig', null, { einkauf: false })), []);
  assert.deepEqual(wahl(eintrag('bald', 1), eintrag('dazu', 40, { einkauf: true })), ['bald', 'dazu']);
});

test('Eine Zutat mit `statt` ersetzt eine andere: Gekauft wird nur die erste, im Rezept stehen beide', () => {
  const r = { id: 'sauce', titel: 'Sauce', portionen: 2, bausteine: [{ id: 'basis', name: 'Basis', schritte: [], zutaten: [
    { menge: 100, einheit: 'ml', name: 'Demi-Glace' }, { menge: 300, einheit: 'ml', name: 'Kalbsfond, dunkel', statt: 'Demi-Glace' }] }] };
  assert.deepEqual(e.einkaufsListe([r]).kaufen.map((x) => x.name), ['Demi-Glace']);
  assert.deepEqual(e.alleZutaten(r).map((x) => x.name), ['Demi-Glace', 'Kalbsfond, dunkel']);
});

test('Ersatzzutat (`statt`): steht nicht als eigene Zeile, aber als „oder …" bei der Ware, die sie ersetzt; Mengen wachsen mit', async () => {
  const { einkaufsListe, oderText } = await import('../js/modell/einkauf.js');
  const r = { id: 'oder-probe', titel: 'Probe', portionen: 2, bausteine: [{ id: 'sauce', name: 'Sauce', vorab: { tage: 0 }, schritte: [], zutaten: [
    { menge: 120, einheit: 'ml', name: 'Demi-Glace' },
    { menge: 300, einheit: 'ml', name: 'Kalbsfond, dunkel', statt: 'Demi-Glace' },
    { menge: 100, einheit: 'ml', name: 'Sahne' }] }] };
  const { kaufen } = einkaufsListe(r);
  assert.deepEqual(kaufen.map((x) => x.name), ['Demi-Glace', 'Sahne']);
  assert.equal(oderText(kaufen[0]), 'oder 300 ml Kalbsfond, dunkel');
  assert.equal(oderText(kaufen[1]), '');
});
