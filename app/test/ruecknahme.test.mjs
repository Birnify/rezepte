// „Rückgängig" nach „5 Min. länger" steht im Kochstand. Fassung a11f0cb, die vor Stufe 5 veröffentlicht war, liest diesen
// Stand und kocht damit weiter. Ohne Git-Verlauf (flacher Abzug in der Action) entfällt dieser Teil.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { speicher, mitIds } from './umgebung.mjs';

const FASSUNG = 'a11f0cb';
const WURZEL = fileURLToPath(new URL('../../', import.meta.url));
const git = (...w) => execFileSync('git', w, { cwd: WURZEL, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 });
const MIN = 60000;
const START = Date.now();
const um = (m) => START + m * MIN;

const { daten } = await import('../js/modell/rezepte.js');
const { z, speichern } = await import('../js/modell/stand.js');
const f = await import('../js/modell/kochfolge.js');
const t = await import('../js/modell/timer.js');
const { vorgangFuer } = await import('../js/modell/vorgang.js');

const teil = (id, schritte) => ({ id, name: id.toUpperCase(), arbeit: 1, zutaten: [], schritte: mitIds(schritte).map((s, i) => ({ text: `${id}${i + 1}`, waehrend: null, ...s })) });
const r = { id: 'rueck', titel: 'Rück', portionen: 2, bausteine: [teil('a', [{ timer: 30, frei: true, geraet: { name: 'ofen', grad: 180, art: 'Umluft' } }, {}, {}]), teil('b', [{}, {}, {}])] };
daten.rezepte = [r];
const bs = r.bausteine;
const satz = (m) => f.kochBild(r, bs, um(m)).karte?.schritt.text ?? 'pause';

function bisLaenger() {
  z.kochen = {}; z.timer = [];
  f.kochBild(r, bs, um(0));
  f.weiter(r, bs, um(0));
  t.stelleAlleStill(um(31));
  f.weiter(r, bs, um(31));
  assert.equal(satz(31), 'a2');
  assert.ok(f.laenger(r, bs, um(31)));
}

test('„5 Min. länger" lässt sich zurücknehmen: dieselbe Karte, derselbe abgelaufene Timer', () => {
  bisLaenger();
  const bild = f.kochBild(r, bs, um(32));
  assert.equal(bild.karte.schritt.text, 'b2');
  assert.deepEqual([bild.karte.wechsel.titel, bild.karte.wechsel.rueckgaengig], ['Weiter mit B', 'Rückgängig: A 5 Min. länger']);
  assert.equal(t.findeTimer('rueck/a/s01').ende, um(36));
  assert.ok(f.zuruecknehmen(r, bs, um(32)));
  assert.equal(satz(32), 'a2');
  assert.deepEqual([t.findeTimer('rueck/a/s01').ende, t.findeTimer('rueck/a/s01').still], [um(30), true]);
  assert.equal(f.kochBild(r, bs, um(32)).neben[0].art, 'laenger');
});

test('nach dem nächsten Kartenwechsel ist „Rückgängig" vorbei', () => {
  bisLaenger();
  f.weiter(r, bs, um(32));
  assert.equal(f.kochBild(r, bs, um(32)).karte.wechsel?.rueckgaengig, undefined);
  assert.equal(f.zuruecknehmen(r, bs, um(32)), false);
});

test('die veröffentlichte Fassung liest den Stand und schreibt ihn weiter', async (pruefung) => {
  let dateien;
  try { dateien = git('ls-tree', '-r', '--name-only', FASSUNG, 'app/js').trim().split('\n'); } catch { return pruefung.skip('kein Git-Verlauf'); }
  let vorher;
  const ordner = mkdtempSync(join(tmpdir(), 'rezepte-'));
  try {
    for (const datei of dateien.filter((x) => x.endsWith('.js'))) {
      mkdirSync(dirname(join(ordner, datei)), { recursive: true });
      writeFileSync(join(ordner, datei), git('show', `${FASSUNG}:${datei}`));
    }
    writeFileSync(join(ordner, 'package.json'), '{"type":"module"}');
    bisLaenger();
    speichern();
    vorher = speicher['rezepte.zustand'];
    const id = vorgangFuer(r, bs);
    assert.equal(JSON.parse(speicher['rezepte.zustand']).kochen[id].ruecknahme.art, 'laenger');
    const alt = (p) => import(pathToFileURL(join(ordner, 'app/js/modell', p)).href);
    const altDaten = await alt('rezepte.js');
    const altStand = await alt('stand.js');
    const altFolge = await alt('kochfolge.js');
    altDaten.daten.rezepte = [r];
    assert.ok(altStand.z.kochen[id], 'der Vorgang ist da');
    assert.equal(altFolge.kochBild(r, bs, um(32)).karte.schritt.text, 'b2');
    assert.ok(altFolge.weiter(r, bs, um(33)));
    assert.equal(altFolge.kochBild(r, bs, um(33)).karte.schritt.text, 'b3');
    altStand.speichern();
    const danach = JSON.parse(speicher['rezepte.zustand']);
    assert.equal(danach.format, 2);
    assert.ok(danach.kochen[id].fertig.includes('rueck/b/s02'));
  } finally {
    rmSync(ordner, { recursive: true, force: true });
    // Was die alte Fassung geschrieben hat, wäre für die nächsten Tests ein anderes Fenster.
    if (vorher) speicher['rezepte.zustand'] = vorher;
  }
});

test('Wurde in einem Vorgang, den die Handlung geändert hat, an derselben Stelle weitergekocht, geht es nicht mehr, und nichts ändert sich', async () => {
  const { z } = await import('../js/modell/stand.js');
  const { mitRuecknahme } = await import('../js/modell/ruecknahme.js');
  for (const weiter of [false, true]) {
    Object.assign(z, { plan: [], kochen: { a: { anlass: { rezept: 'a' }, teile: ['a/t'], fertig: ['a/t/s01'] } }, timer: [{ id: 'a/t/s01', vorgang: 'a', ende: 5 }] });
    const { rueckgaengig } = mitRuecknahme(() => { z.kochen.a.fertig = []; z.timer = []; });
    if (weiter) z.kochen.a.fertig = ['a/t/s02'];
    assert.equal(rueckgaengig(), !weiter);
    assert.deepEqual([z.kochen.a.fertig, z.timer.length], weiter ? [['a/t/s02'], 0] : [['a/t/s01'], 1]);
  }
});

test('Haken gesetzt, dann alle Haken des Gerichts geleert (neu eingeplant): „Rückgängig" meldet, dass es nicht mehr geht', async () => {
  const { z } = await import('../js/modell/stand.js');
  const { mitRuecknahme } = await import('../js/modell/ruecknahme.js');
  Object.assign(z, { plan: [], kochen: {}, timer: [], erledigt: { a: { t: true } } });
  const { rueckgaengig } = mitRuecknahme(() => { z.erledigt.a.t = false; });
  delete z.erledigt.a;
  assert.equal(rueckgaengig(), false);
  assert.deepEqual(z.erledigt, {});
});
