// Bereitstellen und Kochen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept, mitIds } from './umgebung.mjs';

const { daten, hakeAb } = await import('../js/modell/rezepte.js');
const k = await import('../js/modell/kochen.js');

const { z } = await import('../js/modell/stand.js');
const v = await import('../js/modell/vorgang.js');
const { fertigGekocht } = await import('../js/modell/abschluss.js');
const t = await import('../js/modell/timer.js');
const folge = await import('../js/modell/kochfolge.js');
const plan = await import('../js/modell/plan.js');
const { heute, tagPlus } = await import('../js/helfer.js');

/** Rezept mit je zwei Schritten; Essen in `inTagen` Tagen (null: nicht im Plan). */
function vorbereitet(id, inTagen) {
  const r = probeRezept(id);
  r.bausteine.forEach((b) => { b.schritte = mitIds([{ text: `${b.id} 1` }, { text: `${b.id} 2` }]); });
  daten.rezepte.push(r);
  if (inTagen != null) plan.setzeTermin([id], tagPlus(heute(), inTagen), '19:00');
  return r;
}
const ids = (bausteine) => bausteine.map((b) => b.id);
/** So oft „Weiter". */
const blaettern = (r, bausteine, n) => { for (let i = 0; i < n; i++) folge.weiter(r, bausteine); };
/** Der gespeicherte Vorgang; undefined, wenn es keinen gibt. */
const gespeichert = (r, bausteine = r.bausteine) => z.kochen[v.vorgangFuer(r, bausteine)];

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
  blaettern(r, bausteine, 2);
  const vorher = structuredClone(gespeichert(r, bausteine));
  const abschluss = fertigGekocht(r, bausteine);
  assert.equal(abschluss.anzahl, 1, 'schon Abgehaktes zählt nicht');
  assert.deepEqual(z.erledigt.ab, { jus: true, teig: true });
  assert.equal(gespeichert(r, bausteine), undefined);
  abschluss.rueckgaengig();
  assert.deepEqual(z.erledigt.ab, { jus: true, teig: false });
  assert.deepEqual(gespeichert(r, bausteine), vorher);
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
  assert.deepEqual(v.vorgaengeVon(r), []);
  assert.equal(z.bereit.ganz, undefined);
  abschluss.rueckgaengig();
  assert.equal(plan.planEintrag(r), eintrag);
  assert.deepEqual(z.erledigt.ganz, { jus: true, teig: false, teller: false });
  assert.equal(gespeichert(r, rest).fertig.length, 2);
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
  z.timer = [{ id: 'ort/jus/s01', vorgang: v.vorgangFuer(r, r.bausteine), ende: Date.now() + 60000 }];
  folge.zeigeTimer('ort/jus/s01', null);
  k.merkeStartort(r, r.bausteine, '#/kochen/x~1');
  k.merkeStartort(r, r.bausteine, null);
  assert.equal(gespeichert(r).von, '#/plan');
  k.merkeStartort(r, r.bausteine, '');
  assert.equal(gespeichert(r).von, '#/', 'neu von der Übersicht begonnen');
});

test('Timer ohne Rezept oder Teil werden aussortiert', () => {
  vorbereitet('da', null);
  const ende = 1000; // abgelaufen
  z.timer = ['da/jus/s01', 'weg/jus/s01', 'da/weg/s01'].map((id) => ({ id, vorgang: 'da~1', ende }));
  t.raeumeTimer();
  assert.deepEqual(z.timer.map((x) => x.id), ['da/jus/s01']);
});

test('Timer eines entfernten Teils läuft unter dem Namen des Gerichts weiter, bis er abgelaufen und angetippt ist', () => {
  const r = vorbereitet('rest', null);
  z.timer = [{ id: 'rest/weg/s01', vorgang: 'rest~1', ende: 5000, dauer: 1 }];
  t.raeumeTimer(4000);
  assert.deepEqual([t.timerListe().length, t.timerTeil(z.timer[0]).name], [1, 'rest']);
  assert.equal(folge.kochBild(r, r.bausteine, 4000).kapseln[0].name, 'rest');
  assert.equal(folge.zeigeTimer('rest/weg/s01', null, 4000), null);
  assert.equal(z.timer.length, 1);
  assert.equal(folge.zeigeTimer('rest/weg/s01', null, 6000), null);
  assert.equal(z.timer.length, 0);
});

test('Kennungen sind einmalig, auch gegen Timer eines beendeten Vorgangs; vor dem ~ steht das Gericht', () => {
  const r = vorbereitet('kennung', null);
  const a = v.neueKennung('kennung', 1000);
  z.timer = [{ id: 'kennung/jus/s01', vorgang: a, ende: 1 }];
  const b = k.oeffneVorgang(r, r.bausteine, 1000);
  assert.notEqual(a, b);
  assert.equal(k.oeffneVorgang(r, r.bausteine, 2000), b, 'dieselben Teile, derselbe Vorgang');
  assert.equal(v.gerichtAus(b), 'kennung');
  assert.equal(z.kochen[b].begonnen, 1000);
  assert.deepEqual([v.vorgang(b).r, v.vorgang(a), v.vorgang('toString'), v.vorgang(undefined)], [r, null, null, null]);
});
