// „Kochen" auf der Planseite: Was steht heute zur Wahl, und wohin führt jede Zeile?
import test from 'node:test';
import assert from 'node:assert/strict';
import { mitIds } from './umgebung.mjs';

const { daten, hakeAb } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const { heute, tagPlus, tagMinus, tagKurz } = await import('../js/helfer.js');
const plan = await import('../js/modell/plan.js');
const k = await import('../js/modell/kochen.js');
const v = await import('../js/modell/vorgang.js');
const f = await import('../js/modell/kochfolge.js');
const { posten } = await import('../js/modell/tagesplan.js');
const { kochWahl } = await import('../js/modell/kochwahl.js');

const teil = (id, tage, arbeit) => ({ id, name: id, arbeit, vorab: { tage }, zutaten: [], schritte: mitIds([{ text: 'Rühren.', timer: null, waehrend: null }, { text: 'Weiter rühren.', timer: null, waehrend: null }]) });
/** Zwei Teile: „vor" am Vortag, „frisch" am Esstag. */
const gericht = (id, kategorie = 'Hauptspeise') => ({ id, titel: id, kategorie, portionen: 2, bausteine: [teil('vor', 1, 20), teil('frisch', 0, 10)] });

const morgen = tagPlus(heute(), 1);
function neu(...ids) {
  Object.assign(z, { plan: [], kochen: {}, timer: [], abgehakt: {} });
  daten.rezepte = ids.map((id) => gericht(id));
  return daten.rezepte;
}
const wahl = (essen) => kochWahl(posten(), essen);
const zeilen = (g) => g.gerichte.map((x) => [x.r.id, x.stand, x.dazu, x.href]);

test('Heute ein Essen, für morgen drei Vorbereitungen: zwei Gruppen, die Vorbereitungen auch zusammen', () => {
  const [mantu] = neu('mantu', 'bete', 'raviolo', 'ananas');
  plan.setzeTermin(['mantu'], heute(), '19:00');
  plan.setzeTermin(['bete', 'raviolo', 'ananas'], morgen, '19:00');
  const { gruppen, laeuft, einzig } = wahl([{ zeit: '19:00', anfang: { text: 'Anfangen um 16:20' } }]);
  assert.deepEqual([laeuft, einzig], [false, null]);
  assert.deepEqual(gruppen.map((g) => g.titel), ['Essen heute um 19:00', `Vorbereiten für ${tagKurz(morgen)}`]);
  assert.equal(gruppen[0].zusammen, null);
  assert.deepEqual(gruppen[0].gerichte[0], { r: mantu, minuten: 30, offen: 2, von: 2, alt: false, stand: null, dazu: false, href: '#/bereit/mantu', anfang: 'Anfangen um 16:20' });
  assert.deepEqual(zeilen(gruppen[1]).map(([id, , , href]) => [id, href]), [['bete', '#/bereit/bete'], ['raviolo', '#/bereit/raviolo'], ['ananas', '#/bereit/ananas']]);
  assert.deepEqual(gruppen[1].gerichte.map((x) => [x.minuten, x.offen, x.von, x.anfang]), [[20, 1, 2, ''], [20, 1, 2, ''], [20, 1, 2, '']]);
  const { zusammen } = gruppen[1];
  assert.deepEqual([zusammen.text, zusammen.minuten, zusammen.href, zusammen.anfang], ['Alle drei zusammen', 60, `#/bereit/${plan.menues()[0].id}`, '']);
});

test('Nur Vorbereitungen heute: „Kochen" gibt es trotzdem; bei einem Gericht ohne Blatt', () => {
  neu('bete');
  plan.setzeTermin(['bete'], morgen, '19:00');
  assert.equal(wahl().einzig.href, '#/bereit/bete');
  hakeAb(daten.rezepte[0], 'vor', true);
  assert.deepEqual(wahl(), { gruppen: [], laeuft: false, einzig: null });
});

test('Läuft ein Gericht, führt seine Zeile zurück ins Kochen, und die anderen bleiben wählbar', () => {
  const [mantu, bete, raviolo] = neu('mantu', 'bete', 'raviolo', 'ananas');
  plan.setzeTermin(['mantu'], heute(), '19:00');
  plan.setzeTermin(['bete', 'raviolo', 'ananas'], morgen, '19:00');
  const id = k.kocheTeile(mantu, mantu.bausteine);
  assert.equal(wahl().laeuft, true);
  assert.deepEqual(zeilen(wahl().gruppen[0]), [['mantu', 'laeuft', false, `#/kochen/${encodeURIComponent(id)}`]]);
  assert.deepEqual(wahl().gruppen[1].gerichte.map((x) => [x.stand, x.dazu]), [[null, false], [null, false], [null, false]]);

  // Aus dem Menü von morgen läuft eines: Die anderen kommen in dasselbe Kochen, und so steht es da.
  const zweiter = k.kocheTeile(bete, k.faelligHeute(bete));
  assert.notEqual(zweiter, id);
  const g = wahl().gruppen[1];
  assert.deepEqual(g.gerichte.map((x) => [x.r.id, x.stand, x.dazu]), [['bete', 'laeuft', false], ['raviolo', null, true], ['ananas', null, true]]);
  assert.equal(g.zusammen.text, '2 Gerichte dazunehmen');
  assert.equal(k.kocheTeile(raviolo, k.faelligHeute(raviolo)), zweiter);
  assert.equal(wahl().gruppen[1].zusammen, null, 'Für ein einziges braucht es kein „zusammen“');
  assert.ok(v.vorgang(id), 'Das Essen von heute läuft daneben weiter');
});

test('Liegen Gebliebenes führt zum Bereitstellen und zählt nicht als laufend', () => {
  const [mantu] = neu('mantu', 'bete');
  plan.setzeTermin(['mantu'], heute(), '19:00');
  plan.setzeTermin(['bete'], morgen, '19:00');
  const id = k.kocheTeile(mantu, mantu.bausteine);
  const { r, bausteine } = v.vorgang(id);
  f.beginneFolge(r, bausteine);
  f.weiter(r, bausteine);
  z.kochen[id].um = Date.now() - 25 * 3600000;
  assert.equal(wahl().laeuft, false);
  assert.deepEqual(zeilen(wahl().gruppen[0]), [['mantu', 'liegt', false, '#/bereit/mantu']]);
});

test('Überfälliges: ein verpasstes Essen als eigene Gruppe, ein verpasster Teil an seinem Gericht', () => {
  neu('alt', 'bete');
  const gestern = tagMinus(heute(), 1);
  z.plan.push({ rezept: 'alt', datum: gestern, zeit: '19:00', tage: {} }, { rezept: 'bete', datum: heute(), zeit: '19:00', tage: {} });
  const { gruppen } = wahl();
  assert.deepEqual(gruppen.map((g) => g.titel), [`Überfällig, war für ${tagKurz(gestern)}`, 'Essen heute um 19:00']);
  assert.deepEqual(gruppen.map((g) => g.gerichte[0].alt), [false, true], 'Die Überschrift sagt es beim verpassten Essen schon');
});

test('Zwei Essen am selben Tag zu verschiedenen Zeiten: Die Uhrzeit steht dabei, zusammen geht es nicht', () => {
  neu('mittag', 'abend');
  plan.setzeTermin(['mittag'], morgen, '12:00');
  plan.setzeTermin(['abend'], morgen, '19:00');
  const { gruppen } = wahl();
  assert.deepEqual(gruppen.map((g) => [g.titel, g.zusammen]), [[`Vorbereiten für ${tagKurz(morgen)} um 12:00`, null], [`Vorbereiten für ${tagKurz(morgen)} um 19:00`, null]]);
});

test('Ist vom Menü nur noch ein Gericht offen, öffnet es das Menü', () => {
  const [a] = neu('a', 'b');
  plan.setzeTermin(['a', 'b'], heute(), '19:00');
  assert.equal(wahl().gruppen[0].zusammen.text, 'Beide zusammen');
  for (const b of a.bausteine) hakeAb(a, b.id, true);
  assert.equal(wahl().einzig.href, `#/bereit/${plan.menues()[0].id}`);
});

test('Ein liegen gebliebenes Gericht behält sein Getanes, wenn man es mit den anderen seines Termins zusammen weiterkocht', () => {
  const [a] = neu('a', 'b', 'c');
  plan.setzeTermin(['a'], heute(), '19:00');
  const id = k.kocheTeile(a, a.bausteine);
  const { r, bausteine } = v.vorgang(id);
  f.beginneFolge(r, bausteine);
  f.weiter(r, bausteine);
  const getan = [...z.kochen[id].fertig];
  assert.equal(getan.length, 1);
  z.kochen[id].um = Date.now() - 25 * 3600000;
  plan.setzeTermin(['b', 'c'], heute(), '19:00');
  assert.equal(wahl().gruppen[0].zusammen.text, '2 Gerichte zusammen');
  const menue = plan.menues()[0];
  const neuer = k.kocheTeile(menue, menue.bausteine);
  assert.ok(getan.every((key) => z.kochen[neuer].fertig.includes(key)), 'Der getane Schritt ist noch getan');
  assert.deepEqual(v.gerichteIn(z.kochen[neuer]), ['a', 'b', 'c']);
});
