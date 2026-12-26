// Bereitstellen und Kochen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept } from './umgebung.mjs';

const { daten, hakeAb } = await import('../js/modell/rezepte.js');
const k = await import('../js/modell/kochen.js');

const { z } = await import('../js/modell/stand.js');
const { fertigGekocht } = await import('../js/modell/abschluss.js');
const t = await import('../js/modell/timer.js');
const folge = await import('../js/modell/kochfolge.js');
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
/** So oft „Weiter". */
const blaettern = (r, bausteine, n) => { for (let i = 0; i < n; i++) folge.weiter(r, bausteine); };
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

test('Auswahl: ein begonnenes Kochen geht mit seinen Teilen vor, auch wenn der Plan anderes vorsieht', () => {
  const r = vorbereitet('teilwahl', 0);
  const wahl = k.kochAuswahl(r, 'teig,teller').bausteine;
  folge.beginneFolge(r, wahl);
  assert.deepEqual(ids(k.kochAuswahl(r).bausteine), ['jus', 'teig', 'teller'], 'nur geöffnet zählt nicht');
  blaettern(r, wahl, 1);
  const a = k.kochAuswahl(r);
  assert.deepEqual([ids(a.bausteine), a.ausgesucht], [['teig', 'teller'], true]);
  k.merkeStartort(r, a.bausteine, '#/plan');
  assert.equal(folge.kochBild(r, a.bausteine).erledigt, 1, '„Los geht\'s" führt an die Stelle zurück');
  assert.deepEqual(ids(k.kochAuswahl(r, 'jus').bausteine), ['jus'], 'ausdrücklich genannt');
  const jus = k.kochAuswahl(r, 'jus').bausteine;
  folge.weiter(r, jus, Date.now() + 1000);
  assert.deepEqual(ids(k.kochAuswahl(r).bausteine), ['jus'], 'das zuletzt begonnene');
  fertigGekocht(r, jus);
  fertigGekocht(r, wahl);
  assert.equal(k.kochAuswahl(r).ausgesucht, false, 'nach „Fertig" gilt wieder der Plan');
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
  assert.equal(k.kochAuswahl(r).ausgesucht, false);
  blaettern(r, k.kochAuswahl(r).bausteine, 3);
  hakeAb(r, 'jus', true);
  const weiter = k.kochAuswahl(r);
  assert.deepEqual(ids(weiter.bausteine), ['jus', 'teig', 'teller'], 'begonnenes Kochen geht weiter');
  assert.equal(weiter.ausgesucht, true);
  assert.equal(folge.kochBild(r, weiter.bausteine).erledigt, 3);
  assert.equal(folge.kochBild(r, k.kochAuswahl(r, 'teig').bausteine).erledigt, 0, 'anderer Umfang, eigener Stand');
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

test('Fertig mit allem erledigt nimmt das Gericht aus dem Plan; Rückgängig stellt alles her', () => {
  const r = vorbereitet('ganz', 0);
  hakeAb(r, 'jus', true);
  const rest = k.kochAuswahl(r, 'teig,teller').bausteine;
  blaettern(r, rest, 2);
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
  blaettern(r, r.bausteine, 2);
  const s = gespeichert(r);
  z.timer = [{ id: 'ort:0', rezept: 'ort', baustein: 'jus', nr: 0, liste: 'jus,teig,teller', ende: Date.now() + 60000 }];
  folge.zeigeTimer('ort:0', null);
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
