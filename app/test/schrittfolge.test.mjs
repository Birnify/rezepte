// Alle Rezepte mit mehreren Teilen, mit verschieden langen Wartezeiten durchgespielt: Was zusammengehört, bleibt zusammen (Regel 10),
// und jeder Schritt kommt genau einmal dran. Die Regeln selbst prüft kochfolge.test.mjs an Kunstrezepten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const { neueTeile, vorausberechnung } = await import('../js/modell/kochfolge.js');
const { istFrei } = await import('../js/modell/kochteil.js');

const ORDNER = new URL('../../rezepte/', import.meta.url);
const alle = readdirSync(ORDNER).map((d) => JSON.parse(readFileSync(new URL(d, ORDNER), 'utf8'))).filter((r) => !r.archiviert && r.bausteine.length > 1);
const LAEUFE = 12;

/** Dasselbe Rezept, jede Wartezeit halb bis doppelt so lang; `lauf` 0: wie im Rezept. */
function verzogen(r, lauf) {
  let saat = lauf * 7919 + r.id.length;
  const zufall = () => { saat = (saat * 48271) % 2147483647; return saat / 2147483647; };
  const kopie = structuredClone(r);
  if (lauf) for (const s of kopie.bausteine.flatMap((b) => b.schritte)) if (s.timer) s.timer = Math.max(1, Math.round(s.timer * (0.5 + 1.5 * zufall())));
  return kopie;
}

/** Die Schritte in der Reihenfolge, in der sie drankommen, jeder einmal; `gesperrt`: Schritte, die auf den Ofen warten mussten. */
function ablauf(r) {
  daten.rezepte = [r];
  const { eintraege, sperren } = vorausberechnung(neueTeile(r, r.bausteine), null, {}, 1e12);
  const getan = eintraege.filter((e) => !e.nachsehen && !e.wieder);
  return { getan, gesperrt: new Set(sperren.map((x) => x.schritt.key)) };
}

test('Zusammengehöriges trennt in keinem Rezept etwas anderes als ein Handgriff an Garendem', () => {
  const getrennt = [];
  for (const r of alle) {
    for (let lauf = 0; lauf < LAEUFE; lauf += 1) {
      const { getan, gesperrt } = ablauf(verzogen(r, lauf));
      const keys = getan.map((e) => e.schritt.key);
      const soll = r.bausteine.flatMap((b) => b.schritte).length;
      assert.equal(new Set(keys).size, soll, `${r.id}: jeder Schritt kommt dran`);
      assert.equal(keys.length, soll, `${r.id}: jeder nur einmal`);
      for (const [i, { schritt: s }] of getan.entries()) {
        const teil = getan.map((e) => e.schritt).filter((x) => x.teil === s.teil);
        const davor = teil[teil.indexOf(s) - 1];
        if (!davor || gesperrt.has(s.key) || !(s.direkt || (istFrei(s) && !istFrei(davor)))) continue;
        // Läuft im selben Teil noch eine frühere Wartezeit („in den heißen Ofen“), muss auch dieser Schritt warten.
        const laeuft = getan.slice(0, keys.indexOf(davor.key)).some((e) => e.schritt.teil === s.teil && e.wartetBis > getan[keys.indexOf(davor.key)].bis);
        // Ebenso, wenn der davor in eine Wartezeit gelegt ist, die dieser noch abwarten muss.
        if (!s.direkt && (laeuft || (davor.waehrend && s.waehrend !== davor.waehrend))) continue;
        const dazwischen = getan.slice(keys.indexOf(davor.key) + 1, i).map((e) => e.schritt);
        // Erlaubt ist nur, was in seinem Teil auf eine Wartezeit folgt und nicht lange bindet (im Rezept bis 6, hier bis doppelt so viele Minuten).
        const falsch = dazwischen.filter((x) => {
          const seine = getan.map((e) => e.schritt).filter((y) => y.teil === x.teil);
          return !s.direkt || !istFrei(seine[seine.indexOf(x) - 1] ?? {}) || (x.timer > 12 && !istFrei(x));
        });
        if (falsch.length || dazwischen.length > 2) getrennt.push(`${davor.key} → ${s.key} (Lauf ${lauf}): ${dazwischen.map((x) => x.key).join(', ')}`);
      }
    }
  }
  assert.deepEqual(getrennt, []);
});
