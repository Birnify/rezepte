// Kochwasser rechtzeitig: Regeln `wasser-frueh` und `wasser-timer` (werkzeug/wasser.mjs), an kleinen erfundenen Rezepten.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';
import { pruefeWasser, wassermenge } from '../../werkzeug/wasser.mjs';
import { zeile, istHinweis } from '../../werkzeug/format7.mjs';

const schritt = (text, mehr = {}) => ({ text, timer: null, waehrend: null, ...mehr });
const warten = (text, timer, mehr = {}) => schritt(text, { timer, frei: true, ...mehr });
const auf = (menge = '**2 l** ', timer = 5) => warten(`${menge}Wasser aufkochen.`, timer);
/** Ein Rezept mit einem Teil; die Schritte heißen s01, s02 … */
const rezept = (...schritte) => ({
  id: 'probe', titel: 'Probe', portionen: 2, bausteine: [{
    id: 'a', name: 'Nudeln', vorab: { tage: 0, text: 'am Tag', lagerung: null, hinweis: null }, zutaten: [],
    schritte: schritte.map((s, i) => ({ id: `s${String(i + 1).padStart(2, '0')}`, ...s }))
  }]
});
const pruefe = (...schritte) => pruefeWasser([rezept(...schritte)]);
const regeln = (x) => x.warnungen.map((m) => m.regel);
/** Handarbeit, die sicher länger als 3 Minuten dauert. */
const arbeit = () => warten('Die Sauce köcheln lassen.', 20);
const nudeln = schritt('Die Nudeln im Salzwasser kochen.');

test('wasser-frueh: Wasser lange vor Gebrauch meldet, rechtzeitig nicht', () => {
  // Gebraucht ist das Wasser erst, wenn etwas hineinkommt: Die Sauce dazwischen lässt es 20 Minuten leer kochen.
  assert.deepEqual(regeln(pruefe(auf(), arbeit(), nudeln)), ['wasser-frueh']);
  assert.deepEqual(regeln(pruefe(auf(), schritt('Die Sauce aufkochen.'), schritt('Käse reiben.'))), [], 'nichts kommt ins Wasser');
  const leer = pruefe(auf(), schritt('Zwiebeln würfeln.', { waehrend: 'a/s01' }), warten('Dünsten.', 20, { waehrend: 'a/s01' }), nudeln);
  assert.deepEqual(regeln(leer), ['wasser-frueh']);
  assert.match(zeile(leer.warnungen[0]), /^\[wasser-frueh\] probe\.json, a\/s01: Das Wasser kocht um 0:05, gebraucht wird es erst 0:\d\d \(\d+ Min\. leer\)\. Den Topf später einschalten\.$/);
  assert.deepEqual(regeln(pruefe(auf(), nudeln)), []);
});

test('wasser-frueh: Ketten per waehrend zählen nicht als Gebrauch', () => {
  const kette = [auf(), warten('Rösten.', 2, { waehrend: 'a/s01' }), warten('Dünsten.', 30, { waehrend: 'a/s02' })];
  assert.deepEqual(regeln(pruefe(...kette, nudeln)), ['wasser-frueh']);
  assert.deepEqual(regeln(pruefe(...kette)), [], 'kein Folgeschritt im Teil');
  assert.deepEqual(regeln(pruefe(auf())), []);
});

test('wasser-frueh: Nur was ins Wasser kommt, braucht es', () => {
  const nach = (text) => regeln(pruefe(auf(), schritt(text), arbeit(), schritt('Die Nudeln im Salzwasser kochen.')));
  // Braucht es der erste Schritt, ist nichts leer gekocht; sonst kocht es bis zu den Nudeln.
  for (const text of ['Spaghetti al dente kochen.', 'Den Reis einrühren und zugedeckt garen.', 'Bohnen im kochenden Wasser kochen.', 'Die Klöße hineingeben.', 'Ravioli ins leise wallende Wasser gleiten lassen.', 'Spaghettini flach einlegen.', 'Den Dill blanchieren.']) assert.deepEqual(nach(text), [], text);
  for (const text of ['Die Sauce einkochen.', 'Die Sauce weiterkochen lassen.', 'Die Sauce aufkochen.', 'Schokolade im Wasserbad schmelzen.', 'Zwiebeln andünsten.', 'Die Sauce köcheln lassen.']) assert.deepEqual(nach(text), ['wasser-frueh'], text);
});

test('wasser-frueh: Zurückgeschaltet darf es bis 10 Minuten sieden; Gargut im kalten Wasser kocht nie leer', () => {
  const zurueck = schritt('Auf **Stufe 4** zurückschalten, das Wasser soll nur sieden.');
  const kloss = schritt('Die Klöße ins siedende Wasser geben.');
  assert.deepEqual(regeln(pruefe(auf(), zurueck, warten('Teig ruhen lassen.', 5), kloss)), []);
  assert.deepEqual(regeln(pruefe(auf(), zurueck, warten('Teig ruhen lassen.', 14), kloss)), ['wasser-frueh']);
  assert.deepEqual(regeln(pruefe(auf(), warten('Teig ruhen lassen.', 8), kloss)), ['wasser-frueh'], 'ohne Zurückschalten gelten 3 Minuten');
  for (const text of ['Kartoffeln mit Schale in Wasser mit Salz aufkochen.', 'Kartoffeln knapp mit Wasser bedecken und aufkochen.']) {
    assert.deepEqual(pruefe(warten(text, 8), arbeit(), schritt('Weitere 20 Minuten gar kochen.')), { warnungen: [], hinweise: [] }, text);
  }
});

test('wassermenge: alle Schreibweisen', () => {
  for (const [text, liter] of [
    ['**2,5 l** Wasser', 2.5], ['**{2} l** Salzwasser', 2], ['**{=3} l** Wasser', 3], ['**250 ml** Wasser', 0.25], ['**2 Liter** Wasser', 2],
    ['**1½ l** Wasser', 1.5], ['**½ l** Wasser', 0.5], ['Wasser (**3 l**) mit **10 g** Salz', 3], ['**1 l** kaltes Wasser und **3 l** Brühe', 1],
    ['Einen großen Topf Wasser', null], ['**2 Lorbeerblätter** ins Wasser', null]
  ]) assert.equal(wassermenge(`${text} aufkochen.`), liter, text);
});

test('wasser-timer: Grenze je Menge, darüber keine', () => {
  for (const [menge, grenze] of [['**500 ml** ', 4], ['**1 l** ', 4], ['**2 l** ', 6], ['**3 l** ', 8], ['**5 l** ', 12]]) {
    assert.deepEqual(regeln(pruefe(auf(menge, grenze))), [], menge);
    assert.deepEqual(regeln(pruefe(auf(menge, grenze + 1))), ['wasser-timer'], menge);
  }
  assert.deepEqual(regeln(pruefe(auf('**6 l** ', 40))), []);
  assert.match(zeile(pruefe(auf('**2,5 l** ', 15)).warnungen[0]), /a\/s01, timer: Für 2,5 l Wasser sind 15 Min\. zu lang, höchstens 8 Min\.$/);
});

test('ohne Menge nur ein Hinweis; ohne freien Timer gar nichts', () => {
  assert.deepEqual(regeln(pruefe(auf('', 13))), ['wasser-timer'], 'ohne Menge sind mehr als 12 Minuten nie nötig');
  const x = pruefe(auf('', 12));
  assert.deepEqual(x.warnungen, []);
  assert.equal(x.hinweise.length, 1);
  assert.ok(istHinweis(x.hinweise[0]));
  assert.match(zeile(x.hinweise[0]), /Wassermenge nennen\.$/);
  for (const s of [schritt('Wasser aufkochen.'), schritt('Wasser aufkochen.', { timer: 20, frei: false }), warten('Brühe aufkochen.', 20)]) {
    assert.deepEqual(pruefe(s, arbeit(), nudeln), { warnungen: [], hinweise: [] }, s.text);
  }
});
