// Die Rezeptfelder der Stufe 7 in der App: Klammern, Runden, Ansatz, „je", Fertig-Zeichen, Lagerzeile, Ofen, Zeitspanne, Kürzel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept, mitIds } from './umgebung.mjs';

const h = await import('../js/helfer.js');
const { loeseKlammern, ohneKlammern } = await import('../js/modell/klammern.js');
const { satzUmgerechnet, zutatenImSchritt } = await import('../js/modell/schrittzutaten.js');
const { daten, faktor, portionen, setzePortionen, naechstePortionen, ansatzHinweis } = await import('../js/modell/rezepte.js');
const { topfBedarf, topfHinweis, topfName, topfLiter } = await import('../js/modell/topf.js');
const { timerBis, nachsehZeilen, lagerZeile, fertigZeile } = await import('../js/modell/schrittangaben.js');
const { kochBild, weiter, zustandText, zustandMitGrad } = await import('../js/modell/kochfolge.js');
const { z } = await import('../js/modell/stand.js');
const { portionenWahl, menuePortionen, stellePortionen } = await import('../js/modell/portionen.js');
const { punkt } = await import('../js/ui/bausteine.js');
const { schriftAuf } = await import('../js/helfer.js');

const MIN = 60000;
const zutat = (menge, einheit, name, mehr) => ({ menge, einheit, name, ...mehr });
const um = (text, f, ...zutaten) => satzUmgerechnet(text, { zutaten }, f, 2);

test('Klammern: bei der Grundmenge verschwinden sie, `{=…}` bleibt immer stehen', () => {
  assert.equal(ohneKlammern('Auf **{120} ml** in {=2} Töpfen, {2–3} EL.'), 'Auf **120 ml** in 2 Töpfen, 2–3 EL.');
  assert.equal(loeseKlammern('Mit **{=2}** Gabeln, {=ein Viertel} zurück.', 3), 'Mit **2** Gabeln, ein Viertel zurück.');
  assert.equal(um('Auf {120} ml einkochen.', 1), 'Auf 120 ml einkochen.');
  assert.equal(loeseKlammern(undefined, 2), undefined);
});

test('Klammern: mit Einheit gerundet wie Zutaten, die Einheit rechnet mit', () => {
  assert.equal(loeseKlammern('Auf ca. **{120} ml** einkochen.', 1.5), 'Auf ca. **180 ml** einkochen.');
  assert.equal(loeseKlammern('ca. {600} ml', 2), 'ca. 1,2 l');
  assert.equal(loeseKlammern('ca. {80–100} ml übrig', 0.5), 'ca. 40–50 ml übrig');
  assert.equal(loeseKlammern('{500–600} ml', 2), '1–1,2 l');
  assert.equal(loeseKlammern('{1} Prise Zucker', 2), '2 Prisen Zucker');
  assert.equal(loeseKlammern('{1} EL', 0.25), '0,75 TL');
});

test('Klammern: ohne Einheit aufgerundet, das Hauptwort steht in der passenden Zahl', () => {
  assert.equal(loeseKlammern('ca. {1,5} Pfannkuchen', 1.5), 'ca. 3 Pfannkuchen');
  assert.equal(loeseKlammern('**{5}** Kugeln formen', 0.5), '**3** Kugeln formen');
  assert.equal(loeseKlammern('zu **{2}** Kugeln formen', 0.5), 'zu **1** Kugel formen');
  assert.equal(loeseKlammern('auf **{2}** tiefe Teller verteilen', 0.5), 'auf **1** tiefen Teller verteilen');
  assert.equal(loeseKlammern('auf {2} Tellern', 0.5), 'auf 1 Teller');
  assert.equal(loeseKlammern('auf {2} Tellern', 2), 'auf 4 Tellern');
  assert.equal(loeseKlammern('in {2} Portionen teilen', 0.5), 'in 1 Portion teilen');
  assert.equal(loeseKlammern('**{1–2}** Schlauchstücke', 0.5), '**1** Schlauchstück', 'gleiche Enden fallen zusammen');
});

test('„(für n Portionen)" steht nur, wo die Zahl weder mitwächst noch als fest markiert ist', () => {
  assert.equal(um('Auf **120 ml** einkochen.', 2), 'Auf **120 ml** (für 2 Portionen) einkochen.');
  assert.equal(um('Auf **{120} ml** einkochen, **{=5} g** fest, **10 g** Butter dazu.', 2, zutat(10, 'g', 'Butter')), 'Auf **240 ml** einkochen, **5 g** fest, **20 g** Butter dazu.');
});

test('„je"-Regel: jedes Hauptwort hinter „je" oder „pro", auch hinter der Zahl; Zeiten und Seiten nicht', () => {
  const mehl = zutat(100, 'g', 'Mehl');
  for (const text of ['Je Korn **3 g** Mehl.', 'Pro Keule **3 g** Mehl.', 'Je Portion ca. **3 g** Mehl.', '**3 g** Mehl pro Teller.', '**3 g** feines Mehl je Blech.', 'Auf jede Kugel **3 g** Mehl.', 'Je **3 g** Mehl.']) {
    assert.equal(um(text, 2, mehl), text);
  }
  assert.equal(um('Je Seite 2 Minuten, dann **3 g** Mehl.', 2, mehl), 'Je Seite 2 Minuten, dann **6 g** Mehl.');
  assert.equal(um('Je Korn schneiden. **3 g** Mehl zugeben.', 2, mehl), 'Je Korn schneiden. **6 g** Mehl zugeben.');
  assert.equal(um('Je nach Größe **3 g** Mehl.', 2, mehl), 'Je nach Größe **6 g** Mehl.');
  assert.equal(zutatenImSchritt('**3 g** Mehl pro Teller.', { zutaten: [mehl] }, 2)[0].text, '3 g pro Teller');
});

test('Gezähltes: ganze Stück, mit einer Hälfte in der Liste halbe, nie 0; der Satz rundet wie die Liste', () => {
  assert.equal(h.skaliere(1, 1.5, null), 2);
  assert.equal(h.skaliere(1, 0.25, null), 1);
  assert.equal(h.skaliere(3, 0.5, null), 2);
  assert.equal(h.skaliere(0.5, 0.5, null), 0.5);
  assert.equal(h.skaliere(1.5, 1.5, null), 2.5);
  assert.equal(um('**1** Zwiebel würfeln.', 1.5, zutat(1, null, 'Zwiebeln')), '**2** Zwiebeln würfeln.');
  const halbe = zutat(1.5, null, 'Zitronen');
  assert.equal(um('**1** Zitrone auspressen.', 1.5, halbe), '**1,5** Zitronen auspressen.');
  assert.equal(h.skaliere(1, 0.5, 'Prise'), 1);
});

test('Kleinstmengen runden fein und wechseln die Einheit, statt auf 0,5 aufzulaufen', () => {
  assert.equal(h.skaliere(0.25, 2, 'g'), 0.5);
  const text = (menge, f, e) => h.mengeText(h.skaliere(menge, f, e), e);
  assert.equal(text(0.25, 3, 'g'), '0,75 g');
  assert.equal(text(0.5, 0.5, 'g'), '0,25 g');
  assert.equal(text(3.2, 0.5, 'g'), '1,6 g');
  assert.equal(text(0.5, 0.5, 'EL'), '0,75 TL');
  assert.equal(text(0.25, 0.5, 'TL'), '1 Prise');
  assert.equal(text(0.5, 0.5, 'TL'), '0,25 TL');
  assert.equal(text(0.15, 0.5, 'kg'), '75 g');
  for (const e of ['g', 'ml', 'kg', 'l', 'EL', 'TL', 'Prise', 'Zehe', null]) assert.ok(h.skaliere(0.01, 0.1, e) > 0, String(e));
});

test('Ansatz: bis zu seiner Portionszahl die einfache Menge, darüber ganze Vielfache; der Regler sagt es', () => {
  const r = { ...probeRezept('gans'), portionen: 4, ansatz: 6 };
  const bei = (n) => { setzePortionen(r, n); return [faktor(r), ansatzHinweis(r)]; };
  for (const n of [1, 4, 6]) assert.deepEqual(bei(n), [1, 'Das Rezept reicht bis 6 Portionen. Ab 7 wird alles verdoppelt.']);
  assert.deepEqual(bei(7), [2, 'Für 7 bis 12 Portionen wird alles verdoppelt.']);
  assert.deepEqual(bei(13), [3, 'Für 13 bis 18 Portionen wird alles verdreifacht.']);
  assert.deepEqual(bei(19), [4, 'Für 19 bis 24 Portionen wird alles mal 4 genommen.']);
  assert.equal(ansatzHinweis(probeRezept('ohne')), '');
});

test('Ansatz beim Backen: keine halbe Springform, auch nicht aus einem älteren Stand', () => {
  const r = { ...probeRezept('kuchen'), kategorie: 'Backen', portionen: 1, ansatz: 1 };
  assert.equal(ansatzHinweis(r), '1 Portion ist das ganze Rezept. Ab 2 wird alles verdoppelt.');
  assert.deepEqual([naechstePortionen(r, -1), naechstePortionen(r, 1)], [1, 2]);
  setzePortionen(r, 2);
  assert.deepEqual([naechstePortionen(r, 1), faktor(r), ansatzHinweis(r)], [2, 2, 'Für 2 Portionen wird alles verdoppelt.']);
  setzePortionen(r, 0.5);
  assert.deepEqual([portionen(r), faktor(r), naechstePortionen(r, 1)], [1, 1, 2]);
  const brot = { ...probeRezept('brot'), kategorie: 'Backen' };
  assert.equal(naechstePortionen(brot, -1), 1, 'ohne Ansatz bleibt die halbe Menge');
});

test('`portionenBis` begrenzt nichts: Der Regler geht bis 48, Gespeichertes gilt voll, ein Satz nennt den Topf', () => {
  const r = { ...probeRezept('schmor'), portionen: 4, portionenBis: 8, geraete: ['Schnellkochtopf (6 l)'] };
  daten.rezepte = [r];
  z.portionen = { schmor: 12 };
  assert.deepEqual([portionen(r), faktor(r)], [12, 3]);
  const satz = 'Dafür braucht es einen Schnellkochtopf mit 10 l. Oder im 6-l-Topf in 2 Durchgängen kochen.';
  assert.deepEqual(portionenWahl(r), { zahl: 12, weniger: 11, mehr: 13, saetze: [satz] });
  assert.deepEqual(portionenWahl(r, { n: 8 }), { zahl: 8, weniger: 7, mehr: 9, saetze: [] }, 'bis zur Angabe reicht der Topf');
  assert.equal(z.portionen.schmor, 12, 'Ansehen ändert nichts');
  stellePortionen(r, 1);
  assert.equal(z.portionen.schmor, 13);
  setzePortionen(r, 48);
  assert.deepEqual([portionenWahl(r).mehr, portionenWahl(r).saetze], [null, ['Dafür reicht kein üblicher Schnellkochtopf. Im 6-l-Topf in 6 Durchgängen kochen.']]);
  assert.equal(ansatzHinweis({ ...r, id: 'huhn', portionen: 2, ansatz: 3, portionenBis: 3 }), 'Das Rezept reicht bis 3 Portionen. Ab 4 wird alles verdoppelt.');
  z.portionen = {};
});

test('Topfbedarf: Liter × Portionen ÷ `portionenBis`, aufgerundet auf die nächste übliche Größe', () => {
  const r = { ...probeRezept('schmor'), portionen: 4, portionenBis: 6, geraete: ['Schnellkochtopf'] };
  const bei = (n, x = r) => { const { liter, reicht, durchgaenge } = topfBedarf(x, n); return [liter, reicht, durchgaenge]; };
  assert.deepEqual([4, 6, 7, 8, 9, 10, 12, 13].map((n) => bei(n)), [
    [6, true, 1], [6, true, 1], [8, false, 2], [8, false, 2], [10, false, 2], [10, false, 2], [12, false, 2], [null, false, 3]
  ]);
  const klein = { ...r, geraete: ['Schnellkochtopf (2,5 l)'] };
  assert.deepEqual([bei(7, klein), bei(8, klein), bei(12, klein)], [[3, false, 2], [4.5, false, 2], [6, false, 2]]);
  assert.match(topfHinweis(klein, 8), /mit 4,5 l\. Oder im 2,5-l-Topf in 2 /);
  const fond = { ...r, portionen: 1.9, portionenBis: 1.9 };
  assert.deepEqual([bei(1.9, fond), bei(2, fond), bei(3, fond), bei(4, fond)], [[6, true, 1], [6, true, 1], [10, false, 2], [null, false, 3]], '„2" am Fond ist seine Grundmenge');
  const huhn = { ...r, portionen: 2, ansatz: 3, portionenBis: 3 };
  assert.deepEqual([bei(3, huhn), bei(4, huhn)], [[6, true, 1], [12, false, 2]], 'im Ansatz wird gleich verdoppelt');
  assert.equal(topfBedarf({ ...r, portionenBis: undefined }, 20), null);
  assert.equal(topfHinweis({ ...r, portionenBis: undefined }, 20), '');
});

test('Topf in der Geräteliste: Die Größe wächst mit; solange er reicht, bleibt der Text des Rezepts', () => {
  const r = { ...probeRezept('schmor'), portionen: 4, portionenBis: 6 };
  const bei = (n, name, ...mehr) => { z.portionen = { schmor: n, zwei: 12 }; return topfName(name, [r, ...mehr]); };
  assert.equal(bei(6, 'Schnellkochtopf (Vitaquick)'), 'Schnellkochtopf (Vitaquick)');
  for (const name of ['Schnellkochtopf', 'Schnellkochtopf (6 l)', 'Schnellkochtopf (Vitaquick)']) assert.equal(bei(8, name), 'Schnellkochtopf (8 l)', name);
  assert.equal(bei(8, 'Schnellkochtopf (6 l) mit Einsatz'), 'Schnellkochtopf (8 l) mit Einsatz');
  assert.equal(bei(20, 'Schnellkochtopf'), 'Schnellkochtopf (mehr als 12 l)');
  assert.equal(bei(8, 'Breiter Topf'), 'Breiter Topf');
  assert.equal(bei(8, 'Schnellkochtopf', { ...r, id: 'zwei' }), 'Schnellkochtopf (12 l)', 'im Menü zählt der größte');
  assert.deepEqual(['Schnellkochtopf (6 l)', 'Schnellkochtopf (4,5 Liter)', 'Schnellkochtopf', 'Bräter (5 l)'].map(topfLiter), [6, 4.5, null, null]);
  z.portionen = {};
});

test('Menü: Die Zahl gilt für alle Gerichte; je Gericht, dessen Topf nicht reicht, ein Satz', () => {
  const [suppe, braten] = [{ ...probeRezept('suppe'), portionen: 2 }, { ...probeRezept('braten'), portionen: 2, portionenBis: 4, geraete: ['Schnellkochtopf'] }].map((r) => ({ ...r, kategorie: 'Hauptspeise' }));
  daten.rezepte = [suppe, braten];
  z.portionen = { suppe: 4, braten: 4 };
  const bei = (n) => menuePortionen({ gerichte: [braten, suppe] }, n);
  assert.deepEqual([bei(null).zahl, bei(null).mehr, bei(null).saetze], [4, 5, []]);
  const satz = 'braten: Dafür braucht es einen Schnellkochtopf mit 10 l. Oder im 6-l-Topf in 2 Durchgängen kochen.';
  assert.deepEqual([bei(6).zahl, bei(6).mehr, bei(6).saetze], [6, 7, [satz]]);
  z.portionen = { suppe: 8, braten: 6 };
  assert.deepEqual([bei(null).zahl, bei(null).saetze], [null, [satz]], 'verschieden gestellt: jedes mit seiner Zahl');
  z.portionen = {};
});

test('Menü mit Fond: „2" ist seine Grundmenge und gilt als einig', () => {
  const [fond, suppe] = [{ ...probeRezept('fond'), portionen: 1.9, portionenBis: 1.9 }, { ...probeRezept('suppe'), portionen: 2 }].map((r) => ({ ...r, kategorie: 'Hauptspeise' }));
  daten.rezepte = [fond, suppe];
  z.portionen = {};
  const { zahl, weniger, mehr, saetze } = menuePortionen({ gerichte: [fond, suppe] });
  assert.deepEqual([zahl, weniger, mehr, saetze], [2, 1, 3, []]);
  setzePortionen(fond, 2);
  assert.deepEqual([portionen(fond), faktor(fond)], [1.9, 1]);
  z.portionen = {};
});

test('Portionen stehen ohne krumme Nachkommastelle da', () => {
  assert.deepEqual([1.9, 2.2, 1, 0.5, 1.5, 5.9].map(h.portionenText), ['2 Portionen', '2 Portionen', '1 Portion', '0,5 Portionen', '1,5 Portionen', '6 Portionen']);
});

test('timerBis: das obere Ende der Spanne, auf deren unteres der Timer gestellt ist', () => {
  assert.equal(timerBis({ text: '**20–30 Minuten** köcheln.', timer: 20 }), 30);
  assert.equal(timerBis({ text: 'Keulen **3–4 Stunden** garen.', timer: 180 }), 240);
  assert.equal(timerBis({ text: '**30–60 Sekunden** rösten.', timer: 0.5 }), 1);
  assert.equal(timerBis({ text: '**2–3 Tage** pökeln.', timer: 2880 }), 4320);
  assert.equal(timerBis({ text: '**20 Minuten** köcheln.', timer: 20 }), null);
  assert.equal(timerBis({ text: 'Bei 50–52 °C **20 Minuten**.', timer: 20 }), null);
  assert.equal(timerBis({ text: '**20–30 Minuten**.', timer: null }), null);
});

// ---------- Kochkarte ----------

function koche(teile, braucht = {}) {
  const r = { id: 'probe7', titel: 'Probe', portionen: 2, bausteine: Object.entries(teile).map(([id, { vorab, schritte }]) => ({
    id, name: id, arbeit: 1, zutaten: [], braucht: braucht[id], vorab: vorab || { tage: 0, lagerung: null, hinweis: null },
    schritte: mitIds(schritte).map((s) => ({ text: id, timer: null, waehrend: null, ...s }))
  })) };
  Object.assign(z, { kochen: {}, timer: [], portionen: {} });
  daten.rezepte = [r];
  return {
    r, bild: (m, ids) => kochBild(r, wahl(r, ids), m * MIN), weiter: (m, ids) => weiter(r, wahl(r, ids), m * MIN)
  };
}
const wahl = (r, ids) => (ids ? r.bausteine.filter((b) => ids.includes(b.id)) : r.bausteine);
const KUEHL = { tage: 1, lagerung: 'Kühlschrank', hinweis: 'abgedeckt' };
const LAGER = '**Aufbewahren:** Kühlschrank · abgedeckt';

test('Karte: Fertig-Zeichen der Wartezeit statt des eigenen, Warnung, Lagerzeile; umgerechnet', () => {
  const k = koche({ jus: { vorab: KUEHL, schritte: [
    { timer: 20, timerBis: 30, frei: true, hinweis: 'Deckel zu.', fertig: 'er weich ist' },
    { hinweis: 'Brennt **schnell** an.', fertig: 'es {100} ml sind' }] } });
  assert.deepEqual(k.bild(0).karte.hinweise, ['Deckel zu.', '**Fertig, wenn** er weich ist.']);
  assert.equal(k.bild(0).haupt.text, '20 Min. starten', 'der Timer steht auf der unteren Grenze');
  k.weiter(0); // Pause
  k.weiter(20);
  assert.equal(k.bild(20).karte.wechsel.grund, 'Der Timer ist abgelaufen (20–30 Min.).');
  z.portionen.probe7 = 4;
  assert.deepEqual(k.bild(20).karte.hinweise, ['**Vorher:** fertig, wenn er weich ist.', 'Brennt **schnell** an.', LAGER], 'nie zwei Fertig-Zeichen auf einer Karte');
  const eins = k.r.bausteine[0];
  assert.equal(fertigZeile(k.r, eins, eins.schritte[1]), '**Fertig, wenn** es 200 ml sind.');
});

test('Nachsehen am Ende: Fertig-Zeichen, dann Lagerzeile; vorher auf der Wartekarte keine', () => {
  const k = koche({ jus: { vorab: KUEHL, schritte: [{ timer: 20, frei: true, hinweis: 'Deckel zu.', fertig: 'sie klar ist' }] } });
  assert.deepEqual(k.bild(0).karte.hinweise, ['Deckel zu.', '**Fertig, wenn** sie klar ist.']);
  const { r } = k;
  assert.deepEqual(nachsehZeilen(r, r.bausteine[0], r.bausteine[0].schritte[0]), ['**Fertig, wenn** sie klar ist.', LAGER]);
  const zwei = koche({ jus: { vorab: KUEHL, schritte: [{ timer: 20, frei: true, fertig: 'sie klar ist' }] }, b: { schritte: [{}, {}] } });
  zwei.weiter(0);
  assert.equal(zwei.bild(1).danach.schritt.b.id, 'b');
  zwei.weiter(1);
  zwei.weiter(20);
  assert.ok(zwei.bild(20).karte.nachsehen);
  assert.deepEqual(zwei.bild(20).karte.hinweise, ['**Fertig, wenn** sie klar ist.', LAGER]);
});

test('Lagerzeile: nur mit Lagerort, und nicht, wenn der Teil binnen 2 Stunden gebraucht wird', () => {
  assert.equal(lagerZeile({ vorab: { lagerung: null, hinweis: 'erst unmittelbar vor dem Servieren' } }), null);
  assert.equal(lagerZeile({}), null);
  const teile = (warten) => ({ creme: { vorab: KUEHL, schritte: [{}] }, kuchen: { schritte: [{ timer: warten, frei: true }, {}] }, teller: { schritte: [{}] } });
  const braucht = { teller: ['creme', 'kuchen'] };
  const hinweise = (warten, ids) => {
    const k = koche(teile(warten), braucht);
    if (!ids) k.weiter(0, ids); // zuerst kommt die längste Wartezeit
    assert.equal(k.bild(0, ids).karte.b.id, 'creme');
    return k.bild(0, ids).karte.hinweise;
  };
  assert.deepEqual(hinweise(60), [], 'der Teller kommt in einer Stunde');
  assert.deepEqual(hinweise(180), [LAGER], 'erst in drei Stunden');
  assert.deepEqual(hinweise(60, ['creme']), [LAGER], 'der Teller ist nicht gewählt');
});

test('Gerät: der Ofen mit Temperatur am Timer; `null` und Abkühlen im Ofen nennen keine', () => {
  const ofen = { name: 'ofen', grad: 90, art: 'Umluft' };
  assert.equal(zustandMitGrad({ text: 'Die Keulen garen.', geraet: ofen }), 'im Ofen · 90 °C');
  assert.equal(zustandText({ text: 'Die Keulen garen.', geraet: ofen }), 'im Ofen');
  assert.equal(zustandMitGrad({ text: 'Die Keulen garen.', geraet: null }), 'gart');
  assert.equal(zustandMitGrad({ text: 'Den Ofen vorheizen.', geraet: ofen }), 'wartet');
  assert.equal(zustandMitGrad({ text: 'Bei offener Tür abkühlen lassen.', geraet: ofen }), 'kühlt ab');
  const k = koche({ a: { schritte: [{ text: 'Garen.', timer: 20, frei: true, geraet: ofen }, {}] }, b: { schritte: [{}] } });
  k.weiter(0);
  assert.equal(k.bild(0).kapseln[0].zustand, 'im Ofen · 90 °C');
});

test('Kreis ohne Foto: das Kürzel, sonst der Anfangsbuchstabe; Schwarz auf Gelb, sonst Weiß', () => {
  assert.match(punkt({ name: 'Gänsejus', kuerzel: 'Gj', farbe: '#A87900' }), /class="punkt ring buchstabe hell"[^>]*>Gj</);
  assert.match(punkt({ name: 'Gänsejus', farbe: '#1F4E9C' }, 32), /class="punkt ring buchstabe klein"[^>]*>G</);
  assert.match(punkt({ name: 'Jus', kuerzel: 'Ju', bild: 'x.jpg' }), /data-buchstabe="Ju"/);
  assert.deepEqual(['#A87900', '#1F4E9C', '#C05500', '#177E7E', '#6B4FA3', '#6E7480', '#111111'].map((f) => schriftAuf(f) === '#111111'), [true, false, false, false, false, false, false]);
});

test('Portionsregler an krummer Grundmenge: jeder Tipp ändert die Anzeige, „1" rechnet mit 1', async () => {
  const { naechstePortionen } = await import('../js/modell/rezepte.js');
  const fond = { id: 'x', kategorie: 'Basics', portionen: 2.2, portionenBis: 2.2, bausteine: [] };
  assert.equal(naechstePortionen(fond, -1, 2.2), 1);
  assert.equal(naechstePortionen(fond, -1, 1), 1);
  assert.equal(naechstePortionen(fond, 1, 1), 2.2);
  assert.equal(naechstePortionen(fond, 1, 2.2), 3);
  assert.equal(naechstePortionen(fond, -1, 3), 2.2);
  const kalb = { ...fond, portionen: 1.9, portionenBis: 1.9 };
  assert.equal(naechstePortionen(kalb, -1, 1.9), 1);
  assert.equal(naechstePortionen(kalb, 1, 1), 1.9);
  assert.equal(naechstePortionen(kalb, 1, 1.9), 3);
  const frei = { ...fond, portionen: 4, portionenBis: undefined };
  assert.equal(naechstePortionen(frei, 1, 4), 5);
  assert.equal(naechstePortionen(frei, -1, 4), 3);
  assert.equal(naechstePortionen(frei, 1, 48), 48);
  assert.equal(naechstePortionen({ ...frei, portionenBis: 6 }, 1, 6), 7);
  assert.equal(naechstePortionen({ ...frei, portionenBis: 6 }, 1, 5), 6);
});

test('Kochkarte: Reicht der Topf nicht, steht an den Füll-Schritten des Teils „in 2 Durchgängen kochen", sonst am ersten mit „Ring"', async () => {
  const { topfZeile } = await import('../js/modell/topf.js');
  const teil = (schritte) => ({ id: 'fond', name: 'Fond', schritte: mitIds(schritte) });
  const fuellen = teil([{ text: 'Zwiebeln schneiden.' }, { text: 'Alles in den Schnellkochtopf gießen.' }, { text: 'Wasser zugeben.', hinweis: 'Höchstens Zwei-Drittel-Marke (4 l)' }, { text: 'Auf Ring 2 garen.' }]);
  const druck = teil([{ text: 'Zwiebelringe schneiden.' }, { text: 'Deckel schließen, auf **Ring 2** bringen.' }, { text: 'Noch 5 Min. auf Ring 2 garen.' }]);
  const r = (portionen, b) => ({ id: 'topf-karte', portionen, portionenBis: 6, geraete: ['Schnellkochtopf (6 l)'], bausteine: [b] });
  const zeile = '**Zu viel für einen Topf:** in 2 Durchgängen kochen.';
  assert.deepEqual(fuellen.schritte.map((s) => topfZeile(r(12, fuellen), fuellen, s)), [null, zeile, zeile, null]);
  assert.deepEqual(druck.schritte.map((s) => topfZeile(r(12, druck), druck, s)), [null, zeile, null]);
  assert.deepEqual(fuellen.schritte.map((s) => topfZeile(r(6, fuellen), fuellen, s)), [null, null, null, null]);
  assert.equal(topfZeile({ ...r(12, druck), portionenBis: undefined, geraete: [] }, druck, druck.schritte[1]), null);
});
