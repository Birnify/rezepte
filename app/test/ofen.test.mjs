// Der Ofen in der Kochfolge (konzept-verbesserung.md 5.2): Belegung, Regel 8 und 9, Abkühlen, Blockade, andere Vorgänge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { mitIds } from './umgebung.mjs';

const { daten, hakeAb } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const { teilKey } = await import('../js/modell/vorgang.js');
const { kochSchritte, oeffneVorgang } = await import('../js/modell/kochen.js');
const { belegungVon, istVorheizen, belegtWarnung, belegtGrund } = await import('../js/modell/ofen.js');
const { fertigGekocht, erledigeWartenden } = await import('../js/modell/abschluss.js');
const { laeuftGerade } = await import('../js/modell/laeuftgerade.js');
const { laufAngabe } = await import('../js/modell/laufend.js');
const f = await import('../js/modell/kochfolge.js');

const MIN = 60000;
const START = new Date(2026, 11, 27, 12, 0).getTime();
const um = (minuten) => START + minuten * MIN;
const OU = 'Ober-/Unterhitze';
const hand = {};
const warte = (timer, mehr) => ({ timer, frei: true, ...mehr });
const ofen = (grad, art = OU) => ({ geraet: { name: 'ofen', grad, art } });
const heize = (grad, art = OU, mehr) => warte(15, { text: `Ofen auf **${grad} °C** ${art} vorheizen.`, fertig: 'der Ofen die Temperatur erreicht hat', ...ofen(grad, art), ...mehr });
const backe = (grad, timer, art = OU) => warte(timer, { ...ofen(grad, art), fertig: 'es braun ist' });

const leere = () => Object.assign(z, { kochen: {}, timer: [], ofen: {}, plan: [], erledigt: {}, portionen: {} });

/** Rezept aus { teil: [schritte] }; ohne eigenen Satz heißt ein Schritt „teil1", „teil2" … `dazu`: neben den Rezepten davor. */
function kunst(id, teile, { braucht = {}, dazu = false } = {}) {
  const r = { id, titel: id.toUpperCase(), portionen: 2, bausteine: Object.entries(teile).map(([name, schritte]) => ({
    id: name, name: name.toUpperCase(), arbeit: 1, zutaten: [], braucht: braucht[name], vorab: { tage: 0, lagerung: null, hinweis: null },
    schritte: mitIds(schritte).map((s, i) => ({ text: `${name}${i + 1}`, waehrend: null, ...s }))
  })) };
  if (!dazu) { leere(); daten.rezepte = []; }
  daten.rezepte.push(r);
  const bild = (m) => f.kochBild(r, r.bausteine, um(m));
  const jetzt = (m) => (bild(m).karte ? bild(m).karte.key.replace(`${id}/`, '').replace('/s0', '') : 'pause');
  return { r, bild, jetzt, weiter: (m) => { f.weiter(r, r.bausteine, um(m)); return jetzt(m); }, tu: (name, m, ...w) => f[name](r, r.bausteine, ...w, um(m)) };
}
const belegt = (k, bid, m) => {
  const { r } = k;
  const s = Object.values(z.kochen).find((x) => x.anlass.rezept === r.id);
  const b = r.bausteine.find((x) => x.id === bid);
  const schritte = kochSchritte(r, [b]);
  const fertig = new Set(s.fertig.filter((key) => key.startsWith(`${teilKey(r, b)}/`)));
  const warten = new Map(z.timer.filter((t) => fertig.has(t.id)).map((t) => [t.id, t.ende]));
  return belegungVon({ id: teilKey(r, b), b, schritte, erledigt: fertig, warten, offenBis: null, m })?.grad ?? null;
};

test('Belegt ist der Ofen vom Vorheizen bis zum Herausnehmen; der abgelaufene Timer gibt ihn nicht frei', () => {
  const k = kunst('b', { a: [hand, heize(220), backe(220, 30), hand, hand] });
  k.weiter(0);
  assert.equal(belegt(k, 'a'), null);
  k.weiter(0);
  assert.equal(belegt(k, 'a'), 220, 'es heizt');
  k.weiter(15); k.weiter(15); // fertig geheizt, eingeschoben
  assert.equal(belegt(k, 'a'), 220);
  assert.equal(k.weiter(50), 'a4');
  assert.equal(belegt(k, 'a'), 220, 'abgelaufen, aber noch nicht heraus');
  k.weiter(51);
  assert.equal(belegt(k, 'a'), null, 'mit dem nächsten Schritt ist es heraus');
});

test('Schritte in der Ofenzeit ändern nichts; endet der Teil im Ofen, gibt ihn erst das Nachsehen frei', () => {
  const k = kunst('e', { a: [heize(180), backe(180, 30), { waehrend: 'a/s02' }], b: [hand, hand, hand, hand] });
  k.weiter(0); // heizt, dann b
  assert.equal(k.jetzt(0), 'b1');
  k.weiter(15); k.weiter(15); // b1, dann eingeschoben
  assert.equal(k.jetzt(15), 'a3');
  k.weiter(16);
  assert.equal(belegt(k, 'a'), 180);
  for (let n = 0; n < 9 && k.jetzt(20) !== 'pause'; n++) k.weiter(20);
  assert.equal(k.weiter(50), 'a2', 'nachsehen');
  assert.equal(belegt(k, 'a'), 180);
});

test('Regel 8: anders heiß oder andere Art wartet, die Pause nennt den Grund; das Herausnehmen ist nie gesperrt', () => {
  for (const [grad, art, darf] of [[180, OU, false], [211, OU, true], [230, OU, true], [231, OU, false], [220, 'Umluft', false], [220, 'Grill', false]]) {
    const k = kunst('r8', { a: [heize(220), backe(220, 60), hand], b: [warte(15), heize(grad, art), backe(grad, 20, art), hand] });
    k.weiter(0); k.weiter(0); // a heizt, b wartet auf etwas anderes
    k.weiter(15); k.weiter(15);
    const { karte, pause, ablauf } = k.bild(16);
    if (darf) { assert.equal(karte.key, 'r8/b/s02', `${grad} ${art}`); continue; }
    assert.ok(pause, `${grad} ${art}`);
    assert.match(pause.satz, /^Der Ofen ist noch belegt\. Weiter in \*\*59:00\*\*\.$/);
    assert.equal(pause.ofen.text, `B: Ofen ${grad} °C${grad === 220 ? ` ${art}` : ''}. Der Ofen ist bis ca. 13:15 bei 220 °C${grad === 220 ? ` ${OU}` : ''} belegt (A).`);
    assert.equal(pause.ofen.ziel, null);
    assert.deepEqual(ablauf.kommt.filter((e) => e.amOfen).map((e) => e.key), ['r8/b/s02']);
    assert.equal(k.weiter(75), 'a3', 'erst herausnehmen');
    assert.equal(k.weiter(76), 'b2');
  }
});

test('Geteilter Ofen: Der zweite Teil findet ihn heiß vor, das Ablauf-Blatt nennt beide', () => {
  const k = kunst('teilen', { a: [heize(180), backe(180, 60), hand], b: [warte(15), heize(190, OU, { hinweis: 'Rost.' }), backe(190, 20), hand] });
  k.weiter(0); k.weiter(0);
  k.weiter(15); k.weiter(15); // a ist drin
  const { karte, haupt } = k.bild(16);
  assert.equal(karte.key, 'teilen/b/s02');
  assert.equal(karte.satz, 'Der Ofen läuft schon bei **180 °C**.');
  assert.deepEqual(karte.hinweise, ['Rost.']);
  assert.equal(karte.warnung, null);
  assert.equal(haupt.text, 'Weiter');
  assert.equal(k.weiter(16), 'b3');
  assert.equal(z.timer.length, 1, 'kein Timer fürs Vorheizen');
  assert.equal(k.bild(16).folge.find((e) => e.key === 'teilen/b/s02').satz, 'Der Ofen läuft schon bei 190 °C.');
  k.weiter(16);
  const zeile = k.bild(17).ablauf.ofen;
  assert.equal(zeile.titel, `Ofen: 180 °C ${OU}`);
  assert.deepEqual(zeile.zeilen.map((x) => [x.name, x.timer.zeit]), [['A', '58:00'], ['B', '19:00']]);
  assert.equal(zeile.geteilt, 'Zwei Teile teilen sich den Ofen.');
});

test('Regel 9: Ist der Ofen frei, kommt das Vorheizen vor allen Schritten ohne Timer', () => {
  const k = kunst('r9', { a: [hand, hand, warte(240)], b: [heize(180), backe(180, 20), hand] });
  assert.equal(k.jetzt(0), 'b1');
  const mitten = kunst('r9b', { a: [hand, hand, warte(300)], b: [hand, heize(180), backe(180, 20)] });
  assert.equal(mitten.jetzt(0), 'a1', 'Regel 1: Das Vorheizen ist noch nicht der nächste Schritt');
  const belegtVon = kunst('r9c', { c: [heize(100), backe(100, 300), hand], a: [hand, hand], b: [warte(15), heize(105), backe(105, 20)] });
  belegtVon.weiter(0); belegtVon.weiter(0); belegtVon.weiter(0); belegtVon.weiter(15);
  assert.equal(belegtVon.weiter(15), 'b2', 'Abgelaufenes geht vor');
  assert.equal(belegtVon.bild(15).karte.schritt.ofen, 'laeuft');
});

test('Abkühlen: nach einem viel heißeren Ofen wird die Vorheiz-Karte zur Abkühl-Karte, mit demselben Timer', () => {
  const teile = { a: [heize(220), backe(220, 100), hand], b: [{ ...heize(90), text: `Ofen auf **90 °C** ${OU} vorheizen, Rost mittig.` }, backe(90, 60), hand] };
  const bis = (k, m) => { k.weiter(0); k.weiter(15); k.weiter(15); k.weiter(115); return k.weiter(m); };
  const k = kunst('kalt', teile);
  bis(k, 116);
  const { karte, haupt, gesamt, rest } = k.bild(116);
  assert.equal(karte.satz, 'Ofen auf **90 °C** stellen und die Tür offen lassen, ca. **15 Minuten**. Rost mittig.');
  assert.deepEqual(karte.hinweise, ['**Fertig, wenn** das Ofenthermometer höchstens 100 °C zeigt.']);
  assert.equal(haupt.text, '15 Min. starten');
  assert.equal(gesamt, 6);
  assert.equal(rest.minuten, 75);
  k.weiter(116);
  assert.equal(z.timer[0].dauer, 15);
  assert.equal(k.weiter(131), 'b2');
  assert.deepEqual(k.bild(131).karte.hinweise, ['**Fertig, wenn** es braun ist.'], 'das Vorheizen ist abgehakt');
  assert.deepEqual(k.bild(131).neben.map((x) => x.art), ['laenger']);
  assert.match(k.bild(131).folge.find((e) => e.key === 'kalt/b/s01').satz, /Tür offen lassen/, 'auch erledigt heißt sie noch so');

  const spaet = kunst('spaet', teile);
  bis(spaet, 116);
  assert.match(spaet.bild(146).karte.satz, /Tür offen/, 'nach 30 Minuten noch');
  assert.match(spaet.bild(147).karte.satz, /vorheizen/, 'danach nicht mehr');
  const knapp = kunst('knapp', { a: teile.a, b: [heize(170), backe(170, 60)] });
  bis(knapp, 116);
  assert.match(knapp.bild(116).karte.satz, /vorheizen/, '50 °C Abstand sind nicht mehr als 50');
});

test('Kann der Vorheiz-Schritt mehr als vorheizen, bleibt sein Satz, und ein Hinweis sagt, wie der Ofen steht', () => {
  const k = kunst('mehr', { a: [heize(220), backe(220, 100), hand], b: [warte(40, { text: `Ofen auf **80 °C** ${OU} vorheizen und den Bräter hineinstellen.`, fertig: 'das Schmalz weich ist', ...ofen(80) }), hand] });
  k.weiter(0); k.weiter(15); k.weiter(15); k.weiter(115); k.weiter(116);
  const { karte, haupt } = k.bild(116);
  assert.match(karte.satz, /hineinstellen/);
  assert.deepEqual(karte.hinweise, ['Der Ofen ist noch heiß: Tür offen lassen, bis er höchstens 90 °C hat.', '**Fertig, wenn** das Schmalz weich ist.']);
  assert.equal(haupt.text, '40 Min. starten');
});

test('Blockade: Läuft nichts mehr, wird der Ofen-Schritt mit der längsten restlichen Wartezeit frei und warnt', () => {
  // A hält den Ofen und braucht zum Weitermachen B und C; die brauchen den Ofen anders.
  const k = kunst('block', { a: [heize(220), hand], n: [backe(220, 1)], b: [heize(180), backe(180, 20)], c: [heize(160), backe(160, 90)] });
  z.kochen = { 'block~1': { anlass: { art: 'gericht', rezept: 'block' }, teile: ['block/a', 'block/n', 'block/b', 'block/c'], fertig: ['block/a/s01', 'block/n/s01'], begonnen: START, um: START } };
  k.r.bausteine[0].schritte.push({ id: 's09', text: 'a9', waehrend: null, timer: null, ...ofen(220) });
  k.r.bausteine[0].braucht = ['b', 'c'];
  const { karte } = k.bild(1);
  assert.equal(karte.key, 'block/c/s01');
  assert.equal(karte.warnung, 'Der Ofen ist noch belegt (A, 220 °C). Erst umstellen, wenn er leer ist.');
  assert.match(karte.satz, /Tür offen lassen/, '60 °C heißer');
});

test('Warnung und Grund bleiben auch bei langen Namen unter 90 Zeichen', () => {
  const schritt = { b: { name: 'Brust und Anrichten dazu' }, geraet: { grad: 90, art: OU } };
  for (const gericht of [undefined, 'Gans mit rosa Brust und Jus']) for (const wann of ['bis ca. 16:10', 'bis morgen ca. 9:10', null]) {
    for (const [grad, art] of [[220, OU], [90, 'Umluft'], [0, 'aus']]) {
      const x = { b: { name: 'Confierte Keulen vom Vortag' }, gericht, grad, art };
      for (const text of [belegtWarnung(schritt, x), belegtGrund(schritt, x, wann)]) assert.ok(text.length <= 90, `${text.length}: ${text}`);
    }
  }
});

test('Ein abgeschalteter Ofen, in dem etwas auskühlt, ist für jede Temperatur gesperrt', () => {
  const k = kunst('aus', { a: [heize(175), backe(175, 30), warte(60, { text: 'Bei geöffneter Ofentür auskühlen lassen.', ...ofen(0, 'aus') })], b: [warte(45), heize(175), backe(175, 20)] });
  k.weiter(0); k.weiter(0); k.weiter(15); k.weiter(15);
  for (let n = 0; n < 9 && k.jetzt(45) !== 'a3'; n++) k.weiter(45);
  k.weiter(45);
  const b = k.bild(46);
  assert.equal(b.pause?.ofen.text, 'B: Ofen 175 °C. Der Ofen ist bis ca. 13:45 zum Auskühlen belegt (A).');
  assert.equal(b.ablauf.ofen.titel, 'Ofen: aus');
});

// ---------- andere Vorgänge und wartende Teile ----------

const JUS = { jus: [heize(220), backe(220, 45), hand] };
const CONFIT = { confit: [heize(90), backe(90, 180), hand] };
/** Die Jus ist in Minute 15 im Ofen, bis Minute 60; das Confit gehört zu einem anderen Gericht. */
function zwei(teile = CONFIT, jus = JUS) {
  const a = kunst('gans', jus);
  a.weiter(0); a.weiter(15); a.weiter(15);
  return [a, kunst('ente', teile, { dazu: true })];
}

test('Anderer Vorgang mit laufendem Ofen-Timer: Pause mit Uhrzeit, Gericht und Teil und dem Weg dorthin', () => {
  const [a, b] = zwei();
  const { pause, haupt } = b.bild(20);
  assert.equal(pause.satz, 'Der Ofen ist noch belegt. Weiter gegen **13:00**.');
  assert.equal(pause.uhrBis, null, 'kein Countdown: Er ist geschätzt');
  assert.equal(pause.ofen.text, 'CONFIT: Ofen 90 °C. GANS (JUS) hält den Ofen bis ca. 13:00 bei 220 °C.');
  assert.deepEqual([pause.ofen.ziel.name, pause.ofen.ziel.stelle, pause.ofen.ziel.vorgang], ['GANS', 'Pause', Object.keys(z.kochen).find((x) => x.startsWith('gans'))]);
  assert.equal(pause.dann, null);
  assert.equal(pause.b.id, 'confit', 'auch ohne eigenen Timer hat die Pause einen Teil');
  oeffneVorgang(b.r, b.r.bausteine, um(20));
  z.kochen[Object.keys(z.kochen).find((x) => x.startsWith('ente'))].fertig.push('ente/confit/s00');
  assert.equal(laufAngabe(b.r, um(20))?.titel, 'Läuft: CONFIT');
  assert.ok(laeuftGerade(um(20)).vorgaenge.some((v) => v.stelle === 'Pause · CONFIT'));
  assert.equal(haupt.text, 'Jetzt schon weiter');
  b.tu('schonWeiter', 20);
  assert.equal(b.bild(20).karte.warnung, 'Der Ofen ist noch belegt (GANS: JUS, 220 °C). Erst umstellen, wenn er leer ist.');
  // Drüben herausgenommen: Hier kühlt er ab, ohne Warnung.
  a.weiter(60);
  fertigGekocht(a.r, a.r.bausteine, um(61));
  assert.deepEqual(z.ofen, { grad: 220, art: OU, um: um(61) });
  assert.equal(b.bild(62).karte.warnung, null);
  assert.match(b.bild(62).karte.satz, /Tür offen lassen/);
});

test('Anderer Vorgang, Timer abgelaufen und nie herausgenommen: Der Schritt wird frei, die Karte warnt', () => {
  const [, b] = zwei();
  const { karte } = b.bild(61);
  assert.equal(karte.key, 'ente/confit/s01');
  assert.match(karte.warnung, /^Der Ofen ist noch belegt \(GANS: JUS, 220 °C\)/);
});

test('Ein 24-Stunden-Timer nebenan hält nichts auf, auch nicht, wenn der Ofen dort nur noch nicht geräumt ist', () => {
  const [, b] = zwei(CONFIT, { ...JUS, beize: [warte(1440), hand] });
  for (const s of Object.values(z.kochen)) s.fertig.push('gans/beize/s01');
  z.timer.push({ id: 'gans/beize/s01', vorgang: Object.keys(z.kochen)[0], ende: um(1440), dauer: 1440 });
  assert.ok(b.bild(20).pause, 'der Ofen-Timer läuft');
  assert.ok(b.bild(61).karte.warnung, 'nur noch der lange läuft');
});

test('Läuft im eigenen Kochen noch etwas, nennt die Pause den abgelaufenen Teil nebenan und führt hin', () => {
  const [, b] = zwei({ ...CONFIT, teig: [warte(200), hand] });
  assert.equal(b.jetzt(20), 'teig1');
  b.weiter(20);
  assert.equal(b.bild(21).pause.ofen.ziel.name, 'GANS');
  const { pause } = b.bild(70);
  assert.equal(pause.ofen.text, 'CONFIT: Ofen 90 °C. GANS (JUS) hält den Ofen noch bei 220 °C.');
  assert.match(pause.satz, /^Der Ofen ist noch belegt/);
});

test('Wartender Teil im Ofen: Er belegt ihn bis „Erledigt", die Pause führt zu seinem Timer', () => {
  const a = kunst('brot', { laib: [heize(220), backe(220, 45)] });
  a.weiter(0); a.weiter(15); a.weiter(15);
  fertigGekocht(a.r, a.r.bausteine, um(16));
  assert.deepEqual(Object.keys(z.kochen), []);
  const b = kunst('ente', { ...CONFIT, teig: [warte(200), hand] }, { dazu: true });
  b.weiter(16);
  const { ziel, text } = b.bild(17).pause.ofen;
  assert.match(text, /^CONFIT: Ofen 90 °C\. BROT \(LAIB\) hält den Ofen bis ca\. 13:00/);
  assert.deepEqual([ziel.vorgang, ziel.timer], [null, 'brot/laib/s02']);
  assert.ok(b.bild(70).pause, 'abgelaufen gibt nicht frei');
  erledigeWartenden(a.r, a.r.bausteine[0], um(71));
  assert.equal(z.ofen.grad, 220);
  assert.ok(b.bild(71).pause?.bereit);
  assert.equal(b.weiter(71), 'confit1');
});

test('Liegengebliebenes und abgehakte Teile zählen nicht', () => {
  const [, b] = zwei();
  const TAG = 24 * 60;
  assert.ok(b.bild(61).karte.warnung);
  assert.equal(b.bild(61 + TAG).karte.warnung, null, 'liegt seit einem Tag');
  const [a2, b2] = zwei();
  hakeAb(a2.r, 'jus', true);
  assert.equal(b2.bild(20).karte.warnung, null);
});

test('Das Ende rechnet bei Spannen mit dem oberen Wert, auch wenn der Timer schon läuft; verlängert nicht', () => {
  const k = kunst('spanne', { a: [warte(60, { timerBis: 90 }), hand] });
  assert.equal(k.bild(0).rest.minuten, 90);
  assert.equal(k.bild(0).haupt.text, '60 Min. starten');
  k.weiter(0);
  assert.equal(k.bild(30).rest.minuten, 60);
  assert.equal(k.bild(60).rest.minuten, 5, 'nachgesehen wird jetzt');
});

test('Der Ofen-Zustand im Stand ist entbehrlich: Ohne ihn und ohne das Feld am Vorgang geht alles weiter', () => {
  const k = kunst('alt', { a: [heize(220), backe(220, 100), hand], b: [heize(90), backe(90, 60)] });
  k.weiter(0); k.weiter(15); k.weiter(15); k.weiter(115); k.weiter(116); k.weiter(116);
  delete z.ofen;
  for (const s of Object.values(z.kochen)) { assert.deepEqual(s.ofen, { 'alt/b/s01': 'kuehlt' }); delete s.ofen; }
  assert.equal(k.weiter(131), 'b2');
  z.ofen = {};
});

// ---------- alle Rezepte ----------

const ordner = new URL('../../rezepte/', import.meta.url);
const alle = readdirSync(ordner).filter((x) => x.endsWith('.json')).map((x) => JSON.parse(readFileSync(new URL(x, ordner), 'utf8')));

test('Alle Rezepte mit allen Teilen: bis zum Ende, und kein Ofen-Schritt beginnt bei anders belegtem Ofen', () => {
  const zurueck = new Set();
  const gewarnt = new Set();
  for (const r of alle) for (const je of [0, 4, 9]) {
    leere();
    daten.rezepte = [r];
    let jetzt = START;
    const getan = [];
    for (let n = 0; ; n++) {
      assert.ok(n < 1000, `${r.id}: kein Ende`);
      const b = f.kochBild(r, r.bausteine, jetzt);
      if (b.ablauf.kommt.some((e) => e.amOfen)) zurueck.add(r.id);
      if (b.karte?.warnung) gewarnt.add(`${b.karte.key}: ${b.karte.warnung}`);
      if (b.karte && !b.karte.nachsehen) getan.push(b.karte.key);
      for (const text of [b.karte?.satz, b.pause?.satz]) if (text) assert.ok(text.replaceAll('**', '').length <= 160, text);
      for (const text of [b.karte?.warnung, b.karte?.schritt.lage, b.pause?.ofen?.text]) if (text) assert.ok(text.length <= 90, text);
      if (b.haupt.art === 'fertig') break;
      if (b.pause && !b.pause.bereit) { jetzt = b.pause.weiterUm; continue; }
      assert.ok(f.weiter(r, r.bausteine, jetzt), `${r.id}: hängt`);
      jetzt += je * MIN;
    }
    assert.equal(new Set(getan).size, kochSchritte(r, r.bausteine).length, r.id);
  }
  assert.deepEqual([...gewarnt], [], 'Blockade: jedes Rezept hier ansehen');
  assert.deepEqual([...zurueck], ['gans-mit-rosa-brust-confierten'], 'Regel 8 greift');
});

test('Jeder Vorheiz-Satz lässt sich anpassen: ersetzt oder mit Hinweis, nie länger als eine Karte', async () => {
  const { angepasst } = await import('../js/modell/ofen.js');
  let ersetzt = 0;
  let n = 0;
  for (const s of alle.flatMap((r) => r.bausteine).flatMap((b) => b.schritte).filter(istVorheizen)) for (const art of ['kuehlt', 'laeuft']) {
    const neu = angepasst(s, art);
    n++;
    if (neu.text !== s.text) ersetzt++; else assert.ok(neu.lage.length <= 90);
    assert.ok(neu.text.replaceAll('**', '').length <= 160 && !/undefined|null/.test(neu.text), neu.text);
    if (/hineinstellen|mindestens/.test(s.text)) assert.equal(neu.text, s.text);
  }
  assert.ok(ersetzt > n * 0.6, `${ersetzt} von ${n}`);
});
