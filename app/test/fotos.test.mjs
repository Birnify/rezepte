// Vorschaubilder: Name, Auswahl zum Vorladen und das HTML der Bildplätze.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept } from './umgebung.mjs';
import { kleinerPfad } from '../../werkzeug/pruefen.mjs';

const { kleinesFoto } = await import('../js/helfer.js');
const { uebernimmDaten } = await import('../js/modell/rezepte.js');
const { inDenPlan, ausDemPlan } = await import('../js/modell/plan.js');
const { geplanteFotos, alleKleinenFotos } = await import('../js/modell/fotos.js');
const { foto, titelfoto, punkt, merkeGeladenesFoto, ersetzeFehlendesFoto } = await import('../js/ui/bausteine.js');

const mitFoto = (x, name, bildfarbe = '#aabbcc') => Object.assign(x, { bild: `bilder/${name}.jpg`, bildfarbe });
const img = (src, dataset = {}) => ({ target: { tagName: 'IMG', className: 'vorschau', dataset, getAttribute: () => src } });

test('der Name des kleinen Bildes: derselbe Pfad unter bilder/klein/, in App und Werkzeug gleich', () => {
  for (const [bild, klein] of [['bilder/a.jpg', 'bilder/klein/a.jpg'], ['bilder/bausteine/r/jus.jpg', 'bilder/klein/bausteine/r/jus.jpg']]) {
    assert.equal(kleinesFoto({ bild, bildfarbe: '#a1b2c3' }), `${klein}?a1b2c3`);
    assert.equal(kleinerPfad(bild), klein);
  }
  assert.equal(kleinesFoto({ bild: 'bilder/a.jpg' }), 'bilder/a.jpg', 'ohne Vorschaubild das große');
  assert.equal(kleinesFoto({ bild: null }), null);
  assert.equal(kleinesFoto({}), null);
});

test('vorgeladen werden die Fotos der geplanten Gerichte samt Teilen, groß und klein, jedes einmal', () => {
  const [a, b, c] = ['a', 'b', 'c'].map(probeRezept);
  mitFoto(a, 'a');
  mitFoto(a.bausteine[0], 'jus');
  mitFoto(a.bausteine[1], 'jus');
  mitFoto(b, 'b', undefined);
  delete b.bildfarbe; // hat kein Vorschaubild
  mitFoto(c, 'c');
  uebernimmDaten({ rezepte: [a, b, c], schrittnummern: { a: [] } });
  assert.deepEqual(geplanteFotos(), { klein: [], gross: [] });
  inDenPlan('a');
  assert.deepEqual(geplanteFotos(), {
    klein: ['bilder/klein/a.jpg?aabbcc', 'bilder/klein/jus.jpg?aabbcc'], gross: ['bilder/a.jpg', 'bilder/jus.jpg']
  });
  a.sachen = [{ id: 'x', name: 'Ananas', bild: 'bilder/ananas.jpg', bildfarbe: '#aabbcc' }, { id: 'y', name: 'Teller' }];
  assert.deepEqual(geplanteFotos().gross, ['bilder/a.jpg', 'bilder/jus.jpg', 'bilder/ananas.jpg'], 'auch das Foto einer Sache, für das Fotoband ohne Netz');
  delete a.sachen;
  ausDemPlan('a');
  inDenPlan('b');
  assert.deepEqual(geplanteFotos(), { klein: ['bilder/b.jpg'], gross: [] });
  assert.deepEqual(alleKleinenFotos(), ['a', 'jus', 'c'].map((n) => `bilder/klein/${n}.jpg?aabbcc`));
});

test('Listen zeigen das kleine Foto spät geladen, die Rezeptseite das große mit Vorrang, beide auf der Fotofarbe', () => {
  const r = mitFoto({ name: 'Jus', farbe: '#112233' }, 'liste');
  for (const html of [foto(r, 'vorschau'), punkt(r)]) {
    assert.match(html, /src="bilder\/klein\/liste\.jpg\?aabbcc"/);
    assert.match(html, /loading="lazy" decoding="async"/);
    assert.match(html, /--foto:#aabbcc/);
  }
  assert.match(titelfoto(r, 'kopf'), /fetchpriority="high" src="bilder\/liste\.jpg"/);
  assert.doesNotMatch(titelfoto(r, 'kopf'), /lazy/);
  merkeGeladenesFoto(img('bilder/klein/liste.jpg?aabbcc'));
  assert.doesNotMatch(foto(r, 'vorschau'), /lazy|async/, 'schon gezeigt: beim Neuzeichnen sofort da');
});

test('ein Foto, das nicht lädt: Beim Neuzeichnen steht gleich der Platzhalter da, später wird es wieder versucht', (t) => {
  let jetzt = 1e12;
  t.mock.method(Date, 'now', () => jetzt);
  const r = mitFoto({ name: 'Jus', farbe: '#112233' }, 'weg');
  const ereignis = img('bilder/klein/weg.jpg?aabbcc', { ersatz: '' });
  ersetzeFehlendesFoto(ereignis);
  assert.match(ereignis.target.outerHTML, /class="vorschau ohne-bild"/);
  assert.match(foto(r, 'vorschau'), /ohne-bild/);
  assert.match(punkt(r), /buchstabe/);
  jetzt += 30001;
  assert.match(foto(r, 'vorschau'), /<img/);
});

test('Karussell: Jedes Dia zeigt das kleine Foto; das große lädt beim ersten sofort, sonst erst im Bild, und blendet dann ein', async () => {
  const rezepte = ['k1', 'k2', 'k3'].map((id) => mitFoto(probeRezept(id), id));
  delete rezepte[2].bildfarbe; // ohne Vorschaubild steht das große schon da
  uebernimmDaten({ rezepte, schrittnummern: { a: [] } });
  const { uebersicht } = await import('../js/ansichten/uebersicht.js');
  const zeichne = () => {
    const { html, danach } = uebersicht.zeichne();
    const dias = html.match(/<a class="hero"[\s\S]*?<\/a>/g);
    const bilder = dias.flatMap((d) => d.match(/<img class="hero-bild scharf[^>]*>/g) || []).map((x) => ({
      klasse: / da"/.test(x), src: / src="([^"]*)/.exec(x)?.[1], dataset: { src: / data-src="([^"]*)/.exec(x)?.[1] },
      getAttribute() { return this.src; }, decode: async () => {},
      classList: { add() { this.da = true; } }
    }));
    return { dias, bilder, danach };
  };
  const vorher = ['document', 'navigator', 'IntersectionObserver'].map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  const beobachtet = [];
  let melde;
  let bilder;
  try {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
    globalThis.document = { querySelector: () => null, querySelectorAll: () => bilder.filter((b) => !b.klasse) };
    globalThis.IntersectionObserver = class { constructor(f) { melde = f; } observe(x) { beobachtet.push(x); } unobserve() {} disconnect() {} };
    const erste = zeichne();
    bilder = erste.bilder;
    assert.equal(erste.dias.length, 3);
    for (const d of erste.dias) assert.match(d, /class="hero-bild" style="[^"]*"[^>]*data-ersatz/, 'das kleine liegt immer darunter');
    assert.equal(bilder.length, 2, 'ohne Vorschaubild kein zweites Foto');
    const mitSrc = bilder.filter((b) => b.src);
    assert.equal(mitSrc.length, erste.dias[0].includes('scharf') ? 1 : 0, 'nur das erste Dia lädt sofort');
    erste.danach();
    assert.deepEqual(beobachtet, bilder.filter((b) => b.dataset.src));
    const zweites = beobachtet[0];
    melde([{ isIntersecting: false, target: zweites }]);
    assert.equal(zweites.src, undefined);
    melde([{ isIntersecting: true, target: zweites }]);
    assert.equal(zweites.src, zweites.dataset.src);
    await new Promise((f) => { setTimeout(f); });
    assert.equal(zweites.classList.da, true);
    assert.ok(zeichne().bilder.find((b) => b.src === zweites.src).klasse, 'beim Neuzeichnen gleich scharf');
  } finally {
    for (const [n, d] of vorher) if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n];
  }
});
