// Der Fuß der Kochkarte: Kartenaktion, Timerzeile, Wortlaut von „Rückgängig".
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { nachRang, kartenAktion, timerZeile, weitereTimer, laengerText, ruecknahmeText } = await import('../js/modell/kochfuss.js');

const uhr = (name, mehr) => ({ id: name, name, ...mehr });
const laut = (name) => uhr(name, { tonAus: true });

test('Kartenaktion: höchstens eine im Fuß, nach Rang; die verdrängten stehen in der Karte', () => {
  const arten = (...liste) => {
    const { fuss, karte } = kartenAktion(nachRang(liste.map((art) => ({ art }))));
    return [fuss?.art ?? null, karte.map((x) => x.art)];
  };
  assert.deepEqual(arten(), [null, []]);
  assert.deepEqual(arten('timerStarten'), ['timerStarten', []]);
  assert.deepEqual(arten('timerStarten', 'laenger'), ['laenger', ['timerStarten']]);
  assert.deepEqual(arten('timerBeenden', 'jetztMachen'), ['jetztMachen', ['timerBeenden']]);
  assert.deepEqual(arten('timerStarten', 'timerBeenden', 'jetztMachen', 'laenger'), ['laenger', ['jetztMachen', 'timerBeenden', 'timerStarten']]);
});

test('Timerzeile: der dringendste laufende, die übrigen als Zahl', () => {
  assert.equal(timerZeile([], []), null);
  assert.deepEqual(timerZeile([], [uhr('Püree')]), { art: 'laeuft', timer: uhr('Püree'), weitere: 0 });
  assert.equal(timerZeile([], [uhr('Püree'), uhr('Jus'), uhr('Teig'), uhr('Brot')]).weitere, 3);
  assert.deepEqual([1, 3].map(weitereTimer), ['1 weiterer Timer', '3 weitere Timer']);
});

test('Ablaufzeile: einer läutet, daneben laufen andere', () => {
  const eine = timerZeile([laut('Püree')], [uhr('Teig'), uhr('Jus')]);
  assert.deepEqual([eine.art, eine.kopf, eine.zusatz, eine.laufen, eine.tonName], ['laeutet', 'Püree', '', '+2 laufen', 'Ton aus']);
  assert.equal(timerZeile([laut('Püree')], [uhr('Teig')]).laufen, '+1 läuft');
  assert.equal(timerZeile([laut('Püree')], []).laufen, '');
});

test('Ablaufzeile: mehrere abgelaufene sind eine Zeile', () => {
  const drei = timerZeile([laut('Püree'), laut('Jus'), laut('Teig')], [uhr('Brot')]);
  assert.deepEqual([drei.art, drei.kopf, drei.zusatz, drei.laufen, drei.tonName], ['laeutet', '3 abgelaufen', 'Püree', '+1 läuft', 'Ton aus für 3 Timer']);
  const gemischt = timerZeile([uhr('Püree'), laut('Jus')], []);
  assert.deepEqual([gemischt.art, gemischt.zahl, gemischt.timer.name, gemischt.tonName], ['laeutet', 2, 'Jus', 'Ton aus'], 'der läutende steht da');
});

test('quittiert: roter Rand, daneben der nächste laufende', () => {
  const zeile = timerZeile([uhr('Püree')], [uhr('Teig'), uhr('Jus')]);
  assert.deepEqual([zeile.art, zeile.kopf, zeile.daneben.name, zeile.weitere], ['quittiert', 'Püree', 'Teig', 1]);
  const allein = timerZeile([uhr('Püree'), uhr('Jus')], []);
  assert.deepEqual([allein.kopf, allein.zusatz, allein.daneben, allein.weitere], ['2 abgelaufen', 'Püree', null, 0]);
});

test('„Rückgängig" nennt, was es zurücknimmt', () => {
  assert.deepEqual(['gart', 'kühlt ab', 'im Ofen', 'unter Druck'].map((x) => laengerText(x, 5)),
    ['gart 5 Min. länger', 'kühlt 5 Min. länger ab', 'bleibt 5 Min. länger im Ofen', 'bleibt 5 Min. länger unter Druck']);
  assert.deepEqual(ruecknahmeText({ art: 'laenger', name: 'Gänsejus', zustand: 'gart', minuten: 5 }),
    { titel: 'Timer verlängert', grund: 'Gänsejus: gart 5 Min. länger.', rueckgaengig: 'Rückgängig: Gänsejus 5 Min. länger' });
  assert.deepEqual(ruecknahmeText({ name: 'Teig', rest: '38:22' }),
    { titel: 'Timer Teig beendet', grund: 'Er lief noch 38:22.', rueckgaengig: 'Rückgängig: Timer Teig beendet' });
  assert.equal(ruecknahmeText({ name: 'Teig', rest: null }).grund, 'Er war abgelaufen.');
});
