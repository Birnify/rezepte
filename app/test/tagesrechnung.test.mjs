// Arbeit und Dauer je Teil, Tag und Rezept, die Warnungen im Plan und die Probe im Termin-Blatt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { mitIds } from './umgebung.mjs';

const { daten, hakeAb } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const plan = await import('../js/modell/plan.js');
const { posten } = await import('../js/modell/tagesplan.js');
const t = await import('../js/modell/tagesrechnung.js');
const { heute, tagPlus } = await import('../js/helfer.js');

const ordner = new URL('../../rezepte/', import.meta.url);
const alle = readdirSync(ordner).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(readFileSync(new URL(n, ordner), 'utf8')));
const mit = (id) => alle.find((r) => r.id === id);
const am = (n) => tagPlus(heute(), n);
const uhr = (h, m = 0) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.getTime(); };
const OFEN = (grad) => ({ geraet: { name: 'ofen', grad, art: 'Umluft' } });
const hand = { text: 'Rühren.' };

/** Rezept aus { teil: { arbeit, tage, braucht, schritte } }. */
const kunst = (id, teile) => ({ id, titel: id.toUpperCase(), portionen: 2, bausteine: Object.entries(teile).map(([bid, { arbeit = 10, tage = 0, braucht, schritte }]) => ({
  id: bid, name: bid.toUpperCase(), arbeit, braucht, zutaten: [], vorab: { tage, lagerung: null, hinweis: null },
  schritte: mitIds(schritte).map((s) => ({ waehrend: null, ...s }))
})) });
function neu(...rezepte) {
  daten.rezepte = rezepte;
  Object.assign(z, { plan: [], erledigt: {}, kochen: {}, timer: [], ofen: {}, portionen: {}, auslaufend: {} });
  return rezepte[0];
}
const texte = (rechnung) => rechnung.warnungen.map((w) => w.text);

test('Je Teil: Arbeit und Dauer bis zum letzten Handgriff, die Wartezeit am Ende zählt nicht; ohne Wartezeit nur die Arbeit', () => {
  const r = neu(kunst('teil', {
    creme: { arbeit: 20, schritte: [hand, { text: 'Köcheln.', timer: 60, frei: true }, hand, { text: 'Kühlen.', timer: 360, frei: true }] },
    salat: { arbeit: 10, schritte: [hand, hand] }
  }));
  const { arbeit, insgesamt } = t.teilZeit(r, r.bausteine[0]);
  assert.equal(arbeit, 20);
  assert.ok(insgesamt >= 75 && insgesamt <= 90, `${insgesamt}`);
  assert.deepEqual(t.teilZeit(r, r.bausteine[1]), { arbeit: 10, insgesamt: null });
});

test('Je Rezept, für alle: gesamt ist nie kürzer als Arbeit oder der letzte Tag, und nahe an der eingetragenen Zahl', () => {
  for (const r of alle) {
    const { arbeit, gesamt, amTag } = t.rezeptZeiten(r);
    assert.equal(arbeit, r.bausteine.reduce((n, b) => n + b.arbeit, 0), r.id);
    assert.ok(gesamt >= amTag && gesamt >= arbeit - 2 && amTag > 0, `${r.id}: ${gesamt}/${amTag}/${arbeit}`);
    if (r.zeiten?.gesamt) assert.ok(Math.abs(gesamt - r.zeiten.gesamt) <= Math.max(30, r.zeiten.gesamt * 0.3), `${r.id}: ${r.zeiten.gesamt} → ${gesamt}`);
  }
});

test('Panna cotta am Vorabend: Sie kühlt über Nacht, das ist keine Warnung', () => {
  const r = neu(mit('panna-cotta-mit-himbeersauce-sterne'));
  plan.setzeTermin([r.id], am(1), '19:00');
  const abends = t.tagesRechnung(posten(), heute(), uhr(20));
  assert.deepEqual(texte(abends), []);
  assert.match(abends.danach, /^Danach kühl.* noch: .*Panna cotta.* bis morgen/i);
  assert.ok(abends.insgesamt < 180, 'die sechs Stunden im Kühlschrank zählen nicht zum Tag');
});

test('Zu spät: Der Teil braucht länger, als bis zum Essen Zeit ist', () => {
  const r = neu(kunst('spaet', { braten: { schritte: [hand, { text: 'Garen.', timer: 180, frei: true }, hand] } }));
  plan.setzeTermin([r.id], heute(), '19:00');
  assert.deepEqual(texte(t.tagesRechnung(posten(), heute(), uhr(12))), []);
  const [w] = t.tagesRechnung(posten(), heute(), uhr(17, 30)).warnungen;
  assert.match(w.text, /^So wird es ca\. (20:[3-5]\d|21:0\d) statt 19:00\.$/);
  assert.equal(w.grund, null);
  // Bis zehn Minuten Verspätung ist die Rechnung zu ungenau für eine Warnung.
  const genau = Array.from({ length: 90 }, (_, i) => t.tagesRechnung(posten(), heute(), uhr(15, i)).warnungen[0]?.verspaetet).filter(Boolean);
  assert.ok(Math.min(...genau) > 10 * 60000);
});

test('Am Vorbereitungstag: Was länger zieht, als bis zum nächsten Tag Zeit ist, warnt mit dem Grund', () => {
  const r = neu(kunst('gans', {
    poekeln: { tage: 1, schritte: [hand, { text: 'Pökeln.', timer: 1440, frei: true }] },
    braten: { braucht: ['poekeln'], schritte: [hand, { text: 'Braten.', timer: 120, frei: true }, hand] }
  }));
  plan.setzeTermin([r.id], am(1), '19:00');
  const [w] = t.tagesRechnung(posten(), heute(), uhr(19)).warnungen;
  assert.match(w.text, /^POEKELN: erst .* fertig, gebraucht .*\.$/);
  assert.match(w.grund, /^Mindestens 24 Std\./);
  assert.deepEqual(texte(t.tagesRechnung(posten(), heute(), uhr(9))), []);
});

test('Der Ofen als Grund: Zwei Gerichte bei verschiedener Temperatur werden nacheinander fertig', () => {
  const backen = (grad) => [{ text: 'Ofen vorheizen.', timer: 15, frei: true, ...OFEN(grad) }, { text: 'Backen.', timer: 90, frei: true, fertig: 'es braun ist', ...OFEN(grad) }, { text: 'Herausnehmen.' }];
  neu(kunst('eins', { braten: { schritte: backen(220) } }), kunst('zwei', { auflauf: { schritte: backen(120) } }));
  plan.setzeTermin(['eins', 'zwei'], heute(), '19:00');
  const [w] = t.tagesRechnung(posten(), heute(), uhr(16, 45)).warnungen;
  assert.match(w.grund, /Der Ofen ist bis ca\. \d+:\d\d .*belegt/);
  plan.ausDemPlan('zwei');
  assert.deepEqual(texte(t.tagesRechnung(posten(), heute(), uhr(16, 45))), []);
});

test('Ein Tag: Erledigtes zählt nicht, ohne offene Teile gibt es keine Rechnung; „jetzt begonnen" nur heute', () => {
  const r = neu(kunst('tag', { a: { arbeit: 15, schritte: [hand] }, b: { arbeit: 25, schritte: [hand] } }));
  plan.setzeTermin([r.id], heute(), '23:00');
  assert.equal(t.tagesRechnung(posten(), heute(), uhr(10)).arbeit, 40);
  hakeAb(r, 'b', true);
  const x = t.tagesRechnung(posten(), heute(), uhr(10));
  assert.deepEqual([x.arbeit, x.insgesamt, x.fertig.begonnen], [15, null, false]);
  hakeAb(r, 'a', true);
  assert.equal(t.tagesRechnung(posten(), heute(), uhr(10)), null);
  const s = neu(kunst('morgen', { a: { schritte: [hand] } }));
  plan.setzeTermin([s.id], am(1), '19:00');
  assert.equal(t.tagesRechnung(posten(), am(1), uhr(10)).fertig, null);
});

test('Termin-Blatt: Die Probe nennt dieselben Tage und dieselbe Warnung, die der Plan danach zeigt, und ändert nichts', () => {
  const r = neu(mit('gans-mit-rosa-brust-confierten'));
  const vorher = JSON.stringify(z);
  const probe = t.terminProbe([r.id], am(5), '19:00', uhr(10));
  assert.deepEqual(probe, { tage: [am(3), am(4)], warnung: null });
  assert.equal(JSON.stringify(z), vorher);
  const knapp = t.terminProbe([r.id], heute(), '19:00', uhr(10));
  assert.deepEqual(knapp.tage, []);
  plan.setzeTermin([r.id], heute(), '19:00');
  assert.deepEqual(texte(t.tagesRechnung(posten(), heute(), uhr(10)))[0], knapp.warnung.text);
  assert.match(knapp.warnung.grund, /anfangen, jetzt ist es 10:00\./);
});

test('Verschieben mit von Hand gelegten Tagen: Die Probe legt sie wie das Setzen, und „Rückgängig" holt alles zurück', () => {
  const r = neu(mit('gans-mit-rosa-brust-confierten'));
  plan.setzeTermin([r.id], am(6), '19:00');
  plan.setzeTag(r, r.bausteine.find((b) => b.id === 'keulen'), am(6));
  const vorher = structuredClone(z.plan);
  const probe = plan.probeEintrag(r.id, am(8), '20:00');
  assert.deepEqual(z.plan, vorher);
  const { umgelegt, rueckgaengig } = plan.setzeTermin([r.id], am(8), '20:00');
  assert.deepEqual(structuredClone(z.plan[0].tage), structuredClone(probe.tage));
  const e = plan.planEintrag(r);
  assert.deepEqual(r.bausteine.map((b) => plan.tagVon(e, b)), [am(6), am(7), am(8), am(8)]);
  assert.deepEqual(umgelegt.map((x) => x.tag), [am(8)], 'genannt wird, was von Hand lag');
  assert.match(plan.terminText(am(8), umgelegt), /^Termin .* · .* neu gelegt auf /);
  rueckgaengig();
  assert.deepEqual(z.plan, vorher);
});

test('Ohne Termin: Der Termin fällt weg, „Rückgängig" holt ihn samt Tagen zurück', () => {
  const r = neu(mit('gans-mit-rosa-brust-confierten'));
  plan.setzeTermin([r.id], am(6), '19:00');
  const vorher = structuredClone(z.plan);
  const { rueckgaengig } = plan.setzeTermin([r.id], null);
  assert.equal(plan.terminFuer(r), null);
  rueckgaengig();
  assert.deepEqual(z.plan, vorher);
});

test('Termin-Blatt: Ist die Uhrzeit heute vorbei, ist morgen vorgewählt', () => {
  const r = neu(kunst('uhrzeit', { a: { schritte: [hand] } }));
  const datum = (h) => plan.terminVorgabe([r.id], false, heute(), new Date(uhr(h))).datum;
  assert.deepEqual([datum(12), datum(20)], [heute(), am(1)]);
});
