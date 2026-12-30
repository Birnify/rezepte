// Gänge selbst legen (konzept-menueplan.md): Entwurf, Umlegen, Folgen, Übernehmen, Termine ändern, laufendes Kochen, Prüfung und Übergabe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mitIds } from './umgebung.mjs';

globalThis.window ??= { addEventListener() {} };
const { daten, hakeAb } = await import('../js/modell/rezepte.js');
const { z, FORM } = await import('../js/modell/stand.js');
const { heute, tagPlus, dauer } = await import('../js/helfer.js');
const m = await import('../js/modell/menue.js');
const plan = await import('../js/modell/plan.js');
const p = await import('../js/modell/menueplan.js');
const k = await import('../js/modell/kochen.js');
const v = await import('../js/modell/vorgang.js');
const f = await import('../js/modell/kochfolge.js');
const { anfangenUm, servierZeit, terminProbe, tagesRechnung } = await import('../js/modell/tagesrechnung.js');
const { posten } = await import('../js/modell/tagesplan.js');
const { alsSicherung, liesSicherung } = await import('../js/modell/sicherung.js');
const { macheLinks, liesPaket } = await import('../js/modell/uebergabe.js');
const { packe, entpacke } = await import('../js/dienste/packen.js');
const { adresse, paketAus } = await import('../js/adressen.js');

const MIN = 60000;
const uhr = (h, min = 0) => { const d = new Date(); d.setHours(h, min, 0, 0); return d.getTime(); };
const kunst = (id, kategorie, teile = { a: [{}] }, mehr = {}) => ({ id, kategorie, titel: id.toUpperCase(), portionen: 2, bausteine: Object.entries(teile).map(([bid, schritte]) => ({
  id: bid, name: `${id} ${bid}`, arbeit: schritte.length, zutaten: [], vorab: { tage: 0, lagerung: null, hinweis: null }, ...mehr,
  schritte: mitIds(schritte).map((s) => ({ text: `${bid} ${s.id}`, waehrend: null, ...s }))
})) });
function neu(...rezepte) {
  daten.rezepte = rezepte;
  Object.assign(z, { plan: [], erledigt: {}, kochen: {}, timer: [], ofen: {}, portionen: {}, auslaufend: {}, bereit: {} });
  return rezepte;
}
const TERMIN = { datum: heute(), zeit: '19:00' };
const MORGEN = tagPlus(heute(), 1);
/** Alle heute um 19:00; liefert den Entwurf. */
function tisch(...rezepte) {
  neu(...rezepte);
  plan.setzeTermin(rezepte.map((r) => r.id), TERMIN.datum, TERMIN.zeit);
  return p.entwurf(TERMIN);
}
/** Vorspeise, zwei Hauptspeisen, die zweite mit Beilage und Soße, Dessert; dazu Brot, das in keinem Gang steht. */
const sechs = () => tisch(kunst('v', 'Vorspeise'), kunst('h1', 'Hauptspeise'), kunst('h2', 'Hauptspeise'), kunst('b', 'Beilage'), kunst('s', 'Soßen'), kunst('d', 'Dessert'), kunst('brot', 'Backen'));
const bild = (e) => e.gaenge.map((g) => `${g.name}|${g.zeit}|${g.ids.join('+')}`);
const imPlan = (r = daten.rezepte[0]) => plan.menueVon(r).gaenge.map((g) => g.gerichte.map((x) => x.id).join('+'));
const feld = (rid) => z.plan.find((e) => e.rezept === rid).menue;
const ziel = (e, rid, text) => { const x = p.ziele(e, rid).find((y) => y.text === text); assert.ok(x, `${text}: ${p.ziele(e, rid).map((y) => y.text)}`); return x; };

test('Der Entwurf zeigt den Vorschlag aus den Kategorien; Brot steht nicht darin', () => {
  const e = sechs();
  assert.deepEqual(bild(e), ['1. Gang|19:00|v', '2. Gang|19:30|h1', '3. Gang|20:00|h2+b+s', '4. Gang|20:45|d']);
  assert.deepEqual(e.gaenge.map((g) => [g.abstand, g.selbst, g.gesperrt]), [[30, false, false], [30, false, false], [30, false, false], [45, false, false]]);
  assert.deepEqual([p.geaendert(e), p.istVorschlag(e)], [false, true]);
  assert.deepEqual(structuredClone(e), e, 'nur Werte');
  tisch(kunst('v', 'Vorspeise'), kunst('brot', 'Backen'));
  assert.equal(p.entwurf(TERMIN), null);
  assert.equal(p.entwurf({ datum: null, zeit: '19:00' }), null);
});

test('Umlegen: zusammen mit einem Gang, leere Gänge verschwinden; zwei Hauptspeisen gleichzeitig', () => {
  const e = sechs();
  const { entwurf: neuer, mit, gang } = p.lege(e, 'h1', { art: 'mit', gang: 3 });
  assert.deepEqual(bild(neuer), ['1. Gang|19:00|v', '2. Gang|19:30|h1+h2+b+s', '3. Gang|20:15|d']);
  assert.deepEqual([mit, gang], [[], 2]);
  assert.deepEqual(bild(e).length, 4, 'der alte Entwurf bleibt');
  assert.deepEqual([p.geaendert(neuer), p.istVorschlag(neuer)], [true, false]);
  const zurueck = p.lege(neuer, 'h1', { art: 'vor', gang: 2 }).entwurf;
  assert.deepEqual(bild(zurueck), bild(e));
  assert.equal(p.geaendert(zurueck), false);
});

test('Die einzige Hauptspeise nimmt Beilagen und Soßen mit, eine Beilage geht allein', () => {
  const e = sechs();
  assert.deepEqual(p.gehtMit(e, 'h2'), { ids: ['b', 's'], satz: 'Geht mit: B, S.' });
  assert.deepEqual(p.gehtMit(e, 'b'), { ids: [], satz: '' });
  const vorn = p.lege(e, 'h2', { art: 'mit', gang: 1 });
  assert.deepEqual([bild(vorn.entwurf), vorn.mit, vorn.gang], [['1. Gang|19:00|h2+v+b+s', '2. Gang|19:30|h1', '3. Gang|20:15|d'], ['b', 's'], 1]);
  const beilage = p.lege(e, 'b', { art: 'mit', gang: 2 });
  assert.deepEqual([bild(beilage.entwurf)[1], bild(beilage.entwurf)[2]], ['2. Gang|19:30|h1+b', '3. Gang|20:00|h2+s']);
  const zwei = p.lege(e, 'h1', { art: 'mit', gang: 3 }).entwurf;
  assert.deepEqual(p.gehtMit(zwei, 'h2').ids, [], 'eine andere Hauptspeise bleibt bei ihnen');
});

test('Ziele: jede Wirkung einmal, der jetzige Stand ist gekennzeichnet, und jedes lässt sich legen', () => {
  const e = sechs();
  const texte = (x, rid) => p.ziele(x, rid).map((y) => (y.jetzt ? `* ${y.text}` : y.text));
  assert.deepEqual(texte(e, 'h1'), ['1. Gang: V', '3. Gang: H2, B, S', '4. Gang: D', 'Vor V', '* Nach V', 'Nach H2, B, S', 'Nach D']);
  assert.deepEqual(texte(e, 'b'), ['1. Gang: V', '2. Gang: H1', '* 3. Gang: H2, S', '4. Gang: D', 'Vor V', 'Nach V', 'Nach H1', 'Nach H2, S', 'Nach D']);
  for (const rid of e.ids) {
    const alle = p.ziele(e, rid);
    assert.equal(alle.filter((x) => x.jetzt).length, 1, rid);
    const folgen = alle.map((x) => JSON.stringify(p.lege(e, rid, x).entwurf.gaenge.map((g) => g.ids)));
    assert.equal(new Set(folgen).size, alle.length, `${rid}: ohne Doppel`);
    alle.forEach((x, i) => assert.equal(folgen[i] === JSON.stringify(e.gaenge.map((g) => g.ids)), x.jetzt, `${rid}: ${x.text}`));
  }
  const eins = tisch(kunst('h', 'Hauptspeise'), kunst('b', 'Beilage'));
  assert.deepEqual([p.ziele(eins, 'h'), texte(eins, 'b')], [[], ['* H', 'Vor H', 'Nach H']], 'mit der Hauptspeise zöge alles um');
  assert.equal(eins.gaenge[0].name, '', 'ein Gang hat keinen Namen');
});

test('Abstand: 5-Minuten-Schritte von 10 bis 120; gestellt bleibt er, der übliche gilt nicht als gestellt', () => {
  let e = p.stelleAbstand(sechs(), 2, 5);
  assert.deepEqual([e.gaenge[1].abstand, e.gaenge[1].selbst, e.gaenge[3].zeit], [35, true, '20:50']);
  assert.equal(p.geaendert(p.stelleAbstand(e, 2, -5)), false);
  assert.equal(p.stelleAbstand(e, 2, -100).gaenge[1].abstand, 10);
  assert.equal(p.stelleAbstand(e, 2, 500).gaenge[1].abstand, 120);
  assert.equal(p.stelleAbstand(e, 1, 5), e, 'vor dem ersten Gang gibt es keinen');
  e = p.stelleAbstand(e, 4, 15);
  e = p.lege(e, 'h2', { art: 'mit', gang: 2 }).entwurf;
  assert.deepEqual(e.gaenge.map((g) => g.abstand).slice(1), [35, 60], 'beide überstehen das Umlegen');
  e = p.lege(sechs(), 'h2', { art: 'mit', gang: 4 }).entwurf;
  assert.equal(e.gaenge[2].abstand, 30, '45 nur vor einem Gang nur aus Desserts');
});

test('Alles zusammen und zurück zum Vorschlag', () => {
  const e = sechs();
  const eins = p.allesZusammen(e);
  assert.deepEqual(bild(eins), ['|19:00|h1+h2+v+d+b+s']);
  assert.equal(p.allesZusammen(eins), eins);
  assert.deepEqual(bild(p.vorschlag(eins)), bild(e));
  assert.equal(p.vorschlag(e), e);
});

test('Übernehmen: Plan, Servierzeiten und „Anfangen um" gelten danach; „Rückgängig" nimmt es zurück, der Vorschlag hinterlässt nichts', () => {
  const e = sechs();
  const vorher = structuredClone(z.plan);
  const neuer = p.stelleAbstand(p.lege(e, 'h1', { art: 'mit', gang: 1 }).entwurf, 2, 15);
  assert.deepEqual(z.plan, vorher, 'der Entwurf ändert nichts');
  const { rueckgaengig } = p.uebernimm(neuer);
  assert.deepEqual(imPlan(), ['h1+v', 'h2+b+s', 'd']);
  assert.deepEqual(feld('h2'), { gang: 2, abstand: 45, an: `${heute()} 19:00` });
  assert.deepEqual([feld('v').abstand, feld('brot')], [null, undefined]);
  assert.deepEqual(z.plan.slice(0, 6).map(servierZeit), ['19:00', '19:00', '19:45', '19:45', '19:45', '20:30']);
  assert.deepEqual(anfangenUm(daten.rezepte[0]).gaenge.map((g) => g.name), ['1. Gang', '2. Gang', '3. Gang']);
  assert.deepEqual(bild(p.entwurf(TERMIN)), bild(neuer));
  assert.ok(rueckgaengig());
  assert.deepEqual(z.plan, vorher);
  p.uebernimm(neuer);
  p.uebernimm(p.vorschlag(p.entwurf(TERMIN)));
  assert.deepEqual(z.plan, vorher, 'keine eigenen Angaben mehr');
});

test('Hat sich der Termin inzwischen geändert, übernimmt der Entwurf nichts; „Rückgängig" mischt keine zwei Ordnungen', () => {
  const neuer = p.allesZusammen(sechs());
  plan.ausDemPlan('d');
  const vorher = structuredClone(z.plan);
  assert.equal(p.uebernimm(neuer), null);
  assert.deepEqual(z.plan, vorher);
  const { rueckgaengig } = p.uebernimm(p.allesZusammen(p.entwurf(TERMIN)));
  p.uebernimm(p.lege(p.entwurf(TERMIN), 'v', { art: 'nach', gang: 1 }).entwurf);
  assert.equal(rueckgaengig(), false);
  assert.deepEqual(imPlan(), ['h1+h2+b+s', 'v']);
});

// ---------- Termine ----------

/** v und h1 zusammen, dann h2 mit b und s nach 50 Minuten, dann d. */
function gelegt() {
  assert.ok(p.uebernimm(p.stelleAbstand(p.lege(sechs(), 'h1', { art: 'mit', gang: 1 }).entwurf, 2, 20)));
  return daten.rezepte.map((r) => r.id);
}
const abstaende = () => plan.menueVon(daten.rezepte[0]).gaenge.map((g) => g.abstand);

test('Das ganze Menü wandert: Gänge und Abstände bleiben, das Termin-Blatt sieht es vorher; auf einen besetzten Termin nicht', () => {
  const alle = gelegt();
  assert.deepEqual(plan.menueMit(alle, MORGEN, '20:00').gaenge.map((g) => g.gerichte.length), [2, 3, 1]);
  assert.equal(terminProbe(alle, MORGEN, '20:00').anfang.gaenge.length, 3);
  const ohneBrot = alle.filter((x) => x !== 'brot');
  plan.setzeTermin(ohneBrot, MORGEN, '20:00');
  assert.deepEqual([imPlan(), abstaende()], [['h1+v', 'h2+b+s', 'd'], [30, 50, 45]]);
  assert.equal(feld('v').an, `${MORGEN} 20:00`);
  plan.setzeTermin(ohneBrot, MORGEN, '18:30');
  assert.deepEqual(imPlan(), ['h1+v', 'h2+b+s', 'd'], 'auch nur eine andere Uhrzeit');
  daten.rezepte.push(kunst('x', 'Vorspeise'));
  plan.setzeTermin(['x'], heute(), '12:00');
  assert.equal(plan.menueMit(ohneBrot, heute(), '12:00').gaenge.length, 5);
  plan.setzeTermin(ohneBrot, heute(), '12:00');
  assert.deepEqual(imPlan(), ['v', 'x', 'h1', 'h2+b+s', 'd']);
  assert.ok(z.plan.every((e) => !e.menue));
});

test('Ein einzelnes Gericht zieht um oder verliert den Termin: Es verliert seinen Gang, die anderen bleiben; zurück ordnet es sich neu ein', () => {
  gelegt();
  plan.setzeTermin(['h1'], MORGEN, '19:00');
  assert.equal(feld('h1'), undefined);
  assert.deepEqual([imPlan(), abstaende()], [['v', 'h2+b+s', 'd'], [30, 50, 45]]);
  const probe = plan.menueMit(['h1'], heute(), '19:00');
  const { rueckgaengig } = plan.setzeTermin(['h1'], heute(), '19:00');
  assert.deepEqual(imPlan(), ['v', 'h2+b+s', 'h1', 'd'], 'nach der Hauptspeise, vor dem Dessert');
  assert.deepEqual(probe.gaenge.map((g) => g.gerichte[0].id), ['v', 'h2', 'h1', 'd'], 'das Termin-Blatt sagte dasselbe');
  assert.ok(rueckgaengig());
  plan.setzeTermin(['h2'], null);
  assert.equal(feld('h2'), undefined);
  plan.setzeTermin(['b'], heute(), '19:00', 4);
  assert.deepEqual(feld('b').gang, 2, 'derselbe Termin noch einmal gesetzt ändert nichts');
});

test('Dazugekommen nach Kategorie: Beilagen zur Hauptspeise davor, Vorspeise nach vorn, Dessert ans Ende; heraus: Ein leerer Gang verschwindet', () => {
  const alle = gelegt();
  daten.rezepte.push(kunst('v2', 'Vorspeise'), kunst('b2', 'Beilage'), kunst('d2', 'Dessert'));
  plan.setzeTermin(['v2', 'b2', 'd2'], heute(), '19:00');
  assert.deepEqual(imPlan(), ['v2', 'h1+v', 'h2+b+s+b2', 'd', 'd2']);
  for (const rid of ['h2', 'b', 's', 'b2']) plan.ausDemPlan(rid);
  assert.deepEqual(imPlan(), ['v2', 'h1+v', 'd', 'd2']);
  assert.ok(alle.length);
  // Ohne Hauptspeise: Beilagen bleiben ein Gang für sich.
  p.uebernimm(p.lege(tisch(kunst('v', 'Vorspeise'), kunst('d', 'Dessert')), 'd', { art: 'vor', gang: 1 }).entwurf);
  daten.rezepte.push(kunst('b', 'Beilage'), kunst('s', 'Soßen'));
  plan.setzeTermin(['b', 's'], heute(), '19:00');
  assert.equal(imPlan().filter((x) => x === 'b+s').length, 1);
});

test('Passt `an` nicht zum Termin (eine ältere Fassung hat verlegt), gilt der Vorschlag', () => {
  gelegt();
  for (const e of z.plan) e.datum = MORGEN;
  assert.deepEqual(imPlan(), ['v', 'h1', 'h2+b+s', 'd']);
});

// ---------- Folgen ----------

const ofen = (timer, grad, art) => ({ timer, frei: true, geraet: { name: 'ofen', grad, art } });

test('Folgen: „Anfangen um" rechnet mit, ohne den Plan zu ändern; ist es zu spät, sagt es der Satz', () => {
  const e = tisch(kunst('v', 'Vorspeise', { a: Array(20).fill({}) }), kunst('h', 'Hauptspeise', { a: Array(20).fill({}) }));
  const vorher = JSON.stringify(z);
  const [getrennt, eins] = [p.folgen(e, uhr(8)), p.folgen(p.allesZusammen(e), uhr(8))];
  assert.equal(JSON.stringify(z), vorher);
  assert.equal(getrennt.anfang.um, anfangenUm(daten.rezepte[0]).um);
  assert.match(getrennt.anfang.text, /^Anfangen um 1[678]:\d\d$/);
  assert.ok(eins.anfang.um < getrennt.anfang.um);
  assert.match(p.folgen(e, uhr(18, 59)).anfang.text, /^Du müsstest um 1\d:\d\d anfangen, jetzt ist es 18:59\.$/);
  p.uebernimm(p.allesZusammen(e));
  assert.equal(anfangenUm(daten.rezepte[0]).um, eins.anfang.um, 'nach dem Übernehmen dieselbe Zeit, nicht der alte Plan');
});

test('Hinweis: Was zu lange fertig steht, mit beiden Gerichten am Ofen; vertragen sich die Einstellungen, gibt es keinen', () => {
  const zwei = (x, y) => tisch(kunst('huhn', 'Hauptspeise', { a: [{}, x, {}] }, { haelt: 5 }), kunst('gemuese', 'Beilage', { a: [{}, y, {}] }, { haelt: 5 }));
  const { hinweise } = p.folgen(zwei(ofen(50, 200, 'Umluft'), ofen(50, 200, 'Ober-/Unterhitze')), uhr(8));
  assert.equal(hinweise.length, 1);
  assert.match(hinweise[0].satz, /^(HUHN|GEMUESE): etwa \d+ Min\. vor dem Servieren fertig\. Im Ofen geht nicht beides zugleich: (HUHN bei 200 °C Umluft, GEMUESE bei 200 °C Ober-\/Unterhitze|GEMUESE bei 200 °C Ober-\/Unterhitze, HUHN bei 200 °C Umluft)\.$/);
  assert.ok(hinweise[0].minuten > 40);
  assert.ok(hinweise[0].grund.includes(`zugleich: ${hinweise[0].rezept.toUpperCase()} bei`), 'das Gericht selbst zuerst');
  assert.equal(hinweise[0].satz, `${hinweise[0].text} ${hinweise[0].grund}`);
  assert.match(p.folgen(zwei(ofen(50, 200, 'Umluft'), ofen(50, 160, 'Umluft')), uhr(8)).hinweise[0].grund, /: (HUHN bei 200 °C, GEMUESE bei 160 °C|GEMUESE bei 160 °C, HUHN bei 200 °C)\.$/);
  assert.deepEqual(p.folgen(zwei(ofen(50, 200, 'Umluft'), ofen(50, 200, 'Umluft')), uhr(8)).hinweise, []);
});

test('Hinweis ohne Ofen: Fehlen nur die Hände, steht kein Grund da; ein Gang zu spät steht auch da; höchstens zwei, je Gericht einer', () => {
  const lang = { timer: 40, frei: false };
  const { hinweise } = p.folgen(p.allesZusammen(tisch(...['a', 'b', 'c', 'd'].map((id) => kunst(id, 'Hauptspeise', { x: [{}, lang, {}] }, { haelt: 2 })))), uhr(8));
  assert.equal(hinweise.length, 2);
  assert.ok(hinweise[0].minuten >= hinweise[1].minuten && hinweise[0].rezept !== hinweise[1].rezept);
  for (const h of hinweise) assert.deepEqual([h.art, h.grund, h.satz], ['steht', '', `${h.rezept.toUpperCase()}: etwa ${dauer(h.minuten)} vor dem Servieren fertig.`]);
  const spaet = p.folgen(p.stelleAbstand(tisch(kunst('braten', 'Hauptspeise', { a: [{}, ofen(120, 90, 'Umluft'), {}] }), kunst('auflauf', 'Dessert', { a: [{}, ofen(90, 180, 'Umluft'), {}] })), 2, -15), uhr(8));
  assert.match(spaet.hinweise[0].satz, /^AUFLAUF: etwa \d+ Min\. zu spät fertig\. Im Ofen geht nicht beides zugleich: AUFLAUF bei 180 °C, BRATEN bei 90 °C\.$/);
});

test('Hinweis: Steht das Gericht selbst nicht im Ofen, nennt er keine fremden Ofenangaben; Minuten ab 60 in Stunden', () => {
  const alle = [];
  for (const grad of [90, 160, 220]) {
    const e = p.allesZusammen(tisch(kunst('gans', 'Hauptspeise', { a: [{}, ofen(120, 80, 'Umluft'), {}] }, { haelt: 5 }), kunst('gratin', 'Hauptspeise', { a: [{}, ofen(90, grad, 'Umluft'), {}] }, { haelt: 5 }), kunst('tatar', 'Vorspeise', { a: [{ timer: 30, frei: false }, {}] }, { haelt: 2 })));
    alle.push(...p.folgen(e, uhr(8)).hinweise);
  }
  assert.ok(alle.some((h) => h.grund) && alle.some((h) => h.minuten >= 60), JSON.stringify(alle));
  for (const h of alle) {
    if (h.grund) assert.match(h.grund, new RegExp(`zugleich: ${h.rezept.toUpperCase()} bei \\d+ °C, (?!${h.rezept.toUpperCase()})[A-Z]+ bei`));
    if (h.rezept === 'tatar') assert.equal(h.grund, '');
    assert.doesNotMatch(h.satz, /([6-9]\d|\d{3}) Min\./);
    if (h.minuten >= 60) assert.match(h.satz, /etwa \d Std\.( \d+ Min\.)? /);
  }
});

// ---------- Laufendes Kochen ----------

/** Kocht den Vorgang ab `um` bis `bis(bild)` oder „Fertig": { karten: [Schlüssel], jetzt }. */
function koche(id, um, bis = () => false) {
  const karten = [];
  let jetzt = um;
  f.beginneFolge(v.vorgang(id).r, v.vorgang(id).bausteine, um);
  for (let n = 0; n < 300; n++) {
    const { r, bausteine } = v.vorgang(id);
    const b = f.kochBild(r, bausteine, jetzt);
    if (bis(b)) return { karten, jetzt };
    karten.push(b.karte?.key ?? 'pause');
    if (b.haupt.art === 'fertig') return { karten, jetzt };
    if (b.art === 'pause') {
      assert.ok(b.pause.bereit || b.pause.weiterUm > jetzt, 'Pause ohne Ende');
      if (!b.pause.bereit) jetzt = b.pause.weiterUm;
    } else if (!b.karte.nachsehen && !(b.karte.schritt.timer && b.karte.schritt.frei)) jetzt += f.schrittMinuten(b.karte.schritt) * MIN;
    assert.ok(f.weiter(r, bausteine, jetzt));
  }
  throw new Error('kommt nicht ans Ende');
}
const gangKarten = (karten) => karten.filter(m.istGangKey);
const starte = (um) => { const menue = plan.menueVon(daten.rezepte[0]); return k.kocheTeile(menue, k.menueFaellig(menue), um); };
const vier = () => tisch(kunst('v', 'Vorspeise', { a: [{}, {}] }), kunst('h1', 'Hauptspeise', { a: [{}, {}] }), kunst('h2', 'Hauptspeise', { a: [{}, {}] }), kunst('d', 'Dessert', { a: [{}, {}] }));

test('Zwei Hauptspeisen gleichzeitig und alles zusammen: die Folge kommt ans Ende, mit den Gang-Karten der gelegten Gänge', () => {
  p.uebernimm(p.lege(vier(), 'h1', { art: 'mit', gang: 3 }).entwurf);
  assert.deepEqual(gangKarten(koche(starte(uhr(17)), uhr(17)).karten), ['gang/v/s01', 'gang/h1/s01']);
  p.uebernimm(p.allesZusammen(vier()));
  const { karten, jetzt } = koche(starte(uhr(17)), uhr(17));
  assert.deepEqual([gangKarten(karten), karten.filter((x) => x !== 'pause').length], [[], 8]);
  assert.ok(Math.abs(jetzt - uhr(19)) <= 10 * MIN);
});

test('Umlegen mitten im Kochen: Serviertes ist gesperrt und erscheint nicht noch einmal, der Rest folgt der neuen Ordnung', () => {
  vier();
  const id = starte(uhr(17));
  let { jetzt } = koche(id, uhr(17), (b) => b.karte?.key === 'gang/v/s01');
  assert.equal(p.entwurf(TERMIN).gesperrt, 1, 'das Anrichten hat begonnen');
  f.weiter(v.vorgang(id).r, v.vorgang(id).bausteine, jetzt);
  const e = p.entwurf(TERMIN);
  assert.deepEqual(e.gaenge.map((g) => g.gesperrt), [true, false, false, false]);
  assert.deepEqual(p.ziele(e, 'v'), []);
  assert.equal(p.lege(e, 'v', { art: 'mit', gang: 2 }).entwurf, e);
  assert.equal(p.lege(e, 'd', { art: 'mit', gang: 1 }).entwurf, e);
  assert.equal(p.lege(e, 'd', { art: 'vor', gang: 1 }).entwurf, e);
  assert.deepEqual(p.ziele(e, 'd').map((x) => x.text), ['2. Gang: H1', '3. Gang: H2', 'Nach V', 'Nach H1', 'Nach H2']);
  assert.equal(p.stelleAbstand(e, 1, 5), e);
  assert.deepEqual(bild(p.allesZusammen(e)), ['1. Gang|19:00|v', '2. Gang|19:30|h1+h2+d']);
  assert.deepEqual(bild(p.vorschlag(p.allesZusammen(e))), bild(e));
  assert.equal(z.kochen[id].jetzt, 'pause');
  assert.equal(p.folgen(e, jetzt).anfang, null, 'es wird schon gekocht');
  const { rueckgaengig } = p.uebernimm(p.lege(e, 'd', { art: 'nach', gang: 1 }).entwurf);
  for (const x of ['ansicht', 'platz', 'ruecknahme']) assert.equal(z.kochen[id][x], undefined, x);
  assert.ok(rueckgaengig());
  assert.equal(z.kochen[id].jetzt, 'pause');
  p.uebernimm(p.lege(e, 'd', { art: 'nach', gang: 1 }).entwurf);
  f.ordnePausen(jetzt);
  const { karten } = koche(id, jetzt);
  assert.deepEqual(gangKarten(karten), ['gang/d/s01', 'gang/h1/s01']);
  assert.deepEqual([...new Set(karten.filter((x) => x !== 'pause' && !m.istGangKey(x)).map((x) => x.split('/')[0]))], ['d', 'h1', 'h2']);
});

test('Umlegen in der Pause: Sie läutet zur neuen Zeit, ohne dass der Kochmodus offen ist; ist gleich etwas zu tun, steht die Karte bereit', () => {
  const lang = () => tisch(kunst('v', 'Vorspeise', { a: [{}, {}] }), kunst('h1', 'Hauptspeise', { a: [{}, { timer: 20, frei: false }] }), kunst('h2', 'Hauptspeise', { a: [{}, { timer: 60, frei: false }] }));
  const pausen = () => z.timer.filter((t) => t.id.endsWith('/pause'));
  const id = (lang(), starte(uhr(15)));
  f.beginneFolge(v.vorgang(id).r, v.vorgang(id).bausteine, uhr(15));
  const [davor] = pausen();
  assert.deepEqual([z.kochen[id].jetzt, pausen().length, davor.vorgang], ['pause', 1, id]);
  const { rueckgaengig } = p.uebernimm(p.allesZusammen(p.entwurf(TERMIN)), uhr(15));
  f.ordnePausen(uhr(15));
  const [danach] = pausen();
  assert.equal(pausen().length, 1);
  assert.ok(danach.ende < davor.ende && danach.ende > uhr(15), 'alles zusammen beginnt früher');
  const { r, bausteine } = v.vorgang(id);
  assert.equal(f.kochBild(r, bausteine, uhr(15)).pause.weiterUm, danach.ende, 'die Pause nennt dieselbe Zeit');
  assert.ok(rueckgaengig());
  f.ordnePausen(uhr(15));
  assert.deepEqual(pausen(), [davor]);
  // Kurz vor dem alten Beginn: Alles zusammen hätte längst anfangen müssen.
  p.uebernimm(p.allesZusammen(p.entwurf(TERMIN)), davor.ende - 5 * MIN);
  f.ordnePausen(davor.ende - 5 * MIN);
  assert.deepEqual([pausen(), z.kochen[id].jetzt], [[], undefined]);
  assert.equal(f.kochBild(v.vorgang(id).r, v.vorgang(id).bausteine, davor.ende - 5 * MIN).art, 'schritt');
  // Gleich noch einmal geändert, ohne den Kochmodus zu öffnen: Jetzt ist wieder Pause, und die läutet.
  p.uebernimm(p.vorschlag(p.entwurf(TERMIN)), davor.ende - 5 * MIN);
  f.ordnePausen(davor.ende - 5 * MIN);
  assert.deepEqual([pausen().map((x) => x.ende), z.kochen[id].jetzt], [[davor.ende], 'pause']);
});

test('Eine offene Karte, die ein Anrichten beginnt und jetzt später dran ist, weicht der Pause, und die läutet', () => {
  tisch(kunst('v', 'Vorspeise', { a: [{}, {}] }), kunst('h', 'Hauptspeise', { a: [{}, { timer: 20, frei: false }] }));
  p.uebernimm(p.lege(p.entwurf(TERMIN), 'h', { art: 'vor', gang: 1 }).entwurf);
  const id = starte(uhr(15));
  const { ab } = f.kochBild(v.vorgang(id).r, v.vorgang(id).bausteine, uhr(15)).pause.anrichten;
  f.beginneFolge(v.vorgang(id).r, v.vorgang(id).bausteine, ab);
  assert.equal(z.kochen[id].jetzt, 'h/a/s01');
  p.uebernimm(p.vorschlag(p.entwurf(TERMIN)), ab);
  f.ordnePausen(ab);
  assert.deepEqual([z.kochen[id].jetzt, z.timer.length], ['pause', 1]);
  assert.ok(z.timer[0].ende > ab);
});

test('Umlegen nach jeder Karte: Nie hängt etwas, kein Schritt fehlt, keine Gang-Karte kommt zweimal', () => {
  const legen = [(e) => p.allesZusammen(e), (e) => p.lege(e, 'd', { art: 'nach', gang: Math.max(1, e.gesperrt) }).entwurf, (e) => p.lege(e, 'h2', { art: 'mit', gang: 2 }).entwurf];
  for (const tun of legen) for (let halt = 0; halt < 14; halt++) {
    vier();
    const id = starte(uhr(17));
    let n = 0;
    const erst = koche(id, uhr(17), () => n++ === halt);
    const serviert = z.kochen[id].fertig.filter(m.istGangKey);
    const e = p.entwurf(TERMIN);
    assert.ok(p.uebernimm(tun(e)));
    const dann = koche(id, erst.jetzt);
    const wer = `${legen.indexOf(tun)} nach ${halt}`;
    assert.deepEqual(gangKarten(dann.karten).filter((x) => serviert.includes(x)), [], wer);
    assert.equal(new Set(gangKarten(dann.karten)).size, gangKarten(dann.karten).length, wer);
    const schritte = new Set([...erst.karten, ...dann.karten].filter((x) => x !== 'pause' && !m.istGangKey(x)));
    assert.equal(schritte.size, 8, wer);
  }
});

test('Reine Vorbereitung sperrt nicht: anderer Teil, Vortag, vor langem Ruhen; danach schon', () => {
  const kuehlen = { timer: 240, frei: true, text: 'Im Kühlschrank ruhen lassen.' };
  const [creme, h, eis] = [kunst('creme', 'Dessert', { a: [{}, kuehlen, {}] }), kunst('h', 'Hauptspeise', { vor: [{}], teller: [{}, {}] }), kunst('eis', 'Dessert', { a: [{}] }, { vorab: { tage: 1 } })];
  h.bausteine[1].braucht = ['vor'];
  tisch(h, creme, eis);
  hakeAb(eis, 'a', true);
  hakeAb(h, 'vor', true);
  const id = k.oeffneVorgang(creme, creme.bausteine, uhr(12));
  z.kochen[id].fertig = ['creme/a/s01', 'creme/a/s02'];
  assert.equal(p.entwurf(TERMIN).gesperrt, 0);
  z.kochen[id].fertig.push('creme/a/s03');
  assert.equal(p.entwurf(TERMIN).gesperrt, 2);
});

test('Beginnt ein Gang, während das Blatt offen ist, wird sein Umlegen nicht mehr übernommen', () => {
  const neuer = p.lege(vier(), 'v', { art: 'nach', gang: 2 }).entwurf;
  const id = starte(uhr(17));
  koche(id, uhr(17), (b) => b.karte?.key === 'v/a/s02');
  assert.equal(p.uebernimm(neuer), null);
  assert.ok(p.uebernimm(p.lege(p.entwurf(TERMIN), 'h2', { art: 'mit', gang: 2 }).entwurf));
});

test('Serviert bleibt serviert, auch wenn das vordere Gericht des Gangs den Plan verlässt', () => {
  p.uebernimm(p.lege(vier(), 'h1', { art: 'mit', gang: 1 }).entwurf); // h1 + v, h2, d
  const id = starte(uhr(17));
  const { jetzt } = koche(id, uhr(17), (b) => b.karte?.key === 'h2/a/s01' || b.karte?.key === 'gang/h2/s01');
  assert.ok(z.kochen[id].fertig.includes('gang/h1/s01'));
  plan.ausDemPlan('h1');
  const { karten } = koche(id, jetzt);
  assert.deepEqual(gangKarten(karten), ['gang/h2/s01']);
});

test('Das Menü wandert mitten im Kochen auf eine andere Uhrzeit: Die gelegten Gänge gelten weiter', () => {
  p.uebernimm(p.lege(vier(), 'h1', { art: 'mit', gang: 3 }).entwurf);
  const id = starte(uhr(17));
  const { jetzt } = koche(id, uhr(17), (b) => b.karte?.key === 'v/a/s02');
  plan.setzeTermin(['v', 'h1', 'h2', 'd'], heute(), '20:00');
  assert.deepEqual(imPlan(), ['v', 'h1+h2', 'd']);
  assert.deepEqual(gangKarten(koche(id, jetzt).karten), ['gang/v/s01', 'gang/h1/s01']);
  assert.equal(tagesRechnung(posten(), heute(), uhr(21)) != null, true);
});

// ---------- Laden, Sicherung, Übergabe ----------

test('Beim Laden kostet ein kaputtes Feld nur sich selbst, nie den Eintrag', () => {
  const an = `${heute()} 19:00`;
  const gut = { gang: 2, abstand: 35, an };
  const lade = (menue) => { const stand = { ...structuredClone(FORM.leer), format: 2, plan: [{ rezept: 'v', datum: heute(), zeit: '19:00', tage: {}, menue }] }; FORM.saeubere(stand); assert.ok(FORM.gueltig(stand)); return stand.plan[0]; };
  assert.deepEqual(lade(gut).menue, gut);
  assert.deepEqual(lade({ ...gut, abstand: null }).menue, { ...gut, abstand: null });
  assert.deepEqual(lade({ ...gut, abstand: 5000 }).menue, { gang: 2, an }, 'ohne brauchbaren Abstand gilt der übliche');
  for (const falsch of [null, 5, 'x', [], {}, { gang: 0, an }, { gang: 1.5, an }, { gang: '1', an }, { gang: 1 }, { gang: 1, an: 'morgen' }, { gang: 1, an: '2027-02-31 19:00' }, { gang: 1, an: `${an} x` }]) {
    const e = lade(falsch);
    assert.deepEqual([e.rezept, 'menue' in e], ['v', false], JSON.stringify(falsch));
  }
});

const alsUrl = (paket) => `https://x.test/${adresse.uebernahme(paket)}`;

test('Sicherung und Übergabe hin und zurück; ein alter Link und eine ältere App gehen weiter', async () => {
  gelegt();
  z.plan.push({ rezept: 'fremd', datum: MORGEN, zeit: '19:00', tage: {}, menue: { gang: 3, abstand: 60, an: `${heute()} 19:00` } });
  const da = structuredClone(z.plan);
  assert.deepEqual(liesSicherung(alsSicherung(uhr(12)).text, uhr(12)).stand.plan, da);
  const { link } = await macheLinks({ packe, alsUrl }, uhr(12));
  const paket = paketAus(link.url);
  const { menue, ...ohne } = da.at(-1);
  assert.deepEqual((await liesPaket(paket, entpacke, uhr(12))).stand.plan, [...da.slice(0, -1), ohne], 'was für einen anderen Termin galt, bleibt zurück');
  const roh = JSON.parse(await entpacke(paket.slice(1)));
  assert.deepEqual(roh.g.find((e) => e.r === 'h2').m, [2, 50]);
  assert.equal(roh.g.find((e) => e.r === 'brot').m, undefined);
  const mit = async (m1) => (await liesPaket(`1${await packe(JSON.stringify({ ...roh, g: [{ r: 'v', d: heute(), z: '19:00', ...m1 }] }))}`, entpacke, uhr(12))).stand.plan[0];
  assert.equal((await mit({})).menue, undefined, 'alter Link');
  for (const falsch of [null, 'x', 7, {}, [], [0, 30], ['1'], [1.5]]) assert.deepEqual([(await mit({ m: falsch })).rezept, (await mit({ m: falsch })).menue], ['v', undefined], JSON.stringify(falsch));
});
