// Service Worker „Speicher zuerst" und die Kennung der Fassung. Geprüft wird app/sw.js mit eingesetzter Fassung, wie im Bau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fassungsDateien, kennung, swMitFassung } from '../../werkzeug/fassung.mjs';

const APP = fileURLToPath(new URL('../', import.meta.url));
const QUELLE = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const ORT = 'https://x/r/';

/** Eine kleine App: Name → Inhalt. */
const app = (mehr) => ({
  'index.html': '<p>eins', 'app.js': 'eins()', 'daten.json': '{"stand":"früh","rezepte":[{"id":"a"}]}', ...mehr
});
const kennungVon = (dateien) => kennung(Object.entries(dateien));

/** Browser-Attrappe: `server` liefert die Dateien, `speicher` überlebt den Wechsel der Fassung. */
function umgebung(server) {
  const speicher = new Map();
  // gedaechtnis: was der Browser selbst noch weiß und ohne `cache`-Angabe liefert; halt: Versprechen, auf das eine Datei wartet
  const netz = { an: true, status: {}, anfragen: 0, gedaechtnis: {}, halt: {} };
  const name = (a) => new URL(typeof a === 'string' ? a : a.url, ORT).pathname.slice(3);
  /** Wie `name`, aber mit dem Teil hinter „?". */
  const schluessel = (a) => name(a) + new URL(typeof a === 'string' ? a : a.url, ORT).search;
  const caches = {
    open: async (n) => {
      if (!speicher.has(n)) speicher.set(n, new Map());
      const fach = speicher.get(n);
      return {
        match: async (a, { ignoreSearch } = {}) => (ignoreSearch
          ? [...fach].find(([k]) => name(k) === name(a))?.[1] : fach.get(schluessel(a)))?.clone(),
        put: async (a, antwort) => { if (netz.voll) throw new Error('QuotaExceededError'); fach.set(schluessel(a), antwort); },
        delete: async (a, { ignoreSearch } = {}) => [...fach.keys()]
          .filter((k) => (ignoreSearch ? name(k) === name(a) : k === schluessel(a))).map((k) => fach.delete(k)).some(Boolean),
        keys: async (a, { ignoreSearch } = {}) => (a === undefined ? [...fach.keys()] : [...fach.keys()]
          .filter((k) => (ignoreSearch ? name(k) === name(a) : k === schluessel(a))).map((k) => ({ url: new URL(k, ORT.replace(/[^/]*$/, '')).href })))
      };
    },
    keys: async () => [...speicher.keys()],
    delete: async (n) => speicher.delete(n)
  };
  const holen = async (a, { cache = a.cache } = {}) => {
    netz.anfragen++;
    if (!netz.an) throw new Error('offline');
    const n = name(a);
    await netz.halt[n];
    if (!cache && n in netz.gedaechtnis) return new Response(netz.gedaechtnis[n]);
    if (netz.status[n]) return new Response('Störung', { status: netz.status[n] });
    return n in server ? new Response(server[n]) : new Response('fehlt', { status: 404 });
  };
  /** Einen Service Worker für `dateien` starten; `quelle` für den unveränderten aus app/. */
  const starte = (dateien, quelle = swMitFassung(QUELLE, kennungVon(dateien), Object.keys(dateien))) => {
    const horcher = {};
    const w = { uebersprungen: false };
    const self = {
      addEventListener: (n, f) => { horcher[n] = f; },
      location: { origin: 'https://x', href: ORT + 'sw.js' },
      registration: { scope: ORT },
      clients: { claim: async () => {} },
      skipWaiting: () => { w.uebersprungen = true; }
    };
    class Anfrage { constructor(a, { cache } = {}) { this.url = new URL(a, ORT).href; this.cache = cache; } }
    new Function('self', 'caches', 'fetch', 'Request', 'setTimeout', quelle)(
      self, caches, holen, Anfrage, (tun, _, wert) => setTimeout(tun, 5, wert) // die Zeitgrenze im Zeitraffer
    );
    const loese = async (art, mehr) => {
      const versprechen = [];
      horcher[art]({ waitUntil: (p) => versprechen.push(p), ...mehr });
      await Promise.all(versprechen);
    };
    return Object.assign(w, {
      installiere: () => loese('install'),
      aktiviere: () => loese('activate'),
      nachricht: (data) => horcher.message({ data }),
      /** Vorladen wie dienste/fotos.js; liefert die Antwort des Service Workers. */
      ladeVor: async (...fotos) => {
        let antwort;
        await loese('message', { data: { fotos }, ports: [{ postMessage: (x) => { antwort = x; } }] });
        return antwort;
      },
      hole: async (pfad) => {
        let p;
        const im = [];
        horcher.fetch({
          request: { method: 'GET', url: ORT + pfad, mode: pfad.split('?')[0] ? 'cors' : 'navigate' },
          respondWith: (x) => { p = x; }, waitUntil: (x) => im.push(x)
        });
        const antwort = p && await p;
        await Promise.all(im);
        w.kopf = antwort?.headers.get('Cache-Control');
        return antwort && antwort.text();
      }
    });
  };
  return { speicher, netz, starte };
}
const fassungen = (u) => [...u.speicher.keys()].filter((n) => n.startsWith('rezepte-fassung-') && u.speicher.get(n).size);

test('Kennung: eine reine Rezeptänderung ändert sie, ein neuer `stand` nicht', () => {
  const alt = kennungVon(app());
  assert.equal(kennungVon(app({ 'daten.json': '{"stand":"spät","rezepte":[{"id":"a"}]}' })), alt);
  assert.notEqual(kennungVon(app({ 'daten.json': '{"stand":"früh","rezepte":[{"id":"b"}]}' })), alt);
  assert.notEqual(kennungVon(app({ 'app.js': 'zwei()' })), alt);
});

test('die Quelle trägt weder Kennung noch Dateiliste; der Bau setzt beide ein', () => {
  assert.match(QUELLE, /const KENNUNG = null;\r?\nconst DATEIEN = \[\];/);
  const gebaut = swMitFassung(QUELLE, 'abc123', ['index.html', 'js/a.js']);
  assert.match(gebaut, /const KENNUNG = 'abc123';/);
  assert.match(gebaut, /"js\/a\.js"/);
  assert.doesNotMatch(gebaut, /KENNUNG = null/);
});

test('zur Fassung gehört jedes Modul der App', () => {
  // app/ hat keine daten.json; sonst fehlt nichts und nichts Fremdes ist dabei.
  const namen = fassungsDateien(APP);
  assert.deepEqual(namen.filter((n) => !existsSync(APP + n)), ['daten.json']);
  for (const n of ['index.html', 'app.css', 'app.js', 'js/kern/zustand.js', 'js/ansichten/teile/timer.js', 'icons/symbol-180.png']) assert.ok(namen.includes(n), n);
  assert.ok(!namen.some((n) => n.startsWith('test/') || n === 'sw.js'));
});

test('nach dem Laden kommt alles aus dem Speicher, auch wenn das Netz Neueres hätte, stört oder fehlt', async () => {
  const server = app();
  const u = umgebung(server);
  const w = u.starte(app());
  await w.installiere();
  await w.aktiviere();
  Object.assign(server, app({ 'index.html': '<p>zwei', 'app.js': 'zwei()' }));
  u.netz.anfragen = 0;
  for (const lage of [() => {}, () => { u.netz.status = { 'index.html': 503, 'app.js': 503 }; }, () => { u.netz.an = false; }]) {
    lage();
    assert.equal(await w.hole(''), '<p>eins');
    assert.equal(await w.hole('?quelle=x'), '<p>eins');
    assert.equal(await w.hole('app.js'), 'eins()');
    assert.match(await w.hole('daten.json'), /"id":"a"/);
  }
  assert.equal(u.netz.anfragen, 0);
});

test('eine neue Fassung wartet; bis zur Übernahme bleibt die alte ganz, danach ist nur die neue da', async () => {
  const server = app();
  const u = umgebung(server);
  const alt = u.starte(app());
  await alt.installiere();
  const zwei = app({ 'app.js': 'zwei()', 'daten.json': '{"stand":"x","rezepte":[{"id":"b"}]}' });
  Object.assign(server, zwei);
  const neu = u.starte(zwei);
  await neu.installiere();
  assert.equal(neu.uebersprungen, false, 'kein skipWaiting von selbst');
  assert.equal(fassungen(u).length, 2);
  assert.equal(await alt.hole('app.js'), 'eins()');
  assert.match(await alt.hole('daten.json'), /"id":"a"/);
  neu.nachricht('irgendwas');
  assert.equal(neu.uebersprungen, false);
  neu.nachricht('uebernehmen');
  assert.equal(neu.uebersprungen, true);
  await neu.aktiviere();
  assert.deepEqual(fassungen(u), [`rezepte-fassung-${kennungVon(zwei)}`]);
  assert.equal(await neu.hole('app.js'), 'zwei()');
  assert.match(await neu.hole('daten.json'), /"id":"b"/);
});

test('eine unvollständige oder gemischte Fassung wird verworfen, die alte bleibt', async () => {
  const server = app();
  const u = umgebung(server);
  await u.starte(app()).installiere();
  const zwei = app({ 'app.js': 'zwei()', 'index.html': '<p>zwei' });
  // Der Server liefert erst eine der beiden neuen Dateien.
  server['app.js'] = zwei['app.js'];
  await assert.rejects(u.starte(zwei).installiere(), /gehören nicht/);
  server['index.html'] = zwei['index.html'];
  u.netz.status = { 'app.js': 503 };
  await assert.rejects(u.starte(zwei).installiere(), /503/);
  assert.deepEqual(fassungen(u), [`rezepte-fassung-${kennungVon(app())}`]);
  u.netz.status = {};
  await u.starte(zwei).installiere();
  assert.equal(fassungen(u).length, 2);
});

test('fehlt etwas im Speicher, kommt die ganze Seite aus dem Netz und füllt ihn wieder; Fehlerantworten nie', async () => {
  const u = umgebung(app());
  const w = u.starte(app());
  await w.installiere();
  const fach = () => u.speicher.get(`rezepte-fassung-${kennungVon(app())}`);
  fach().delete('app.js');
  assert.equal(await w.hole(''), '<p>eins');
  assert.equal(fach().size, 3);
  fach().delete('app.js');
  u.netz.status = { 'app.js': 503 };
  await assert.rejects(w.hole('app.js'), /503/);
});

test('geladen wird am Gedächtnis des Browsers vorbei', async () => {
  const zwei = app({ 'app.js': 'zwei()' });
  const u = umgebung(zwei);
  u.netz.gedaechtnis = app();
  const w = u.starte(zwei);
  await w.installiere();
  assert.equal(await w.hole('app.js'), 'zwei()');
});

/** Eine installierte Fassung, der eine Datei abhandenkam. */
async function angetastet(fehlt = 'app.js') {
  const server = app();
  const u = umgebung(server);
  const w = u.starte(app());
  await w.installiere();
  const fach = () => u.speicher.get(`rezepte-fassung-${kennungVon(app())}`);
  fach().delete(fehlt);
  return { server, u, w, fach };
}

test('unvollständig und offline: Der Rest bleibt und antwortet; mit Netz ist danach wieder alles da', async () => {
  const { u, w, fach } = await angetastet();
  u.netz.an = false;
  for (let i = 0; i < 2; i++) {
    assert.equal(await w.hole(''), '<p>eins');
    assert.match(await w.hole('daten.json'), /"id":"a"/);
    await assert.rejects(w.hole('app.js'), /offline/);
    assert.equal(fach().size, 2);
  }
  u.netz.an = true;
  assert.equal(await w.hole('app.js'), 'eins()');
  assert.equal(fach().size, 3);
});

test('unvollständig, und der Server ist schon weiter: ganz alt oder ganz neu, nie gemischt', async () => {
  const { server, u, w, fach } = await angetastet();
  const zwei = app({ 'index.html': '<p>zwei', 'app.js': 'zwei()', 'daten.json': '{"stand":"x","rezepte":[{"id":"b"}]}' });
  Object.assign(server, zwei);
  u.netz.status = { 'index.html': 503 };
  assert.equal(await w.hole(''), '<p>eins');
  u.netz.status = {}; // Netz wieder da, während die alte Seite ihre Teile holt
  await assert.rejects(w.hole('app.js'), /gehören nicht/);
  assert.equal(fach().size, 2);
  for (const [name, inhalt] of [['', '<p>zwei'], ['app.js', 'zwei()'], ['daten.json', zwei['daten.json']]]) {
    assert.equal(await w.hole(name), inhalt);
    assert.equal(w.kopf, 'no-cache', 'der Browser merkt sich auch Durchgereichtes nicht selbst');
  }
});

test('eine Navigation während des Nachfüllens stört es nicht und lädt nichts doppelt', async () => {
  const { u, w, fach } = await angetastet();
  let weiter;
  u.netz.halt = { 'daten.json': new Promise((fertig) => { weiter = fertig; }) };
  u.netz.anfragen = 0;
  const seiten = [w.hole(''), w.hole('')];
  await new Promise((fertig) => { setTimeout(fertig, 20); });
  weiter();
  assert.deepEqual(await Promise.all(seiten), ['<p>eins', '<p>eins']);
  assert.equal(fach().size, 3);
  assert.equal(u.netz.anfragen, 5, 'einmal alles, dazu je Navigation die Seite');
});

test('Übergang: Die Speicher der Zeit vor „Speicher zuerst" verschwinden erst bei der Übernahme, die Bilder bleiben', async () => {
  const u = umgebung(app());
  u.speicher.set('rezepte-huelle-v16', new Map([['app.js', new Response('uralt')]]));
  u.speicher.set('rezepte-inhalt', new Map([['daten.json', new Response('{}')], ['bilder/a.jpg', new Response('foto')]]));
  const w = u.starte(app());
  await w.installiere();
  assert.ok(u.speicher.has('rezepte-huelle-v16'));
  await w.aktiviere();
  assert.ok(!u.speicher.has('rezepte-huelle-v16'));
  assert.deepEqual([...u.speicher.get('rezepte-inhalt').keys()], ['bilder/a.jpg']);
  u.netz.an = false;
  assert.equal(await w.hole('bilder/a.jpg'), 'foto');
});

const KLEIN = 'bilder/klein/a.jpg';
/** Eine laufende App mit einem Foto auf dem Server. */
async function mitFotos() {
  const server = { ...app(), 'bilder/a.jpg': 'gross', [KLEIN]: 'klein' };
  const u = umgebung(server);
  const w = u.starte(app());
  await w.installiere();
  await w.aktiviere();
  u.netz.anfragen = 0;
  return { server, u, w, fach: () => u.speicher.get('rezepte-inhalt') };
}

test('Vorschaubild: einmal geladen, kommt es ohne Netz und ohne Anfrage aus dem Speicher', async () => {
  const { u, w } = await mitFotos();
  assert.equal(await w.hole(`${KLEIN}?aa`), 'klein');
  assert.equal(await w.hole(`${KLEIN}?aa`), 'klein');
  assert.equal(u.netz.anfragen, 1);
  u.netz.an = false;
  assert.equal(await w.hole(`${KLEIN}?aa`), 'klein');
});

test('Vorschaubild: reicht der Platz für das neue Foto nicht, bleibt das alte liegen', async () => {
  const { server, u, w, fach } = await mitFotos();
  await w.hole(`${KLEIN}?aa`);
  server[KLEIN] = 'neu';
  u.netz.voll = true;
  assert.equal(await w.hole(`${KLEIN}?bb`), 'neu');
  assert.deepEqual([...fach().keys()], [`${KLEIN}?aa`]);
  u.netz.an = false;
  assert.equal(await w.hole(`${KLEIN}?bb`), 'klein');
});

test('Vorschaubild: ein ausgetauschtes Foto wird neu geladen und ersetzt das alte; ohne Netz gilt bis dahin das alte', async () => {
  const { server, u, w, fach } = await mitFotos();
  await w.hole(`${KLEIN}?aa`);
  server[KLEIN] = 'neu';
  u.netz.an = false;
  assert.equal(await w.hole(`${KLEIN}?bb`), 'klein');
  u.netz.an = true;
  assert.equal(await w.hole(`${KLEIN}?bb`), 'neu');
  assert.deepEqual([...fach().keys()], [`${KLEIN}?bb`]);
});

test('Vorschaubild ohne Netz: Ein Bildspeicher von früher hilft mit dem großen Foto aus; ohne beides scheitert es', async () => {
  const { u, w } = await mitFotos();
  await w.hole('bilder/a.jpg');
  u.netz.an = false;
  assert.equal(await w.hole(`${KLEIN}?aa`), 'gross');
  await assert.rejects(w.hole('bilder/klein/b.jpg?aa'), /offline/);
});

test('großes Foto: Netz zuerst; ohne Netz, bei einer Störung oder nach der Zeitgrenze der Speicher', async () => {
  const { server, u, w } = await mitFotos();
  assert.equal(await w.hole('bilder/a.jpg'), 'gross');
  server['bilder/a.jpg'] = 'neu';
  assert.equal(await w.hole('bilder/a.jpg'), 'neu');
  u.netz.status = { 'bilder/a.jpg': 503 };
  assert.equal(await w.hole('bilder/a.jpg'), 'neu');
  u.netz.status = {};
  server['bilder/a.jpg'] = 'spaet';
  let weiter;
  u.netz.halt = { 'bilder/a.jpg': new Promise((da) => { weiter = da; }) };
  setTimeout(() => weiter(), 40);
  assert.equal(await w.hole('bilder/a.jpg'), 'neu');
  u.netz.an = false;
  assert.equal(await w.hole('bilder/a.jpg'), 'spaet', 'die späte Antwort liegt im Speicher');
});

test('Vorladen füllt den Speicher, lädt Vorhandenes nicht erneut und hört ohne Netz auf', async () => {
  const { u, w, fach } = await mitFotos();
  assert.equal(await w.ladeVor(`${KLEIN}?aa`, 'bilder/a.jpg', 'bilder/fehlt.jpg'), true, 'ein fehlendes Foto hält nichts auf');
  assert.deepEqual([...fach().keys()].sort(), ['bilder/a.jpg', `${KLEIN}?aa`]);
  u.netz.anfragen = 0;
  assert.equal(await w.ladeVor(`${KLEIN}?aa`, 'bilder/a.jpg'), true);
  assert.equal(u.netz.anfragen, 0);
  u.netz.an = false;
  assert.equal(await w.ladeVor('bilder/neu.jpg'), false);
  assert.equal(await w.hole(`${KLEIN}?aa`), 'klein');
  assert.equal(await w.hole('bilder/a.jpg'), 'gross');
});

test('der Bildspeicher überlebt den Wechsel der Fassung', async () => {
  const { server, u, w, fach } = await mitFotos();
  await w.ladeVor(`${KLEIN}?aa`, 'bilder/a.jpg');
  const zwei = app({ 'app.js': 'zwei()' });
  Object.assign(server, zwei);
  const neu = u.starte(zwei);
  await neu.installiere();
  await neu.aktiviere();
  assert.equal(fach().size, 2);
  u.netz.an = false;
  assert.equal(await neu.hole('app.js'), 'zwei()');
  assert.equal(await neu.hole(`${KLEIN}?aa`), 'klein');
});

test('aus app/ gestartet hält der Service Worker nichts fest', async () => {
  const u = umgebung(app());
  const w = u.starte(app(), QUELLE);
  await w.installiere();
  assert.equal(await w.hole(''), undefined, 'die Seite geht am Service Worker vorbei');
  assert.equal(await w.hole('app.js'), undefined);
  assert.deepEqual(fassungen(u), []);
});
