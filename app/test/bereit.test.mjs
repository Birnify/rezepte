// Bereitstellen: Teile zur Wahl, Zähler und die Portionszeile.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept } from './umgebung.mjs';

const b = await import('../js/modell/bereit.js');
const { daten, setzePortionen, portionenHinweis, hakeAb } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const { kochAuswahl } = await import('../js/modell/kochen.js');
const plan = await import('../js/modell/plan.js');
const { heute, tagPlus } = await import('../js/helfer.js');

test('Zähler: Zutaten und Geräte zusammen; der Stand am Telefon zählt nur Zutaten', () => {
  const r = probeRezept('zaehler');
  r.bausteine[0].zutaten = [{ name: 'a' }, { name: 'b' }];
  r.bausteine[0].geraete = ['Sieb'];
  r.bausteine[1].geraete = ['Sieb', 'Topf'];
  const teile = r.bausteine.slice(0, 2);
  assert.deepEqual(b.bereitZaehler(r, teile), { fertig: 0, gesamt: 4 });
  b.setzeBereit(r, 'jus:0', true);
  b.setzeBereit(r, b.geraetSchluessel('Sieb'), true);
  assert.deepEqual(b.bereitZaehler(r, teile), { fertig: 2, gesamt: 4 });
  assert.deepEqual(b.bereitStand(r, teile), { fertig: 1, gesamt: 2 });
});

/** Essen in `inTagen` Tagen; der Teller braucht Jus und Teig. */
function geplant(id, inTagen) {
  const r = probeRezept(id);
  r.bausteine[2].braucht = ['jus', 'teig'];
  daten.rezepte.push(r);
  if (inTagen != null) plan.setzeTermin([id], tagPlus(heute(), inTagen), '19:00');
  return r;
}
const vorgewaehlt = (r, liste) => b.teileZurWahl(r, kochAuswahl(r, liste)).filter((t) => t.vorgewaehlt).map((t) => t.b.id);

test('Teile zur Wahl: vorgewählt ist, was heute dran ist; Späteres nennt seinen Tag', () => {
  assert.deepEqual(vorgewaehlt(geplant('ohne', null)), ['jus', 'teig', 'teller'], 'nicht im Plan: alles');
  const r = geplant('spaeter', 3);
  assert.deepEqual(vorgewaehlt(r), ['jus']);
  const teile = b.teileZurWahl(r, kochAuswahl(r));
  assert.deepEqual(teile.map((t) => t.tag), [null, tagPlus(heute(), 2), tagPlus(heute(), 3)]);
  hakeAb(r, 'jus', true);
  assert.equal(b.teileZurWahl(r, kochAuswahl(r, 'teig'))[0].erledigt, true);
});

test('Teile zur Wahl: mit `braucht` nur, wenn das Gebrauchte erledigt, gekauft oder mitgewählt ist', () => {
  const r = geplant('braucht', 0);
  assert.deepEqual(vorgewaehlt(r), ['jus', 'teig', 'teller']);
  z.plan.find((e) => e.rezept === 'braucht').tage = { teig: tagPlus(heute(), 1) };
  assert.deepEqual(vorgewaehlt(r), ['jus'], 'der Teig kommt erst morgen');
  assert.deepEqual(vorgewaehlt(r, 'teller'), ['teller'], 'ausdrücklich gewählt bleibt');
  hakeAb(r, 'teig', true);
  assert.deepEqual(vorgewaehlt(r), ['jus', 'teller']);
  hakeAb(r, 'teig', false);
  r.bausteine[1].zukaufen = { name: 'Teig' };
  assert.deepEqual(vorgewaehlt(r), ['jus', 'teller']);
});

test('Portionszeile nur bei anderer Zahl; „Größere Menge" ab der anderthalbfachen, Gefäße ab der doppelten', () => {
  const r = probeRezept('portionen');
  const bei = (n) => { setzePortionen(r, n); return [portionenHinweis(r), b.groessereMenge(r).length]; };
  assert.deepEqual(bei(2), ['', 0]);
  assert.deepEqual(bei(3), ['für 3 Portionen', 1]);
  assert.deepEqual(bei(4), ['für 4 Portionen', 2]);
  assert.deepEqual(bei(1), ['für 1 Portion', 0]);
  r.ansatz = 6;
  assert.deepEqual(bei(6), ['für 6 Portionen', 0], 'ein Ansatz ist die einfache Menge');
  assert.deepEqual(bei(7), ['für 7 Portionen', 2]);
});
