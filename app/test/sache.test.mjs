// Die Sache eines Schritts: Auflösung, Wechselblock, Timername und der Zweck einer Zutat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { mitIds } from './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const { schrittSache, timerName } = await import('../js/modell/sache.js');
const { kochSchritte } = await import('../js/modell/kochen.js');
const { leererVorgang } = await import('../js/modell/vorgang.js');
const { alsGericht } = await import('../js/modell/menue.js');
const { timerTeil, timerOrt, kapselName } = await import('../js/modell/timer.js');
const { zutatenImSchritt } = await import('../js/modell/schrittzutaten.js');
const f = await import('../js/modell/kochfolge.js');

const MIN = 60000;
const START = 1_000_000_000;
const um = (minuten) => START + minuten * MIN;

const TEILE = [
  { id: 'jus', name: 'Pilz-Portwein-Jus', farbe: '#111111', kuerzel: 'Ju', bild: 'jus.jpg', bildfarbe: '#aaaaaa', schritte: [{ text: 'Jus kochen.' }] },
  { id: 'teig', name: 'Teig', farbe: '#222222', kuerzel: 'Te', schritte: [{ text: 'Teig kneten.' }] },
  { id: 'garen', name: 'Garen und Anrichten', farbe: '#333333', kuerzel: 'Ga', bild: 'garen.jpg', schritte: [] }
];
const SACHEN = [{ id: 'jus', name: 'Jus' }, { id: 'pilze', name: 'Pilze', bild: 'pilze.jpg' }, { id: 'teller', name: 'Teller' }];

/** Rezept mit den drei Teilen; `schritte` stehen in „Garen und Anrichten". Gekocht wird nur dieser Teil, wenn nichts anderes gesagt ist. */
function rezeptMit(schritte, { sachen = SACHEN, id = 'raviolo', teile = ['garen'] } = {}) {
  const r = { id, titel: id, portionen: 2, bild: 'gericht.jpg', ...(sachen && { sachen }), bausteine: TEILE.map((b) => ({
    arbeit: 1, zutaten: [], ...b, schritte: mitIds(b.id === 'garen' ? schritte : b.schritte)
  })) };
  daten.rezepte = [r];
  Object.assign(z, { kochen: {}, timer: [] });
  const bausteine = r.bausteine.filter((b) => teile.includes(b.id));
  const garen = r.bausteine[2];
  return { r, garen, bausteine, bild: (m = 0) => f.kochBild(r, bausteine, um(m)), tu: (name, m = 0, ...w) => f[name](r, bausteine, ...w, um(m)) };
}
const s = (sache, mehr) => ({ text: `${sache ?? 'etwas'} machen.`, ...(sache && { sache }), ...mehr });

test('Die Sache: freier Eintrag, Teil mit kurzem Namen, Teil ohne Eintrag', () => {
  const { r, garen } = rezeptMit([]);
  const sache = (id, b = garen) => schrittSache(r, b, s(id));
  assert.deepEqual(sache('pilze'), { id: 'pilze', name: 'Pilze', bild: 'pilze.jpg', farbe: '#333333', eigen: true });
  assert.deepEqual(sache('jus'), { id: 'jus', name: 'Jus', bild: 'jus.jpg', bildfarbe: '#aaaaaa', farbe: '#111111', kuerzel: 'Ju', eigen: true });
  assert.deepEqual(sache('teig'), { id: 'teig', name: 'Teig', bild: 'garen.jpg', farbe: '#222222', kuerzel: 'Te', eigen: true }, 'ohne Foto das des eigenen Teils');
  assert.equal(sache('teller').bild, 'garen.jpg');
  assert.equal(sache('teller', r.bausteine[1]).bild, 'gericht.jpg', 'hat auch der Teil keines, das des Gerichts');
  r.sachen[0] = { id: 'jus', name: 'Jus', bild: 'anders.jpg' };
  assert.deepEqual([sache('jus').bild, sache('jus').bildfarbe], ['anders.jpg', undefined], 'die Farbe gehört zum Foto');
});

test('Ohne Angabe und bei unbekannter ID gilt der Teil, mit seinem kurzen Namen', () => {
  const { r, garen } = rezeptMit([]);
  const normal = { id: 'garen', name: 'Garen und Anrichten', bild: 'garen.jpg', farbe: '#333333', kuerzel: 'Ga', eigen: false };
  for (const schritt of [undefined, s(), s('gibtsnicht'), s('garen')]) assert.deepEqual(schrittSache(r, garen, schritt), normal);
  assert.deepEqual([schrittSache(r, r.bausteine[0], s()).name, schrittSache(r, r.bausteine[0], s()).eigen], ['Jus', true]);
  delete r.sachen;
  assert.deepEqual(schrittSache(r, garen, s('pilze')), normal);
});

test('Im Menü gilt das Rezept des Schritts', () => {
  const eins = rezeptMit([], { id: 'eins' });
  const zwei = rezeptMit([], { id: 'zwei', sachen: [{ id: 'pilze', name: 'Steinpilze' }] });
  const menue = alsGericht({ datum: '2027-01-02', zeit: '19:00', gerichte: [eins.r, zwei.r] });
  assert.equal(schrittSache(menue, eins.garen, s('pilze')).name, 'Pilze');
  assert.equal(schrittSache(menue, zwei.garen, s('pilze')).name, 'Steinpilze');
});

test('Wechselt im selben Teil die Sache, sagt es der Block, und „Danach" kündigt es an', () => {
  const k = rezeptMit([s('pilze'), s('pilze'), s('jus'), s('pilze')]);
  assert.deepEqual([k.bild().karte.sache.name, k.bild().karte.wechsel, k.bild().danach.wechselZu], ['Pilze', null, null]);
  k.tu('weiter');
  assert.deepEqual([k.bild().karte.wechsel, k.bild().danach.wechselZu], [null, 'Jus']);
  k.tu('weiter');
  const jus = { art: 'wechsel', titel: 'Jetzt Jus', grund: null };
  assert.deepEqual(k.bild().karte.wechsel, jus);
  k.tu('zurueckBlaettern');
  assert.equal(k.bild().karte.wechsel, null, 'der wieder geöffnete Schritt hat keinen');
  k.tu('zurueckBlaettern');
  assert.equal(k.bild().karte.wechsel, null, 'eine angesehene Karte hat keinen');
  k.tu('zurAktuellen');
  k.tu('weiter');
  assert.deepEqual(k.bild().karte.wechsel, jus, 'Zurückblättern ändert ihn nicht');
  k.tu('weiter');
  assert.deepEqual(k.bild().karte.wechsel, { art: 'wechsel', titel: 'Weiter mit Pilze', grund: 'Hier warst du vorhin.' });
});

test('Beim Wechsel des Teils stehen die Namen der Sachen da', () => {
  const k = rezeptMit([s('pilze'), s('jus')], { teile: ['jus', 'garen'] });
  assert.equal(k.bild().karte.sache.name, 'Jus');
  assert.equal(k.bild().danach.wechselZu, 'Pilze');
  k.tu('weiter');
  assert.deepEqual(k.bild().karte.wechsel, { art: 'wechsel', titel: 'Jetzt Pilze', grund: 'Jus: erledigt.' });
  k.tu('weiter');
  assert.equal(k.bild().karte.wechsel.titel, 'Weiter mit Jus');
});

test('Dieselbe Sache in zwei Teilen: Sie ist nicht „erledigt", wenn es mit ihr weitergeht', () => {
  const k = rezeptMit([s('jus')], { teile: ['jus', 'garen'] });
  k.tu('weiter');
  assert.deepEqual(k.bild().karte.wechsel, { art: 'wechsel', titel: 'Weiter mit Jus', grund: null });
});

test('Nach einer Wartezeit: „Wieder" bei derselben Sache, „Jetzt" bei einer neuen', () => {
  for (const [danach, titel] of [['pilze', 'Wieder Pilze'], ['jus', 'Jetzt Jus']]) {
    const k = rezeptMit([s('pilze', { timer: 10, frei: true }), s(danach)]);
    k.tu('weiter');
    assert.equal(k.bild(1).pause.dann.titel, `Dann ${titel.split(' ')[1]}`);
    k.tu('schonWeiter', 11);
    assert.deepEqual([k.bild(11).karte.wechsel.art, k.bild(11).karte.wechsel.titel], ['rueckkehr', titel]);
  }
});

test('Timer heißen nach `timername`, sonst nach der Sache, sonst nach dem Teil', () => {
  const warte = { timer: 10, frei: true };
  const name = (schritt, sachen) => {
    const k = rezeptMit([schritt, s()], { sachen });
    k.tu('weiter');
    const [t] = z.timer;
    assert.equal(timerOrt(t).b.name, 'Garen und Anrichten', 'der Teil bleibt der Teil');
    assert.equal(timerTeil(t).id, 'garen');
    assert.equal(timerName(k.r, k.garen, schritt), timerTeil(t).name);
    assert.match(kapselName(t, um(1)), new RegExp(`^${timerTeil(t).name}, noch`));
    const [w] = k.bild(1).pause.laeuft;
    assert.deepEqual([w.timer.name, w.titel, w.b.name], [timerTeil(t).name, `Läuft gerade: ${timerTeil(t).name}`, 'Garen und Anrichten']);
    return timerTeil(t).name;
  };
  assert.equal(name(s('pilze', { ...warte, timername: 'Nudelwasser' })), 'Nudelwasser');
  assert.equal(name(s('pilze', warte)), 'Pilze');
  assert.equal(name(s(undefined, warte)), 'Garen und Anrichten');
  assert.equal(name(s('gibtsnicht', warte), null), 'Garen und Anrichten');
  const k = rezeptMit([s('pilze', { timername: 'Nudelwasser' })]);
  assert.equal(timerTeil({ id: `${k.r.id}/garen/s01`, heizen: true }).name, 'Ofen vorheizen');
});

test('Der Zweck steht an der Zutat, wenn die Vorbereitung ihn nennt', () => {
  const butter = (vorbereitung) => {
    const zutaten = [{ name: 'Butter', menge: 25, einheit: 'g', ...(vorbereitung && { vorbereitung }) }];
    return zutatenImSchritt({ text: '**25 g** Butter schmelzen.' }, { zutaten, schritte: [] })[0];
  };
  for (const zweck of ['für die Pilze', 'zum Anrichten', 'zur Jus']) assert.equal(butter(zweck).zweck, zweck);
  for (const keiner of [undefined, 'in Würfeln', 'fürstlich', 'kalt, für die Pilze']) assert.ok(!('zweck' in butter(keiner)), `${keiner}`);
});

test('Alle Rezepte: Ein Teil ohne neue Felder heißt auf jeder Karte wie bisher', () => {
  const ordner = new URL('../../rezepte/', import.meta.url);
  daten.rezepte = readdirSync(ordner).map((d) => JSON.parse(readFileSync(new URL(d, ordner), 'utf8')));
  let n = 0;
  for (const r of daten.rezepte) {
    if (r.sachen || r.bausteine.some((b) => b.schritte.some((x) => x.sache))) continue;
    const schritte = kochSchritte(r, r.bausteine);
    for (const [i, x] of schritte.entries()) {
      z.timer = [];
      z.kochen = { [`${r.id}~x`]: { ...leererVorgang(r, r.bausteine), fertig: schritte.slice(0, i).map((y) => y.key), jetzt: x.key, vorher: schritte[i - 1]?.teil } };
      const { karte } = f.kochBild(r, r.bausteine, START);
      assert.deepEqual([karte.sache.eigen, karte.sache.name], [false, karte.b.name], x.key);
      if (schritte[i - 1]?.teil === x.teil) assert.equal(karte.wechsel, null, x.key);
      n++;
    }
  }
  assert.ok(n > 0);
});
