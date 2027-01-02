// Kochfolge: Regeln, Handlungen und ein Durchlauf durch alle Rezepte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { mitIds } from './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const kochen = await import('../js/modell/kochen.js');
const { vorgangFuer, vorgang } = await import('../js/modell/vorgang.js');
const { timerDauer, timerKurz } = await import('../js/helfer.js');
const t = await import('../js/modell/timer.js');
const f = await import('../js/modell/kochfolge.js');
const { fertigGekocht } = await import('../js/modell/abschluss.js');
globalThis.document ??= { addEventListener() {}, querySelector: () => null, getElementById: () => null }; // die Ansicht horcht beim Laden
const { kochTelefon } = await import('../js/ansichten/teile/kochtelefon.js');

const MIN = 60000;
const START = 1_000_000_000;
const um = (minuten) => START + minuten * MIN;
const hand = {};
const warte = (minuten, mehr) => ({ timer: minuten, frei: true, ...mehr });
const OFEN = { name: 'ofen', grad: 180, art: 'Umluft' };
const dabei = (minuten, mehr) => ({ timer: minuten, frei: false, ...mehr });

/**
 * Rezept aus { teil: [schritte] }; der Satz eines Schritts ist „teil1", „teil2" … `arbeit`: 1 Minute je Schritt.
 * `waehrend` ist hier kurz die Stelle im ganzen Rezept, ab 0.
 */
function kunst(id, teile, braucht = {}) {
  const stellen = Object.entries(teile).flatMap(([name, schritte]) => mitIds(schritte).map((s) => `${name}/${s.id}`));
  const r = { id, titel: id, portionen: 2, bausteine: Object.entries(teile).map(([name, schritte]) => ({
    id: name, name: name.toUpperCase(), arbeit: 1, zutaten: [], braucht: braucht[name],
    schritte: mitIds(schritte).map((s, i) => ({ text: `${name}${i + 1}`, ...s, waehrend: stellen[s.waehrend] ?? null }))
  })) };
  daten.rezepte = [...daten.rezepte.filter((x) => x.id !== id), r];
  z.kochen = Object.fromEntries(Object.entries(z.kochen).filter(([, s]) => s.anlass.rezept !== id));
  z.timer = [];
  const bausteine = r.bausteine;
  const bild = (m) => f.kochBild(r, bausteine, um(m));
  return {
    r, bausteine, bild,
    karte: (m) => bild(m).karte?.schritt.text ?? 'pause',
    weiter: (m) => { f.weiter(r, bausteine, um(m)); return bild(m).karte?.schritt.text ?? 'pause'; },
    tu: (name, m, ...w) => f[name](r, bausteine, ...w, um(m)),
    key: (text) => kochen.kochSchritte(r, bausteine).find((s) => s.text === text).key,
    get id() { return vorgangFuer(r, bausteine); }
  };
}
const folge = (bild) => bild.folge.map((e) => e.schritt.text).join(' ');
const arten = (bild) => bild.neben.map((x) => x.art).join();

test('Ohne Wartezeiten bleibt alles in der Reihenfolge des Rezepts', () => {
  const k = kunst('linear', { a: [hand, dabei(20), hand], b: [hand, dabei(5)] });
  assert.equal(folge(k.bild(0)), 'a1 a2 a3 b1 b2');
  const gesehen = [k.karte(0)];
  for (let i = 0; i < 4; i++) {
    if (k.karte(0) === 'a2') k.tu('starteSchrittTimer', 0, k.key('a2'));
    gesehen.push(k.weiter(0));
  }
  assert.equal(gesehen.join(' '), 'a1 a2 a3 b1 b2', 'ein Dabeibleib-Timer hält nichts auf');
  assert.equal(k.bild(0).haupt.art, 'fertig');
  assert.equal(k.tu('weiter', 0), false, 'die letzte Karte beendet nur „Fertig"');
});

test('Regel 1: Begonnen wird mit der längsten restlichen Wartezeit, bei Gleichstand nach dem Rezept', () => {
  assert.equal(kunst('lang', { a: [hand, warte(20)], b: [hand, warte(30), warte(40)], c: [warte(60)] }).karte(0), 'b1');
  assert.equal(kunst('gleich', { a: [hand, warte(20)], b: [hand, warte(20)] }).karte(0), 'a1');
});

test('Regel 2 und 4: Warten heißt wechseln, Abgelaufenes geht vor, der laufende Schritt bleibt stehen', () => {
  const k = kunst('wechsel', { a: [warte(30, { text: 'Im Ofen backen.', fertig: 'er goldbraun ist' }), hand], b: [hand, hand, hand] });
  assert.deepEqual(k.bild(0).haupt, { art: 'starten', text: '30 Min. starten', dunkel: true });
  assert.equal(k.bild(0).danach.wechselZu, 'B');
  assert.equal(k.weiter(0), 'b1');
  assert.deepEqual(k.bild(0).karte.wechsel, { art: 'wechsel', titel: 'Jetzt B', grund: 'A: im Ofen.' });
  assert.equal(k.bild(0).kapseln[0].zeit, '30:00');
  assert.equal(k.weiter(10), 'b2');
  assert.equal(k.bild(10).karte.wechsel, null);
  assert.equal(k.karte(31), 'b2', 'nichts blättert von selbst');
  const [leiste] = k.bild(31).leisten;
  assert.deepEqual([leiste.name, leiste.zustand, leiste.zeit, leiste.tonAus], ['A', 'im Ofen', '+1:00', true]);
  assert.ok(t.laeutet(um(30.5)));
  assert.equal(k.weiter(30.5), 'a2');
  const { karte, leisten, neben } = k.bild(30.5);
  assert.deepEqual(karte.wechsel, { art: 'rueckkehr', titel: 'Wieder A', grund: 'Der Timer ist abgelaufen.' });
  assert.deepEqual(karte.hinweise, ['**Vorher:** fertig, wenn er goldbraun ist.']);
  assert.equal(leisten.length, 0, 'auf der Rückkehrkarte steht der Timer nicht mehr');
  assert.equal(neben[0].text, 'Noch nicht fertig · 5 Min. länger');
  assert.ok(!t.laeutet(um(30.5)), 'das Läuten endet');
  assert.ok(t.findeTimer('wechsel/a/s01'), 'der Timer bleibt, bis der Schritt danach erledigt ist');
  assert.equal(k.weiter(32), 'b3');
  assert.equal(t.findeTimer('wechsel/a/s01'), undefined);
});

test('Regel 3: Angefangenes zu Ende, auch nach einer Unterbrechung', () => {
  const k = kunst('ende', { a: [warte(10), hand], b: [hand, hand, warte(5)], c: [hand, warte(90)], d: [hand] });
  k.tu('beginneFolge', 0);
  assert.equal(k.karte(0), 'c1');
  k.weiter(0);
  assert.equal(k.weiter(0), 'a1');
  assert.equal(k.weiter(0), 'b1');
  assert.equal(k.weiter(1), 'b2');
  assert.equal(k.weiter(11), 'b3', 'Regel 10: erst die Wartezeit starten');
  assert.equal(k.weiter(12), 'a2');
});

test('Regel 4: von zwei abgelaufenen kommt der länger abgelaufene zuerst, die Leiste holt den anderen vor', () => {
  const teile = { a: [warte(10), hand], b: [warte(8), hand], c: [hand, hand, hand] };
  const k = kunst('zwei', teile);
  k.weiter(0); k.weiter(0);
  assert.equal(k.karte(0), 'c1');
  assert.deepEqual(k.bild(12).leisten.map((x) => x.name), ['B', 'A']);
  t.stelleStill('zwei/a/s01');
  assert.deepEqual(k.bild(12).leisten.map((x) => x.tonAus), [true, false], '„Ton aus" lässt die Leiste stehen');
  k.tu('holeVor', 12, 'a');
  assert.equal(k.karte(12), 'a2');
  assert.equal(k.weiter(12), 'b2');
  assert.equal(k.weiter(12), 'c1', 'der verdrängte Schritt kommt wieder');
});

test('Regel 4: Was nicht eilt, wartet auf die nächste Pause, höchstens 10 Minuten; was gart, kommt sofort; danach geht es zurück', () => {
  const ruht = kunst('ruht', { a: [warte(10, { text: 'Kalt stellen.' }), hand, warte(60)], b: [hand, hand, hand, hand, hand], c: [hand] });
  assert.equal(ruht.weiter(0), 'b1');
  assert.equal(ruht.weiter(9), 'b2');
  assert.equal(ruht.weiter(12), 'b3', 'gekühlt wird weiter');
  assert.deepEqual(ruht.bild(12).leisten.map((x) => x.tonAus), [true], 'geläutet wird trotzdem');
  assert.equal(ruht.weiter(20), 'a2', 'nach 10 Minuten');
  assert.equal(ruht.weiter(21), 'a3');
  assert.equal(ruht.weiter(21), 'b4', 'zurück zum unterbrochenen Teil, nicht zu C');
  const gart = kunst('gart', { a: [warte(10, { geraet: OFEN }), hand, warte(60)], b: [hand, hand, hand], c: [hand] });
  gart.weiter(0);
  assert.equal(gart.weiter(11), 'a2');
  gart.weiter(12);
  assert.equal(gart.weiter(12), 'b2');
});

test('Regel 10: Was zusammengehört, trennt nichts: der Start einer Wartezeit und Schritte mit „direkt"', () => {
  const k = kunst('ziehen', { a: [warte(10, { geraet: OFEN }), hand, hand], b: [hand, warte(20)] });
  k.tu('jetztMachen', 0, k.key('a1'));
  k.weiter(0);
  k.tu('jetztMachen', 9, k.key('b1'));
  assert.equal(k.weiter(12), 'b2', 'erst ziehen lassen');
  assert.equal(k.weiter(12), 'a2');
  const d = kunst('direkt', { a: [warte(10), hand], b: [hand, { direkt: true }, dabei(5, { direkt: true }), hand], o: [warte(15, { text: 'Ofen vorheizen.', geraet: OFEN }), hand] });
  d.tu('jetztMachen', 0, d.key('a1'));
  d.weiter(0);
  d.tu('jetztMachen', 1, d.key('b1'));
  assert.equal(d.weiter(11), 'b2');
  assert.equal(d.weiter(11), 'b3');
  assert.equal(d.weiter(20), 'a2');
  const heiss = kunst('heiss', { a: [warte(10, { geraet: OFEN }), hand, hand], b: [hand, { direkt: true }, { direkt: true }] });
  heiss.tu('jetztMachen', 0, heiss.key('a1'));
  heiss.weiter(0);
  heiss.tu('jetztMachen', 9, heiss.key('b1'));
  assert.equal(heiss.weiter(11), 'a2', 'ein Handgriff am Ofen darf dazwischen');
  assert.equal(heiss.weiter(11), 'b2', 'und gleich zurück');
  const r5 = kunst('kette', { a: [warte(10), hand], b: [hand, dabei(15, { direkt: true })], c: [hand] });
  r5.weiter(0);
  assert.equal(r5.karte(0), 'c1', 'Regel 5 rechnet die Kette ganz');
  const hin = kunst('geholt', { a: [warte(3), hand, hand], b: [hand, { direkt: true }, hand] });
  hin.weiter(0); hin.weiter(4);
  assert.equal(hin.karte(4), 'b2');
  hin.tu('holeVor', 4, 'a');
  assert.equal(hin.karte(4), 'a2');
  assert.equal(hin.weiter(5), 'b2', 'wer selbst wechselt, kommt danach zuerst zurück');
});

test('„Schon fertig" reißt nichts auseinander: Der Start der Wartezeit bleibt stehen, das Fertige kommt gleich danach', () => {
  const k = kunst('fruehmitten', { a: [warte(60), hand, hand], b: [hand, warte(20), hand] });
  k.weiter(0);
  assert.equal(k.weiter(1), 'b2');
  assert.ok(k.tu('schonFertig', 2, k.key('a1')));
  assert.equal(k.karte(2), 'b2');
  assert.match(JSON.stringify(k.bild(2).karte.wechsel), /Kommt noch dran/);
  assert.equal(k.weiter(2), 'a2');
});

test('„Diesen jetzt machen" sagt, was es überspringt, und lässt sich zurücknehmen', () => {
  const k = kunst('sprung', { a: [hand, hand, hand], b: [hand, hand, hand] });
  k.tu('ansehen', 0, k.key('b3'));
  assert.ok(k.tu('jetztMachen', 0, k.key('b3')));
  assert.equal(k.karte(0), 'b3');
  const { wechsel } = k.bild(0).karte;
  assert.equal(wechsel.grund, '2 Schritte davor übersprungen.');
  assert.ok(wechsel.rueckgaengig);
  assert.ok(k.tu('zuruecknehmen', 0));
  assert.equal(k.bild(0).karte.key, k.key('b3'), 'wieder nur angesehen');
  assert.ok(k.tu('zurAktuellen', 0));
  assert.equal(k.karte(0), 'a1');
  k.tu('jetztMachen', 0, k.key('b1'));
  assert.ok(!k.bild(0).karte.wechsel?.rueckgaengig, 'nichts übersprungen, nichts zurückzunehmen');
});

test('Regel 9: In eine Wartezeit gelegtes Vorheizen kommt erst dort, und die Folge bleibt nie stehen', () => {
  const heizen = { text: 'Ofen auf **180 °C** Umluft vorheizen.', timer: 10, frei: true, geraet: { name: 'ofen', grad: 180, art: 'Umluft' } };
  const backen = { text: '30 Minuten backen.', timer: 30, frei: true, geraet: { name: 'ofen', grad: 180, art: 'Umluft' } };
  const k = kunst('spaetheizen', { a: [hand, hand, warte(120)], b: [{ ...heizen, waehrend: 2 }, backen, hand] });
  assert.equal(k.karte(0), 'a1');
  k.weiter(0); k.weiter(1);
  k.weiter(2);
  assert.equal(k.karte(2), heizen.text, 'die Wartezeit läuft, jetzt wird vorgeheizt');
  const allein = kunst('spaetheizen2', { b: [heizen, backen, hand] });
  assert.equal(allein.karte(0), heizen.text);
});

test('Regel 9: Der Ofen ist heiß, wenn die Wartezeit endet, nicht eine Stunde vorher und nicht erst danach', () => {
  const OFEN200 = { name: 'ofen', grad: 200, art: 'Umluft' };
  const heizen = { text: 'Ofen auf **200 °C** Umluft vorheizen.', timer: 15, frei: true, geraet: OFEN200 };
  const backen = { text: '30 Minuten backen.', timer: 30, frei: true, geraet: OFEN200 };
  z.kochen = {}; delete z.ofen;
  const k = kunst('rechtzeitig', { a: [hand, warte(60)], o: [{ ...heizen, waehrend: 1 }, backen, hand] }, { o: ['a'] });
  k.weiter(0);
  assert.equal(k.weiter(1), 'pause');
  const { pause } = k.bild(1);
  assert.equal(pause.weiterUm, um(46), 'um 46 vorheizen, um 61 ist beides so weit');
  assert.equal(pause.dann.schritt.text, heizen.text);
  assert.equal(pause.uhrBis, um(46));
  assert.ok(pause.laeuft[0].mitZeit, 'die Wartezeit steht mit eigener Restzeit da');
  f.ordnePausen(um(1));
  assert.equal(z.timer.find((t) => t.id.endsWith('/pause')).ende, um(46), 'dann läutet es');
  assert.equal(t.timerTeil(z.timer.find((x) => x.id.endsWith('/pause'))).name, 'Ofen vorheizen');
  assert.equal(k.bild(47).pause.satz, 'Jetzt den Ofen vorheizen.');
  assert.equal(k.weiter(47), heizen.text);
  assert.equal(k.weiter(47), 'pause');
  k.weiter(62.1);
  assert.equal(k.weiter(62.2), backen.text);
  // Früher fertig: gleich vorheizen.
  const frueh = kunst('rechtzeitig2', { a: [hand, warte(60)], o: [{ ...heizen, waehrend: 1 }, backen, hand] }, { o: ['a'] });
  frueh.weiter(0); frueh.weiter(1);
  frueh.tu('schonFertig', 20, frueh.key('a2'));
  if (frueh.karte(20) === 'a2') frueh.weiter(20);
  assert.equal(frueh.karte(20), heizen.text);
  // Ohne Abhängigkeit liegt es in der Wartezeit, weil dort Zeit ist: gleich.
  const gleich = kunst('gleich', { a: [hand, warte(60)], o: [{ ...heizen, waehrend: 1 }, backen, hand] });
  gleich.weiter(0);
  assert.equal(gleich.weiter(1), heizen.text);
});

test('Regel 4: Kochendes Wasser geht vor, wenn sonst etwas käme, bei dem man dabeibleiben muss', () => {
  const wasser = { text: 'Wasser aufkochen.', timer: 5, frei: true, fertig: 'das Wasser kocht' };
  const lang = kunst('wasserlang', { a: [wasser, hand, hand], b: [hand, dabei(8), hand] });
  lang.weiter(0);
  assert.equal(lang.karte(0), 'b1');
  assert.equal(lang.weiter(6), 'a2');
  const kurz = kunst('wasserkurz', { a: [wasser, hand, hand], b: [hand, hand, hand] });
  kurz.weiter(0);
  assert.equal(kurz.weiter(6), 'b2');
  const sieben = kunst('sieben', { a: [warte(5), hand, warte(30)], b: [hand, dabei(8), hand] });
  sieben.weiter(0);
  assert.equal(sieben.weiter(6), 'a2', 'der kurze Handgriff geht dem langen Rösten vor');
});

test('Regel 10: Garendes bleibt neben einer Kette nicht liegen', () => {
  const GART = { geraet: OFEN };
  // Die gekühlte B wartet, bis A versorgt ist, statt eine Kette von 20 Minuten zu beginnen.
  const vorher = kunst('vorher', { a: [warte(8, GART), dabei(5)], b: [warte(2, { text: 'Kalt stellen.' }), hand, dabei(10, { direkt: true }), dabei(10, { direkt: true })] });
  vorher.tu('jetztMachen', 0, vorher.key('a1'));
  vorher.weiter(0);
  vorher.weiter(0);
  assert.equal(vorher.karte(3), 'pause');
  assert.equal(vorher.weiter(8.1), 'a2');
  // Läuft er doch in die Kette, darf auch ein bindender Schritt nach 5 Minuten dazwischen.
  const mitten = kunst('mitten', { a: [warte(20, GART), dabei(5)], b: [hand, dabei(10, { direkt: true }), dabei(5, { direkt: true })] });
  mitten.weiter(0);
  assert.equal(mitten.weiter(0), 'b2');
  assert.equal(mitten.weiter(26), 'a2');
  assert.equal(mitten.weiter(31), 'b3');
  // Das Garende geht dem länger abgelaufenen Gekühlten vor.
  const zuerst = kunst('zuerst', { c: [warte(30, { text: 'Kalt stellen.' }), hand], a: [warte(44, GART), hand], b: [hand, { direkt: true }] });
  zuerst.tu('jetztMachen', 0, 'zuerst/c/s01');
  zuerst.weiter(0);
  zuerst.tu('jetztMachen', 0, 'zuerst/a/s01');
  zuerst.weiter(0);
  zuerst.tu('jetztMachen', 1, 'zuerst/b/s01');
  assert.equal(zuerst.weiter(45), 'a2');
  assert.equal(zuerst.weiter(46), 'b2');
});

test('Regel 5: nichts Gebundenes kurz vor dem Läuten; die Pause nennt das Zurückgestellte', () => {
  const k = kunst('laeuten', { a: [warte(10), hand], lack: [dabei(15)], c: [dabei(5)] });
  k.tu('beginneFolge', 0);
  assert.equal(k.weiter(0), 'c1', 'Lack würde unterbrochen, C passt hinein');
  assert.equal(k.weiter(5), 'pause');
  const { pause, haupt, zaehler } = k.bild(5);
  assert.equal(pause.weiterUm, um(10));
  assert.equal(pause.satz, 'Gerade ist nichts zu tun. Weiter in **5:00**.');
  assert.equal(pause.zurueckgestellt[0].text, 'LACK (15 Min., dabeibleiben) erst nach A.');
  assert.equal(pause.dann.schritt.text, 'a2');
  assert.deepEqual(k.bild(5).kapseln, [], 'worauf gewartet wird, sagt die Pause selbst');
  assert.equal(haupt.art, 'schonWeiter');
  assert.equal(zaehler, '2 von 4 erledigt');
  assert.equal(k.weiter(9), 'pause', 'vor dem Ablauf geht „Weiter" nicht');
  assert.equal(k.bild(10).haupt.art, 'weiter');
  assert.equal(k.weiter(10), 'a2');
  assert.equal(k.weiter(10), 'lack1');
});

test('Regel 6: `braucht` wartet auf fertige Teile samt Wartezeit; nicht Gewähltes gilt als fertig', () => {
  const teile = { teller: [hand, warte(90), hand], a: [hand, warte(20)] };
  const k = kunst('braucht', teile, { teller: ['a', 'gibtsnicht'] });
  assert.equal(k.karte(0), 'a1');
  k.weiter(0);
  assert.equal(k.weiter(0), 'pause');
  assert.equal(k.bild(5).pause.dann.nachsehen, true);
  assert.equal(k.weiter(20), 'a2', 'nachsehen, ob es fertig ist');
  assert.equal(k.bild(20).karte.nachsehen, true);
  assert.equal(k.weiter(20), 'teller1');
  const [teller] = k.bausteine;
  assert.equal(f.kochBild(k.r, [teller], START).karte.schritt.text, 'teller1');
  const kreis = kunst('kreis', { a: [hand], b: [hand] }, { a: ['b'], b: ['a'] });
  assert.equal(folge(kreis.bild(0)), 'a1 b1', 'ein Kreis hält die Folge nicht an');
});

test('waehrend: Schritte in der Wartezeit des eigenen Teils kommen gleich, erst der Schritt danach wartet', () => {
  const k = kunst('ruhe', {
    teig: [hand, warte(25, { fertig: 'er entspannt ist' }), { waehrend: 1 }, dabei(40, { waehrend: 1 }), { waehrend: 1 }, hand],
    sosse: [hand]
  });
  assert.equal(folge(k.bild(0)), 'teig1 teig2 teig3 teig4 teig5 teig6 sosse1');
  k.weiter(0);
  assert.equal(k.weiter(0), 'teig3', 'direkt nach dem Start, vor anderen Teilen');
  assert.equal(k.bild(0).karte.wechsel, null);
  assert.equal(k.weiter(0), 'teig4', 'von Regel 5 ausgenommen');
  k.tu('starteSchrittTimer', 0, k.key('teig4'));
  assert.equal(k.weiter(0), 'teig5', 'ein Dabeibleib-Timer hält nicht auf');
  assert.ok(t.findeTimer('ruhe/teig/s02') && t.findeTimer('ruhe/teig/s04'), 'beide Timer laufen weiter');
  assert.equal(k.bild(0).kapseln.find((x) => x.id === 'ruhe/teig/s04').zustand, '', 'wer dabeibleibt, wartet nicht');
  assert.equal(k.weiter(1), 'sosse1');
  assert.equal(k.weiter(2), 'pause');
  assert.equal(k.bild(2).pause.weiterUm, um(25), 'nur die Ruhezeit zählt');
  assert.equal(k.weiter(25), 'teig6');
  assert.deepEqual(k.bild(25).karte.hinweise, ['**Vorher:** fertig, wenn er entspannt ist.']);
});

test('waehrend: ohne laufenden Warteschritt ändert es nichts; Regel 5 entfällt nur für die Wartezeit, in die er gelegt ist', () => {
  const k = kunst('nichts', { a: [dabei(5), { waehrend: 0 }, warte(9), { waehrend: 0 }, hand] });
  k.weiter(0); k.weiter(0);
  assert.equal(k.weiter(0), 'pause', 'zeigt auf einen Dabeibleib-Timer: der Schritt wartet');
  const teile = { ofen: [warte(10), hand], lack: [dabei(15, { waehrend: 0 })], oel: [warte(5, { waehrend: 0 }), { waehrend: 0 }] };
  const q = kunst('quer', teile);
  assert.equal(q.weiter(0), 'oel1');
  assert.equal(q.weiter(0), 'pause', 'der Lack (15 Min.) darf trotz des Ofens, aber nicht in die Zeit des Öls hinein');
  assert.equal(q.bild(0).pause.zurueckgestellt[0].nach.name, 'OEL');
  assert.equal(q.weiter(5), 'oel2');
  assert.equal(q.weiter(5), 'lack1', 'jetzt läuft nur noch der Ofen');
});

test('Rote Bete, zügig weiter: Kein Dabeibleib-Schritt beginnt, wenn eine fremde Wartezeit in ihm abliefe', () => {
  const r = alleRezepte.find((x) => x.id === 'rote-bete-salzkruste');
  daten.rezepte = [r];
  for (const jeSchritt of [0, 0.5, 1, 3]) {
    z.kochen = {};
    z.timer = [];
    let jetzt = START;
    let geprueft = 0;
    for (let n = 0; ; n++) {
      assert.ok(n < 300, 'kein Ende');
      const { haupt, karte, pause } = f.kochBild(r, r.bausteine, jetzt);
      if (haupt.art === 'fertig') break;
      if (pause && !pause.bereit) { jetzt = pause.weiterUm; continue; }
      if (karte?.timer && !karte.timer.frei) {
        geprueft++;
        const stoert = z.timer.filter((x) => x.ende > jetzt && x.ende < jetzt + karte.schritt.timer * MIN && x.id !== karte.schritt.waehrend);
        assert.deepEqual(stoert.map((x) => x.id), [], `${karte.satz} bei ${jeSchritt} Min. je Schritt`);
        f.starteSchrittTimer(r, r.bausteine, karte.key, jetzt);
        jetzt += karte.schritt.timer * MIN;
      } else jetzt += jeSchritt * MIN;
      f.weiter(r, r.bausteine, jetzt);
    }
    assert.ok(geprueft > 1);
  }
});

test('waehrend: läuft die Zeit vorher ab, ist schon der gelegte Schritt die Rückkehr', () => {
  const k = kunst('spaet', { a: [warte(10, { fertig: 'er fest ist' }), { waehrend: 0 }, { waehrend: 0 }, hand], b: [hand] });
  k.weiter(0);
  k.weiter(1);
  assert.equal(k.bild(11).leisten.length, 1, 'die Karte bleibt, die Leiste erscheint');
  assert.equal(k.bild(11).karte.wechsel, null);
  k.tu('timerBeenden', 5, k.key('a1'));
  assert.equal(k.karte(5), 'a1', 'Warteschritt wieder offen, a2 bleibt erledigt');
  assert.equal(k.bild(5).erledigt, 1);
  assert.equal(k.weiter(5), 'a3');
  assert.equal(k.weiter(16), 'a4');
  assert.deepEqual(k.bild(16).karte.hinweise, ['**Vorher:** fertig, wenn er fest ist.']);
});

test('„5 Min. länger" stellt den Timer neu, es geht anderswo weiter und läutet wieder', () => {
  const k = kunst('laenger', { a: [warte(10, { geraet: OFEN }), hand], b: [hand, hand] });
  k.weiter(0);
  assert.equal(k.weiter(10), 'a2');
  k.tu('laenger', 10);
  assert.equal(k.karte(10), 'b2');
  assert.equal(t.findeTimer('laenger/a/s01').ende, um(15));
  assert.ok(t.laeutet(um(15)));
  assert.equal(k.tu('laenger', 10), false, 'nur auf der Rückkehrkarte');
});

test('Pause: „Jetzt schon weiter" zeigt den Schritt, der Timer läuft, „Zurück" führt wieder in die Pause', () => {
  const k = kunst('schon', { a: [warte(10), hand, hand] });
  assert.equal(k.weiter(0), 'pause');
  k.tu('schonWeiter', 2);
  const { karte, kapseln, neben } = k.bild(2);
  assert.equal(karte.schritt.text, 'a2');
  assert.equal(karte.wechsel.grund, 'Der Timer läuft noch.');
  assert.equal(kapseln.length, 1);
  assert.deepEqual(neben, []);
  k.tu('zurueckBlaettern', 3);
  assert.equal(k.karte(3), 'pause');
  k.tu('zurueckBlaettern', 3);
  assert.equal(k.karte(3), 'a1');
  assert.equal(k.bild(3).haupt.text, 'Wieder zur Pause');
  k.tu('zurueckBlaettern', 3);
  k.tu('zurAktuellen', 3);
  k.tu('schonWeiter', 4);
  assert.equal(k.bild(11).leisten[0].tonAus, true, 'läuft er auf der vorgezogenen Karte ab, läutet er');
  assert.equal(k.weiter(5), 'a3');
  assert.equal(z.timer.length, 0, 'mit dem Schritt endet die Wartezeit');
});

test('Timer beenden: Warteschritt wieder offen; Rückgängig bringt die ursprüngliche Endzeit zurück', () => {
  const k = kunst('beenden', { a: [warte(45), hand], b: [hand, hand] });
  k.weiter(0);
  assert.deepEqual(f.zeigeTimer('beenden/a/s01', k.id, um(1)), { vorgang: k.id });
  assert.equal(k.karte(1), 'a1');
  assert.deepEqual(k.bild(1).neben.map((x) => x.text), ['Schon fertig · weiter', 'Timer abbrechen · noch 44:00']);
  assert.equal(k.bild(1).neben[1].bis, um(45));
  assert.deepEqual(k.bild(1).haupt, { art: 'wieder', text: 'Wieder zu Schritt 2', kurz: 'Zu Schritt 2', dunkel: false });
  const vorher = structuredClone(z.kochen[k.id]);
  k.tu('timerBeenden', 1, k.key('a1'));
  assert.equal(z.timer.length, 0);
  assert.equal(arten(k.bild(1)), '', '„Rückgängig" steht im Wechselblock, daneben kein „Diesen jetzt machen"');
  const { titel, grund, rueckgaengig } = k.bild(1).karte.wechsel;
  assert.deepEqual([titel, grund, rueckgaengig], ['Timer A abgebrochen', 'Er lief noch 44:00.', 'Rückgängig: Timer A abgebrochen']);
  assert.equal(k.bild(1).nummer, 1);
  assert.equal(k.bild(1).haupt.text, 'Wieder zu Schritt 2', 'die angesehene Karte behält ihre Nummer');
  k.tu('zuruecknehmen', 3);
  assert.equal(t.findeTimer('beenden/a/s01').ende, um(45));
  assert.deepEqual({ ...z.kochen[k.id], um: 0 }, { ...vorher, um: 0 });
  k.tu('timerBeenden', 4, k.key('a1'));
  k.tu('zurAktuellen', 4);
  assert.equal(k.karte(4), 'b1');
  assert.equal(k.tu('zuruecknehmen', 4), false, 'nach dem Kartenwechsel vorbei');
  k.tu('ansehen', 4, k.key('a1'));
  assert.equal(arten(k.bild(4)), 'jetztMachen', 'angesehen: rechts bleibt „Wieder zu Schritt n"');
  k.tu('zurAktuellen', 4);
  k.weiter(4);
  assert.equal(k.weiter(4), 'a1');
  assert.equal(k.bild(4).haupt.art, 'starten');
});

test('Schon fertig: Der Teil geht sofort weiter, auch wenn gerade ein anderer dran ist; Rückgängig holt den Timer zurück', () => {
  const k = kunst('frueher', { a: [warte(45), hand], b: [hand, hand] });
  k.weiter(0);
  assert.equal(k.karte(8), 'b1');
  const vorher = structuredClone(z.kochen[k.id]);
  k.tu('ansehen', 8, k.key('a1'));
  assert.equal(k.tu('schonFertig', 8, k.key('a1')), true);
  const { karte, haupt, neben, leisten, kapseln } = k.bild(8);
  assert.equal(karte.schritt.text, 'a2');
  assert.deepEqual([karte.wechsel.titel, karte.wechsel.grund, karte.wechsel.rueckgaengig], ['Wieder A', 'Schon fertig. Der Timer lief noch 37:00.', 'Rückgängig: Timer A läuft weiter']);
  assert.deepEqual([haupt.art, neben.map((x) => x.art), leisten, kapseln], ['weiter', ['laenger'], [], []]);
  assert.equal(t.laeutet(um(9)), false, 'es läutet nicht');
  k.tu('zuruecknehmen', 9);
  assert.equal(t.findeTimer('frueher/a/s01').ende, um(45));
  assert.equal(t.findeTimer('frueher/a/s01').frueh, undefined);
  assert.equal(z.kochen[k.id].jetzt, vorher.jetzt);
  k.tu('schonFertig', 10, k.key('a1'));
  assert.equal(k.karte(10), 'a2');
  k.tu('laenger', 11);
  assert.deepEqual([k.karte(11), t.findeTimer('frueher/a/s01').ende, t.findeTimer('frueher/a/s01').frueh], ['b1', um(16), undefined], '„5 Min. länger" geht danach auch');
  k.tu('schonFertig', 12, k.key('a1'));
  assert.equal(k.weiter(12), 'b1');
  assert.equal(z.timer.length, 0, 'mit dem nächsten Schritt ist der Timer weg');
});

test('Schon fertig in der Pause: ein Tipp; mit zwei Wartezeiten steht der Knopf nur auf ihren Karten', () => {
  const ofen = { text: 'Ofen auf 180 °C vorheizen.', fertig: 'der Ofen die Temperatur erreicht hat', geraet: { name: 'ofen', grad: 180, art: 'O/U' } };
  const k = kunst('heiss', { a: [warte(15, ofen), hand] });
  k.weiter(0);
  assert.equal(k.karte(8), 'pause');
  assert.deepEqual(k.bild(8).neben, [{ art: 'schonFertig', text: 'Ofen ist heiß · weiter', key: k.key(ofen.text) }]);
  assert.equal(k.bild(8).haupt.art, 'schonWeiter', 'vorausschauen geht weiter');
  k.tu('schonFertig', 8, k.key(ofen.text));
  assert.equal(k.karte(8), 'a2');
  assert.equal(k.bild(8).karte.wechsel.grund, 'Ofen ist heiß. Der Timer lief noch 7:00.');
  const zwei = kunst('zweiwarten', { a: [warte(20), hand], b: [warte(10, { fertig: 'das Wasser sprudelnd kocht' }), hand] });
  zwei.weiter(0);
  assert.equal(zwei.weiter(0), 'pause');
  assert.deepEqual(zwei.bild(1).neben, []);
  zwei.tu('ansehen', 1, zwei.key('b1'));
  assert.equal(zwei.bild(1).neben[0].text, 'Wasser kocht · weiter');
});

test('Schon fertig: Was in die Wartezeit gelegt ist, bleibt dran; Gesperrtes wird nicht vorgezogen', () => {
  const k = kunst('gelegt', { a: [warte(15), { waehrend: 0 }, { waehrend: 0 }, hand], b: [hand] });
  assert.equal(k.weiter(0), 'a2');
  k.tu('ansehen', 1, k.key('a1'));
  k.tu('schonFertig', 1, k.key('a1'));
  assert.deepEqual([k.karte(1), k.bild(1).leisten], ['a2', []]);
  assert.equal(k.weiter(2), 'a3');
  assert.deepEqual(k.bild(2).leisten, [], 'auch danach steht nichts Rotes da');
  assert.equal(k.weiter(3), 'a4');
  const g = kunst('gesperrt', { a: [warte(30), hand], b: [hand, hand] }, { a: ['b'] });
  g.tu('jetztMachen', 0, g.key('a1'));
  g.weiter(0);
  assert.equal(g.karte(1), 'b1');
  g.tu('schonFertig', 1, g.key('a1'));
  assert.equal(g.karte(1), 'b1', 'a2 braucht b');
  assert.deepEqual([g.bild(1).karte.wechsel.titel, g.bild(1).karte.wechsel.grund], ['A', 'Schon fertig. Kommt noch dran. Der Timer lief noch 29:00.']);
  assert.deepEqual([g.bild(1).ablauf.wartet, t.timerListe(), t.abgelaufeneIds(um(2))], [[], [], []], 'nirgends „abgelaufen"');
  assert.equal(g.weiter(2), 'b2');
  assert.equal(g.weiter(3), 'a2');
});

test('Schon fertig am Ende eines Teils: Es wird nachgesehen; an einem Dabeibleib-Timer und nach dem Ablauf gibt es das nicht', () => {
  const k = kunst('ende', { a: [warte(30)], b: [hand, dabei(5), hand] });
  k.weiter(0);
  k.tu('schonFertig', 4, k.key('a1'));
  assert.equal(k.bild(4).karte.nachsehen, true);
  assert.equal(k.weiter(4), 'b1');
  assert.equal(z.timer.length, 0);
  k.weiter(4);
  k.tu('starteSchrittTimer', 4, k.key('b2'));
  assert.equal(k.tu('schonFertig', 5, k.key('b2')), false);
  assert.equal(k.bild(5).neben[0].text, 'Timer beenden · läuft noch 4:00');
  const um_ = kunst('um', { a: [warte(3), hand] });
  um_.weiter(0);
  assert.equal(um_.tu('schonFertig', 3, um_.key('a1')), false);
});

test('Schon fertig geht in jedem Rezept an jeder Wartezeit und führt zu ihrem Teil oder lässt die Karte stehen', () => {
  let gezaehlt = 0;
  for (const r of alleRezepte) {
    daten.rezepte = [r];
    z.kochen = {}; z.timer = []; delete z.ofen;
    let jetzt = START;
    for (let n = 0; n < 500; n++) {
      const b = f.kochBild(r, r.bausteine, jetzt);
      if (b.haupt.art === 'fertig') break;
      const laeuft = z.timer.find((x) => !t.abgelaufen(x, jetzt) && x.id !== b.karte?.key);
      if (laeuft && f.kochBild(r, r.bausteine, jetzt).folge.some((e) => e.key === laeuft.id && e.schritt.frei)) {
        const rest = b.rest.minuten;
        assert.equal(f.schonFertig(r, r.bausteine, laeuft.id, jetzt), true, laeuft.id);
        const nach = f.kochBild(r, r.bausteine, jetzt);
        const teil = laeuft.id.slice(0, laeuft.id.lastIndexOf('/'));
        assert.ok(nach.karte?.schritt.teil === teil || nach.karte?.key === b.karte?.key || !b.karte, laeuft.id);
        assert.ok(nach.rest.minuten <= rest + 10, `${laeuft.id}: ${rest} → ${nach.rest.minuten}`);
        gezaehlt++;
      } else if (!f.weiter(r, r.bausteine, jetzt)) jetzt = b.pause.weiterUm;
      else jetzt += MIN;
    }
    assert.equal(f.kochBild(r, r.bausteine, jetzt).haupt.art, 'fertig', r.id);
  }
  assert.ok(gezaehlt > 200, String(gezaehlt));
});

test('Timer beenden aus der Pause: Der Warteschritt ist die aktuelle Karte', () => {
  const k = kunst('ausPause', { a: [warte(10), hand] });
  k.weiter(0);
  k.tu('ansehen', 1, k.key('a1'));
  k.tu('timerBeenden', 1, k.key('a1'));
  assert.equal(k.bild(1).haupt.art, 'starten');
  assert.equal(k.bild(1).karte.wechsel.rueckgaengig, 'Rückgängig: Timer A abgebrochen');
  k.tu('zuruecknehmen', 2);
  assert.equal(k.bild(2).haupt.text, 'Wieder zur Pause');
});

test('„5 Min. länger", wenn sonst nichts zu tun ist: „Rückgängig" steht in der Pause', () => {
  const k = kunst('laengerPause', { a: [warte(10), hand] });
  k.weiter(0);
  assert.equal(k.karte(10), 'pause');
  assert.equal(k.weiter(10), 'a2');
  k.tu('laenger', 10);
  assert.equal(k.karte(10), 'pause');
  assert.deepEqual([k.bild(10).pause.wechsel.titel, k.bild(10).pause.wechsel.rueckgaengig], ['Timer verlängert', 'Rückgängig: A 5 Min. länger']);
  k.tu('zuruecknehmen', 11);
  assert.equal(k.karte(11), 'a2');
  assert.equal(k.bild(11).pause, null);
});

test('Zwei Kartenaktionen: „5 Min. länger" geht dem Timer des Schritts vor', () => {
  const k = kunst('rang', { a: [warte(10), dabei(3)] });
  k.weiter(0);
  k.weiter(10);
  assert.equal(arten(k.bild(10)), 'laenger,timerStarten');
  assert.equal(k.bild(10).neben[1].text, 'Timer 3 Min. starten');
  k.tu('starteSchrittTimer', 10, k.key('a2'));
  assert.equal(arten(k.bild(11)), 'laenger,timerBeenden');
  assert.equal(k.bild(11).neben[1].text, 'Timer beenden · läuft noch 2:00');
});

test('„Diesen jetzt machen": frühere Schritte desselben Teils gelten danach als erledigt, andere nicht', () => {
  const k = kunst('jetzt', { a: [warte(45), hand, hand], b: [hand, hand] });
  k.weiter(0);
  k.tu('ansehen', 1, k.key('a3'));
  assert.equal(k.bild(1).erledigt, 1, 'Ansehen hakt nichts ab');
  assert.equal(arten(k.bild(1)), 'jetztMachen');
  k.tu('jetztMachen', 1, k.key('a3'));
  assert.equal(k.bild(1).nummer, 3);
  assert.equal(folge(k.bild(1)), 'a1 a2 a3 b1 b2');
  assert.equal(k.weiter(2), 'b1');
  assert.equal(z.timer.length, 0);
  assert.equal(k.bild(2).erledigt, 3);
});

test('Zurück geht immer einen Schritt zurück, auch nach „Wieder zu Schritt n" und nach dem Ansehen', () => {
  const k = kunst('zurueck', { a: [hand, hand, hand, hand, hand] });
  assert.equal(k.bild(0).zurueck, false);
  k.weiter(0); k.weiter(0); k.weiter(0);
  const zurueck = () => { k.tu('zurueckBlaettern', 0); return k.karte(0); };
  assert.deepEqual([zurueck(), zurueck()], ['a3', 'a2']);
  k.tu('zurAktuellen', 0);
  assert.equal(k.karte(0), 'a3', 'das erste Zurück gleich nach „Weiter" hat a3 wieder geöffnet');
  assert.deepEqual([zurueck(), zurueck()], ['a2', 'a1']);
  assert.equal(k.bild(0).zurueck, false);
  k.tu('zurAktuellen', 0);
  k.weiter(0);
  k.tu('ansehen', 0, k.key('a5'));
  assert.equal(zurueck(), 'a4');
  assert.equal(k.bild(0).aktuell, true);
});

test('Am Ende laufende Wartezeiten: hell „Fertig", der Timer läuft weiter, Abgelaufenes endet', () => {
  const k = kunst('schluss', { a: [hand, warte(120)], b: [warte(10), hand] });
  k.weiter(0); k.weiter(0);
  assert.equal(k.weiter(0), 'pause');
  assert.equal(k.bild(0).haupt.art, 'schonWeiter');
  k.weiter(10);
  assert.equal(k.bild(10).haupt.art, 'weiter');
  assert.equal(k.weiter(10), 'pause');
  assert.deepEqual(k.bild(10).haupt, { art: 'fertig', text: 'Fertig', dunkel: false });
  const abschluss = fertigGekocht(k.r, k.bausteine, um(10));
  assert.equal(z.timer.length, 1);
  assert.equal(k.id, null);
  abschluss.rueckgaengig();
  assert.equal(k.karte(10), 'pause');
  assert.equal(k.weiter(120), 'a2');
  assert.equal(k.bild(120).haupt.art, 'fertig');
  fertigGekocht(k.r, k.bausteine, um(121)).rueckgaengig();
  assert.equal(z.timer.length, 1);
  fertigGekocht(k.r, k.bausteine, um(121));
  assert.equal(z.timer.length, 0);
});

test('Restzeit: Wartezeiten überlappen, die Dauer der Folge ist nicht die Summe', () => {
  const k = kunst('rest', { a: [warte(60)], b: [warte(50)], c: [dabei(20)] });
  assert.equal(f.folgeDauer(k.r, k.bausteine, START).minuten, 60);
  assert.equal(k.bild(0).rest.fertigUm.getTime(), kochen.rundeUhr(um(60)), 'auf 5 Minuten');
  k.weiter(0); k.weiter(0); k.weiter(20);
  assert.equal(k.bild(30).rest.minuten, 30);
});

test('Unstimmige Stände: Was es nicht gibt, zählt nicht, und nichts stürzt ab', () => {
  const k = kunst('alt', { a: [warte(45), hand], b: [hand, warte(5)] });
  k.tu('beginneFolge', 0);
  const { id } = k;
  const leer = z.kochen[id];
  const key = (n) => ['alt/a/s01', 'alt/a/s02', 'alt/b/s01', 'alt/b/s02'][n] ?? `alt/x/s${n}`;
  for (const alt of [{ fertig: [] }, { fertig: [77, 0].map(key), jetzt: key(88), verlauf: [66, 0].map(key), ansicht: { karte: key(55), ab: 9 } },
    { fertig: [0, 1, 2, 3].map(key), jetzt: 'pause' }]) {
    z.kochen[id] = { ...leer, jetzt: undefined, ...alt };
    assert.equal(k.bild(0).folge.length, 4);
    f.weiter(k.r, k.bausteine, um(1));
    f.zurueckBlaettern(k.r, k.bausteine, um(1));
    assert.ok(k.bild(1));
  }
  assert.equal(f.kochBild(k.r, [], START), null);
});

test('Lesen legt nichts an; „Weiterkochen" nennt den Schritt', () => {
  const k = kunst('kapsel', { a: [hand, hand], b: [hand] });
  k.bild(0);
  assert.equal(k.id, null);
  k.tu('beginneFolge', 0);
  assert.notEqual(kochen.laufendesKochen()?.r.id, 'kapsel');
  f.weiter(k.r, k.bausteine, Date.now() + 1e6);
  assert.deepEqual([kochen.laufendesKochen().r.id, kochen.laufendesKochen().i], ['kapsel', 1]);
});

test('Timer eines anderen Gerichts: hin, zurück an dieselbe Stelle; ohne Vorgang führt er zum wartenden Teil', () => {
  const eins = kunst('eins', { a: [warte(30), hand], b: [hand] });
  const zwei = kunst('zwei2', { x: [hand, hand, hand] });
  eins.weiter(0);
  zwei.weiter(0);
  const offen = zwei.id;
  assert.equal(zwei.bild(0).kapseln[0].zustand, 'eins');
  assert.ok(zwei.bild(0).kapseln[0].fremd);
  assert.deepEqual(f.zeigeTimer('eins/a/s01', offen, um(1)), { vorgang: eins.id });
  assert.equal(eins.karte(1), 'a1');
  assert.equal(eins.bild(1).merke, offen);
  assert.equal(kochen.zurGemerktenStelle(eins.r, eins.bausteine), offen);
  assert.equal(zwei.karte(1), 'x2');
  assert.equal(zwei.bild(1).erledigt, 1);
  f.zeigeTimer('eins/a/s01', offen, um(31));
  assert.equal(eins.karte(31), 'a2');
  delete z.kochen[eins.id];
  assert.deepEqual(f.zeigeTimer('eins/a/s01', null, um(1)), { wartend: 'eins' });
  assert.equal(Object.values(z.kochen).some((s) => s.anlass.rezept === 'eins'), false, 'er öffnet nie den Kochmodus');
  assert.equal(f.zeigeTimer('weg', null), null);
});

test('zustandText liest, wo ein Teil steckt', () => {
  const faelle = { 'Aus dem Ofen nehmen und **10 Minuten** ruhen lassen.': 'ruht', 'Aus dem Kühlschrank nehmen.': 'wartet',
    'Bei Zimmertemperatur ruhen lassen, über Nacht im Kühlschrank.': 'ruht', 'Im Kühlschrank oder tiefkühlen.': 'wartet',
    'Ofen auf **200 °C** vorheizen.': 'wartet', 'Weitere **10 Minuten** weiterbacken.': 'im Ofen', 'Im Ofen rösten.': 'im Ofen',
    '**15 Minuten** rösten.': 'wartet', '**45 Minuten** bei **180 °C** backen.': 'im Ofen', 'In Folie **1 Stunde** ruhen lassen.': 'ruht',
    '**2 Stunden** kalt stellen.': 'im Kühlschrank', 'Zugedeckt **20 Minuten** ziehen lassen.': 'zieht', Fertig: 'wartet' };
  for (const [text, wort] of Object.entries(faelle)) assert.equal(f.zustandText({ text }), wort);
});

test('Neuer Kochgang nach „Fertig": beginnt bei Schritt 1, der übrig gebliebene Timer läuft als fremder weiter', () => {
  const k = kunst('neu', { a: [hand, hand, warte(120)], b: [hand] });
  for (let i = 0; i < 4; i++) k.weiter(0);
  assert.equal(k.karte(0), 'pause');
  fertigGekocht(k.r, k.bausteine, um(1));
  assert.equal(z.timer.length, 1);
  assert.equal(k.karte(5), 'a1');
  assert.equal(k.bild(5).erledigt, 0);
  assert.equal(z.timer.length, 1, 'Lesen löscht nichts');
  kochen.merkeStartort(k.r, k.bausteine, '#/plan');
  k.tu('beginneFolge', 5);
  assert.equal(k.karte(5), 'a1');
  assert.equal(k.bild(5).von, '#/plan');
  assert.deepEqual(k.bild(5).kapseln.map((x) => [x.id, x.fremd]), [['neu/a/s03', true]], 'nichts verschwindet still');
  // Bis zum selben Schritt zählt er nicht für die neue Folge; dort ersetzt ihn der neue Timer.
  k.weiter(5);
  assert.equal(k.weiter(5), 'a3');
  assert.deepEqual([k.bild(5).haupt.art, k.bild(5).karte.timer.zustand, k.bild(5).kapseln.length], ['starten', 'offen', 1]);
  assert.equal(k.weiter(6), 'b1');
  assert.deepEqual(z.timer.map((x) => [x.id, x.ende, x.vorgang]), [['neu/a/s03', um(126), k.id]]);
});

test('Wartender Teil neben einem neuen Kochgang: Tipp führt zu ihm und quittiert den Ablauf; er endet nicht von selbst', () => {
  const k = kunst('alt', { a: [hand, warte(120)], b: [hand] });
  for (let i = 0; i < 3; i++) k.weiter(0);
  fertigGekocht(k.r, k.bausteine, um(1));
  k.tu('beginneFolge', 2);
  const hier = k.id;
  assert.deepEqual(f.zeigeTimer('alt/a/s02', hier, um(3)), { wartend: 'alt' });
  assert.deepEqual([k.karte(3), k.bild(3).erledigt, k.bild(3).kapseln.length], ['a1', 0, 1]);
  t.raeumeQuittierte(um(3));
  assert.equal(z.timer.length, 1, 'er läuft noch');
  assert.deepEqual([k.karte(121), k.bild(121).leisten[0].tonAus], ['a1', true]);
  t.raeumeQuittierte(um(121));
  assert.equal(z.timer.length, 1, 'noch nicht bemerkt');
  assert.deepEqual(f.zeigeTimer('alt/a/s02', hier, um(121)), { wartend: 'alt' });
  assert.deepEqual([k.bild(121).leisten.length, k.bild(121).leisten[0].tonAus, k.bild(121).erledigt], [1, false, 0]);
  t.raeumeQuittierte(um(121));
  assert.equal(z.timer.length, 1, 'erst „Erledigt" sagt, dass der Teil getan ist');
  z.erledigt.alt = { a: true };
  t.raeumeQuittierte(um(121));
  assert.equal(z.timer.length, 0, 'schon abgehakt: aus einer früheren Fassung');
  delete z.erledigt.alt;
  // Ein quittierter Timer eines laufenden Kochens bleibt.
  const e = kunst('laufend', { a: [warte(10), hand], b: [hand] });
  e.weiter(0);
  t.stelleStill('laufend/a/s01');
  t.raeumeQuittierte(um(11));
  assert.equal(z.timer.length, 1);
});

test('stelleText nennt die Karte wie der Kochmodus; Nachsehen lässt Balken und Zähler beim Fortschritt', () => {
  const k = kunst('stelle', { a: [hand, warte(30)], b: [hand, warte(10)] });
  const text = (m) => f.stelleText(k.r, k.bausteine, um(m));
  assert.equal(text(0), 'Schritt 1');
  k.weiter(0);
  k.weiter(0);
  assert.equal(text(0), 'Schritt 3');
  k.tu('ansehen', 0, k.key('a1'));
  assert.deepEqual([text(0), k.bild(0).zaehler], ['Schritt 1', 'Schritt 1 von 4']);
  k.tu('zurAktuellen', 0);
  k.weiter(0);
  assert.equal(k.weiter(0), 'pause');
  assert.equal(text(0), 'Pause');
  k.weiter(10);
  const b = k.bild(10);
  assert.ok(b.karte.nachsehen);
  assert.deepEqual([text(10), b.zaehler, b.nummer], ['Nachsehen', 'Nachsehen · 4 von 4 erledigt', null]);
  k.tu('ansehen', 10, k.key('a1'));
  assert.deepEqual([k.bild(10).haupt.text, k.bild(10).zaehler], ['Wieder zum Nachsehen', 'Schritt 1 von 4']);
});

test('Gelegter Schritt nach Ablauf: keine Rückkehr, kein „länger"; beides nur auf dem ersten wartenden Schritt', () => {
  const k = kunst('gelegt', { a: [warte(10, { fertig: 'er fest ist' }), { waehrend: 0 }, hand, hand] });
  assert.equal(k.weiter(0), 'a2');
  assert.equal(k.bild(11).leisten.length, 1);
  assert.deepEqual(k.bild(11).karte.hinweise, []);
  assert.equal(k.tu('laenger', 11), false);
  assert.equal(k.weiter(12), 'a3');
  assert.deepEqual(k.bild(12).karte.hinweise, ['**Vorher:** fertig, wenn er fest ist.']);
  assert.equal(k.bild(12).leisten.length, 0);
  assert.equal(k.weiter(13), 'a4');
  assert.deepEqual(k.bild(13).karte.hinweise, [], 'nie auf zwei Karten nacheinander');
});

test('„Ton aus" lässt die Karte, wie sie ist; die Leiste bleibt ohne Knopf', () => {
  const k = kunst('ton', { a: [warte(10, { fertig: 'er fest ist' }), { waehrend: 0 }, hand] });
  k.weiter(0);
  const vorher = k.bild(11);
  t.stelleStill('ton/a/s01');
  const nachher = k.bild(11);
  assert.deepEqual(nachher.karte, vorher.karte);
  assert.deepEqual(nachher.neben, vorher.neben);
  assert.deepEqual([vorher.leisten[0].tonAus, nachher.leisten[0].tonAus], [true, false]);
});

test('waehrend auf einen anderen Teil: geht trotz `braucht` und kommt bevorzugt, der Rest des Teils wartet', () => {
  const k = kunst('vorgriff', { fuellung: [hand, warte(20), hand], salat: [hand], backen: [{ waehrend: 1 }, hand] }, { backen: ['fuellung'] });
  k.weiter(0);
  assert.equal(k.weiter(0), 'backen1');
  assert.equal(k.weiter(1), 'salat1', 'backen2 braucht die fertige Füllung');
  assert.equal(k.weiter(2), 'pause');
  assert.equal(k.weiter(20), 'fuellung3');
  assert.equal(k.weiter(21), 'backen2');
  const q = kunst('sperre', { x: [hand], a: [warte(20), hand], b: [{ waehrend: 1 }] }, { b: ['a', 'x'] });
  assert.equal(q.weiter(0), 'x1', 'x ist auch gebraucht und noch nicht fertig');
  assert.equal(q.weiter(0), 'b1');
});

test('Pause am Schluss: kein „Dann …", sondern was noch läuft', () => {
  const k = kunst('nurnoch', { a: [warte(120, { text: 'Kalt stellen.' })], b: [warte(60, { text: 'Zugedeckt ruhen lassen.' })] });
  k.weiter(0);
  assert.equal(k.weiter(0), 'pause');
  const { pause } = k.bild(0);
  assert.deepEqual([pause.nurNochWarten, pause.dann, pause.satz], [true, null, 'Jetzt laufen nur noch Wartezeiten.']);
  assert.deepEqual(pause.laeuft.map((x) => x.b.name).sort(), ['A', 'B']);
  const e = kunst('nureiner', { a: [warte(120, { text: 'Kalt stellen.' })] });
  e.weiter(0);
  assert.equal(e.bild(0).pause.satz, 'Jetzt läuft nur noch A: im Kühlschrank.');
  assert.equal(e.bild(120).pause.dann.nachsehen, true);
});

test('Die Nummer einer angesehenen Karte bleibt, auch wenn ihr Timer endet', () => {
  const k = kunst('nummer', { a: [warte(45), hand], b: [hand, hand, hand, hand], c: [warte(60), hand] });
  for (let i = 0; i < 4; i++) k.weiter(0);
  k.tu('ansehen', 1, k.key('a1'));
  const vorher = k.bild(1).nummer;
  k.tu('timerBeenden', 1, k.key('a1'));
  assert.equal(k.bild(1).nummer, vorher);
  k.tu('zuruecknehmen', 2);
  assert.equal(k.bild(2).nummer, vorher);
});

test('Fertig-Zeit nennt den Tag, wenn sie nicht heute ist', () => {
  const abend = new Date(2027, 0, 6, 18, 0).getTime(); // ein Mittwoch
  const gegen = (minuten) => kochen.gerundeteRestzeit(minuten, abend).gegen;
  assert.deepEqual([172, 598, 1031].map((m) => kochen.gerundeteRestzeit(m, abend).minuten), [170, 600, 1020], 'ab 10 Stunden volle Stunden');
  assert.deepEqual([2.75, 75, 90, 150, 2160].map(timerDauer), ['2:45 Min.', '75 Min.', '90 Min.', '150 Min.', '36 Std.']);
  assert.deepEqual([2.75, 75, 150, 210, 2160].map(timerKurz), ['2:45 Min.', '75 Min.', '2:30 Std.', '3:30 Std.', '36 Std.']);
  assert.equal(gegen(40), 'gegen 18:40');
  assert.equal(gegen(15 * 60 + 10), 'morgen gegen 9:10');
  assert.equal(gegen(72 * 60), 'Sa. gegen 18:00');
  assert.match(gegen(8 * 24 * 60), /14\.\s?(1|01|Jan).* gegen 18:00$/);
});

test('Sehr lange Wartezeiten: Pause, Restzeit und Ende bleiben stimmig', () => {
  const ids = ['gans-mit-rosa-brust-confierten', 'weizenbaguette-mit-kalter-uebernachtgare-sterne', 'cr-me-br-l-e', 'graved-lachs-mit-senf-dill'];
  for (const id of ids) {
    const r = alleRezepte.find((x) => x.id.startsWith(id));
    assert.ok(r, id);
    daten.rezepte = [r];
    z.kochen = {};
    z.timer = [];
    const start = new Date(2027, 0, 6, 18, 0).getTime();
    let jetzt = start;
    const dauer = f.folgeDauer(r, r.bausteine, jetzt);
    assert.doesNotMatch(dauer.gegen, /^gegen/, `${id}: endet nicht heute`);
    for (let n = 0; n < 500; n++) {
      const b = f.kochBild(r, r.bausteine, jetzt);
      assert.ok(Number.isFinite(b.rest.minuten) && b.rest.fertigUm.getTime() >= jetzt, id);
      if (b.haupt.art === 'fertig') break;
      if (b.pause && !b.pause.bereit) {
        assert.ok(b.rest.fertigUm.getTime() >= b.pause.weiterUm - 5 * MIN, `${id}: Ende nach der Pause`);
        if (b.pause.weiterUm - jetzt > 60 * MIN && b.pause.dann) assert.match(b.pause.satz, /Weiter in \*\*\d+:\d\d:\d\d\*\*, .*gegen \d+:\d\d\.$/, id);
        jetzt = b.pause.weiterUm;
      } else { f.weiter(r, r.bausteine, jetzt); jetzt += MIN; }
    }
    assert.ok(jetzt - start > 5 * 60 * MIN, id);
  }
});

test('Lasagne: Die Mehlschwitze kommt vom Kochfeld, bevor es bei einem anderen Teil weitergeht', () => {
  const r = alleRezepte.find((x) => x.id === 'lasagne-alla-bolognese-sterne-niveau');
  daten.rezepte = [r];
  z.kochen = {};
  z.timer = [];
  const nummern = durchblaettern(r, r.bausteine, 1).map((s) => s.nr);
  assert.equal(nummern.indexOf(4), nummern.indexOf(3) + 1);
});

// ---------- alle Rezepte ----------

const ordner = new URL('../../rezepte/', import.meta.url);
const alleRezepte = readdirSync(ordner).filter((x) => x.endsWith('.json')).map((x) => JSON.parse(readFileSync(new URL(x, ordner), 'utf8')));

/** Mit simulierter Uhr bis „Fertig" blättern; jeder Schritt dauert `jeSchritt` Minuten. */
function durchblaettern(r, bausteine, jeSchritt) {
  let jetzt = START;
  const erledigt = [];
  for (let n = 0; n < 2000; n++) {
    const b = f.kochBild(r, bausteine, jetzt);
    assert.equal(b.folge.length, b.gesamt, r.id);
    assert.equal(new Set(b.folge.map((e) => e.key)).size, b.gesamt, r.id);
    if (b.art === 'pause' && !b.pause.bereit) { jetzt = b.pause.weiterUm; continue; }
    if (b.art === 'schritt' && !b.karte.nachsehen) erledigt.push(b.karte.schritt);
    if (b.haupt.art === 'fertig') return erledigt;
    assert.ok(f.weiter(r, bausteine, jetzt), `${r.id}: hängt`);
    jetzt += jeSchritt * MIN;
  }
  return assert.fail(`${r.id}: kein Ende`);
}

test('Alle Rezepte lassen sich ganz und in jedem Paar von Teilen durchblättern, jeder Schritt genau einmal', () => {
  for (const r of alleRezepte) {
    daten.rezepte = [r];
    const wahlen = [r.bausteine, ...r.bausteine.map((b) => [b]),
      ...r.bausteine.flatMap((a, i) => r.bausteine.slice(i + 1).map((b) => [a, b]))];
    for (const bausteine of wahlen) {
      for (const jeSchritt of [0, 7]) {
        z.kochen = {};
        z.timer = [];
        const alle = kochen.kochSchritte(r, bausteine);
        if (!alle.length) continue;
        const nummern = durchblaettern(r, bausteine, jeSchritt).map((s) => s.nr);
        assert.deepEqual([...nummern].sort((a, b) => a - b), alle.map((s) => s.nr), r.id);
        const stelle = (b, welche) => welche(...alle.filter((s) => s.b.id === b.id).map((s) => nummern.indexOf(s.nr)));
        for (const b of bausteine) {
          const eigene = alle.filter((s) => s.b.id === b.id).map((s) => nummern.indexOf(s.nr));
          assert.deepEqual(eigene, [...eigene].sort((x, y) => x - y), `${r.id}/${b.id}: Reihenfolge im Teil`);
          for (const v of bausteine.filter((x) => b.braucht?.includes(x.id))) {
            // Was das Rezept in eine Wartezeit legt, darf dem fertigen Teil vorgreifen.
            const erster = alle.filter((s) => s.b.id === b.id && s.waehrend == null).map((s) => nummern.indexOf(s.nr));
            assert.ok(stelle(v, Math.max) < Math.min(...erster), `${r.id}: ${b.id} vor ${v.id}`);
          }
        }
      }
    }
  }
});

test('Beliebige Handlungen in beliebiger Folge: Der Stand bleibt schlüssig, und es gibt immer einen Weg zum Ende', () => {
  let saat = 7;
  const zufall = (n) => { saat = (saat * 48271) % 2147483647; return saat % n; };
  for (const r of alleRezepte.filter((x) => x.bausteine.length > 1)) {
    daten.rezepte = [r];
    z.kochen = {};
    z.timer = [];
    const { bausteine } = r;
    const nummern = kochen.kochSchritte(r, bausteine).map((s) => s.key);
    let jetzt = START;
    for (let n = 0; n < 60; n++) {
      const key = nummern[zufall(nummern.length)];
      const timer = z.timer[zufall(z.timer.length || 1)];
      const was = zufall(13);
      if (was < 5) f.weiter(r, bausteine, jetzt);
      else if (was === 5) f.zurueckBlaettern(r, bausteine, jetzt);
      else if (was === 6) f.ansehen(r, bausteine, key, jetzt);
      else if (was === 7) f.jetztMachen(r, bausteine, key, jetzt);
      else if (was === 8) f.laenger(r, bausteine, jetzt);
      else if (was === 9 && timer) f.timerBeenden(r, bausteine, timer.id, jetzt);
      else if (was === 12 && timer) f.schonFertig(r, bausteine, timer.id, jetzt);
      else if (was === 10) f.zuruecknehmen(r, bausteine, jetzt) || f.schonWeiter(r, bausteine, jetzt) || f.zurAktuellen(r, bausteine, jetzt);
      else if (timer) f.zeigeTimer(timer.id, vorgangFuer(r, bausteine), jetzt);
      jetzt += zufall(12) * MIN;
      const b = f.kochBild(r, bausteine, jetzt);
      assert.deepEqual(b.folge.map((e) => e.key).sort(), [...nummern].sort(), r.id);
      assert.equal(new Set(z.timer.map((x) => x.id)).size, z.timer.length);
      assert.ok(b.karte || b.pause.dann || (b.pause.nurNochWarten && b.pause.laeuft.length));
    }
    f.zurAktuellen(r, bausteine, jetzt);
    for (let n = 0; ; n++) {
      const b = f.kochBild(r, bausteine, jetzt);
      if (b.haupt.art === 'fertig') break;
      assert.ok(n < 500, `${r.id}: kein Ende`);
      if (!f.weiter(r, bausteine, jetzt)) jetzt = b.pause.weiterUm;
    }
  }
});

test('Kurzformen der Hauptaktion: nur wo der ganze Text zu lang wäre, und eindeutig', () => {
  const k = kunst('kurz', { a: [warte(210), hand], b: [warte(45), hand] });
  assert.deepEqual(k.bild(0).haupt, { art: 'starten', text: '210 Min. starten', kurz: '3:30 Std. starten', dunkel: true });
  assert.equal(k.weiter(0), 'b1');
  assert.deepEqual(k.bild(0).haupt, { art: 'starten', text: '45 Min. starten', dunkel: true });
  k.tu('ansehen', 0, k.key('a2'));
  assert.equal(k.bild(0).haupt.kurz, `Zu Schritt ${/\d+/.exec(k.bild(0).haupt.text)[0]}`);
  assert.deepEqual([k.bild(0).zaehler, k.bild(0).zaehlerKurz].map((x) => /\d+ von 4$/.exec(x)?.[0] === x.replace('Schritt ', '')), [true, true]);
});

test('Zähler: in der Pause und beim Nachsehen mit eigener Kurzform', () => {
  const k = kunst('zaehler', { a: [warte(30), hand] });
  k.weiter(0);
  assert.deepEqual([k.karte(1), k.bild(1).zaehlerKurz], ['pause', '1 von 2']);
  assert.deepEqual(k.bild(1).haupt, { art: 'schonWeiter', text: 'Jetzt schon weiter', eng: 'Schon weiter', dunkel: false });
  k.tu('ansehen', 1, k.key('a1'));
  assert.equal(k.bild(1).haupt.kurz, 'Zur Pause');
});

test('Wartezeit über 6 Stunden: Die Karte nennt den Wecker, vor dem Start mit der Dauer, danach mit der Endzeit', () => {
  const k = kunst('lang', { a: [warte(1440), hand], b: [warte(360), hand] });
  assert.deepEqual(k.bild(0).karte.wecker, { minuten: 1440 });
  assert.equal(k.weiter(0), 'b1');
  assert.equal(k.bild(0).karte.wecker, null, 'bis 6 Stunden bleibt der Bildschirm an');
  k.tu('ansehen', 1, k.key('a1'));
  assert.deepEqual(k.bild(1).karte.wecker, { ende: um(1440) });
  k.tu('zurAktuellen', 1);
  k.weiter(2);
  const { offenLassen, wecker } = k.bild(3).pause;
  assert.deepEqual([offenLassen, wecker], [true, { ende: um(1440) }]);
});

test('Pause: „App offen lassen" nur, solange ein kurzer Timer dieses Kochens läuft', () => {
  const kurz = kunst('kurzePause', { a: [warte(10), hand] });
  kurz.weiter(0);
  assert.deepEqual([kurz.bild(1).pause.offenLassen, kurz.bild(1).pause.wecker], [true, null]);
  assert.equal(kurz.bild(11).pause.offenLassen, false, 'er ist abgelaufen');
  const lang = kunst('langePause', { a: [warte(720), hand] });
  lang.weiter(0);
  assert.deepEqual([lang.bild(1).pause.offenLassen, lang.bild(1).pause.wecker], [false, { ende: um(720) }]);
});

test('Weckzeit in Worten', () => {
  const jetzt = new Date(2026, 11, 26, 9, 13).getTime();
  assert.deepEqual([7, 24, 36, 96, 24 * 14].map((h) => kochen.weckzeit(jetzt + h * 60 * MIN, jetzt)),
    ['heute 16:13', 'morgen 9:13', 'morgen 21:13', 'Mi. 9:13', 'Sa., 9.1. 9:13']);
});

test('Pause mit mehreren Wartezeiten: jeder Teil einmal, mit seiner Restzeit im Block, und nirgends sonst', () => {
  const k = kunst('doppelt', { a: [warte(90, { text: 'Fleisch schmoren.' }), hand], b: [warte(30, { text: 'Teig ruhen lassen.' }), hand] });
  while (k.karte(0) !== 'pause') k.weiter(0);
  const { pause, kapseln, timerZeile } = k.bild(0);
  assert.deepEqual(pause.laeuft.map((x) => [x.b.name, x.timer.zeit, x.mitZeit]), [['B', '30:00', true], ['A', '1:30 Std.', true]]);
  assert.deepEqual([kapseln, timerZeile], [[], null], 'im Fuß und in der Ablage steht keiner noch einmal');
  const html = kochTelefon(k.r, k.bild(0), '');
  for (const name of ['Läuft gerade: A', 'Läuft gerade: B', 'data-rest']) assert.equal(html.split(name).length - 1, name === 'data-rest' ? 2 : 1, name);
  assert.doesNotMatch(html, /Außerdem wartet|Wartet noch/);
});

test('Pause mit einer Wartezeit: Die Zeit steht nur im Satz; am Schluss, wo der Satz keine nennt, im Block', () => {
  const k = kunst('eine', { a: [warte(20, { text: 'Garen.' }), hand] });
  assert.equal(k.weiter(0), 'pause');
  assert.match(k.bild(0).pause.satz, /20:00/);
  assert.deepEqual(k.bild(0).pause.laeuft.map((x) => x.mitZeit), [false]);
  const e = kunst('schluss', { a: [warte(20, { text: 'Kalt stellen.' })], b: [hand] });
  while (e.karte(0) !== 'pause') e.weiter(0);
  assert.deepEqual([e.bild(0).pause.nurNochWarten, e.bild(0).pause.laeuft.map((x) => x.mitZeit)], [true, [true]]);
});

test('Die Pause zeigt den ganzen Satz jeder laufenden Wartezeit, auch wenn er nebenbei etwas verlangt', () => {
  const k = kunst('ruehren', { a: [warte(90, { text: 'Auf **Stufe 3** köcheln, alle **15 Minuten** rühren.', hinweis: 'Nicht zudecken.' }), hand], b: [warte(30, { text: 'Teig ruhen lassen.' }), hand] });
  for (const text of ['Auf **Stufe 3** köcheln, alle **15 Minuten** rühren.', 'Teig ruhen lassen.']) k.tu('starteSchrittTimer', 0, k.key(text));
  k.weiter(0);
  while (k.karte(0) !== 'pause') k.weiter(0);
  const satz = (m) => k.bild(m).pause.laeuft.map((x) => [x.b.name, x.satz, x.hinweise]);
  assert.deepEqual(satz(0), [['B', 'Teig ruhen lassen.', []], ['A', 'Auf **Stufe 3** köcheln, alle **15 Minuten** rühren.', ['Nicht zudecken.']]]);
});

test('Pause mit etwas nebenbei: Sie sagt, was zu tun bleibt, nicht „nichts zu tun"; bei mehreren das Erste', () => {
  const k = kunst('nebenbei', { a: [warte(8, { text: 'Fett erhitzen.', dabei: 'Fett im Blick behalten' }), hand], b: [warte(5), hand], c: [warte(20, { dabei: 'dabei abschäumen' }), hand] });
  for (let i = 0; i < 3; i++) k.weiter(0);
  assert.equal(k.karte(0), 'pause');
  const { pause } = k.bild(0);
  assert.equal(pause.satz, 'Nebenbei: Fett im Blick behalten. Weiter in **5:00**.');
  assert.deepEqual(pause.laeuft.map((x) => x.dabei), [null, 'Fett im Blick behalten', 'abschäumen']);
  const html = kochTelefon(k.r, k.bild(0), '');
  assert.match(html, /Nebenbei: abschäumen/, 'ab der zweiten Wartezeit nur, was nebenbei zu tun ist');
  assert.doesNotMatch(html, /Fett erhitzen/);
  const e = kunst('nebenbeischluss', { a: [warte(8, { text: 'Fett erhitzen.', dabei: 'Fett im Blick behalten' })] });
  e.weiter(0);
  assert.equal(e.bild(0).pause.satz, 'Nebenbei: Fett im Blick behalten. Jetzt wartet nur noch: A.');
});

test('Pause: Bereitzulegen ist nicht, was der nächste Schritt herausnimmt', () => {
  const k = kunst('heraus', { a: [warte(30), { text: 'Lorbeer und Thymian herausnehmen und **20 g** Butter zugeben.' }] });
  k.bausteine[0].zutaten = [{ name: 'Lorbeerblatt', menge: 1, einheit: null }, { name: 'Thymian', menge: 2, einheit: 'Zweige' }, { name: 'Butter', menge: 20, einheit: 'g' }];
  k.weiter(0);
  assert.deepEqual(k.bild(0).pause.dann.zutaten.map((x) => x.name), ['Butter']);
});

test('Ein stummer Timer von früher steht nicht auf den Karten eines neuen Kochens, ein lauter schon', () => {
  const k = kunst('neuesKochen', { a: [hand, hand] });
  z.timer = [{ id: 'weg/x/s01', vorgang: null, ende: um(-30), dauer: 5, still: true }, { id: 'weg/y/s01', vorgang: null, ende: um(-20), dauer: 5 }];
  kochen.oeffneVorgang(k.r, k.bausteine, um(0));
  assert.deepEqual(k.bild(1).leisten.map((x) => x.id), ['weg/y/s01']);
  z.timer = [];
});
