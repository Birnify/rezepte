// Lebenslauf eines Kochvorgangs (konzept-verbesserung.md 2.1 bis 2.5): je Regel ein Test, dazu „Rückgängig" und die Verträglichkeit
// mit der veröffentlichten Fassung 8dd1794. Ohne Git-Verlauf (flacher Abzug in der Action) entfällt der letzte Teil.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { speicher, mitIds } from './umgebung.mjs';

const { daten, hakeAb, erledigt, arbeitVon } = await import('../js/modell/rezepte.js');
const { z, speichern, neuLesen } = await import('../js/modell/stand.js');
const plan = await import('../js/modell/plan.js');
const k = await import('../js/modell/kochen.js');
const v = await import('../js/modell/vorgang.js');
const f = await import('../js/modell/kochfolge.js');
const t = await import('../js/modell/timer.js');
const l = await import('../js/modell/lebenslauf.js');
const a = await import('../js/modell/abschluss.js');
const { vorgangsZustand, laufAngabe } = await import('../js/modell/laufend.js');
const { teileZurWahl, losText } = await import('../js/modell/bereit.js');
const { posten, postenAmTag, zuTun } = await import('../js/modell/tagesplan.js');
const { heute } = await import('../js/helfer.js');

const MIN = 60000;
const TAG = 24 * 60 * MIN;
const T = Date.now();
const um = (m) => T + m * MIN;

const teil = (id, schritte, mehr) => ({ id, name: id.toUpperCase(), arbeit: 10, zutaten: [], schritte: mitIds(schritte).map((s, i) => ({ text: `${id}${i + 1}`, waehrend: null, ...s })), ...mehr });
/** „oel" endet mit einer Wartezeit, „teig" hat eine mittendrin, „teller" keine. */
const oel = teil('oel', [{}, { timer: 30, frei: true, hinweis: 'Fertig, wenn es klar ist.' }], { vorab: { tage: 0, lagerung: 'Kühlschrank' } });
const teig = teil('teig', [{ timer: 45, frei: true }, {}]);
const teller = teil('teller', [{}, {}]);
const r = { id: 'lauf', titel: 'Lauf', portionen: 2, bausteine: [oel, teig, teller] };
const ids = (bs) => bs.map((b) => b.id);

function neu({ geplant = false } = {}) {
  daten.rezepte = [r];
  Object.assign(z, { kochen: {}, timer: [], plan: [], erledigt: {}, bereit: {} });
  if (geplant) plan.setzeTermin([r.id], heute());
}
/** `n` Karten weiter; liefert die Kennung. */
function koche(bausteine, n, ab = 0) {
  const id = k.oeffneVorgang(r, bausteine, um(ab));
  for (let i = 0; i < n; i++) f.weiter(r, v.vorgang(id).bausteine, um(ab));
  return id;
}

test('Zustände: geöffnet, läuft, ruht, liegen geblieben, erledigt, danach keiner', () => {
  neu({ geplant: true });
  const id = koche([teig], 0);
  assert.equal(vorgangsZustand(id, um(0)), 'geoeffnet');
  f.weiter(r, [teig], um(0));
  assert.equal(vorgangsZustand(id, um(1)), 'ruht', 'alles Offene hängt an der Wartezeit');
  assert.equal(vorgangsZustand(id, um(46)), 'laeuft', 'abgelaufen: Der nächste Schritt ist dran');
  assert.equal(vorgangsZustand(id, um(45) + TAG - 1), 'laeuft');
  assert.equal(vorgangsZustand(id, um(45) + TAG), 'liegt', '24 Stunden nach dem Ende des letzten Timers');
  hakeAb(r, 'teig', true);
  assert.equal(vorgangsZustand(id, um(1)), 'erledigt');
  a.verwirf(id);
  assert.equal(vorgangsZustand(id), null);
});

test('Liegen gebliebenes: keine Kapsel mehr, aber fortsetzbar; ein laufender Timer verhindert es', () => {
  neu();
  const id = koche([teller], 1);
  assert.equal(k.laufendesKochen(um(1)).id, id);
  assert.equal(k.laufendesKochen(T + TAG), null);
  assert.equal(l.aktiverVorgang(r).id, id, 'das Bereitstellen bietet es weiter an');
  const lauf = laufAngabe(r, T + TAG);
  assert.equal(lauf.titel, 'Liegen geblieben: TELLER');
  assert.match(lauf.stelle, /^Schritt 2 von 2 · seit /);
  z.timer.push({ id: 'lauf/teller/s01', vorgang: id, ende: T + 2 * TAG, dauer: 1 });
  assert.equal(l.liegtGeblieben(id, T + TAG), false);
});

test('Nach 7 Tagen verfällt ein Vorgang samt Timern; auch ein loser Timer mitten im Teil', () => {
  neu();
  const id = koche([teig], 1);
  z.timer.push({ id: 'lauf/oel/s01', vorgang: 'laengstweg', ende: um(30), dauer: 30 });
  assert.equal(l.ordneKochstand(um(45) + 7 * TAG - 1), true, 'der lose Timer ist schon länger abgelaufen');
  assert.deepEqual([Object.keys(z.kochen), z.timer.length], [[id], 1]);
  assert.equal(l.ordneKochstand(um(45) + 7 * TAG), true);
  assert.deepEqual([z.kochen, z.timer], [{}, []]);
  assert.equal(l.ordneKochstand(), false, 'nichts zu tun, nichts gespeichert');
});

test('Abgelaufen und stumm: nach 24 Stunden weg, auch im liegen gebliebenen Kochen; ein lauter und der eines wartenden Teils bleiben', () => {
  for (const still of [true, false]) {
    neu({ geplant: true });
    koche([teig], 1);
    if (still) t.stelleStill('lauf/teig/s01');
    l.ordneKochstand(um(45) + TAG - 1);
    assert.equal(z.timer.length, 1);
    l.ordneKochstand(um(45) + TAG);
    assert.equal(z.timer.length, still ? 0 : 1);
    assert.equal(Object.keys(z.kochen).length, 1, 'fortsetzen lässt es sich weiter');
  }
  neu({ geplant: true });
  koche([oel], 2);
  a.fertigGekocht(r, [oel], um(1));
  t.stelleStill('lauf/oel/s02');
  l.ordneKochstand(um(30) + 3 * TAG);
  assert.equal(z.timer.length, 1, 'erst „Erledigt" beendet ihn');
});

test('Ein wartender Teil verfällt nie von selbst; „Erledigt" im Plan beendet das', () => {
  oelWartet({ geplant: true });
  t.stelleAlleStill(um(31));
  assert.equal(l.ordneKochstand(um(30) + 30 * TAG), false);
  assert.equal(l.wartet(r, oel), true, 'beginnt nie wieder bei Schritt 1');
  assert.deepEqual(k.wartetAngabe(l.wartenderTeil(r, oel), um(30) + 30 * TAG), { text: 'abgelaufen', um: true });
  z.erledigt = { lauf: { oel: true } };
  assert.equal(l.ordneKochstand(um(30) + 30 * TAG), true);
  assert.deepEqual(z.timer, []);
});

test('Jedes Gericht hat einen Kochvorgang: Neue Teile kommen dazu, Begonnenes bleibt, Unbegonnenes lässt sich herausnehmen', () => {
  neu();
  const id = koche([teig], 1);
  assert.equal(k.oeffneVorgang(r, [teller], um(1)), id);
  assert.deepEqual(ids(v.vorgang(id).bausteine), ['teig', 'teller']);
  assert.equal(z.kochen[id].fertig.length, 1);
  assert.equal(z.timer.length, 1);
  assert.equal(f.kochBild(r, v.vorgang(id).bausteine, um(1)).karte.b.id, 'teller', 'aus der Pause geht es mit dem neuen Teil weiter');
  assert.equal(k.kocheTeile(r, [oel], um(2)), id);
  assert.deepEqual(ids(v.vorgang(id).bausteine), ['oel', 'teig']);
  assert.equal(Object.keys(z.kochen).length, 1);
});

test('Nur Geöffnetes weicht dem neuen Kochen', () => {
  neu();
  koche([teig], 0);
  const id = koche([teller], 0);
  assert.deepEqual(Object.keys(z.kochen), [id]);
});

test('Bereitstellen bei laufendem Kochen: Begonnenes fest, Knopf „Weiterkochen" oder „Dazunehmen und weiterkochen"', () => {
  neu();
  koche([teig], 1);
  const auswahl = k.kochAuswahl(r, 'teller');
  assert.deepEqual([ids(auswahl.bausteine), ids(auswahl.liste)], [['teig', 'teller'], ['teller']]);
  const zeile = teileZurWahl(r, auswahl).find((x) => x.b === teig);
  assert.equal(zeile.laeuft.timer.id, 'lauf/teig/s01');
  assert.equal(teileZurWahl(r, auswahl).find((x) => x.b === teller).laeuft, null);
  assert.equal(losText(null, [teig]), "Los geht's");
  assert.equal(losText([teig], [teig]), 'Weiterkochen');
  assert.equal(losText([teig], [teig, teller]), 'Dazunehmen und weiterkochen');
  assert.deepEqual([laufAngabe(r, um(1)).titel, laufAngabe(r, um(1)).verwerfen], ['Läuft: TEIG', 'beendet 1 Timer']);
});

test('„Fertig": Getanes ist erledigt, ein Teil mit Wartezeit am Ende bleibt offen und wartet ohne Vorgang weiter', () => {
  neu({ geplant: true });
  const beide = [oel, teller];
  koche(beide, 4); // danach ist nur noch zu warten, der Knopf heißt „Fertig"
  const abschluss = a.fertigGekocht(r, beide, um(1));
  assert.equal(abschluss.text, 'TELLER erledigt · OEL wartet noch 29 Min.');
  assert.deepEqual([erledigt(r, teller), erledigt(r, oel)], [true, false]);
  assert.deepEqual(z.kochen, {});
  assert.deepEqual(z.timer.map((x) => [x.id, x.vorgang]), [['lauf/oel/s02', null]]);
  assert.equal(l.wartet(r, oel), true);
  assert.equal(abschluss.rueckgaengig(), true);
  assert.equal(Object.keys(z.kochen).length, 1);
  assert.equal(z.timer[0].vorgang, Object.keys(z.kochen)[0]);
  assert.equal(erledigt(r, teller), false);
});

test('„Fertig" mitten im Rezept hakt nur ab, was getan ist', () => {
  neu({ geplant: true });
  koche([teig, teller], 3); // der Teig wartet mittendrin, der Teller ist fertig
  assert.equal(a.fertigGekocht(r, [teig, teller], um(1)).anzahl, 1);
  assert.deepEqual([erledigt(r, teig), erledigt(r, teller)], [false, true]);
});

/** Das Öl wartet; der Rest ist noch offen. */
function oelWartet(optionen) {
  neu(optionen);
  koche([oel], 2);
  a.fertigGekocht(r, [oel], um(0));
}

test('Ein wartender Teil ist nie vorgewählt, nicht überfällig, ohne Minuten; sein Timer öffnet nie den Kochmodus', () => {
  oelWartet({ geplant: true });
  const auswahl = k.kochAuswahl(r);
  assert.deepEqual(ids(auswahl.bausteine), ['teig', 'teller']);
  assert.deepEqual(ids(k.kochAuswahl(r, 'oel').bausteine), [], 'auch genannt nicht');
  const zeile = teileZurWahl(r, auswahl).find((x) => x.b === oel);
  assert.deepEqual([zeile.vorgewaehlt, zeile.wartet.timer.id, zeile.wartet.fertig], [false, 'lauf/oel/s02', true]);
  const p = posten().find((x) => x.b === oel);
  assert.deepEqual([p.wartet, p.fertig], [true, false]);
  assert.equal(postenAmTag(posten(), heute()).filter(zuTun).reduce((n, x) => n + arbeitVon(x.b), 0), 20, 'nur Teig und Teller');
  const [gestern] = postenAmTag([{ ...p, tag: '2000-01-01' }], heute());
  assert.ok(!gestern?.alt);
  assert.deepEqual(f.zeigeTimer('lauf/oel/s02', null, um(1)), { wartend: 'lauf' });
  assert.deepEqual(z.kochen, {});
  hakeAb(r, 'teig', true);
  hakeAb(r, 'teller', true);
  assert.deepEqual(postenAmTag(posten(), heute()).filter((x) => !x.fertig).map((x) => [x.b.id, zuTun(x)]), [['oel', false]]);
});

test('Wartender Teil in Worten, vor und nach dem Ablauf', () => {
  oelWartet();
  const w = l.wartenderTeil(r, oel);
  assert.match(k.wartetAngabe(w, um(1)).text, /^wartet · fertig (morgen )?gegen \d{1,2}:\d\d$/);
  assert.deepEqual(k.wartetAngabe(w, um(31)), { text: 'abgelaufen', um: true });
});

test('„Erledigt" am wartenden Teil: Timer weg, Haken im Plan, Lagerort in der Meldung; Rückgängig', () => {
  oelWartet({ geplant: true });
  const getan = a.erledigeWartenden(r, oel);
  assert.equal(getan.text, 'OEL erledigt · in den Kühlschrank');
  assert.deepEqual([z.timer.length, erledigt(r, oel), getan.ausDemPlan], [0, true, false]);
  assert.equal(getan.rueckgaengig(), true);
  assert.deepEqual([z.timer.length, erledigt(r, oel)], [1, false]);
  hakeAb(r, 'teig', true);
  hakeAb(r, 'teller', true);
  const letzter = a.erledigeWartenden(r, oel);
  assert.deepEqual([letzter.text, letzter.ausDemPlan, z.plan.length], ['OEL erledigt · aus dem Plan genommen', true, 0]);
  assert.equal(a.erledigeWartenden(r, oel), null);
});

test('„5 Min. länger" am wartenden Teil: Er wartet ab jetzt und läutet wieder', () => {
  oelWartet();
  t.stelleAlleStill(um(31));
  a.verlaengereWartenden(r, oel, um(33));
  assert.equal(z.timer[0].ende, um(38));
  assert.ok(!z.timer[0].still);
  assert.equal(z.timer[0].vorgang, null);
});

test('Der Haken im Plan beendet den Timer des Teils und sagt es; ohne Timer keine Meldung', () => {
  oelWartet({ geplant: true });
  const haken = a.setzeHaken(r, 'oel', true);
  assert.deepEqual([haken.text, z.timer.length], ['Timer OEL beendet', 0]);
  assert.equal(haken.rueckgaengig(), true);
  assert.deepEqual([z.timer.length, erledigt(r, oel)], [1, false]);
  assert.equal(a.setzeHaken(r, 'teller', true).text, null);
});

test('Verwerfen beendet die eigenen Timer, nicht die wartender Teile; Rückgängig bringt beides zurück', () => {
  oelWartet();
  const id = koche([teig], 1);
  const stand = structuredClone(z.kochen[id]);
  const weg = a.verwirf(id);
  assert.equal(weg.text, 'Verworfen · 1 Timer beendet');
  assert.deepEqual([z.kochen, z.timer.map((x) => x.id)], [{}, ['lauf/oel/s02']]);
  assert.equal(weg.rueckgaengig(), true);
  assert.deepEqual(z.kochen[id], stand);
  assert.equal(z.timer.length, 2);
  assert.equal(a.verwirf('gibtsnicht'), null);
});

// ---------- „Rückgängig" nimmt nur Eigenes zurück ----------

test('Aus dem Plan, dann neu geplant und abgehakt: Rückgängig geht nicht mehr und ändert nichts', () => {
  neu({ geplant: true });
  const weg = plan.ausDemPlan(r.id);
  plan.setzeTermin([r.id], '2099-01-01');
  hakeAb(r, 'teller', true);
  const vorher = structuredClone(z);
  assert.equal(weg.rueckgaengig(), false);
  assert.deepEqual(structuredClone(z), vorher);
});

test('Termin gesetzt, dann abgehakt: Rückgängig nimmt den Termin zurück, der Haken bleibt', () => {
  neu({ geplant: true });
  const { rueckgaengig } = plan.setzeTermin([r.id], '2099-01-01');
  hakeAb(r, 'teller', true);
  assert.equal(rueckgaengig(), true);
  assert.equal(plan.planEintrag(r).datum, heute());
  assert.equal(erledigt(r, teller), true);
});

test('Termin gesetzt, dann noch einmal: Das erste Rückgängig geht nicht mehr', () => {
  neu({ geplant: true });
  const { rueckgaengig } = plan.setzeTermin([r.id], '2099-01-01');
  plan.setzeTermin([r.id], '2099-02-02');
  assert.equal(rueckgaengig(), false);
  assert.equal(plan.planEintrag(r).datum, '2099-02-02');
});

test('Fertig, dann einen anderen Teil abgehakt: Rückgängig lässt diesen Haken stehen', () => {
  neu({ geplant: true });
  koche([teller], 2);
  const { rueckgaengig } = a.fertigGekocht(r, [teller], um(1));
  hakeAb(r, 'teig', true);
  assert.equal(rueckgaengig(), true);
  assert.deepEqual([erledigt(r, teller), erledigt(r, teig)], [false, true]);
});

test('Verworfen, dann neu begonnen: Rückgängig geht nicht; nur geöffnet: Das alte Kochen kommt zurück', () => {
  neu();
  const alt = koche([teig], 1);
  const weg = a.verwirf(alt);
  const offen = koche([teller], 0, 1);
  assert.notEqual(offen, alt);
  f.weiter(r, [teller], um(1));
  assert.equal(weg.rueckgaengig(), false);
  assert.deepEqual(Object.keys(z.kochen), [offen]);
  a.verwirf(offen);
  koche([teller], 0, 2);
  assert.equal(weg.rueckgaengig(), true);
  assert.deepEqual(Object.keys(z.kochen), [alt]);
});

test('Aus dem Plan während des Kochens: Begonnenes bleibt im Vorgang, der Rest verlässt ihn; Rückgängig', () => {
  neu({ geplant: true });
  const id = koche([teig, teller], 1);
  const weg = plan.ausDemPlan(r.id);
  assert.deepEqual(z.kochen[id].teile, ['lauf/teig']);
  assert.equal(z.timer.length, 1);
  weg.rueckgaengig();
  assert.deepEqual(z.kochen[id].teile, ['lauf/teig', 'lauf/teller']);
});

// ---------- Stände früherer Fassungen ----------

test('Umwandlung: übriger Timer wird wartender Teil, `nurTimer` entfällt, zwei Vorgänge werden einer', () => {
  neu();
  const eins = { ...v.leererVorgang(r, [teig], um(0)), fertig: ['lauf/teig/s01'], um: um(0) };
  const zwei = { ...v.leererVorgang(r, [teller], um(1)), fertig: ['lauf/teller/s01'], um: um(1) };
  const nur = { ...v.leererVorgang(r, [oel], um(2)), fertig: ['lauf/oel/s01', 'lauf/oel/s02'], nurTimer: true };
  z.kochen = { eins, zwei, nur };
  z.timer = [{ id: 'lauf/teig/s01', vorgang: 'eins', ende: um(45), dauer: 45 }, { id: 'lauf/oel/s02', vorgang: 'nur', ende: um(30), dauer: 30 }];
  assert.equal(l.ordneKochstand(um(3)), true);
  assert.deepEqual(Object.keys(z.kochen), ['zwei']);
  assert.deepEqual(z.kochen.zwei.teile, ['lauf/teig', 'lauf/teller']);
  assert.deepEqual(z.kochen.zwei.fertig, ['lauf/teig/s01', 'lauf/teller/s01']);
  assert.deepEqual(z.timer.map((x) => x.vorgang), ['zwei', null]);
  assert.equal(l.ordneKochstand(um(3)), false, 'ein zweites Mal ändert nichts');
});

test('Zwei Vorgänge mit gemeinsamem Teil werden einer: Getan ist, was in einem getan ist; kein Timer an einem überholten Schritt', () => {
  const lang = teil('lang', [{ timer: 45, frei: true }, {}, {}, { timer: 20, frei: true }, {}]);
  const gericht = { ...r, id: 'zwei', bausteine: [lang, teller] };
  const schritte = (...n) => n.map((i) => `zwei/lang/s0${i}`);
  const fall = (alt, jung, timer) => {
    neu();
    daten.rezepte = [gericht];
    z.kochen = {
      alt: { ...v.leererVorgang(gericht, [lang], um(0)), fertig: alt, um: um(0) },
      jung: { ...v.leererVorgang(gericht, [lang, teller], um(1)), fertig: jung, um: um(1) }
    };
    z.timer = timer;
    assert.equal(l.ordneKochstand(um(3)), true);
    assert.deepEqual(Object.keys(z.kochen), ['jung']);
  };
  const timer = (i, vorgang) => ({ id: `zwei/lang/s0${i}`, vorgang, ende: um(45), dauer: 45 });
  // Der ältere ist weiter und wartet am vierten Schritt; der jüngere hängt noch am ersten.
  fall(schritte(1, 2, 3, 4), schritte(1), [timer(4, 'alt'), timer(1, 'jung')]);
  assert.deepEqual(z.kochen.jung.fertig, schritte(1, 2, 3, 4));
  assert.deepEqual(z.timer.map((x) => [x.id, x.vorgang]), [['zwei/lang/s04', 'jung']]);
  assert.equal(f.kochBild(gericht, [lang, teller], um(3)).karte.key, 'zwei/teller/s01');
  // Der jüngere ist weiter: Der Timer des älteren ist überholt.
  fall(schritte(1), schritte(1, 2), [timer(1, 'alt')]);
  assert.deepEqual([z.kochen.jung.fertig, z.timer], [schritte(1, 2), []]);
  // Ein Timer am nächsten offenen Schritt bleibt.
  fall(schritte(1), schritte(1, 2, 3), [timer(4, 'jung')]);
  assert.equal(z.timer.length, 1);
});

test('Wartet ein gebrauchter Teil noch, ist der Teil nicht vorgewählt, aber wählbar, und nennt den Grund', () => {
  const braucht = { ...teller, braucht: ['oel'] };
  const gericht = { ...r, bausteine: [oel, teig, braucht] };
  oelWartet({ geplant: true });
  daten.rezepte = [gericht];
  const zeile = () => teileZurWahl(gericht, k.kochAuswahl(gericht)).find((x) => x.b === braucht);
  assert.deepEqual([zeile().vorgewaehlt, zeile().laeuft, zeile().wartet], [false, null, null]);
  assert.match(k.wartetAufAngabe(zeile().wartetAuf, um(1)), /^wartet auf OEL · fertig (morgen )?gegen /);
  assert.equal(k.wartetAufAngabe(zeile().wartetAuf, um(31)), 'wartet auf OEL · abgelaufen');
  hakeAb(gericht, 'oel', true);
  assert.deepEqual([zeile().vorgewaehlt, zeile().wartetAuf], [true, null]);
});

test('Auch ein halb fertiger Teil mit losem Timer ist noch nicht da; ebenso einer, der im laufenden Kochen nur noch wartet', () => {
  const braucht = { ...teller, braucht: ['teig', 'oel'] };
  const gericht = { ...r, bausteine: [oel, teig, braucht] };
  const zeile = () => teileZurWahl(gericht, k.kochAuswahl(gericht)).find((x) => x.b === braucht);
  neu({ geplant: true });
  daten.rezepte = [gericht];
  hakeAb(gericht, 'oel', true);
  z.timer = [{ id: 'lauf/teig/s01', vorgang: 'gibtsnichtmehr', ende: um(45), dauer: 45 }];
  z.plan[0].tage = { teig: '2099-01-01' };
  assert.equal(zeile().vorgewaehlt, false);
  assert.match(k.wartetAufAngabe(zeile().wartetAuf, um(1)), /^wartet auf TEIG · Timer läuft bis /);
  neu({ geplant: true });
  daten.rezepte = [gericht];
  const id = k.oeffneVorgang(gericht, [oel], um(0));
  for (let i = 0; i < 2; i++) f.weiter(gericht, [oel], um(0));
  assert.equal(z.timer[0].vorgang, id);
  assert.match(k.wartetAufAngabe(zeile().wartetAuf, um(1)), /^wartet auf OEL · fertig (morgen )?gegen /);
});

test('Termin auf einen anderen Tag: Nicht Begonnenes verlässt das Kochen; Rückgängig; neue Uhrzeit oder erster Termin ändern nichts', () => {
  neu({ geplant: true });
  const id = koche([teig, teller], 1);
  plan.setzeTermin([r.id], heute(), '20:00');
  assert.equal(z.kochen[id].teile.length, 2, 'derselbe Tag');
  const { rueckgaengig } = plan.setzeTermin([r.id], '2099-01-01');
  assert.deepEqual([z.kochen[id].teile, z.timer.length], [['lauf/teig'], 1]);
  assert.equal(rueckgaengig(), true);
  assert.deepEqual(z.kochen[id].teile, ['lauf/teig', 'lauf/teller']);
  neu();
  plan.inDenPlan(r.id);
  const ohne = koche([teig, teller], 1);
  plan.setzeTermin([r.id], heute());
  assert.equal(z.kochen[ohne].teile.length, 2, 'erster Termin');
});

test('Aus dem Plan: Die Timer wartender Teile enden mit, neu eingeplant beginnt alles von vorn; Rückgängig bringt sie zurück', () => {
  oelWartet({ geplant: true });
  const weg = plan.ausDemPlan(r.id);
  assert.deepEqual([weg.timer, z.timer], [1, []]);
  assert.equal(weg.rueckgaengig(), true);
  assert.equal(l.wartet(r, oel), true);
  plan.ausDemPlan(r.id);
  plan.setzeTermin([r.id], heute());
  assert.deepEqual([l.wartet(r, oel), ids(k.kochAuswahl(r).bausteine)], [false, ['oel', 'teig', 'teller']]);
});

test('Ein alter Timer mitten im Teil heißt nicht „wartet"; „Timer beenden" hakt nichts ab', () => {
  neu({ geplant: true });
  z.timer = [{ id: 'lauf/teig/s01', vorgang: 'gibtsnichtmehr', ende: um(45), dauer: 45 }];
  l.ordneKochstand(um(1));
  assert.equal(l.wartet(r, teig), false);
  assert.match(k.wartetAngabe(l.wartenderTeil(r, teig), um(1)).text, /^Timer läuft bis /);
  assert.equal(a.erledigeWartenden(r, teig).text, 'Timer TEIG beendet');
  assert.deepEqual([z.timer.length, erledigt(r, teig)], [0, false]);
});

test('Die veröffentlichte Fassung liest den Stand mit wartendem Teil, kocht weiter, und wir lesen ihren wieder', async (pruefung) => {
  const FASSUNG = '8dd1794';
  const git = (...w) => execFileSync('git', w, { cwd: fileURLToPath(new URL('../../', import.meta.url)), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 });
  let dateien;
  try { dateien = git('ls-tree', '-r', '--name-only', FASSUNG, 'app/js').trim().split('\n'); } catch { return pruefung.skip('kein Git-Verlauf'); }
  const ordner = mkdtempSync(join(tmpdir(), 'rezepte-'));
  try {
    for (const datei of dateien.filter((x) => x.endsWith('.js'))) {
      mkdirSync(dirname(join(ordner, datei)), { recursive: true });
      writeFileSync(join(ordner, datei), git('show', `${FASSUNG}:${datei}`));
    }
    writeFileSync(join(ordner, 'package.json'), '{"type":"module"}');
    oelWartet({ geplant: true });
    const id = koche([teig, teller], 1);
    speichern();
    const alt = (p) => import(pathToFileURL(join(ordner, 'app/js/modell', p)).href);
    const [ad, as, af, at] = [await alt('rezepte.js'), await alt('stand.js'), await alt('kochfolge.js'), await alt('timer.js')];
    ad.daten.rezepte = [r];
    assert.equal(as.z.timer.length, 2);
    assert.equal(as.z.timer.find((x) => x.id === 'lauf/oel/s02').vorgang, null);
    assert.equal(at.findeTimer('lauf/oel/s02').ende, z.timer.find((x) => x.id === 'lauf/oel/s02').ende);
    assert.ok(af.kochBild(r, [teig, teller], um(1)).karte);
    assert.ok(af.weiter(r, [teig, teller], um(1)));
    assert.ok(af.zeigeTimer('lauf/oel/s02', id, um(2)), 'der alte Code zeigt den übrigen Timer auf seine Art');
    as.speichern();
    const danach = JSON.parse(speicher['rezepte.zustand']);
    assert.equal(danach.format, 2);
    assert.deepEqual(danach.laeuten, { endlos: true }, 'das neue Feld reicht der alte Code durch');
    neuLesen();
    l.ordneKochstand(um(3));
    assert.deepEqual([Object.keys(z.kochen), z.kochen[id].fertig.length], [[id], 2]);
    assert.equal(z.timer.find((x) => x.id === 'lauf/oel/s02').vorgang, null);
  } finally { rmSync(ordner, { recursive: true, force: true }); }
});
