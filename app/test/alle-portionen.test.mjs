// Alle Rezepte bei den üblichen Portionszahlen: Kein sichtbarer Text zeigt Klammern oder kaputte Zahlen, kein Satz wird zu lang.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import './umgebung.mjs';

const { mengeText, zutatMenge } = await import('../js/helfer.js');
const { daten, faktor, ansatzHinweis, setzePortionen } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const { kochSchritte } = await import('../js/modell/kochen.js');
const { leererVorgang } = await import('../js/modell/vorgang.js');
const { kochBild } = await import('../js/modell/kochfolge.js');
const { timerBis, nachsehZeilen, schrittSatz, hinweisZeile, fertigZeile } = await import('../js/modell/schrittangaben.js');

const ORDNER = new URL('../../rezepte/', import.meta.url);
const alle = readdirSync(ORDNER).map((d) => JSON.parse(readFileSync(new URL(d, ORDNER), 'utf8')));
for (const s of alle.flatMap((r) => r.bausteine).flatMap((b) => b.schritte)) { const bis = timerBis(s); if (bis) s.timerBis = bis; }
daten.rezepte = alle;

const KAPUTT = /[{}]|undefined|NaN|null|Infinity|(?<![\d,.:–-])0 (g|kg|ml|l|EL|TL|Prise|Stück)(?!\p{L})/u;
const PAARIG = (text) => text.split('**').length % 2 === 1;

/** Alles, was zu einem Rezept zu lesen ist: [Ort, Text]. */
function* texte(r) {
  const f = faktor(r);
  yield ['Regler', ansatzHinweis(r)];
  for (const b of r.bausteine) {
    for (const x of b.zutaten) yield [`${b.id}, ${x.name}`, `${mengeText(zutatMenge(x, f), x.einheit)} ${x.name} ${x.vorbereitung ?? ''}`];
    for (const s of b.schritte) {
      for (const text of [schrittSatz(r, b, s), hinweisZeile(r, b, s), fertigZeile(r, b, s), ...nachsehZeilen(r, b, s)]) if (text) yield [`${b.id}/${s.id}`, text];
    }
  }
  // Die Kochkarte jedes Schritts samt Pause, Ablauf und Timern.
  const schritte = kochSchritte(r, r.bausteine);
  for (const [i, s] of schritte.entries()) {
    z.timer = [];
    z.kochen = { [`${r.id}~x`]: { ...leererVorgang(r, r.bausteine), fertig: schritte.slice(0, i).map((x) => x.key), jetzt: s.key, vorher: s.teil } };
    const { karte } = kochBild(r, r.bausteine, 1e9);
    yield [s.key, [karte.satz, ...karte.hinweise, ...karte.zutaten.map((x) => `${x.text} ${x.name}`), karte.wechsel?.titel ?? '', karte.wechsel?.grund ?? ''].join('\n')];
  }
}

test('Alle Rezepte bei 1, 2, 3, 4, 6, 8 und 12 Portionen: keine Klammern, keine Menge 0, kein „undefined"', () => {
  const schlecht = [];
  let n = 0;
  for (const r of alle) for (const p of [1, 2, 3, 4, 6, 8, 12]) {
    setzePortionen(r, p);
    for (const [ort, text] of texte(r)) {
      n++;
      if (KAPUTT.test(text) || !PAARIG(text)) schlecht.push(`${r.id}, ${p} Portionen, ${ort}: ${text}`);
    }
    for (const b of r.bausteine) for (const x of b.zutaten) {
      const m = zutatMenge(x, faktor(r));
      if (m !== null && !(m > 0)) schlecht.push(`${r.id}, ${p}: ${x.name} ${m}`);
    }
  }
  assert.deepEqual(schlecht, []);
  assert.ok(alle.length >= 111 && n > 20000, `${alle.length} Rezepte, ${n} Texte`);
});

test('Auch umgerechnet hat kein Satz mehr als 160 Zeichen', () => {
  const lang = [];
  for (const r of alle) for (const p of [1, 2, 3, 4, 6, 8, 12]) {
    setzePortionen(r, p);
    for (const b of r.bausteine) for (const s of b.schritte) {
      const { length } = schrittSatz(r, b, s).replaceAll('**', '');
      if (length > 160) lang.push(`${r.id} ${b.id}/${s.id}, ${p} Portionen: ${length}`);
    }
  }
  assert.deepEqual(lang, []);
});

test('Kein Rezept braucht noch den Zusatz „(für n Portionen)"', () => {
  for (const r of alle) for (const b of r.bausteine) for (const s of b.schritte) {
    setzePortionen(r, r.portionen * 2);
    assert.doesNotMatch(schrittSatz(r, b, s), /\(für \d/, `${r.id} ${b.id}/${s.id}`);
  }
});
