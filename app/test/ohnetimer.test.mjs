// „Ohne Timer weiter": Die Wartezeit zählt still mit. Sie läutet nie und steht in keiner Uhr; der Teil kommt trotzdem erst, wenn sie um ist.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const { z, speichern } = await import('../js/modell/stand.js');
const f = await import('../js/modell/kochfolge.js');
const t = await import('../js/modell/timer.js');
const a = await import('../js/modell/abschluss.js');
const { laeuftGerade } = await import('../js/modell/laeuftgerade.js');
const { untereZeile } = await import('../js/modell/unterezeile.js');
const { wartetAngabe } = await import('../js/modell/kochen.js');
const { wartenderTeil } = await import('../js/modell/lebenslauf.js');
const { erstLesen } = await import('../js/modell/gesehen.js');
const { kartenAktion } = await import('../js/modell/kochfuss.js');
const { istVorgang } = await import('../js/modell/stand.js');
const sicherung = await import('../js/modell/sicherung.js');
const { alsPaketText, liesPaket, uebernimm } = await import('../js/modell/uebergabe.js');
const { packe, entpacke } = await import('../js/dienste/packen.js');

const MIN = 60000;
const STD = 60 * MIN;
const T = new Date(2027, 0, 12, 12).getTime();
const schritt = (id, extra = {}) => ({ id, text: `Schritt ${id}.`, timer: null, ...extra });
const kuehl = (id, timer = 240) => schritt(id, { text: '4 Stunden in den **Kühlschrank** stellen.', timer, frei: true, fertig: 'die Creme fest ist' });
const teil = (id, name, schritte) => ({ id, name, zutaten: [], schritte });
const creme = teil('creme', 'Schokoladencreme', [schritt('s01'), kuehl('s02'), schritt('s03')]);
const ananas = teil('ananas', 'Ananas', [schritt('s01'), schritt('s02', { timer: 6, frei: false })]);
const rezeptAus = (...bausteine) => ({ id: 'gla', titel: 'Glasierte Ananas', kategorie: 'Dessert', portionen: 2, bausteine });

let r;
function neu(...bausteine) {
  Object.assign(z, { kochen: {}, timer: [], plan: [], erledigt: {}, bereit: {}, portionen: {}, auslaufend: {}, ofen: {} });
  r = rezeptAus(...bausteine);
  daten.rezepte = [r];
  f.beginneFolge(r, r.bausteine, T);
}
const bild = (um) => f.kochBild(r, r.bausteine, um);
const stand = () => structuredClone({ kochen: z.kochen, timer: z.timer, ofen: z.ofen });
const s = () => Object.values(z.kochen)[0];
const texte = (b) => b.neben.map((n) => n.text);
const tu = (name, um, ...x) => assert.ok(f[name](r, r.bausteine, ...x, um), `${name} geht nicht`);
/** Bis zur Karte des Warteschritts. */
function bisKuehlen(...bausteine) { neu(...bausteine); tu('weiter', T); assert.equal(bild(T).karte.key, 'gla/creme/s02'); }

test('Jeder offene Warteschritt bietet „Ohne Timer weiter" neben „<Dauer> starten"; Dabeibleib-Schritte nicht', () => {
  bisKuehlen(creme, ananas);
  const b = bild(T);
  assert.deepEqual([b.haupt.text, b.neben], ['4 Std. starten', [{ art: 'ohneTimer', text: 'Ohne Timer weiter' }]]);
  assert.ok(erstLesen('ohneTimer'), 'erst nach „Rest lesen", wie das Starten');
  tu('ohneTimer', T);
  tu('weiter', T);
  assert.equal(bild(T).karte.key, 'gla/ananas/s02');
  assert.ok(!bild(T).neben.some((n) => n.art === 'ohneTimer'));
  assert.equal(f.ohneTimer(r, r.bausteine, T), false);
});

test('Der Schritt ist getan, der andere Teil dran; keine Uhr, kein Läuten, kein wacher Bildschirm, auch nach Ablauf nicht', () => {
  bisKuehlen(creme, ananas);
  tu('ohneTimer', T);
  assert.deepEqual(z.timer, [{ id: 'gla/creme/s02', vorgang: Object.keys(z.kochen)[0], ende: T + 4 * STD, dauer: 240, ohne: true, still: true }]);
  const b = bild(T + MIN);
  assert.equal(b.karte.key, 'gla/ananas/s01');
  assert.deepEqual([b.leisten, b.kapseln, b.timerZeile], [[], [], null]);
  for (const um of [T + MIN, T + 5 * STD]) {
    assert.deepEqual([t.timerListe(), t.laeutet(um), t.timerAktiv(um), t.sollWachBleiben(false, um), t.abgelaufeneIds(um), t.hatTimer(), laeuftGerade(um).timer], [[], false, false, false, [], false, []]);
    const zeile = untereZeile({ tonGesperrt: true }, um);
    assert.deepEqual([zeile.art, zeile.timer], ['kochen', null]);
  }
  assert.ok(b.rest.minuten >= 235, '„Fertig gegen" rechnet sie ein');
});

test('„Rückgängig" auf der nächsten Karte stellt alles genau her, auch frühere Timer des Teils und den Ofen', () => {
  const heizen = schritt('s02', { text: 'Ofen auf **200 °C** Umluft vorheizen.', timer: 12, frei: true, geraet: { art: 'Umluft', grad: 200 } });
  neu(teil('creme', 'Schokoladencreme', [schritt('s01', { timer: 8, frei: false }), heizen, schritt('s03')]), ananas);
  tu('starteSchrittTimer', T, 'gla/creme/s01');
  tu('weiter', T + MIN);
  const vorher = stand();
  tu('ohneTimer', T + 2 * MIN);
  const { wechsel } = bild(T + 2 * MIN).karte;
  assert.match(wechsel.grund, /Schokoladencreme.*ohne Timer/);
  assert.match(wechsel.grund, /lief noch 6:00/, 'kein laufender Timer verschwindet stumm');
  assert.ok(istVorgang(s()));
  tu('zuruecknehmen', T + 3 * MIN);
  const { um: _, ...jetzt } = s();
  const { um: __, ...damals } = Object.values(vorher.kochen)[0];
  assert.deepEqual([jetzt, z.timer, z.ofen], [damals, vorher.timer, vorher.ofen]);
});

test('Pause ohne Uhr: Teil, Zustand, „ohne Timer", Fertig-Zeichen, rechts „Schon fertig · weiter", darüber hell „Für heute beenden"', () => {
  bisKuehlen(creme);
  tu('ohneTimer', T);
  const b = bild(T + MIN);
  assert.equal(b.art, 'pause');
  const { pause } = b;
  assert.equal(pause.uhrBis, null);
  assert.doesNotMatch(pause.satz, /\d/);
  const [x] = pause.laeuft;
  assert.deepEqual([x.ohne, x.titel, x.mitZeit], [true, 'Schokoladencreme · im Kühlschrank · ohne Timer', false]);
  assert.match(x.hinweise.join().replaceAll('**', ''), /Fertig, wenn die Creme fest ist/);
  assert.deepEqual([texte(b), b.haupt], [['Für heute beenden'], { art: 'schonFertig', key: 'gla/creme/s02', text: 'Schon fertig · weiter', kurz: 'Schon fertig', dunkel: false }]);
  assert.deepEqual([pause.offenLassen, pause.wecker, pause.laeutetUm], [false, null, null]);
  tu('schonFertig', T + MIN, 'gla/creme/s02');
  assert.equal(bild(T + MIN).karte.key, 'gla/creme/s03');
  assert.doesNotMatch(bild(T + MIN).karte.wechsel.grund, /Timer/);
  tu('zuruecknehmen', T + 2 * MIN);
  assert.deepEqual([bild(T + 2 * MIN).art, z.timer[0].ohne, z.timer[0].ende], ['pause', true, T + 4 * STD]);
});

test('Ist die gedachte Zeit um, geht es einfach weiter: kein „abgelaufen", kein Rot, kein Läuten', () => {
  bisKuehlen(creme);
  tu('ohneTimer', T);
  const vor = bild(T + 4 * STD - 1).ofenlage;
  const b = bild(T + 4 * STD);
  assert.notEqual(b.ofenlage, vor, 'der Kochmodus zeichnet sich von selbst neu');
  assert.deepEqual([b.pause.bereit, b.leisten, b.haupt.art], [true, [], 'weiter']);
  assert.match(b.pause.satz, /Jetzt weiter mit Schokoladencreme/);
  tu('weiter', T + 4 * STD);
  const { karte, leisten } = bild(T + 4 * STD);
  assert.deepEqual([karte.key, leisten], ['gla/creme/s03', []]);
  assert.doesNotMatch(JSON.stringify([karte.wechsel, bild(T + 4 * STD).ablauf]), /abgelaufen"?:true|ist abgelaufen/);
  tu('laenger', T + 4 * STD);
  assert.deepEqual([z.timer[0].ohne, z.timer[0].still], [undefined, undefined], '„5 Min. länger" ist ein richtiger Timer');
});

test('Auf der Karte des Schritts: „Schon fertig · weiter" und „<Dauer> starten", das ab jetzt zählt', () => {
  bisKuehlen(creme, ananas);
  tu('ohneTimer', T);
  tu('ansehen', T + STD, 'gla/creme/s02');
  const b = bild(T + STD);
  assert.deepEqual([b.neben.map((n) => n.art), b.karte.timer.zustand, b.karte.timer.zeit], [['schonFertig', 'timerStarten'], 'ohne', null]);
  assert.equal(b.neben[1].text, '4 Std. starten');
  tu('starteSchrittTimer', T + STD, 'gla/creme/s02');
  assert.deepEqual(z.timer.map((x) => [x.ende, x.ohne, x.still]), [[T + 5 * STD, undefined, undefined]]);
  assert.equal(bild(T + STD).karte.timer.zustand, 'laeuft');
});

test('Eine Wartezeit ohne Timer hält keinen Schritt auf, bei dem man dabeibleibt', () => {
  bisKuehlen(teil('creme', 'Creme', [schritt('s01'), kuehl('s02', 5), schritt('s03')]), teil('ananas', 'Ananas', [schritt('s01', { timer: 10, frei: false })]));
  tu('ohneTimer', T);
  assert.equal(bild(T + MIN).karte.key, 'gla/ananas/s01', 'keine Pause ohne Uhr vor einer Uhr, die niemand kennt');
});

test('`waehrend`-Schritt und `braucht`: Es wird geplant wie mit Timer', () => {
  const folge = (handlung) => {
    neu(teil('creme', 'Creme', [schritt('s01'), kuehl('s02', 30), schritt('s03')]),
      { ...teil('guss', 'Guss', [schritt('s01', { waehrend: 'creme/s02' }), schritt('s02')]), braucht: ['creme'] });
    const keys = [];
    let um = T;
    for (let i = 0; i < 40 && bild(um).haupt.dunkel !== undefined; i += 1) {
      const b = bild(um);
      if (b.pause && !b.pause.bereit) { um += MIN; continue; }
      if (b.karte) keys.push([b.karte.key, um]);
      if (b.haupt.art === 'fertig') break;
      tu(b.haupt.art === 'starten' ? handlung : 'weiter', um);
    }
    return keys;
  };
  const mit = folge('weiter');
  assert.deepEqual(folge('ohneTimer'), mit);
  assert.equal(new Set(mit.map(([key]) => key)).size, 5);
});

test('„Fertig" in der Pause: offen im Plan, weiterkochen geht; „Rückgängig" genau', () => {
  bisKuehlen(creme, ananas);
  z.plan = [{ rezept: 'gla', datum: '2027-01-13', zeit: '20:00', tage: {} }];
  tu('ohneTimer', T);
  tu('weiter', T);
  tu('weiter', T + 6 * MIN);
  const um = T + 7 * MIN;
  assert.deepEqual([bild(um).art, texte(bild(um))], ['pause', ['Für heute beenden']]);
  const vorher = stand();
  const { text, ausDemPlan, rueckgaengig } = a.fertigGekocht(r, r.bausteine, um);
  assert.match(text, /Ananas erledigt.*Schokoladencreme ruht/);
  assert.deepEqual([ausDemPlan, z.erledigt.gla, z.plan.length, z.timer.length], [false, { ananas: true }, 1, 1]);
  assert.equal(f.kochBild(r, r.bausteine, T + 5 * STD).pause.bereit, true, 'weiterkochen');
  assert.ok(rueckgaengig());
  assert.deepEqual([stand(), z.erledigt.gla?.ananas ?? false], [vorher, false]);
});

test('Wartezeit am Ende des Teils: „Fertig" lässt ihn offen im Plan, ohne Uhr und ohne Rot; außerhalb des Plans bleibt nichts zurück', () => {
  const ende = teil('creme', 'Schokoladencreme', [schritt('s01'), kuehl('s02')]);
  for (const imPlan of [true, false]) {
    bisKuehlen(ende);
    if (imPlan) z.plan = [{ rezept: 'gla', datum: '2027-01-13', zeit: '20:00', tage: {} }];
    tu('ohneTimer', T);
    assert.deepEqual(texte(bild(T)), ['Für heute beenden']);
    const vorher = stand();
    const { text, rueckgaengig } = a.fertigGekocht(r, r.bausteine, T);
    assert.deepEqual(z.kochen, {});
    if (imPlan) {
      assert.match(text, /Schokoladencreme ruht/);
      const w = wartenderTeil(r, ende);
      assert.match(wartetAngabe(w, T).text, /^wartet · fertig gegen/);
      assert.deepEqual(wartetAngabe(w, T + 5 * STD), { text: 'wartet · nachsehen, ob fertig', um: false });
      assert.deepEqual([laeuftGerade(T + 5 * STD).timer, untereZeile({}, T + 5 * STD)], [[], null]);
      assert.equal(a.setzeHaken(r, 'creme', true, T).text, null, 'kein „Timer beendet", es gab keinen');
      a.setzeHaken(r, 'creme', false, T);
    } else assert.deepEqual(z.timer, []);
    if (!imPlan) { assert.ok(rueckgaengig()); assert.deepEqual(stand(), vorher); }
  }
});

test('Ein laufender Timer daneben: „Fertig" gibt es noch nicht', () => {
  bisKuehlen(creme, teil('ananas', 'Ananas', [kuehl('s01', 30), schritt('s02')]));
  tu('ohneTimer', T);
  tu('weiter', T);
  const b = bild(T + MIN);
  assert.deepEqual([b.art, b.haupt.art], ['pause', 'schonWeiter']);
  assert.match(b.pause.satz, /Weiter in \*\*29:00\*\*/);
  assert.deepEqual(b.pause.laeuft.map((x) => [x.b.id, x.mitZeit]), [['ananas', true], ['creme', false]]);
});

test('Vorheizen ohne Timer: nach der gedachten Zeit ist der Ofen heiß, und Garen darf hinein', () => {
  const ofen = { art: 'Umluft', grad: 200 };
  neu(teil('creme', 'Kuchen', [schritt('s01', { text: 'Ofen auf **200 °C** Umluft vorheizen.', timer: 12, frei: true, geraet: ofen }), schritt('s02', { text: 'Backen.', timer: 20, frei: true, geraet: ofen }), schritt('s03')]));
  tu('ohneTimer', T);
  assert.equal(bild(T + MIN).ablauf.ofen.zeilen[0].was, 'heizt vor · ohne Timer');
  assert.equal(bild(T + 13 * MIN).ablauf.ofen.zeilen[0].was, 'heiß');
  tu('weiter', T + 13 * MIN);
  assert.equal(bild(T + 13 * MIN).karte.key, 'gla/creme/s02');
});

test('Hängt das Vorheizen an einer Wartezeit ohne Timer, läutet auch die Pause davor nicht', () => {
  const ofen = { art: 'Umluft', grad: 200 };
  neu(teil('creme', 'Kuchen', [schritt('s01'), kuehl('s02', 60), schritt('s03', { text: 'Ofen auf **200 °C** Umluft vorheizen.', timer: 12, frei: true, geraet: ofen, waehrend: 'creme/s02' }), schritt('s04', { text: 'Backen.', timer: 20, frei: true, geraet: ofen })]));
  tu('weiter', T);
  tu('ohneTimer', T);
  const b = bild(T + MIN);
  assert.equal(b.art, 'pause');
  assert.deepEqual([z.timer.map((x) => x.id), b.pause.uhrBis], [['gla/creme/s02'], null]);
  assert.doesNotMatch(b.pause.satz, /\d/);
});

test('Muss anderes zuerst kommen, bleibt der Knopf erreichbar: nach „Noch nicht fertig" in der Karte', () => {
  const zwei = teil('creme', 'Creme', [schritt('s01'), kuehl('s02', 30), kuehl('s03', 60), schritt('s04')]);
  bisKuehlen(zwei);
  tu('weiter', T);
  tu('weiter', T + 31 * MIN);
  const { fuss, karte } = kartenAktion(bild(T + 31 * MIN).neben);
  assert.deepEqual([fuss.art, karte.map((x) => x.art)], ['laenger', ['ohneTimer']]);
});

test('Eine ältere Fassung liest den Stand: Ohne das Kennzeichen läutet nichts, höchstens steht eine Uhr da', () => {
  bisKuehlen(creme, ananas);
  tu('ohneTimer', T);
  for (const x of z.timer) delete x.ohne;
  s().ruecknahme = { art: s().ruecknahme.art, key: s().ruecknahme.key, stand: s().ruecknahme.stand, timer: s().ruecknahme.timer };
  assert.equal(t.laeutet(T + 5 * STD), false);
  assert.equal(bild(T + MIN).kapseln.length, 1);
  assert.ok(f.zuruecknehmen(r, r.bausteine, T + MIN));
  speichern();
});

test('Sicherung und Übergabe: Die Wartezeit bleibt eine ohne Timer und zählt nicht als Timer', async () => {
  for (const weg of ['sicherung', 'uebergabe']) {
    bisKuehlen(creme, ananas);
    tu('ohneTimer', T);
    assert.deepEqual([sicherung.standUebersicht(z, T).timer, sicherung.standUebersicht(z, T + 5 * STD).abgelaufen], [0, 0]);
    const vorher = structuredClone(z.timer);
    const datei = sicherung.alsSicherung(T).text;
    const paket = `1${await packe(alsPaketText([], T))}`;
    Object.assign(z, { kochen: {}, timer: [] });
    if (weg === 'sicherung') {
      const gelesen = sicherung.liesSicherung(datei, T);
      assert.deepEqual([gelesen.verloren, gelesen.stand.timer], [false, vorher]);
      assert.equal(Object.values(gelesen.stand.kochen)[0].ruecknahme.art, 'ohne');
      assert.equal(sicherung.ladeSicherung(gelesen, T).art, 'geladen');
    } else assert.equal(uebernimm(await liesPaket(paket, entpacke, T), T).art, 'geladen');
    assert.deepEqual(z.timer, vorher, weg);
    assert.equal(t.laeutet(T + 5 * STD), false);
    assert.equal(bild(T + MIN).karte.key, 'gla/ananas/s01');
  }
});

test('„Fertig" in der Pause nennt nur, was wirklich ruht, nicht was noch gar nicht angefangen ist', () => {
  bisKuehlen(creme, { ...teil('anrichten', 'Anrichten', [schritt('s01')]), braucht: ['creme'] });
  z.plan = [{ rezept: 'gla', datum: null, zeit: null, tage: {} }];
  tu('ohneTimer', T);
  assert.deepEqual(texte(bild(T)), ['Für heute beenden']);
  assert.equal(a.fertigGekocht(r, r.bausteine, T).text, 'Schokoladencreme ruht');
  assert.equal(Object.keys(z.kochen).length, 1, 'der Vorgang bleibt zum Weiterkochen');
});

test('Vorheizen ohne Timer: Der Ofen heizt vor, nicht der Teil; heiß ist er nach der gedachten Zeit', () => {
  const geraet = { art: 'Umluft', grad: 200 };
  neu(teil('blech', 'Gemüse', [schritt('s01', { text: 'Ofen auf **200 °C** Umluft vorheizen.', timer: 12, frei: true, geraet }), schritt('s02', { text: 'Backen.', timer: 20, frei: true, geraet })]));
  tu('ohneTimer', T);
  const { pause } = bild(T);
  assert.deepEqual([pause.laeuft[0].titel, pause.wechsel.grund], ['Gemüse · Ofen heizt vor · ohne Timer', 'Gemüse: Ofen heizt vor, ohne Timer.']);
  assert.equal(bild(T + 13 * MIN).pause?.bereit ?? true, true);
});

test('Gart, kocht, backt oder heizt etwas ohne Timer, lässt sich das Kochen in der Pause nicht beenden', () => {
  const geraet = { art: 'Umluft', grad: 200 };
  const beendet = (b) => [b.haupt, ...b.neben].some((x) => x.art === 'fertig');
  const heiss = {
    dampf: schritt('s02', { text: 'Zugedeckt auf **Stufe 5** dämpfen.', timer: 45, frei: true }),
    topf: schritt('s02', { text: 'Zugedeckt köcheln lassen.', timer: 60, frei: true }),
    ofen: schritt('s02', { text: 'Backen.', timer: 45, frei: true, geraet }),
    heizt: schritt('s02', { text: 'Ofen auf **200 °C** Umluft vorheizen.', timer: 45, frei: true, geraet }),
    unklar: schritt('s02', { text: 'Stehen lassen.', timer: 45, frei: true }),
    kurz: schritt('s02', { text: 'Den Teig ruhen lassen.', timer: 45, frei: true })
  };
  for (const [was, warten] of Object.entries(heiss)) for (const danach of [[schritt('s03')], []]) {
    neu(teil('a', 'Mantu', [schritt('s01'), warten, ...danach]));
    tu('weiter', T);
    tu('ohneTimer', T);
    const b = bild(T);
    assert.deepEqual([b.art, beendet(b)], ['pause', false], was);
    assert.match(b.haupt.text + b.neben.map((x) => x.text).join(), /· weiter|schon weiter/, was);
    assert.equal(b.haupt.dunkel, false);
  }
  // Der Teig ruht sicher, aber daneben ist der Ofen noch an.
  neu(teil('blech', 'Blech', [heiss.heizt, schritt('s03', { text: 'Backen.', timer: 20, frei: true, geraet })]), creme);
  tu('ohneTimer', T);
  tu('weiter', T);
  tu('ohneTimer', T);
  assert.equal(beendet(bild(T)), false);
});

test('Geht es weiter, ehe die gedachte Zeit um ist, sagt die Karte, was vielleicht noch wartet', () => {
  const geraet = { art: 'Umluft', grad: 200 };
  const faelle = [
    [kuehl('s02'), 'Vielleicht noch im Kühlschrank.'],
    [schritt('s02', { text: 'Abkühlen lassen.', timer: 20, frei: true }), 'Kühlt vielleicht noch ab.'],
    [schritt('s02', { text: 'Ziehen lassen.', timer: 20, frei: true }), 'Zieht vielleicht noch.'],
    [schritt('s02', { text: 'Ofen auf **200 °C** Umluft vorheizen.', timer: 12, frei: true, geraet }), 'Der Ofen heizt vielleicht noch.'],
    [schritt('s02', { text: 'Wasser auf **Stufe 9** aufkochen.', timer: 12, frei: true, fertig: 'das Wasser kocht' }), 'Das Wasser kocht vielleicht noch nicht.']
  ];
  for (const [warten, grund] of faelle) {
    neu(teil('a', 'Teil', [schritt('s01'), warten, schritt('s03')]));
    tu('weiter', T);
    tu('ohneTimer', T);
    tu('schonWeiter', T + MIN);
    assert.equal(bild(T + MIN).karte.wechsel.grund, grund);
  }
});

test('Ist die gedachte Zeit um, sagt es die Pause, und das Bild gilt als geändert', () => {
  bisKuehlen(creme);
  tu('ohneTimer', T);
  const [vor, nach] = [bild(T + 4 * STD - 1000), bild(T + 4 * STD)];
  assert.deepEqual([nach.pause.satz, nach.pause.laeuft, texte(nach)], ['Die Wartezeit dürfte um sein. Jetzt weiter mit Schokoladencreme.', [], []]);
  assert.notEqual(vor.ofenlage, nach.ofenlage, 'der Takt zeichnet neu');
  assert.deepEqual([vor, nach].map((b) => b.ablauf.wartet[0].timer.ohneUm), [false, true]);
});

// Zwei Gerichte, ein Ofen: B stellt ihn um, damit ist das Vorheizen von A wieder offen.
const heize = (grad) => schritt('s01', { text: `Ofen auf **${grad} °C** Umluft vorheizen.`, timer: 15, frei: true, geraet: { art: 'Umluft', grad } });
const backe = (grad) => schritt('s02', { text: 'Backen.', timer: 30, frei: true, geraet: { art: 'Umluft', grad } });
function zweiGerichte() {
  neu(teil('fond', 'Fond', [heize(220), backe(220)]));
  const A = r;
  const B = { ...rezeptAus(teil('suppe', 'Suppe', [heize(180), backe(180)])), id: 'sup', titel: 'Suppe' };
  daten.rezepte = [A, B];
  for (const x of [A, B]) f.beginneFolge(x, x.bausteine, T);
  f.weiter(A, A.bausteine, T);
  const von = (x) => Object.values(z.kochen).find((k) => k.anlass.rezept === x.id);
  return { A, B, von };
}
const ohneRand = (x) => { const y = structuredClone(x); delete y.um; delete y.ruecknahme; return y; };

test('„Rückgängig" holt auch das Vorheizen eines anderen Gerichts zurück, das die Handlung wieder geöffnet hat', () => {
  const { A, B, von } = zweiGerichte();
  const [a0, timer, ofen] = [ohneRand(von(A)), structuredClone(z.timer), structuredClone(z.ofen)];
  const um = T + 2 * MIN;
  assert.ok(f.ohneTimer(B, B.bausteine, um));
  assert.deepEqual([von(A).fertig, z.timer.some((x) => x.id === 'gla/fond/s01')], [[], false], 'der Ofen steht jetzt auf 180 °C');
  assert.ok(istVorgang(von(B)));
  assert.ok(f.zuruecknehmen(B, B.bausteine, um + MIN));
  assert.deepEqual([ohneRand(von(A)), z.timer.filter((x) => x.vorgang === timer[0].vorgang), z.ofen], [a0, timer, ofen]);
});

test('Hat das andere Gericht seither etwas getan, überschreibt „Rückgängig" dort nichts', () => {
  const { A, B, von } = zweiGerichte();
  assert.ok(f.ohneTimer(B, B.bausteine, T + 2 * MIN));
  f.jetztMachen(A, A.bausteine, 'gla/fond/s01', T + 3 * MIN);
  f.weiter(A, A.bausteine, T + 3 * MIN); // heizt wieder auf 220 °C
  const [a1, timer, ofen] = [structuredClone(von(A)), z.timer.filter((x) => x.id.startsWith('gla/')), structuredClone(z.ofen)];
  assert.equal(timer.length, 1);
  f.zuruecknehmen(B, B.bausteine, T + 4 * MIN);
  assert.deepEqual([von(A), z.timer.filter((x) => x.id.startsWith('gla/')), z.ofen], [a1, timer, ofen]);
});

test('Zwei Ofenschritte im selben Kochvorgang: „Rückgängig" bleibt da und stellt beide wieder her', () => {
  neu(teil('fond', 'Fond', [heize(220), backe(220)]), teil('suppe', 'Suppe', [heize(180), backe(180)]));
  tu('weiter', T);
  tu('jetztMachen', T + MIN, 'gla/suppe/s01');
  const [vorher, timer, ofen] = [ohneRand(s()), structuredClone(z.timer), structuredClone(z.ofen)];
  tu('ohneTimer', T + 2 * MIN);
  assert.ok(!s().fertig.includes('gla/fond/s01'), 'wieder offen');
  assert.ok(s().ruecknahme);
  tu('zuruecknehmen', T + 3 * MIN);
  assert.deepEqual([ohneRand(s()), z.timer.filter((x) => !x.id.endsWith('/pause')), z.ofen], [vorher, timer.filter((x) => !x.id.endsWith('/pause')), ofen]);
});
