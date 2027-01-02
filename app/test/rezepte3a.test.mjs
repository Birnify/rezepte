// Rezeptkorrekturen der Stufe 3a: Reihenfolge in der Kochfolge, Kartenlängen und Mengen an den sechs Rezepten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './umgebung.mjs';

const { kochSchritte } = await import('../js/modell/kochen.js');
const { vorausberechnung } = await import('../js/modell/kochfolge.js');
const { zutatenImSchritt, satzUmgerechnet } = await import('../js/modell/schrittzutaten.js');

const lies = (id) => JSON.parse(readFileSync(new URL(`../../rezepte/${id}.json`, import.meta.url), 'utf8'));
const GANS = lies('gans-mit-rosa-brust-confierten');
const RAVIOLO = lies('eigelb-raviolo');
const BETE = lies('rote-bete-salzkruste');
const SCHNITZEL = lies('wiener-schnitzel-mit-petersilienkartoffeln-sterne');
const PANNA = lies('panna-cotta-mit-himbeersauce-sterne');
const HUHN = lies('glasiertes-huhn-mit-hoisinsauce-und');
const ALLE = [GANS, RAVIOLO, BETE, SCHNITZEL, PANNA, HUHN];

const teil = (r, id) => r.bausteine.find((b) => b.id === id);
/** Der eine Schritt des Teils, dessen Satz `text` enthält. */
function schritt(r, teilId, text) {
  const treffer = teil(r, teilId).schritte.filter((s) => s.text.replaceAll('**', '').includes(text));
  assert.equal(treffer.length, 1, `${teilId}: „${text}"`);
  return treffer[0];
}

/** Die vorausberechnete Folge ab dem ersten Schritt: { namen: ['teil/schritt'], minuten }, ohne das Nachsehen. */
function folge(r, ids = r.bausteine.map((b) => b.id)) {
  const bausteine = ids.map((id) => teil(r, id));
  const schritte = kochSchritte(r, bausteine);
  const teile = bausteine.map((b) => ({
    id: `${r.id}/${b.id}`, b, schritte: schritte.filter((s) => s.teil === `${r.id}/${b.id}`),
    braucht: (b.braucht || []).map((x) => `${r.id}/${x}`), erledigt: new Set(), warten: new Map(), offenBis: null
  }));
  const { eintraege, ende } = vorausberechnung(teile, null, {}, 0);
  const namen = eintraege.filter((e) => !e.nachsehen).map((e) => e.schritt.key.split('/').slice(1).join('/'));
  assert.equal(namen.length, schritte.length, 'jeder Schritt kommt genau einmal');
  assert.equal(new Set(namen).size, schritte.length);
  return { namen, minuten: Math.round(ende / 60000) };
}

// Bis zu 4 Minuten mehr als vor Stufe 8 (291 und 1954): Was zusammengehört, wird nicht mehr getrennt (Regel 10); das Auslassen hat einen eigenen Timer.
for (const [ids, minuten] of [[['jus', 'keulen'], 295], [['poekeln', 'jus', 'keulen', 'anrichten'], 1957]]) {
  test(`Gans (${ids.join(', ')}): Die Keulen kommen erst in den Ofen, wenn die Knochen heraus sind, garen neben der Jus und kosten keine Zeit`, () => {
    const { namen, minuten: dauer } = folge(GANS, ids);
    assert.ok(dauer <= minuten, `${dauer} Minuten, vor Stufe 8 ${minuten}`);
    assert.equal(teil(GANS, 'keulen').braucht.join(), 'poekeln');
    const heraus = namen.indexOf(`jus/${schritt(GANS, 'jus', 'Knochen, Herz, Magen und 1 l').id}`);
    const passieren = namen.indexOf(`jus/${schritt(GANS, 'jus', 'passieren').id}`);
    for (const s of teil(GANS, 'keulen').schritte.filter((x) => x.geraet)) {
      const stelle = namen.indexOf(`keulen/${s.id}`);
      assert.ok(stelle > heraus, `${s.text} kommt nach den Knochen`);
      assert.ok(stelle < passieren, `${s.text} kommt, solange die Jus zieht`);
    }
  });
}

test('Gans: Keulen allein laufen in der Reihenfolge des Rezepts durch', () => {
  assert.deepEqual(folge(GANS, ['keulen']).namen, teil(GANS, 'keulen').schritte.map((s) => `keulen/${s.id}`));
});

test('Gans: Krone vorbereiten liegt im Weichwerden des Schmalzes, der Grill in der Ruhezeit', () => {
  const [ofen, ...rest] = teil(GANS, 'anrichten').schritte;
  assert.equal(ofen.timer, 40);
  assert.deepEqual(rest.slice(0, 3).map((s) => s.waehrend), Array(3).fill(`anrichten/${ofen.id}`));
  assert.equal(schritt(GANS, 'anrichten', 'Grill stellen').waehrend, `anrichten/${schritt(GANS, 'anrichten', 'ruhen lassen').id}`);
  assert.deepEqual(folge(GANS, ['anrichten']).namen, [ofen, ...rest].map((s) => `anrichten/${s.id}`));
});

test('Raviolo: Das Wasser kommt erst auf, wenn die Pilze braten, und kocht zum Sieden-Schritt', () => {
  const wasser = schritt(RAVIOLO, 'raviolo', 'zugedeckt auf Stufe 9');
  assert.ok(wasser.timer === 7 && wasser.frei);
  const { namen } = folge(RAVIOLO);
  const ab = namen.indexOf(`raviolo/${wasser.id}`);
  // Der Topf steht gefüllt bereit, die Jus ist gebunden, die Pilze sind gewendet: Sonst kocht das Wasser minutenlang leer.
  const davor = ['Tiefe Teller', 'größten Topf', 'Speisestärke', 'Kräuterseitlinge', 'Die Pilze wenden'].map((text) => schritt(RAVIOLO, 'raviolo', text));
  assert.deepEqual(namen.slice(ab - davor.length, ab), davor.map((s) => `raviolo/${s.id}`));
  const drin = teil(RAVIOLO, 'raviolo').schritte.filter((s) => s.waehrend === `raviolo/${wasser.id}`);
  assert.deepEqual(drin.map((s) => /^(\*\*25 g\*\* Butter|Die Pilze auf einem Teller|Das Püree)/.exec(s.text)?.[1]), ['**25 g** Butter', 'Die Pilze auf einem Teller', 'Das Püree']);
  // Mit Butter gebundene Jus trennt sich auf der Platte: Die Butter kommt erst kurz vor dem Anrichten hinein.
  // Die Butter schäumt, bevor die Ravioli ins Wasser gehen: Danach gart das Eigelb nach.
  const erwartet = [...drin, ...['nur sieden', 'in einer breiten Pfanne', 'Steinpilzpulver', 'kalte Butter', 'mit dem Balsamico', 'als Spiegel', 'nacheinander ins Nudelwasser', 'überglänzen']
    .map((text) => schritt(RAVIOLO, 'raviolo', text))];
  assert.deepEqual(namen.slice(ab + 1, ab + 1 + erwartet.length), erwartet.map((s) => `raviolo/${s.id}`));
});

test('Schnitzel: Kartoffeln schwenken liegt in der Wartezeit des Fetts, paniert wird danach', () => {
  const fett = schritt(SCHNITZEL, 'anrichten', 'Butterschmalz in der Pfanne');
  const schwenken = schritt(SCHNITZEL, 'anrichten', 'darin schwenken');
  assert.ok(fett.timer === 8 && fett.frei);
  assert.equal(schwenken.waehrend, `anrichten/${fett.id}`);
  const { namen } = folge(SCHNITZEL);
  const stelle = (s) => namen.indexOf(`anrichten/${s.id}`);
  assert.ok(stelle(fett) < stelle(schwenken) && stelle(schwenken) < stelle(schritt(SCHNITZEL, 'anrichten', 'in Mehl wenden')));
});

test('Schnitzel: Jede Seite beider Schnitzel hat eine eigene Timerkarte', () => {
  const backen = teil(SCHNITZEL, 'anrichten').schritte.filter((s) => s.timer === 1.5);
  assert.deepEqual(backen.map((s) => [s.frei, /^Wenden/.test(s.text)]), [[false, false], [false, true], [false, false], [false, true]]);
});

test('Rote Bete: Das Anrichten beginnt mit Bereitstellen und Apfel, gebacken wird erst im heißen Ofen', () => {
  const { namen } = folge(BETE);
  assert.deepEqual(namen.filter((n) => n.startsWith('anrichten/')).slice(0, 2), ['bereitstellen', 'Apfel fein würfeln'].map((text) => `anrichten/${schritt(BETE, 'anrichten', text).id}`));
  const ofen = schritt(BETE, 'salzbete', 'vorheizen');
  assert.ok(ofen.timer === 15 && ofen.frei);
  assert.equal(schritt(BETE, 'salzbete', 'einpacken').waehrend, `salzbete/${ofen.id}`);
  assert.equal(schritt(BETE, 'salzbete', 'backen').waehrend, null);
});

test('Jede Karte hält 160 Zeichen im Satz und 90 im Hinweis', () => {
  for (const r of ALLE) for (const b of r.bausteine) for (const s of b.schritte) {
    assert.ok(s.text.replaceAll('**', '').length <= 160, `${r.id}/${b.id}/${s.id}: Satz`);
    assert.ok((s.hinweis || '').length <= 90, `${r.id}/${b.id}/${s.id}: Hinweis`);
  }
});

// Fette Mengen, die zu keiner Zutat gehören: was herauskommen soll, Zusätze und Angaben je Liter oder Förmchen.
const KEINE_ZUTAT = ['250 ml', '120 ml', '40 ml', '110 ml', '0,5 g', '2 EL', '10 g', '180–200 ml', '160 g'];

test('Jede fette Menge einer Zutat wächst mit den Portionen und steht bei den Zutaten des Schritts', () => {
  let geprueft = 0;
  for (const r of ALLE) for (const b of r.bausteine) for (const s of b.schritte) {
    const doppelt = satzUmgerechnet(s.text, b, 2, r.portionen);
    const zutaten = zutatenImSchritt(s, b).map((z) => z.text);
    for (const [fett, inhalt] of s.text.matchAll(/\*\*(\d+(?:[,–]\d+)*(?: (?:g|kg|ml|l|EL|TL|Prisen?|Zehen?|Zweigen?|Zweige|Eiweiß|Bio-Orange)))\*\*/g)) {
      if (KEINE_ZUTAT.includes(inhalt)) continue;
      const wo = `${r.id}/${b.id}/${s.id}: ${inhalt}`;
      assert.ok(!doppelt.includes(fett), `${wo} wird umgerechnet`);
      assert.ok(zutaten.some((t) => inhalt.startsWith(t)), `${wo} steht bei den Zutaten (${zutaten})`);
      geprueft++;
    }
  }
  assert.ok(geprueft > 40, `${geprueft} Mengen`);
});

test('Panna cotta: Bei 6 Portionen stimmt die Gelatine, das Förmchen bleibt eines je Portion', () => {
  const b = teil(PANNA, 'panna-cotta');
  assert.match(satzUmgerechnet(b.schritte[0].text, b, 3, 2), /^\*\*9,5 g\*\* Blattgelatine/);
  assert.match(satzUmgerechnet(schritt(PANNA, 'panna-cotta', 'Förmchen (180').text, b, 3, 2), /^Je Portion \*\*1\*\* Förmchen \(\*\*180–200 ml\*\*\)/);
});
