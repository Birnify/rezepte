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
const { vorausberechnung, neueTeile, folgeDauer, kochBild, weiter } = await import('../js/modell/kochfolge.js');
const { oeffneVorgang, rundeUhr } = await import('../js/modell/kochen.js');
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
  const { arbeit, insgesamt, danach } = t.teilZeit(r, r.bausteine[0]);
  assert.deepEqual(danach, { minuten: 360, tun: 'kühlen' });
  assert.equal(arbeit, 20);
  assert.ok(insgesamt >= 75 && insgesamt <= 90, `${insgesamt}`);
  assert.deepEqual(t.teilZeit(r, r.bausteine[1]), { arbeit: 10, insgesamt: null, danach: null });
});

test('Je Rezept, für alle: gesamt ist nie kürzer als Arbeit oder der letzte Tag, und nahe an der eingetragenen Zahl', () => {
  for (const r of alle) {
    const { arbeit, gesamt, amTag } = t.rezeptZeiten(r);
    assert.equal(arbeit, r.bausteine.reduce((n, b) => n + b.arbeit, 0), r.id);
    assert.ok(gesamt >= amTag && gesamt >= arbeit - 2 && amTag > 0, `${r.id}: ${gesamt}/${amTag}/${arbeit}`);
    if (r.zeiten?.gesamt) assert.ok(Math.abs(gesamt - r.zeiten.gesamt) <= Math.max(30, r.zeiten.gesamt * 0.3), `${r.id}: ${r.zeiten.gesamt} → ${gesamt}`);
  }
});

test('Dabeibleiben steckt in der Arbeit und zählt nicht noch einmal: Velouté rund 50 Minuten', () => {
  const veloute = mit('velout-sterne-niveau');
  assert.deepEqual(t.rezeptZeiten(veloute), { arbeit: 50, gesamt: 50, amTag: 50 });
  assert.equal(t.teilZeit(neu(veloute), veloute.bausteine[0]).insgesamt, null, 'nicht mehr als die Arbeit');
});

test('Offene Arbeit: Steht nur noch das Dabeibleiben aus, ist es noch Arbeit; erledigtes Dabeibleiben zählt nicht mehr', () => {
  const lang = { text: 'Rühren.', timer: 40, frei: false };
  for (const [schritte, erwartet] of [[[hand, hand, lang], 40], [[lang, hand, hand], 10]]) {
    const r = neu(kunst('ruehren', { sauce: { arbeit: 50, schritte } }));
    plan.setzeTermin([r.id], heute(), '23:00');
    const jetzt = uhr(10);
    oeffneVorgang(r, r.bausteine, jetzt);
    const getan = schritte[0] === lang ? 1 : 2;
    z.kochen[Object.keys(z.kochen)[0]].fertig = Array.from({ length: getan }, (_, i) => `ruehren/sauce/s0${i + 1}`);
    assert.equal(t.tagesRechnung(posten(), heute(), jetzt).arbeit, erwartet);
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
  const { anfang, ...uebrig } = probe;
  assert.deepEqual(uebrig, { tage: [am(3), am(4)], warnungen: [] });
  assert.equal(JSON.stringify(z), vorher);
  const knapp = t.terminProbe([r.id], heute(), '19:00', uhr(10));
  assert.deepEqual(knapp.tage, []);
  plan.setzeTermin([r.id], am(5), '19:00');
  assert.equal(anfang.um, t.anfangenUm(r).um, 'auch „Anfangen um“ ist dasselbe');
  plan.setzeTermin([r.id], heute(), '19:00');
  assert.deepEqual(texte(t.tagesRechnung(posten(), heute(), uhr(10))), knapp.warnungen.map((w) => w.text));
  assert.match(knapp.warnungen[0].grund, /^Du hättest gestern um \d+:\d\d anfangen müssen\./);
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

// ---------- Nacharbeit nach der Prüfung ----------

/** Ein Rezept aus dem Bestand neben den anderen. */
const echte = (...ids) => neu(...ids.map(mit));
const SCHWEIN = 'pulled-pork-vom-gasgrill-sterne';
const wartendBis = (id, ende) => z.timer.push({ id, vorgang: null, ende, dauer: 1080 });
const backen = (grad, minuten = 90) => [{ text: 'Ofen vorheizen.', timer: 15, frei: true, ...OFEN(grad) }, { text: 'Backen.', timer: minuten, frei: true, ...OFEN(grad) }, { text: 'Herausnehmen.' }];

test('W1 Termin-Blatt: Was ein anderes Gericht schon zu spät macht, ist nicht die Folge dieses Termins', () => {
  echte(SCHWEIN, 'spaghetti-carbonara');
  plan.setzeTermin([SCHWEIN], heute(), '19:00');
  assert.equal(t.tagesRechnung(posten(), heute(), uhr(10)).warnungen.length, 1, 'der Plan warnt weiter');
  assert.deepEqual(t.terminProbe(['spaghetti-carbonara'], heute(), '19:00', uhr(10)).warnungen, []);
});

test('W1 Termin-Blatt: Kommt durch den Termin ein anderes Gericht zu spät, steht sein Name dabei', () => {
  neu(kunst('kuchen', { a: { schritte: backen(180) } }), kunst('braten', { b: { schritte: backen(120, 240) } }));
  plan.setzeTermin(['kuchen'], heute(), '19:00');
  assert.deepEqual(t.tagesRechnung(posten(), heute(), uhr(14, 30)).warnungen, []);
  assert.deepEqual(t.terminProbe(['braten'], heute(), '22:30', uhr(14, 30)).warnungen, [], 'später gegessen: kann warten');
  const { warnungen } = t.terminProbe(['braten'], heute(), '19:00', uhr(14, 30));
  assert.match(warnungen[0].text, /^KUCHEN: so wird es ca\. \d+:\d\d statt 19:00\.$/);
  assert.doesNotMatch(warnungen[0].grund ?? '', /anfangen/, 'der Beginn gilt dem neuen Gericht');
});

test('W2 Liegt der nötige Beginn vor heute, steht der Tag dabei', () => {
  neu(kunst('lang', { a: { schritte: [hand, { text: 'Schmoren.', timer: 12 * 60, frei: true }, hand] } }), kunst('laenger', { a: { schritte: [hand, { text: 'Schmoren.', timer: 60 * 60, frei: true }, hand] } }));
  const grund = (id, zeit, jetzt) => t.terminProbe([id], heute(), zeit, jetzt).warnungen[0].grund;
  assert.match(grund('lang', '19:00', uhr(10)), /^Du müsstest um 5:\d\d anfangen, jetzt ist es 10:00\.$/);
  assert.match(grund('lang', '11:00', uhr(10)), /^Du hättest gestern um 21:\d\d anfangen müssen\.$/);
  assert.match(grund('laenger', '19:00', uhr(10)), /^Du hättest am (Mo|Di|Mi|Do|Fr|Sa|So) um \d+:\d\d anfangen müssen\.$/);
});

test('W3 Je verspätetes Gericht eine Warnung; den Ofen nennt nur, wen er aufhält', () => {
  neu(
    kunst('topf', { a: { schritte: [hand, { text: 'Schmoren.', timer: 300, frei: true }, hand] } }),
    kunst('eins', { b: { schritte: backen(220) } }), kunst('zwei', { c: { schritte: backen(120) } })
  );
  plan.setzeTermin(['topf', 'eins', 'zwei'], heute(), '19:00');
  const { warnungen } = t.tagesRechnung(posten(), heute(), uhr(16, 45));
  assert.deepEqual(warnungen.map((w) => w.text.split(':')[0]).sort(), ['TOPF', 'ZWEI'].sort());
  const von = (name) => warnungen.find((w) => w.text.startsWith(name));
  assert.equal(von('TOPF').grund, null);
  assert.match(von('ZWEI').grund, /^C: Der Ofen ist bis ca\. \d+:\d\d bei 220 °C belegt \(EINS, B\)\.$/);
});

test('W3 Der Ofen ist nicht der Grund, wenn das Gericht auch ohne ihn kaum früher fertig wäre', () => {
  neu(kunst('kurz', { a: { schritte: backen(220, 20) } }), kunst('lang', { b: { schritte: [hand, { text: 'Schmoren.', timer: 40, frei: true }, ...backen(120, 240)] } }));
  plan.setzeTermin(['kurz', 'lang'], heute(), '19:00');
  const w = t.tagesRechnung(posten(), heute(), uhr(17)).warnungen.find((x) => x.text.startsWith('LANG'));
  assert.ok(w.verspaetet > 0);
  assert.equal(w.grund, null);
});

test('W4 Nur noch ein wartender Teil, der erst nach dem Essen fertig ist: Der Tag warnt', () => {
  const r = neu(kunst('rippen', { garen: { schritte: [hand, { text: 'Sous-vide garen.', timer: 1080, frei: true }] }, rest: { schritte: [hand] } }));
  plan.setzeTermin([r.id], heute(), '19:00');
  hakeAb(r, 'rest', true);
  wartendBis('rippen/garen/s02', uhr(22));
  const x = t.tagesRechnung(posten(), heute(), uhr(10));
  assert.deepEqual([x.arbeit, x.insgesamt, x.fertig, texte(x)], [0, null, null, ['So wird es ca. 22:00 statt 19:00.']]);
  // Rechtzeitig fertig und nur noch nicht abgehakt: keine Warnung, auch lange nach dem Essen nicht.
  z.timer[0].ende = uhr(18);
  assert.deepEqual(texte(t.tagesRechnung(posten(), heute(), uhr(21))), []);
});

test('W5 Je Teil: Garen am Ende zählt zur Dauer, Kühlen und Ruhen steht dahinter', () => {
  const zeit = (id, bid) => { const r = neu(mit(id)); return t.teilZeit(r, r.bausteine.find((b) => b.id === bid)); };
  assert.equal(zeit('rinderrouladen-sous-vide', 'rouladen').insgesamt, 780);
  assert.equal(zeit('rinderrouladen-sous-vide', 'rouladen').danach, null);
  assert.equal(zeit('rinderrippen-sous-vide', 'rippen').insgesamt, 18 * 60);
  assert.ok(zeit(SCHWEIN, 'grillen').insgesamt >= 460, 'der Grill läuft bis zum Ende');
  assert.deepEqual(zeit(SCHWEIN, 'salzen'), { arbeit: 15, insgesamt: null, danach: { minuten: 720, tun: 'kühlen' } });
  assert.ok(zeit('kaesekuchen-mit-zwei-schichten', 'backen').insgesamt >= 130, 'auskühlen im Ofen belegt ihn');
  assert.equal(zeit('verlorene-eier-mit-blumenkohl-in', 'anrichten').danach, null, 'ziehen auf Stufe 2 ist garen');
});

test('W5 Für alle Teile aller Rezepte: Was am Ende noch läuft, steht in der Zeile', () => {
  daten.rezepte = alle;
  for (const r of alle) for (const b of r.bausteine) {
    const { arbeit, insgesamt, danach } = t.teilZeit(r, b);
    const { eintraege } = vorausberechnung(neueTeile(r, [b]), null, { ofen: { fremd: [] } }, 0);
    const ende = Math.max(0, ...eintraege.filter((x) => !x.nachsehen && !x.uebersprungen).map((x) => Math.max(x.bis, x.wartetBis ?? 0))) / 60000;
    const gesagt = (insgesamt ?? arbeit) + (danach?.minuten ?? 0);
    assert.ok(gesagt >= ende * 0.94 - 20, `${r.id}/${b.id}: ${gesagt} statt ${Math.round(ende)}`);
  }
});

test('W5 Der Tag passt zu seinen Teilen: Garen über Nacht zählt mit und steht nicht noch einmal dahinter', () => {
  const r = neu(mit('rinderrippen-sous-vide'));
  plan.setzeTermin([r.id], am(1), '19:00');
  const x = t.tagesRechnung(posten(), heute(), uhr(10));
  assert.deepEqual([x.insgesamt, x.danach], [18 * 60, '']);
  assert.match(x.fertig.gegen, /^morgen gegen 4:\d\d$/);
});

test('K1 Eine Rundung: Plan, Bereitstellen und Kochkarte nennen dieselbe Minute', () => {
  for (const id of ['kalbsbaeckchen-in-rotwein-portwein-jus', 'weizenbaguette-mit-kalter-uebernachtgare-sterne', 'haehnchenschenkel-aus-dem-ofen']) {
    const r = neu(mit(id));
    plan.setzeTermin([r.id], heute(), '23:00');
    for (const jetzt of [uhr(6, 1), uhr(6, 3) + 20000]) {
      const imPlan = t.tagesRechnung(posten(), heute(), jetzt).fertig;
      const dort = folgeDauer(r, r.bausteine, jetzt);
      assert.equal(imPlan.gegen, dort.gegen, id);
      // Die Kochkarte wartet mit dem Anrichten auf den Termin (der Beginn ist auf 5 Minuten abgerundet); das Baguette hat keinen Gang, die Schenkel sind nur ein Teil.
      assert.equal(id.startsWith('kalbs') ? 'gegen 22:55' : imPlan.gegen, kochBild(r, r.bausteine, jetzt).rest.gegen, id);
      assert.equal(imPlan.spaetestens, dort.spaetestens, id);
      assert.match(imPlan.gegen, /[05]$/);
    }
  }
  assert.equal(rundeUhr(uhr(10, 1), uhr(10)), uhr(10, 5), 'was noch kommt, ist nicht schon vorbei');
});

test('Mitten im Kochen, auch langsam gekocht: Der Plan nennt das Ende der Kochkarte, die geschätzte Arbeit schiebt es nicht hinaus', async () => {
  const { beginneFolge, schrittMinuten } = await import('../js/modell/kochfolge.js');
  for (const id of ['fatteh-makdous-syrische-gefuellte-auberginen', 'haehnchenschenkel-aus-dem-ofen']) {
    for (const tempo of [1, 2.5]) {
      const r = neu(mit(id));
      plan.setzeTermin([r.id], heute(), '09:00');
      let jetzt = uhr(8);
      beginneFolge(r, r.bausteine, jetzt);
      for (let i = 0; i < 40; i++) {
        const bild = kochBild(r, r.bausteine, jetzt);
        if (!bild.karte) break;
        const x = t.tagesRechnung(posten(), heute(), jetzt);
        assert.equal(x.fertig.gegen, bild.rest.gegen, `${id} Karte ${i} Tempo ${tempo}`);
        assert.ok(x.arbeit <= Math.max(5, Math.ceil((bild.rest.fertigUm - jetzt) / 300000) * 5 + 5), `${id} Karte ${i}: Arbeit ${x.arbeit}`);
        const s = bild.karte.schritt;
        weiter(r, r.bausteine, jetzt);
        jetzt += s.timer ? 30000 : 60000 * Math.round(schrittMinuten(s) * tempo);
      }
    }
  }
});

test('K2 Von Hand gelegt: Liegt ein Teil später als einer, der ihn braucht, warnt dessen Tag', () => {
  const r = neu(mit('gans-mit-rosa-brust-confierten'));
  plan.setzeTermin([r.id], am(3), '19:00');
  assert.deepEqual([0, 1, 2, 3].flatMap((n) => texte(t.tagesRechnung(posten(), am(n), uhr(7)) ?? { warnungen: [] })), [], 'wie vorgeschlagen: keine');
  plan.setzeTag(r, r.bausteine.find((b) => b.id === 'poekeln'), am(3));
  const x = t.tagesRechnung(posten(), am(2), uhr(7));
  assert.match(texte(x)[0], /^Gans pökeln liegt erst am (Mo|Di|Mi|Do|Fr|Sa|So)\.$/);
  assert.match(x.warnungen[0].grund, /^Gebraucht für: /);
  const essen = t.tagesRechnung(posten(), am(3), uhr(7));
  assert.equal(essen.insgesamt, null, 'ein Tag hat höchstens 24 Stunden');
  assert.match(essen.laeuftBis, /^(Mo|Di|Mi|Do|Fr|Sa|So) \d+:\d\d$/);
});

test('K2 Kein Rezept legt seine Teile von selbst in die falsche Reihenfolge', () => {
  for (const x of alle) {
    const r = neu(x);
    plan.setzeTermin([r.id], am(9), '19:00');
    for (let n = 0; n <= 9; n++) assert.ok(!t.tagesRechnung(posten(), am(n), uhr(7))?.warnungen.some((w) => w.art.startsWith('reihenfolge')), r.id);
  }
});

test('K3 Ein sehr frühes Essen morgen: Der Beginn liegt nie vor jetzt', () => {
  const r = neu(mit('haehnchenschenkel-aus-dem-ofen'));
  plan.setzeTermin([r.id], am(1), '00:15');
  assert.match(texte(t.tagesRechnung(posten(), am(1), uhr(23, 50)))[0], /^Selbst ab jetzt wird es ca\. 0:[45]\d statt 0:15\.$/);
  assert.deepEqual(texte(t.tagesRechnung(posten(), am(1), uhr(20))), []);
});

test('K6 Wird schon gekocht, gilt das Ende des laufenden Kochens, auch wenn der begonnene Teil nur noch wartet', () => {
  const r = neu(mit('weizenbaguette-mit-kalter-uebernachtgare-sterne'));
  plan.setzeTermin([r.id], heute(), '19:00');
  assert.equal(t.tagesRechnung(posten(), heute(), uhr(5)).fertig.begonnen, false);
  let jetzt = uhr(5);
  oeffneVorgang(r, r.bausteine, jetzt);
  for (let n = 0; n < 12; n++) {
    const b = kochBild(r, r.bausteine, jetzt);
    if (b.pause && !b.pause.bereit) jetzt = b.pause.weiterUm;
    weiter(r, r.bausteine, jetzt);
    jetzt += 60000;
    const { fertig } = t.tagesRechnung(posten(), heute(), jetzt);
    assert.equal(fertig.begonnen, true, `nach ${n + 1} Schritten`);
    assert.equal(fertig.gegen, kochBild(r, r.bausteine, jetzt).rest.gegen, `nach ${n + 1} Schritten`);
  }
});

test('W3 Was später gegessen wird, macht ein früheres Gericht nicht zu spät: Es kann warten', () => {
  neu(kunst('mittag', { a: { arbeit: 30, schritte: [hand, hand, hand] } }), kunst('abend', { b: { arbeit: 60, schritte: [hand, hand, hand, hand, hand, hand, { text: 'Schmoren.', timer: 180, frei: true }, hand] } }));
  plan.setzeTermin(['mittag'], heute(), '12:00');
  plan.setzeTermin(['abend'], heute(), '19:00');
  assert.deepEqual(texte(t.tagesRechnung(posten(), heute(), uhr(11, 15))), []);
});

test('„… machen am": Tage, an denen der Teil nicht mehr rechtzeitig fertig würde, sind zu spät', () => {
  const r = neu(kunst('kuehl', {
    creme: { tage: 3, schritte: [hand, { text: 'Kalt stellen.', timer: 1440, frei: true }] },
    teller: { braucht: ['creme'], schritte: [hand] }
  }));
  plan.setzeTermin(['kuehl'], am(3), '19:00');
  const [creme, teller] = r.bausteine;
  assert.deepEqual(t.tagesWahl(r, creme, uhr(8)).tage.map((x) => [x.iso, x.zuSpaet]), [[am(0), false], [am(1), false], [am(2), false], [am(3), true]]);
  assert.deepEqual(t.tagesWahl(r, teller, uhr(8)).tage.map((x) => x.zuSpaet), [false]);
  plan.setzeTermin(['kuehl'], am(1), '19:00');
  assert.deepEqual(t.tagesWahl(r, creme, uhr(8)).tage.map((x) => x.zuSpaet), [false, true]);
  assert.deepEqual(t.tagesWahl(r, creme, uhr(21)).tage.map((x) => x.zuSpaet), [false, false], 'wäre jeder Tag zu spät, bleibt keiner gesperrt: Die Warnung im Plan sagt es');
});

test('„… machen am": am Esstag steht der Beginn mit dem verlegten Teil; vor dem Teil, der ihn braucht, geht es nicht', () => {
  const r = neu(kunst('vor', {
    jus: { tage: 2, schritte: [hand, { text: 'Köcheln.', timer: 180, frei: true }, hand] },
    fuellung: { tage: 1, braucht: ['jus'], schritte: [hand] },
    teller: { braucht: ['fuellung'], schritte: [hand] }
  }));
  plan.setzeTermin(['vor'], am(2), '19:00');
  const [jus, fuellung] = r.bausteine;
  assert.deepEqual(t.tagesWahl(r, jus, uhr(8)).tage.map((x) => x.zuSpaet), [false, false, true], 'die Füllung am Vortag braucht sie');
  const esstag = t.tagesWahl(r, fuellung, uhr(8)).tage.at(-1);
  assert.match(esstag.anfang, /^anfangen um 18:\d\d$/);
});

test('„Anfangen um": nicht neben einer Warnung, und der Puffer in Worten', () => {
  const an = { um: uhr(12), puffer: 290, gaenge: [] };
  assert.deepEqual(t.anfangAngabe(an, heute(), false, uhr(8)), { text: 'Anfangen um 12:00', unter: 'Vorschlag, mit 4 Std. 50 Min. Puffer.' });
  assert.equal(t.anfangAngabe(an, heute(), true, uhr(8)), null);
});
