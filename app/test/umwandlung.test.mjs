// Kochstand aus Format 1 übernehmen und an geänderte Rezepte anpassen. Aufruf: node --test app/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { mitIds } from './umgebung.mjs';

const { z, gueltig } = await import('../js/modell/stand.js');
const { daten } = await import('../js/modell/rezepte.js');
const f = await import('../js/modell/kochfolge.js');
const v = await import('../js/modell/vorgang.js');
const t = await import('../js/modell/timer.js');
const u = await import('../js/modell/umwandlung.js');

const MIN = 60000;
console.warn = () => {}; // was sich nicht übersetzen lässt, meldet die Umwandlung dort
const T = Date.now();

/** Zwei Teile, fünf Schritte: a1, a2 (30 Min. Hände frei), a3, b1, b2 (5 Min. dabeibleiben). */
const huhn = () => ({ id: 'huhn', titel: 'Huhn', portionen: 2, bausteine: [
  { id: 'a', name: 'Soße', arbeit: 5, zutaten: [], schritte: mitIds([{ text: 'a1' }, { text: 'a2', timer: 30, frei: true }, { text: 'a3' }]) },
  { id: 'b', name: 'Fleisch', arbeit: 5, zutaten: [], schritte: mitIds([{ text: 'b1' }, { text: 'b2', timer: 5, frei: false }]) }
] });
const TABELLE = { huhn: ['a/s01', 'a/s02', 'a/s03', 'b/s01', 'b/s02'], brot: ['teig/s01'] };
const altTimer = (nr, liste, ende, mehr) => ({ id: `huhn:${nr}`, rezept: 'huhn', baustein: nr < 3 ? 'a' : 'b', nr, liste, ende, ...mehr });
const REST = { portionen: { huhn: 4 }, plan: [{ rezept: 'huhn', datum: null, zeit: '19:00', tage: {} }], erledigt: { huhn: { a: true } }, einkauf: { '*': { x: true } }, bereit: { huhn: { 'a:0': true } } };
const alterStand = (kochen, timer = []) => structuredClone({ ...REST, kochen, timer });
const ohneKochen = ({ kochen: _, timer: __, ...rest }) => rest;

/** Umwandeln und so in die App legen; liefert das Ergebnis. */
function nimm(alt, tabelle = TABELLE) {
  daten.rezepte = [huhn()];
  const ergebnis = u.nachFormat2(alt, T, tabelle);
  assert.ok(gueltig({ ...ergebnis.stand, format: 2 }));
  assert.deepEqual(ohneKochen(ergebnis.stand), REST, 'Plan, Portionen, Einkauf und Erledigtes bleiben');
  for (const feld of Object.keys(z)) delete z[feld];
  Object.assign(z, ergebnis.stand);
  return ergebnis;
}
const bild = (ids) => { const r = daten.rezepte[0]; return f.kochBild(r, r.bausteine.filter((b) => ids.includes(b.id)), T); };

test('laufendes Kochen mit mehreren Teilen, Wartezeit und Timer: dieselbe Karte, dieselben Timer', () => {
  const { stand, verloren } = nimm(alterStand(
    { huhn: { 'a,b': { i: 3, um: T - 5 * MIN, von: '#/plan', fertig: [0, 1, 3], jetzt: 4, verlauf: [0, 1, 3], vorher: 'b', erschienen: ['huhn:1'], platz: { nr: 4, stelle: 3 } } } },
    [altTimer(1, 'a,b', T + 20 * MIN), altTimer(4, 'a,b', T + 2 * MIN, { still: true })]
  ));
  assert.equal(verloren, false);
  const [[id, s]] = Object.entries(stand.kochen);
  assert.deepEqual(s, {
    anlass: { art: 'gericht', rezept: 'huhn' }, teile: ['huhn/a', 'huhn/b'], begonnen: T - 5 * MIN,
    bekannt: TABELLE.huhn.map((x) => `huhn/${x}`),
    fertig: ['huhn/a/s01', 'huhn/a/s02', 'huhn/b/s01'], jetzt: 'huhn/b/s02', verlauf: ['huhn/a/s01', 'huhn/a/s02', 'huhn/b/s01'],
    vorher: 'huhn/b', erschienen: ['huhn/a/s02'], platz: { key: 'huhn/b/s02', stelle: 3 }, von: '#/plan', um: T - 5 * MIN
  });
  assert.deepEqual(stand.timer, [
    { id: 'huhn/a/s02', vorgang: id, ende: T + 20 * MIN, dauer: 30 }, { id: 'huhn/b/s02', vorgang: id, ende: T + 2 * MIN, dauer: 5, still: true }
  ]);
  const b = bild(['a', 'b']);
  assert.deepEqual([b.karte.satz, b.nummer, b.erledigt, b.von], ['b2', 4, 3, '#/plan']);
  assert.equal(b.karte.timer.zustand, 'laeuft');
});

test('Pause, Ansicht, Rücknahme und die gemerkte Stelle kommen mit', () => {
  const vorher = { i: 1, um: T, fertig: [0], jetzt: 1 };
  const { stand } = nimm(alterStand({ huhn: {
    a: { ...vorher, fertig: [0, 1], jetzt: 'pause', verlauf: [0, 1], ansicht: { karte: 0, ab: 0 }, merke: { rid: 'huhn', liste: 'b', i: 1 },
      ruecknahme: { nr: 1, stand: vorher, timer: altTimer(1, 'a', T + MIN) } },
    b: { i: 1, um: T - MIN, fertig: [3], jetzt: 4, merke: { rid: 'weg', liste: 'x', i: 0 } }
  } }));
  const r = daten.rezepte[0];
  const [a, b] = r.bausteine.map((x) => v.vorgangFuer(r, [x]));
  const s = stand.kochen[a];
  assert.deepEqual([s.jetzt, s.ansicht, s.merke], ['pause', { karte: 'huhn/a/s01', ab: 0 }, b]);
  assert.deepEqual([s.ruecknahme.key, s.ruecknahme.stand.fertig, s.ruecknahme.timer.vorgang], ['huhn/a/s02', ['huhn/a/s01'], a]);
  assert.ok(!('merke' in stand.kochen[b]), 'ein Ziel, das es nicht mehr gibt, entfällt');
});

test('ganz alter Stand nur mit Stelle: alles davor ist erledigt, der laufende Warteschritt auch', () => {
  const { stand } = nimm(alterStand({ huhn: { 'a,b': { i: 1, um: T } } }, [{ id: 'huhn:1', rezept: 'huhn', baustein: 'a', nr: 1, ende: T + MIN }]));
  const [[id, s]] = Object.entries(stand.kochen);
  assert.deepEqual(s.fertig, ['huhn/a/s01', 'huhn/a/s02']);
  assert.equal(stand.timer[0].vorgang, id);
  assert.equal(bild(['a', 'b']).karte.satz, 'b1');
});

test('Übernommen wird, was in 24 Stunden angefasst wurde oder einen laufenden oder nicht bemerkten Timer hat', () => {
  const alt = { i: 1, um: T - 25 * 60 * MIN, fertig: [0], jetzt: 1 };
  const ohne = nimm(alterStand({ huhn: { a: alt } }, [altTimer(1, 'a', T - MIN, { still: true })]));
  assert.deepEqual([ohne.stand.kochen, ohne.verloren], [{}, false]);
  assert.equal(Object.keys(nimm(alterStand({ huhn: { a: alt } }, [altTimer(1, 'a', T + MIN)])).stand.kochen).length, 1);
  assert.equal(Object.keys(nimm(alterStand({ huhn: { a: { ...alt, um: T - 23 * 60 * MIN } } })).stand.kochen).length, 1);
});

test('48 Stunden mariniert, der Timer ist abgelaufen und läutet noch: Der Kochstand kommt mit', () => {
  const { stand, verloren } = nimm(alterStand({ huhn: { a: { i: 2, um: T - 48 * 60 * MIN, fertig: [0, 1], jetzt: 'pause', verlauf: [0, 1], vorher: 'a' } } }, [altTimer(1, 'a', T - 5 * MIN)]));
  const [id] = Object.keys(stand.kochen);
  assert.deepEqual([verloren, stand.timer[0].vorgang], [false, id]);
  const r = daten.rezepte[0];
  f.zeigeTimer('huhn/a/s02', null, T);
  assert.equal(f.kochBild(r, [r.bausteine[0]], T).karte.satz, 'a3');
});

test('ein echter Stand aus dem Code von Stufe 1: dieselben Karten, Folgen und Timer', async () => {
  const { readFileSync } = await import('node:fs');
  const { ausText } = await import('../js/kern/zustand.js');
  const { FORM } = await import('../js/modell/stand.js');
  const vorlage = JSON.parse(readFileSync(new URL('./stand-v1.json', import.meta.url), 'utf8'));
  const r = vorlage.rezept;
  const nummern = r.bausteine.flatMap((b) => { b.schritte = mitIds(b.schritte); return b.schritte.map((s) => `${b.id}/${s.id}`); });
  for (const s of r.bausteine.flatMap((b) => b.schritte)) s.waehrend = nummern[s.waehrend] ?? null;
  daten.rezepte = [r];
  const alt = ausText(vorlage.stand, FORM, assert.fail, assert.fail);
  const { stand, verloren } = u.nachFormat2(alt, vorlage.jetzt, { huhn: nummern });
  assert.equal(verloren, false);
  assert.deepEqual([stand.plan, stand.portionen], [alt.plan, alt.portionen]);
  for (const feld of Object.keys(z)) delete z[feld];
  Object.assign(z, stand);
  for (const [liste, soll] of Object.entries(vorlage.bilder)) {
    const b = f.kochBild(r, r.bausteine.filter((x) => liste.split(',').includes(x.id)), vorlage.jetzt);
    assert.deepEqual({ satz: b.karte?.satz ?? null, pause: !!b.pause, nummer: b.nummer, erledigt: b.erledigt, gesamt: b.gesamt, haupt: b.haupt.art, von: b.von,
      folge: b.folge.map((e) => e.satz), timer: [...b.leisten, ...b.kapseln].map((x) => [x.name, x.ende]) }, soll, liste);
  }
});

test('ein übriger Timer läuft weiter, gehört aber zu keinem Kochen', () => {
  const { stand } = nimm(alterStand({ huhn: { a: { i: 1, um: T, fertig: [0], jetzt: 1 } } },
    [altTimer(1, 'a', T + MIN, { uebrig: true }), altTimer(4, 'b', T + MIN)]));
  assert.equal(stand.timer.length, 2);
  assert.ok(stand.timer.every((x) => !stand.kochen[x.vorgang]));
  assert.equal(bild(['a']).kapseln.length, 2);
});

test('Umwandlung scheitert: Fehlt die Tabelle oder das Rezept, beginnt nur das Kochen leer', () => {
  const kochen = { huhn: { a: { i: 1, um: T, fertig: [0], jetzt: 1 } } };
  for (const tabelle of [{}, { huhn: 'kaputt' }]) {
    const { stand, verloren } = nimm(alterStand(kochen, [altTimer(1, 'a', T + MIN)]), tabelle);
    assert.deepEqual([stand.kochen, stand.timer, verloren], [{}, [], true]);
  }
  const weg = nimm(alterStand({ brot: { teig: { i: 1, um: T, fertig: [0] } }, ...kochen }));
  assert.equal(weg.verloren, true);
  assert.deepEqual(Object.values(weg.stand.kochen).map((s) => s.teile), [['huhn/a']], 'das andere Kochen bleibt');
});

test('kaputte Kochstände und Timer reißen den Plan nicht mit', () => {
  for (const s of [{ um: T, fertig: [99, null, 'x'], jetzt: 77, verlauf: 3 }, { um: T, fertig: {}, i: 'x' }, { um: T, platz: 4, ansicht: 1, merke: 5, ruecknahme: 7 }]) {
    nimm(alterStand({ huhn: { a: s, '': s } }, [altTimer(77, 'a', T + MIN), { id: 'x', ende: T + MIN }]));
    assert.ok(v.vorgaengeVon(daten.rezepte[0]).every(({ bausteine }) => !bausteine.length || f.kochBild(daten.rezepte[0], bausteine, T)));
  }
});

// ---------- geänderte Rezepte ----------

const GEAENDERT = 'Das Rezept wurde geändert. Bitte die Stelle prüfen.';
/** Kochen von a und b: a wartet mit Timer, b steht auf b2. Danach ändert `aendere` das Rezept. */
function geaendert(aendere) {
  nimm(alterStand({ huhn: { 'a,b': { i: 3, um: T, fertig: [0, 1, 3], jetzt: 4, verlauf: [0, 1, 3], vorher: 'b' } } }, [altTimer(1, 'a,b', T + 20 * MIN)]));
  u.kochstandMeldung();
  aendere(daten.rezepte[0]);
  u.gleicheRezepteAb();
  return { r: daten.rezepte[0], s: Object.values(z.kochen)[0], meldung: u.kochstandMeldung() };
}

test('unverändertes oder nur ergänztes Rezept: nichts geschieht, keine Meldung', () => {
  const { s, meldung } = geaendert((r) => { r.bausteine[1].schritte.push({ id: 's03', text: 'b3' }); });
  assert.equal(meldung, null);
  assert.equal(s.jetzt, 'huhn/b/s02');
});

test('Rezept geändert, der aktuelle Schritt fehlt: Der Teil steht an seinem ersten offenen Schritt', () => {
  const { s, meldung } = geaendert((r) => { r.bausteine[1].schritte = [{ id: 's03', text: 'b0' }, r.bausteine[1].schritte[0], { id: 's04', text: 'b9' }]; });
  assert.equal(meldung, GEAENDERT);
  assert.equal(u.kochstandMeldung(), null, 'nur einmal');
  assert.ok(s.fertig.includes('huhn/b/s03'), 'neu vor dem Erledigten: gilt als erledigt');
  assert.equal(s.jetzt, 'huhn/b/s04');
  assert.equal(bild(['a', 'b']).karte.satz, 'b9');
  u.gleicheRezepteAb();
  assert.equal(u.kochstandMeldung(), null, 'beim nächsten Start passt alles');
});

test('Rezept geändert, der Warteschritt fehlt: Sein Timer läuft unter dem Namen des Teils weiter', () => {
  const { r, s, meldung } = geaendert((x) => { x.bausteine[0].schritte.splice(1, 1); });
  assert.equal(meldung, GEAENDERT);
  assert.deepEqual(s.fertig, ['huhn/a/s01', 'huhn/b/s01']);
  t.raeumeTimer(T);
  const [timer] = t.timerListe();
  assert.equal(t.timerTeil(timer).name, 'Soße');
  assert.equal(bild(['a', 'b']).kapseln[0].name, 'Soße');
  assert.deepEqual(f.zeigeTimer(timer.id, null, T), { vorgang: v.vorgangFuer(r, r.bausteine) });
  // Abgelaufen führt er zum Teil; mit dessen nächstem Schritt endet er.
  const spaeter = T + 21 * MIN;
  f.zeigeTimer(timer.id, null, spaeter);
  assert.equal(f.kochBild(r, r.bausteine, spaeter).karte.satz, 'a3');
  f.weiter(r, r.bausteine, spaeter);
  assert.equal(z.timer.length, 0);
});

test('Rezept geändert, ein Teil fehlt: Er fällt aus dem Vorgang, sein Timer läuft als übriger weiter', () => {
  const { r, s, meldung } = geaendert((x) => { x.bausteine.shift(); });
  assert.equal(meldung, GEAENDERT);
  assert.deepEqual([s.teile, s.fertig, s.jetzt], [['huhn/b'], ['huhn/b/s01'], 'huhn/b/s02']);
  t.raeumeTimer(T);
  assert.deepEqual(t.timerListe().map((x) => t.timerTeil(x).name), ['Huhn']);
  assert.equal(f.kochBild(r, r.bausteine, T).karte.satz, 'b2');
});

test('Rezept geändert, alle Teile oder das Rezept fehlen: kein Absturz, der Plan bleibt', () => {
  const { s } = geaendert((r) => { r.bausteine = [{ id: 'neu', name: 'Neu', zutaten: [], schritte: mitIds([{ text: 'n1' }]) }]; });
  assert.equal(s, undefined);
  assert.deepEqual(z.plan, REST.plan);
  nimm(alterStand({ huhn: { a: { i: 1, um: T, fertig: [0], jetzt: 1 } } }));
  daten.rezepte = [];
  u.gleicheRezepteAb();
  assert.equal(v.vorgang(Object.keys(z.kochen)[0]), null);
});
