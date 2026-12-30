// Zwei Fenster, Format-Sperre, kaputter Stand: Was schreibt, was bricht ab, was bleibt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { speicher, mitIds } from './umgebung.mjs';
import { baueVerlauf } from './verlauf.mjs';
import { fenster } from './fenster.mjs';
import { Teil, meldungsKnopf, meldungsText } from './seite.mjs';

const PLATZ = 'rezepte.zustand';
const T = 1_000_000_000;
localStorage.removeItem = (k) => { delete speicher[k]; };

// Gerade so viel Seite, dass Bühne und Meldung laufen.
baueVerlauf('#/plan');
Object.assign(window, { scrollY: 0, scrollTo() {} });
const teile = new Map();
const horcher = {};
globalThis.document = {
  body: new Teil(), documentElement: new Teil(), visibilityState: 'visible',
  getElementById: (id) => { if (!teile.has(id)) teile.set(id, new Teil()); return teile.get(id); },
  createElement: () => new Teil(),
  addEventListener: (art, tun) => { (horcher[art] ||= []).push(tun); },
  querySelector: () => null, querySelectorAll: () => []
};

/** Rezept „r": Teil „a" mit zwei Handgriffen, danach 30 Minuten warten, danach Teil „b". */
const rezept = (id) => ({ id, titel: id, portionen: 2, bausteine: [
  { id: 'a', name: 'A', zutaten: [], schritte: mitIds([{ text: 'a1' }, { text: 'a2' }, { text: 'a3', timer: 30, frei: true }, { text: 'a4' }]) },
  { id: 'b', name: 'B', zutaten: [], schritte: mitIds([{ text: 'b1' }, { text: 'b2' }]) }
] });

let zaehler = 0;
/** Die alten Schrittnummern des Rezepts „r". */
const NUMMERN = { r: ['a/s01', 'a/s02', 'a/s03', 'a/s04', 'b/s01', 'b/s02'] };
/** Ein neues Fenster mit eigenem Stand auf dem gemeinsamen Speicher. `ohneDaten`: Die Rezepte sind nicht geladen. */
async function oeffne({ ohneDaten = false } = {}) {
  const name = `f${++zaehler}`;
  const m = (pfad) => fenster(name, pfad);
  const f = {
    stand: await m('modell/stand.js'), plan: await m('modell/plan.js'), folge: await m('modell/kochfolge.js'),
    timer: await m('modell/timer.js'), abschluss: await m('modell/abschluss.js'), zustand: await m('kern/zustand.js'),
    einstieg: await m('kern/einstieg.js'), umwandlung: await m('modell/umwandlung.js'), m
  };
  const { daten } = await m('modell/rezepte.js');
  if (ohneDaten) return f;
  Object.assign(daten, { rezepte: ['r', 'eins', 'zwei'].map(rezept), schrittnummern: NUMMERN });
  f.umwandlung.wandleAltenStand();
  f.r = daten.rezepte[0];
  f.gezeichnet = 0; f.gemeldet = 0; f.gesperrt = 0;
  f.einstieg.richteEinstiegEin({
    neuLesen: f.stand.neuLesen, zeichne: () => { f.gezeichnet++; }, melde: () => { f.gemeldet++; }, sperre: () => { f.gesperrt++; }
  });
  f.tippe = (tun) => f.einstieg.sicher(tun);
  return f;
}
const leeren = () => { for (const k of Object.keys(speicher)) delete speicher[k]; };
const gespeichert = () => JSON.parse(speicher[PLATZ]);

/** Ein Stand im Format 1, wie ihn die App bis Stufe 1 geschrieben hat. */
const vonFrueher = () => ({
  portionen: { r: 4 }, plan: [{ rezept: 'eins', datum: '2099-01-02', zeit: '19:00', tage: { a: '2099-01-01' } }],
  erledigt: { eins: { a: true } }, einkauf: { '*': { zukauf: {}, auswahl: { x: false } } }, bereit: { eins: { 'a:0': true } },
  kochen: { r: { 'a,b': { i: 3, um: Date.now(), fertig: [0, 1, 2], jetzt: 4, von: '#/plan' } } },
  timer: [{ id: 'r:2', rezept: 'r', baustein: 'a', nr: 2, liste: 'a,b', ende: Date.now() + 60000 }], fremdesFeld: 7
});

test('ein Stand von früher wird ohne Verlust übernommen: erst die Abschrift, dann das neue Format', async () => {
  leeren();
  const alt = vonFrueher();
  const text = JSON.stringify(alt);
  speicher[PLATZ] = text;
  const a = await oeffne();
  const { format, nr, kochen, timer, ...rest } = gespeichert();
  const { kochen: _, timer: __, ...restAlt } = alt;
  assert.deepEqual(rest, { ...restAlt, sicherung: {}, laeuten: {}, ofen: {}, vonMir: {}, auslaufend: {} });
  assert.equal(format, 2);
  assert.ok(nr >= 1);
  assert.equal(speicher[`${PLATZ}.v1`], text, 'die Abschrift ist Zeichen für Zeichen der alte Stand');
  assert.deepEqual(Object.values(kochen).map((s) => [s.fertig.length, s.jetzt, s.von]), [[3, 'r/b/s01', '#/plan']]);
  assert.deepEqual(timer, [{ id: 'r/a/s03', vorgang: Object.keys(kochen)[0], ende: alt.timer[0].ende, dauer: 30 }]);
  a.plan.inDenPlan('zwei');
  assert.deepEqual(gespeichert().plan.map((e) => e.rezept), ['eins', 'zwei']);
  assert.deepEqual(gespeichert().plan[0], alt.plan[0]);
  assert.ok(!Object.keys(speicher).some((k) => k.includes('defekt')));
});

test('ohne Rezeptdaten bleibt der alte Stand unverändert im Speicher, und nichts überschreibt ihn', async () => {
  leeren();
  const text = JSON.stringify(vonFrueher());
  speicher[PLATZ] = text;
  const a = await oeffne({ ohneDaten: true });
  assert.throws(() => a.stand.speichern(), /umgewandelt/);
  assert.deepEqual(speicher, { [PLATZ]: text });
  const b = await oeffne();
  assert.equal(gespeichert().format, 2, 'beim nächsten Start mit Daten klappt es');
  assert.equal(b.stand.z.plan.length, 1);
});

test('alte daten.json ohne Schrittnummern: ein Ladefehler, der alte Stand bleibt und wird beim nächsten Start umgewandelt', async () => {
  leeren();
  const text = JSON.stringify(vonFrueher());
  speicher[PLATZ] = text;
  const a = await oeffne({ ohneDaten: true });
  const { uebernimmDaten, daten } = await a.m('modell/rezepte.js');
  for (const schrittnummern of [undefined, null, {}]) {
    assert.throws(() => uebernimmDaten({ stand: 'x', rezepte: [rezept('r')], vorrat: [], schrittnummern }), /Schrittnummern fehlen/);
  }
  assert.deepEqual(daten.rezepte, []);
  assert.throws(() => a.umwandlung.wandleAltenStand(), /Schrittnummern fehlen/);
  assert.deepEqual(speicher, { [PLATZ]: text });
  uebernimmDaten({ stand: 'x', rezepte: [rezept('r')], schrittnummern: NUMMERN });
  a.umwandlung.wandleAltenStand();
  assert.equal(Object.keys(gespeichert().kochen).length, 1);
});

test('Format 2 wird nicht noch einmal umgewandelt; Lesen schreibt nichts', async () => {
  leeren();
  speicher[PLATZ] = JSON.stringify(vonFrueher());
  const a = await oeffne();
  const nachher = { ...speicher };
  const b = await oeffne();
  assert.deepEqual(speicher, nachher);
  assert.deepEqual(b.stand.z, a.stand.z);
});

test('zwei Fenster beim Umwandeln: Das zweite übernimmt den Stand des ersten', async () => {
  leeren();
  speicher[PLATZ] = JSON.stringify(vonFrueher());
  const b = await oeffne({ ohneDaten: true }); // hat noch den alten Stand gelesen
  const a = await oeffne();
  a.plan.inDenPlan('zwei');
  const vorher = speicher[PLATZ];
  Object.assign((await b.m('modell/rezepte.js')).daten, { rezepte: ['r', 'eins', 'zwei'].map(rezept), schrittnummern: NUMMERN });
  b.umwandlung.wandleAltenStand();
  assert.equal(speicher[PLATZ], vorher);
  assert.deepEqual(b.stand.z, a.stand.z);
});

test('ohne Platz für die Abschrift bleibt der alte Stand stehen; die App läuft mit dem umgewandelten weiter', async () => {
  leeren();
  const text = JSON.stringify(vonFrueher());
  speicher[PLATZ] = text;
  const { setItem } = localStorage;
  localStorage.setItem = () => { throw new Error('voll'); };
  try {
    const a = await oeffne();
    a.plan.inDenPlan('zwei');
    assert.deepEqual(speicher, { [PLATZ]: text });
    assert.equal(a.stand.z.plan.length, 2);
    localStorage.setItem = setItem;
    a.plan.inDenPlan('r');
    assert.equal(gespeichert().plan.length, 3);
    assert.equal(speicher[`${PLATZ}.v1`], text);
  } finally { localStorage.setItem = setItem; }
});

test('die Abschrift bleibt 30 Tage, eine zweite verdrängt die erste nicht', async () => {
  leeren();
  const eins = JSON.stringify(vonFrueher());
  const zwei = JSON.stringify({ plan: [] });
  speicher[PLATZ] = eins;
  const a = await oeffne();
  speicher[PLATZ] = zwei; // eine alte Fassung hat noch einmal geschrieben
  a.einstieg.schaueNach();
  assert.equal(gespeichert().format, 2, 'auch beim Nachsehen wird umgewandelt');
  assert.deepEqual([speicher[`${PLATZ}.v1`], speicher[`${PLATZ}.v1.2`]], [eins, zwei]);
  const TAG = 24 * 3600000;
  a.umwandlung.wandleAltenStand(Date.now() + 29 * TAG);
  assert.equal(speicher[`${PLATZ}.v1`], eins);
  a.umwandlung.wandleAltenStand(Date.now() + 31 * TAG);
  assert.deepEqual(Object.keys(speicher), [PLATZ]);
});

test('ein zweites Fenster mit altem Code sieht Format 2 und sperrt', async () => {
  leeren();
  speicher[PLATZ] = JSON.stringify(vonFrueher());
  const { oeffneSpeicher, Gesperrt } = await import('../js/kern/zustand.js');
  const alt = oeffneSpeicher(PLATZ, { format: 1, leer: { plan: [] }, schritte: [] });
  assert.equal(alt.gesperrt(), false);
  await oeffne();
  const nachher = speicher[PLATZ];
  assert.throws(() => alt.speichern(), Gesperrt);
  assert.throws(() => alt.neuLesen(), Gesperrt);
  assert.equal(speicher[PLATZ], nachher);
});

test('abwechselnd „Einplanen": beide Gerichte bleiben', async () => {
  leeren();
  const a = await oeffne();
  const b = await oeffne();
  a.tippe(() => a.plan.inDenPlan('eins'));
  b.tippe(() => b.plan.inDenPlan('zwei'));
  assert.deepEqual(gespeichert().plan.map((e) => e.rezept), ['eins'], 'der alte Tipp schreibt nichts');
  assert.deepEqual([b.gezeichnet, b.gemeldet], [1, 1]);
  assert.deepEqual(b.stand.z.plan.map((e) => e.rezept), ['eins'], 'b zeigt jetzt den neuen Stand');
  b.tippe(() => b.plan.inDenPlan('zwei'));
  assert.deepEqual(gespeichert().plan.map((e) => e.rezept), ['eins', 'zwei']);
  a.einstieg.schaueNach();
  assert.deepEqual(a.stand.z.plan.map((e) => e.rezept), ['eins', 'zwei']);
  assert.deepEqual([a.gezeichnet, a.gemeldet], [1, 0], 'neu lesen meldet nichts');
  a.einstieg.schaueNach();
  assert.equal(a.gezeichnet, 1, 'ohne Änderung wird nicht neu gezeichnet');
});

test('„Weiter" in A, dann in B ein „Weiter", das einen Timer startet: nichts davon wird geschrieben', async () => {
  leeren();
  const a = await oeffne();
  const teile = (f) => [f.r.bausteine[0]];
  a.folge.weiter(a.r, teile(a), T);
  a.folge.weiter(a.r, teile(a), T); // die Karte ist jetzt a3 mit 30 Minuten
  const b = await oeffne();
  assert.equal(b.folge.kochBild(b.r, teile(b), T).haupt.art, 'starten');
  a.folge.weiter(a.r, teile(a), T); // A startet den Timer und ist weiter
  a.timer.beendeTimer('r/a/s03');
  const vorher = speicher[PLATZ];
  b.tippe(() => b.folge.weiter(b.r, teile(b), T + 5000));
  assert.equal(speicher[PLATZ], vorher);
  assert.equal(b.gemeldet, 1);
  assert.deepEqual(b.stand.z, a.stand.z, 'auch im Speicher des Fensters ist nichts Halbes');
});

test('„Fertig" speichert mehrmals: auf veraltetem Stand geschieht nichts davon', async () => {
  leeren();
  const a = await oeffne();
  a.plan.inDenPlan('r');
  a.folge.weiter(a.r, a.r.bausteine, T);
  const b = await oeffne();
  a.plan.inDenPlan('eins');
  const vorher = speicher[PLATZ];
  b.tippe(() => b.abschluss.fertigGekocht(b.r, b.r.bausteine, T));
  assert.equal(speicher[PLATZ], vorher);
  assert.deepEqual(b.stand.z, a.stand.z);
});

test('auch eine Aktion, die wartet, bricht sauber ab; andere Fehler fliegen weiter', async () => {
  leeren();
  const a = await oeffne();
  const b = await oeffne();
  a.plan.inDenPlan('eins');
  await b.tippe(async () => { await null; b.plan.inDenPlan('zwei'); });
  assert.equal(b.gemeldet, 1);
  assert.deepEqual(gespeichert().plan.map((e) => e.rezept), ['eins']);
  assert.throws(() => b.tippe(() => { throw new TypeError('echt'); }), TypeError);
});

test('„Rückgängig" auf veraltetem Stand nimmt nichts zurück', async () => {
  for (const schonGelesen of [false, true]) {
    leeren();
    const a = await oeffne();
    const { mitRueckgaengig } = await a.m('ui/hinweis.js');
    const b = await oeffne();
    a.plan.inDenPlan('eins');
    const weg = a.plan.ausDemPlan('eins');
    mitRueckgaengig('Aus dem Plan genommen', () => weg.rueckgaengig());
    const knopf = meldungsKnopf(teile.get('meldung'));
    b.stand.neuLesen();
    b.plan.setzeTermin(['eins'], '2099-05-05', '18:00'); // B plant dasselbe Gericht neu
    if (schonGelesen) a.einstieg.schaueNach();
    knopf.horcher.click();
    assert.deepEqual(gespeichert().plan.map((e) => [e.rezept, e.datum]), [['eins', '2099-05-05']], `schonGelesen: ${schonGelesen}`);
    assert.equal(a.gemeldet, 1);
    assert.deepEqual(a.stand.z, b.stand.z);
  }
});

test('Timer-Takt auf veraltetem Stand: der neue Stand gilt, ohne Meldung', async (t) => {
  leeren();
  let schlag;
  t.mock.method(globalThis, 'setInterval', (tun) => { schlag = tun; });
  const a = await oeffne();
  a.timer.starteTimer({ key: 'r/a/s03', timer: 30 }, 'r~1');
  // Ein abgelaufener Timer, dessen Teil es nicht gibt: Der Takt räumt ihn beim Start weg und speichert dabei.
  a.stand.z.timer.push({ id: 'r/weg/s01', vorgang: 'weg~1', ende: 1 });
  a.stand.speichern();
  const b = await oeffne();
  a.timer.beendeTimer('r/a/s03');
  const vorher = speicher[PLATZ];
  const { takt } = await b.m('ansichten/teile/timer.js');
  takt(() => { b.timer.beendeTimer('r/weg/s01'); });
  assert.equal(speicher[PLATZ], vorher);
  assert.deepEqual(b.stand.z, a.stand.z);
  assert.equal(b.gemeldet, 0);
  // Im laufenden Takt: Der Timer läuft ab, und das Neuzeichnen will speichern, während A schon weiter ist.
  b.stand.z.timer = [{ id: 'r/a/s03', vorgang: 'r~1', still: true, ende: Date.now() + 60 }];
  b.stand.speichern();
  await new Promise((fertig) => { setTimeout(fertig, 80); });
  a.stand.neuLesen();
  a.plan.inDenPlan('eins');
  const danach = speicher[PLATZ];
  schlag();
  assert.equal(speicher[PLATZ], danach);
  assert.deepEqual(b.stand.z, a.stand.z);
  assert.equal(b.gemeldet, 0);
});

test('Bühne: Betreten auf veraltetem Stand wird mit dem neuen wiederholt, eine Aktion meldet sich', async () => {
  leeren();
  const a = await oeffne();
  const b = await oeffne();
  const buehne = await b.m('kern/buehne.js');
  const { richteRoutenEin } = await b.m('kern/router.js');
  let betreten = 0;
  const seite = {
    bereich: 'plan',
    betreten: () => { betreten++; b.plan.inDenPlan('zwei'); },
    zeichne: () => ({ html: b.stand.z.plan.map((e) => e.rezept).join() }),
    aktionen: { tu: () => { b.plan.ausDemPlan('eins'); return true; } }
  };
  richteRoutenEin({ routen: new Map(), standard: [seite, []], bereiche: [{ id: 'plan', adresse: '#/plan' }] });
  b.einstieg.richteEinstiegEin({ zeichne: buehne.neuZeichnen });
  buehne.verteileEreignisse();
  a.plan.inDenPlan('eins');
  buehne.starteBuehne();
  assert.equal(teile.get('ansicht').innerHTML, 'eins,zwei');
  assert.deepEqual([betreten, b.gemeldet], [2, 0]);
  a.stand.neuLesen();
  a.plan.setzeTermin(['eins'], '2099-05-05', '18:00');
  const knopf = { dataset: { aktion: 'tu' }, closest: (w) => (w === '[data-aktion]' ? knopf : null) };
  teile.get('blatt').contains = () => false;
  horcher.click.forEach((tun) => tun({ target: knopf }));
  await new Promise((fertig) => { setTimeout(fertig, 5); });
  assert.equal(b.gemeldet, 1);
  assert.deepEqual(gespeichert().plan.map((e) => e.rezept), ['eins', 'zwei']);
});

test('Wischen und Balken laufen durch denselben Einstieg', async () => {
  leeren();
  globalThis.matchMedia = () => ({ matches: true });
  const a = await oeffne();
  a.plan.inDenPlan('eins');
  const b = await oeffne();
  a.plan.inDenPlan('zwei');
  const zeile = new Teil();
  const huelle = Object.assign(new Teil(), { offsetWidth: 300, setPointerCapture() {}, querySelector: () => zeile });
  const { wischbar } = await b.m('ui/wischen.js');
  wischbar(huelle, () => b.plan.ausDemPlan('eins'));
  huelle.horcher.pointerdown({ isPrimary: true, button: 0, clientX: 300, clientY: 0, pointerId: 1 });
  huelle.horcher.pointermove({ clientX: 100, clientY: 0, pointerId: 1 });
  huelle.horcher.pointerup({ clientX: 100, clientY: 0, pointerId: 1 });
  assert.deepEqual([gespeichert().plan.length, b.gemeldet], [2, 1]);

  a.plan.setzeTermin(['zwei'], '2099-05-05', '18:00');
  const balken = Object.assign(new Teil(), { closest: () => null });
  teile.set('fortschritt', balken);
  const { balkenZiehen } = await b.m('ansichten/teile/kochbalken.js');
  balkenZiehen([1, 2, 3], { aktuell: () => 0, text: String, beiAbbruch() {}, beiSprung: () => b.folge.ansehen(b.r, b.r.bausteine, 'r/a/s02', T) });
  const vorher = speicher[PLATZ];
  balken.horcher.keydown({ key: 'ArrowRight' });
  assert.equal(speicher[PLATZ], vorher);
});

test('hat eine alte Fassung ohne Nummer geschrieben oder jemand zurückgesetzt, wird auch das nicht überschrieben', async () => {
  leeren();
  const a = await oeffne();
  a.plan.inDenPlan('eins');
  speicher[PLATZ] = JSON.stringify({ plan: [{ rezept: 'zwei', datum: null, zeit: '19:00', tage: {} }] });
  a.tippe(() => a.plan.inDenPlan('r'));
  assert.deepEqual(a.stand.z.plan.map((e) => e.rezept), ['zwei']);
  a.tippe(() => a.plan.inDenPlan('r'));
  delete speicher[PLATZ];
  a.tippe(() => a.plan.inDenPlan('eins'));
  assert.equal(speicher[PLATZ], undefined);
  assert.deepEqual(a.stand.z.plan, []);
});

test('Format-Sperre: ein neueres Format wird weder überschrieben noch beiseitegelegt', async () => {
  leeren();
  const a = await oeffne();
  a.plan.inDenPlan('eins');
  const neuer = JSON.stringify({ format: 3, nr: 50, plan: 'ganz anders' });
  speicher[PLATZ] = neuer;
  a.tippe(() => a.plan.inDenPlan('zwei'));
  assert.deepEqual([a.gesperrt, a.gemeldet, a.gezeichnet], [1, 0, 0]);
  a.einstieg.schaueNach();
  assert.equal(a.gesperrt, 2);
  const b = await oeffne(); // schon beim Start zu neu
  assert.equal(b.stand.gesperrt(), true);
  b.tippe(() => b.plan.inDenPlan('zwei'));
  assert.equal(b.gesperrt, 1);
  assert.deepEqual(speicher, { [PLATZ]: neuer });
});

test('kaputter Stand: beiseitegelegt, leer gestartet, einmal gemeldet; früher Beiseitegelegtes bleibt', async () => {
  leeren();
  const kaputt = [
    'kein json', '[]', '{"plan":[null]}', '{"plan":[{"datum":"x"}]}', '{"plan":{}}', '{"portionen":7}', '{"einkauf":7}', '{"erledigt":{"a":null}}',
    '{"format":2,"plan":[null],"kochen":{}}'
  ];
  for (const text of kaputt) {
    speicher[PLATZ] = text;
    const a = await oeffne();
    assert.deepEqual(a.stand.z.plan, [], text);
    assert.deepEqual([a.stand.beschaedigt(), a.stand.beschaedigt()], ['aufgehoben', null], text);
    a.plan.inDenPlan('eins');
    assert.equal(gespeichert().plan.length, 1);
  }
  assert.deepEqual(Object.keys(speicher).filter((k) => k.includes('defekt')).map((k) => speicher[k]), kaputt);
  assert.equal(speicher[`${PLATZ}.defekt`], kaputt[0]);
  leeren();
  assert.equal((await oeffne()).stand.beschaedigt(), null, 'leer ist nicht beschädigt');
});

test('falsch gebaute Kochstände und Timer kosten nur sich selbst: Plan, Portionen und Einkauf bleiben', async () => {
  const rest = { portionen: { r: 4 }, plan: [{ rezept: 'r', datum: null, zeit: '19:00', tage: {} }], einkauf: { '*': { zukauf: {}, auswahl: { x: true } } } };
  const gut = { anlass: { art: 'gericht', rezept: 'r' }, teile: ['r/a'], fertig: ['r/a/s01'], um: Date.now(), begonnen: 1 };
  const timer = { id: 'r/a/s03', vorgang: 'r~1', ende: Date.now() + 60000 };
  const faelle = [
    // Ein Fenster mit Code vor Stufe 1 schreibt ohne Format-Sperre in den neuen Stand.
    [{ format: 2, kochen: { 'r~1': gut, r: { 'a,b': { i: 1, um: 5, fertig: [0] } } }, timer: [timer, { id: 'r:2', rezept: 'r', baustein: 'a', nr: 2, ende: 9 }] }, ['r~1'], 1],
    [{ format: 2, kochen: { 'r~1': gut, 'r~2': null, 'r~3': { teile: [], fertig: [] } }, timer: [null, timer, { id: 'r/a/s01' }] }, ['r~1'], 1],
    [{ format: 2, kochen: [], timer: 7, bereit: { r: 1 } }, [], 0],
    [{ kochen: { r: { a: null } }, timer: [{ id: 'a' }] }, [], 0],
    [{ kochen: { r: 5, eins: null }, timer: {} }, [], 0]
  ];
  for (const [stand, vorgaenge, zahl] of faelle) {
    leeren();
    speicher[PLATZ] = JSON.stringify({ ...rest, ...stand });
    const a = await oeffne();
    const text = JSON.stringify(stand);
    for (const feld of Object.keys(rest)) assert.deepEqual(a.stand.z[feld], rest[feld], text);
    assert.deepEqual([Object.keys(a.stand.z.kochen), a.stand.z.timer.length], [vorgaenge, zahl], text);
    assert.equal(a.stand.beschaedigt(), null, text);
    a.umwandlung.gleicheRezepteAb();
    assert.match(a.umwandlung.kochstandMeldung(), /^Laufendes Kochen konnte nicht/, text);
    assert.equal(a.umwandlung.kochstandMeldung(), null);
    assert.ok(!Object.keys(speicher).some((k) => k.includes('defekt')));
    const b = await oeffne(); // bereinigt gespeichert: beim nächsten Start ist Ruhe
    b.umwandlung.gleicheRezepteAb();
    assert.equal(b.umwandlung.kochstandMeldung(), null, text);
  }
});

test('beim Start: falsch gebaute Einkaufslisten gehen still, ein Plan-Eintrag ohne Tage bekommt sie', async () => {
  const gut = { zukauf: { jus: true }, auswahl: { 'salz|': false } };
  for (const format of [1, 2]) {
    leeren();
    speicher[PLATZ] = JSON.stringify({
      format, plan: [{ rezept: 'r', datum: '2099-01-02', zeit: '19:00' }, { rezept: 'eins', datum: null, tage: null }, { rezept: 'zwei', datum: null, tage: { a: '2099-01-01' } }],
      einkauf: { r: gut, a: null, b: {}, c: { zukauf: {} }, d: { zukauf: {}, auswahl: null }, e: { zukauf: 7, auswahl: {} }, f: [] }
    });
    const a = await oeffne();
    assert.equal(a.stand.beschaedigt(), null);
    assert.deepEqual(a.stand.z.plan.map((e) => e.tage), [{}, {}, { a: '2099-01-01' }]);
    assert.deepEqual(a.stand.z.einkauf, { r: gut });
    a.umwandlung.gleicheRezepteAb();
    assert.equal(a.umwandlung.kochstandMeldung(), null, 'das Kochen ist nicht betroffen');
  }
});

test('ein Vorgang mit falschem Feld wird verworfen und gemeldet; fehlende und leere Felder sind in Ordnung', async () => {
  const kopf = { anlass: { art: 'gericht', rezept: 'r' }, teile: ['r/a'], fertig: ['r/a/s01'] };
  const timer = { id: 'r/a/s02', vorgang: 'r~1', ende: 5 };
  const voll = {
    ...kopf, jetzt: 'r/a/s02', ansicht: { karte: 'r/a/s01', ab: 0 }, verlauf: ['r/a/s01'], vorher: 'r/a', unterbrochen: 'r/a', ausPause: true, erschienen: ['r/a/s02'],
    platz: { key: 'r/a/s01', stelle: 0 }, nurTimer: true, ruecknahme: { key: 'r/a/s02', stand: { ...kopf, vorher: null }, timer }, merke: 'r~2', von: '#/plan',
    bekannt: ['r/a/s01'], begonnen: 1, um: 2
  };
  const { istVorgang } = (await oeffne()).stand;
  assert.ok(istVorgang(voll));
  assert.ok(istVorgang(kopf));
  assert.ok(istVorgang({ ...kopf, anlass: { art: 'menue', datum: '2099-01-02', zeit: '19:00' } }), 'das vorgesehene Menü');
  for (const feld of Object.keys(voll).filter((k) => !(k in kopf))) assert.ok(istVorgang({ ...voll, [feld]: null }), feld);
  const falsch = {
    anlass: [7, { rezept: 7 }], teile: [null, 'r/a', [7]], fertig: [null, {}], jetzt: [7, {}], ansicht: [7, {}, { karte: 7 }, { karte: 'x', ab: 'y' }],
    verlauf: ['x', [7], {}], vorher: [7], unterbrochen: [{}], erschienen: [7, 'x'], platz: ['x', { stelle: 1 }, { key: 'x', stelle: 'y' }],
    ruecknahme: [7, {}, { key: 'x' }, { key: 'x', stand: { ...kopf, verlauf: 7 } }, { key: 'x', stand: kopf, timer: { id: 7 } }],
    merke: [7], von: [7, ['#/plan']], bekannt: ['x', [null]], begonnen: ['x'], um: ['x', {}]
  };
  for (const [feld, werte] of Object.entries(falsch)) for (const wert of werte) {
    const wo = `${feld} ${JSON.stringify(wert)}`;
    leeren();
    speicher[PLATZ] = JSON.stringify({ format: 2, plan: [{ rezept: 'r', datum: null, tage: {} }], kochen: { 'r~1': voll, 'r~3': { ...voll, [feld]: wert } } });
    const a = await oeffne();
    assert.deepEqual([Object.keys(a.stand.z.kochen), a.stand.z.plan.length], [['r~1'], 1], wo);
    a.umwandlung.gleicheRezepteAb();
    assert.match(a.umwandlung.kochstandMeldung(), /^Laufendes Kochen konnte nicht/, wo);
  }
});

test('ein falscher Kochstand im Format 1 nimmt den richtigen daneben nicht mit', async () => {
  leeren();
  const alt = vonFrueher();
  alt.kochen.r.a = null;
  speicher[PLATZ] = JSON.stringify(alt);
  const a = await oeffne();
  assert.deepEqual(Object.values(a.stand.z.kochen).map((s) => s.teile), [['r/a', 'r/b']]);
});

test('kaputter Stand ohne Platz für die Kopie: Er gilt nicht als aufgehoben, und die App läuft weiter', async () => {
  leeren();
  speicher[PLATZ] = 'kein json';
  const { setItem } = localStorage;
  localStorage.setItem = () => { throw new Error('voll'); };
  try {
    const a = await oeffne();
    assert.deepEqual([a.stand.beschaedigt(), a.stand.beschaedigt()], ['verloren', null]);
    assert.deepEqual(speicher, { [PLATZ]: 'kein json' });
    localStorage.setItem = setItem;
    a.tippe(() => a.plan.inDenPlan('eins'));
    assert.equal(a.gemeldet, 0);
    assert.equal(gespeichert().plan.length, 1);
  } finally { localStorage.setItem = setItem; }
});

test('schreibt ein anderes Fenster, während dieses liest, gilt dessen Stand nicht als bekannt', async () => {
  const { getItem, setItem } = localStorage;
  const fremd = JSON.stringify({ format: 2, nr: 9, plan: [{ rezept: 'zwei', datum: null, zeit: '19:00', tage: {} }] });
  try {
    for (const text of [null, JSON.stringify({ format: 2, nr: 8, plan: [] }), 'kein json']) {
      leeren();
      if (text) speicher[PLATZ] = text;
      // Gleich nach dem ersten Lesen schreibt das andere Fenster; beim kaputten Stand erst nach dem Beiseitelegen der Kopie.
      if (text === 'kein json') localStorage.setItem = (k, w) => { setItem(k, w); speicher[PLATZ] = fremd; localStorage.setItem = setItem; };
      else localStorage.getItem = (k) => { const da = getItem(k); speicher[PLATZ] = fremd; localStorage.getItem = getItem; return da; };
      const a = await oeffne();
      a.tippe(() => a.plan.inDenPlan('eins'));
      assert.equal(speicher[PLATZ], fremd, String(text));
      assert.equal(a.gemeldet, 1);
      assert.deepEqual(a.stand.z.plan.map((e) => e.rezept), ['zwei']);
    }
  } finally { Object.assign(localStorage, { getItem, setItem }); }
});

test('zweimal „Rückgängig": Was vor dem Neulesen entfernt wurde, kommt nicht über die Änderung des anderen Fensters', async () => {
  leeren();
  const a = await oeffne();
  a.plan.inDenPlan('eins');
  a.plan.inDenPlan('zwei');
  const { entfernen } = await a.m('ansichten/teile/entfernen.js');
  const { richteRoutenEin } = await a.m('kern/router.js');
  richteRoutenEin({ routen: new Map(), standard: [{ bereich: 'plan', zeichne: () => ({ html: '' }) }, []], bereiche: [{ id: 'plan', adresse: '#/plan' }] });
  const rueckgaengig = () => {
    meldungsKnopf(teile.get('meldung'))?.horcher.click();
  };
  entfernen('eins');
  const b = await oeffne();
  b.plan.setzeTermin(['eins'], '2099-05-05', '18:00');
  a.einstieg.schaueNach();
  entfernen('zwei');
  rueckgaengig();
  rueckgaengig();
  assert.deepEqual(gespeichert().plan.map((e) => [e.rezept, e.datum]).sort(), [['eins', '2099-05-05'], ['zwei', null]]);
  // Ohne fremde Änderung holt das zweite „Rückgängig" weiterhin das davor Entfernte.
  entfernen('eins');
  entfernen('zwei');
  rueckgaengig();
  assert.equal(gespeichert().plan.length, 1);
  rueckgaengig();
  assert.equal(gespeichert().plan.length, 2);
});

test('scheitert ein „Rückgängig", bleiben die übrigen zurückholbar', async () => {
  leeren();
  const a = await oeffne();
  a.plan.inDenPlan('eins');
  a.plan.inDenPlan('zwei');
  const { entfernen } = await a.m('ansichten/teile/entfernen.js');
  const { richteRoutenEin } = await a.m('kern/router.js');
  richteRoutenEin({ routen: new Map(), standard: [{ bereich: 'plan', zeichne: () => ({ html: '' }) }, []], bereiche: [{ id: 'plan', adresse: '#/plan' }] });
  const platz = teile.get('meldung');
  const rueckgaengig = () => meldungsKnopf(platz)?.horcher.click();
  entfernen('eins');
  entfernen('zwei');
  a.plan.setzeTermin(['zwei'], '2099-05-05', '18:00'); // passt nicht mehr zu dem, was „Rückgängig" zurückholen wollte
  rueckgaengig();
  assert.equal(meldungsText(platz), 'zwei geht nicht mehr zurück · noch 1 entfernt');
  rueckgaengig();
  assert.deepEqual(gespeichert().plan.map((e) => [e.rezept, e.datum]).sort(), [['eins', null], ['zwei', '2099-05-05']]);
  assert.equal(platz.hidden, true);
});

test('Format-Sperre hält den Timer-Takt an: Es läutet nicht unter der Seite „aktualisiert"', async (t) => {
  leeren();
  let schlag;
  let angehalten = 0;
  let toene = 0;
  t.mock.method(globalThis, 'setInterval', (tun) => { schlag = tun; return 7; });
  t.mock.method(globalThis, 'clearInterval', (id) => { if (id === 7) angehalten++; });
  const vorher = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { vibrate: () => { toene++; } } });
  try {
    const a = await oeffne();
    a.stand.z.timer = [{ id: 'r/a/s03', vorgang: 'r~1', ende: Date.now() - 1000 }];
    a.stand.speichern();
    const { takt } = await a.m('ansichten/teile/timer.js');
    takt(() => {});
    schlag();
    assert.equal(toene, 1);
    t.mock.method(Date, 'now', () => new Date().getTime() + 5000);
    speicher[PLATZ] = JSON.stringify({ format: 3, nr: 50 });
    a.einstieg.schaueNach();
    schlag();
    assert.deepEqual([toene, angehalten], [1, 1]);
  } finally {
    if (vorher) Object.defineProperty(globalThis, 'navigator', vorher); else delete globalThis.navigator;
  }
});

test('Takt: läutet ohne Grenze, im Hintergrund Abgelaufenes sofort bei der Rückkehr, bis „Ton aus"', async (t) => {
  leeren();
  let schlag;
  let toene = 0;
  let jetzt = Date.now();
  t.mock.method(globalThis, 'setInterval', (tun) => { schlag = tun; return 7; });
  t.mock.method(Date, 'now', () => jetzt);
  const sitzung = { type: 'auto' };
  const vorher = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { vibrate: () => { toene++; }, audioSession: sitzung } });
  try {
    const a = await oeffne();
    a.timer.starteTimer({ key: 'r/a/s03', timer: 30 }, 'r~1');
    let gezeichnet = 0;
    horcher.visibilitychange = [];
    (await a.m('ansichten/teile/timer.js')).takt(() => { gezeichnet++; });
    const weiter = (sekunden) => { for (let i = 0; i < sekunden * 2; i++) { jetzt += 500; schlag(); } };
    weiter(10);
    assert.deepEqual([toene, sitzung.type], [0, 'auto'], 'es läuft nur');
    jetzt += 30 * 60000; // verdeckt: kein Takt
    horcher.visibilitychange.forEach((tun) => tun());
    assert.deepEqual([toene, gezeichnet, sitzung.type], [1, 1, 'playback'], 'gleich bei der Rückkehr gemeldet und geläutet');
    assert.equal(teile.get('ablaufansage').textContent, 'A abgelaufen');
    weiter(20);
    assert.equal(toene, 11, 'alle 2 s');
    weiter(60);
    toene = 0;
    weiter(3600);
    assert.equal(toene, 360, 'nach einer Stunde noch, alle 10 s');
    a.timer.stelleAlleStill();
    weiter(60);
    assert.deepEqual([toene, sitzung.type], [360, 'auto']);
  } finally {
    if (vorher) Object.defineProperty(globalThis, 'navigator', vorher); else delete globalThis.navigator;
  }
});

test('ohne Browserspeicher (privater Modus) läuft die App im Fenster weiter', async () => {
  leeren();
  const { setItem } = localStorage;
  localStorage.setItem = () => { throw new Error('voll'); };
  try {
    const a = await oeffne();
    a.tippe(() => a.plan.inDenPlan('eins'));
    a.tippe(() => a.plan.inDenPlan('zwei'));
    assert.equal(a.stand.z.plan.length, 2);
    assert.equal(a.gemeldet, 0);
  } finally { localStorage.setItem = setItem; }
});
