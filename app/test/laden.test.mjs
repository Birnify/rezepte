// „Im Laden", die Bring-Hinweise und die gemerkte Ansicht (konzept-verbesserung.md 7.1 und 7.5).
import { speicher, probeRezept } from './umgebung.mjs';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const { z } = await import('../js/modell/stand.js');
const { daten, rezept, hakeAb } = await import('../js/modell/rezepte.js');
const plan = await import('../js/modell/plan.js');
const { setzeZukauf } = await import('../js/modell/einkauf.js');
const g = await import('../js/modell/gedeckt.js');
const l = await import('../js/modell/laden.js');
const { bringHinweis } = await import('../js/modell/bringliste.js');
const { picnicText } = await import('../js/dienste/picnic.js');
const { bereinigt } = await import('../js/modell/pruefung.js');

/** Ein Rezept für 2; je Teil eine Liste [menge, einheit, name, vorrat]. */
function gericht(id, teile, dazu = {}) {
  const r = probeRezept(id);
  return { ...r, titel: id, portionen: 2, bausteine: Object.entries(teile).map(([bid, zutaten]) => ({
    ...r.bausteine[0], id: bid, name: bid, ...dazu[bid],
    zutaten: zutaten.map(([menge, einheit, name, vorrat]) => ({ menge, einheit, name, ...(vorrat && { vorrat }) }))
  })) };
}
function lade(...rezepte) {
  Object.assign(daten, { rezepte, umrechnung: {}, vorrat: [], alteNamen: {}, abteilungen: {} });
  Object.assign(z, { plan: [], einkauf: {}, erledigt: {}, bereit: {}, kochen: {}, portionen: {}, timer: [] });
}
const bild = (liste = '*') => g.einkaufsBild(liste);
const laden = (halt, liste) => l.ladenBild(bild(liste), halt);
const namen = (zeilen) => zeilen.map((x) => x.name);
const offene = (b) => b.abteilungen.flatMap((a) => namen(a.zeilen));

beforeEach(() => {
  lade(gericht('p', { x: [[100, 'g', 'Mehl'], [200, 'g', 'Lauch'], [50, 'g', 'Reis'], [null, null, 'Salz', true], [2, 'EL', 'Öl', true]] }),
    gericht('q', { x: [[150, 'g', 'Lauch']] }));
  plan.inDenPlan('p');
});

test('Zähler: was zu kaufen war oder ist; daheim Vorhandenes und nicht verlangter Vorrat zählen nicht', () => {
  assert.equal(l.zaehlText(laden()), '0 von 3');
  g.setzeImWagen('*', 'mehl|g', true);
  assert.equal(l.zaehlText(laden()), '1 von 3');
  g.setzeAuswahl('*', 'reis|g', false);
  assert.equal(l.zaehlText(laden()), '1 von 2');
  g.setzeAuswahl('*', bild().vorrat[0].key, true);
  assert.equal(l.zaehlText(laden()), '1 von 3', 'verlangter Vorrat zählt mit');
  assert.equal(laden().vorrat, 2);
});

test('angetippt: Die Zeile bleibt, bis losgelassen wird, und steht dann oben im Wagen', () => {
  g.setzeImWagen('*', 'mehl|g', true);
  const { halt, ansage } = l.tippeAn('*', 'lauch|g');
  assert.equal(ansage, 'Lauch im Wagen, 2 von 3');
  assert.deepEqual(offene(laden(halt)).sort(), ['Lauch', 'Reis']);
  assert.deepEqual(namen(laden(halt).wagen), ['Mehl']);
  assert.equal(l.wirdRuecken(laden(halt)), true);
  assert.deepEqual(namen(laden().wagen), ['Lauch', 'Mehl'], 'die letzte zuerst');
  assert.deepEqual(offene(laden()), ['Reis']);
});

test('zurück aus dem Wagen: bleibt dort ebenso stehen, danach wieder auf der Liste', () => {
  g.setzeImWagen('*', 'mehl|g', true);
  g.setzeImWagen('*', 'reis|g', true);
  const { halt, ansage } = l.tippeAn('*', 'mehl|g');
  assert.equal(ansage, 'Mehl wieder auf der Liste, 1 von 3');
  assert.deepEqual(namen(laden(halt).wagen), ['Reis', 'Mehl'], 'keine Zeile springt');
  assert.deepEqual(offene(laden()).sort(), ['Lauch', 'Mehl']);
});

test('zweimal angetippt: alles wie vorher, nichts rückt', () => {
  const eins = l.tippeAn('*', 'mehl|g');
  const zwei = l.tippeAn('*', 'mehl|g', eins.halt);
  assert.equal(l.wirdRuecken(laden(zwei.halt)), false);
  assert.equal(l.zaehlText(laden(zwei.halt)), '0 von 3');
  assert.equal(l.tippeAn('*', 'gibtesnicht'), null);
});

test('Rest: zeigt, was fehlt; zurückgenommen bleibt im Wagen, was vorher darin lag', () => {
  g.setzeImWagen('*', 'lauch|g', true);
  plan.inDenPlan('q');
  const [rest] = laden().abteilungen.flatMap((a) => a.zeilen).filter((x) => x.key === 'lauch|g');
  assert.deepEqual([rest.menge, rest.unter], ['150 g', 'noch 150 g, 200 g im Wagen']);
  const eins = l.tippeAn('*', 'lauch|g');
  assert.equal(z.einkauf['*'].gedeckt['lauch|g'].wagen, 350);
  assert.equal(laden().wagen[0].menge, '350 g');
  l.tippeAn('*', 'lauch|g', eins.halt);
  assert.equal(z.einkauf['*'].gedeckt['lauch|g'].wagen, 200);
  g.setzeAuswahl('*', 'lauch|g', false);
  assert.deepEqual([laden().wagen[0].menge, offene(laden()).includes('Lauch')], ['200 g', false], 'der Rest ist daheim: Im Wagen steht nur, was darin liegt');
});

test('verlangter Vorrat aus dem Wagen geholt steht wieder auf der Liste, nicht im Vorrat', () => {
  const { key } = bild().vorrat[0];
  g.setzeAuswahl('*', key, true);
  g.setzeImWagen('*', key, true);
  g.setzeImWagen('*', key, false);
  assert.equal(g.istOffen(bild().vorrat.find((x) => x.key === key)), true);
});

test('Fokus: auf die nachrückende Zeile, am Ende auf die davor, bei leerer Gruppe keine', () => {
  const [a, b, c] = laden().abteilungen.flatMap((x) => x.zeilen).map((x) => x.key);
  const erste = l.tippeAn('*', a);
  assert.equal(l.nachbarVon(laden(erste.halt), a), b);
  assert.equal(l.nachbarVon(laden(erste.halt), c), c, 'wer bleibt, behält ihn');
  const zweite = l.tippeAn('*', c, erste.halt);
  assert.equal(l.nachbarVon(laden(zweite.halt), c), b);
  const dritte = l.tippeAn('*', b, zweite.halt);
  assert.equal(l.nachbarVon(laden(dritte.halt), b), null);
});

test('„Kaufen" für ein Gericht im Plan zeigt die Menge für alle; ein Tipp erledigt die Zeile in beiden Listen', () => {
  plan.inDenPlan('q');
  const lauch = (liste) => bild(liste).kaufen.find((x) => x.key === 'lauch|g');
  assert.equal(lauch('q').menge, 350);
  assert.deepEqual(bild('q').kaufen.map((x) => x.key), ['lauch|g'], 'nur seine Zutaten');
  g.setzeImWagen('q', 'lauch|g', true);
  assert.equal(lauch('q').zustand, 'wagen');
  assert.equal(lauch('*').zustand, 'wagen');
});

test('Bring: was dort zu löschen, zu prüfen, zu viel und nicht dabei ist', () => {
  lade(gericht('p', {
    x: [[100, 'g', 'Mehl'], [200, 'g', 'Lauch'], [2, null, 'Paprika, rot'], [1, 'TL', 'Paprika, edelsüß', true], [1, 'TL', 'Salz', true], [1, 'TL', 'Salz, fein', true], [1, 'g', 'Rotwein, trocken']],
    sosse: [[1, 'l', 'Milch'], [30, 'g', 'Mehl']],
    jus: [[1, 'kg', 'Knochen']]
  }, { sosse: { zukaufen: { name: 'Soße, fertig', menge: 200, einheit: 'g' } } }), gericht('q', { x: [[150, 'g', 'Lauch']] }));
  plan.inDenPlan('p');
  setzeZukauf('p', 'sosse', true);
  hakeAb(rezept('p'), 'jus', true);
  g.setzeAuswahl('*', 'rotwein, trocken|g', false);
  g.setzeImWagen('*', 'lauch|g', true);
  plan.inDenPlan('q');
  const { loeschen, vorrat, fehlt, weniger } = bringHinweis(rezept('p'), bild());
  assert.deepEqual(loeschen, ['Rotwein', 'Milch', 'Knochen']);
  assert.deepEqual(vorrat, ['Paprika (edelsüß)', 'Salz'], 'der kurze Name, wo er nicht doppeldeutig ist');
  assert.deepEqual(fehlt, ['Soße, fertig']);
  assert.deepEqual(weniger.map((x) => [x.name, x.menge]), [['Mehl', 100], ['Lauch', 150]]);
});

test('Picnic bekommt nur, was offen ist, beim Rest die fehlende Menge', () => {
  g.setzeImWagen('*', 'lauch|g', true);
  g.setzeAuswahl('*', 'mehl|g', false);
  plan.inDenPlan('q');
  const text = picnicText([rezept('p'), rezept('q')], g.offeneZeilen(bild()));
  assert.match(text, /150 g Lauch/);
  assert.match(text, /50 g Reis/);
  assert.doesNotMatch(text, /Mehl|Salz|Öl/);
});

test('gemerkte Ansicht und Rollstand: überstehen das Neuladen, stehen nicht im Stand', async () => {
  const eins = await import('../js/modell/einkaufsblick.js');
  assert.equal(eins.einkaufsAnsicht(), 'bestellen');
  const vorher = speicher['rezepte.zustand'];
  eins.waehleAnsicht('laden');
  eins.merkeEinkaufsRolle(412.6);
  assert.equal(speicher['rezepte.zustand'], vorher);
  const { oeffneZettel } = await import('../js/kern/zustand.js');
  assert.deepEqual(oeffneZettel('rezepte.einkaufsblick').lies(), { ansicht: 'laden', rolle: 413 });
  speicher.kaputt = '[1';
  assert.deepEqual(oeffneZettel('kaputt').lies(), {});
});

test('der Stand mit Wagen übersteht die Prüfung unverändert', () => {
  g.setzeImWagen('*', 'mehl|g', true);
  const geprueft = bereinigt(structuredClone(z));
  assert.deepEqual((geprueft.stand ?? geprueft).einkauf, z.einkauf);
});
