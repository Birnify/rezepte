// Laufendes Kochen, während sich echte Rezepte ändern. `rezepte-stufe3.json` hält vier Rezepte vor (Commit d6cc998) und nach
// den Korrekturen der Stufe 3 fest, ohne Zutaten. Aufruf: node --test app/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './umgebung.mjs';

const { z } = await import('../js/modell/stand.js');
const { daten } = await import('../js/modell/rezepte.js');
const f = await import('../js/modell/kochfolge.js');
const u = await import('../js/modell/umwandlung.js');
const { vorgangFuer } = await import('../js/modell/vorgang.js');

const { vorher, nachher, schrittnummern } = JSON.parse(readFileSync(new URL('rezepte-stufe3.json', import.meta.url), 'utf8'));
const MIN = 60000;
const T = Date.now();
const GEAENDERT = 'Das Rezept wurde geändert. Bitte die Stelle prüfen.';
const GANS = 'gans-mit-rosa-brust-confierten';
const SCHNITZEL = 'wiener-schnitzel-mit-petersilienkartoffeln-sterne';
const [BETE, RAVIOLO] = ['rote-bete-salzkruste', 'eigelb-raviolo'];

const stand = () => Object.values(z.kochen)[0];
const kurz = (key) => key.slice(key.indexOf('/') + 1);
const lade = (rezepte) => Object.assign(daten, { rezepte: structuredClone(rezepte), schrittnummern });
const gericht = (rid) => daten.rezepte.find((r) => r.id === rid);

/** Weiterkochen, bis `ende(karte)` gilt oder nichts mehr kommt: { karten, zeit }. */
function koche(rid, zeit, ende = () => false) {
  const r = gericht(rid);
  const karten = [];
  for (let i = 0; i < 300; i++) {
    const { jetzt } = stand();
    if (ende(kurz(jetzt))) return { karten, zeit };
    karten.push(kurz(jetzt));
    zeit += MIN;
    if (jetzt === 'pause') zeit = Math.max(zeit, Math.min(...z.timer.map((t) => t.ende).filter((e) => e > zeit - MIN)) + 1000);
    if (!f.weiter(r, r.bausteine, zeit) && jetzt !== 'pause') return { karten, zeit };
  }
  throw new Error('Das Kochen endet nicht.');
}

/** Mit dem alten Rezept bis zu dieser Karte kochen. */
function kocheBis(rid, karte) {
  lade(vorher);
  Object.assign(z, { kochen: {}, timer: [] });
  const r = gericht(rid);
  f.beginneFolge(r, r.bausteine, T);
  return koche(rid, T, (jetzt) => jetzt === karte).zeit;
}

/** Das neue Rezept kommt. `ohneFeld`: Der Vorgang stammt aus Stufe 2 und kennt `bekannt` nicht. */
function neuesRezept(ohneFeld) {
  if (ohneFeld) delete stand().bekannt;
  lade(nachher);
  u.gleicheRezepteAb();
  return u.kochstandMeldung();
}

/** Ab dieser Karte mit dem neuen Rezept zu Ende kochen; prüft Meldung und zweiten Start. */
function wechsle(rid, karte, ohneFeld) {
  const zeit = kocheBis(rid, karte);
  assert.equal(neuesRezept(ohneFeld), GEAENDERT);
  const danach = JSON.stringify(z.kochen);
  u.gleicheRezepteAb();
  assert.equal(u.kochstandMeldung(), null, 'nur einmal');
  assert.equal(JSON.stringify(z.kochen), danach, 'der zweite Start ändert nichts');
  const r = gericht(rid);
  f.beginneFolge(r, r.bausteine, zeit);
  return koche(rid, zeit).karten;
}

for (const ohneFeld of [true, false]) {
  const von = ohneFeld ? 'Vorgang aus Stufe 2' : 'Vorgang mit `bekannt`';

  test(`Gans, ${von}: Neue Schritte vor dem Erledigten schieben sich nicht ins Kochen`, () => {
    const poekeln = ['poekeln/s12', 'poekeln/s13', 'poekeln/s14'];
    for (const [karte, nie] of [
      ['jus/s01', poekeln],
      ['keulen/s02', [...poekeln, 'jus/s10']],
      ['anrichten/s02', [...poekeln, 'jus/s10', 'keulen/s05', 'anrichten/s11']]
    ]) {
      const karten = wechsle(GANS, karte, ohneFeld);
      assert.deepEqual(karten.filter((k) => nie.includes(k)), [], karte);
      assert.ok(nie.every((k) => stand().fertig.includes(`${GANS}/${k}`)), 'sie gelten als erledigt');
      assert.ok(karten.includes(karte), 'die Stelle bleibt');
    }
  });

  test(`Umgestellte Schritte, ${von}: Sie kommen als Nächstes, danach geht es an der alten Stelle weiter`, () => {
    for (const [rid, stellen, naechster] of [
      [SCHNITZEL, ['anrichten/s01', 'anrichten/s02', 'anrichten/s03'], 'anrichten/s04'],
      [BETE, ['anrichten/s01'], 'anrichten/s02'],
      [RAVIOLO, ['raviolo/s07', 'raviolo/s08', 'raviolo/s09', 'raviolo/s10'], 'raviolo/s11']
    ]) {
      for (const karte of stellen) {
        const karten = wechsle(rid, karte, ohneFeld);
        assert.equal(karten[0], naechster, `${rid} ${karte}`);
        assert.equal(karten.filter((k) => k === naechster).length, 1);
        assert.ok(karten.includes(karte), `${karte} geht nicht verloren`);
      }
    }
  });

  test(`„Timer beenden", ${von}: Die gewollte Lücke bleibt offen`, () => {
    const zeit = kocheBis(GANS, 'jus/s03');
    const r = gericht(GANS);
    f.timerBeenden(r, r.bausteine, `${GANS}/jus/s01`, zeit);
    assert.equal(neuesRezept(ohneFeld), GEAENDERT);
    const { fertig } = stand();
    assert.ok(!fertig.includes(`${GANS}/jus/s01`));
    assert.ok(fertig.includes(`${GANS}/jus/s10`));
  });
}

test('Nur hinter der jetzigen Stelle geändert: keine Meldung, der Vorgang merkt sich die neuen Schritte', () => {
  kocheBis(SCHNITZEL, 'kartoffeln/s02');
  const { bekannt, ...rest } = structuredClone(stand());
  assert.equal(neuesRezept(true), null);
  const { bekannt: neu, ...danach } = stand();
  assert.deepEqual(danach, rest);
  assert.ok(neu.includes(`${SCHNITZEL}/anrichten/s16`) && !bekannt.includes(`${SCHNITZEL}/anrichten/s16`));
});

test('Stufe-2-Vorgang eines Rezepts, zu dem die Tabelle nicht passt: Nichts gilt als neu', () => {
  const zeit = kocheBis(GANS, 'jus/s03');
  const r = gericht(GANS);
  f.timerBeenden(r, r.bausteine, `${GANS}/jus/s01`, zeit);
  delete stand().bekannt;
  const davor = structuredClone(stand().fertig);
  daten.schrittnummern = { [GANS]: ['jus/s02'] };
  u.gleicheRezepteAb();
  assert.equal(u.kochstandMeldung(), null);
  assert.deepEqual(stand().fertig, davor);
});

test('„Rückgängig" nach „Timer beenden" behält die bekannten Schritte', () => {
  const zeit = kocheBis(GANS, 'jus/s03');
  const r = gericht(GANS);
  f.timerBeenden(r, r.bausteine, `${GANS}/jus/s01`, zeit);
  delete stand().bekannt; // Stufe 2
  delete stand().ruecknahme.stand.bekannt;
  u.gleicheRezepteAb();
  f.timerZuruecknehmen(r, r.bausteine, zeit);
  assert.ok(stand().bekannt.includes(`${GANS}/jus/s01`));
  assert.equal(z.kochen[vorgangFuer(r, r.bausteine)], stand());
});
