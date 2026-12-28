// Suche in den Rezepten.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const { ALLES, trefferListe, trefferZeile } = await import('../js/modell/finden.js');

const rezept = (titel, mehr = {}, teile = []) => ({ id: titel, titel, untertitel: '', kategorie: 'Hauptgerichte', merkmale: [], bausteine: [], ...mehr,
  ...(teile.length && { bausteine: teile.map(([name, ...zutaten]) => ({ id: name, name, zutaten: zutaten.map((z) => ({ name: z })), schritte: [{ text: 'Paprika erwähnt' }] })) }) });
daten.rezepte = [
  rezept('Wildgulasch', { untertitel: 'aus dem Schnellkochtopf', geraete: ['Schnellkochtopf (6 l)'] }),
  rezept('Schnelles Hähnchenfrikassee', { merkmale: ['vorbereitbar'] }, [['Soße', 'Karotten', 'Spargel']]),
  rezept('Auflauf', {}, [['Auflauf', 'Süßkartoffeln', 'Lauch']]),
  rezept('Kartoffelgratin', {}, [['Gratin', 'Kartoffeln', 'Knoblauch']]),
  rezept('Pasta', {}, [['Pasta', 'Garnelen']]),
  rezept('Crème brûlée', { kategorie: 'Desserts' }, [['Creme', 'Eigelb', 'Sahne']]),
  rezept('Bœuf bourguignon', { kurztitel: 'Rindertopf' })
];
const suche = (text, kategorie = null) => trefferListe({ ...ALLES, suche: text, kategorie }).map((r) => r.titel);

test('Umlaute, Akzente und Großschreibung sind gleich', () => {
  for (const wort of ['Hahnchen', 'haehnchen', 'HÄHNCHEN']) assert.deepEqual(suche(wort), ['Schnelles Hähnchenfrikassee']);
  assert.deepEqual(suche('creme brulee'), ['Crème brûlée']);
  assert.deepEqual(suche('boeuf'), ['Bœuf bourguignon']);
  assert.deepEqual(suche('suesskartoffel'), ['Auflauf']);
});

test('mehrere Wörter müssen alle vorkommen, gleich in welchem Feld', () => {
  assert.deepEqual(suche('sahne eigelb desserts'), ['Crème brûlée']);
  assert.deepEqual(suche('sahne spargel'), []);
  assert.deepEqual(suche('vorbereitbar karotten'), ['Schnelles Hähnchenfrikassee']);
  assert.deepEqual(suche('  '), suche(''), 'nur Leerzeichen: alle');
});

test('Wortanfang vor Wortinnerem; unter drei Zeichen zählt nur der Wortanfang', () => {
  assert.deepEqual(suche('kartoffel'), ['Kartoffelgratin', 'Auflauf']);
  assert.deepEqual(suche('lauch'), ['Auflauf', 'Kartoffelgratin']);
  assert.deepEqual(suche('ei'), ['Crème brûlée'], 'nicht „ei" in „Schneide…" oder „Reis"');
  assert.deepEqual(suche('la'), ['Auflauf']);
});

test('Geräte und Schritttexte zählen nicht: „schnell" findet nicht den Schnellkochtopf', () => {
  assert.deepEqual(suche('schnell'), ['Schnelles Hähnchenfrikassee']);
  assert.deepEqual(suche('schnellkochtopf'), ['Wildgulasch'], 'steht im Untertitel');
  assert.deepEqual(suche('paprika'), []);
});

test('Fonds, Fette und Saucen machen kein Fleisch- oder Fischgericht', () => {
  const vorher = daten.rezepte;
  daten.rezepte = [
    rezept('Glasierte Möhren', {}, [['Möhren', 'Karotten', 'Hühnerfond, hell', 'Geflügelfond']]),
    rezept('Apfelrotkohl', {}, [['Rotkohl', 'Rotkohl', 'Gänseschmalz', 'Fleischbrühe', 'Fleischtomaten']]),
    rezept('Tom Kha', {}, [['Suppe', 'Kokosmilch', 'Fischsauce, vegan'], ['Geflügelfond', 'Wasser'], ['Einlage', 'Hähnchenfilet, vegan']]),
    rezept('Schmorbraten', {}, [['Braten', 'Rinderwade, ohne Knochen', 'Rinderfond']]),
    rezept('Frikadellen', {}, [['Frikadellen', 'Hackfleisch, gemischt']]),
    rezept('Hautlachs', {}, [['Lachs', 'Lachsfilet mit Haut']]),
    rezept('Fischfond', {}, [['Fond', 'Weißfischgräten']])
  ];
  assert.deepEqual(suche('Geflügel'), []);
  assert.deepEqual(suche('Fleisch'), ['Frikadellen', 'Schmorbraten']);
  assert.deepEqual(suche('Fisch'), ['Fischfond', 'Hautlachs'], 'der Titel zählt wörtlich');
  assert.deepEqual(suche('Fischsauce'), ['Tom Kha'], 'beim Namen gesucht, wird sie gefunden');
  assert.deepEqual(suche('Hühnerfond'), ['Glasierte Möhren']);
  daten.rezepte = vorher;
});

test('Oberbegriffe und Kategorie', () => {
  assert.deepEqual(suche('Fisch'), ['Pasta']);
  assert.deepEqual(suche('Geflügel'), ['Schnelles Hähnchenfrikassee']);
  assert.deepEqual(suche('sahne', 'Hauptgerichte'), []);
});

test('Ein Tippfehler je Wort geht durch, aber nur, wenn es das Wort so nirgends gibt', () => {
  const vorher = daten.rezepte;
  daten.rezepte = [rezept('Spätzle'), rezept('Lauchsuppe'), rezept('Lachs'), rezept('Rührei', {}, [['Ei', 'Eier'], ['Eiswasser', 'Eiswürfel']]), rezept('Mousse', {}, [['Mousse', 'Eigelb']]), rezept('Sorbet', {}, [['Eisbad', 'Eiswürfel']])];
  for (const wort of ['Spazle', 'Spätlze', 'Spätzzle', 'Spötzle']) assert.deepEqual(suche(wort), ['Spätzle'], wort);
  assert.deepEqual(suche('Lauch'), ['Lauchsuppe'], 'genau gefunden: Lachs ist nicht gemeint');
  for (const wort of ['Xpätzle', 'Spx1', 'Lxchx']) assert.deepEqual(suche(wort), [], wort);
  assert.deepEqual(suche('Eier'), ['Mousse', 'Rührei'], 'auch „Ei" und „Eigelb", nicht „Eiswürfel"');
  assert.deepEqual(trefferZeile({ ...ALLES, suche: 'Spazle' }, 1), { titel: '1 Rezept', text: 'ähnlich wie „Spazle"' });
  daten.rezepte = vorher;
});
