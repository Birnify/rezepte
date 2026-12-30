// Das Blatt „Menü" und seine Zeile auf der Planseite: was dasteht, Schließen mit und ohne Änderung. Die Rechnung prüft menueplan.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mitIds } from './umgebung.mjs';
import { baueVerlauf } from './verlauf.mjs';
import { Teil, meldungsKnopf, meldungsText } from './seite.mjs';

baueVerlauf('#/plan');
history.replaceState({ i: 0 }, '');
const teile = { hinweis: new Teil(), meldung: new Teil() };
globalThis.document = { getElementById: (id) => teile[id] ?? null, createElement: () => new Teil(), documentElement: new Teil(), querySelector: () => null };
// Gerechnet wird erst nach 250 ms; so lange lebt kein Test.
globalThis.setTimeout = () => 0;

const { daten } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const { heute } = await import('../js/helfer.js');
const plan = await import('../js/modell/plan.js');
const p = await import('../js/modell/menueplan.js');
const k = await import('../js/modell/kochen.js');
const v = await import('../js/modell/vorgang.js');
const f = await import('../js/modell/kochfolge.js');
const blatt = await import('../js/kern/blatt.js');
const { kochAblage } = await import('../js/ansichten/teile/kochablage.js');
const { schliesseMeldung, pruefeMeldung } = await import('../js/ui/hinweis.js');
const { ansage, menueAktionen: tun, menueAngabe, menueZeilen, menueBlatt, menueZeichnen, folgenHtml } = await import('../js/ansichten/teile/menueblatt.js');

const kunst = (id, kategorie) => ({ id, kategorie, titel: id.toUpperCase(), portionen: 2, bausteine: [{
  id: 'a', name: `${id} a`, arbeit: 1, zutaten: [], vorab: { tage: 0, lagerung: null, hinweis: null }, schritte: mitIds([{}]).map((s) => ({ text: id, waehrend: null, ...s }))
}] });
const TERMIN = { datum: heute(), zeit: '19:00' };
const knopf = (key, mehr = {}) => ({ dataset: { key }, getAttribute: (name) => mehr[name] ?? null });
function neu(...rezepte) {
  if (blatt.offenesBlatt()) { blatt.schliesseBlatt(); blatt.verlaufGeaendert(); }
  daten.rezepte = rezepte;
  Object.assign(z, { plan: [], erledigt: {}, kochen: {}, timer: [], ofen: {}, portionen: {}, auslaufend: {}, bereit: {} });
  plan.setzeTermin(rezepte.map((r) => r.id), TERMIN.datum, TERMIN.zeit);
}
const drei = () => neu(kunst('v', 'Vorspeise'), kunst('h', 'Hauptspeise'), kunst('b', 'Beilage'), kunst('d', 'Dessert'));
const oeffne = () => assert.equal(tun.menueOeffnen(knopf(`${TERMIN.datum} 19:00`)), true);
const gaenge = () => p.entwurf(TERMIN).gaenge.map((g) => g.ids.join('+'));
const zusammen = () => tun.menueZusammen();

test('Zeile: Gänge mit Anfang und Ende, bei einem Gang „Alles zusammen", ohne zwei Gerichte in Gängen keine', () => {
  drei();
  assert.equal(menueAngabe(p.entwurf(TERMIN)), '3 Gänge, 19:00 bis 20:15');
  assert.equal(menueAngabe(p.allesZusammen(p.entwurf(TERMIN))), 'Alles zusammen um 19:00');
  assert.equal(menueZeilen(TERMIN.datum, ['19:00', '19:00', '12:00']).match(/menueOeffnen/g).length, 1);
  neu(kunst('v', 'Vorspeise'), kunst('brot', 'Backen'));
  assert.equal(menueZeilen(TERMIN.datum, ['19:00']), '');
});

test('Folgen: vor dem Rechnen kein Ergebnis, danach Beginn und Hinweise in einer Fläche', () => {
  assert.match(folgenHtml(null), /wird berechnet/);
  assert.equal(folgenHtml({ anfang: null, hinweise: [] }), '');
  const html = folgenHtml({ anfang: { text: 'Anfangen um 16:20', unter: 'Vorschlag' }, hinweise: [{ satz: 'Eins.' }, { satz: 'Zwei.' }] });
  assert.match(html, /Anfangen um 16:20.*Das geht nicht ganz auf.*<span>Eins\.<\/span><span>Zwei\.<\/span>/);
  assert.equal(html.match(/class="planwarnung"/g).length, 1);
});

test('Umlegen: jetziger Stand, Mitgehendes, ein Tipp führt zurück; das alte Ergebnis ist weg', () => {
  drei();
  oeffne();
  blatt.offenesBlatt().folgen = { anfang: { text: 'ALT' }, hinweise: [] };
  document.querySelector = () => new Teil();
  tun.menueUmlegen(knopf('h'));
  document.querySelector = () => null;
  assert.match(menueBlatt(), /Wann kommt es auf den Tisch\?[^]*Geht mit: B\.[^]*data-key="nach 1" aria-current="true"/);
  assert.equal(tun.menueZiel(knopf('mit 1')), true);
  assert.match(menueBlatt(), /Änderungen übernehmen/);
  assert.doesNotMatch(menueBlatt(), /ALT/);
  assert.equal(teile.hinweis.textContent, 'H, jetzt im 1. Gang, mit B');
});

test('Schließen: ohne Änderung still, mit Änderung „Menü nicht geändert"; „Doch übernehmen" und „Rückgängig"', () => {
  drei();
  oeffne();
  blatt.verlasseBlatt();
  blatt.verlaufGeaendert();
  assert.equal(meldungsText(teile.meldung), undefined);
  oeffne();
  zusammen();
  blatt.verlasseBlatt();
  blatt.verlaufGeaendert();
  assert.deepEqual([meldungsText(teile.meldung), gaenge()], ['Menü nicht geändert', ['v', 'h+b', 'd']]);
  meldungsKnopf(teile.meldung).horcher.click();
  assert.deepEqual([meldungsText(teile.meldung), gaenge().length], ['Menü geändert', 1]);
  meldungsKnopf(teile.meldung).horcher.click();
  assert.deepEqual(gaenge(), ['v', 'h+b', 'd']);
});

/** Mit Änderung aus Versehen geschlossen. */
function verworfen() {
  drei();
  oeffne();
  zusammen();
  blatt.verlasseBlatt();
  blatt.verlaufGeaendert();
}

test('Aus Versehen geschlossen und gleich wieder geöffnet: Der Entwurf steht wieder da, solange das Angebot gilt und der Plan derselbe ist', () => {
  verworfen();
  oeffne();
  assert.match(menueBlatt(), /Änderungen übernehmen/);
  assert.equal(blatt.offenesBlatt().entwurf.gaenge.length, 1);
  assert.equal(meldungsText(teile.meldung), undefined, 'das Angebot ist damit weg');
  // „Verwerfen" führt zum Stand des Plans.
  assert.match(menueBlatt(), /Noch nicht übernommen/);
  tun.menueVerwerfen();
  assert.equal(p.geaendert(blatt.offenesBlatt().entwurf), false);
  assert.doesNotMatch(menueBlatt(), /Noch nicht übernommen/);
  zusammen();
  tun.menueFertig();
  blatt.verlaufGeaendert();
  assert.equal(gaenge().length, 1);
  // Meldung geschlossen: frischer Stand.
  verworfen();
  schliesseMeldung();
  oeffne();
  assert.equal(p.geaendert(blatt.offenesBlatt().entwurf), false);
  // Der Plan ist inzwischen anders: auch.
  verworfen();
  plan.setzeTermin(['d'], null);
  oeffne();
  assert.deepEqual([blatt.offenesBlatt().entwurf.ids, p.geaendert(blatt.offenesBlatt().entwurf)], [['v', 'h', 'b'], false]);
  verworfen();
  p.uebernimm(p.lege(p.entwurf(TERMIN), 'd', { art: 'mit', gang: 1 }).entwurf);
  oeffne();
  assert.equal(p.geaendert(blatt.offenesBlatt().entwurf), false);
});

test('Ein anderes Blatt oder eine andere Seite löst das Menü ab (Tipp auf den läutenden Timer): dieselbe Meldung, das Angebot geht mit', () => {
  drei();
  oeffne();
  zusammen();
  blatt.loeseBlattAb(() => blatt.oeffneBlatt({ art: 'laeuft', auf: null }));
  assert.deepEqual([blatt.offenesBlatt().art, meldungsText(teile.meldung)], ['laeuft', 'Menü nicht geändert']);
  location.hash = '#/kochen/x';
  pruefeMeldung();
  assert.equal(meldungsText(teile.meldung), 'Menü nicht geändert', 'auch im Kochmodus');
  plan.setzeTermin(['d'], null);
  blatt.verwerfeBlatt();
  meldungsKnopf(teile.meldung).horcher.click();
  assert.deepEqual([blatt.offenesBlatt(), meldungsText(teile.meldung)], [null, 'Der Termin hat sich inzwischen geändert.'], 'dort gibt es das Blatt nicht');
  location.hash = '#/plan';
  drei();
  schliesseMeldung();
  oeffne();
  blatt.loeseBlattAb(() => blatt.oeffneBlatt({ art: 'laeuft', auf: null }));
  assert.equal(meldungsText(teile.meldung), undefined, 'ohne Änderung still');
});

test('Hinweise werden nach dem Rechnen angesagt, nur die neuen und ohne Grund; der Bereich selbst ist keine Live-Region', () => {
  drei();
  oeffne();
  assert.doesNotMatch(menueBlatt(), /role="status"/);
  const h = (text) => ({ text, grund: 'Im Ofen geht nicht beides.', satz: `${text} Im Ofen geht nicht beides.` });
  assert.equal(ansage([], [h('A: spät.')]), 'Das geht nicht ganz auf. A: spät.');
  assert.equal(ansage([h('A: spät.')], [h('A: spät.')]), '');
  assert.equal(ansage([h('A: spät.')], [h('B: spät.'), h('A: spät.')]), 'Das geht nicht ganz auf. B: spät.');
  assert.equal(ansage([h('A: spät.')], []), 'Jetzt geht alles auf.');
  assert.equal(ansage([], []), '');
});

/** Der Inhalt des Blatts, so viel `menueZeichnen` braucht: `da`: welche Auswahl etwas findet. */
function zeichne(da) {
  const fokus = [];
  const el = (name) => Object.assign(new Teil(), { focus: () => fokus.push(name), scrollIntoView() {} });
  const inhalt = Object.assign(new Teil(), { querySelector: (wahl) => (da.includes(wahl) ? el(wahl) : null) });
  document.querySelector = (wahl) => (wahl === '.menueblatt .sicherinhalt' ? inhalt : null);
  menueZeichnen();
  document.querySelector = () => null;
  return fokus;
}
test('Nach „Alles zusammen" und „Vorschlag wiederherstellen" geht der Fokus auf den anderen Knopf, sonst auf das erste Gericht', () => {
  const [andere, zeile] = ['#menueneben button', '[data-aktion="menueUmlegen"]'];
  drei();
  oeffne();
  zusammen();
  assert.deepEqual(zeichne([andere, zeile]), [andere]);
  assert.deepEqual(zeichne([andere, zeile]), [], 'nur einmal');
  tun.menueVorschlag();
  assert.deepEqual(zeichne([zeile]), [zeile]);
});

test('Hat sich der Termin geändert, steht das Blatt mit dem neuen Stand da', () => {
  drei();
  oeffne();
  zusammen();
  plan.setzeTermin(['d'], null);
  tun.menueFertig();
  assert.equal(meldungsText(teile.meldung), 'Der Termin hat sich inzwischen geändert.');
  assert.deepEqual([blatt.offenesBlatt().entwurf.ids, p.geaendert(blatt.offenesBlatt().entwurf)], [['v', 'h', 'b'], false]);
});

test('Die Gang-Karte und die Übersicht nennen alle Gerichte des Gangs', () => {
  neu(kunst('v', 'Vorspeise'), kunst('h1', 'Hauptspeise'), kunst('h2', 'Hauptspeise'), kunst('b', 'Beilage'));
  p.uebernimm(p.lege(p.entwurf(TERMIN), 'h2', { art: 'mit', gang: 2 }).entwurf);
  const um = new Date().setHours(21, 0, 0, 0);
  const menue = plan.menueVon(daten.rezepte[0]);
  const id = k.oeffneVorgang(menue, menue.bausteine, um);
  const { r, bausteine } = v.vorgang(id);
  f.weiter(r, bausteine, um);
  const bild = f.kochBild(r, bausteine, um);
  assert.deepEqual([bild.art, bild.karte.wechsel.titel], ['gang', 'Danach H1, H2 und B']);
  assert.deepEqual(bild.gaenge.map((g) => g.gerichte.map((x) => x.id).join('+')), ['v', 'h1+h2+b']);
  assert.match(kochAblage(r, bild), /V<\/span>.*H1, H2, B<\/span>/s);
});
