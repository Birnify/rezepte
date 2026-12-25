// Einkaufsliste.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const e = await import('../js/modell/einkauf.js');
const { z } = await import('../js/kern/zustand.js');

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
