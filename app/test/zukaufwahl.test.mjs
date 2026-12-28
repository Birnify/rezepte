// „Selbst machen oder zukaufen?": die Texte unter den beiden Antworten. Aufruf: node --test app/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const { setzeZukauf } = await import('../js/modell/einkauf.js');
const w = await import('../js/modell/zukaufwahl.js');

const zutat = (menge, einheit, name, mehr) => ({ menge, einheit, name, ...mehr });
const teil = (id, name, zukaufen, zutaten, mehr) => ({ id, name, zukaufen, zutaten, schritte: [], vorab: { tage: 0 }, ...mehr });
const gericht = (id, ...bausteine) => ({ id, titel: `Titel ${id}`, kurztitel: id.toUpperCase(), portionen: 2, bausteine });
const VORRAT = { vorrat: true };

const raviolo = gericht('raviolo', teil('nudelteig', 'Nudelteig', zutat(200, 'g', 'Nudelteig, frisch'),
  [zutat(120, 'g', 'Mehl Tipo 00', VORRAT), zutat(50, 'g', 'Vollei', VORRAT), zutat(18, 'g', 'Eigelb', VORRAT)], { arbeit: 15 }));
const fond = gericht('fond', teil('fond', 'Fond', zutat(500, 'ml', 'Kalbsfond'),
  [zutat(1, 'kg', 'Kalbsknochen'), zutat(150, 'g', 'Zwiebeln, gelb'), zutat(100, 'g', 'Zwiebeln, gelb')], { arbeit: 90 }));
const lasagne = gericht('lasagne', teil('pasta', 'Pastaplatten', zutat(200, 'g', 'Lasagneplatten, frisch'),
  [zutat(200, 'g', 'Pastateig'), zutat(null, null, 'Mehl', VORRAT), zutat(30, 'g', 'Salz', VORRAT), zutat(3, 'l', 'Wasser', VORRAT)]));
const viele = gericht('viele', teil('bruehe', 'Brühe', zutat(1, 'l', 'Brühe'), [
  zutat(300, 'g', 'Huhn'), zutat(200, 'g', 'Karotten'), zutat(150, 'g', 'Knollensellerie'), zutat(100, 'g', 'Lauch'),
  zutat(50, 'g', 'Petersilienwurzel'), zutat(20, 'g', 'Liebstöckel'),
  zutat(5, 'g', 'Salz', VORRAT), zutat(1, 'g', 'Pfeffer', VORRAT), zutat(2, 'g', 'Lorbeerblatt', VORRAT), zutat(3, 'g', 'Wacholder', VORRAT),
  zutat(1, 'g', 'Piment', VORRAT), zutat(1, 'g', 'Nelken', VORRAT)]));

daten.rezepte = [raviolo, fond, lasagne, viele];
const wahl = (r) => w.zukaufWahl(r, r.bausteine[0]);
function leer() { Object.assign(z, { plan: [], einkauf: {}, erledigt: {}, portionen: {}, kochen: {}, timer: [] }); }

test('Nur Vorrat: „Alles aus dem Vorrat" mit den Namen aus dem Rezept; Zukaufen nennt Menge und Ware', () => {
  leer();
  assert.deepEqual(wahl(raviolo), {
    kaufen: true,
    zukaufen: { titel: 'Zukaufen', folgen: ['200 g Nudelteig, frisch, auf die Liste'] },
    selbst: { titel: 'Selbst machen · 15 Min. Arbeit', folgen: ['Alles aus dem Vorrat: Mehl Tipo 00, Vollei, Eigelb'] }
  });
});

test('Nur Liste: „Auf die Liste" mit Mengen, gleiche Ware zusammengezählt, ohne Vorratszeile', () => {
  leer();
  assert.deepEqual(wahl(fond).selbst, { titel: 'Selbst machen · 1 Std. 30 Min. Arbeit', folgen: ['Auf die Liste: 1 kg Kalbsknochen, 250 g Zwiebeln'] });
});

test('Gemischt: erst die Liste, dann der Vorrat, je eine Zeile; ohne `arbeit` nur „Selbst machen"', () => {
  leer();
  assert.deepEqual(wahl(lasagne).selbst, { titel: 'Selbst machen', folgen: ['Auf die Liste: 200 g Pastateig', 'Aus dem Vorrat: Mehl, Salz, Wasser'] });
});

test('Zu viel für zwei Zeilen: der Rest als „und N weitere"', () => {
  leer();
  const { folgen } = wahl(viele).selbst;
  assert.deepEqual(folgen, ['Auf die Liste: 300 g Huhn und 5 weitere', 'Aus dem Vorrat: Salz und 5 weitere']);
  assert.ok(folgen.every((x) => x.length <= 40), 'im gemischten Fall je eine Zeile');
  const namen = ['Mehl Tipo 00', 'Vollei', 'Eigelb', 'Olivenöl', 'Hartweizengrieß', 'Salz', 'Wasser', 'Muskat'];
  const lang = w.aufzaehlung('Alles aus dem Vorrat', namen, 80);
  assert.equal(lang, 'Alles aus dem Vorrat: Mehl Tipo 00, Vollei, Eigelb, Olivenöl und 4 weitere');
  assert.ok(lang.length <= 80);
  assert.equal(w.aufzaehlung('Auf die Liste', ['Ein sehr langer Name, der allein schon nicht in die Zeile passt', 'b'], 40),
    'Auf die Liste: Ein sehr langer Name, der allein schon nicht in die Zeile passt und 1 weitere', 'mindestens ein Name');
  assert.equal(w.aufzaehlung('Auf die Liste', ['a', 'b'], 40), 'Auf die Liste: a, b');
});

test('Portionen: Die Mengen beider Antworten folgen der Zahl des Gerichts', () => {
  leer();
  z.portionen.raviolo = 6;
  z.portionen.fond = 4;
  assert.deepEqual(wahl(raviolo).zukaufen.folgen, ['600 g Nudelteig, frisch, auf die Liste']);
  assert.deepEqual(wahl(fond).zukaufen.folgen, ['1 l Kalbsfond, auf die Liste']);
  assert.deepEqual(wahl(fond).selbst.folgen, ['Auf die Liste: 2 kg Kalbsknochen, 500 g Zwiebeln']);
});

test('zukaufWahlen: Reihenfolge der Gerichte, „für <Gericht>" nur bei mehreren, die Entscheidung ändert nur `kaufen`', () => {
  leer();
  const alle = w.zukaufWahlen([raviolo, lasagne], null);
  assert.deepEqual(alle.map((x) => [x.b.name, x.fuer, x.kaufen]), [['Nudelteig', 'für RAVIOLO', true], ['Pastaplatten', 'für LASAGNE', true]]);
  assert.equal(w.zukaufWahlen([raviolo], raviolo)[0].fuer, '');
  const davor = wahl(raviolo);
  setzeZukauf('raviolo', 'nudelteig', false);
  assert.deepEqual(wahl(raviolo), { ...davor, kaufen: false }, 'die Texte bleiben stehen, nichts springt');
  z.erledigt.raviolo = { nudelteig: true };
  assert.deepEqual(w.zukaufWahlen([raviolo, lasagne], null).map((x) => x.b.name), ['Pastaplatten'], 'Gemachtes steht nicht mehr zur Wahl');
});
