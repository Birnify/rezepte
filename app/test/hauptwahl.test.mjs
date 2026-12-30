// Mehrere Hauptspeisen an einem Termin (konzept-menueplan.md, „Gleichzeitig oder nacheinander"): Vorauswahl, Wahl, Portionen, Termin-Blatt, Menü-Blatt,
// laufendes Kochen, Rückgängig, Sicherung und Übergabe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mitIds } from './umgebung.mjs';
import { baueVerlauf } from './verlauf.mjs';
import { Teil } from './seite.mjs';

baueVerlauf('#/plan');
history.replaceState({ i: 0 }, '');
const teile = { hinweis: new Teil(), meldung: new Teil() };
globalThis.document = { getElementById: (id) => teile[id] ?? null, createElement: () => new Teil(), documentElement: new Teil(), querySelector: () => null };

const { daten, portionen, setzePortionen } = await import('../js/modell/rezepte.js');
const { z, FORM } = await import('../js/modell/stand.js');
const { heute, tagPlus, isoTag } = await import('../js/helfer.js');
const { menueMit, menueVon, setzeTermin, ausDemPlan, zahlFuerTermin } = await import('../js/modell/plan.js');
const { hauptWahl, setzeEssen, wahlSchluessel } = await import('../js/modell/hauptwahl.js');
const { hauptPortionen, menueZahlText, stellePortionen } = await import('../js/modell/portionen.js');
const p = await import('../js/modell/menueplan.js');
const k = await import('../js/modell/kochen.js');
const f = await import('../js/modell/kochfolge.js');
const a = await import('../js/modell/abschluss.js');
const v = await import('../js/modell/vorgang.js');
const { ordneKochstand } = await import('../js/modell/lebenslauf.js');
const { terminProbe, anfangenUm } = await import('../js/modell/tagesrechnung.js');
const { setzeTermine, unterzeile, zieheAufTag } = await import('../js/modell/verteilen.js');
const { bedarfVon } = await import('../js/modell/einkauf.js');
const { topfZeile } = await import('../js/modell/topf.js');
const { alsSicherung, liesSicherung } = await import('../js/modell/sicherung.js');
const { macheLinks, liesPaket } = await import('../js/modell/uebergabe.js');
const { bereinigt } = await import('../js/modell/pruefung.js');
const { packe, entpacke } = await import('../js/dienste/packen.js');
const { adresse, paketAus } = await import('../js/adressen.js');
const blatt = await import('../js/kern/blatt.js');
const t = await import('../js/ansichten/teile/terminblatt.js');
const { menueBlatt, menueAktionen } = await import('../js/ansichten/teile/menueblatt.js');

const uhr = (h, min = 0) => { const d = new Date(); d.setHours(h, min, 0, 0); return d.getTime(); };
const kunst = (id, kategorie, titel = id.toUpperCase()) => ({ id, kategorie, titel, portionen: 2, bausteine: [{
  id: 'a', name: `${id} a`, arbeit: 2, zutaten: [{ menge: 100, einheit: 'g', name: `Ware ${id}` }], vorab: { tage: 0, lagerung: null, hinweis: null },
  schritte: mitIds([{}, {}]).map((s) => ({ text: `${id} ${s.id}`, waehrend: null, ...s }))
}] });
const TAG = heute();
const MORGEN = tagPlus(TAG, 1);
const ZEIT = '19:00';
// Feste Uhr: Nach 19 Uhr schlägt das Termin-Blatt den nächsten Tag vor, und die Tests hingen an der Tageszeit.
const MITTAG = uhr(12);
globalThis.Date = class extends Date {
  constructor(...teile) { super(...(teile.length ? teile : [MITTAG])); }
  static now() { return MITTAG; }
};
const TERMIN = { datum: TAG, zeit: ZEIT };
function neu(...rezepte) {
  if (blatt.offenesBlatt()) { blatt.schliesseBlatt(); blatt.verlaufGeaendert(); }
  daten.rezepte = rezepte;
  Object.assign(z, { plan: [], erledigt: {}, kochen: {}, timer: [], ofen: {}, portionen: {}, auslaufend: {}, bereit: {} });
}
/** Alle nacheinander auf denselben Termin; ohne eigene Wahl. */
const lege = (...ids) => ids.forEach((rid) => setzeTermin([rid], TAG, ZEIT));
const V = () => kunst('v', 'Vorspeise');
const D = () => kunst('d', 'Dessert');
const B = () => kunst('b', 'Beilage', 'Kartoffelsalat');
const H1 = () => kunst('h1', 'Hauptspeise', 'Bifteki mit Feta');
const H2 = () => kunst('h2', 'Hauptspeise', 'Steak rückwärts');
const H3 = () => kunst('h3', 'Hauptspeise', 'Curry');
const gaenge = () => { const [e] = z.plan.filter((x) => x.datum === TAG); return menueVon(daten.rezepte.find((r) => r.id === e.rezept)).gaenge.map((g) => g.gerichte.map((r) => r.id).join('+')); };
const zahlen = () => Object.fromEntries(daten.rezepte.map((r) => [r.id, portionen(r)]));
const feld = (rid) => z.plan.find((e) => e.rezept === rid).haupt;
const alleDa = (...r) => { neu(...r); lege(...r.map((x) => x.id)); };

// ---------- Vorauswahl und Wahl ----------

test('Vorauswahl: nur Hauptspeisen (mit Beilagen) gleichzeitig, mit Vorspeise oder Dessert nacheinander; gespeichert wird dabei nichts', () => {
  alleDa(H1(), H2(), B());
  assert.deepEqual(gaenge(), ['h1+h2+b']);
  assert.ok(z.plan.every((e) => !e.haupt && !e.menue));
  alleDa(H1(), H2(), D());
  assert.deepEqual(gaenge(), ['h1', 'h2', 'd']);
  alleDa(V(), H1(), H2());
  assert.deepEqual(gaenge(), ['v', 'h1', 'h2']);
});

test('Wahl: Gleichzeitig ist ein Gang mit allen Beilagen, Vorspeise und Dessert behalten ihre', () => {
  alleDa(V(), H1(), H2(), B(), D());
  setzeEssen(['h1'], TAG, ZEIT, null, { gleich: true });
  assert.deepEqual(gaenge(), ['v', 'h1+h2+b', 'd']);
  assert.deepEqual(menueVon(daten.rezepte[0]).gaenge.map((g) => new Date(g.um).toLocaleTimeString('de-DE', { hour: 'numeric', minute: '2-digit' })), ['19:00', '19:30', '20:15']);
  assert.deepEqual(feld('d'), { gleich: true, an: `${TAG} ${ZEIT}` }, 'steht an jedem Gericht des Termins');
});

test('Einmal gewählt, bleibt die Wahl, auch wenn Gerichte dazukommen oder gehen, auch das zuerst gewählte', () => {
  neu(H1(), H2(), D(), H3());
  lege('h1', 'h2');
  setzeEssen(['h2'], TAG, ZEIT, null, { gleich: true });
  lege('d');
  assert.deepEqual(gaenge(), ['h1+h2', 'd']);
  lege('h3');
  assert.deepEqual(gaenge(), ['h1+h2+h3', 'd']);
  ausDemPlan('h1');
  ausDemPlan('h2');
  lege('h1');
  assert.deepEqual(gaenge(), ['h3+h1', 'd']);
  neu(H1(), H2(), D());
  lege('h1', 'h2', 'd');
  setzeEssen(['h1'], TAG, ZEIT, null, { gleich: false });
  ausDemPlan('d');
  assert.deepEqual(gaenge(), ['h1', 'h2'], 'ohne Wahl wäre es jetzt gleichzeitig');
});

test('Zieht das ganze Menü um, geht die Wahl mit; ein einzelnes Gericht nimmt sie nicht mit und übernimmt die am Ziel', () => {
  neu(H1(), H2(), H3());
  lege('h1', 'h2');
  setzeEssen(['h1'], TAG, ZEIT, null, { gleich: false });
  setzeTermin(['h1', 'h2'], MORGEN, '18:00');
  assert.deepEqual(menueVon(daten.rezepte[0]).gaenge.length, 2);
  assert.deepEqual(feld('h1'), { gleich: false, an: `${MORGEN} 18:00` });
  setzeTermin(['h1'], TAG, ZEIT);
  assert.equal(feld('h1'), undefined);
  setzeTermin(['h3'], MORGEN, '18:00');
  assert.deepEqual(feld('h3'), { gleich: false, an: `${MORGEN} 18:00` });
});

test('Selbst gelegte Gänge gehen vor, die Karte zeigt, was gilt; erst wer umschaltet, rückt die Hauptspeisen, der Rest und die Abstände bleiben', () => {
  alleDa(V(), H1(), H2(), D());
  let e = p.lege(p.entwurf(TERMIN), 'h2', { art: 'nach', gang: 4 }).entwurf; // Steak nach dem Dessert
  p.uebernimm(p.stelleAbstand(e, 2, 15));
  assert.deepEqual(gaenge(), ['v', 'h1', 'd', 'h2']);
  assert.equal(hauptWahl(['h1'], TAG, ZEIT).gleich, false);
  assert.match(hauptWahl(['h1'], TAG, ZEIT).optionen[1].unter, /^Bifteki um 19:45, Steak rückwärts um /);
  setzeEssen(['h1'], TAG, ZEIT, 4);
  assert.deepEqual(gaenge(), ['v', 'h1', 'd', 'h2'], 'nur die Portionen gestellt');
  setzeEssen(['h1'], TAG, ZEIT, null, { gleich: true });
  assert.deepEqual(gaenge(), ['v', 'h1+h2', 'd']);
  assert.equal(p.entwurf(TERMIN).gaenge[1].abstand, 45, 'der gestellte Abstand bleibt');
  e = p.lege(p.entwurf(TERMIN), 'v', { art: 'mit', gang: 2 }).entwurf;
  p.uebernimm(e);
  assert.equal(hauptWahl(['h1'], TAG, ZEIT).gleich, true);
  assert.deepEqual(gaenge(), ['h1+h2+v', 'd']);
});

// ---------- Die Karte im Blatt ----------

test('Die Karte: nur ab zwei Hauptspeisen, mit echten Zeiten; sie nennt, wer schon da ist, ändert nichts und folgt Tag und Auswahl', () => {
  neu(V(), H1(), H2(), H3(), B());
  lege('h1');
  const vorher = JSON.stringify(z);
  assert.equal(hauptWahl(['b'], TAG, ZEIT), null);
  assert.equal(hauptWahl(['h2'], MORGEN, ZEIT), null);
  assert.equal(hauptWahl(['h2'], TAG, '20:00'), null);
  assert.equal(hauptWahl([], TAG, ZEIT), null);
  assert.deepEqual(hauptWahl(['h2'], TAG, ZEIT), {
    gleich: true, fest: false, titel: 'Bifteki mit Feta steht hier auch schon',
    optionen: [
      { gleich: true, name: 'Gleichzeitig', unter: 'beide um 19:00, zusammen oder zur Wahl' },
      { gleich: false, name: 'Nacheinander', unter: 'Bifteki um 19:00, Steak rückwärts um 19:30' }
    ]
  });
  const mitVor = hauptWahl(['v', 'h2'], TAG, ZEIT);
  assert.equal(mitVor.gleich, false);
  assert.deepEqual(mitVor.optionen.map((x) => x.unter), ['beide um 19:30, zusammen oder zur Wahl', 'Bifteki um 19:30, Steak rückwärts um 20:00']);
  assert.equal(hauptWahl(['h2', 'h3'], TAG, ZEIT).optionen[0].unter, 'alle um 19:00, zusammen oder zur Wahl');
  assert.equal(hauptWahl(['h2', 'h3'], MORGEN, ZEIT).titel, 'Zwei Hauptgerichte zur selben Zeit');
  assert.equal(JSON.stringify(z), vorher);
  lege('h3');
  assert.equal(hauptWahl(['h2'], TAG, ZEIT).titel, 'Bifteki mit Feta und Curry stehen hier auch schon');
});

test('„Anfangen gegen" und Warnungen im Blatt rechnen mit der Wahl, der Plan danach genauso', () => {
  neu(H1(), H2());
  lege('h1');
  const bei = (gleich) => terminProbe(['h2'], TAG, ZEIT, uhr(8), gleich).anfang;
  assert.deepEqual([bei(null), bei(true), bei(false)].map((a) => a.gaenge.length), [1, 1, 2]);
  assert.ok(bei(false).um > bei(true).um, 'nacheinander ist vor dem Essen weniger zu tun');
  assert.deepEqual(z.plan.length, 1);
  const probe = bei(false).um;
  setzeEssen(['h2'], TAG, ZEIT, null, { gleich: false });
  assert.equal(anfangenUm(daten.rezepte[1]).um, probe);
});

// ---------- Portionen ----------

test('Gleichzeitig: je Hauptspeise eine Zahl, alles andere richtet sich nach der Summe, auch in Einkauf, Bereitstellen und Topf-Regel', () => {
  alleDa(V(), H1(), H2(), B(), D(), kunst('brot', 'Backen'));
  const { zahl } = setzeEssen(['h1'], TAG, ZEIT, null, { gleich: true, zahlen: { h1: 4, h2: 2 } });
  assert.deepEqual(zahlen(), { v: 6, h1: 4, h2: 2, b: 6, d: 6, brot: 2 });
  assert.deepEqual(zahl, [4, 2]);
  assert.equal(menueZahlText(menueVon(daten.rezepte[0])), '4 + 2 Portionen');
  assert.equal([...bedarfVon([daten.rezepte[3]]).values()][0].menge, 300);
  const topf = { ...B(), portionenBis: 4, geraete: ['Schnellkochtopf (6 l)'] };
  topf.bausteine[0].schritte[0].text = 'Alles in den Schnellkochtopf geben.';
  daten.rezepte[3] = topf;
  assert.match(topfZeile(topf, topf.bausteine[0], topf.bausteine[0].schritte[0]), /in 2 Durchgängen/);
  assert.match(hauptPortionen(menueVon(topf), {}).saetze.join(' '), /Kartoffelsalat und D: für 6 Portionen.*10 l/);
});

test('Vorgabe bei Gleichzeitig ist die bisherige Zahl je Gericht; zurück auf Nacheinander gilt eine, die größte der Hauptspeisen', () => {
  neu(H1(), H2(), B());
  setzePortionen(daten.rezepte[1], 3);
  lege('h1', 'h2', 'b');
  assert.deepEqual(zahlen(), { h1: 2, h2: 3, b: 5 });
  assert.equal(zahlFuerTermin(['h1'], TAG, ZEIT, null, { gleich: false }), 3);
  setzeEssen(['h1'], TAG, ZEIT, null, { gleich: false });
  assert.deepEqual(zahlen(), { h1: 3, h2: 3, b: 3 });
  setzeEssen(['h1'], TAG, ZEIT, null, { gleich: true });
  assert.deepEqual(zahlen(), { h1: 3, h2: 3, b: 6 });
  setzeEssen(['h1'], TAG, ZEIT, null, { gleich: false });
  assert.deepEqual(zahlen(), { h1: 3, h2: 3, b: 3 }, 'hin und zurück ist wieder dasselbe');
  setzeEssen(['h1'], TAG, ZEIT, 5);
  assert.deepEqual(zahlen(), { h1: 5, h2: 5, b: 5 });
});

test('Kommt oder geht eine Hauptspeise, ändert sich ihre Zahl auf der Rezeptseite oder kippt die Vorauswahl, stimmt der Rest wieder', () => {
  neu(H1(), H2(), H3(), B(), D());
  lege('h1', 'h2', 'b');
  assert.equal(zahlen().b, 4);
  lege('h3');
  assert.equal(zahlen().b, 6);
  stellePortionen(daten.rezepte[0], 1);
  assert.deepEqual([zahlen().h1, zahlen().b], [3, 7]);
  const { mengen } = ausDemPlan('h1');
  assert.deepEqual([zahlen().b, mengen], [4, 'Kartoffelsalat jetzt für 4 Portionen']);
  const { mengen: fort } = setzeTermin(['h3'], MORGEN, ZEIT);
  assert.deepEqual([zahlen().b, fort], [2, 'Kartoffelsalat jetzt für 2 Portionen']);
  lege('h3');
  assert.equal(zahlen().b, 4);
  lege('d'); // jetzt nacheinander
  assert.deepEqual(gaenge(), ['h2+b', 'h3', 'd']);
  assert.deepEqual([zahlen().h2, zahlen().h3, zahlen().b, zahlen().d], [2, 2, 2, 2]);
});

test('Wird eine Beilage schon gekocht, bleibt ihre Menge', () => {
  alleDa(H1(), H2(), B());
  const b = daten.rezepte[2];
  const id = k.kocheTeile(b, b.bausteine, uhr(17));
  const { r, bausteine } = v.vorgang(id);
  f.beginneFolge(r, bausteine, uhr(17));
  f.weiter(r, bausteine, uhr(17));
  setzeEssen(['h1'], TAG, ZEIT, null, { gleich: true, zahlen: { h1: 6 } });
  assert.deepEqual([zahlen().h1, zahlen().b], [6, 4]);
});

// ---------- Ziehen, Verteilen, Menü-Blatt ----------

test('Ziehen und „Auf Tage verteilen": keine Frage, es gilt die Vorauswahl oder die Wahl am Termin', () => {
  neu(H1(), H2(), B());
  lege('h1');
  setzeTermin(['b'], TAG, ZEIT);
  setzeTermin(['h2'], MORGEN, ZEIT);
  assert.match(zieheAufTag('h2', TAG, uhr(8)).text, /^Steak rückwärts: Termin /);
  assert.deepEqual([gaenge(), zahlen().b, feld('h2')], [['h1+h2+b'], 4, undefined]);
  neu(H1(), H2(), B());
  const stand = { ids: ['h1', 'h2', 'b'], tage: { h1: TAG, h2: TAG, b: TAG }, aktiv: 'h1', zeit: ZEIT };
  assert.match(unterzeile(stand, 'b'), /4 Portionen/, 'das Blatt sagt vorher die Summe');
  setzeTermine(stand.ids.map((rezept) => ({ rezept, datum: TAG })), ZEIT);
  assert.deepEqual([gaenge(), zahlen().b], [['h1+h2+b'], 4]);
});

const knoepfe = (e) => p.umordnungen(e).map((x) => x.art);
test('Menü-Blatt: ein Knopf für die Hauptgerichte, nur wenn er etwas ändert; dasselbe wie „Alles zusammen" steht nur einmal da', () => {
  alleDa(V(), H1(), H2(), B(), D());
  let e = p.entwurf(TERMIN);
  assert.deepEqual(knoepfe(e), ['gleichzeitig', 'zusammen']);
  e = p.hauptAndersherum(e);
  assert.deepEqual(e.gaenge.map((g) => g.ids.join('+')), ['v', 'h1+h2+b', 'd']);
  assert.equal(knoepfe(e)[0], 'nacheinander');
  assert.deepEqual(gaenge(), ['v', 'h1', 'h2+b', 'd'], 'erst mit „Änderungen übernehmen"');
  const { mengen, rueckgaengig } = p.uebernimm(e);
  assert.deepEqual([gaenge(), feld('v').gleich, z.plan.some((x) => x.menue)], [['v', 'h1+h2+b', 'd'], true, false]);
  assert.match(mengen, /Kartoffelsalat.*4 Portionen/);
  assert.ok(rueckgaengig());
  assert.deepEqual([gaenge(), zahlen().b, feld('v')], [['v', 'h1', 'h2+b', 'd'], 2, undefined]);
  alleDa(H1(), H2(), B());
  assert.deepEqual(knoepfe(p.entwurf(TERMIN)), ['nacheinander']);
  p.uebernimm(p.hauptAndersherum(p.entwurf(TERMIN)));
  assert.deepEqual([gaenge(), feld('b').gleich], [['h1', 'h2+b'], false]);
  assert.deepEqual(knoepfe(p.entwurf(TERMIN)), ['gleichzeitig'], '„Alles zusammen" und der Vorschlag täten dasselbe');
  alleDa(V(), H1(), D());
  assert.deepEqual(knoepfe(p.entwurf(TERMIN)), ['zusammen']);
  menueAktionen.menueOeffnen({ dataset: { key: `${TAG} ${ZEIT}` }, getAttribute: () => null });
  assert.doesNotMatch(menueBlatt(), /Hauptgerichte/);
});

test('Umlegen im Menü-Blatt zählt als Wahl, „Vorschlag wiederherstellen" nimmt sie zurück', () => {
  alleDa(V(), H1(), H2(), D(), H3());
  p.uebernimm(p.lege(p.entwurf(TERMIN), 'h2', { art: 'mit', gang: 2 }).entwurf);
  p.uebernimm(p.lege(p.entwurf(TERMIN), 'h3', { art: 'mit', gang: 2 }).entwurf);
  assert.deepEqual([gaenge(), hauptWahl(['h1'], TAG, ZEIT).gleich], [['v', 'h1+h2+h3', 'd'], true]);
  p.uebernimm(p.vorschlag(p.entwurf(TERMIN)));
  assert.deepEqual([gaenge(), z.plan.some((e) => e.haupt || e.menue)], [['v', 'h1', 'h2', 'h3', 'd'], false]);
});

// ---------- Laufendes Kochen und bestehende Termine ----------

const starte = () => { const menue = menueVon(daten.rezepte[0]); const id = k.kocheTeile(menue, k.menueFaellig(menue), uhr(17)); const { r, bausteine } = v.vorgang(id); f.beginneFolge(r, bausteine, uhr(17)); return id; };
const karten = (id) => { const { r, bausteine } = v.vorgang(id); return f.kochBild(r, bausteine, uhr(17)).gaenge?.map((g) => g.gerichte.map((x) => x.id).join('+')); };

test('Ab „Los geht\'s" steht die Folge fest: Ein Dessert, das dazukommt, ordnet nichts um', () => {
  neu(H1(), H2(), D());
  lege('h1', 'h2');
  const id = starte();
  assert.equal(feld('h1').gleich, true);
  lege('d');
  assert.deepEqual([gaenge(), karten(id)], [['h1+h2', 'd'], ['h1+h2', 'd']]);
});

test('Ein Kochen aus einer früheren Fassung bleibt nacheinander; ein Termin, an dem noch nicht gekocht wird, folgt der Vorauswahl und behält seine Mengen', () => {
  alleDa(H1(), H2(), B());
  starte();
  for (const e of z.plan) delete e.haupt; // so hat es die alte Fassung hinterlassen
  ordneKochstand(uhr(17));
  assert.deepEqual([gaenge(), feld('h1').gleich], [['h1', 'h2+b'], false]);
  neu(H1(), H2(), B());
  z.plan = ['h1', 'h2', 'b'].map((rezept) => ({ rezept, ...TERMIN, tage: {} }));
  ordneKochstand(uhr(17));
  assert.deepEqual([gaenge(), zahlen().b, feld('h1')], [['h1+h2+b'], 2, undefined]);
});

test('Hat das Anrichten einer Hauptspeise begonnen, steht die Folge fest; davor lässt sie sich noch umstellen', () => {
  alleDa(H1(), H2());
  const id = starte();
  assert.equal(hauptWahl(['h1'], TAG, ZEIT).fest, false);
  setzeEssen(['h1'], TAG, ZEIT, null, { gleich: false }, uhr(17));
  assert.deepEqual(karten(id), ['h1', 'h2']);
  const { r, bausteine } = v.vorgang(id);
  f.weiter(r, bausteine, uhr(18, 50)); // aus der Pause
  f.weiter(r, bausteine, uhr(18, 50));
  const da = hauptWahl(['h1'], TAG, ZEIT, true);
  assert.deepEqual([da.fest, da.gleich, da.optionen.map((x) => x.name)], [true, false, ['Nacheinander']]);
  setzeEssen(['h1'], TAG, ZEIT, null, { gleich: true }, uhr(18, 50));
  assert.deepEqual(gaenge(), ['h1', 'h2']);
  assert.equal(p.hauptAndersherum(p.entwurf(TERMIN)).gaenge.length, 2);
});

// ---------- Rückgängig, Sicherung, Übergabe ----------

test('„Rückgängig" stellt Wahl, Gänge und alle Portionen wieder her', () => {
  alleDa(H1(), H2(), B(), D());
  const vorher = structuredClone([z.plan, z.portionen]);
  const { rueckgaengig } = setzeEssen(['h1'], TAG, ZEIT, null, { gleich: true, zahlen: { h1: 5 } });
  assert.deepEqual(zahlen(), { h1: 5, h2: 2, b: 7, d: 7 });
  assert.ok(rueckgaengig());
  assert.deepEqual([z.plan, z.portionen], vorher);
});

test('Sicherung und Link nehmen die Wahl mit; Format bleibt 2, Falsches kostet nur sich selbst, Stände ohne das Feld gelten', async () => {
  alleDa(H1(), H2(), B());
  setzeEssen(['h1'], TAG, ZEIT, null, { gleich: false });
  assert.equal(FORM.format, 2);
  const gelesen = liesSicherung(alsSicherung(uhr(12)).text, uhr(12));
  assert.deepEqual(gelesen.stand.plan, z.plan);
  const alsUrl = (paket) => `https://x.test/${adresse.uebernahme(paket)}`;
  const { link } = await macheLinks({ packe, alsUrl }, uhr(12));
  const paket = await liesPaket(paketAus(link.url), entpacke, uhr(12));
  assert.deepEqual(paket.stand.plan.map((e) => e.haupt), z.plan.map((e) => e.haupt));
  const stand = structuredClone({ ...z });
  stand.plan[0].haupt = { gleich: 'ja', an: `${TAG} ${ZEIT}` };
  stand.plan[1].haupt = { gleich: true };
  delete stand.plan[2].haupt;
  FORM.saeubere({ ...structuredClone(stand), format: 2 });
  assert.deepEqual(bereinigt(stand).stand.plan.map((e) => 'haupt' in e), [false, false, false]);
});

// ---------- Das Termin-Blatt ----------

const tun = t.blattAktionen();
const druecke = (aktion, key) => tun[aktion]({ dataset: { key } });
const zeigtAn = () => /id="hauptwahl-(true|false)"[^>]* checked/.exec(t.terminBlatt())?.[1] ?? null;
const zahlIm = (name) => Number(new RegExp(`aria-label="${name}">.*?<b>(\\d+)</b>`, 's').exec(t.terminBlatt())?.[1]);

test('Termin-Blatt: Radiogruppe, eigene Regler, und Umschalten hin und her verliert keine Eingabe', () => {
  neu(H1(), H2(), B());
  lege('h1', 'b');
  t.oeffneTermin(['h2'], false, TAG);
  assert.match(t.terminBlatt(), /role="radiogroup" aria-labelledby="haupttitel"/);
  assert.equal(zeigtAn(), 'true');
  assert.match(t.terminBlatt(), /terminblatt hoch/, 'gleich hoch, ob die Frage dasteht oder nicht');
  druecke('blattHauptPortion', 'h1 1');
  druecke('blattHauptPortion', 'h1 1');
  assert.deepEqual([zahlIm('Bifteki mit Feta'), zahlIm('Steak rückwärts')], [4, 2]);
  assert.match(t.terminBlatt(), /Kartoffelsalat: für 6 Portionen \(4 \+ 2\)/);
  druecke('blattHaupt', 'false');
  assert.deepEqual([zeigtAn(), zahlIm('Für wie viele\\?')], ['false', 4], 'im Blatt für vier gestellt heißt auch nacheinander für vier');
  druecke('blattPortion', '1');
  assert.equal(zahlIm('Für wie viele\\?'), 5);
  druecke('blattHaupt', 'true');
  assert.deepEqual([zahlIm('Bifteki mit Feta'), zahlIm('Steak rückwärts')], [4, 2], 'was je Gericht dastand, steht wieder da');
  druecke('blattHaupt', 'false');
  assert.equal(zahlIm('Für wie viele\\?'), 5);
  // Anderer Tag: keine Frage; zurück steht die Wahl wieder da.
  druecke('blattDatum', MORGEN);
  assert.equal(zeigtAn(), null);
  druecke('blattDatum', TAG);
  assert.equal(zeigtAn(), 'false');
  druecke('terminSetzen');
  assert.deepEqual([gaenge(), zahlen()], [['h1+b', 'h2'], { h1: 5, h2: 5, b: 5 }]);
});

test('Termin-Blatt mit Auswahl: Abwählen nimmt die Frage weg; wer nur einzelne Zahlen stellt, hat Gleichzeitig gewählt', () => {
  neu(H1(), H2(), D());
  for (const rid of ['h1', 'h2', 'd']) z.plan.push({ rezept: rid, datum: null, zeit: ZEIT, tage: {} });
  t.oeffneTermin(['h1', 'h2', 'd'], true, MORGEN);
  assert.equal(zeigtAn(), 'false', 'mit Dessert');
  tun.blattGericht({ dataset: { key: 'd' }, checked: false });
  assert.equal(zeigtAn(), 'true');
  tun.blattGericht({ dataset: { key: 'h1' }, checked: false });
  assert.equal(zeigtAn(), null);
  tun.blattGericht({ dataset: { key: 'h1' }, checked: true });
  druecke('blattHauptPortion', 'h1 1');
  tun.blattGericht({ dataset: { key: 'd' }, checked: true });
  assert.equal(zeigtAn(), 'true');
  druecke('terminSetzen');
  assert.deepEqual([zahlen(), feld('d').gleich], [{ h1: 3, h2: 2, d: 5 }, true]);
  assert.ok(wahlSchluessel(['h1'], MORGEN, ZEIT).includes('h2') && isoTag(new Date()) === TAG);
  assert.equal(menueMit(['h1'], MORGEN, ZEIT).gaenge.length, 2);
});

test('Gekocht und gegessen: Verlässt ein fertiges Gericht den Plan, bleiben die Mengen der übrigen', () => {
  alleDa(H1(), H2(), B(), D());
  setzeEssen(['h1'], TAG, ZEIT, null, { gleich: true });
  assert.deepEqual(zahlen(), { h1: 2, h2: 2, b: 4, d: 4 });
  const fertig = (r) => {
    f.beginneFolge(r, r.bausteine);
    for (let i = 0; i < 9 && f.kochBild(r, r.bausteine).haupt.art !== 'fertig'; i++) f.weiter(r, r.bausteine);
    a.fertigGekocht(r, r.bausteine);
  };
  fertig(daten.rezepte[0]);
  assert.equal(z.plan.some((e) => e.rezept === 'h1'), false);
  assert.deepEqual([zahlen().h2, zahlen().b, zahlen().d], [2, 4, 4]);
});

test('Termin-Blatt: Die gemeinsame Zahl wandert nicht in die eigenen; ohne die Frage gestellt, geht sie mit dem Gericht mit', () => {
  neu(H1(), H2(), V());
  setzePortionen(daten.rezepte[0], 4);
  lege('h1');
  lege('v');
  t.oeffneTermin(['h2'], false, TAG);
  assert.equal(zeigtAn(), 'false');
  druecke('blattPortion', '1');
  assert.equal(zahlIm('Für wie viele\\?'), 5);
  druecke('blattHaupt', 'true');
  assert.deepEqual([zahlIm('Bifteki mit Feta'), zahlIm('Steak rückwärts')], [4, 2]);
  druecke('blattDatum', MORGEN);
  druecke('blattPortion', '1');
  const allein = zahlIm('Für wie viele\\?');
  druecke('blattDatum', TAG);
  assert.deepEqual([zeigtAn(), zahlIm('Bifteki mit Feta'), zahlIm('Steak rückwärts')], ['true', 4, allein]);
});

test('Steht eine Beilage anders als die Summe, behauptet die Unterzeile nichts', () => {
  alleDa(H1(), H2(), B());
  assert.equal(menueZahlText(menueVon(daten.rezepte[0])), '2 + 2 Portionen');
  setzePortionen(daten.rezepte[2], 3);
  assert.equal(menueZahlText(menueVon(daten.rezepte[0])), '');
});
