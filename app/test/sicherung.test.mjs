// Sicherung als Datei: schreiben, prüfen, laden, zurücknehmen. Und die Erkennung von Safari.
import test from 'node:test';
import assert from 'node:assert/strict';
import { speicher, mitIds } from './umgebung.mjs';
import { fenster } from './fenster.mjs';

const PLATZ = 'rezepte.zustand';
const TAG = 24 * 3600000;
const T = Date.UTC(2026, 11, 26, 12);
localStorage.removeItem = (k) => { delete speicher[k]; };
globalThis.window = { addEventListener() {} };

const rezept = (id) => ({ id, titel: id, portionen: 2, bausteine: [
  { id: 'a', name: 'A', zutaten: [], schritte: mitIds([{ text: 'a1' }, { text: 'a2', timer: 30, frei: true }, { text: 'a3' }]) },
  { id: 'b', name: 'B', zutaten: [], schritte: mitIds([{ text: 'b1' }]) }
] });
const NUMMERN = { r: ['a/s01', 'a/s02', 'a/s03', 'b/s01'] };

let zaehler = 0;
async function oeffne() {
  const name = `s${++zaehler}`;
  const m = (pfad) => fenster(name, pfad);
  const f = {
    stand: await m('modell/stand.js'), plan: await m('modell/plan.js'), sicherung: await m('modell/sicherung.js'),
    timer: await m('modell/timer.js'), folge: await m('modell/kochfolge.js'), einstieg: await m('kern/einstieg.js'), umwandlung: await m('modell/umwandlung.js')
  };
  const { daten } = await m('modell/rezepte.js');
  Object.assign(daten, { stand: '2026-12-26T08:00:00.000Z', rezepte: ['r', 'eins', 'zwei'].map(rezept), schrittnummern: NUMMERN });
  f.umwandlung.wandleAltenStand();
  f.daten = daten;
  f.r = daten.rezepte[0];
  f.gemeldet = 0;
  f.einstieg.richteEinstiegEin({ neuLesen: f.stand.neuLesen, melde: () => { f.gemeldet++; } });
  return f;
}
const leeren = () => { for (const k of Object.keys(speicher)) delete speicher[k]; };
const gespeichert = () => { const { format, nr, ...stand } = JSON.parse(speicher[PLATZ]); return stand; };
const ohneSicherung = ({ sicherung, ...rest }) => rest;

/** Ein Gerät mit Plan, Portionen, Einkauf, laufendem Kochen und Timer. */
async function vollesGeraet(jetzt = T) {
  const f = await oeffne();
  f.plan.inDenPlan('r');
  f.plan.setzeTermin(['eins'], '2099-01-02', '18:30');
  f.stand.z.portionen.r = 4;
  f.stand.z.einkauf['*'] = { zukauf: {}, auswahl: { salz: false } };
  f.stand.z.bereit.r = { 'a:0': true };
  f.stand.z.erledigt.eins = { a: true };
  f.folge.weiter(f.r, f.r.bausteine, jetzt); // a1 getan
  f.folge.weiter(f.r, f.r.bausteine, jetzt); // startet 30 Minuten
  assert.equal(f.stand.z.timer.length, 1);
  return f;
}

test('Sicherung schreiben und auf leerem Gerät laden ergibt denselben Stand', async () => {
  leeren();
  const a = await vollesGeraet();
  const { name, text } = a.sicherung.alsSicherung(T);
  assert.equal(name, 'rezepte-stand-2026-12-26.json');
  const datei = JSON.parse(text);
  assert.deepEqual([datei.format, datei.fassung, datei.zeitpunkt], [2, '2026-12-26T08:00:00.000Z', '2026-12-26T12:00:00.000Z']);
  const alt = structuredClone(a.stand.z);

  leeren();
  const b = await oeffne();
  const gelesen = b.sicherung.liesSicherung(text, T);
  assert.deepEqual([gelesen.art, gelesen.vom, gelesen.verloren], ['gut', T, false]);
  assert.deepEqual(speicher, {}, 'Ansehen schreibt nichts');
  assert.equal(b.sicherung.ladeSicherung(gelesen, T).art, 'geladen');
  assert.deepEqual(ohneSicherung(b.stand.z), ohneSicherung(alt));
  assert.deepEqual(gespeichert(), b.stand.z);
  assert.equal(b.sicherung.letzteSicherung(), T, 'die geladene Datei ist die letzte bekannte Sicherung');
});

test('der Zeitpunkt der letzten Sicherung wird gemerkt und übersteht einen Neustart; Unsinn darin gilt als keiner', async () => {
  leeren();
  const a = await oeffne();
  assert.equal(a.sicherung.letzteSicherung(), null);
  a.sicherung.merkeSicherung(T);
  assert.equal((await oeffne()).sicherung.letzteSicherung(), T);
  speicher[PLATZ] = JSON.stringify({ ...JSON.parse(speicher[PLATZ]), sicherung: { um: 'gestern' } });
  assert.equal((await oeffne()).sicherung.letzteSicherung(), null);
});

test('ein Code ohne das Feld „sicherung" liest den Stand und reicht es weiter', async () => {
  leeren();
  const a = await oeffne();
  a.sicherung.merkeSicherung(T);
  const { oeffneSpeicher } = await import('../js/kern/zustand.js');
  const { FORM } = a.stand;
  const { sicherung, ...leer } = FORM.leer;
  const alt = oeffneSpeicher(PLATZ, { ...FORM, leer, entbehrlich: ['kochen', 'timer', 'bereit'] });
  assert.equal(alt.beschaedigt(), null);
  alt.speichern();
  assert.deepEqual(gespeichert().sicherung, { um: T });
});

test('Unlesbares, Fremdes, falsch Gebautes und Neueres wird abgelehnt und ändert nichts', async () => {
  leeren();
  const a = await vollesGeraet();
  const vorher = [structuredClone(a.stand.z), { ...speicher }];
  const gut = JSON.parse(a.sicherung.alsSicherung(T).text);
  const mit = (angaben) => JSON.stringify({ ...gut, ...angaben });
  const mitStand = (angaben) => mit({ stand: { ...gut.stand, ...angaben } });
  const eintrag = (angaben) => mitStand({ plan: [{ rezept: 'r', datum: null, tage: {}, ...angaben }] });
  const faelle = {
    leer: '', keinJson: 'kaputt', abgeschnitten: mit({}).slice(0, -20), null: 'null', zahl: '7', liste: '[]', fremd: '{"name":"x"}',
    nurStand: JSON.stringify(gut.stand), andereArt: mit({ art: 'x' }), ohneFormat: mit({ format: undefined }), formatText: mit({ format: '2' }),
    formatNull: mit({ format: 0 }), ohneZeit: mit({ zeitpunkt: 'neulich' }), standFehlt: mit({ stand: null }), planFehlt: mit({ stand: {} }),
    planText: mitStand({ plan: 'x' }), planEintrag: mitStand({ plan: [7] }), einkauf: mitStand({ einkauf: 7 }),
    datum: eintrag({ datum: 7 }), zeit: eintrag({ zeit: 7 }), tage: eintrag({ tage: { a: 'morgen' } }), portionen: mitStand({ portionen: { r: 'viele' } })
  };
  for (const [name, text] of Object.entries(faelle)) assert.deepEqual(a.sicherung.liesSicherung(text, T), { art: 'unlesbar' }, name);
  for (const stand of [gut.stand, null, 'ganz anders']) assert.deepEqual(a.sicherung.liesSicherung(mit({ format: 3, stand }), T), { art: 'neuer' });
  assert.deepEqual([a.stand.z, speicher], vorher);
});

test('eine falsch gebaute Einkaufsliste oder fehlende Tage machen die Datei nicht unlesbar', async () => {
  leeren();
  const a = await vollesGeraet();
  const datei = JSON.parse(a.sicherung.alsSicherung(T).text);
  datei.stand.einkauf.r = { auswahl: 7 };
  for (const e of datei.stand.plan) delete e.tage;
  const gelesen = a.sicherung.liesSicherung(JSON.stringify(datei), T);
  assert.deepEqual([gelesen.art, gelesen.verloren, Object.keys(gelesen.stand.einkauf)], ['gut', false, ['*']]);
  assert.deepEqual(gelesen.stand.plan.map((e) => e.tage), [{}, {}]);
});

test('eine Sicherung im Format 1 mit einem falschen Feld: Nur dieser Kochstand fehlt', async () => {
  leeren();
  const a = await oeffne();
  const stand = { plan: [], kochen: { r: { a: { i: 1, um: T, fertig: [0], jetzt: 1 }, b: { i: 1, um: T, fertig: [], jetzt: 3, von: 7 } } }, timer: [] };
  const { warn } = console;
  console.warn = () => {};
  const gelesen = a.sicherung.liesSicherung(JSON.stringify({ art: 'rezepte-stand', format: 1, zeitpunkt: new Date(T).toISOString(), stand }), T);
  console.warn = warn;
  assert.deepEqual([gelesen.art, gelesen.verloren, Object.values(gelesen.stand.kochen).map((s) => s.teile)], ['gut', true, [['r/a']]]);
});

test('ein falsch gebauter Kochvorgang in der Datei kostet nur sich selbst', async () => {
  leeren();
  const a = await vollesGeraet();
  const datei = JSON.parse(a.sicherung.alsSicherung(T).text);
  datei.stand.kochen['r~kaputt'] = { teile: 7 };
  const gelesen = a.sicherung.liesSicherung(JSON.stringify(datei), T);
  assert.deepEqual([gelesen.art, gelesen.verloren, Object.keys(gelesen.stand.kochen).length], ['gut', true, 1]);
});

test('scheitert das Anpassen an die Rezepte, ist alles wie zuvor', async (t) => {
  leeren();
  const a = await vollesGeraet();
  const gelesen = a.sicherung.liesSicherung(a.sicherung.alsSicherung(T).text, T);
  a.daten.schrittnummern = { r: 7 }; // lässt das Anpassen scheitern
  assert.equal(gelesen.art, 'gut');
  const vorher = structuredClone(a.stand.z);
  t.mock.method(console, 'error', () => {});
  assert.deepEqual(a.sicherung.ladeSicherung(gelesen, T), { art: 'unlesbar' });
  assert.deepEqual(a.stand.z, vorher);
  assert.deepEqual(gespeichert(), vorher);
});

test('Laden ersetzt alles Bekannte, Unbekanntes bleibt auf beiden Seiten; „Rückgängig" stellt genau den alten Stand her', async () => {
  leeren();
  const quelle = await vollesGeraet();
  Object.assign(quelle.stand.z, { sterne: { r: 5, eins: 3 }, nurDort: [1] });
  const { text } = quelle.sicherung.alsSicherung(T);
  const dort = structuredClone(quelle.stand.z);

  leeren();
  const a = await oeffne();
  a.plan.inDenPlan('zwei');
  Object.assign(a.stand.z, { portionen: { zwei: 6 }, einkauf: { zwei: { auswahl: { mehl: true } } }, sterne: { r: 1, zwei: 2 }, nurHier: 'x' });
  a.timer.starteTimer({ key: 'zwei/a/s02', timer: 30 }, 'zwei~1', T);
  a.sicherung.merkeSicherung(T + 5);
  const alt = structuredClone(a.stand.z);
  const altText = speicher[PLATZ];

  const { art, rueckgaengig } = a.sicherung.ladeSicherung(a.sicherung.liesSicherung(text, T + 10), T + 10);
  assert.equal(art, 'geladen');
  for (const feld of ['plan', 'portionen', 'einkauf', 'kochen', 'timer', 'bereit', 'erledigt']) assert.deepEqual(a.stand.z[feld], dort[feld], feld);
  assert.deepEqual([a.stand.z.nurHier, a.stand.z.nurDort, a.stand.z.sterne], ['x', [1], { r: 1, eins: 3, zwei: 2 }]);
  assert.equal(a.sicherung.letzteSicherung(), T + 5, 'die jüngere eigene Sicherung zählt');
  assert.equal(speicher[`${PLATZ}.ersetzt`], altText, 'der alte Stand liegt Zeichen für Zeichen als Kopie da');

  assert.equal(rueckgaengig(), 'zurueck');
  assert.deepEqual(a.stand.z, alt);
  assert.deepEqual(gespeichert(), alt);
});

test('„Rückgängig" nach dem Laden verwirft nichts, was seither geschehen ist', async () => {
  const handlungen = {
    eingeplant: (a) => a.plan.inDenPlan('zwei'),
    abgehakt: (a) => { a.stand.z.erledigt.r = { a: true }; a.stand.speichern(); },
    timer: (a) => a.timer.starteTimer({ key: 'zwei/a/s02', timer: 30 }, 'zwei~1', T),
    gekocht: (a) => a.folge.weiter(a.r, a.r.bausteine, T)
  };
  for (const [name, handle] of Object.entries(handlungen)) {
    leeren();
    const a = await vollesGeraet();
    const { rueckgaengig } = a.sicherung.ladeSicherung(a.sicherung.liesSicherung(a.sicherung.alsSicherung(T).text, T), T);
    handle(a);
    const [stand, text] = [structuredClone(a.stand.z), speicher[PLATZ]];
    assert.equal(rueckgaengig(), 'geaendert', name);
    assert.deepEqual([a.stand.z, speicher[PLATZ]], [stand, text], name);
    assert.ok(speicher[`${PLATZ}.ersetzt`], 'der alte Stand liegt weiter als Kopie');
  }
});

test('„Ton aus" nach dem Laden hält „Rückgängig" nicht auf, und der Timer läutet danach nicht wieder', async () => {
  leeren();
  const a = await vollesGeraet();
  const { rueckgaengig } = a.sicherung.ladeSicherung(a.sicherung.liesSicherung(a.sicherung.alsSicherung(T).text, T), T);
  a.timer.stelleStill('r/a/s02');
  assert.equal(rueckgaengig(), 'zurueck');
  assert.equal(a.timer.findeTimer('r/a/s02').still, true);
});

test('räumt die App nach dem Laden bemerkte Timer weg, geht „Rückgängig" noch', async () => {
  leeren();
  const a = await vollesGeraet();
  a.timer.starteTimer({ key: 'eins/a/s02', timer: 1 }, 'eins~1', T);
  const spaeter = T + 5 * 60000;
  const { rueckgaengig } = a.sicherung.ladeSicherung(a.sicherung.liesSicherung(a.sicherung.alsSicherung(T).text, spaeter), spaeter);
  a.timer.raeumeQuittierte(spaeter);
  assert.equal(a.stand.z.timer.length, 1);
  assert.equal(rueckgaengig(), 'zurueck');
  assert.equal(a.stand.z.timer.length, 2);
});

test('kein Platz für „Rückgängig": Es wird gesagt, und die geladene Sicherung bleibt', async () => {
  leeren();
  const a = await vollesGeraet();
  const { text } = a.sicherung.alsSicherung(T);
  a.plan.inDenPlan('zwei');
  const { rueckgaengig } = a.sicherung.ladeSicherung(a.sicherung.liesSicherung(text, T), T);
  const vorher = [structuredClone(a.stand.z), { ...speicher }];
  const { setItem } = localStorage;
  localStorage.setItem = () => { throw new Error('voll'); };
  try { assert.equal(rueckgaengig(), 'voll'); } finally { localStorage.setItem = setItem; }
  assert.deepEqual([a.stand.z, speicher], vorher);
  assert.equal(rueckgaengig(), 'zurueck', 'ist wieder Platz, geht es');
});

test('die Kopie bleibt 30 Tage; zweimal Laden verdrängt die erste nicht', async () => {
  leeren();
  const a = await vollesGeraet();
  const eins = speicher[PLATZ];
  const { text } = a.sicherung.alsSicherung(T);
  a.sicherung.ladeSicherung(a.sicherung.liesSicherung(text, T), T);
  const zwei = speicher[PLATZ];
  a.sicherung.ladeSicherung(a.sicherung.liesSicherung(text, T), T);
  assert.deepEqual([speicher[`${PLATZ}.ersetzt`], speicher[`${PLATZ}.ersetzt.2`]], [eins, zwei]);
  a.umwandlung.wandleAltenStand(Date.now() + 29 * TAG);
  assert.equal(speicher[`${PLATZ}.ersetzt`], eins);
  a.umwandlung.wandleAltenStand(Date.now() + 31 * TAG);
  assert.deepEqual(Object.keys(speicher), [PLATZ]);
});

test('kein Platz für die Kopie oder den neuen Stand: nichts ändert sich', async () => {
  for (const voll of [(k) => k.includes('.ersetzt'), (k) => k === PLATZ]) {
    leeren();
    const a = await vollesGeraet();
    const gelesen = a.sicherung.liesSicherung(a.sicherung.alsSicherung(T).text, T);
    a.plan.inDenPlan('zwei');
    const [alt, altText] = [structuredClone(a.stand.z), speicher[PLATZ]];
    const { setItem } = localStorage;
    localStorage.setItem = (k, w) => { if (voll(k)) throw new Error('voll'); setItem(k, w); };
    try {
      assert.deepEqual(a.sicherung.ladeSicherung(gelesen, T), { art: 'voll' });
    } finally { localStorage.setItem = setItem; }
    assert.deepEqual(a.stand.z, alt);
    assert.equal(speicher[PLATZ], altText);
  }
});

test('zwei Fenster: Laden auf veraltetem Stand bricht ab wie jede Handlung', async () => {
  leeren();
  const a = await vollesGeraet();
  const { text } = a.sicherung.alsSicherung(T);
  const b = await oeffne();
  const gelesen = b.sicherung.liesSicherung(text, T);
  a.plan.inDenPlan('zwei');
  const vorher = { ...speicher };
  b.einstieg.sicher(() => b.sicherung.ladeSicherung(gelesen, T));
  assert.deepEqual(speicher, vorher, 'auch keine Kopie');
  assert.equal(b.gemeldet, 1);
  assert.deepEqual(b.stand.z, a.stand.z);
  assert.equal(b.einstieg.sicher(() => b.sicherung.ladeSicherung(gelesen, T)).art, 'geladen', 'beim zweiten Tipp gilt es');
});

test('Timer: Abgelaufene aus der Sicherung läuten nicht und werden nicht angesagt, laufende laufen weiter', async () => {
  leeren();
  const a = await vollesGeraet();
  a.timer.starteTimer({ key: 'eins/a/s02', timer: 300 }, 'eins~1', T);
  const { text } = a.sicherung.alsSicherung(T);
  const spaeter = T + 30 * 60000 + 5000; // der erste ist seit 5 Sekunden um
  const gelesen = a.sicherung.liesSicherung(text, spaeter);
  const { vorgaenge, timer, abgelaufen } = a.sicherung.standUebersicht(gelesen.stand, spaeter);
  assert.deepEqual([vorgaenge, timer, abgelaufen], [1, 2, 1]);
  a.sicherung.ladeSicherung(gelesen, spaeter);
  assert.equal(a.timer.laeutet(spaeter), false);
  assert.deepEqual(a.stand.z.timer.map((t) => !!t.still), [true, false]);
  a.timer.stelleAlteStill(T + 900 * 60000);
  assert.equal(a.timer.laeutet(T + 300 * 60000 + 1000), true, 'der laufende läutet zu seiner Zeit');
  const [um] = a.stand.z.timer;
  assert.deepEqual([a.timer.anzusagen(um, T + 2 * 3600000), a.timer.anzusagen({ ...um, still: false }, T + 2 * 3600000)], [false, true]);
});

test('eine Sicherung im Format 1 läuft durch die Umwandlung', async () => {
  leeren();
  const a = await oeffne();
  const stand = {
    portionen: { r: 4 }, plan: [{ rezept: 'eins', datum: '2099-01-02', zeit: '19:00', tage: {} }], erledigt: {}, einkauf: {}, bereit: {},
    kochen: { r: { 'a,b': { i: 1, um: T, fertig: [0], jetzt: 1 } } },
    timer: [{ id: 'r:1', rezept: 'r', baustein: 'a', nr: 1, liste: 'a,b', ende: T + 60000 }]
  };
  const gelesen = a.sicherung.liesSicherung(JSON.stringify({ art: 'rezepte-stand', format: 1, zeitpunkt: new Date(T).toISOString(), stand }), T);
  assert.deepEqual([gelesen.art, gelesen.verloren], ['gut', false]);
  a.sicherung.ladeSicherung(gelesen, T);
  assert.deepEqual(Object.values(a.stand.z.kochen).map((s) => [s.fertig, s.jetzt]), [[['r/a/s01'], 'r/a/s02']]);
  assert.equal(a.stand.z.timer[0].id, 'r/a/s02');
  assert.equal(JSON.parse(speicher[PLATZ]).format, 2);
});

test('Übersicht: Gerichte, die diese Fassung nicht kennt, werden gezählt und bleiben im Plan', async () => {
  leeren();
  const a = await oeffne();
  a.stand.z.plan.push({ rezept: 'r', datum: null, tage: {} }, { rezept: 'neu', datum: null, tage: {} });
  const u = a.sicherung.standUebersicht();
  assert.deepEqual([u.gerichte.map((r) => r.id), u.geplant, u.unbekannt, u.vorgaenge, u.timer], [['r'], 2, 1, 0, 0]);
});

test('Übersicht zählt nur, was nach dem Laden bleibt', async () => {
  leeren();
  const a = await oeffne();
  const jetzt = Date.now();
  const TAG = 86400000;
  const key = `r/${rezept('r').bausteine[0].id}/s01`;
  const v = (vor, mehr) => ({ anlass: { art: 'gericht', rezept: 'r' }, teile: [`r/${rezept('r').bausteine[0].id}`], fertig: [key], um: jetzt - vor * TAG, ...mehr });
  const mit = (kochen, timer = []) => a.sicherung.standUebersicht({ ...structuredClone(a.stand.z), kochen, timer }, jetzt);
  assert.deepEqual([mit({ 'r~1': v(8) }, [{ id: key, vorgang: 'r~1', ende: jetzt - 8 * TAG }]).vorgaenge, mit({ 'r~1': v(8) }, [{ id: key, vorgang: 'r~1', ende: jetzt - 8 * TAG }]).timer], [0, 0]);
  assert.equal(mit({ 'r~1': v(2), 'r~2': v(0) }).vorgaenge, 2, 'liegen geblieben zählt mit');
  assert.equal(mit({ 'r~1': v(0), 'r~2': v(0) }).vorgaenge, 1, 'zwei eines Gerichts werden einer');
  assert.equal(mit({ 'r~1': v(0, { nurTimer: true }) }).vorgaenge, 0);
});

test('der Hinweis gilt nur für Safari am iPhone und iPad, nicht vom Home-Bildschirm und nicht in anderen Browsern', async () => {
  const { inSafari } = await import('../js/dienste/dauerspeicher.js');
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
  const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
  assert.equal(inSafari({ userAgent: iphone, maxTouchPoints: 5 }), true);
  assert.equal(inSafari({ userAgent: iphone, maxTouchPoints: 5, eigenstaendig: true }), false);
  assert.equal(inSafari({ userAgent: iphone.replace('Version/18.1', 'CriOS/140.0') }), false);
  assert.equal(inSafari({ userAgent: mac, maxTouchPoints: 5 }), true, 'iPad');
  assert.equal(inSafari({ userAgent: mac, maxTouchPoints: 0 }), false);
  assert.equal(inSafari({ userAgent: chrome, maxTouchPoints: 10 }), false);
  assert.equal(inSafari({}), false);
});
