// Jeder Timer lässt sich wegwischen: „Damit bin ich fertig." Die gezeigte Karte bleibt, „Rückgängig" stellt alles genau her.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const f = await import('../js/modell/kochfolge.js');
const t = await import('../js/modell/timer.js');
const a = await import('../js/modell/abschluss.js');

const MIN = 60000;
const T = new Date(2027, 0, 12, 12).getTime();
const schritt = (id, extra = {}) => ({ id, text: `Schritt ${id}.`, timer: null, ...extra });
const warte = (id, timer) => schritt(id, { text: 'Ruhen lassen.', timer, frei: true });
const teil = (id, schritte) => ({ id, name: id.toUpperCase(), zutaten: [], schritte });
const sauce = teil('sauce', [warte('s01', 30), schritt('s02')]);
const teig = teil('teig', [schritt('s01'), schritt('s02', { timer: 5, frei: false }), schritt('s03')]);
let r;
function neu(...bausteine) {
  Object.assign(z, { kochen: {}, timer: [], plan: [], erledigt: {}, bereit: {}, portionen: {}, auslaufend: {}, ofen: {} });
  r = { id: 'mantu', titel: 'Mantu', kategorie: 'Hauptspeise', portionen: 2, bausteine };
  daten.rezepte = [r];
  f.beginneFolge(r, r.bausteine, T);
}
const bild = (um) => f.kochBild(r, r.bausteine, um);
const stand = () => structuredClone({ kochen: z.kochen, timer: z.timer, ofen: z.ofen, erledigt: z.erledigt, plan: z.plan });
const tu = (name, um, ...x) => assert.ok(f[name](r, r.bausteine, ...x, um), `${name} geht nicht`);
const S1 = 'mantu/sauce/s01';

for (const [wie, um, still] of [['laufend', T + 10 * MIN, false], ['läutend', T + 31 * MIN, false], ['stumm abgelaufen', T + 31 * MIN, true]]) {
  test(`${wie}: Karte bleibt, der Schritt bleibt getan, der Teil wartet nicht mehr; „Rückgängig" genau`, () => {
    neu(sauce, teig);
    tu('weiter', T);
    if (still) t.stelleStill(S1);
    const karte = bild(um).karte.key;
    assert.equal(karte, 'mantu/teig/s01');
    const vorher = stand();
    const { text, rueckgaengig } = a.nimmTimerWeg(S1, um);
    assert.equal(text, 'SAUCE gilt als fertig');
    const b = bild(um);
    assert.deepEqual([z.timer, b.karte.key, b.leisten, b.kapseln, t.laeutet(um)], [[], karte, [], [], false]);
    assert.ok(Object.values(z.kochen)[0].fertig.includes(S1));
    const danach = stand();
    assert.ok(rueckgaengig());
    assert.deepEqual(stand(), vorher);
    Object.assign(z, danach);
    // Die Sauce kommt nach der normalen Reihenfolge dran, ohne Pause.
    for (let i = 0; i < 3; i += 1) tu('weiter', um);
    assert.equal(bild(um).karte.key, 'mantu/sauce/s02');
  });
}

test('In der Pause geht es weiter, wenn dadurch etwas zu tun ist, und „Rückgängig" führt in sie zurück', () => {
  for (const um of [T + MIN, T + 31 * MIN]) {
    neu(sauce);
    tu('weiter', T);
    assert.equal(bild(um).art, 'pause');
    const vorher = stand();
    const { rueckgaengig } = a.nimmTimerWeg(S1, um);
    assert.equal(bild(um).karte?.key, 'mantu/sauce/s02');
    assert.ok(rueckgaengig());
    assert.deepEqual(stand(), vorher);
    assert.equal(bild(um).art, 'pause');
  }
});

test('In der Pause mit zweien: Bleibt nichts zu tun, bleibt die Pause', () => {
  neu(teil('sauce', [warte('s01', 30), schritt('s02')]), { ...teil('teig', [warte('s01', 60), schritt('s02')]) });
  r.bausteine[0].braucht = [];
  tu('weiter', T);
  tu('weiter', T);
  assert.equal(bild(T + MIN).pause.laeuft.length, 2);
  const kennung = bild(T + MIN).kennung;
  a.nimmTimerWeg('mantu/teig/s01', T + MIN);
  assert.equal(bild(T + MIN).karte.key, 'mantu/teig/s02');
  assert.notEqual(bild(T + MIN).kennung, kennung, 'die Tippsperre greift');
});

test('Angesehene Karte über der Pause: Auch sie bleibt stehen', () => {
  neu(sauce);
  tu('weiter', T);
  tu('ansehen', T + MIN, S1);
  a.nimmTimerWeg(S1, T + MIN);
  assert.equal(bild(T + MIN).karte.key, S1);
  tu('zurAktuellen', T + MIN);
  assert.equal(bild(T + MIN).karte.key, 'mantu/sauce/s02');
});

test('Dabeibleiben: Nur der Timer verschwindet, der Schritt bleibt offen', () => {
  neu(teig);
  tu('weiter', T);
  tu('starteSchrittTimer', T, 'mantu/teig/s02');
  a.nimmTimerWeg('mantu/teig/s02', T + MIN);
  const b = bild(T + MIN);
  assert.deepEqual([b.karte.key, b.karte.timer.zustand, z.timer], ['mantu/teig/s02', 'offen', []]);
});

test('Wartender Teil ohne Kochvorgang: im Plan erledigt; „Rückgängig" holt ihn zurück', () => {
  neu(teil('sauce', [schritt('s01'), warte('s02', 30)]), teig);
  z.plan = [{ rezept: 'mantu', datum: '2027-01-13', zeit: '20:00', tage: {} }];
  z.kochen = {};
  z.timer = [{ id: 'mantu/sauce/s02', vorgang: null, ende: T + 30 * MIN, dauer: 30 }];
  const vorher = stand();
  const { text, rueckgaengig } = a.nimmTimerWeg('mantu/sauce/s02', T);
  assert.match(text, /SAUCE erledigt/);
  assert.deepEqual([z.timer, z.erledigt.mantu], [[], { sauce: true }]);
  assert.ok(rueckgaengig());
  assert.deepEqual([z.timer, z.erledigt.mantu?.sauce ?? false], [vorher.timer, false]);
});

test('Timer eines Gerichts, das diese Fassung nicht kennt, und einer, den es nicht mehr gibt', () => {
  neu(sauce);
  z.timer.push({ id: 'fremd/x/s01', vorgang: 'weg', ende: T - 1, dauer: 5 });
  assert.ok(a.nimmTimerWeg('fremd/x/s01', T));
  assert.equal(z.timer.length, 0);
  assert.equal(a.nimmTimerWeg('fremd/x/s01', T), null);
});

test('Der Teil ist inzwischen weitergekocht: „Rückgängig" lässt ihn nicht wieder warten', () => {
  neu(sauce, teig);
  tu('weiter', T);
  const { rueckgaengig } = a.nimmTimerWeg(S1, T + MIN);
  tu('jetztMachen', T + MIN, 'mantu/sauce/s02');
  tu('weiter', T + MIN);
  assert.equal(rueckgaengig(), false);
  assert.equal(z.timer.length, 0);
});

test('Der Timer der Pause (Zeit zum Vorheizen): laufend und läutend weggewischt heißt „Jetzt schon weiter"', () => {
  const geraet = { art: 'Umluft', grad: 200 };
  for (const um of [T + MIN, T + 49 * MIN]) {
    neu(teil('teig', [schritt('s01'), warte('s02', 60), schritt('s03', { text: 'Ofen auf **200 °C** Umluft vorheizen.', timer: 12, frei: true, geraet, waehrend: 'teig/s02' }), schritt('s04', { text: 'Backen.', timer: 20, frei: true, geraet })]));
    tu('weiter', T);
    tu('weiter', T);
    assert.deepEqual([bild(T).art, z.timer.map((x) => x.id)], ['pause', ['mantu/teig/s02', 'mantu/teig/pause']]);
    const vorher = stand();
    const { rueckgaengig } = a.nimmTimerWeg('mantu/teig/pause', um);
    assert.equal(bild(um).karte?.key, 'mantu/teig/s03');
    assert.equal(z.timer.length, 1);
    assert.ok(rueckgaengig());
    assert.deepEqual(stand(), vorher);
  }
});

test('Die Meldung nach dem Wegwischen sagt, was jetzt gilt; die nächste Karte des Teils nennt das Fertig-Zeichen noch einmal', () => {
  const geraet = { art: 'Umluft', grad: 200 };
  const faelle = [
    [{ text: 'Ofen auf **200 °C** Umluft vorheizen.', timer: 12, frei: true, geraet }, 'Ofen gilt als heiß'],
    [{ text: 'Wasser aufkochen.', timer: 12, frei: true, fertig: 'das Wasser kocht' }, 'Wasser gilt als kochend'],
    [{ text: 'Rühren.', timer: 5, frei: false }, 'Timer CREME entfernt'],
    [{ text: 'Kalt stellen.', timer: 60, frei: true, fertig: 'die Creme fest ist' }, 'CREME gilt als fertig']
  ];
  for (const [warten, text] of faelle) {
    neu(teil('creme', [schritt('s01'), schritt('s02', warten), schritt('s03')]));
    tu('weiter', T);
    if (warten.frei) tu('weiter', T); else tu('starteSchrittTimer', T, 'mantu/creme/s02');
    assert.equal(a.nimmTimerWeg('mantu/creme/s02', T + MIN).text, text);
  }
  assert.equal(bild(T + MIN).karte.key, 'mantu/creme/s03');
  assert.match(bild(T + MIN).karte.hinweise.join(), /Vorher:.* fertig, wenn die Creme fest ist/);
  // Hat der Schritt selbst etwas zu sagen, geht das vor.
  for (const eigen of [{ hinweis: 'Nicht rühren.' }, { fertig: 'sie glänzt' }]) {
    neu(teil('creme', [schritt('s01'), schritt('s02', faelle.at(-1)[0]), schritt('s03', eigen)]));
    tu('weiter', T);
    tu('weiter', T);
    a.nimmTimerWeg('mantu/creme/s02', T + MIN);
    assert.deepEqual([bild(T + MIN).karte.hinweise.length, /Vorher/.test(bild(T + MIN).karte.hinweise.join())], [1, false]);
  }
});

test('„Rückgängig" nach dem Wegwischen: Blättern und andere Teile hindern nicht, das inzwischen Getane bleibt', () => {
  for (const [dazwischen, karte] of [[['zurueckBlaettern'], 'mantu/teig/s01'], [['ansehen', 'mantu/teig/s01'], 'mantu/teig/s01'], [['weiter'], 'mantu/teig/s02']]) {
    neu(sauce, teil('teig', [schritt('s01'), schritt('s02'), schritt('s03')]));
    tu('weiter', T);
    const [timer] = structuredClone(z.timer);
    const { rueckgaengig } = a.nimmTimerWeg(S1, T + MIN);
    f[dazwischen[0]](r, r.bausteine, ...dazwischen.slice(1), T + 2 * MIN);
    const getan = [...Object.values(z.kochen)[0].fertig];
    assert.equal(rueckgaengig(), true, dazwischen[0]);
    assert.deepEqual([z.timer, Object.values(z.kochen)[0].fertig], [[timer], getan], dazwischen[0]);
    f.zurAktuellen(r, r.bausteine, T + 2 * MIN);
    assert.equal(bild(T + 2 * MIN).karte.key, karte, dazwischen[0]);
  }
});

test('Ist der Ofen inzwischen anders gestellt, geht „Rückgängig" nicht mehr und ändert nichts', () => {
  const geraet = (grad) => ({ art: 'Umluft', grad });
  neu(teil('blech', [schritt('s01', { text: 'Backen.', timer: 40, frei: true, geraet: geraet(200) }), schritt('s02')]), teil('brot', [schritt('s01'), schritt('s02', { text: 'Ofen auf **240 °C** Umluft vorheizen.', timer: 12, frei: true, geraet: geraet(240) }), schritt('s03', { text: 'Backen.', timer: 20, frei: true, geraet: geraet(240) })]));
  tu('weiter', T);
  const { rueckgaengig } = a.nimmTimerWeg('mantu/blech/s01', T + MIN);
  tu('jetztMachen', T + MIN, 'mantu/blech/s02');
  tu('jetztMachen', T + MIN, 'mantu/brot/s02');
  tu('weiter', T + MIN);
  const vorher = stand();
  assert.equal(rueckgaengig(), false);
  assert.deepEqual(stand(), vorher);
});
