// Das Blatt „Sichern und übertragen": was die Knöpfe auslösen und was sie sagen. Die Fachlogik prüft sicherung.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { speicher, mitIds } from './umgebung.mjs';
import { fenster } from './fenster.mjs';
import { Teil, meldungsKnopf, meldungsText } from './seite.mjs';

const PLATZ = 'rezepte.zustand';
localStorage.removeItem = (k) => { delete speicher[k]; };

/** Gerade so viel Browser, wie Blatt und Meldung brauchen. */
const teile = { hinweis: new Teil(), meldung: new Teil() };
const { meldung } = teile;
globalThis.location = { hash: '#/plan' };
const bestellt = [];
let geteilt = null;
globalThis.window = new EventTarget();
globalThis.history = { state: null, pushState() {}, back() {} };
globalThis.document = { visibilityState: 'visible', getElementById: (id) => teile[id], createElement: () => new Teil(), documentElement: new Teil(), querySelector: () => null };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
  onLine: true, canShare: () => true, share: async ({ files }) => { geteilt = files[0]; },
  serviceWorker: { addEventListener() {}, ready: Promise.resolve({ active: { postMessage: ({ fotos }, [port]) => { bestellt.push(...fotos); port.postMessage(true); port.close(); } } }) }
} });

const rezept = (id) => ({ id, titel: id, portionen: 2, bild: `bilder/${id}.jpg`, bausteine: [{ id: 'a', name: 'A', zutaten: [], schritte: mitIds([{ text: 'a1' }]) }] });

let zaehler = 0;
async function oeffne() {
  const name = `b${++zaehler}`;
  const m = (pfad) => fenster(name, pfad);
  const f = {
    stand: await m('modell/stand.js'), plan: await m('modell/plan.js'), sicherung: await m('modell/sicherung.js'), einstieg: await m('kern/einstieg.js'), timer: await m('modell/timer.js'),
    kern: await m('kern/blatt.js'), knopf: (await m('ansichten/teile/sicherungsblatt.js')).sicherungsAktionen, html: (await m('ansichten/teile/sicherungsblatt.js')).sicherungsBlatt
  };
  Object.assign((await m('modell/rezepte.js')).daten, { stand: '2026-12-26T08:00:00.000Z', rezepte: ['r', 'eins', 'zwei'].map(rezept), schrittnummern: { r: ['a/s01'] } });
  (await m('modell/umwandlung.js')).wandleAltenStand();
  f.einstieg.richteEinstiegEin({ neuLesen: f.stand.neuLesen });
  return f;
}
const leeren = () => { for (const k of Object.keys(speicher)) delete speicher[k]; };
const rezepteIn = (stand) => stand.plan.map((e) => e.rezept);

/** Ein Gerät mit „zwei" im Plan, das eine Sicherung mit „r" lädt und die Meldung mit „Rückgängig" zeigt. */
async function geladen(timer = []) {
  leeren();
  const a = await oeffne();
  a.stand.z.timer = timer;
  a.plan.inDenPlan('r');
  const gelesen = a.sicherung.liesSicherung(a.sicherung.alsSicherung().text);
  a.plan.ausDemPlan('r');
  a.plan.inDenPlan('zwei');
  a.kern.oeffneBlatt({ art: 'sicherung', seite: 'laden', gelesen });
  assert.equal(a.knopf.sicherungErsetzen(), true);
  assert.deepEqual([meldungsText(meldung), rezepteIn(a.stand.z)], ['Sicherung geladen.', ['r']]);
  return { a, rueckgaengig: () => meldungsKnopf(meldung).horcher.click() };
}

test('Speichern: In die Datei kommt, was ein anderes Fenster zuletzt gespeichert hat', async () => {
  leeren();
  const a = await oeffne();
  const b = await oeffne();
  b.plan.inDenPlan('eins');
  assert.deepEqual(rezepteIn(a.stand.z), [], 'dieses Fenster weiß noch nichts davon');
  assert.equal(await a.knopf.sicherungSpeichern(), true);
  assert.deepEqual(rezepteIn(JSON.parse(await geteilt.text()).stand), ['eins']);
  assert.notEqual(a.sicherung.letzteSicherung(), null);
});

test('Speichern: Hat der Speicher ein neueres Format, entsteht keine Datei', async () => {
  leeren();
  const a = await oeffne();
  a.plan.inDenPlan('eins');
  speicher[PLATZ] = JSON.stringify({ ...JSON.parse(speicher[PLATZ]), format: 99 });
  geteilt = null;
  assert.equal(await a.knopf.sicherungSpeichern(), false);
  assert.equal(geteilt, null);
});

test('Ersetzen lädt die Fotos der geplanten Gerichte vor; „Rückgängig" holt den alten Plan zurück', async () => {
  bestellt.length = 0;
  const { a, rueckgaengig } = await geladen();
  await new Promise((fertig) => { setTimeout(fertig, 20); });
  assert.deepEqual(bestellt, ['bilder/r.jpg']);
  rueckgaengig();
  assert.deepEqual(rezepteIn(a.stand.z), ['zwei']);
  assert.equal(meldung.hidden, true);
});

test('„Rückgängig" nach einer Änderung sagt, dass es nicht mehr geht', async () => {
  const { a, rueckgaengig } = await geladen();
  a.plan.inDenPlan('eins');
  rueckgaengig();
  assert.deepEqual(rezepteIn(a.stand.z), ['r', 'eins']);
  assert.deepEqual([meldung.hidden, meldungsText(meldung)], [false, 'Seit dem Laden wurde etwas geändert. Rückgängig geht nicht mehr.']);
});

test('„Rückgängig" bei vollem Speicher sagt es', async () => {
  const { a, rueckgaengig } = await geladen();
  const { setItem } = localStorage;
  localStorage.setItem = () => { throw new Error('voll'); };
  try { rueckgaengig(); } finally { localStorage.setItem = setItem; }
  assert.deepEqual(rezepteIn(a.stand.z), ['r']);
  assert.equal(meldung.hidden, false);
  assert.match(meldungsText(meldung), /^Der Speicher dieses Geräts ist voll\./);
});

test('„Rückgängig" geht auch, wenn inzwischen ein Timer abgelaufen und mit „Ton aus" quittiert ist', async () => {
  const { a, rueckgaengig } = await geladen([{ id: 'r/a/s01', vorgang: null, ende: Date.now() + 60000, dauer: 1 }]);
  a.timer.stelleAlleStill(Date.now() + 120000);
  assert.equal(a.stand.z.timer[0].still, true);
  rueckgaengig();
  assert.deepEqual(rezepteIn(a.stand.z), ['zwei']);
});

test('Meldung und Ablaufzeile haben ihren Platz unter dem Kopf des Blatts', async () => {
  const a = await oeffne();
  a.kern.oeffneBlatt({ art: 'sicherung', seite: 'start' });
  window.matchMedia = () => ({ matches: false });
  const html = a.html();
  assert.ok(html.indexOf('sicherkopf') < html.indexOf('blattlage'));
  assert.ok(html.indexOf('blattlage') < html.indexOf('sicherinhalt'));
  assert.equal(html.split('data-meldung').length, 2, 'nur einmal');
});

test('Kennt das Gerät ein Gericht nicht, steht „Neu laden" vorn und das Übernehmen daneben', async () => {
  leeren();
  const a = await oeffne();
  window.matchMedia = () => ({ matches: false });
  const stand = (rid) => ({ ...structuredClone(a.stand.z), plan: [{ rezept: rid, datum: null, tage: {} }] });
  for (const [seite, trotzdem] of [['laden', 'sicherungErsetzen'], ['uebernehmen', 'planUebernehmen']]) {
    const zeige = (rid) => {
      a.kern.oeffneBlatt({ art: 'sicherung', seite, gelesen: { art: 'gut', stand: stand(rid), vom: Date.now(), verloren: false, frisch: true, ohne: ['auswahl'] } });
      return a.html();
    };
    const haupt = (html) => /class="[^"]*\bhaupt\b[^"]*" data-aktion="(\w+)"/.exec(html)[1];
    const fremd = zeige('neues-rezept');
    assert.match(fremd, /1 Gericht kennt dieses Gerät noch nicht/);
    assert.match(haupt(fremd), /neuLaden/i);
    assert.ok(fremd.includes(`data-aktion="${trotzdem}"`));
    const vertraut = zeige('r');
    assert.equal(haupt(vertraut), trotzdem);
    assert.ok(!vertraut.includes('kennt dieses Gerät'));
    assert.equal(vertraut.includes('Einkaufshaken sind nicht dabei.'), seite === 'uebernehmen');
    assert.match(vertraut, /aria-label="Zurück: Sichern und übertragen">.*<span>Sichern<\/span>/);
  }
});
