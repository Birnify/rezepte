// Bereitstellen und Kochen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept } from './umgebung.mjs';

const { daten, hakeAb } = await import('../js/modell/rezepte.js');
const k = await import('../js/modell/kochen.js');

test('restzeit: Timer zählen ihre Dauer, Schritte während eines Timers nichts, der Rest anteilig', () => {
  const b = { arbeit: 12, schritte: [{}, { timer: 30 }, { waehrend: 1 }, {}] };
  const schritte = b.schritte.map((s) => ({ ...s, b }));
  assert.equal(k.restzeit(schritte, 0), 6 + 30 + 6);
  assert.equal(k.restzeit(schritte, 2), 6);
  assert.equal(k.restzeit(schritte, 4), 0);
  const mitTimer = { arbeit: 5, schritte: [] };
  assert.equal(k.restzeit([{ b: mitTimer, timer: 20 }, { b: mitTimer, timer: 15, waehrend: 0 }], 0), 20, 'nebenher zählt nie');
  const lang = { arbeit: 90, schritte: [{}] };
  assert.equal(k.restzeit([{ b: lang }], 0), 10, 'höchstens 10 Minuten je Schritt');
});

const { z } = await import('../js/modell/stand.js');
const { fertigGekocht } = await import('../js/modell/abschluss.js');
const t = await import('../js/modell/timer.js');
const plan = await import('../js/modell/plan.js');
const { heute, tagPlus } = await import('../js/helfer.js');

/** Rezept mit je zwei Schritten; Essen in `inTagen` Tagen (null: nicht im Plan). */
function vorbereitet(id, inTagen) {
  const r = probeRezept(id);
  r.bausteine.forEach((b) => { b.schritte = [{ text: `${b.id} 1` }, { text: `${b.id} 2` }]; });
  daten.rezepte.push(r);
  if (inTagen != null) plan.setzeTermin([id], tagPlus(heute(), inTagen), '19:00');
  return r;
}
const ids = (bausteine) => bausteine.map((b) => b.id);
/** Der gespeicherte Eintrag eines Kochens. */
const gespeichert = (r, bausteine = r.bausteine) => k.standEintrag(r.id, k.listenText(bausteine));

test('Auswahl: genannter Baustein, sonst heute Fälliges, sonst alles bei nicht eingeplantem Gericht', () => {
  const frei = vorbereitet('frei', null);
  assert.deepEqual(ids(k.kochAuswahl(frei).bausteine), ['jus', 'teig', 'teller']);
  const r = vorbereitet('wahl', 3);
  assert.deepEqual(ids(k.kochAuswahl(r).bausteine), ['jus']);
  assert.deepEqual(ids(k.kochAuswahl(r, 'teller').bausteine), ['teller']);
  assert.deepEqual(ids(k.kochAuswahl(r, 'teller,teig').bausteine), ['teig', 'teller'], 'Reihenfolge des Rezepts');
  hakeAb(r, 'teller', true);
  assert.deepEqual(ids(k.kochAuswahl(r, 'teller').bausteine), ['teller'], 'Abgehaktes lässt sich ausdrücklich kochen');
});

test('Auswahl: alles für heute erledigt bietet den nächsten Tag an, statt ihn als heute zu zeigen', () => {
  const r = vorbereitet('fertig', 3);
  hakeAb(r, 'jus', true);
  const a = k.kochAuswahl(r);
  assert.deepEqual(a.bausteine, []);
  assert.equal(a.naechster.tag, tagPlus(heute(), 2));
  assert.deepEqual(ids(a.naechster.bausteine), ['teig']);
});

test('Kochstand bleibt bei gleicher Bausteinliste, auch nach Abhaken im Plan', () => {
  const r = vorbereitet('stand', 0);
  k.blaettere(r, k.kochAuswahl(r).bausteine, 3);
  hakeAb(r, 'jus', true);
  const weiter = k.kochAuswahl(r);
  assert.deepEqual(ids(weiter.bausteine), ['jus', 'teig', 'teller'], 'begonnenes Kochen geht weiter');
  assert.equal(k.kochStand(r, weiter.bausteine).s.i, 3);
  assert.equal(k.kochStand(r, k.kochAuswahl(r, 'teig').bausteine).s.i, 0, 'anderer Umfang, eigener Stand');
  assert.equal(k.kochStand(r, k.kochAuswahl(r, 'jus,teig,teller').bausteine).s.i, 3);
});

test('Fertig hakt die gekochten Bausteine ab, leert den Stand; Rückgängig stellt beides her', () => {
  const r = vorbereitet('ab', 0);
  hakeAb(r, 'jus', true);
  const bausteine = k.kochAuswahl(r, 'jus,teig').bausteine;
  gespeichert(r, bausteine).i = 2;
  const abschluss = fertigGekocht(r, bausteine);
  assert.equal(abschluss.anzahl, 1, 'schon Abgehaktes zählt nicht');
  assert.deepEqual(z.erledigt.ab, { jus: true, teig: true });
  assert.deepEqual(z.kochen.ab, {});
  abschluss.rueckgaengig();
  assert.deepEqual(z.erledigt.ab, { jus: true, teig: false });
  assert.deepEqual(z.kochen.ab, { 'jus,teig': { i: 2 } });
  const frei = vorbereitet('ohne', null);
  assert.equal(fertigGekocht(frei, frei.bausteine).anzahl, 0, 'nicht im Plan: nichts abhaken');
  assert.equal(z.erledigt.ohne, undefined);
});

test('Sprung zum Timer merkt die Stelle; selbst blättern verwirft sie', () => {
  const r = vorbereitet('timer', 0);
  const s = gespeichert(r);
  s.i = 4;
  const zeitgeber = { rezept: 'timer', baustein: 'jus', nr: 1, liste: 'jus,teig,teller' };
  const offen = { rid: 'timer', liste: 'jus,teig,teller' };
  assert.deepEqual(t.springeZuTimer(zeitgeber, offen), offen);
  assert.equal(s.i, 1);
  assert.equal(s.merke.i, 4);
  t.springeZuTimer(zeitgeber, offen);
  assert.equal(k.zurGemerktenStelle(r, r.bausteine).i, 4);
  assert.equal(s.i, 4);
  assert.equal(s.merke, undefined);
  t.springeZuTimer(zeitgeber, null);
  k.blaettere(r, r.bausteine, 2);
  assert.equal(s.merke, undefined);
});

test('Sprung zum Timer eines anderen Kochens führt auch dorthin zurück', () => {
  const a = vorbereitet('eins', 0);
  const b = vorbereitet('zwei', 0);
  gespeichert(a).i = 5;
  const offen = { rid: 'eins', liste: 'jus,teig,teller' };
  const ziel = t.springeZuTimer({ rezept: 'zwei', baustein: 'teig', nr: 3, liste: 'teig' }, offen);
  assert.deepEqual(ziel, { rid: 'zwei', liste: 'teig' });
  const teile = k.kochAuswahl(b, ziel.liste).bausteine;
  assert.equal(k.kochStand(b, teile).s.i, 1);
  assert.deepEqual(k.zurGemerktenStelle(b, teile), { ...offen, i: 5 });
});

test('Der Kochstand wird beim Lesen nicht angelegt und nur abgeschnitten gelesen', () => {
  const r = vorbereitet('lesen', 0);
  assert.equal(k.kochStand(r, r.bausteine).s.i, 0);
  assert.equal(z.kochen.lesen, undefined);
  gespeichert(r).i = 99;
  assert.equal(k.kochStand(r, r.bausteine).s.i, 5);
  assert.equal(gespeichert(r).i, 99);
});

test('Fertig mit allem erledigt nimmt das Gericht aus dem Plan; Rückgängig stellt alles her', () => {
  const r = vorbereitet('ganz', 0);
  hakeAb(r, 'jus', true);
  const rest = k.kochAuswahl(r, 'teig,teller').bausteine;
  k.blaettere(r, rest, 2);
  z.bereit.ganz = { 'teig:0': true };
  const eintrag = plan.planEintrag(r);
  const abschluss = fertigGekocht(r, rest);
  assert.ok(abschluss.ausDemPlan);
  assert.equal(plan.planEintrag(r), null);
  assert.equal(z.kochen.ganz, undefined);
  assert.equal(z.bereit.ganz, undefined);
  abschluss.rueckgaengig();
  assert.equal(plan.planEintrag(r), eintrag);
  assert.deepEqual(z.erledigt.ganz, { jus: true, teig: false, teller: false });
  assert.equal(z.kochen.ganz['teig,teller'].i, 2);
  assert.deepEqual(z.bereit.ganz, { 'teig:0': true });
});

test('Fertig mit offenen Teilen: Gericht bleibt, Bereitstellen wird geleert', () => {
  const r = vorbereitet('teils', 0);
  z.bereit.teils = { 'jus:0': true };
  assert.ok(!fertigGekocht(r, k.kochAuswahl(r, 'jus').bausteine).ausDemPlan);
  assert.ok(plan.planEintrag(r));
  assert.equal(z.bereit.teils, undefined);
});

test('Startort: gemerkt beim Beginn, bleibt beim Blättern und Timersprung; Kochseiten zählen nicht', () => {
  const r = vorbereitet('ort', 0);
  k.merkeStartort(r, r.bausteine, '#/plan');
  assert.equal(k.laufendesKochen()?.r.id === 'ort', false, 'noch nichts begonnen');
  k.blaettere(r, r.bausteine, 2);
  const s = gespeichert(r);
  t.springeZuTimer({ rezept: 'ort', baustein: 'jus', nr: 0, liste: 'jus,teig,teller' }, null);
  k.merkeStartort(r, r.bausteine, '#/kochen/x/jus');
  k.merkeStartort(r, r.bausteine, null);
  assert.equal(s.von, '#/plan');
  k.merkeStartort(r, r.bausteine, '');
  assert.equal(s.von, '#/', 'neu von der Übersicht begonnen');
});

test('Timer ohne Rezept oder Teil werden aussortiert', () => {
  vorbereitet('da', null);
  z.timer = [{ id: 'a', rezept: 'da', baustein: 'jus' }, { id: 'b', rezept: 'weg', baustein: 'jus' }, { id: 'c', rezept: 'da', baustein: 'weg' }];
  t.raeumeTimer();
  assert.deepEqual(z.timer.map((t) => t.id), ['a']);
});
