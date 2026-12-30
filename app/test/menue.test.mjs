// Das Menü eines Termins (konzept-verbesserung.md 6.1): Gänge, Servierzeiten, gemeinsamer Kochvorgang, Rückwärtsplanung, „Anfangen um".
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { mitIds } from './umgebung.mjs';

const { daten, hakeAb, portionen, setzePortionen, erledigt } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const { heute, tagPlus } = await import('../js/helfer.js');
const m = await import('../js/modell/menue.js');
const plan = await import('../js/modell/plan.js');
const k = await import('../js/modell/kochen.js');
const v = await import('../js/modell/vorgang.js');
const leben = await import('../js/modell/lebenslauf.js');
const f = await import('../js/modell/kochfolge.js');
const { vertraegt } = await import('../js/modell/ofen.js');
const { posten } = await import('../js/modell/tagesplan.js');
const { kochWahl } = await import('../js/modell/kochwahl.js');
const { anfangenUm, anfangAngabe, esstage, servierZeit, tagesRechnung, terminProbe } = await import('../js/modell/tagesrechnung.js');
const { timerBis } = await import('../js/modell/schrittangaben.js');
const { fertigGekocht } = await import('../js/modell/abschluss.js');
const { laeuftGerade } = await import('../js/modell/laeuftgerade.js');
const { laufAngabe } = await import('../js/modell/laufend.js');
const { menuePortionen } = await import('../js/modell/portionen.js');
const { geraeteZeilen, setzeGeraet, geraetSchluessel } = await import('../js/modell/bereit.js');
const { bereinigt } = await import('../js/modell/pruefung.js');
const { laeutet } = await import('../js/modell/timer.js');

/** Was „Kochen“ im Plan über den ersten Termin sagt: läuft er, und was fehlt dabei? */
const laufStand = () => { const { gruppen: [g], laeuft } = kochWahl(posten()); return { kocht: laeuft, dazu: (g?.gerichte ?? []).filter((x) => x.dazu).map((x) => x.r.id) }; };

const MIN = 60000;
const uhr = (h, min = 0) => { const d = new Date(); d.setHours(h, min, 0, 0); return d.getTime(); };
const zeit = (um) => new Date(um).toLocaleTimeString('de-DE', { hour: 'numeric', minute: '2-digit' });
const ORDNER = new URL('../../rezepte/', import.meta.url);
const alle = readdirSync(ORDNER).filter((x) => x.endsWith('.json')).map((x) => JSON.parse(readFileSync(new URL(x, ORDNER), 'utf8')));
for (const r of alle) for (const b of r.bausteine) for (const s of b.schritte) { const bis = timerBis(s); if (bis) s.timerBis = bis; }
const BETE = 'rote-bete-salzkruste';
const GANS = 'gans-mit-rosa-brust-confierten';
const RAVIOLO = 'eigelb-raviolo';
const FONDANT = 'schokoladenfondant-mit-fluessigem-kern-sterne';
const mit = (id) => { const r = alle.find((x) => x.id === id); assert.ok(r, id); return r; };

const kunst = (id, kategorie, teile = { a: [{}] }, braucht = {}) => ({ id, kategorie, titel: id.toUpperCase(), portionen: 2, bausteine: Object.entries(teile).map(([bid, schritte]) => ({
  id: bid, name: `${id} ${bid}`, arbeit: schritte.length, zutaten: [], braucht: braucht[bid], vorab: { tage: 0, lagerung: null, hinweis: null },
  schritte: mitIds(schritte).map((s) => ({ text: `${bid} ${s.id}`, waehrend: null, ...s }))
})) });
function neu(...rezepte) {
  daten.rezepte = rezepte;
  Object.assign(z, { plan: [], erledigt: {}, kochen: {}, timer: [], ofen: {}, portionen: {}, auslaufend: {}, bereit: {} });
  return rezepte;
}
/** Alle an den Tisch, heute um 19:00; Teile für frühere Tage sind erledigt. */
function menueHeute(...rezepte) {
  neu(...rezepte);
  plan.setzeTermin(rezepte.map((r) => r.id), heute(), '19:00');
  for (const r of rezepte) for (const b of r.bausteine) if (b.vorab?.tage && b !== m.anrichtenVon(r)) hakeAb(r, b.id, true);
  return plan.menueVon(rezepte[0]);
}
/** Den Vorgang ab `um` kochen, wie es die App tut: [{ um, art, key, teil }]. Jeder Schritt braucht seine geschätzte Zeit. */
function kocheDurch(id, um, { bis = () => false } = {}) {
  const liste = [];
  let jetzt = um;
  f.beginneFolge(v.vorgang(id).r, v.vorgang(id).bausteine, um); // wie der Kochmodus beim Betreten
  for (let n = 0; n < 900; n++) {
    const { r, bausteine } = v.vorgang(id);
    const bild = f.kochBild(r, bausteine, jetzt);
    const karte = bild.karte ?? bild.pause;
    liste.push({ um: jetzt, art: bild.art, key: bild.karte?.key ?? null, nachsehen: !!bild.karte?.nachsehen, bild, schritt: bild.karte?.schritt });
    if (bild.haupt.art === 'fertig' || bis(bild)) return { liste, ende: jetzt, r, bausteine };
    assert.ok(karte, 'Karte oder Pause');
    if (bild.art === 'pause') {
      assert.ok(bild.pause.bereit || bild.pause.weiterUm > jetzt, `Pause ohne Ende: ${r.id}`);
      if (!bild.pause.bereit) jetzt = bild.pause.weiterUm;
      f.weiter(r, bausteine, jetzt);
      continue;
    }
    if (!bild.karte.nachsehen && !(bild.karte.schritt.timer && bild.karte.schritt.frei)) jetzt += f.schrittMinuten(bild.karte.schritt) * MIN;
    assert.ok(f.weiter(r, bausteine, jetzt), `${r.id}: ${bild.karte.key}`);
  }
  throw new Error('kommt nicht ans Ende');
}

test('Gänge: Kategorie sagt den Gang, Beilagen und Soßen gehen zur Hauptspeise davor, Backen und Fonds haben keinen', () => {
  const r = (id, kategorie) => kunst(id, kategorie);
  const gaenge = (...liste) => m.gaengeVon(liste).map((g) => [g.name, ...g.gerichte.map((x) => x.id)]);
  assert.deepEqual(gaenge(r('d', 'Dessert'), r('h', 'Hauptspeise'), r('b', 'Beilage'), r('s', 'Soßen'), r('v', 'Vorspeise'), r('brot', 'Backen')),
    [['1. Gang', 'v'], ['2. Gang', 'h', 'b', 's'], ['3. Gang', 'd']]);
  const zwei = [r('x', 'Beilage'), r('h1', 'Hauptspeise'), r('b1', 'Beilage'), r('h2', 'Hauptspeise'), r('b2', 'Soßen')];
  assert.deepEqual(gaenge(...zwei), [['', 'h1', 'h2', 'x', 'b1', 'b2']], 'nur Hauptspeisen: gleichzeitig');
  assert.deepEqual(m.gaengeVon(zwei, null, false).map((g) => [g.name, ...g.gerichte.map((x) => x.id)]), [['1. Gang', 'h1', 'x', 'b1'], ['2. Gang', 'h2', 'b2']]);
  assert.deepEqual(gaenge(r('v', 'Vorspeise'), r('b', 'Beilage'), r('s', 'Soßen')), [['1. Gang', 'v'], ['2. Gang', 'b', 's']]);
  assert.deepEqual(gaenge(r('v', 'Vorspeise'), r('d', 'Dessert')), [['1. Gang', 'v'], ['2. Gang', 'd']]);
  assert.deepEqual(gaenge(r('h', 'Hauptspeise'), r('b', 'Beilage')), [['', 'h', 'b']], 'ein Gang allein hat keinen Namen');
  assert.deepEqual(gaenge(r('f', 'Fonds'), r('b', 'Backen')), []);
});

test('Servierzeiten: 19:00, ein Gang 30 Minuten danach, das Dessert 45', () => {
  const zeiten = (...arten) => m.servierzeiten({ datum: heute(), zeit: '19:00', gerichte: arten.map((a, i) => kunst(`r${i}`, a)) }).map((g) => zeit(g.um));
  assert.deepEqual(zeiten('Vorspeise', 'Hauptspeise', 'Dessert'), ['19:00', '19:30', '20:15']);
  assert.deepEqual(zeiten('Vorspeise', 'Hauptspeise', 'Hauptspeise'), ['19:00', '19:30', '20:00']);
  assert.deepEqual(zeiten('Hauptspeise', 'Hauptspeise'), ['19:00'], 'nur Hauptspeisen: gleichzeitig');
  assert.deepEqual(zeiten('Vorspeise', 'Dessert'), ['19:00', '19:45']);
  assert.deepEqual(zeiten('Dessert'), ['19:00']);
});

test('Ein Menü sind nur Gerichte mit demselben Tag und derselben Uhrzeit', () => {
  const [a, b, c] = neu(kunst('a', 'Vorspeise'), kunst('b', 'Hauptspeise'), kunst('c', 'Dessert'));
  plan.setzeTermin(['a', 'b'], heute(), '19:00');
  plan.setzeTermin(['c'], heute(), '20:00');
  assert.deepEqual(plan.menueVon(a).gerichte, [a, b]);
  assert.equal(plan.menueVon(c), null);
  assert.equal(plan.menues().length, 1);
});

test('Anrichten: der Teil des Esstags, der andere braucht, sonst der letzte', () => {
  assert.equal(m.anrichtenVon(mit(BETE)).id, 'anrichten');
  assert.equal(m.anrichtenVon(mit(GANS)).id, 'anrichten');
  const r = kunst('x', 'Hauptspeise', { a: [{}], b: [{}], c: [{}] }, { b: ['a'] });
  assert.equal(m.anrichtenVon(r).id, 'b');
  assert.equal(m.anrichtenVon(kunst('y', 'Hauptspeise', { a: [{}], b: [{}] })).id, 'b');
});

// ---------- Die Folge ----------

const drei = () => menueHeute(mit(BETE), mit(GANS), mit(FONDANT));
/** Das Menü so vorausberechnet, wie es ab `um` gekocht würde, mit oberen Werten. */
function voraus(menue, um) {
  const teile = f.mitMenue(menue, menue.gerichte.flatMap((r) => f.neueTeile(r, k.faelligHeute(r))), um);
  return { teile, eintraege: f.vorausberechnung(teile, null, {}, um, true).eintraege };
}
const starte = (menue, um) => k.kocheTeile(menue, k.menueFaellig(menue), um);

test('Rote Bete, Gans, Dessert: ein Vorgang; die Bete wird angerichtet, während die Gans gart und ruht, die Gans beginnt lange vor der Vorspeise', () => {
  const menue = drei();
  const an = anfangenUm(mit(BETE));
  assert.deepEqual(an.gaenge.map((g) => `${g.name} ${zeit(g.um)}`), ['1. Gang 19:00', '2. Gang 19:30', '3. Gang 20:15']);
  const id = starte(menue, an.um);
  assert.equal(Object.keys(z.kochen).length, 1);
  assert.match(id, new RegExp(`^menue-${heute()}-1900~`));
  assert.equal(v.vorgang(id).r.kurztitel ?? v.vorgang(id).r.titel, `Menü ${new Date().toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')} 19:00`);
  const { liste, r, bausteine, ende } = kocheDurch(id, an.um);
  const um = (key) => liste.find((e) => e.key === key && !e.nachsehen).um;
  const bete = um(`${BETE}/anrichten/s02`);
  assert.ok(um(`${GANS}/anrichten/s04`) < bete, 'die Gans ist schon im Ofen gewesen');
  const [vorspeise, haupt] = liste.filter((e) => e.art === 'gang');
  assert.ok(um(`${GANS}/anrichten/s07`) >= vorspeise.um, 'gegrillt wird erst nach der Vorspeise');
  assert.ok(Math.abs(vorspeise.um - uhr(19)) <= 10 * MIN, zeit(vorspeise.um));
  assert.ok(um(`${FONDANT}/backen/s04`) > haupt.um);
  assert.ok(Math.abs(ende - uhr(20, 15)) <= 10 * MIN, zeit(ende));
  // Gang-Karte
  assert.equal(vorspeise.bild.karte.satz, '1. Gang servieren.');
  assert.equal(vorspeise.bild.haupt.text, 'Weiter');
  assert.equal(vorspeise.bild.karte.timer, null);
  assert.equal(vorspeise.bild.karte.wechsel.titel, 'Danach Gans mit Jus');
  assert.equal(vorspeise.bild.karte.wechsel.grund, '2. Gang um 19:30');
  assert.equal(haupt.bild.karte.wechsel.grund, '3. Gang um 20:15');
  assert.ok(haupt.bild.gaenge.every((g) => g.gerichte.length));
  assert.deepEqual(haupt.bild.gaenge.map((g) => [g.name, g.zeit, g.zustand]), [['1. Gang', '19:00', 'serviert'], ['2. Gang', '19:30', 'jetzt'], ['3. Gang', '20:15', '']]);
  assert.equal(haupt.bild.gericht, null);
  assert.equal(liste.find((e) => e.key === `${GANS}/anrichten/s04`).bild.gericht, 'Gans mit Jus');
  assert.match(vorspeise.bild.zaehler, /^\d+ von \d+ erledigt$/);
  assert.equal(vorspeise.bild.gesamt, r.bausteine.filter((b) => bausteine.includes(b)).flatMap((b) => b.schritte).length, 'Gang-Karten zählen nicht mit');
  // Pause
  const pause = liste.find((e) => e.bild.pause?.anrichten?.gang === '1. Gang').bild.pause;
  assert.match(pause.satz, /^Alles vorbereitet\. Anrichten ab \*\*18:\d\d\*\*\.$/);
  // Fertig: alles abgehakt, alle Gerichte aus dem Plan, „Rückgängig" holt es zurück
  const { ausDemPlan, rueckgaengig } = fertigGekocht(r, bausteine, ende);
  assert.ok(ausDemPlan);
  assert.deepEqual([z.plan.length, Object.keys(z.kochen).length], [0, 0]);
  rueckgaengig();
  assert.deepEqual([z.plan.length, Object.keys(z.kochen).length], [3, 1]);
});

test('Gans und Fondant: Der Ofen heizt für das Dessert erst, wenn die Gans heraus ist', () => {
  const menue = menueHeute(mit(GANS), mit(FONDANT));
  const { liste } = kocheDurch(starte(menue, uhr(16)), uhr(16));
  const stelle = (key) => liste.findIndex((e) => e.key === key);
  assert.ok(stelle(`${FONDANT}/backen/s01`) > stelle(`${GANS}/anrichten/s08`));
});

test('Die Pause vor dem Anrichten: „Jetzt schon weiter" beginnt es', () => {
  const menue = menueHeute(mit(BETE), mit(GANS));
  const id = starte(menue, uhr(14));
  const { r, bausteine } = v.vorgang(id);
  f.beginneFolge(r, bausteine, uhr(14));
  assert.match(f.kochBild(r, bausteine, uhr(14)).pause.satz, /^Alles vorbereitet\. Anrichten ab \*\*15:\d\d\*\*\.$/);
  assert.ok(f.schonWeiter(r, bausteine, uhr(14)));
  assert.equal(f.kochBild(r, bausteine, uhr(14)).karte.key.split('/')[0], GANS);
});

/** Die Gans für sich; `datum` null: ohne Termin. Liefert den eben geöffneten Kochmodus um 10:00. */
function gansFuerSich(datum = heute()) {
  menueHeute(mit(GANS));
  if (!datum) plan.setzeTermin([GANS], null, null);
  else if (datum !== heute()) plan.setzeTermin([GANS], datum, '19:00');
  const g = mit(GANS);
  const id = k.oeffneVorgang(g, g.bausteine.filter((b) => !erledigt(g, b)), uhr(10));
  const { r, bausteine } = v.vorgang(id);
  f.beginneFolge(r, bausteine, uhr(10));
  return { id, r, bausteine, bild: (um = uhr(10)) => f.kochBild(r, bausteine, um) };
}

test('Ein einzelnes Gericht mit Termin heute hat die Pause auch; ohne Termin, an einem anderen Tag oder mit nur einem Teil nicht', () => {
  const { id, bild } = gansFuerSich();
  assert.equal(z.kochen[id].anlass.art, 'gericht');
  const { pause, haupt, gaenge, gericht } = bild();
  const { anrichten } = pause;
  assert.match(pause.satz, /^Alles vorbereitet\. Anrichten ab \*\*1[56]:\d\d\*\*\.$/);
  assert.equal(anrichten.hinweis, 'Dann geht es mit Brust und Anrichten weiter, damit das Essen um 19:00 steht.');
  assert.deepEqual([haupt.text, gaenge, gericht], ['Jetzt schon weiter', [], null]);
  const { liste, ende } = kocheDurch(id, uhr(10));
  assert.equal(liste.filter((e) => e.art === 'gang').length, 0);
  assert.ok(ende <= uhr(19, 10) && ende >= uhr(18, 40), zeit(ende));
  assert.equal(gansFuerSich(null).bild().art, 'schritt');
  assert.equal(gansFuerSich(tagPlus(heute(), 1)).bild().art, 'schritt');
  const [r] = menueHeute2(kunst('solo', 'Hauptspeise', { a: [{}, {}] }));
  k.oeffneVorgang(r, r.bausteine, uhr(10));
  assert.equal(f.kochBild(r, r.bausteine, uhr(10)).art, 'schritt');
});
const menueHeute2 = (...rezepte) => { menueHeute(...rezepte); return rezepte; };

test('Die Pause läutet zur Anrichtezeit wie jeder Timer; „Jetzt schon weiter" und „Weiter" beenden sie, „Zurück" stellt sie wieder', () => {
  const { id, r, bausteine, bild } = gansFuerSich();
  const { ab } = bild().pause.anrichten;
  const eigene = () => z.timer.filter((t) => t.vorgang === id);
  assert.deepEqual(eigene(), [{ id: `${GANS}/anrichten/pause`, vorgang: id, ende: ab, dauer: (ab - uhr(10)) / MIN }]);
  assert.deepEqual([bild().leisten, bild().kapseln], [[], []], 'die Pause sagt es selbst');
  assert.deepEqual(bereinigt(structuredClone(z)).stand.timer, z.timer, 'die Prüfung lässt ihn durch');
  assert.equal(leben.begonneneTeile(id).size, 0, 'das Anrichten ist damit nicht begonnen');
  assert.deepEqual(laeuftGerade(uhr(10)).timer.map((t) => [t.name, t.zustand, t.knoepfe.map((x) => x.art)]), [['Brust und Anrichten', 'beginnt dann', ['zumTeil']]]);
  assert.ok(f.schonWeiter(r, bausteine, uhr(11)));
  assert.deepEqual(eigene(), []);
  assert.ok(f.zurueckBlaettern(r, bausteine, uhr(11)));
  assert.equal(eigene()[0].ende, ab);
  // Abgelaufen: Er läutet, bis „Ton aus“ getippt ist.
  assert.ok(!laeutet(ab - 1) && laeutet(ab + 30 * MIN));
  const [leiste] = bild(ab + 1000).leisten;
  assert.deepEqual([leiste.name, leiste.tonAus], ['Brust und Anrichten', true]);
  assert.equal(bild(ab + 1000).pause.satz, 'Jetzt anrichten.');
  assert.equal(f.ordnePausen(ab + 1000), false, 'er bleibt stehen');
  assert.ok(f.weiter(r, bausteine, ab + 60000));
  assert.deepEqual([eigene(), bild(ab + 60000).art], [[], 'schritt']);
});

test('Die Pause folgt dem Termin, und mit dem Kochen verschwindet sie', () => {
  const { id, bild } = gansFuerSich();
  const { ab } = bild().pause.anrichten;
  plan.setzeTermin([GANS], heute(), '20:00');
  assert.ok(f.ordnePausen(uhr(10)));
  assert.deepEqual(z.timer.map((t) => t.ende - ab), [60 * MIN]);
  assert.equal(f.ordnePausen(uhr(10)), false);
  plan.setzeTermin([GANS], tagPlus(heute(), 1), '19:00');
  f.ordnePausen(uhr(10));
  assert.deepEqual(z.timer, []);
  plan.setzeTermin([GANS], heute(), '19:00');
  const nochmal = gansFuerSich();
  assert.equal(z.timer.length, 1);
  delete z.kochen[nochmal.id];
  assert.equal(leben.wartenderTeil(mit(GANS), m.anrichtenVon(mit(GANS))), null, 'kein wartender Teil');
  assert.ok(f.ordnePausen(uhr(10)));
  assert.deepEqual(z.timer, []);
  assert.ok(id);
});

test('Nach der Gang-Karte kommt das Schlussstück des nächsten Gangs erst zu seiner Zeit; „Jetzt schon weiter" zieht es vor', () => {
  const w = { timer: 20, timerBis: 60, frei: true }; // der Timer steht auf dem unteren Wert, geplant wird mit dem oberen
  const menue = menueHeute(kunst('v', 'Vorspeise', { a: [{}, {}] }), kunst('h', 'Hauptspeise', { a: [{}, w, {}, {}, {}] }));
  const id = starte(menue, uhr(17));
  const { liste } = kocheDurch(id, uhr(17), { bis: (bild) => bild.art === 'gang' });
  const { r, bausteine } = v.vorgang(id);
  const { um } = liste.at(-1);
  assert.ok(f.weiter(r, bausteine, um));
  const { pause } = f.kochBild(r, bausteine, um);
  assert.equal(pause.satz, `Alles vorbereitet. Anrichten ab **${zeit(pause.anrichten.ab)}**.`);
  assert.ok(pause.anrichten.ab >= uhr(19, 15) && pause.anrichten.ab < uhr(19, 30), zeit(pause.anrichten.ab));
  assert.match(pause.anrichten.hinweis, /damit der 2\. Gang um 19:30 steht\.$/);
  assert.equal(z.timer.find((t) => t.id === 'h/a/pause').ende, pause.anrichten.ab);
  assert.ok(f.schonWeiter(r, bausteine, um));
  assert.equal(f.kochBild(r, bausteine, um).karte.key, 'h/a/s03');
  assert.ok(f.weiter(r, bausteine, um + MIN));
  assert.equal(f.kochBild(r, bausteine, um + MIN).karte.key, 'h/a/s04', 'einmal begonnen, geht es ohne Pause weiter');
});

test('Hauptspeise mit Beilage und Soße: ein Gang, keine Gang-Karte, alle sind zur selben Zeit fertig', () => {
  const w = (timer) => ({ timer, frei: true });
  const menue = menueHeute(kunst('fisch', 'Hauptspeise', { a: [{}, w(20), {}] }), kunst('reis', 'Beilage', { a: [{}, w(30), {}] }), kunst('jus', 'Soßen', { a: [{}, w(60), {}] }));
  assert.equal(menue.gaenge.length, 1);
  const { liste, ende } = kocheDurch(starte(menue, uhr(17)), uhr(17));
  assert.equal(liste.filter((e) => e.art === 'gang').length, 0);
  assert.ok(Math.abs(ende - uhr(19)) <= 10 * MIN, zeit(ende));
});

test('Raviolo und Gans nacheinander: zwei Gänge; Vorspeise und Dessert ohne Hauptspeise: auch', () => {
  for (const [a, b, namen] of [[RAVIOLO, GANS, ['1. Gang']], [BETE, FONDANT, ['1. Gang']]]) {
    const { gerichte, zeit: um } = menueHeute(mit(a), mit(b));
    plan.setzeTermin(gerichte.map((r) => r.id), heute(), um, null, { gleich: false });
    const menue = plan.menueVon(mit(a));
    const an = anfangenUm(mit(a));
    const { liste } = kocheDurch(starte(menue, an.um), an.um);
    assert.deepEqual(liste.filter((e) => e.art === 'gang').map((e) => e.bild.karte.b.name), namen);
  }
});

const ARTEN = ['Vorspeise', 'Hauptspeise', 'Dessert', 'Beilage', 'Soßen', 'Backen', 'Fonds'];
/** 30 Rezepte aus allen Kategorien, dazu die großen. */
const stichprobe = (() => {
  const je = ARTEN.map((a) => alle.filter((r) => r.kategorie === a));
  const reihum = Array.from({ length: 30 }, (_, i) => je.map((l) => l[i])).flat().filter(Boolean);
  return [...new Set([mit(BETE), mit(GANS), mit(FONDANT), mit(RAVIOLO), ...reihum])].slice(0, 30);
})();

test('Alle Paare aus 30 Rezepten: Jedes Menü kommt ans Ende, kein Schlussstück vor dem Gang davor, kein Ofen-Konflikt, der erste Gang pünktlich', () => {
  assert.equal(stichprobe.length, 30);
  const paare = stichprobe.flatMap((a, i) => stichprobe.slice(i + 1).map((b) => [a, b]));
  assert.equal(paare.length, 435);
  for (const [a, b] of paare) {
    const wer = `${a.id} + ${b.id}`;
    const menue = menueHeute(a, b);
    const an = anfangenUm(a);
    assert.equal(anfangenUm(b).um, an.um, wer);
    const { teile, eintraege } = voraus(menue, an.um);
    const getan = eintraege.filter((e) => !e.nachsehen);
    assert.ok(teile.flatMap((t) => t.schritte).every((s) => getan.some((e) => e.schritt.key === s.key)), `${wer}: ans Ende`);
    for (const t of teile.filter((x) => x.nach)) {
      const serviert = getan.find((e) => e.schritt.teil === t.nach).um;
      const zuFrueh = getan.filter((e) => e.schritt.teil === t.id && e.um < serviert && !e.uebersprungen && m.imSchlussstueck(t, e.schritt, teile));
      // Was aus dem Ofen muss, wartet nie.
      assert.deepEqual(zuFrueh.filter((e) => !t.schritte.some((s) => s.geraet && s.nr < e.schritt.nr)).map((e) => e.schritt.key), [], wer);
    }
    const imOfen = getan.filter((e) => e.schritt.geraet?.grad && e.wartetBis).map((e) => ({ ...e.schritt.geraet, teil: e.schritt.teil, von: e.um, bis: e.wartetBis, key: e.schritt.key }));
    for (const x of imOfen) for (const y of imOfen) assert.ok(x.teil === y.teil || x.bis <= y.von || y.bis <= x.von || vertraegt(x, y), `${wer}: ${x.key} und ${y.key}`);
    const [gang] = menue.gaenge;
    if (!gang) continue;
    const enden = getan.filter((e) => gang.gerichte.some((r) => e.schritt.teil === `${r.id}/${m.anrichtenVon(r).id}`)).flatMap((e) => [e.bis ?? 0, e.wartetBis ?? 0]);
    assert.ok(Math.max(...enden) - gang.um <= 10 * MIN, `${wer}: erster Gang ${zeit(Math.max(...enden))}`);
  }
});

/** Wie weit jeder Gang laut `eintraege` von seiner Servierzeit liegt, in Minuten; minus: zu früh. */
const abstaende = (menue, eintraege) => menue.gaenge.map((g) => {
  const seine = eintraege.filter((e) => !e.nachsehen && g.gerichte.some((r) => e.schritt.teil === `${r.id}/${m.anrichtenVon(r).id}`));
  return (Math.max(...seine.flatMap((e) => [e.bis ?? 0, e.wartetBis ?? 0])) - g.um) / MIN;
});

test('Abstand zur Servierzeit über dieselben Paare: kein Gang mehr als 20 Minuten zu früh; kommt einer über 10 Minuten zu spät, sagt es die Warnung', () => {
  let spaete = 0;
  for (const [i, a] of stichprobe.entries()) for (const b of stichprobe.slice(i + 1)) {
    const menue = menueHeute(a, b);
    const an = anfangenUm(a);
    const { warnungen } = tagesRechnung(posten(), heute(), an.um);
    const abstand = abstaende(menue, voraus(menue, an.um).eintraege);
    abstand.forEach((x, n) => {
      const wer = `${a.id} + ${b.id}: Gang ${n + 1} ${x} Min.`;
      assert.ok(x >= -m.ZU_FRUEH, wer);
      if (x <= 10) return;
      spaete += 1;
      assert.ok(n && x < 30, wer);
      assert.ok(warnungen.some((w) => w.text.startsWith(`${menue.gaenge[n].name} so erst ca. `)), `${wer} ${JSON.stringify(warnungen.map((w) => w.text))}`);
    });
    if (abstand.every((x) => x <= 10)) assert.deepEqual(warnungen.filter((w) => w.art === 'essen').map((w) => w.text), [], `${a.id} + ${b.id}`);
  }
  assert.ok(spaete <= 5, `${spaete} zu spät`);
});

test('Belegt der Hauptgang den Ofen, bis das Dessert ihn bräuchte, nennen Plan und Termin-Blatt den späteren Gang mit dem Grund, einmal', () => {
  const ofen = (timer, grad) => ({ timer, frei: true, geraet: { name: 'ofen', grad, art: 'Umluft' } });
  menueHeute(kunst('braten', 'Hauptspeise', { a: [{}, ofen(120, 90), {}] }), kunst('auflauf', 'Dessert', { a: [{}, ofen(90, 180), {}] }));
  const [r] = daten.rezepte;
  const an = anfangenUm(r);
  const { warnungen } = tagesRechnung(posten(), heute(), an.um - 60 * MIN);
  assert.equal(warnungen.length, 1);
  assert.match(warnungen[0].text, /^2\. Gang so erst ca\. 20:1\d\.$/);
  assert.equal(warnungen[0].grund, 'Der Ofen ist vorher belegt (BRATEN).');
  const probe = terminProbe(['braten', 'auflauf'], heute(), '19:00', an.um - 60 * MIN);
  assert.deepEqual(probe.warnungen, warnungen.map(({ text, grund }) => ({ text, grund })));
  assert.equal(probe.anfang.um, an.um);
});

test('Einige Paare Karte für Karte bis „Fertig"', () => {
  for (let i = 0; i < stichprobe.length; i += 2) {
    const menue = menueHeute(stichprobe[i], stichprobe[i + 1]);
    const an = anfangenUm(stichprobe[i]);
    const { r, bausteine, ende } = kocheDurch(starte(menue, an.um), an.um);
    fertigGekocht(r, bausteine, ende);
    assert.deepEqual(z.kochen, {}); // was am Ende noch kühlt, wartet ohne Vorgang weiter
    assert.ok(z.plan.every((e) => z.timer.some((t) => t.id.startsWith(`${e.rezept}/`))), r.id);
  }
});

test('Im echten Vorgang wie im Plan: Ein langes Anrichten ohne Wartezeit (Rotkohl, Bœuf) ist nicht als Ganzes gesperrt, das Menü endet zur geplanten Zeit', () => {
  for (const ids of [['burrata-mit-tomaten-tomatenvinaigrette-und', 'boeuf-bourguignon', 'apfelrotkohl-sterne-niveau'], [BETE, GANS, 'apfelrotkohl-sterne-niveau']]) {
    const menue = menueHeute(...ids.map(mit));
    const an = anfangenUm(mit(ids[0]));
    const letzter = uhr(19, 30); // der Hauptgang ist der letzte Gang
    const { ende } = kocheDurch(starte(menue, an.um), an.um);
    assert.ok(ende <= letzter + 20 * MIN, `${ids.join(' + ')}: Ende ${zeit(ende)}, geplant ${zeit(letzter)}`);
  }
});

// ---------- „Anfangen um" und Warnung ----------

test('„Anfangen um": auch für ein einzelnes Gericht; nicht, wenn schon gekocht wird, nichts offen ist oder kein Termin steht', () => {
  const [r] = neu(kunst('solo', 'Hauptspeise', { vor: Array(30).fill({}), a: [{}, { timer: 60, frei: true }, {}] }, { a: ['vor'] }));
  assert.equal(anfangenUm(r), null);
  plan.setzeTermin(['solo'], heute(), '19:00');
  const an = anfangenUm(r);
  assert.equal(an.puffer, 10);
  assert.ok(Math.abs(an.um - uhr(17, 15)) <= 5 * MIN, zeit(an.um)); // 19:00 − 62 (Anrichten) − 30 (Vorbereitung) − 10
  plan.setzeTermin(['solo'], tagPlus(heute(), 3), '19:00');
  assert.equal(anfangenUm(r).um - an.um, new Date(`${tagPlus(heute(), 3)}T12:00`) - new Date(`${heute()}T12:00`));
  plan.setzeTermin(['solo'], heute(), '19:00');
  const id = k.oeffneVorgang(r, r.bausteine);
  f.weiter(r, r.bausteine);
  assert.equal(v.vorgang(id).id, id);
  assert.equal(anfangenUm(r), null, 'es wird schon gekocht');
  z.kochen = {};
  r.bausteine.forEach((b) => hakeAb(r, b.id, true));
  assert.equal(anfangenUm(r), null, 'nichts mehr offen');
});

test('Eine Rechnung: Die Warnung eines einzelnen Gerichts nennt dieselbe Zeit wie „Anfangen um"', () => {
  for (const id of [GANS, RAVIOLO, 'kalbsbaeckchen-in-rotwein-portwein-jus']) {
    menueHeute(mit(id));
    const an = anfangenUm(mit(id));
    assert.deepEqual(tagesRechnung(posten(), heute(), an.um).warnungen, [], id);
    const [w] = tagesRechnung(posten(), heute(), uhr(18, 45)).warnungen;
    assert.equal(w.beginn, an.um, id);
    const [p] = terminProbe([id], heute(), '19:00', uhr(18, 45)).warnungen;
    assert.ok(p.grund.startsWith(`Du müsstest um ${zeit(an.um)} anfangen`), p.grund);
  }
});

test('Wer zur vorgeschlagenen Zeit anfängt, bekommt keine Warnung; wer viel zu spät dran ist, eine für das Menü mit derselben Uhrzeit', () => {
  drei();
  const an = anfangenUm(mit(BETE));
  assert.deepEqual(tagesRechnung(posten(), heute(), an.um).warnungen, []);
  const { warnungen } = tagesRechnung(posten(), heute(), uhr(18, 30));
  const w = warnungen.find((x) => x.text.startsWith('Gans mit Jus'));
  assert.match(w.text, /^Gans mit Jus: so wird es ca\. 2\d:\d\d statt 19:30\.$/);
  assert.equal(w.beginn, an.um);
  const probe = terminProbe([BETE, GANS, FONDANT], heute(), '19:00', uhr(18, 30));
  assert.ok(probe.warnungen.some((x) => x.grund.startsWith(`Du müsstest um ${zeit(an.um)} anfangen`)));
});

test('Der Esstag im Plan: ein Eintrag je Termin mit Servierzeiten und Vorschlag; „Kochen" führt zum ganzen Menü', () => {
  menueHeute(mit(BETE), mit(GANS), mit(FONDANT));
  const an = anfangenUm(mit(GANS));
  const am = (um) => esstage(posten(), heute(), tagesRechnung(posten(), heute(), um).warnungen, um);
  const [x, ...rest] = am(uhr(0, 5));
  assert.equal(rest.length, 0);
  assert.equal(kochWahl(posten()).gruppen[0].zusammen.href, `#/bereit/${plan.menues()[0].id}`);
  assert.equal(x.zeiten, '1. Gang 19:00 · 2. Gang 19:30 · 3. Gang 20:15');
  assert.deepEqual(x.anfang, { text: `Anfangen um ${zeit(an.um)}`, unter: `Vorschlag, mit ${an.puffer} Min. Puffer.` });
  assert.equal(kochWahl(posten()).laeuft, false);
  assert.deepEqual(z.plan.map(servierZeit), ['19:00', '19:30', '20:15']);
  assert.equal(am(an.um + 5 * MIN)[0].anfang.text, 'Jetzt anfangen', 'Der Puffer trägt noch');
  assert.equal(am(uhr(18, 45))[0].anfang, null, 'Zu spät sagt es die Warnung');
  const id = k.kocheTeile(plan.menueVon(mit(GANS)), k.menueFaellig(plan.menueVon(mit(GANS))));
  assert.equal(kochWahl(posten()).laeuft, true, 'ab „Los geht\'s", nicht erst nach dem ersten Schritt');
  const { r, bausteine } = v.vorgang(id);
  f.beginneFolge(r, bausteine, uhr(19));
  f.weiter(r, bausteine, uhr(19));
  assert.equal(kochWahl(posten()).laeuft, true);
});

test('Kommt während des Kochens ein Gericht zum Termin dazu, bietet der Plan es an; „Los geht\'s" legt es in den laufenden Vorgang', () => {
  const [haupt, dessert, vor] = neu(kunst('haupt', 'Hauptspeise', { a: [{}, {}] }), kunst('dessert', 'Dessert'), kunst('vor', 'Vorspeise'));
  const heutiges = () => laufStand();
  const namen = () => heutiges().dazu;
  plan.setzeTermin([haupt.id], heute(), '19:00');
  assert.deepEqual(namen(), [], 'Solange nicht gekocht wird, gibt es „Kochen"');
  const id = k.kocheTeile(haupt, haupt.bausteine);
  const { r, bausteine } = v.vorgang(id);
  f.beginneFolge(r, bausteine, uhr(12));
  f.weiter(r, bausteine, uhr(12));
  assert.deepEqual([heutiges().kocht, namen()], [true, []]);

  plan.setzeTermin([dessert.id], heute(), '19:00');
  assert.deepEqual([heutiges().kocht, namen()], [true, ['dessert']]);
  assert.equal(k.kocheTeile(dessert, dessert.bausteine), id);
  assert.deepEqual([...v.vorgang(id).bausteine.map((b) => b.name)].sort(), ['dessert a', 'haupt a']);
  assert.deepEqual(namen(), []);

  // Aus einem anderen Fenster oder einer alten Fassung: Der Plan-Eintrag ist da, der Vorgang weiß nichts davon.
  z.plan.push({ rezept: vor.id, datum: heute(), zeit: '19:00', tage: {} });
  assert.deepEqual(namen(), ['vor']);
  assert.equal(k.kocheTeile(vor, vor.bausteine), id);
  assert.deepEqual(namen(), []);
  hakeAb(vor, 'a', true);
  assert.deepEqual(namen(), []);
});

test('Nur gestartet, noch kein Schritt getan: Ein dazugekommenes Gericht lässt sich dazunehmen, das erste bleibt im Vorgang', () => {
  const [haupt, dessert] = neu(kunst('haupt', 'Hauptspeise', { a: [{}, {}] }), kunst('dessert', 'Dessert'));
  const heutiges = () => laufStand();
  plan.setzeTermin([haupt.id], heute(), '19:00');
  const id = k.kocheTeile(haupt, haupt.bausteine, uhr(12));
  assert.deepEqual([heutiges().kocht, heutiges().dazu], [true, []]);
  plan.setzeTermin([dessert.id], heute(), '19:00');
  assert.deepEqual([heutiges().kocht, heutiges().dazu], [true, ['dessert']]);
  assert.equal(k.kocheTeile(dessert, dessert.bausteine, uhr(12)), id);
  assert.deepEqual(v.vorgang(id).bausteine.map((b) => b.name).sort(), ['dessert a', 'haupt a']);
  assert.deepEqual(heutiges().dazu, []);
});

test('Wer zur vorgeschlagenen Zeit anfängt, hat gleich zu tun; eine Minute früher ist noch Pause', () => {
  for (const ids of [[BETE, GANS, FONDANT], [GANS]]) {
    menueHeute(...ids.map(mit));
    const { um } = anfangenUm(mit(GANS));
    const menue = plan.menueVon(mit(GANS)) ?? mit(GANS);
    const id = menue.gerichte ? k.kocheTeile(menue, k.menueFaellig(menue)) : k.oeffneVorgang(menue, k.kochAuswahl(menue).bausteine);
    const { r, bausteine } = v.vorgang(id);
    f.beginneFolge(r, bausteine, um - MIN);
    assert.equal(f.kochBild(r, bausteine, um - MIN).pause.anrichten.ab, um);
    assert.ok(f.kochBild(r, bausteine, um).pause.bereit);
  }
});

test('Der Esstag: Zwei Termine stehen nach der Uhrzeit, ein einzelnes Gericht ohne Servierzeiten; ist alles erledigt, gibt es nichts zu kochen', () => {
  const [spaet, frueh] = neu(kunst('spaet', 'Dessert'), kunst('frueh', 'Hauptspeise'));
  plan.setzeTermin([spaet.id], heute(), '21:00');
  plan.setzeTermin([frueh.id], heute(), '12:00');
  const tage = esstage(posten(), heute(), [], uhr(8));
  assert.deepEqual(tage.map((x) => [x.name, x.zeiten]), [['FRUEH', ''], ['SPAET', '']]);
  hakeAb(frueh, 'a', true);
  assert.deepEqual(esstage(posten(), heute(), [], uhr(8)).map((x) => [x.name, x.anfang?.text.startsWith('Anfangen um')]), [['FRUEH', undefined], ['SPAET', true]]);
});

test('Der Vorschlag in Worten: Liegt der Beginn an einem anderen Tag, steht der Tag dabei', () => {
  const an = { um: uhr(21, 35), puffer: 15 };
  assert.equal(anfangAngabe(an, heute(), false, uhr(12), 'gegen').text, 'Anfangen gegen 21:35');
  assert.match(anfangAngabe(an, tagPlus(heute(), 1), false, uhr(12)).text, /^Anfangen \S+ .*21:35$/);
  assert.equal(anfangAngabe(null, heute(), false), null);
});

test('Das Menü, das im Termin-Blatt entsteht: samt dem, wer dann schon isst, ohne den Plan zu ändern', () => {
  const [vor, haupt, nach] = neu(kunst('vor', 'Vorspeise'), kunst('haupt', 'Hauptspeise'), kunst('nach', 'Dessert'));
  plan.setzeTermin([vor.id], heute(), '19:00');
  const vorher = JSON.stringify(z.plan);
  assert.deepEqual(plan.menueMit([haupt.id, nach.id], heute(), '19:00').gaenge.map((g) => g.name), ['1. Gang', '2. Gang', '3. Gang']);
  assert.equal(plan.menueMit([haupt.id], heute(), '20:00'), null);
  assert.equal(JSON.stringify(z.plan), vorher);
  setzePortionen(vor, 6);
  assert.equal(plan.zahlFuerTermin([haupt.id], heute(), '19:00'), 6, 'Wer dazukommt, übernimmt die Zahl');
  assert.equal(plan.zahlFuerTermin([haupt.id], heute(), '20:00'), null);
});

test('Geräte des Menüs: jedes einmal, der Haken steht bei jedem Gericht, das es braucht', () => {
  const [a, b] = neu(kunst('a', 'Vorspeise'), kunst('b', 'Dessert'));
  a.bausteine[0].geraete = ['Sieb'];
  b.bausteine[0].geraete = ['Sieb', 'Topf'];
  const paare = [a, b].map((r) => ({ r, bausteine: r.bausteine }));
  const zeilen = () => geraeteZeilen(paare).map((x) => [x.name, !!x.an]);
  assert.deepEqual(zeilen(), [['Sieb', false], ['Topf', false]]);
  setzeGeraet(paare, geraetSchluessel('Sieb'), true);
  assert.deepEqual(zeilen(), [['Sieb', true], ['Topf', false]]);
  assert.deepEqual(Object.keys(z.bereit).sort(), ['a', 'b']);
});

test('Während das Menü kocht, nennt der Plan dasselbe Ende wie die Kochkarte', () => {
  const menue = drei();
  const id = starte(menue, uhr(16, 30));
  const { r, bausteine } = v.vorgang(id);
  f.beginneFolge(r, bausteine, uhr(16, 30));
  f.schonWeiter(r, bausteine, uhr(16, 30));
  f.weiter(r, bausteine, uhr(16, 31));
  assert.equal(tagesRechnung(posten(), heute(), uhr(16, 40)).fertig.gegen, f.kochBild(r, bausteine, uhr(16, 40)).rest.gegen);
});

// ---------- Übernahme ----------

/** Die Gans wird für sich gekocht, im Ofen läuft ein Timer; Liefert Kennung und Karte. */
function gansAllein() {
  const g = mit(GANS);
  neu(mit(BETE), g);
  plan.setzeTermin([GANS], heute(), '19:00');
  for (const r of daten.rezepte) for (const b of r.bausteine) if (b.vorab?.tage) hakeAb(r, b.id, true);
  const id = k.oeffneVorgang(g, k.faelligHeute(g), uhr(17));
  const { r, bausteine } = v.vorgang(id);
  f.beginneFolge(r, bausteine, uhr(17));
  while (!z.timer.length) f.weiter(r, bausteine, uhr(17));
  f.weiter(r, bausteine, uhr(17, 1));
  return { id, r, bausteine, karte: f.kochBild(r, bausteine, uhr(17, 2)).karte.key };
}

test('Kommt ein Gericht zum Termin dazu, geht das laufende Kochen in das Menü über: gleiche Kennung, Karte, Timer, nichts doppelt', () => {
  const { id, karte } = gansAllein();
  const [fertig, timer] = [[...z.kochen[id].fertig], structuredClone(z.timer)];
  const { rueckgaengig } = plan.setzeTermin([BETE], heute(), '19:00');
  assert.deepEqual(z.kochen[id].anlass, { art: 'menue', datum: heute(), zeit: '19:00' });
  assert.deepEqual([Object.keys(z.kochen), z.timer, z.kochen[id].fertig], [[id], timer, fertig]);
  assert.equal(v.vorgang(id).r, mit(GANS), 'noch wird nur sie gekocht');
  assert.equal(f.kochBild(v.vorgang(id).r, v.vorgang(id).bausteine, uhr(17, 2)).karte.key, karte);
  assert.equal(k.kocheTeile(mit(BETE), k.faelligHeute(mit(BETE)), uhr(17, 3)), id, 'die Rote Bete kommt in denselben Vorgang');
  const { r, bausteine } = v.vorgang(id);
  assert.deepEqual(v.gerichteIn(z.kochen[id]).sort(), [BETE, GANS].sort());
  assert.equal(f.kochBild(r, bausteine, uhr(17, 4)).karte.key, karte, 'die Karte bleibt');
  assert.deepEqual(z.timer, timer);
  assert.ok(kocheDurch(id, uhr(17, 4)).ende);
  assert.ok(rueckgaengig());
  assert.deepEqual([z.plan.length, z.kochen[id].teile.length], [1, bausteine.length], 'weitergekocht: Der Vorgang bleibt ganz');
});

test('Ein Stand von früher mit gemeinsamem Termin und Einzelvorgang kocht weiter, bis das zweite Gericht dazukommt', () => {
  const { id, r, bausteine, karte } = gansAllein();
  z.plan.push({ ...z.plan[0], rezept: BETE }); // so lag es im Speicher: niemand hat den Vorgang umgestellt
  leben.ordneKochstand();
  assert.equal(z.kochen[id].anlass.art, 'gericht');
  assert.equal(f.kochBild(r, bausteine, uhr(17, 2)).karte.key, karte);
  assert.equal(k.kocheTeile(mit(BETE), k.faelligHeute(mit(BETE)), uhr(17, 3)), id);
  assert.deepEqual([Object.keys(z.kochen).length, z.timer.length], [1, 1]);
});

test('Nacheinander bereitgestellt, ohne schon zu kochen: Jedes „Los geht\'s" legt sein Gericht dazu', () => {
  const menue = drei();
  const ids = menue.gerichte.map((r) => k.kocheTeile(r, k.faelligHeute(r), uhr(16)));
  assert.equal(new Set(ids).size, 1);
  assert.deepEqual(v.gerichteIn(z.kochen[ids[0]]), [BETE, GANS, FONDANT]);
  const [r] = menue.gerichte;
  k.kocheTeile(r, k.faelligHeute(r).slice(0, 1), uhr(16));
  assert.equal(z.kochen[ids[0]].teile.filter((t) => t.startsWith(BETE)).length, 1, 'noch einmal gewählt: gilt neu');
  assert.equal(v.gerichteIn(z.kochen[ids[0]]).length, 3);
});

test('Zwei laufende Vorgänge gehen ineinander auf: Getanes und Timer von beiden, die Karte des zuletzt benutzten', () => {
  const w = { timer: 60, frei: true };
  const [a, b] = neu(kunst('a', 'Vorspeise', { x: [{}, w, {}] }), kunst('b', 'Hauptspeise', { y: [{}, w, {}, {}] }));
  const ids = [a, b].map((r, i) => {
    const id = k.oeffneVorgang(r, r.bausteine, uhr(17));
    f.weiter(r, r.bausteine, uhr(17, i)); f.weiter(r, r.bausteine, uhr(17, i + 1));
    return id;
  });
  plan.setzeTermin(['a', 'b'], heute(), '19:00');
  assert.deepEqual(Object.keys(z.kochen), [ids[1]]);
  assert.deepEqual(z.timer.map((t) => t.vorgang), [ids[1], ids[1]]);
  assert.deepEqual([...z.kochen[ids[1]].fertig].sort(), ['a/x/s01', 'a/x/s02', 'b/y/s01', 'b/y/s02']);
  assert.ok(kocheDurch(ids[1], uhr(17, 5)).ende);
});

test('Termine ändern: Das ganze Menü wandert mit; geht ein Gericht heraus, bleibt Begonnenes, und aus dem Rest wird wieder ein einzelnes Kochen', () => {
  const { id } = gansAllein();
  plan.setzeTermin([BETE], heute(), '19:00');
  k.kocheTeile(mit(BETE), k.faelligHeute(mit(BETE)), uhr(17, 3));
  plan.setzeTermin([BETE, GANS], heute(), '20:00');
  assert.equal(z.kochen[id].anlass.zeit, '20:00');
  assert.equal(v.gerichteIn(z.kochen[id]).length, 2, 'nichts verlässt den Vorgang');
  plan.setzeTermin([BETE], tagPlus(heute(), 2), '20:00');
  assert.deepEqual(z.kochen[id].anlass, { art: 'gericht', rezept: GANS });
  assert.equal(z.kochen[id].gerichte, undefined);
  assert.equal(z.timer.length, 1);
});

test('Aus dem Plan genommen: Nur die Teile dieses Gerichts verlassen das gemeinsame Kochen', () => {
  const { id } = gansAllein();
  plan.setzeTermin([BETE], heute(), '19:00');
  k.kocheTeile(mit(BETE), k.faelligHeute(mit(BETE)), uhr(17, 3));
  plan.ausDemPlan(BETE);
  assert.deepEqual(v.gerichteIn(z.kochen[id]), [GANS]);
  assert.equal(z.timer.length, 1);
});

test('Fertig mit offenem Rest: Nur das ganz gekochte Gericht verlässt den Plan, die Meldung nennt es', () => {
  const menue = menueHeute(kunst('a', 'Vorspeise'), kunst('b', 'Hauptspeise', { x: [{}], y: [{}] }, { y: ['x'] }));
  const [a, b] = menue.gerichte;
  const id = k.kocheTeile(menue, [a.bausteine[0], b.bausteine[0]], uhr(18));
  const { r, bausteine, ende } = kocheDurch(id, uhr(18));
  const { text, ausDemPlan } = fertigGekocht(r, bausteine, ende);
  assert.equal(ausDemPlan, false);
  assert.match(text, /^A gekocht/);
  assert.deepEqual(z.plan.map((e) => e.rezept), ['b']);
  assert.ok(erledigt(b, b.bausteine[0]) && !erledigt(b, b.bausteine[1]));
});

// ---------- Portionen ----------

test('Portionen am Termin: gedreht gilt für alle, sonst bleibt jede Zahl; wer dazukommt, übernimmt die des Termins', () => {
  const [a, b, c, brot] = neu(kunst('a', 'Vorspeise'), kunst('b', 'Hauptspeise'), kunst('c', 'Dessert'), kunst('brot', 'Backen'));
  setzePortionen(a, 6);
  setzePortionen(b, 4);
  assert.equal(plan.setzeTermin(['a', 'b'], heute(), '19:00').zahl, null);
  assert.deepEqual([a, b].map((r) => portionen(r)), [6, 4], 'nichts ändert sich still');
  assert.equal(plan.setzeTermin(['c'], heute(), '19:00').zahl, null, 'uneinig: keine Zahl zu übernehmen');
  const uneinig = menuePortionen(plan.menueVon(a));
  assert.deepEqual([uneinig.zahl, uneinig.zahlen, uneinig.weniger, uneinig.mehr], [null, [6, 4, 2], 6, 6], 'der erste Tipp gleicht an die größte an');
  assert.equal(plan.setzeTermin(['a'], heute(), '19:00', 6).zahl, 6);
  assert.equal(menuePortionen(plan.menueVon(a)).zahl, 6);
  assert.deepEqual([a, b, c].map((r) => portionen(r)), [6, 6, 6]);
  plan.setzeTermin(['brot'], heute(), '19:00');
  assert.equal(portionen(brot), 2, 'Backen rechnet nicht in Gästen');
  plan.ausDemPlan('c');
  setzePortionen(c, 2);
  const neuDabei = plan.setzeTermin(['c'], heute(), '19:00');
  assert.deepEqual([neuDabei.zahl, portionen(c)], [6, 6], 'mit Meldung übernommen');
});

// ---------- Übergabe, Sicherung, Prüfung, Anzeige ----------

test('Prüfung, Sicherung und Übergabe behalten den Menü-Vorgang, wie er ist', async () => {
  globalThis.window ??= { addEventListener() {} };
  const { alsSicherung, liesSicherung, standUebersicht } = await import('../js/modell/sicherung.js');
  const { macheLinks, liesPaket } = await import('../js/modell/uebergabe.js');
  const { packe, entpacke } = await import('../js/dienste/packen.js');
  const { adresse, paketAus } = await import('../js/adressen.js');
  const menue = drei();
  const id = starte(menue, uhr(16, 30));
  const { r, bausteine } = v.vorgang(id);
  let n = 0;
  kocheDurch(id, uhr(16, 30), { bis: (bild) => bild.art === 'gang' || ++n > 400 });
  f.weiter(r, bausteine, uhr(19)); // serviert
  const s = z.kochen[id];
  assert.ok(s.fertig.some(m.istGangKey) || s.verlauf.some(m.istGangKey));
  const { ruecknahme, ...ohne } = structuredClone(s);
  const { ruecknahme: _, ...geprueft } = bereinigt(structuredClone(z)).stand.kochen[id];
  assert.deepEqual(geprueft, ohne);
  assert.match(JSON.stringify(standUebersicht(z, uhr(19))), /Menü/);
  const gelesen = liesSicherung(alsSicherung(uhr(19)).text, uhr(19));
  assert.deepEqual(gelesen.stand.kochen[id].fertig, ohne.fertig);
  const links = await macheLinks({ packe, alsUrl: (p) => `https://x.test/${adresse.uebernahme(p)}` }, uhr(19));
  const paket = await liesPaket(paketAus(links.link.url), entpacke, uhr(19));
  assert.equal(paket.art, 'gut');
  const { stand } = paket;
  const da = stand.kochen[id];
  assert.deepEqual([da.anlass, da.gerichte, da.teile, da.fertig], [ohne.anlass, ohne.gerichte, ohne.teile, ohne.fertig]);
});

test('Geändertes Rezept im laufenden Menü: Ein neuer Schritt vor der erreichten Stelle gilt als erledigt, alles andere bleibt', async () => {
  const { gleicheRezepteAb } = await import('../js/modell/umwandlung.js');
  const w = { timer: 60, frei: true };
  const menue = menueHeute(kunst('a', 'Vorspeise', { x: [{}, {}, {}] }), kunst('b', 'Hauptspeise', { y: [{}, w, {}, {}] }));
  const id = starte(menue, uhr(20));
  const { r, bausteine } = v.vorgang(id);
  let n = 0;
  kocheDurch(id, uhr(20), { bis: (bild) => bild.art === 'gang' || ++n > 50 });
  const vorher = structuredClone(z.kochen[id]);
  assert.equal(vorher.jetzt, 'gang/a/s01');
  r.gerichte[1].bausteine[0].schritte.splice(1, 0, { id: 's09', text: 'neu', waehrend: null });
  gleicheRezepteAb();
  const s = z.kochen[id];
  assert.equal(s.jetzt, 'gang/a/s01');
  assert.ok(vorher.fertig.every((key) => s.fertig.includes(key)));
  assert.ok(s.bekannt.includes('b/y/s09'));
  assert.equal(s.fertig.includes('b/y/s09'), vorher.fertig.includes('b/y/s02'));
  assert.ok(kocheDurch(id, uhr(20, 30)).ende && bausteine.length === 2);
});

test('„Läuft gerade" nennt das Menü einmal; das Bereitstellen jedes Gerichts kennt das gemeinsame Kochen', () => {
  const menue = drei();
  const id = starte(menue, Date.now());
  const { r, bausteine } = v.vorgang(id);
  f.beginneFolge(r, bausteine);
  if (f.kochBild(r, bausteine).art === 'pause') f.schonWeiter(r, bausteine);
  f.weiter(r, bausteine);
  const { vorgaenge } = laeuftGerade();
  assert.equal(vorgaenge.length, 1);
  assert.match(vorgaenge[0].titel, /^Menü .* 19:00$/);
  for (const x of menue.gerichte) assert.equal(laufAngabe(x).id, id);
});

/** Am Esstag ab „Anfangen um": je Teil mit `haelt`, wie lange er fertig steht (serviert: bis zur Servierzeit), und wann die Gänge fertig sind. */
function gestanden(...ids) {
  const rezepte = ids.map(mit);
  const da = menueHeute(...rezepte) ?? m.fuerSich(plan.planListe()[0], rezepte[0]);
  const menue = { ...da, gaenge: da.gaenge ?? m.servierzeiten(da) };
  const { eintraege, teile } = voraus(menue, anfangenUm(rezepte[0]).um);
  const von = (id) => eintraege.filter((e) => e.schritt.teil === id && !e.uebersprungen);
  const ende = (id) => Math.max(...von(id).filter((e) => !e.nachsehen).flatMap((e) => [e.bis ?? 0, e.wartetBis ?? 0]));
  const steht = Object.fromEntries(teile.filter((t) => t.b.haelt).map((t) => {
    const fuer = teile.filter((x) => x.braucht.includes(t.id));
    return [t.id, Math.round(((fuer.length ? Math.max(...fuer.map((x) => von(x.id)[0].um)) : uhr(19)) - ende(t.id)) / MIN)];
  }));
  return { eintraege, steht, spaet: abstaende(menue, eintraege) };
}
const STEAK = 'steak-rueckwaerts-gegart-sterne-niveau';

test('Endspurt: Steak allein mit Termin heute: gebraten, gleich geruht und angerichtet, pünktlich', () => {
  const { steht, spaet } = gestanden(STEAK);
  assert.ok(steht[`${STEAK}/ofen`] <= 5 && steht[`${STEAK}/anrichten`] <= 5, JSON.stringify(steht));
  assert.ok(Math.abs(spaet[0]) <= 5, `${spaet}`);
});

test('Endspurt: Risotto, Steak und Hollandaise: Nur eines kann zuletzt kommen, das andere wartet höchstens eine Zubereitung lang', () => {
  const { steht, spaet } = gestanden('risotto-alla-parmigiana-sterne-niveau', STEAK, 'hollandaise-sterne-niveau');
  assert.ok(steht[`${STEAK}/ofen`] <= 5, JSON.stringify(steht));
  const zuletzt = [steht['risotto-alla-parmigiana-sterne-niveau/risotto'], steht[`${STEAK}/anrichten`]].sort((a, b) => a - b);
  assert.ok(zuletzt[0] <= 5 && zuletzt[1] <= 40, JSON.stringify(steht));
  assert.ok(Math.max(...spaet) <= 5, `${spaet}`);
});

test('Endspurt: Bäckchen, Püree und Möhren: nur eine Beilage wartet, nichts verkocht', () => {
  const { steht, spaet, eintraege } = gestanden('kalbsbaeckchen-in-rotwein-portwein-jus', 'kartoffelpueree-nach-robuchon-sterne-niveau', 'glasierte-bundmoehren-sterne-niveau');
  // Rund 40 Minuten Handarbeit am Ende, ein Paar Hände: Etwas wartet immer, aber zusammen nicht mehr als das.
  const [moehren, pueree] = [steht['glasierte-bundmoehren-sterne-niveau/moehren'], steht['kartoffelpueree-nach-robuchon-sterne-niveau/pueree']];
  assert.ok(Math.min(moehren, pueree) <= 15 && moehren + pueree <= 55, JSON.stringify(steht));
  assert.ok(Math.max(...spaet) <= 5, `${spaet}`);
  for (const e of eintraege.filter((x) => x.wartetBis && /kochen|garen|köcheln/.test(x.schritt.text) && f.gartNoch(x.schritt))) {
    const danach = eintraege.find((x) => x.schritt.teil === e.schritt.teil && x.um >= e.wartetBis);
    assert.ok(!danach || danach.um - e.wartetBis <= 5 * MIN, e.schritt.key);
  }
});

test('Endspurt: Bifteki und Quetschkartoffeln teilen sich den Ofen und kommen zusammen heraus', () => {
  const { steht, spaet } = gestanden('bifteki-mit-feta', 'quetschkartoffeln-aus-dem-ofen');
  assert.ok(steht['bifteki-mit-feta/bifteki'] <= 10 && steht['quetschkartoffeln-aus-dem-ofen/kartoffeln'] <= 12, JSON.stringify(steht));
  assert.ok(Math.max(...spaet) <= 5, `${spaet}`);
});

test('Endspurt: Ohne Termin heute wartet nichts auf die Uhr', () => {
  neu(mit(STEAK));
  const teile = f.neueTeile(mit(STEAK), mit(STEAK).bausteine);
  const { teile: angaben } = f.gaengePlan({ datum: null, zeit: null, gerichte: [mit(STEAK)] }, teile);
  assert.ok([...angaben.values()].every((x) => !x.ab && !x.halte));
});

test('Endspurt: Wer schon kocht, bekommt keine Pause von wenigen Minuten, nur weil die Uhr noch nicht so weit ist', () => {
  const { eintraege } = gestanden('kalbsbaeckchen-in-rotwein-portwein-jus', 'kartoffelpueree-nach-robuchon-sterne-niveau', 'glasierte-bundmoehren-sterne-niveau');
  for (const [i, e] of eintraege.entries()) {
    if (!i || !e.nachPause) continue;
    const pause = e.um - eintraege[i - 1].bis;
    assert.ok(pause > 3 * MIN || eintraege.some((x) => x.wartetBis && Math.abs(x.wartetBis - e.um) < 1000), `${e.schritt.key}: ${pause / MIN} Min.`);
  }
});

test('Endspurt: `wartet` am Schritt: Der Coq bleibt im Topf, bis das Püree fertig ist', () => {
  const { eintraege, spaet } = gestanden('coq-au-vin-aus-dem', 'kartoffelpueree-nach-robuchon-sterne-niveau');
  const um = (teil, id) => eintraege.find((e) => e.schritt.teil.endsWith(teil) && e.schritt.id === id).um;
  const pueree = eintraege.filter((e) => e.schritt.teil.endsWith('/pueree')).at(-1);
  assert.ok(um('coq-au-vin-aus-dem/anrichten', 's03') >= pueree.um, 'erst das Püree, dann die Teller');
  assert.ok(Math.max(...spaet) <= 5, `${spaet}`);
});
