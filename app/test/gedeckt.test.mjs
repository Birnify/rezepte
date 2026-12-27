// Einkauf mit Mengen (konzept-verbesserung.md 7.2 bis 7.4): Kaufeinheiten, was schon da ist, und die Haken früherer Fassungen.
import './umgebung.mjs';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { probeRezept } from './umgebung.mjs';

const { z, speichern } = await import('../js/modell/stand.js');
const { daten, setzePortionen, hakeAb, rezept } = await import('../js/modell/rezepte.js');
const plan = await import('../js/modell/plan.js');
const { setzeZukauf, einkaufsListe } = await import('../js/modell/einkauf.js');
const g = await import('../js/modell/gedeckt.js');
const { kaufPosten, angabe, heutigerPosten } = await import('../js/modell/posten.js');
const { bereinigt } = await import('../js/modell/pruefung.js');
const { heute, tagPlus } = await import('../js/helfer.js');

const TAG = 24 * 3600000;
/** Ein Rezept für 2; je Teil eine Liste [menge, einheit, name, vorrat]. */
function gericht(id, teile, dazu = {}) {
  const r = probeRezept(id);
  return { ...r, titel: id, portionen: 2, bausteine: Object.entries(teile).map(([bid, zutaten]) => ({
    ...r.bausteine[0], id: bid, name: bid, zukaufen: undefined, haltbar: undefined, ...dazu[bid],
    zutaten: zutaten.map(([menge, einheit, name, vorrat]) => ({ menge, einheit, name, ...(vorrat && { vorrat }) }))
  })) };
}
const TABELLE = {
  Zwiebeln: { gramm: { Stück: 80 }, einheit: 'g' },
  Ei: { gramm: { Stück: 50 }, einheit: 'Stück' },
  Eigelb: { gramm: { Stück: 18 }, kauf: 'Ei' },
  Butter: { gramm: { ml: 0.95 }, einheit: 'g' },
  'Butter, kalt': { kauf: 'Butter' },
  Petersilie: { gramm: { Bund: 40 }, einheit: 'Bund' }
};
function lade(...rezepte) {
  Object.assign(daten, { rezepte, umrechnung: TABELLE, vorrat: [], alteNamen: {}, abteilungen: {} });
  Object.assign(z, { plan: [], einkauf: {}, erledigt: {}, bereit: {}, kochen: {}, portionen: {}, timer: [] });
}
const bild = (liste = '*') => { const { kaufen, vorrat } = g.einkaufsBild(liste); return [...kaufen, ...vorrat]; };
const zeile = (key, liste) => bild(liste).find((x) => x.key === key);
const offen = (key, liste) => zeile(key, liste)?.fehlt?.menge ?? 0;
const gedeckt = () => z.einkauf['*']?.gedeckt ?? {};

beforeEach(() => lade());

// ---------- Kaufeinheit ----------

test('Kaufeinheit: Stück und Gramm werden eine Zeile, Eigelb zu Eiern, Löffel zu Gramm; Gezähltes ganz', () => {
  lade(gericht('a', { x: [[2, null, 'Zwiebeln'], [36, 'g', 'Eigelb'], [1, 'EL', 'Butter, kalt'], [10, 'g', 'Petersilie']] }),
    gericht('b', { x: [[100, 'g', 'Zwiebel'], [1, null, 'Ei'], [50, 'g', 'Butter']] }));
  const { kaufen } = einkaufsListe(daten.rezepte);
  assert.deepEqual(kaufen.map((x) => [x.menge, x.einheit, x.name]), [[260, 'g', 'Zwiebeln'], [3, '', 'Eier'], [64, 'g', 'Butter'], [1, 'Bund', 'Petersilie']]);
  assert.deepEqual(kaufen[0].teile.map((x) => [x.menge, x.woher]), [[160, 'a'], [100, 'b']]);
});

test('was sich nicht umrechnen lässt, bleibt eine eigene Zeile; ohne Menge schließt sich der Ware an', () => {
  lade(gericht('a', { x: [[1, 'Bund', 'Dill'], [5, 'g', 'Dill'], [null, null, 'Zwiebeln'], [50, 'g', 'Zwiebeln']] }));
  assert.deepEqual(einkaufsListe(daten.rezepte).kaufen.map((x) => [x.menge, x.einheit, x.name]), [[1, 'Bund', 'Dill'], [5, 'g', 'Dill'], [50, 'g', 'Zwiebeln']]);
  assert.deepEqual(kaufPosten({ name: 'Zwiebeln', menge: 1, einheit: 'Prise' }, 1).menge, null);
});

test('angabe: Gezähltes aufgerundet, Umgerechnetes ganz, drei Teelöffel als Esslöffel', () => {
  assert.deepEqual(angabe(2.1, ''), { menge: 2, einheit: '' });
  assert.deepEqual(angabe(2.4, 'Zehe'), { menge: 3, einheit: 'Zehen' });
  assert.deepEqual(angabe(14.25, 'g', { anders: true }), { menge: 14, einheit: 'g' });
  assert.deepEqual(angabe(4.5, 'TL', { anders: true }), { menge: 1.5, einheit: 'EL' });
  assert.deepEqual(angabe(null, 'g'), { menge: null, einheit: '' });
});

// ---------- Was da ist ----------

test('abwählen heißt „habe ich": Kommt Bedarf dazu, ist nur der Rest offen', () => {
  lade(gericht('a', { x: [[150, 'g', 'Zwiebeln']] }), gericht('b', { x: [[250, 'g', 'Zwiebeln']] }));
  plan.inDenPlan('a');
  g.setzeAuswahl('*', 'zwiebeln|g', false);
  assert.deepEqual([offen('zwiebeln|g'), zeile('zwiebeln|g').zustand], [0, 'habe']);
  plan.inDenPlan('b');
  const x = zeile('zwiebeln|g');
  assert.deepEqual([x.zustand, x.fehlt, x.hast, x.menge], ['rest', { menge: 250, einheit: 'g' }, { menge: 150, einheit: 'g' }, 400]);
  assert.deepEqual(g.offeneZeilen(g.einkaufsBild('*')).map((y) => [y.menge, y.name]), [[250, 'Zwiebeln']], 'an Bring und Picnic geht nur der Rest');
  g.setzeAuswahl('*', 'zwiebeln|g', true);
  assert.equal(offen('zwiebeln|g'), 400);
});

test('400 g im Wagen, ein Gericht mit 150 g gekocht: 250 g bleiben gedeckt; der Haken zurück bringt alles wieder', () => {
  lade(gericht('a', { x: [[150, 'g', 'Zwiebeln']], y: [[1, 'g', 'Salz']] }), gericht('b', { x: [[250, 'g', 'Zwiebeln']] }));
  plan.inDenPlan('a');
  plan.inDenPlan('b');
  g.setzeImWagen('*', 'zwiebeln|g', true);
  hakeAb(rezept('a'), 'x', true);
  assert.deepEqual([gedeckt()['zwiebeln|g'], offen('zwiebeln|g')], [{ wagen: 250 }, 0]);
  hakeAb(rezept('a'), 'x', false);
  assert.deepEqual([gedeckt()['zwiebeln|g'], offen('zwiebeln|g')], [{ wagen: 400 }, 0]);
  setzePortionen(rezept('b'), 4);
  assert.equal(offen('zwiebeln|g'), 250);
  hakeAb(rezept('a'), 'x', true);
  assert.equal(offen('zwiebeln|g'), 250, 'was schon fehlte, fehlt weiter');
});

test('Portionen sinken, Gericht geht, Zukauf: nur auf den neuen Bedarf begrenzt, zuerst „habe ich"', () => {
  const zukauf = { x: { zukaufen: { name: 'Jus im Glas', menge: 1, einheit: 'Glas' } } };
  lade(gericht('a', { x: [[100, 'g', 'Zwiebeln']] }, zukauf), gericht('b', { x: [[300, 'g', 'Zwiebeln']] }));
  setzeZukauf('a', 'x', false);
  plan.inDenPlan('a');
  g.setzeAuswahl('*', 'zwiebeln|g', false); // 100 daheim
  plan.inDenPlan('b');
  g.setzeImWagen('*', 'zwiebeln|g', true); // 300 im Wagen
  assert.deepEqual(gedeckt()['zwiebeln|g'], { habe: 100, wagen: 300 });
  setzePortionen(rezept('b'), 1); // Bedarf 250
  assert.deepEqual(gedeckt()['zwiebeln|g'], { wagen: 250 });
  setzeZukauf('a', 'x', true); // Bedarf 150
  assert.deepEqual(gedeckt()['zwiebeln|g'], { wagen: 150 });
  plan.ausDemPlan('b');
  assert.equal(gedeckt()['zwiebeln|g'], undefined, 'kein Gericht braucht sie mehr');
});

test('der Haken am Gericht ändert nur die Anzeige', () => {
  lade(gericht('a', { x: [[100, 'g', 'Zwiebeln']] }), gericht('b', { x: [[300, 'g', 'Zwiebeln']] }));
  plan.inDenPlan('a');
  plan.inDenPlan('b');
  g.setzeImWagen('*', 'zwiebeln|g', true);
  plan.waehleFuerEinkauf('b', false);
  assert.deepEqual([zeile('zwiebeln|g').menge, offen('zwiebeln|g'), gedeckt()['zwiebeln|g']], [100, 0, { wagen: 400 }]);
  plan.waehleFuerEinkauf('b', true);
  assert.equal(offen('zwiebeln|g'), 0);
});

test('auch ein Bruchteil von einem Stück steht auf der Liste; ist etwas da, zählt so ein kleiner Rest nicht', () => {
  lade(gericht('a', { x: [[5, 'g', 'Ei']] }), gericht('b', { x: [[50, 'g', 'Ei']] }));
  plan.inDenPlan('a');
  assert.deepEqual([offen('ei|'), zeile('ei|').zustand], [1, 'offen']);
  g.setzeAuswahl('*', 'ei|', false);
  plan.inDenPlan('b');
  assert.equal(offen('ei|'), 0);
});

test('Zutat ohne Menge: ja oder nein, bis die Zeile verschwindet', () => {
  lade(gericht('a', { x: [[null, null, 'Kresse']], y: [[1, 'g', 'Salz']] }), gericht('b', { x: [[null, null, 'Kresse']] }));
  plan.inDenPlan('a');
  g.setzeAuswahl('*', 'kresse|', false);
  plan.inDenPlan('b');
  assert.equal(zeile('kresse|').zustand, 'habe');
  hakeAb(rezept('a'), 'x', true);
  assert.equal(zeile('kresse|').zustand, 'habe');
  plan.ausDemPlan('b');
  assert.deepEqual([zeile('kresse|'), gedeckt()['kresse|']], [undefined, undefined]);
});

test('Vorrat steht nicht auf der Liste, bis man ihn anhakt; braucht ihn jemand zum Kaufen, ist er offen', () => {
  lade(gericht('a', { x: [[10, 'g', 'Salz', true]] }));
  plan.inDenPlan('a');
  assert.deepEqual([zeile('salz|g').zustand, g.gewaehlt('*', 'salz|g', true)], ['vorrat', false]);
  g.setzeAuswahl('*', 'salz|g', true);
  assert.deepEqual([zeile('salz|g').zustand, offen('salz|g')], ['offen', 10]);
  g.setzeImWagen('*', 'salz|g', true);
  assert.equal(zeile('salz|g').zustand, 'wagen');
  g.setzeImWagen('*', 'salz|g', false);
  g.setzeAuswahl('*', 'salz|g', false);
  assert.deepEqual([zeile('salz|g').zustand, gedeckt()], ['vorrat', {}]);
});

test('Lesen ändert nichts am Stand', () => {
  lade(gericht('a', { x: [[100, 'g', 'Zwiebeln']] }));
  plan.inDenPlan('a');
  z.einkauf = { a: { zukauf: {}, auswahl: { 'zwiebeln|g': false } } };
  const vorher = structuredClone(z);
  assert.equal(offen('zwiebeln|g'), 0);
  g.gewaehlt('a', 'zwiebeln|g', false);
  g.geordneterEinkauf();
  assert.deepEqual(z, vorher);
});

test('„Kaufen <Gericht>" ohne Plan: eigene Liste, verfällt 7 Tage nach der letzten Änderung', () => {
  lade(gericht('a', { x: [[100, 'g', 'Zwiebeln']] }));
  g.setzeAuswahl('a', 'zwiebeln|g', false);
  const { um } = z.einkauf.a;
  assert.equal(offen('zwiebeln|g', 'a'), 0);
  g.ordneEinkauf(um + 7 * TAG);
  assert.ok(z.einkauf.a.gedeckt, 'am siebten Tag noch da');
  g.ordneEinkauf(um + 7 * TAG + 1);
  assert.deepEqual(z.einkauf.a, { zukauf: {}, auswahl: {} });
});

test('Kaufeinheit geändert: Gedecktes wird umgerechnet', () => {
  lade(gericht('a', { x: [[4, null, 'Zwiebeln']] }));
  plan.inDenPlan('a');
  z.einkauf['*'] = { zukauf: {}, auswahl: {}, gedeckt: { 'zwiebel|': { habe: 2 } } };
  speichern();
  assert.deepEqual(gedeckt(), { 'zwiebeln|g': { habe: 160 } });
  assert.deepEqual(heutigerPosten('eigelb|g', 36).key, 'ei|');
});

// ---------- Haken früherer Fassungen ----------

test('alte Haken: ein Gericht unter seinem Namen, mehrere unter „*"; umbenannte Zutaten finden ihren alten Namen', () => {
  const [a, b] = [gericht('a', { x: [[2, null, 'Zwiebeln'], [5, 'g', 'Petersilie, glatt'], [9, 'g', 'Salz', true]] }), gericht('b', { x: [[100, 'g', 'Zwiebeln'], [1, 'l', 'Milch']] })];
  lade(a, b);
  daten.alteNamen = { 'a/x': { 'Petersilie, glatt': 'Petersilie' } };
  z.plan = [{ rezept: 'a', datum: null, tage: {} }];
  z.einkauf = { a: { zukauf: { x: false }, auswahl: { 'petersilie|g': false, 'salz|g': true } } };
  g.ordneEinkauf();
  assert.deepEqual([offen('petersilie, glatt|g'), offen('salz|g'), offen('zwiebeln|g')], [0, 9, 160]);
  assert.deepEqual(z.einkauf.a, { zukauf: { x: false }, auswahl: {} }, 'die Entscheidung bleibt, der Eingang ist leer');

  z.plan.push({ rezept: 'b', datum: null, tage: {} });
  z.einkauf = { '*': { zukauf: {}, auswahl: { 'zwiebel|': false, 'milch|ml': false } } };
  g.ordneEinkauf();
  assert.deepEqual([offen('zwiebeln|g'), offen('milch|ml')], [100, 0], 'nur die Stückzeile war abgewählt, die Grammzeile bleibt offen');
});

test('alte Haken gelten nur für Gerichte, für die eingekauft wird', () => {
  lade(gericht('a', { x: [[100, 'g', 'Zwiebeln']] }), gericht('b', { x: [[50, 'g', 'Zwiebeln']] }));
  z.plan = [{ rezept: 'a', datum: null, tage: {} }, { rezept: 'b', datum: tagPlus(heute(), 20), zeit: '19:00', tage: {} }];
  z.einkauf = { '*': { zukauf: {}, auswahl: { 'zwiebeln|g': false } } };
  g.ordneEinkauf();
  assert.deepEqual(gedeckt(), { 'zwiebeln|g': { habe: 100 } });
});

test('schon gemachte Teile ziehen beim Umwandeln nichts ab', () => {
  lade(gericht('a', { x: [[100, 'g', 'Zwiebeln']], y: [[60, 'g', 'Zwiebeln']] }));
  z.plan = [{ rezept: 'a', datum: null, tage: {} }];
  z.erledigt = { a: { x: true } };
  z.einkauf = { a: { zukauf: {}, auswahl: { 'zwiebeln|g': false } } };
  g.ordneEinkauf();
  g.ordneEinkauf();
  assert.deepEqual(gedeckt(), { 'zwiebeln|g': { habe: 60 } });
});

test('die Prüfung lässt die neuen Felder durch und verwirft Unsinn darin', () => {
  const leer = { portionen: {}, plan: [], erledigt: {}, bereit: {}, kochen: {}, timer: [], sterne: {} };
  const pruefe = (einkauf) => { const x = bereinigt({ ...leer, einkauf }); return (x.stand ?? x).einkauf; };
  const gut = { '*': { zukauf: {}, auswahl: {}, gedeckt: { 'ei|': { habe: 2, wagen: true, will: true } }, gekocht: { 'a/x': { 'ei|': { habe: 1 } } }, um: Date.now() } };
  assert.deepEqual(pruefe(gut), gut);
  const schlecht = pruefe({ '*': { zukauf: {}, auswahl: {}, gedeckt: { 'ei|': { habe: -1, wagen: 'x', will: 7 } } } });
  assert.deepEqual(schlecht['*'].gedeckt['ei|'] ?? {}, {});
});

// ---------- Abteilungen und die echten Daten ----------

test('nach Abteilung in der Reihenfolge des Ladens; Unbekanntes unter der letzten', () => {
  lade(gericht('a', { x: [[1, 'l', 'Milch'], [100, 'g', 'Zwiebeln'], [1, 'g', 'Quarkstaub']] }));
  daten.abteilungen = { Obst: ['Zwiebeln'], Kühlregal: ['Milch'], Sonstiges: [] };
  const alle = g.nachAbteilung(einkaufsListe(daten.rezepte).kaufen);
  assert.deepEqual(alle.map((a) => [a.name, a.zeilen.map((x) => x.name)]), [['Obst', ['Zwiebeln']], ['Kühlregal', ['Milch']], ['Sonstiges', ['Quarkstaub']]]);
});

test('alle Rezepte zusammen: je Ware genau eine Zeile, jede in einer Abteilung', () => {
  const lies = (pfad) => JSON.parse(readFileSync(new URL(`../../${pfad}`, import.meta.url), 'utf8'));
  const ordner = fileURLToPath(new URL('../../rezepte/', import.meta.url));
  Object.assign(daten, {
    rezepte: readdirSync(ordner).filter((x) => x.endsWith('.json')).map((x) => lies(`rezepte/${x}`)),
    vorrat: lies('daten/vorrat.json'), umrechnung: lies('daten/umrechnung.json'), abteilungen: lies('daten/abteilungen.json')
  });
  const { kaufen, vorrat } = einkaufsListe(daten.rezepte);
  const waren = [...kaufen, ...vorrat].map((x) => x.key.slice(0, x.key.lastIndexOf('|')));
  assert.deepEqual(waren.filter((x, i) => waren.indexOf(x) !== i), []);
  assert.equal(g.nachAbteilung([...kaufen, ...vorrat]).flatMap((a) => a.zeilen).length, waren.length);
});
