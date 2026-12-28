// Fremde Stände (Link und Datei): Grenzen, Art jedes Felds, und Tausende zufällig verformte Stände, mit denen die App rechnen muss.
import test from 'node:test';
import assert from 'node:assert/strict';
import { speicher, mitIds } from './umgebung.mjs';

localStorage.removeItem = (k) => { delete speicher[k]; };
const { daten } = await import('../js/modell/rezepte.js');
const { z, FORM } = await import('../js/modell/stand.js');
const { packe, entpacke } = await import('../js/dienste/packen.js');
const { liesPaket, uebernimm, alsPaketText } = await import('../js/modell/uebergabe.js');
const { liesSicherung, ladeSicherung, pruefeStand, standUebersicht, DATEI_HOECHSTENS } = await import('../js/modell/sicherung.js');
const { GRENZEN } = await import('../js/modell/pruefung.js');
const { kochBild, zeigeTimer, zurueckBlaettern } = await import('../js/modell/kochfolge.js');
const { laeuftGerade } = await import('../js/modell/laeuftgerade.js');
const { untereZeile } = await import('../js/modell/unterezeile.js');
const { einkaufsBild, offeneZeilen, ordneEinkauf } = await import('../js/modell/gedeckt.js');
const { planGliederung, posten } = await import('../js/modell/tagesplan.js');
const { tagesWahl } = await import('../js/modell/tagesrechnung.js');
const { tagesRechnung, terminProbe } = await import('../js/modell/tagesrechnung.js');
const { teileZurWahl, bereitAuswahl, bereitStand, geraeteZeilen } = await import('../js/modell/bereit.js');
const { heute } = await import('../js/helfer.js');
const { kochAuswahl, laufendesKochen } = await import('../js/modell/kochen.js');
const { planListe, planSchluessel } = await import('../js/modell/plan.js');
const { kapselName, timerListe, timerTeil, raeumeTimer, raeumeQuittierte, sollWachBleiben } = await import('../js/modell/timer.js');

const T = Date.now();
const MIN = 60000;
const rezept = (id) => ({ id, titel: id, portionen: 2, bausteine: [
  { id: 'a', name: 'A', vorab: { tage: 2 }, zutaten: [{ name: 'Salz', menge: 2, einheit: 'g' }], schritte: mitIds([{ text: 'a1' }, { text: 'a2', timer: 30, frei: true }, { text: 'a3' }]) },
  { id: 'b', name: 'B', braucht: ['a'], zutaten: [{ name: 'Mehl' }], schritte: mitIds([{ text: 'b1', timer: 5 }, { text: 'b2' }]) }
] });
Object.assign(daten, { stand: '2026-12-26T08:00:00.000Z', rezepte: ['r', 'eins'].map(rezept), schrittnummern: { r: ['a/s01'] } });

const vorgang = () => ({
  anlass: { art: 'gericht', rezept: 'r' }, teile: ['r/a', 'r/b'], fertig: ['r/a/s01', 'r/a/s02'], bekannt: ['r/a/s01', 'r/a/s02', 'r/a/s03', 'r/b/s01', 'r/b/s02'],
  jetzt: 'r/b/s01', verlauf: ['r/a/s01', 'r/a/s02'], ansicht: { karte: 'r/a/s01', ab: 0 }, platz: { key: 'r/a/s01', stelle: 0 }, vorher: 'r/a', unterbrochen: 'r/b',
  erschienen: ['r/a/s02'], merke: 'eins~1', von: '#/plan', ausPause: true, ofen: { 'r/a/s01': 'kuehlt', 'r/a/s02': 'laeuft' }, begonnen: T - 9 * MIN, um: T - MIN
});
const heil = () => ({
  portionen: { r: 4 }, plan: [{ rezept: 'r', datum: '2099-01-02', zeit: '19:00', tage: { a: '2099-01-01', b: null }, ab: '2026-12-26', einkauf: true }, { rezept: 'eins', datum: null, zeit: '19:00', tage: {} }],
  erledigt: { eins: { a: true } }, einkauf: { '*': { zukauf: {}, auswahl: { 'salz|g': false } } }, bereit: { r: { 'a:0': true, 'geraet:Topf': true } },
  kochen: { 'r~1': { ...vorgang(), ruecknahme: { key: 'r/a/s02', stand: vorgang(), timer: { id: 'r/a/s02', vorgang: 'r~1', ende: T, dauer: 30 } } } },
  timer: [{ id: 'r/a/s02', vorgang: 'r~1', ende: T + 20 * MIN, dauer: 30 }, { id: 'eins/a/s02', vorgang: null, ende: T - MIN, dauer: 30, still: true }],
  sicherung: { um: T }, laeuten: { endlos: true }, ofen: { grad: 220, art: 'Umluft', um: T },
  vonMir: { r: { sterne: { wert: 4, um: T }, notiz: { wert: 'x'.repeat(280), um: T }, gekocht: ['2026-12-24', '2026-12-26'] }, eins: { sterne: { wert: null, um: T } } }, auslaufend: { eins: true }
});
const TIEF = '['.repeat(5000) + ']'.repeat(5000);
const link = async (paket) => `1${await packe(JSON.stringify({ f: 2, v: T, ...paket }).replace('"TIEF"', TIEF))}`;
const datei = (stand) => JSON.stringify({ art: 'rezepte-stand', format: 2, zeitpunkt: new Date(T).toISOString(), stand });
const setze = (stand) => { for (const k of Object.keys(z)) delete z[k]; Object.assign(z, structuredClone(FORM.leer), structuredClone(stand)); };
const lies = (paket) => liesPaket(paket, entpacke, T);

/** Alles rechnen, was die Seiten beim Zeichnen fragen. */
function rechne() {
  for (const e of planGliederung().datiert) {
    const r = daten.rezepte.find((x) => x.id === e.rezept);
    terminProbe([r.id], '2099-01-02', '19:00', T);
    for (const b of r.bausteine) tagesWahl(r, b);
  }
  for (const tag of ['2099-01-02', heute()]) tagesRechnung(posten(), tag, T);
  ordneEinkauf(T);
  for (const liste of ['*', ...daten.rezepte.map((r) => r.id)]) offeneZeilen(einkaufsBild(liste));
  for (const r of daten.rezepte) { teileZurWahl(r, bereitAuswahl(r)); bereitStand(r, r.bausteine); geraeteZeilen([{ r, bausteine: r.bausteine }]); kochBild(r, r.bausteine, T); }
  for (const jetzt of [T, T + 60 * MIN]) { laeuftGerade(jetzt); laufendesKochen(jetzt); untereZeile({}, jetzt); untereZeile({ tonGesperrt: true }, jetzt); sollWachBleiben(false, jetzt); }
  for (const t of timerListe()) { kapselName(t); assert.ok(timerTeil(t).name[0]); }
  standUebersicht();
}

test('ein heiler Stand kommt unverändert durch die Prüfung', () => {
  const stand = heil();
  assert.deepEqual(pruefeStand(stand, 2, T), { stand, verloren: false });
});

/** Nur gegen echtes Entfalten: Millionen Einträge brauchen viel länger, ein ausgelasteter Rechner nicht. */
const SOFORT = 3000;

test('kurze Links, die sich zu Millionen Einträgen entfalten, werden sofort abgewiesen', async () => {
  const laeufe = (n) => Array(n).fill('0-9999').join();
  const kurzeLaeufe = Array(12000).fill('0-199').join();
  const bomben = {
    bereit: { b: { r: { a: laeufe(12000) } } }, kurz: { b: { r: { a: kurzeLaeufe } } }, vieleTeile: { b: { r: Object.fromEntries(Array.from({ length: 2000 }, (_, i) => [`t${i}`, '0-199'])) } },
    kochen: { g: [{ r: 'r' }], k: { 'r~a': { t: ['a'], f: `0:${laeufe(1500)}`, s: 0 } } }, pausen: { g: [{ r: 'r' }], k: { 'r~a': { t: ['a'], f: 'p '.repeat(40000), s: 0 } } },
    rueckwaerts: { b: { r: { a: '9-0' } } }, plan: { g: Array.from({ length: GRENZEN.plan + 1 }, (_, i) => ({ r: `r${i}` })) },
    timer: { t: Array.from({ length: GRENZEN.timer + 1 }, (_, i) => ({ i: `r/a/s${i}`, e: 0 })) },
    text: { g: [{ r: 'x'.repeat(GRENZEN.text + 1) }] }, tief: { g: [{ r: 'r', _x: 'TIEF' }] }
  };
  for (const [name, paket] of Object.entries(bomben)) {
    const gepackt = await link(paket);
    const ab = performance.now();
    assert.deepEqual(await lies(gepackt), { art: 'unlesbar' }, name);
    assert.ok(performance.now() - ab < SOFORT, `${name}: ${performance.now() - ab} ms`);
  }
});

test('dieselben Grenzen gelten für die Datei', () => {
  const zuViel = {
    lang: `${datei(heil())}${' '.repeat(DATEI_HOECHSTENS)}`, plan: datei({ ...heil(), plan: Array(GRENZEN.plan + 1).fill({ rezept: 'r' }) }),
    haken: datei({ ...heil(), bereit: { r: Object.fromEntries(Array.from({ length: GRENZEN.werte }, (_, i) => [`a:${i}`, true])) } }),
    text: datei({ ...heil(), fremd: 'x'.repeat(GRENZEN.text + 1) }), tief: datei(heil()).replace('"stand":{', `"stand":{"x":${TIEF},`)
  };
  for (const [name, text] of Object.entries(zuViel)) {
    const ab = performance.now();
    assert.deepEqual(liesSicherung(text, T), { art: 'unlesbar' }, name);
    assert.ok(performance.now() - ab < SOFORT, `${name}: ${performance.now() - ab} ms`);
  }
  assert.equal(liesSicherung(datei(heil()), T).art, 'gut');
});

test('das Größte, was echt vorkommt, bleibt unter den Grenzen: zwanzig Gerichte zugleich im Kochen', async () => {
  const schritte = Array.from({ length: 57 }, (_, i) => `s${String(i + 1).padStart(2, '0')}`);
  const kochen = Object.fromEntries(Array.from({ length: 20 }, (_, i) => {
    const keys = schritte.map((s) => `g${i}/a/${s}`);
    return [`g${i}~1`, { anlass: { art: 'gericht', rezept: `g${i}` }, teile: [`g${i}/a`], fertig: keys, bekannt: keys, verlauf: keys, begonnen: T, um: T }];
  }));
  setze({ plan: Object.keys(kochen).map((id) => ({ rezept: id.split('~')[0], datum: null, zeit: '19:00', tage: {} })), kochen });
  const gelesen = await lies(`1${await packe(alsPaketText([], T))}`);
  assert.deepEqual([gelesen.art, gelesen.stand.kochen], ['gut', kochen]);
});

test('falsche Arten: Das Feld oder der Eintrag fällt weg, der Rest bleibt', () => {
  const mit = (aendere) => { const s = heil(); aendere(s); return pruefeStand(s, 2, T); };
  const boese = { toString: 1, valueOf: 1 };
  for (const feld of ['id', 'vorgang', 'ende', 'dauer']) {
    const { stand, verloren } = mit((s) => { s.timer[0][feld] = boese; });
    assert.deepEqual([stand.timer.map((t) => t.id), verloren], [['eins/a/s02'], true], feld);
  }
  assert.deepEqual(mit((s) => { s.timer[0].ende = 1e300; }).stand.timer.length, 1);
  assert.deepEqual(mit((s) => { s.timer[0].dauer = -5; }).stand.timer[0], { id: 'r/a/s02', vorgang: 'r~1', ende: T + 20 * MIN });
  assert.deepEqual(mit((s) => { s.timer.push({ ...s.timer[0], ende: 5e11 }); }).stand.timer.length, 2, 'je Schritt ein Timer');
  assert.deepEqual(mit((s) => { s.timer[0].id = 'constructor/a/s01'; }).stand.timer.length, 1);
  const k = mit((s) => { Object.assign(s.kochen['r~1'], { von: 'javascript:alert(1)', um: 1e300, ausPause: boese, fremd: 1, erschienen: ['x', 'r/a/s02', 'r/a/s02'] }); }).stand.kochen['r~1'];
  assert.deepEqual([k.von, k.um, k.ausPause, k.fremd, k.erschienen, k.jetzt], [undefined, undefined, undefined, undefined, ['r/a/s02'], 'r/b/s01']);
  assert.deepEqual(mit((s) => { s.kochen['r~1'].teile = boese; }), { ...mit((s) => { s.kochen = {}; }), verloren: true });
  assert.deepEqual(mit((s) => { s.einkauf.r = { zukauf: { a: 'ja' }, auswahl: { x: 1, y: false } }; s.erledigt.eins = { a: 7 }; }).stand.einkauf.r, { zukauf: {}, auswahl: { y: false } });
  for (const [name, plan] of Object.entries({ datum: { datum: '2026-02-31' }, monat: { datum: '2026-99-01' }, zeit: { zeit: '99:99' }, tage: { tage: { a: boese } }, rezept: { rezept: boese }, eigen: { rezept: '__proto__' } })) {
    assert.equal(mit((s) => { Object.assign(s.plan[0], plan); }), null, name);
  }
  for (const wert of [1e308, 0, boese]) assert.equal(mit((s) => { s.portionen.r = wert; }), null);
});

test('zufällig verformte Stände: Prüfen wirft nie, und mit dem, was durchkommt, rechnet die App ohne Fehler', async (t) => {
  t.mock.method(console, 'error', () => {});
  t.mock.method(console, 'warn', () => {});
  let x = 7;
  const w = (n) => (x = (x * 48271) % 2147483647) % n;
  const gift = [null, 0, -1, 1e300, 0.5, '', 'pause', 'r/a/s01', 'r/a', '__proto__', 'constructor', 'x'.repeat(300), true, [], {}, [null], [7], ['pause'], { toString: 1, valueOf: 1 }, { a: { a: 1 } }, '2099-01-02',
    T, 'r~1', JSON.parse('{"__proto__":{"a":1},"constructor":{"b":true}}')];
  const stellen = (o, liste = []) => { for (const k of Object.keys(o)) { liste.push([o, k]); if (o[k] && typeof o[k] === 'object') stellen(o[k], liste); } return liste; };
  const verforme = (o) => {
    for (let n = 1 + w(3); n; n--) {
      const alle = stellen(o);
      if (!alle.length) return o;
      const [wo, k] = alle[w(alle.length)];
      if (w(5) === 0) delete wo[k];
      else if (w(4) === 0) wo[Array.isArray(wo) ? wo.length : ['r', 'constructor', 'neu~1', 'art'][w(4)]] = structuredClone(wo[k]);
      else wo[k] = structuredClone(gift[w(gift.length)]);
    }
    return o;
  };
  const durch = { datei: 0, link: 0, format1: 0 };
  for (let n = 0; n < 3000; n++) {
    const art = ['datei', 'link', 'format1'][n % 3];
    let gelesen;
    let quelle;
    setze(heil());
    if (art === 'datei') gelesen = liesSicherung(quelle = datei(verforme(heil())), T);
    else if (art === 'link') {
      const p = verforme(JSON.parse(alsPaketText([], T)));
      quelle = JSON.stringify(p);
      gelesen = await liesPaket('1uAAAA', async () => quelle, T);
    } else {
      const alt = { ...heil(), kochen: { r: { 'a,b': { i: 1, um: T, fertig: [0], jetzt: 1, verlauf: [0], von: '#/plan' } } }, timer: [{ id: 'r:0', rezept: 'r', baustein: 'a', nr: 0, liste: 'a,b', ende: T + MIN }] };
      gelesen = liesSicherung(quelle = JSON.stringify({ ...JSON.parse(datei(verforme(alt))), format: 1 }), T);
    }
    if (gelesen.art !== 'gut') continue;
    durch[art]++;
    try {
      standUebersicht(gelesen.stand, T);
      const { art: ergebnis } = art === 'link' ? uebernimm(gelesen, T) : ladeSicherung(gelesen, T);
      assert.equal(ergebnis, 'geladen');
      raeumeTimer(T);
      rechne();
      for (const timer of timerListe()) zeigeTimer(timer.id, null, T);
      for (const r of daten.rezepte) zurueckBlaettern(r, r.bausteine, T);
      raeumeQuittierte(T);
      rechne();
    } catch (fehler) { throw new Error(`Fall ${n} (${art}): ${fehler.stack}\n${quelle}`); }
  }
  for (const [art, n] of Object.entries(durch)) assert.ok(n > 200, `${art}: nur ${n} kamen durch`);
});
