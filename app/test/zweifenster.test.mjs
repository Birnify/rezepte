// Zwei Fenster, Format-Sperre, kaputter Stand: Was schreibt, was bricht ab, was bleibt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { speicher } from './umgebung.mjs';
import { baueVerlauf } from './verlauf.mjs';
import { fenster } from './fenster.mjs';

const PLATZ = 'rezepte.zustand';
const T = 1_000_000_000;
localStorage.removeItem = (k) => { delete speicher[k]; };

// Gerade so viel Seite, dass Bühne und Meldung laufen.
baueVerlauf('#/plan');
Object.assign(window, { scrollY: 0, scrollTo() {} });
class Teil {
  constructor() { this.dataset = {}; this.classList = { toggle() {}, add() {}, remove() {} }; this.horcher = {}; this.kinder = []; this.style = {}; }
  addEventListener(art, tun) { this.horcher[art] = tun; }
  append(k) { this.kinder.push(k); }
  querySelector() { return null; }
  querySelectorAll() { return []; }
}
const teile = new Map();
const horcher = {};
globalThis.document = {
  body: new Teil(), visibilityState: 'visible',
  getElementById: (id) => { if (!teile.has(id)) teile.set(id, new Teil()); return teile.get(id); },
  createElement: () => new Teil(),
  addEventListener: (art, tun) => { (horcher[art] ||= []).push(tun); },
  querySelector: () => null, querySelectorAll: () => []
};

/** Rezept „r": Teil „a" mit zwei Handgriffen, danach 30 Minuten warten, danach Teil „b". */
const rezept = (id) => ({ id, titel: id, portionen: 2, bausteine: [
  { id: 'a', name: 'A', zutaten: [], schritte: [{ text: 'a1' }, { text: 'a2' }, { text: 'a3', timer: 30, frei: true }, { text: 'a4' }] },
  { id: 'b', name: 'B', zutaten: [], schritte: [{ text: 'b1' }, { text: 'b2' }] }
] });

let zaehler = 0;
/** Ein neues Fenster mit eigenem Stand auf dem gemeinsamen Speicher. */
async function oeffne() {
  const name = `f${++zaehler}`;
  const m = (pfad) => fenster(name, pfad);
  const f = {
    stand: await m('modell/stand.js'), plan: await m('modell/plan.js'), folge: await m('modell/kochfolge.js'),
    timer: await m('modell/timer.js'), abschluss: await m('modell/abschluss.js'), zustand: await m('kern/zustand.js'),
    einstieg: await m('kern/einstieg.js'), m
  };
  const { daten } = await m('modell/rezepte.js');
  daten.rezepte = ['r', 'eins', 'zwei'].map(rezept);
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

test('ein Stand von früher wird ohne Verlust übernommen und bekommt erst beim Speichern Format und Nummer', async () => {
  leeren();
  const alt = {
    portionen: { r: 4 }, plan: [{ rezept: 'eins', datum: '2099-01-02', zeit: '19:00', tage: { a: '2099-01-01' } }],
    erledigt: { eins: { a: true } }, einkauf: { '*': { zukauf: {}, auswahl: { x: false } } }, bereit: { eins: { 'a:0': true } },
    kochen: { r: { 'a,b': { i: 1, um: 5, fertig: [0], von: '#/plan' } } },
    timer: [{ id: 'r:2', rezept: 'r', baustein: 'a', nr: 2, liste: 'a,b', ende: 99 }], fremdesFeld: 7
  };
  speicher[PLATZ] = JSON.stringify(alt);
  const a = await oeffne();
  assert.deepEqual(a.stand.z, alt);
  assert.deepEqual(gespeichert(), alt, 'Lesen schreibt nichts');
  a.plan.inDenPlan('zwei');
  const { plan, format, nr, ...rest } = gespeichert();
  const { plan: planAlt, ...restAlt } = alt;
  // „zwei" beginnt neu und vergisst nur die Auswahl der Sammelliste.
  assert.deepEqual({ ...rest, einkauf: 0 }, { ...restAlt, einkauf: 0 });
  assert.deepEqual(plan[0], planAlt[0]);
  assert.equal(plan.length, 2);
  assert.equal(format, 1);
  assert.ok(nr >= 1);
  assert.ok(!Object.keys(speicher).some((k) => k.includes('defekt')));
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
  a.timer.beendeTimer('r:2');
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
    mitRueckgaengig('Aus dem Plan genommen', () => a.plan.zurueckInDenPlan(weg));
    const knopf = teile.get('hinweis').kinder.at(-1);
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
  a.timer.starteTimer(a.r, { nr: 2, b: a.r.bausteine[0], timer: 30 }, 'a');
  // Ein Timer, dessen Teil es nicht gibt: Der Takt räumt ihn beim Start weg und speichert dabei.
  a.stand.z.timer.push({ id: 'weg:0', rezept: 'weg', baustein: 'x', nr: 0, ende: 1 });
  a.stand.speichern();
  const b = await oeffne();
  a.timer.beendeTimer('r:2');
  const vorher = speicher[PLATZ];
  const { takt } = await b.m('ansichten/teile/timer.js');
  takt(() => { b.timer.beendeTimer('weg:0'); });
  assert.equal(speicher[PLATZ], vorher);
  assert.deepEqual(b.stand.z, a.stand.z);
  assert.equal(b.gemeldet, 0);
  // Im laufenden Takt: Der Timer läuft ab, und das Neuzeichnen will speichern, während A schon weiter ist.
  b.stand.z.timer = [{ id: 'r:2', rezept: 'r', baustein: 'a', nr: 2, still: true, ende: Date.now() + 60 }];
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
  huelle.horcher.pointerdown({ isPrimary: true, button: 0, clientX: 300, clientY: 0 });
  huelle.horcher.pointermove({ clientX: 100, clientY: 0, pointerId: 1 });
  huelle.horcher.pointerup({ clientX: 100, clientY: 0 });
  assert.deepEqual([gespeichert().plan.length, b.gemeldet], [2, 1]);

  a.plan.setzeTermin(['zwei'], '2099-05-05', '18:00');
  const balken = Object.assign(new Teil(), { closest: () => null });
  teile.set('fortschritt', balken);
  const { balkenZiehen } = await b.m('ansichten/teile/kochanzeige.js');
  balkenZiehen([1, 2, 3], { aktuell: () => 0, text: String, beiAbbruch() {}, beiSprung: () => b.folge.ansehen(b.r, b.r.bausteine, 1, T) });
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
  const neuer = JSON.stringify({ format: 2, nr: 50, plan: 'ganz anders' });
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
    'kein json', '[]', '{"plan":[null]}', '{"plan":[{"datum":"x"}]}', '{"timer":[{"id":"a"}]}', '{"kochen":[]}', '{"kochen":{"a":{"jus":null}}}', '{"erledigt":{"a":null}}'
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
  const fremd = JSON.stringify({ format: 1, nr: 9, plan: [{ rezept: 'zwei', datum: null, zeit: '19:00', tage: {} }] });
  try {
    for (const text of [null, JSON.stringify({ format: 1, nr: 8, plan: [] }), 'kein json']) {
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
    const el = teile.get('hinweis');
    if (!el.hidden) el.kinder.at(-1).horcher.click();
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
    a.stand.z.timer = [{ id: 'r:2', rezept: 'r', baustein: 'a', nr: 2, ende: Date.now() - 1000 }];
    a.stand.speichern();
    const { takt } = await a.m('ansichten/teile/timer.js');
    takt(() => {});
    schlag();
    assert.equal(toene, 1);
    t.mock.method(Date, 'now', () => new Date().getTime() + 5000);
    speicher[PLATZ] = JSON.stringify({ format: 2, nr: 50 });
    a.einstieg.schaueNach();
    schlag();
    assert.deepEqual([toene, angehalten], [1, 1]);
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
