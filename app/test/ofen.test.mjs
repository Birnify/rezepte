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
const { ordneKochstand } = await import('../js/modell/lebenslauf.js');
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
  assert.deepEqual(k.bild(131).neben.map((x) => x.art), ['laenger', 'ohneTimer']);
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
  assert.deepEqual(z.ofen, { grad: 220, art: OU, um: um(61), gestellt: { grad: 220, art: OU, teil: 'gans/jus', um: um(15) } });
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

test('Restzeit und Ende rechnen bei Spannen mit dem Timer; das späteste Ende gibt es im Modell daneben', () => {
  const k = kunst('spanne', { a: [warte(60, { timerBis: 90 }), hand] });
  assert.equal(k.bild(0).rest.minuten, 60);
  assert.equal(f.folgeDauer(k.r, k.r.bausteine, START).minuten, 60);
  const teile = [{ id: 'spanne/a', b: k.r.bausteine[0], schritte: kochSchritte(k.r, k.r.bausteine), braucht: [], erledigt: new Set(), warten: new Map(), offenBis: null }];
  assert.equal(Math.round((f.spaetestesEnde(teile, null, {}, START) - START) / MIN), 91);
  assert.equal(Math.round((f.vorausberechnung(teile, null, {}, START).ende - START) / MIN), 61);
  assert.equal(k.bild(0).haupt.text, '60 Min. starten');
  k.weiter(0);
  assert.equal(k.bild(30).rest.minuten, 30);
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

// ---------- vergessen und umgestellt ----------

const STUNDE = 60;
const TAGE = 24 * STUNDE;
/** Ein wartender Teil, dessen Ofen-Timer in Minute 60 abläuft und nie quittiert wird; daneben ein neues Kochen. */
function vergessen(letzter, neu, davor = [heize(220), backe(220, 45)]) {
  const a = kunst('brot', { laib: letzter ? [...davor, letzter] : davor });
  let m = 0;
  while (a.bild(m).haupt.art !== 'fertig') { const { pause } = a.bild(m); if (pause && !pause.bereit) m = (pause.weiterUm - START) / MIN; a.weiter(m); }
  fertigGekocht(a.r, a.r.bausteine, um(m));
  const ende = Math.max(...z.timer.map((t) => (t.ende - START) / MIN));
  return [a, kunst('ente', neu, { dazu: true }), ende];
}

test('Vergessener wartender Teil: Er belegt den Ofen bis 2 Stunden nach dem Ablauf, danach ist der Ofen frei', () => {
  const [, b, ende] = vergessen(null, CONFIT);
  assert.equal(ende, 60);
  assert.ok(b.bild(59).pause, 'läuft noch');
  const { karte } = b.bild(ende + STUNDE);
  assert.match(karte.warnung, /^Der Ofen ist noch belegt \(BROT: LAIB, 220 °C\)/);
  assert.match(karte.satz, /^Ofen auf \*\*90 °C\*\* Ober-\/Unterhitze vorheizen/, 'ob er noch heiß ist, weiß niemand');
  for (const spaeter of [3 * STUNDE, 2 * TAGE, 30 * TAGE]) {
    const bild = b.bild(ende + spaeter);
    assert.equal(bild.karte.warnung, null, `${spaeter}`);
    assert.match(bild.karte.satz, /vorheizen/);
    assert.equal(bild.ablauf.ofen, null);
  }
});

test('„Der Ofen läuft schon" sagt ein anderes Kochen nur bis 15 Minuten nach dem Ablauf; ebenso das Abkühlen', () => {
  const [, gleich, ende] = vergessen(null, { b: [heize(210), backe(210, 20)] });
  assert.match(gleich.bild(ende - 1).karte.satz, /^Der Ofen läuft schon bei \*\*220 °C/);
  assert.match(gleich.bild(ende + 15).karte.satz, /^Der Ofen läuft schon/);
  for (const m of [16, STUNDE, 3 * STUNDE, 2 * TAGE, 30 * TAGE]) assert.match(gleich.bild(ende + m).karte.satz, /vorheizen/, `${m}`);
  const [, kalt, e2] = vergessen(null, CONFIT);
  assert.match(kalt.bild(e2 + 15).karte.satz, /Tür offen lassen/);
  assert.match(kalt.bild(e2 + 16).karte.satz, /vorheizen/);
  const [brot, spaet, e3] = vergessen(null, CONFIT);
  erledigeWartenden(brot.r, brot.r.bausteine[0], um(e3 + STUNDE));
  assert.equal(z.ofen.um, um(e3 + 15), '„Erledigt" sagt nicht, wann der Ofen leer war');
  assert.match(spaet.bild(e3 + STUNDE).karte.satz, /vorheizen/);
});

test('Vergessenes Auskühlen im abgeschalteten Ofen: gesperrt bis 2 Stunden nach dem Timer', () => {
  const [, b, ende] = vergessen(warte(60, { text: 'Auskühlen lassen.', ...ofen(0, 'aus') }), CONFIT);
  assert.equal(ende, 120);
  assert.match(b.bild(ende + STUNDE).karte.warnung, /kühlt darin aus/);
  for (const m of [3 * STUNDE, 2 * TAGE, 30 * TAGE]) { assert.equal(b.bild(ende + m).karte.warnung, null); assert.match(b.bild(ende + m).karte.satz, /vorheizen/); }
});

test('Nur vorgeheizt und liegen gelassen: mit Timer 2 Stunden nach dem Ablauf, ohne Timer nach der letzten Handlung', () => {
  for (const [schritt, bis] of [[heize(220), 15 + 120], [{ text: 'Ofen auf **220 °C** vorheizen.', ...ofen(220) }, 120]]) {
    const a = kunst('gans', { jus: [schritt, hand, backe(220, 45)] });
    a.weiter(0);
    const b = kunst('ente', CONFIT, { dazu: true });
    assert.ok(b.bild(bis - 1).karte.warnung, `${bis}`);
    assert.equal(b.bild(bis + 1).karte.warnung, null);
    assert.match(b.bild(bis + 1).karte.satz, /vorheizen/);
  }
});

test('Der Grund einer Pause reicht nie über die Frist hinaus: Danach wird der Schritt von selbst frei', () => {
  const [, b, ende] = vergessen(null, { ...CONFIT, teig: [warte(600), hand] });
  b.weiter(ende);
  const { pause } = b.bild(ende + 5);
  assert.equal(pause.weiterUm, um(ende + 120));
  assert.notEqual(b.bild(ende + 5).ofenlage, b.bild(ende + 120).ofenlage);
  assert.equal(b.bild(ende + 5).ofenlage, b.bild(ende + 60).ofenlage);
  assert.ok(b.bild(ende + 120).pause.bereit);
});

test('Stand aus der Fassung vor Stufe 8 mit solchen Timern: nach dem Update richtig', () => {
  for (const vorgang of [null, 'brot~alt']) {
    const [, b, ende] = vergessen(null, CONFIT);
    delete z.ofen;
    z.timer[0].vorgang = vorgang;
    ordneKochstand(um(ende + 2 * TAGE));
    assert.equal(z.timer.length, 1, 'der wartende Teil bleibt');
    assert.equal(b.bild(ende + 2 * TAGE).karte.warnung, null);
    assert.match(b.bild(ende + 2 * TAGE).karte.satz, /vorheizen/);
    assert.ok(b.bild(ende + STUNDE).karte.warnung);
  }
  // Zwei Vorgänge, die auf dem alten Code beide vorgeheizt haben: Wer zuletzt gestellt hat, ist nicht bekannt; beide warnen.
  const a = kunst('gans', JUS);
  a.weiter(0);
  const b = kunst('ente', CONFIT, { dazu: true });
  b.tu('schonWeiter', 1); b.weiter(1);
  delete z.ofen;
  for (const s of Object.values(z.kochen)) delete s.ofen;
  const [ka] = Object.keys(z.kochen);
  z.kochen[ka].fertig = ['gans/jus/s01'];
  z.kochen[ka].jetzt = 'gans/jus/s02';
  b.weiter(17);
  delete z.ofen;
  assert.match(a.bild(17).karte.warnung, /ENTE/);
  assert.equal(b.jetzt(17), 'confit2');
  assert.match(b.bild(17).karte.warnung, /GANS/);
});

test('Umgestellt, bevor etwas im Ofen war: Der andere heizt neu vor, sein Timer endet, und vorher wartet er', () => {
  const a = kunst('gans', { jus: [heize(220), { waehrend: 'jus/s01' }, backe(220, 45), hand] });
  const b = kunst('ente', CONFIT, { dazu: true });
  f.beginneFolge(b.r, b.r.bausteine, um(0)); // die Vorheiz-Karte steht schon da
  a.weiter(0);
  assert.equal(a.jetzt(1), 'jus2');
  assert.match(b.bild(1).karte.warnung, /GANS/);
  b.weiter(1);
  assert.deepEqual(z.ofen.gestellt, { grad: 90, art: OU, teil: 'ente/confit', um: um(1) });
  assert.deepEqual(z.timer.map((t) => t.id), ['ente/confit/s01'], 'der Ofen wird keine 220 °C heiß');
  const bild = a.bild(2);
  assert.match(bild.pause.ofen.text, /^JUS: Ofen 220 °C\. ENTE \(CONFIT\) hält den Ofen/);
  assert.equal(bild.erledigt, 0);
  assert.equal(bild.gesamt, 4);
  assert.equal(b.weiter(16), 'confit2');
  assert.equal(b.bild(16).karte.warnung, null, 'sonst steht nichts im Ofen');
  b.weiter(16);
  a.tu('schonWeiter', 17);
  assert.equal(a.jetzt(17), 'jus1', 'nie gleich das Garen');
  assert.match(a.bild(17).karte.warnung, /ENTE: CONFIT, 90 °C/);
  a.weiter(17); a.weiter(17);
  assert.equal(a.weiter(32), 'jus3');
  assert.match(a.bild(32).karte.warnung, /ENTE: CONFIT, 90 °C/, 'die Garkarte warnt auch nach dem eigenen Vorheizen');
});

test('Umgestellt, während etwas im Ofen steht: Beide Seiten warnen, und vor dem nächsten Garen wird neu vorgeheizt', () => {
  const a = kunst('kuchen', { boden: [heize(175), backe(175, 45), hand, backe(175, 15), hand] });
  a.weiter(0); a.weiter(15); a.weiter(15);
  const b = kunst('ente', CONFIT, { dazu: true });
  b.tu('schonWeiter', 20);
  assert.match(b.bild(20).karte.warnung, /KUCHEN/);
  b.weiter(20);
  assert.equal(b.weiter(35), 'confit2');
  assert.match(b.bild(35).karte.warnung, /KUCHEN: BODEN, 175 °C/);
  b.weiter(35);
  assert.equal(z.timer.length, 2, 'der Kuchen backt weiter');
  assert.equal(a.weiter(60), 'boden3');
  a.weiter(60);
  assert.equal(a.jetzt(60), 'pause');
  a.tu('schonWeiter', 60);
  assert.equal(a.jetzt(60), 'boden1', 'erst wieder auf 175 °C');
  assert.match(a.bild(60).karte.warnung, /ENTE: CONFIT, 90 °C/);
  a.weiter(60);
  assert.equal(a.weiter(75), 'boden4');
  assert.match(a.bild(75).karte.warnung, /ENTE: CONFIT, 90 °C/);
});

test('Im selben Kochen umgestellt: Die Folge plant das Vorheizen noch einmal ein, jeder Schritt behält eine Nummer', () => {
  const k = kunst('eins', { a: [heize(220), { waehrend: 'a/s01' }, backe(220, 60), hand], b: [heize(90), backe(90, 30), hand] });
  k.weiter(0);
  k.tu('jetztMachen', 1, 'eins/b/s01');
  assert.match(k.bild(1).karte.warnung, /\(A, 220 °C\)/);
  assert.equal(k.bild(1).folge.length, 7);
  assert.equal(new Set(k.bild(1).folge.map((e) => e.key)).size, 7);
  const vorher = k.bild(1).rest.minuten;
  k.weiter(1);
  assert.equal(k.bild(1).folge.length, 7);
  assert.ok(Math.abs(k.bild(1).rest.minuten - vorher) <= 5, 'die Dauer war schon eingerechnet');
  let m = 1;
  const getan = [];
  for (let n = 0; n < 40 && k.bild(m).haupt.art !== 'fertig'; n++) {
    const { pause, karte } = k.bild(m);
    if (karte) { getan.push(karte.key); assert.equal(karte.warnung, null, karte.key); }
    if (pause && !pause.bereit) m = (pause.weiterUm - START) / MIN; else k.weiter(m);
  }
  assert.ok(getan.indexOf('eins/b/s03') < getan.indexOf('eins/a/s01'), 'a heizt neu vor, wenn b heraus ist');
  assert.ok(getan.indexOf('eins/a/s01') < getan.indexOf('eins/a/s03'));
});

test('Geteilter Ofen: Wer mitbenutzt, stellt ihn nicht um, solange der andere ihn braucht', () => {
  const GRILL = { text: 'Grill mit **250 °C** zuschalten.', timer: 2, frei: false, ...ofen(250, 'Grill') };
  const a = kunst('lasagne', { form: [heize(180), backe(180, 30), GRILL, hand] });
  a.weiter(0); a.weiter(15); a.weiter(15);
  const b = kunst('zupf', { kuchen: [heize(180), backe(180, 60), hand] }, { dazu: true });
  assert.match(b.bild(16).karte.satz, /^Der Ofen läuft schon/);
  b.weiter(16); b.weiter(16); // im Ofen bis Minute 76
  const { pause } = a.bild(50);
  assert.equal(pause.ofen.text, 'FORM: Ofen 250 °C. ZUPF (KUCHEN) hält den Ofen bis ca. 13:15 bei 180 °C.');
  assert.equal(pause.weiterUm, um(76));
  const { karte } = a.bild(92);
  assert.equal(karte ? karte.key : a.weiter(92) && a.bild(92).karte.key, 'lasagne/form/s03', 'Blockade: abgelaufen, aber nicht heraus');
  assert.match(a.bild(92).karte.warnung, /ZUPF: KUCHEN, 180 °C/);
  b.weiter(93); // herausgenommen
  fertigGekocht(b.r, b.r.bausteine, um(94));
  assert.equal(a.bild(94).karte.warnung, null);
  // Der Timer des Grills stellt den Ofen, auch bevor der Schritt getan ist.
  a.tu('starteSchrittTimer', 94, 'lasagne/form/s03');
  assert.deepEqual([z.ofen.gestellt.grad, z.ofen.gestellt.art], [250, 'Grill']);
});

test('Zwei Kochen stellen sich den Ofen nicht endlos gegenseitig um: Wer vorgeheizt hat, bekommt 30 Minuten zum Einschieben', () => {
  const OHNE = { text: 'Ofen auf **130 °C** Ober-/Unterhitze vorheizen.', ...ofen(130) }; // ohne eigenen Timer
  const a = kunst('creme', { c: [warte(40), { ...OHNE, waehrend: 'c/s01' }, hand, backe(130, 30), hand] });
  const b = kunst('gemuese', { g: [heize(200, 'Umluft'), backe(200, 15, 'Umluft'), hand] }, { dazu: true });
  a.weiter(0); a.weiter(1);
  assert.equal(b.bild(2).pause.weiterUm, um(32), 'die 30 Minuten Garzeit, die dort noch kommen');
  assert.equal(b.bild(30).karte, null);
  assert.ok(b.bild(31).karte.warnung, 'dort tut sich nichts: frei, mit Warnung');
  assert.ok(abwechselnd(a, b, 2) <= 3);
});

/** Beide im Wechsel zu Ende kochen, wer etwas tun kann; `erst`: wer bei Gleichstand vorgeht. Liefert die Zahl der Warnungen. */
function abwechselnd(erst, dann, ab) {
  let m = ab;
  let warnungen = 0;
  const offen = [erst, dann];
  for (let n = 0; offen.length; n++) {
    assert.ok(n < 100, 'kein Ende');
    const k = offen.find((x) => { const { pause } = x.bild(m); return !pause || pause.bereit; });
    if (!k) { m = Math.min(...offen.map((x) => (x.bild(m).pause.weiterUm - START) / MIN)); continue; }
    warnungen += k.bild(m).karte?.warnung ? 1 : 0;
    offen.splice(offen.indexOf(k), 1);
    if (k.bild(m).haupt.art === 'fertig') fertigGekocht(k.r, k.r.bausteine, um(m)); else { k.weiter(m); offen.push(k); }
    m += 0.5;
  }
  return warnungen;
}

test('Zwei Garzeiten, dazwischen stellt nebenan jemand um: Auch das zweite Vorheizen gilt als belegt, beide werden fertig', () => {
  const zwei = (grad, art) => [heize(grad, art), backe(grad, 15, art), hand, backe(grad, 10, art), hand];
  const a = kunst('gemuese', { g: zwei(200, 'Umluft') });
  const b = kunst('schenkel', { s: zwei(200) }, { dazu: true });
  a.weiter(0); a.weiter(15); a.weiter(15); a.weiter(30); a.weiter(30); // gegart und gewendet
  b.tu('schonWeiter', 31); b.weiter(31);
  assert.equal(a.jetzt(32), 'pause');
  a.tu('schonWeiter', 32);
  a.weiter(32); // noch einmal vorheizen, bis Minute 47
  assert.equal(b.bild(33).pause.weiterUm, um(57), 'der zweite Vorheiz-Timer und die 10 Minuten danach');
  assert.ok(abwechselnd(a, b, 33) <= 6);
});

test('Neu vorgeheizt, während vom Garen danach noch ein abgelaufener Timer liegt: Es zählt das neue Vorheizen', () => {
  const zwei = (grad) => [heize(grad), backe(grad, 20), backe(grad, 30), hand];
  const a = kunst('demi', { d: zwei(220) });
  a.weiter(0); a.weiter(15); a.weiter(15); // die erste Garzeit läuft bis Minute 35
  const b = kunst('lasagne', { l: zwei(180) }, { dazu: true });
  b.tu('schonWeiter', 200); b.weiter(200); // drei Stunden später stellt nebenan jemand um
  assert.equal(a.jetzt(260), 'pause');
  a.tu('schonWeiter', 260);
  assert.equal(a.jetzt(260), 'd1', 'das Vorheizen ist wieder offen');
  a.weiter(260);
  assert.equal(z.timer.find((x) => x.id === 'demi/d/s01').ende, um(275));
  assert.ok(z.timer.some((x) => x.id === 'demi/d/s02' && x.ende < um(260)), 'der alte Timer liegt noch da');
  const { zeilen } = a.bild(261).ablauf.ofen;
  assert.deepEqual([zeilen[0].was, zeilen[0].timer.id], ['heizt vor', 'demi/d/s01'], 'nicht „abgelaufen"');
  assert.ok(b.bild(261).pause, 'der Ofen ist nicht frei');
});

test('Zwei Gerichte mit liegen gelassenen Ofen-Timern öffnen sich das Vorheizen nicht endlos gegenseitig', () => {
  const zwei = (grad) => [heize(grad), backe(grad, 20), backe(grad, 30), hand];
  const a = kunst('demi', { d: zwei(220) });
  a.weiter(0); a.weiter(15); a.weiter(15);
  const b = kunst('baeckchen', { k: zwei(150) }, { dazu: true });
  b.tu('schonWeiter', 200); b.weiter(200); b.weiter(215); b.weiter(215);
  let geheizt = 0;
  const zaehle = (k) => { const { weiter } = k; k.weiter = (m) => { geheizt += /1$/.test(k.jetzt(m)) ? 1 : 0; return weiter(m); }; };
  [a, b].forEach(zaehle);
  assert.ok(abwechselnd(a, b, 300) <= 6);
  assert.equal(geheizt, 2, 'jeder noch einmal, keines wird umsonst angefangen');
});

test('Folgen im anderen Kochen noch Ofen-Schritte, nennt die Pause nur deren Ende, nicht das des laufenden Timers', () => {
  const a = kunst('kuchen', { k: [heize(175), backe(175, 45), hand, backe(175, 75), hand] });
  a.weiter(0); a.weiter(15); a.weiter(15); // bis Minute 60, danach noch 75 Minuten
  const b = kunst('gans', { keulen: [heize(90), backe(90, 180), hand] }, { dazu: true });
  for (const m of [16, 59, 70]) {
    const { pause } = b.bild(m);
    const [, weiter] = /gegen \*\*(\d+:\d\d)\*\*/.exec(pause.satz);
    const [, bis] = /bis ca\. (\d+:\d\d)/.exec(pause.ofen.text);
    assert.equal(weiter, bis, `Minute ${m}`);
  }
  assert.match(b.bild(16).pause.satz, /14:15/, 'der laufende Timer und die 75 Minuten danach');
  assert.ok(b.bild(91).karte.warnung, '30 Minuten nach dem Ablauf ist dort niemand mehr: frei, mit Warnung');
});

test('Endet ein Teil im Ofen und ist der inzwischen verstellt, geht das Nachsehen trotzdem', () => {
  const a = kunst('brot', { laib: [heize(220), backe(220, 45)] });
  a.weiter(0); a.weiter(15); a.weiter(15);
  const b = kunst('ente', CONFIT, { dazu: true });
  b.tu('schonWeiter', 20); b.weiter(20); b.weiter(35); b.weiter(35);
  assert.ok(a.bild(50).pause);
  assert.ok(a.bild(61).pause.bereit);
  a.weiter(61);
  assert.equal(a.bild(61).karte.nachsehen, true);
  assert.equal(a.bild(61).karte.warnung, null);
});

test('Unbrauchbares in `ofen` stört nicht', () => {
  const k = kunst('kaputt', { a: [heize(180), backe(180, 20), hand] });
  for (const x of [null, 5, 'x', { gestellt: 5 }, { grad: 'a', gestellt: { grad: 'x' } }, { gestellt: { grad: 250, art: 'Grill', um: 1 } }]) {
    z.ofen = x;
    z.kochen = {}; z.timer = [];
    assert.equal(k.weiter(0), 'pause');
    assert.equal(z.ofen.gestellt.grad, 180);
  }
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
    // Karten zum Tellerwärmen behalten ihren Satz und bekommen den Hinweis; für die Quote zählen nur echte Vorheiz-Karten.
    if (!/Teller/.test(s.text)) n++;
    if (neu.text !== s.text) ersetzt++; else assert.ok(neu.lage.length <= 90);
    assert.ok(neu.text.replaceAll('**', '').length <= 160 && !/undefined|null/.test(neu.text), neu.text);
    if (/hineinstellen|mindestens/.test(s.text)) assert.equal(neu.text, s.text);
  }
  assert.ok(ersetzt > n * 0.6, `${ersetzt} von ${n}`);
});

test('Dauer beim Bereitstellen und im Kochmodus: Spannen zählen mit dem Timer', async () => {
  const { timerBis } = await import('../js/modell/schrittangaben.js');
  for (const [id, stunden] of [['gans-mit-rosa', 32.5], ['pizza-margherita', 32], ['pulled-pork', 22], ['apfelrotkohl', 14]]) {
    const r = structuredClone(alle.find((x) => x.id.startsWith(id)));
    for (const s of r.bausteine.flatMap((b) => b.schritte)) { const bis = timerBis(s); if (bis) s.timerBis = bis; }
    leere();
    daten.rezepte = [r];
    assert.ok(Math.abs(f.folgeDauer(r, r.bausteine, START).minuten - stunden * 60) <= 30, id);
    if (id !== 'gans-mit-rosa') continue;
    // Über die Pökelpause hinweg bleibt das Ende, wo es war.
    let jetzt = START;
    let vorher = null;
    for (let n = 0; n < 30; n++) {
      const b = f.kochBild(r, r.bausteine, jetzt);
      const { fertigUm } = f.folgeDauer(r, r.bausteine, jetzt);
      if (vorher) assert.ok(Math.abs(fertigUm - vorher) < 90 * MIN, `${n}: ${(fertigUm - vorher) / MIN} Minuten Sprung`);
      vorher = fertigUm;
      if (b.pause && !b.pause.bereit) jetzt = b.pause.weiterUm; else f.weiter(r, r.bausteine, jetzt);
    }
  }
});

test('Baguette: Der Ofen gehört vom Vorheizen bis zum letzten Backen durchgehend dem Teil', () => {
  const r = alle.find((x) => x.id.startsWith('weizenbaguette'));
  const b = r.bausteine.find((x) => x.id === 'backen');
  const schritte = kochSchritte(r, [b]);
  const stand = (id) => {
    const bis = schritte.findIndex((s) => s.id === id);
    return belegungVon({ id: teilKey(r, b), b, schritte, erledigt: new Set(schritte.slice(0, bis + 1).map((s) => s.key)), warten: new Map(), offenBis: null });
  };
  assert.equal(stand('s04'), null);
  for (const id of ['s05', 's16', 's17', 's18', 's19', 's20']) assert.equal(stand(id)?.grad, 250, id);
  assert.deepEqual([stand('s16').heizt, stand('s17').heizt], [true, false], 'ab dann stehen die Baguettes darin');
  assert.equal(stand('s21').grad, 230);
});
