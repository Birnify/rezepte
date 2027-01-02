// Schritt-IDs: Vergabe mit --ids und die Prüfregeln dazu. Aufruf: node --test app/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { nenntEndmenge, pruefe, pruefeRezept, reineWartezeit, WURZEL } from '../../werkzeug/pruefen.mjs';
import { vergibIds, TABELLE, ZAEHLER } from '../../werkzeug/schritt-ids.mjs';

const NAME = 'eigelb-raviolo.json';
const echt = () => JSON.parse(readFileSync(join(WURZEL, 'rezepte', NAME), 'utf8'));
/** Das Rezept, als wären seine IDs eben erst der Reihe nach vergeben worden. */
const frisch = () => {
  const r = echt();
  const neu = new Map(r.bausteine.flatMap((b) => b.schritte.map((s, i) => [`${b.id}/${s.id}`, `s${String(i + 1).padStart(2, '0')}`])));
  for (const b of r.bausteine) for (const s of b.schritte) {
    s.id = neu.get(`${b.id}/${s.id}`);
    if (s.waehrend) s.waehrend = `${s.waehrend.split('/')[0]}/${neu.get(s.waehrend)}`;
  }
  return r;
};
const fehlerVon = (aendere) => {
  const r = echt();
  for (const s of r.bausteine[0].schritte) delete s.direkt; // die Fälle hier ändern, was davor steht
  aendere(r.bausteine[0].schritte, r);
  const fehler = [];
  pruefeRezept(r, NAME, fehler, []);
  return fehler;
};

test('IDs: fehlend, falsch gebaut und doppelt sind Fehler; gleiche IDs in zwei Teilen nicht', () => {
  assert.deepEqual(fehlerVon(() => {}), []);
  assert.match(fehlerVon(([s]) => { delete s.id; })[0], /„id" fehlt/);
  for (const id of ['s1', '01', 7, 'S01', null]) assert.match(fehlerVon((s) => { s.at(-1).id = id; })[0], /„id" muss/);
  assert.match(fehlerVon(([a, b]) => { b.id = a.id; }).join(), /doppelt/);
});

test('Teile: „ganz" ist als Kennung vergeben (Adresse des ganzen Rezepts)', () => {
  assert.match(fehlerVon((s, r) => { r.bausteine.at(-1).id = 'ganz'; }).join(), /„ganz" ist vergeben/);
});

test('sachen: eine Liste aus { id, name, bild? } mit eindeutigen IDs; die ID eines Teils ist erlaubt, „ganz" nicht', () => {
  const mit = (sachen) => fehlerVon((s, r) => { for (const b of r.bausteine) for (const x of b.schritte) delete x.sache; r.sachen = sachen; }).join();
  const teil = echt().bausteine[0].id;
  for (const gut of [undefined, [], [{ id: teil, name: 'Jus' }, { id: 'nudel-wasser', name: 'Nudelwasser', bild: 'bilder/eigelb-raviolo.jpg' }], [{ id: 'a', name: 'x'.repeat(24) }]]) assert.equal(mit(gut), '');
  for (const falsch of [null, {}, 'Jus']) assert.match(mit(falsch), /„sachen" muss eine Liste/);
  assert.match(mit([null]), /kein Objekt/);
  for (const id of [undefined, 'Jus', 'a b', 7]) assert.match(mit([{ id, name: 'Jus' }]), /id fehlt oder enthält/);
  assert.match(mit([{ id: 'ganz', name: 'Ganz' }]), /„ganz" ist vergeben/);
  assert.match(mit([{ id: 'a', name: 'Eins' }, { id: 'a', name: 'Zwei' }]), /doppelt/);
  for (const name of [undefined, '', 'J', 'x'.repeat(25), ' Jus']) assert.match(mit([{ id: 'a', name }]), /„name" braucht 2 bis 24 Zeichen/);
  assert.match(mit([{ id: 'a', name: 'Jus', bild: 'bilder/gibts-nicht.jpg' }]), /Bilddatei .* fehlt/);
  assert.match(mit([{ id: 'a', name: 'Jus', farbe: '#111111' }]), /nicht „farbe"/);
});

test('sache am Schritt nennt einen Teil oder einen Eintrag in „sachen", timername steht nur am Timer', () => {
  assert.deepEqual(fehlerVon((s, r) => { s[0].sache = r.bausteine[1].id; s[1].sache = r.sachen.at(-1).id; }), []);
  for (const sache of ['gibtsnicht', null, 7, '']) assert.match(fehlerVon((s) => { s[0].sache = sache; }).join(), /weder einen Teil noch einen Eintrag/);
  const mitTimer = (s) => s.find((x) => x.timer);
  assert.deepEqual(fehlerVon((s) => { mitTimer(s).timername = 'Nudelwasser'; }), []);
  assert.match(fehlerVon((s) => { s.find((x) => !x.timer).timername = 'Nudelwasser'; }).join(), /nur an Schritten mit Timer/);
  for (const timername of ['N', 'x'.repeat(25), 7, null]) assert.match(fehlerVon((s) => { mitTimer(s).timername = timername; }).join(), /„timername" braucht 2 bis 24/);
});

test('Sammelteil: Ein Schritt ohne „sache" und gleiche Ware ohne Zweck sind Warnungen, aber nur wo der Teil Sachen nennt', () => {
  const warnt = (aendere) => {
    const r = echt();
    aendere(r.bausteine.at(-1), r);
    const warnungen = [];
    pruefeRezept(r, NAME, [], warnungen);
    return warnungen.join();
  };
  const ohneSachen = (b) => { for (const s of b.schritte) delete s.sache; };
  assert.equal(warnt(() => {}), '');
  assert.match(warnt((b) => { delete b.schritte[2].sache; }), /„sache" fehlt an s\d+; in einem Teil haben alle Schritte die Angabe oder keiner/);
  assert.equal(warnt(ohneSachen), '');
  assert.match(warnt((b) => { ohneSachen(b); b.schritte[0].sache = 'jus'; }), /„sache" fehlt an /, 'alle oder keiner, auch bei nur einer Sache');
  const butter = (b) => b.zutaten.find((z) => z.name.startsWith('Butter'));
  for (const text of [undefined, 'in Würfeln', `für ${'x'.repeat(21)}`]) assert.match(warnt((b) => { butter(b).vorbereitung = text; }), /„Butter" kommt 3-mal vor; jede braucht ihren Zweck/);
  assert.equal(warnt((b) => { ohneSachen(b); delete butter(b).vorbereitung; }), '');
});

test('waehrend: nur auf einen früheren Schritt mit Hände-frei-Timer, als „teil/schritt"', () => {
  const mitZiel = (schritte, r, waehrend) => {
    Object.assign(schritte[0], { timer: 10, frei: true, hinweis: 'Fertig, wenn weich.' });
    schritte[1].waehrend = waehrend(r.bausteine[0].id, schritte);
  };
  assert.deepEqual(fehlerVon((s, r) => mitZiel(s, r, (b) => `${b}/${s[0].id}`)), []);
  for (const falsch of [() => 0, (b, s) => s[0].id, (b, s) => `${b}/${s[1].id}`, (b, s) => `${b}/${s.at(-1).id}`, () => 'weg/s01']) {
    assert.match(fehlerVon((s, r) => mitZiel(s, r, falsch)).join(), /früheren Schritt/);
  }
  assert.match(fehlerVon((s, r) => { mitZiel(s, r, (b) => `${b}/${s[0].id}`); s[0].frei = false; }).join(), /ohne Hände-frei-Timer/);
});

test('direkt: nur nach einem Schritt desselben Teils, zwischen denen keine Wartezeit liegt', () => {
  assert.deepEqual(fehlerVon((s) => { s[1].direkt = true; }), []);
  assert.deepEqual(fehlerVon((s) => { s[1].direkt = false; }), []);
  assert.match(fehlerVon((s) => { s[1].direkt = 'ja'; }).join(), /true oder false/);
  assert.match(fehlerVon((s) => { s[0].direkt = true; }).join(), /am ersten Schritt/);
  const warte = { timer: 10, frei: true, hinweis: 'Fertig, wenn weich.' };
  assert.match(fehlerVon((s) => { Object.assign(s[1], warte, { direkt: true }); }).join(), /freien Händen/);
  assert.match(fehlerVon((s) => { Object.assign(s[0], warte); s[1].direkt = true; }).join(), /nach einer Wartezeit/);
  assert.deepEqual(fehlerVon((s, r) => { Object.assign(s[0], warte); Object.assign(s[1], { direkt: true, waehrend: `${r.bausteine[0].id}/${s[0].id}` }); }), []);
});

test('ein Rezept, das nach dem Einfrieren dazukommt: Seine IDs werden ebenso wenig wiederverwendet', () => {
  const ort = mkdtempSync(join(tmpdir(), 'ids-'));
  try {
    for (const d of ['rezepte', 'daten']) mkdirSync(join(ort, d));
    writeFileSync(join(ort, TABELLE), '{\n  "anderes": ["a/s01"]\n}\n');
    writeFileSync(join(ort, ZAEHLER), '{\n  "anderes": {"a":1}\n}\n');
    const datei = join(ort, 'rezepte', 'neu.json');
    const schreibe = (schritte) => writeFileSync(datei, JSON.stringify({ id: 'neu', bausteine: [{ id: 'a', schritte }] }, null, 2));
    const ids = () => JSON.parse(readFileSync(datei, 'utf8')).bausteine[0].schritte;
    const neu = (text) => ({ text, timer: null, waehrend: null });
    schreibe([neu('1'), neu('2')]);
    vergibIds(ort);
    schreibe([ids()[0], neu('3')]);
    vergibIds(ort);
    assert.deepEqual(ids().map((s) => s.id), ['s01', 's03']);
    rmSync(datei);
    vergibIds(ort); // das Rezept ist weg, sein Zähler bleibt
    assert.deepEqual(JSON.parse(readFileSync(join(ort, ZAEHLER), 'utf8')), { anderes: { a: 1 }, neu: { a: 3 } });
    assert.equal(readFileSync(join(ort, TABELLE), 'utf8'), '{\n  "anderes": ["a/s01"]\n}\n');
  } finally { rmSync(ort, { recursive: true, force: true }); }
});

test('--ids vergibt einmal; der zweite Lauf ändert nichts, Neues zählt hinten weiter', () => {
  const ort = mkdtempSync(join(tmpdir(), 'ids-'));
  try {
    for (const d of ['rezepte', 'daten']) mkdirSync(join(ort, d));
    for (const d of ['vorrat.json', 'abteilungen.json', 'verschieden.json', 'zutatennamen-v1.json']) cpSync(join(WURZEL, 'daten', d), join(ort, 'daten', d));
    const datei = join(ort, 'rezepte', NAME);
    const ohne = frisch();
    const nummern = ohne.bausteine.flatMap((b) => b.schritte.map((s) => `${b.id}/${s.id}`));
    for (const s of ohne.bausteine.flatMap((b) => b.schritte)) {
      delete s.id;
      if (s.waehrend) s.waehrend = nummern.indexOf(s.waehrend);
    }
    writeFileSync(datei, `${JSON.stringify(ohne, null, 2)}\n`);
    const erster = vergibIds(ort);
    assert.deepEqual([erster.vergeben, erster.geloest, erster.tabelle], [nummern.length, [], true]);
    assert.deepEqual(JSON.parse(readFileSync(datei, 'utf8')), frisch(), 'nur id und waehrend sind anders');
    assert.deepEqual(JSON.parse(readFileSync(join(ort, TABELLE), 'utf8')), { 'eigelb-raviolo': nummern });
    assert.deepEqual(pruefe(ort).fehler, []);

    const lies = () => [datei, join(ort, TABELLE), join(ort, ZAEHLER)].map((p) => readFileSync(p, 'utf8'));
    const vorher = lies();
    const zweiter = vergibIds(ort);
    assert.deepEqual([zweiter.vergeben, zweiter.tabelle], [0, false]);
    assert.deepEqual(lies(), vorher);

    // Ein Schritt verschwindet, ein neuer kommt: Die alte ID wird nicht wieder vergeben.
    const r = JSON.parse(vorher[0]);
    const { schritte } = r.bausteine[0];
    const letzte = schritte.pop();
    schritte.unshift({ text: 'Neu.', timer: null, waehrend: null });
    writeFileSync(datei, `${JSON.stringify(r, null, 2)}\n`);
    assert.equal(vergibIds(ort).vergeben, 1);
    assert.equal(Number(JSON.parse(readFileSync(datei, 'utf8')).bausteine[0].schritte[0].id.slice(1)), Number(letzte.id.slice(1)) + 1);
    assert.equal(readFileSync(join(ort, TABELLE), 'utf8'), vorher[1]);

    // Der neue Schritt verschwindet, ein weiterer kommt: auch seine ID nicht, obwohl sie in keiner Tabelle steht.
    const zweiterStand = JSON.parse(readFileSync(datei, 'utf8'));
    const weg = zweiterStand.bausteine[0].schritte.shift().id;
    zweiterStand.bausteine[0].schritte.push({ text: 'Noch einer.', timer: null, waehrend: null });
    writeFileSync(datei, `${JSON.stringify(zweiterStand, null, 2)}\n`);
    vergibIds(ort);
    assert.equal(Number(JSON.parse(readFileSync(datei, 'utf8')).bausteine[0].schritte.at(-1).id.slice(1)), Number(weg.slice(1)) + 1);
    assert.deepEqual(pruefe(ort).fehler, []);

    // Von Hand gesetzt oder am Zähler gedreht: Die Prüfung merkt es, und --ids schreibt nichts.
    const gut = lies();
    const hand = JSON.parse(gut[0]);
    hand.bausteine[0].schritte[0].id = 's99';
    writeFileSync(datei, `${JSON.stringify(hand, null, 2)}\n`);
    assert.match(pruefe(ort).fehler.join(), /s99 liegt über dem Zähler/);
    assert.throws(() => vergibIds(ort), /s99.*nicht aus --ids/);
    assert.equal(readFileSync(join(ort, ZAEHLER), 'utf8'), gut[2]);
    writeFileSync(datei, gut[0]);
    const zaehler = JSON.parse(gut[2]);
    zaehler['eigelb-raviolo'][hand.bausteine[0].id] = 1;
    writeFileSync(join(ort, ZAEHLER), JSON.stringify(zaehler));
    assert.match(pruefe(ort).fehler.join(), /liegt über dem Zähler \(1\)/);
    rmSync(join(ort, ZAEHLER));
    assert.match(pruefe(ort).fehler.join(), /schritt-ids\.json: Datei fehlt/);
  } finally { rmSync(ort, { recursive: true, force: true }); }
});

test('Die eingefrorene Tabelle ist unverändert', () => {
  // Schlägt das an, wurde sie versehentlich geändert: aus Git zurückholen, nicht die Prüfsumme anpassen.
  const text = readFileSync(join(WURZEL, TABELLE), 'utf8').replaceAll('\r\n', '\n');
  assert.equal(createHash('sha256').update(text).digest('hex'), 'd83e0bdae1597754351d1399f4f16d9d89e371db9bc9acca3b1686600ccfc3a6');
});

test('Jeder Eintrag der eingefrorenen Tabelle nennt einen Schritt, den es gibt oder gab, je Rezept eindeutig', () => {
  const tabelle = JSON.parse(readFileSync(join(WURZEL, TABELLE), 'utf8'));
  for (const d of readdirSync(join(WURZEL, 'rezepte')).filter((x) => x.endsWith('.json'))) {
    const liste = tabelle[d.replace('.json', '')] || [];
    assert.equal(new Set(liste).size, liste.length, d);
    assert.ok(liste.every((x) => /^[a-z0-9-]+\/s\d{2,}$/.test(x)), d);
  }
});

test('Einkochen auf eine genannte Menge braucht kein eigenes Fertig-Zeichen, Einkochen nach Zeit schon', () => {
  assert.ok(nenntEndmenge('Auf **Stufe 7** in ca. **30 Minuten** auf ca. **{120} ml** einkochen.'));
  assert.ok(!nenntEndmenge('Auf **Stufe 7** ca. **30 Minuten** einkochen.'));
  assert.ok(!nenntEndmenge('**120 ml** Wein zugeben und **30 Minuten** einkochen.'));
});

test('„arbeit" kleiner als das Dabeibleiben ist eine Warnung, gleich viel nicht; Hände frei zählt nicht mit', () => {
  const warnt = (arbeit, frei) => {
    const r = echt();
    const [b] = r.bausteine;
    Object.assign(b, { arbeit, schritte: [{ ...b.schritte[0], timer: 20, frei, hinweis: 'Fertig, wenn weich.' }] });
    const warnungen = [];
    pruefeRezept(r, NAME, [], warnungen);
    return warnungen.filter((w) => w.includes('Dabeibleiben'));
  };
  assert.match(warnt(19, false).join(), /„arbeit" 19 Min\., allein die Timer mit Dabeibleiben ergeben 20\./);
  assert.deepEqual([warnt(20, false), warnt(5, true)], [[], []]);
});

test('„frei" ohne Fertig-Zeichen: nur wo es etwas zu prüfen gibt', () => {
  const warnt = (text, mehr = {}) => {
    const r = echt();
    Object.assign(r.bausteine[0].schritte[0], { text, timer: 20, frei: true, hinweis: undefined, fertig: undefined, ...mehr });
    const warnungen = [];
    pruefeRezept(r, NAME, [], warnungen);
    return warnungen.some((w) => /Schritt 1 .*ohne Fertig-Zeichen/.test(w));
  };
  for (const text of ['Den Teig ca. **10 Minuten** ruhen lassen.', 'Vom Herd nehmen und zugedeckt **15 Minuten** ziehen lassen.', 'In Folie **30 Minuten** kalt stellen.',
    'Zugedeckt mindestens **2 Stunden** marinieren.', 'Den Teig **20 Minuten** quellen lassen.', 'Bei **24 °C** gehen lassen.', '**2 Stunden** gefrieren lassen.',
    'Auf **Stufe 5** zurückschalten und **2 Stunden** auf **Ring 2** halten.', 'Herd ausschalten und den Druck **10 Minuten** von selbst abbauen lassen.', '**3 l** Wasser auf **Stufe 9** aufkochen.']) {
    assert.ok(reineWartezeit(text), text);
    assert.ok(!warnt(text), text);
  }
  for (const text of ['**1 Stunde** bei **150 °C** schmoren.', 'Zugedeckt **20 Minuten** garen.', '**40 Minuten** backen, dann ruhen lassen.', '**30 Minuten** rösten.', 'Offen **20 Minuten** einkochen.',
    'Offen **18–20 Minuten** auf **Stufe 4** ziehen lassen.', 'Aufkochen und **20 Minuten** köcheln lassen.', 'Bei **90 °C** ziehen lassen.', '**10 Minuten** kochen und ziehen lassen.', 'Den Deckel geschlossen lassen.']) {
    assert.ok(warnt(text), text);
    assert.ok(!warnt(text, { fertig: 'es weich ist' }), text);
  }
});

test('„haelt" ist eine ganze Zahl von 2 bis 240; am letzten Teil darf es nur bei Backen und Fonds fehlen', () => {
  const lauf = (haelt, kategorie) => {
    const r = echt();
    if (kategorie) r.kategorie = kategorie;
    const letzter = r.bausteine.findLast((b) => !b.vorab?.tage && b.braucht?.length) ?? r.bausteine.at(-1);
    letzter.haelt = haelt;
    if (haelt === undefined) delete letzter.haelt;
    const [fehler, warnungen] = [[], []];
    pruefeRezept(r, NAME, fehler, warnungen);
    return [fehler, warnungen].map((x) => x.filter((y) => y.includes('„haelt"')).length);
  };
  for (const gut of [2, 15, 240]) assert.deepEqual(lauf(gut), [0, 0]);
  for (const falsch of [1, 241, 2.5, '5', null]) assert.deepEqual(lauf(falsch), [1, 0], String(falsch));
  assert.deepEqual([lauf(undefined), lauf(undefined, 'Backen'), lauf(undefined, 'Fonds')], [[0, 1], [0, 0], [0, 0]]);
});

test('„wartet" am Schritt ist eine ganze Zahl von 2 bis 60 und steht weder am ersten Schritt noch bei „direkt"', () => {
  const lauf = (aendere) => {
    const r = JSON.parse(readFileSync(join(WURZEL, 'rezepte', 'coq-au-vin-aus-dem.json'), 'utf8'));
    aendere(r.bausteine.at(-1).schritte);
    const fehler = [];
    pruefeRezept(r, 'coq-au-vin-aus-dem.json', fehler, []);
    return fehler.filter((y) => y.includes('„wartet"')).length;
  };
  assert.equal(lauf(() => {}), 0);
  assert.equal(lauf((s) => { s[0].wartet = 10; }), 1);
  assert.equal(lauf((s) => { s.at(-1).wartet = 10; }), 1);
  assert.equal(lauf((s) => { s.find((x) => x.wartet).wartet = 2.5; }), 1);
});
