// Das Fotoband im Kopf des Kochmodus, der Name der Sache und der Zweck einer Zutat (konzept-sachen.md 4b).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mitIds } from './umgebung.mjs';

globalThis.document ??= { addEventListener() {}, querySelector: () => null, getElementById: () => null, documentElement: {} }; // die Ansicht horcht beim Laden
globalThis.window ??= { addEventListener() {} };
let bandplatz = '1';
globalThis.getComputedStyle = () => ({ getPropertyValue: () => bandplatz });
const { daten } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const f = await import('../js/modell/kochfolge.js');
const { kochTelefon } = await import('../js/ansichten/teile/kochtelefon.js');
const { kochTafel } = await import('../js/ansichten/teile/kochtafel.js');
const { mitSachen, zweckText } = await import('../js/ansichten/teile/kochteile.js');
const { waehleBand, setzeBand, ladeNaechste, BAND_TELEFON, BAND_TABLET } = await import('../js/ansichten/teile/fotoband.js');
const { ersetzeFehlendesFoto } = await import('../js/ui/bausteine.js');

/** Ein Rezept mit dem Teil „Garen und Anrichten"; nach dem dritten Schritt kommt eine freie Wartezeit und damit die Pause. */
function koche({ bild = 'gericht.jpg' } = {}) {
  const r = { id: 'raviolo', titel: 'Eigelb-Raviolo', portionen: 2, bild, sachen: [{ id: 'pilze', name: 'Pilze', ...(bild && { bild: 'pilze.jpg', bildfarbe: '#aabbcc' }) }, { id: 'teller', name: 'Teller' }],
    bausteine: [{ id: 'garen', name: 'Garen und Anrichten', farbe: '#333333', arbeit: 1, zutaten: [
      { name: 'Butter', menge: 25, einheit: 'g', vorbereitung: 'für die Pilze' },
      { name: 'Salz', menge: 5, einheit: 'g', vorbereitung: 'zum Abschmecken der Pilze und der Jus' }
    ], schritte: mitIds([
      { text: '**25 g** Butter und **5 g** Salz zugeben.', sache: 'pilze' }, { text: 'Rühren.' }, { text: 'Ruhen lassen.', timer: 20, frei: true }, { text: 'Anrichten.', sache: 'teller' }
    ]) }] };
  daten.rezepte = [r];
  Object.assign(z, { kochen: {}, timer: [], portionen: {} });
  const weiter = (n) => { for (let i = 0; i < n; i++) f.weiter(r, r.bausteine); };
  const zeige = () => mitSachen(r, f.kochBild(r, r.bausteine));
  return { r, weiter, zeige, telefon: () => kochTelefon(r, zeige(), ''), tafel: (quer = true) => kochTafel(r, zeige(), { ziel: 'Plan', quer }) };
}
const kopfVon = (html) => html.slice(0, html.indexOf('id="fortschritt"'));

test('Karte mit Bild: Foto der Sache als Zierde, ihr Name als Überschrift, das Gericht vor dem Zähler', () => {
  const k = koche();
  for (const html of [k.telefon(), k.tafel(), k.tafel(false)].map(kopfVon)) {
    assert.match(html, /<img class="bandfoto" style="--foto:#aabbcc"[^>]* src="pilze\.jpg" alt="" aria-hidden="true">/);
    assert.match(html, /<h1 id="kochname" lang="de">Pilze<\/h1>/);
    assert.match(html, /class="bandgericht" lang="de">Eigelb-Raviolo<\/span><span id="kochzahl">/);
    assert.match(html, /Schritt 1 von 4/);
  }
  assert.match(k.telefon(), /data-aktion="folgeBlatt" data-key="ablauf" aria-label="Schritt 1 von 4, Ablauf öffnen"/);
  assert.match(k.tafel(), /id="restfertig".*id="restnoch"/s);
  k.weiter(1);
  assert.match(kopfVon(k.telefon()), /src="gericht\.jpg".*Garen und Anrichten<\/h1>/s, 'ohne Angabe der Teil, ohne Teilfoto das des Gerichts');
});

test('Heißt die Sache wie das Gericht, steht es nicht zweimal da', () => {
  const k = koche();
  k.r.sachen[0].name = k.r.titel;
  assert.match(k.telefon(), /class="bandgericht" lang="de" hidden>/);
});

test('In der Pause und ohne Bild gibt es kein Band', () => {
  const ohne = koche({ bild: null });
  assert.doesNotMatch(ohne.telefon() + ohne.tafel(), /bandfoto/);
  const k = koche();
  k.weiter(3);
  assert.equal(k.zeige().art, 'pause');
  for (const html of [k.telefon(), k.tafel()]) {
    assert.doesNotMatch(html, /bandfoto|bandgericht/);
    assert.match(html, /<h1 id="kochname" lang="de">Pause<\/h1>/);
  }
  assert.equal(k.zeige().pause.dann.sache.name, 'Teller');
});

test('Der Zweck steht hinter dem Namen, höchstens 24 Zeichen lang', () => {
  const k = koche();
  for (const html of [k.telefon(), k.tafel()]) {
    assert.match(html, /Butter <span class="zweck">für die Pilze<\/span>/);
    assert.doesNotMatch(html, /Abschmecken/);
  }
  assert.equal(k.telefon().match(/class="zweck"/g).length, 2, 'als Zeile und in der Fließzeile');
  assert.ok(zweckText({ zweck: 'x'.repeat(24) }));
  assert.equal(zweckText({ zweck: 'x'.repeat(25) }) + zweckText({}), '');
});

/** Was `setzeBand` vom Kochmodus braucht. */
const kochflaeche = (foto = true) => ({ dataset: {}, style: { setProperty(name, wert) { this[name] = wert; } }, querySelector: () => (foto ? {} : null) });

test('Das Band schrumpft in Schritten, dann entfällt das Foto', () => {
  const versucht = [];
  assert.equal(waehleBand(BAND_TELEFON, (h) => { versucht.push(h); return false; }), null);
  assert.deepEqual(versucht, [232, 200, 166, 132]);
  assert.equal(waehleBand(BAND_TABLET, () => true), 190);
  const koch = kochflaeche();
  assert.equal(setzeBand(koch, BAND_TELEFON, () => Number(koch.dataset.band) <= 180), true);
  assert.deepEqual([koch.dataset.band, koch.style['--band']], [166, '166px']);
  assert.equal(setzeBand(koch, BAND_TELEFON, () => false), false);
  assert.equal('band' in koch.dataset, false);
});

test('Ohne Foto und wo kein Platz dafür ist (Telefon quer, großer Zoom), wird kein Band versucht', () => {
  const nie = () => assert.fail('nicht messen');
  assert.equal(setzeBand(kochflaeche(false), BAND_TELEFON, nie), false);
  bandplatz = '0';
  assert.equal(setzeBand(kochflaeche(), BAND_TELEFON, nie), false);
  bandplatz = '1';
});

test('Vorgeladen werden die Fotos der nächsten Sachen; eines, das nicht lädt, fällt weg', () => {
  const geladen = [];
  globalThis.Image = class { set src(x) { geladen.push(x); } };
  const k = koche();
  ladeNaechste(k.r, k.zeige(), 0);
  assert.deepEqual(geladen, ['gericht.jpg'], 'nicht das gezeigte, jedes einmal');
  let weg = 0;
  ersetzeFehlendesFoto({ target: { tagName: 'IMG', dataset: {}, className: 'bandfoto', getAttribute: () => 'pilze.jpg', remove: () => { weg += 1; } } });
  assert.equal(weg, 1);
  assert.doesNotMatch(k.telefon(), /bandfoto/, 'auch beim nächsten Zeichnen');
});

test('im Menü nennt das Band das Gericht der Karte, nicht den Namen des Menüs', async () => {
  const { bandGericht } = await import('../js/ansichten/teile/fotoband.js');
  const menue = { id: 'm', titel: 'Menü Samstag', gerichte: [] };
  const bild = { art: 'schritt', karte: { sache: { name: 'Jus' } }, gericht: 'Eigelb-Raviolo' };
  assert.match(bandGericht(menue, bild), />Eigelb-Raviolo</);
  assert.doesNotMatch(bandGericht(menue, bild), /Menü Samstag/);
  assert.match(bandGericht({ id: 'r', titel: 'Jus' }, { ...bild, gericht: null }), / hidden>Jus</, 'steht der Name schon darüber, entfällt er');
  assert.equal(bandGericht(menue, { ...bild, art: 'gang' }), '');
});
