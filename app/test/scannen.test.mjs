// QR-Code scannen: hin und zurück ohne Browser (dienste/qr.js erzeugt, js/fremd/jsQR.js liest) und die Regeln aus modell/scannen.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { speicher } from './umgebung.mjs';
import { fenster } from './fenster.mjs';

const { adresse, paketAus } = await import('../js/adressen.js');
const { packe, entpacke } = await import('../js/dienste/packen.js');
const { qrCode } = await import('../js/dienste/qr.js');
const { ausschnitt, gelesenerCode, kameraFehler, KANTE_HOECHSTENS, LESESTUFEN, KEINE_KAMERA, KEIN_LESER, FREMDER_CODE } = await import('../js/modell/scannen.js');

/** jsQR ist ein klassisches Skript (UMD); die App lädt es erst mit dem Scanner nach. */
function ladeLeser() {
  const modul = { exports: {} };
  new Function('module', 'exports', readFileSync(new URL('../js/fremd/jsQR.js', import.meta.url), 'utf8'))(modul, modul.exports);
  return modul.exports;
}
const jsQR = ladeLeser();

const RAND = 4; // heller Rand in Feldern, wie ui/qrbild.js

/** Der Code als Bild: RGBA, `px` Bildpunkte je Feld. */
function alsBild(zeilen, px = 4) {
  const kante = (zeilen.length + 2 * RAND) * px;
  const daten = new Uint8ClampedArray(kante * kante * 4).fill(255);
  zeilen.forEach((zeile, y) => zeile.forEach((an, x) => {
    if (!an) return;
    for (let dy = 0; dy < px; dy++) {
      for (let dx = 0; dx < px; dx++) daten.fill(0, (((y + RAND) * px + dy) * kante + (x + RAND) * px + dx) * 4, (((y + RAND) * px + dy) * kante + (x + RAND) * px + dx) * 4 + 3);
    }
  }));
  return { daten, kante };
}
function lies(text, px) {
  const { daten, kante } = alsBild(qrCode(text), px);
  return jsQR(daten, kante, kante, { inversionAttempts: 'dontInvert' })?.data ?? null;
}

const T = Date.UTC(2026, 11, 28, 12);
const alsUrl = (paket) => `https://birnify.github.io/rezepte/${adresse.uebernahme(paket)}`;
const IDS = Array.from({ length: 90 }, (_, i) => `gericht-mit-einem-langen-namen-${(i * 7919).toString(36)}-${i}`);
const rezept = (id) => ({ id, titel: id, portionen: 2, bausteine: [{ id: 'a', name: 'A', zutaten: [], schritte: [{ id: 's01', text: 'a1' }] }] });

let zaehler = 0;
/** Ein Gerät, dessen Plan wächst, bis der Link für den QR-Code fast so lang ist, wie er sein darf. */
async function langerLink() {
  for (const k of Object.keys(speicher)) delete speicher[k];
  globalThis.window ??= { addEventListener() {} };
  const name = `scan${++zaehler}`;
  const m = (pfad) => fenster(name, pfad);
  const { daten } = await m('modell/rezepte.js');
  Object.assign(daten, { stand: '2026-12-28T08:00:00.000Z', rezepte: IDS.map(rezept), schrittnummern: { r: ['a/s01'] } });
  (await m('modell/umwandlung.js')).wandleAltenStand();
  const plan = await m('modell/plan.js');
  const uebergabe = await m('modell/uebergabe.js');
  let bester = null;
  for (const [i, id] of IDS.entries()) {
    plan.setzeTermin([id], `2099-01-${String((i % 28) + 1).padStart(2, '0')}`, `${10 + (i % 10)}:${i % 2 ? '30' : '00'}`);
    const { code } = await uebergabe.macheLinks({ packe, alsUrl }, T);
    if (!code || code.ohne.length || code.url.length > uebergabe.CODE_HOECHSTENS) break;
    bester = code.url;
  }
  return { url: bester, uebergabe };
}

test('hin und zurück: ein echter Übergabe-Link mit rund 1200 Zeichen, bei 4 Bildpunkten je Feld', async () => {
  const { url, uebergabe } = await langerLink();
  assert.ok(url.length > 1100 && url.length <= uebergabe.CODE_HOECHSTENS, `Länge ${url.length}`);
  const felder = qrCode(url).length;
  assert.ok(felder >= 109 && felder <= 117, `${felder} Felder je Seite`);
  const gelesen = lies(url, 4);
  assert.equal(gelesen, url);
  // … und der Plan darin ist derselbe.
  const stand = await uebergabe.liesPaket(paketAus(gelesen), entpacke, T);
  assert.equal(stand.art, 'gut');
  assert.ok(stand.stand.plan.length > 20);
});

test('hin und zurück: derselbe lange Link bei 3 Bildpunkten je Feld und ein kurzer Link', async () => {
  const { url } = await langerLink();
  assert.equal(lies(url, 3), url);
  const kurz = alsUrl(`1${await packe(JSON.stringify({ f: 2, v: T }))}`);
  assert.ok(kurz.length < 120, `Länge ${kurz.length}`);
  assert.equal(lies(kurz, 4), kurz);
  assert.equal(lies('Grüße aus der Küche', 4), 'Grüße aus der Küche');
});

test('ein Bild ohne Code: nichts gelesen', () => {
  const kante = 200;
  assert.equal(jsQR(new Uint8ClampedArray(kante * kante * 4).fill(255), kante, kante, { inversionAttempts: 'dontInvert' }), null);
});

test('gelesener Code: Plan-Link, fremder Code, kein Code', () => {
  const link = 'https://birnify.github.io/rezepte/#/uebernahme/1pAbc-_9';
  assert.deepEqual(gelesenerCode(link), { art: 'plan', text: link });
  assert.deepEqual(gelesenerCode('http://localhost:8769/#/uebernahme/1uXyz'), { art: 'plan', text: 'http://localhost:8769/#/uebernahme/1uXyz' });
  for (const fremd of ['https://example.org/', 'WIFI:S:Netz;;', '', 'https://birnify.github.io/rezepte/#/plan', '#/uebernahme/']) {
    assert.deepEqual(gelesenerCode(fremd), { art: 'fremd' }, fremd);
  }
  assert.equal(gelesenerCode(null), null);
  assert.equal(gelesenerCode(undefined), null);
  assert.equal(FREMDER_CODE, 'Das ist kein Code mit einem Plan.');
});

test('Ausschnitt: das Quadrat in der Mitte, nie vergrößert, verkleinert erst über der Grenze', () => {
  assert.deepEqual(ausschnitt(1920, 1080), { x: 420, y: 0, seite: 1080, kante: 1080 });
  assert.deepEqual(ausschnitt(1080, 1920), { x: 0, y: 420, seite: 1080, kante: 1080 });
  assert.deepEqual(ausschnitt(640, 480), { x: 80, y: 0, seite: 480, kante: 480 });
  assert.deepEqual(ausschnitt(3840, 2160), { x: 840, y: 0, seite: 2160, kante: KANTE_HOECHSTENS });
  assert.deepEqual(ausschnitt(1281, 720), { x: 280, y: 0, seite: 720, kante: 720 });
  assert.ok(KANTE_HOECHSTENS >= 1000, 'ein Code mit 117 Feldern muss lesbar bleiben');
  assert.equal(ausschnitt(0, 0), null);
  assert.equal(ausschnitt(undefined, 480), null);
});

test('Ausschnitt: die Größe wechselt von Versuch zu Versuch, die volle ist jedes dritte Mal dran', () => {
  const kanten = (b, h) => Array.from({ length: 7 }, (_, lauf) => ausschnitt(b, h, lauf).kante);
  assert.deepEqual(LESESTUFEN, [1, 0.85, 0.7]);
  assert.deepEqual(kanten(1920, 1080), [1080, 918, 756, 1080, 918, 756, 1080]);
  assert.deepEqual(kanten(3840, 2160), [1080, 918, 756, 1080, 918, 756, 1080]);
  assert.deepEqual(kanten(1280, 720), [720, 612, 504, 720, 612, 504, 720]);
  // Eine kleine Kamera wird nicht noch kleiner gerechnet.
  assert.deepEqual(kanten(640, 480), [480, 480, 480, 480, 480, 480, 480]);
  assert.deepEqual(kanten(320, 240), [240, 240, 240, 240, 240, 240, 240]);
  // Der Ausschnitt selbst bleibt derselbe.
  assert.deepEqual([ausschnitt(1920, 1080, 1).x, ausschnitt(1920, 1080, 2).seite], [420, 1080]);
});

test('Kamerafehler: je Ursache ein eigener Satz, alle mit dem Rückweg über den Link', () => {
  const art = (name) => kameraFehler(Object.assign(new Error('x'), { name })).art;
  assert.deepEqual(['NotAllowedError', 'SecurityError'].map(art), ['gesperrt', 'gesperrt']);
  assert.deepEqual(['NotFoundError', 'OverconstrainedError', 'NotSupportedError', KEINE_KAMERA].map(art), ['keine', 'keine', 'keine', 'keine']);
  assert.deepEqual(['NotReadableError', 'AbortError'].map(art), ['belegt', 'belegt']);
  assert.equal(art(KEIN_LESER), 'leser');
  assert.deepEqual([art('TypeError'), kameraFehler(null).art, kameraFehler(undefined).art], ['sonst', 'sonst', 'sonst']);
  assert.equal(kameraFehler({ name: 'NotAllowedError' }).text, 'Die Kamera ist für diese Seite gesperrt. In den Einstellungen erlauben oder den Link einfügen.');
  const saetze = ['NotAllowedError', 'NotFoundError', 'NotReadableError', KEIN_LESER, 'Anderes'].map((name) => kameraFehler({ name }).text);
  assert.equal(new Set(saetze).size, 5);
  for (const satz of saetze) assert.match(satz, /Link ein/);
  // Ein Name wie „constructor" trifft nichts Geerbtes.
  assert.equal(art('constructor'), 'sonst');
});
