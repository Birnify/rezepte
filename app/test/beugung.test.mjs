// Einzahl und Mehrzahl gezählter Zutaten: überall gleich, bei jeder Portionszahl.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import './umgebung.mjs';

const { MEHRZAHL, GLEICH, beugeName, zutatAngabe } = await import('../js/modell/beugung.js');
const { daten, faktor, setzePortionen } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const { zutatenImSchritt } = await import('../js/modell/schrittzutaten.js');
const e = { ...await import('../js/modell/einkauf.js'), ...await import('../js/modell/gedeckt.js') };

const ORDNER = new URL('../../rezepte/', import.meta.url);
const alle = readdirSync(ORDNER).map((d) => JSON.parse(readFileSync(new URL(d, ORDNER), 'utf8')));

test('Der Name richtet sich nach der gezeigten Zahl, auch zusammengesetzt und mit Eigenschaft', () => {
  const faelle = [
    ['Zwiebeln', 1, 'Zwiebel'], ['Zwiebel', 2, 'Zwiebeln'], ['Zwiebel', 0.5, 'Zwiebel'], ['Zwiebeln, rot', 1, 'Zwiebel, rot'], ['Aubergine', 1.5, 'Auberginen'],
    ['Frühlingszwiebeln', 1, 'Frühlingszwiebel'], ['Ei, Größe M', 2, 'Eier, Größe M'], ['Blutorangen', 1, 'Blutorange'], ['Bio-Orange, Schale', 2, 'Bio-Orangen, Schale'],
    ['Lorbeerblatt', 2, 'Lorbeerblätter'], ['Pfefferkörner, weiß', 1, 'Pfefferkorn, weiß'], ['Knoblauch, Knolle', 2, 'Knoblauch, Knollen'], ['Thai-Chilischote', 2, 'Thai-Chilischoten'],
    ['Camembert in Holzschale', 2, 'Camemberts in Holzschale'], ['Eigelb', 3, 'Eigelb'], ['Brötchen', 1, 'Brötchen'], ['Mettenden', 1, 'Mettende'], ['Petersilie', 2, 'Petersilie']
  ];
  for (const [name, n, soll] of faelle) assert.equal(beugeName(name, n), soll, `${n} ${name}`);
  assert.equal(beugeName('Tomaten', 1, 'Dose'), 'Tomaten', 'mit Einheit zählt die Einheit');
  assert.equal(beugeName('Zwiebeln', null), 'Zwiebeln');
  assert.deepEqual(zutatAngabe({ name: 'Muskat', menge: 1, einheit: 'Prise' }, 2), { name: 'Muskat', menge: '2 Prisen', vorbereitung: undefined });
  assert.equal(zutatAngabe({ name: 'Knoblauch', menge: 2, einheit: 'Zehen', skalierung: 'ganz' }, 0.5).menge, '1 Zehe');
});

/** Verstößt „2 Zwiebel" oder „1 Zwiebeln" gegen die Liste? `kopf`: das Hauptwort. */
const klein = (x) => x.toLocaleLowerCase('de');
const passt = (wort, n) => {
  const ende = klein(wort.split('-').at(-1));
  if (GLEICH.some((x) => ende.endsWith(klein(x)))) return true;
  const falsch = MEHRZAHL.filter(([a, b]) => a !== b).map(([a, b]) => (n > 1 ? [a, b] : [b, a]))
    .filter(([x, richtig]) => (x.length > 3 ? ende.endsWith(klein(x)) : ende === klein(x)) && !ende.endsWith(klein(richtig)));
  return !falsch.length;
};

test('Alle Rezepte bei 1, 2, 3, 4 und 6 Portionen: nie „1 Zwiebeln" und nie „2 Zwiebel", in keiner Liste', () => {
  daten.rezepte = alle;
  const schlecht = [];
  let n = 0;
  const pruefe = (wo, text, name) => {
    const [, zahl, einheit] = /^(?:.*[–])?(\d+(?:,\d+)?)(?:\s+(\p{L}+))?$/u.exec(text) ?? [];
    if (!zahl) return;
    n++;
    const wert = Number(zahl.replace(',', '.'));
    if (!passt(einheit || name.split(/[\s,]/)[0], wert)) schlecht.push(`${wo}: ${text} ${name}`);
  };
  const text = (x) => (x.menge == null ? '' : `${String(x.menge).replace('.', ',')} ${x.einheit}`.trim());
  for (const r of alle) for (const p of [1, 2, 3, 4, 6]) {
    setzePortionen(r, p);
    const wo = `${r.id}, ${p}`;
    for (const b of r.bausteine) {
      for (const x of b.zutaten) { const a = zutatAngabe(x, faktor(r)); pruefe(`${wo} ${b.id}`, a.menge, a.name); }
      for (const s of b.schritte) for (const x of zutatenImSchritt(s, b, faktor(r))) pruefe(`${wo} ${b.id}/${s.id}`, x.text, x.name);
    }
    const { kaufen, vorrat } = e.einkaufsListe(r);
    for (const x of [...kaufen, ...vorrat]) pruefe(`${wo} Einkauf`, text(x), x.name);
  }
  assert.deepEqual(schlecht, []);
  assert.ok(n > 5000, `${n} Mengen`);
});

test('Einkauf: Einzahl und Mehrzahl derselben Zutat sind ein Posten, auch mit der Auswahl aus einer früheren Fassung', () => {
  const rezept = (id, name, menge) => ({ id, titel: id, portionen: 2, bausteine: [{ id: 'a', name: 'A', zutaten: [{ name, menge, einheit: '' }], schritte: [] }] });
  daten.rezepte = [rezept('p', 'Zwiebel', 1), rezept('q', 'Zwiebeln', 2)];
  z.portionen = {};
  const { kaufen } = e.einkaufsListe(daten.rezepte);
  assert.deepEqual(kaufen.map((x) => [x.key, x.name, x.menge]), [['zwiebel|', 'Zwiebeln', 3]]);
  z.einkauf = { q: { zukauf: {}, auswahl: { 'zwiebeln|': false } } };
  assert.equal(e.gewaehlt('q', 'zwiebel|', false), false);
  e.setzeAuswahl('q', 'zwiebel|', true);
  assert.equal(e.gewaehlt('q', 'zwiebeln|', false), true);
  assert.deepEqual(z.einkauf.q.auswahl, {}, 'der Haken von damals ist übernommen');
});

test('„Eimasse" nennt die Eier darin, mit ihrer Menge', () => {
  const zeilen = (id) => { const b = alle.find((r) => r.id === id).bausteine.find((x) => x.id === 'teig'); return zutatenImSchritt(b.schritte.find((s) => s.id === 's03'), b).map((x) => `${x.text} ${x.name}`); };
  assert.deepEqual(zeilen('frischer-pastateig-mit-ei-fuer'), ['100 g Vollei']);
  assert.deepEqual(zeilen('pastateig-fuer-gefuellte-pasta-ravioli'), ['50 g Vollei', '54 g Eigelb', '5 ml Olivenöl']);
});
