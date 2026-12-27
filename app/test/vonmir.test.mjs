// Portionen je Gericht (Regler, Termin, Plan verlassen, laufendes Kochen) und „Von mir": Sterne, Notiz, Kochtage samt
// Sicherung, Übergabe und älteren Ständen (konzept-verbesserung.md 9.2, 9.3, 10.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { speicher, mitIds } from './umgebung.mjs';
import { fenster } from './fenster.mjs';

const { adresse, paketAus } = await import('../js/adressen.js');
const { packe, entpacke } = await import('../js/dienste/packen.js');
const PLATZ = 'rezepte.zustand';
const T = new Date(2026, 11, 26, 12).getTime();
const TAG = 24 * 3600000;
localStorage.removeItem = (k) => { delete speicher[k]; };
globalThis.window = { addEventListener() {} };

const rezept = (id, mehr) => ({ id, titel: id, portionen: 2, bausteine: [
  { id: 'jus', name: 'Jus', vorab: { tage: 0 }, arbeit: 5, zutaten: [{ menge: 100, einheit: 'g', name: 'Zwiebeln', vorbereitung: 'fein' }], schritte: mitIds([{ text: 'j1' }]) },
  { id: 'ruhe', name: 'Ruhe', vorab: { tage: 0 }, arbeit: 5, zutaten: [], schritte: mitIds([{ text: 'r1' }, { text: 'r2', timer: 30, frei: true }]) },
  { id: 'teller', name: 'Teller', vorab: { tage: 0 }, arbeit: 5, zutaten: [{ menge: 50, einheit: 'g', name: 'Zwiebeln' }, { menge: 1, einheit: 'EL', name: 'Öl', vorbereitung: 'mild' }], schritte: mitIds([{ text: 't1' }]) }
], ...mehr });

let zaehler = 0;
async function geraet({ bleibt = false } = {}) {
  if (!bleibt) for (const k of Object.keys(speicher)) delete speicher[k];
  const name = `v${++zaehler}`;
  const m = (pfad) => fenster(name, `modell/${pfad}.js`);
  const f = {};
  for (const modul of ['stand', 'rezepte', 'portionen', 'vonmir', 'plan', 'kochfolge', 'kochen', 'abschluss', 'lebenslauf', 'sicherung', 'uebergabe', 'einkauf', 'tagesplan']) f[modul] = await m(modul);
  Object.assign(f.rezepte.daten, { stand: '2026-12-26T08:00:00.000Z', rezepte: [rezept('r'), rezept('x'), rezept('gans', { portionen: 4, ansatz: 6 })], schrittnummern: { r: ['jus/s01'] } });
  (await m('umwandlung')).wandleAltenStand();
  [f.r, f.x, f.gans] = f.rezepte.daten.rezepte;
  f.z = f.stand.z;
  f.teil = (id) => f.r.bausteine.find((b) => b.id === id);
  return f;
}
const zahl = (f, r = f.r) => f.rezepte.portionen(r);

// ---------- Portionen ----------

test('Eine Zahl je Gericht: Der Regler auf der Rezeptseite gilt für Teile, Plan, Einkauf und Termin', async () => {
  const f = await geraet();
  for (let i = 0; i < 4; i++) f.portionen.stellePortionen(f.r, 1);
  assert.deepEqual([zahl(f), f.rezepte.faktor(f.r), f.rezepte.andereZahl(f.r)], [6, 3, true]);
  f.plan.setzeTermin(['r'], '2099-01-02', '19:00');
  assert.equal(zahl(f), 6, 'die Zahl gilt beim Einplanen weiter');
  assert.equal(f.einkauf.alleZutaten(f.r)[0].menge, 450);
  assert.deepEqual(f.portionen.portionenWahl(f.r, { mitTermin: true }).saetze, ['Gilt auch für den Termin am Fr 2.1.']);
});

test('Termin-Blatt: Die Zahl gilt mit dem Setzen, die Meldung nennt sie nur, wenn sie neu ist, und „Rückgängig" stellt sie zurück', async () => {
  const f = await geraet();
  const { umgelegt, zahl: neu, rueckgaengig } = f.plan.setzeTermin(['r'], '2099-01-02', '19:00', 6);
  assert.deepEqual([neu, zahl(f)], [6, 6]);
  assert.equal(f.plan.terminText('2099-01-02', umgelegt, neu), 'Termin Fr 2.1. · 6\u00a0Portionen');
  rueckgaengig();
  assert.deepEqual([f.z.plan, zahl(f)], [[], 2]);
  assert.equal(f.plan.setzeTermin(['r'], '2099-01-02', '19:00', 2).zahl, null);
  f.plan.setzeTermin(['r'], null);
  assert.equal(zahl(f), 2);
});

test('Ansätze: Regler und Satz folgen der Zahl, auch bevor sie im Termin-Blatt gesetzt ist', async () => {
  const f = await geraet();
  const wahl = f.portionen.portionenWahl(f.gans, { n: 7 });
  assert.deepEqual([wahl.zahl, wahl.weniger, wahl.mehr], [7, 6, 8]);
  assert.deepEqual(wahl.saetze, ['Für 7 bis 12 Portionen wird alles verdoppelt.']);
  assert.equal(zahl(f, f.gans), 4);
  f.rezepte.setzePortionen(f.gans, 6);
  assert.deepEqual([f.rezepte.faktor(f.gans), f.rezepte.andereZahl(f.gans)], [1, true], 'gezeigt wird die Zahl auch ohne Umrechnung');
});

test('Verlässt ein Gericht den Plan, gilt wieder die Zahl des Rezepts; „Rückgängig" holt beides', async () => {
  const f = await geraet();
  f.plan.setzeTermin(['r'], '2099-01-02', '19:00', 6);
  const { rueckgaengig } = f.plan.ausDemPlan('r');
  assert.deepEqual([zahl(f), f.z.portionen, f.z.auslaufend], [2, {}, {}]);
  rueckgaengig();
  assert.deepEqual([zahl(f), f.z.plan.length], [6, 1]);
});

test('Beim Kochen ist die Zahl gesperrt, auch im Termin-Blatt', async () => {
  const f = await geraet();
  f.plan.setzeTermin(['r'], '2099-01-02', '19:00', 6);
  f.kochfolge.weiter(f.r, f.r.bausteine);
  const wahl = f.portionen.portionenWahl(f.r);
  assert.deepEqual([wahl.weniger, wahl.mehr], [null, null]);
  assert.deepEqual(wahl.saetze, ['Wird gerade gekocht. Die Menge lässt sich danach wieder ändern.']);
  f.portionen.stellePortionen(f.r, 1);
  assert.equal(f.plan.setzeTermin(['r'], '2099-01-02', '20:00', 8).zahl, null);
  assert.equal(zahl(f), 6);
});

test('Aus dem Plan genommen, während gekocht wird: Die Mengen bleiben bis zum Ende, dann gilt das Rezept', async () => {
  const f = await geraet();
  f.plan.setzeTermin(['r'], '2099-01-02', '19:00', 6);
  f.kochfolge.weiter(f.r, f.r.bausteine);
  f.plan.ausDemPlan('r');
  assert.deepEqual([zahl(f), f.z.auslaufend], [6, { r: true }]);
  f.lebenslauf.ordneKochstand();
  assert.equal(zahl(f), 6);
  f.abschluss.verwirf(Object.keys(f.z.kochen)[0]);
  assert.deepEqual([zahl(f), f.z.auslaufend], [2, {}]);
});

test('Aus dem Plan genommen, „Fertig" mit laufender Wartezeit: Bis zum Ablauf gesperrt; eine danach gestellte Zahl nimmt „Erledigt" nicht mit', async () => {
  const f = await geraet();
  f.plan.setzeTermin(['r'], '2099-01-02', '19:00', 6);
  const ruhe = [f.teil('ruhe')];
  f.kochfolge.weiter(f.r, ruhe, T);
  f.kochfolge.weiter(f.r, ruhe, T);
  f.plan.ausDemPlan('r');
  f.abschluss.fertigGekocht(f.r, ruhe, T);
  assert.deepEqual([zahl(f), f.z.auslaufend], [6, { r: true }]);
  assert.equal(f.portionen.portionenSperre(f.r, T + 60000), 'Ruhe wartet noch. Die Menge lässt sich danach wieder ändern.');
  assert.equal(f.portionen.portionenSperre(f.r, T + 31 * 60000), null);
  f.rezepte.setzePortionen(f.r, 4);
  f.abschluss.erledigeWartenden(f.r, f.teil('ruhe'), T + 32 * 60000);
  assert.deepEqual([zahl(f), f.z.auslaufend], [4, {}]);
});

test('Ein falsches Feld in „Von mir" kostet nur sich selbst', async () => {
  const f = await geraet();
  const stand = { ...structuredClone(f.z), format: 2, vonMir: { r: { sterne: 'fünf', notiz: { wert: 'gut', um: T }, gekocht: ['2026-12-24'] }, x: { sterne: { wert: 4, um: T }, notiz: 7, gekocht: 'nie' }, gans: 5 } };
  speicher[PLATZ] = JSON.stringify(stand);
  const g = await geraet({ bleibt: true });
  assert.deepEqual(g.z.vonMir, { r: { notiz: { wert: 'gut', um: T }, gekocht: ['2026-12-24'] }, x: { sterne: { wert: 4, um: T } } });
});

test('Wieder eingeplant, bevor das Kochen endet: Die Zahl bleibt', async () => {
  const f = await geraet();
  f.plan.setzeTermin(['r'], '2099-01-02', '19:00', 6);
  f.kochfolge.weiter(f.r, f.r.bausteine);
  f.plan.ausDemPlan('r');
  f.plan.setzeTermin(['r'], '2099-01-03', '19:00');
  f.abschluss.verwirf(Object.keys(f.z.kochen)[0]);
  assert.deepEqual([zahl(f), f.z.auslaufend], [6, {}]);
});

test('„Fertig" nimmt das Gericht aus dem Plan und setzt die Zahl zurück; ohne Plan bleibt sie', async () => {
  const f = await geraet();
  const teile = [f.teil('jus'), f.teil('teller')];
  const koche = () => { for (let i = 0; i < 2; i++) f.kochfolge.weiter(f.r, teile, T); return f.abschluss.fertigGekocht(f.r, teile, T); };
  f.rezepte.setzePortionen(f.r, 6);
  koche();
  assert.equal(zahl(f), 6, 'nie eingeplant');
  f.plan.setzeTermin(['r'], '2099-01-02', '19:00');
  f.rezepte.hakeAb(f.r, 'ruhe', true);
  assert.equal(koche().ausDemPlan, true);
  assert.equal(zahl(f), 2);
});

test('Alle Zutaten: über alle Teile zusammengezählt; die Vorbereitung nur, wo die Zutat einmal vorkommt', async () => {
  const f = await geraet();
  f.rezepte.hakeAb(f.r, 'jus', true);
  const zeilen = f.einkauf.alleZutaten(f.r);
  assert.deepEqual(zeilen.map((x) => [x.name, x.menge, x.einheit, x.vorbereitung]), [['Zwiebeln', 150, 'g', undefined], ['Öl', 1, 'EL', 'mild']]);
  assert.match(f.einkauf.herkunftText(zeilen[0]), /Jus.*Teller/);
});

test('Alle Zutaten: Steht eine Zutat zweimal im selben Teil mit verschiedener Verwendung, gilt keine für die Summe', async () => {
  const f = await geraet();
  const teil = f.r.bausteine[0];
  teil.zutaten.push({ menge: 15, einheit: 'g', name: 'Mehl', vorbereitung: 'für das Kochstück' }, { menge: 255, einheit: 'g', name: 'Mehl' },
    { menge: 5, einheit: 'g', name: 'Salz', vorbereitung: 'fein' }, { menge: 5, einheit: 'g', name: 'Salz', vorbereitung: 'fein' });
  const zeilen = f.einkauf.alleZutaten(f.r);
  const zeile = (name) => zeilen.find((x) => x.name === name);
  assert.deepEqual([zeile('Mehl').menge, zeile('Mehl').vorbereitung], [270, undefined]);
  assert.deepEqual([zeile('Salz').menge, zeile('Salz').vorbereitung], [10, 'fein']);
});

// ---------- Sterne, Notiz, Kochtage ----------

test('Sterne und Notiz: setzen, ändern, entfernen; jeder Eintrag merkt sich, wann', async () => {
  const f = await geraet();
  assert.deepEqual(f.vonmir.vonMir(f.r), { sterne: null, notiz: '', zuletzt: null, wieOft: 0 });
  f.vonmir.setzeSterne(f.r, 4, T);
  f.vonmir.setzeNotiz(f.r, '  mehr Zitrone\r\nweniger Salz ', T + 1);
  assert.deepEqual(f.z.vonMir.r, { sterne: { wert: 4, um: T }, notiz: { wert: 'mehr Zitrone\nweniger Salz', um: T + 1 } });
  f.vonmir.setzeSterne(f.r, 4, T + 5);
  assert.equal(f.z.vonMir.r.sterne.um, T, 'nichts geändert, keine neue Zeit');
  f.vonmir.setzeSterne(f.r, null, T + 6);
  f.vonmir.setzeNotiz(f.r, ' ', T + 7);
  assert.deepEqual(f.z.vonMir.r, { sterne: { wert: null, um: T + 6 }, notiz: { wert: null, um: T + 7 } });
  assert.equal(f.vonmir.hatVonMir(), false);
  f.vonmir.setzeNotiz(f.r, `${'a'.repeat(279)}😀`);
  assert.equal(f.vonmir.vonMir(f.r).notiz, 'a'.repeat(279), 'höchstens 280, kein halbes Zeichen');
});

test('„Fertig" trägt den Tag ein, wenn das Gericht fertig ist, je Tag einmal; „Rückgängig" nimmt ihn zurück', async () => {
  const f = await geraet();
  const koche = (teile, jetzt) => { for (const _ of teile) f.kochfolge.weiter(f.r, teile, jetzt); return f.abschluss.fertigGekocht(f.r, teile, jetzt); };
  koche([f.teil('jus')], T - TAG);
  assert.equal(f.vonmir.vonMir(f.r).zuletzt, null, 'nur ein vorbereiteter Teil');
  const { rueckgaengig } = koche([f.teil('teller')], T);
  assert.deepEqual(f.z.vonMir.r.gekocht, ['2026-12-26']);
  rueckgaengig();
  assert.equal(f.vonmir.vonMir(f.r).wieOft, 0);
  koche([f.teil('teller')], T);
  koche([f.teil('teller')], T + 3600000);
  koche([f.teil('teller')], T + 5 * TAG);
  assert.deepEqual(f.vonmir.vonMir(f.r), { sterne: null, notiz: '', zuletzt: '2026-12-31', wieOft: 2 });
});

test('Ein Teil, der nach dem Anrichten fertig wird, zählt das Essen nicht noch einmal', async () => {
  const f = await geraet();
  f.plan.setzeTermin(['r'], '2026-12-26', '19:00');
  f.rezepte.hakeAb(f.r, 'ruhe', true);
  f.kochfolge.weiter(f.r, [f.teil('teller')], T);
  f.abschluss.fertigGekocht(f.r, [f.teil('teller')], T);
  f.kochfolge.weiter(f.r, [f.teil('jus')], T + TAG);
  assert.equal(f.abschluss.fertigGekocht(f.r, [f.teil('jus')], T + TAG).ausDemPlan, true);
  assert.deepEqual(f.z.vonMir.r.gekocht, ['2026-12-26']);
});

test('Zusammenführen: je Angabe der neuere Eintrag, auch ein entfernter; Kochtage kommen zusammen; Zukunft gilt als jetzt', async () => {
  const { vonmir } = await geraet();
  const hier = { a: { sterne: { wert: 3, um: 10 }, notiz: { wert: null, um: 30 }, gekocht: ['2026-01-02'] }, b: { sterne: { wert: 1, um: 5 } } };
  const dort = { a: { sterne: { wert: 5, um: 20 }, notiz: { wert: 'alt', um: 20 }, gekocht: ['2026-01-01', '2026-01-02'] }, c: { notiz: { wert: 'neu', um: 999 } } };
  assert.deepEqual(vonmir.fuehreZusammen(hier, dort, 100), {
    a: { sterne: { wert: 5, um: 20 }, notiz: { wert: null, um: 30 }, gekocht: ['2026-01-01', '2026-01-02'] },
    b: { sterne: { wert: 1, um: 5 } }, c: { notiz: { wert: 'neu', um: 100 } }
  });
});

test('Sicherung: Der neuere Eintrag gilt; eine ältere Datei ohne Sterne löscht nichts; „Rückgängig" stellt alles her', async () => {
  const a = await geraet();
  a.vonmir.setzeSterne(a.r, 5, T);
  a.vonmir.setzeNotiz(a.r, 'aus der Datei', T);
  const { text } = a.sicherung.alsSicherung(T);
  const b = await geraet();
  b.vonmir.setzeSterne(b.r, 2, T + 1000);
  b.vonmir.setzeNotiz(b.x, 'nur hier', T);
  const vorher = structuredClone(b.z.vonMir);
  const { rueckgaengig } = b.sicherung.ladeSicherung(b.sicherung.liesSicherung(text, T + 2000), T + 2000);
  assert.deepEqual([b.vonmir.vonMir(b.r).sterne, b.vonmir.vonMir(b.r).notiz, b.vonmir.vonMir(b.x).notiz], [2, 'aus der Datei', 'nur hier']);
  rueckgaengig();
  assert.deepEqual(b.z.vonMir, vorher);

  const alt = JSON.parse(text);
  for (const feld of ['vonMir', 'auslaufend']) delete (alt.stand ?? alt)[feld];
  assert.ok(!JSON.stringify(alt).includes('vonMir'));
  const gelesen = b.sicherung.liesSicherung(JSON.stringify(alt), T + 3000);
  assert.equal(b.vonmir.hatVonMir(gelesen.stand), false);
  b.sicherung.ladeSicherung(gelesen, T + 3000);
  assert.deepEqual(b.z.vonMir, vorher);
});

test('Fremde Datei: Falsche Sterne, zu lange Notizen und erfundene Tage kommen nicht herein', async () => {
  const a = await geraet();
  a.vonmir.setzeSterne(a.r, 5, T);
  const datei = JSON.parse(a.sicherung.alsSicherung(T).text);
  const stand = datei.stand ?? datei;
  stand.vonMir = { r: { sterne: { wert: 9, um: T } }, x: { notiz: { wert: 'a'.repeat(281), um: T } }, gans: { gekocht: ['gestern'] } };
  let ergebnis = {};
  try { ergebnis = a.sicherung.liesSicherung(JSON.stringify(datei), T).stand?.vonMir ?? {}; } catch { /* ganz abgelehnt ist auch recht */ }
  assert.equal(a.vonmir.hatVonMir({ vonMir: ergebnis }), false);
});

test('Übergabe: Sterne und Notizen reisen nicht mit und bleiben auf dem Zielgerät; dessen Portionen enden mit seinem Plan', async () => {
  const a = await geraet();
  a.plan.setzeTermin(['r'], '2099-01-02', '19:00', 6);
  a.vonmir.setzeNotiz(a.r, 'geheim', T);
  assert.doesNotMatch(a.uebergabe.alsPaketText([], T), /geheim|vonMir/);
  const { link } = await a.uebergabe.macheLinks({ packe, alsUrl: (p) => `https://birnify.github.io/rezepte/${adresse.uebernahme(p)}` }, T);
  const b = await geraet();
  b.plan.setzeTermin(['x'], '2099-01-02', '19:00', 8);
  b.vonmir.setzeSterne(b.r, 3, T);
  const vorher = structuredClone(b.z.vonMir);
  b.uebergabe.uebernimm(await b.uebergabe.liesPaket(paketAus(link.url), entpacke, T), T);
  assert.deepEqual([zahl(b), zahl(b, b.x)], [6, 2]);
  assert.deepEqual(b.z.vonMir, vorher);
});

test('Alter Stand ohne die Felder: Plan und Portionen bleiben, wie sie sind; Kaputtes kostet nur sich selbst', async () => {
  const a = await geraet();
  a.plan.setzeTermin(['r'], '2099-01-02', '19:00', 6);
  a.rezepte.setzePortionen(a.x, 5);
  const alt = JSON.parse(speicher[PLATZ]);
  delete alt.vonMir; delete alt.auslaufend;
  speicher[PLATZ] = JSON.stringify(alt);
  const b = await geraet({ bleibt: true });
  b.lebenslauf.ordneKochstand();
  assert.deepEqual([zahl(b), zahl(b, b.x), b.z.plan[0].datum, b.z.vonMir], [6, 5, '2099-01-02', {}]);

  alt.vonMir = { r: { sterne: { wert: 'viele', um: 1 } }, x: { sterne: { wert: 4, um: 1 } } };
  speicher[PLATZ] = JSON.stringify(alt);
  const c = await geraet({ bleibt: true });
  assert.deepEqual([c.z.vonMir, zahl(c)], [{ x: { sterne: { wert: 4, um: 1 } } }, 6]);
});
