// Bereitstellen: Vorauswahl, Teile zur Wahl, Zutaten mit Zukauf und Zähler.
import test from 'node:test';
import assert from 'node:assert/strict';
import { probeRezept } from './umgebung.mjs';

const b = await import('../js/modell/bereit.js');
const { daten, setzePortionen, hakeAb } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const { kochAuswahl } = await import('../js/modell/kochen.js');
const plan = await import('../js/modell/plan.js');
const { heute, tagPlus } = await import('../js/helfer.js');

test('Zähler: Zutaten und Geräte je für sich', () => {
  const r = probeRezept('zaehler');
  r.bausteine[0].zutaten = [{ name: 'a' }, { name: 'b' }];
  r.bausteine[0].geraete = ['Sieb'];
  r.bausteine[1].geraete = ['Sieb', 'Topf'];
  const teile = r.bausteine.slice(0, 2);
  const geraete = () => b.geraeteZeilen([{ r, bausteine: teile }]).map((x) => [x.name, !!x.an]);
  assert.deepEqual(geraete(), [['Sieb', false], ['Topf', false]]);
  b.setzeBereit(r, 'jus:0', true);
  b.setzeBereit(r, b.geraetSchluessel('Sieb'), true);
  assert.deepEqual(geraete(), [['Sieb', true], ['Topf', false]]);
  assert.deepEqual(b.bereitStand(r, teile), { fertig: 1, gesamt: 2 });
});

test('Geräte: nur die der gewählten Teile; die Liste des Rezepts gilt nur bei einem einzigen Teil', () => {
  const r = { ...probeRezept('geraete'), geraete: ['Bräter', 'Nudelmaschine'] };
  const [jus, teig] = r.bausteine;
  assert.deepEqual(b.geraeteFuer(r, r.bausteine), [], 'nichts verteilt: keine fremden Geräte');
  jus.geraete = ['Bräter'];
  teig.geraete = [];
  assert.deepEqual(b.geraeteFuer(r, [jus]), ['Bräter']);
  assert.deepEqual(b.geraeteFuer(r, [teig]), []);
  const einTeil = { ...r, bausteine: [teig] };
  assert.deepEqual(b.geraeteFuer(einTeil, [teig]), ['Bräter', 'Nudelmaschine']);
  assert.deepEqual(b.geraeteFuer(einTeil, []), [], 'im Menü nichts gewählt: keine Geräte');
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

test('„Größere Menge" ab der anderthalbfachen, Gefäße ab der doppelten', () => {
  const r = probeRezept('portionen');
  const bei = (n) => { setzePortionen(r, n); return b.groessereMenge([{ r, bausteine: r.bausteine }]).length; };
  assert.equal(bei(2), 0);
  assert.equal(bei(3), 1);
  assert.equal(bei(4), 2);
  assert.equal(bei(1), 0);
  r.ansatz = 6;
  assert.equal(bei(6), 0, 'ein Ansatz ist die einfache Menge');
  assert.equal(bei(7), 2);
});

test('„Größere Menge" nennt den Topf, wenn er nicht reicht und ein gewählter Teil ihn braucht; der Haken bleibt am Gerät', () => {
  const r = { ...probeRezept('druck'), portionen: 4, portionenBis: 6 };
  r.bausteine[0].geraete = ['Schnellkochtopf (6 l)'];
  const [jus, teig] = r.bausteine;
  const bei = (n, teile, ...mehr) => { setzePortionen(r, n); return b.groessereMenge([{ r, bausteine: teile }, ...mehr]); };
  assert.deepEqual(bei(6, [jus]).slice(1), []);
  const satz = 'Dafür braucht es einen Schnellkochtopf mit 8 l. Oder im 6-l-Topf in 2 Durchgängen kochen.';
  assert.deepEqual(bei(8, [jus]).slice(1), [satz], 'statt „Topf- und Pfannengröße prüfen"');
  assert.deepEqual(bei(8, [teig]).slice(1), ['Topf- und Pfannengröße prüfen.']);
  assert.deepEqual(bei(8, [jus], { r: probeRezept('andere'), bausteine: [] }).slice(1), [`druck: ${satz}`]);
  const knapp = { ...r, id: 'knapp', portionenBis: 4 };
  setzePortionen(knapp, 5);
  assert.deepEqual(b.groessereMenge([{ r: knapp, bausteine: [jus] }]), [satz], 'auch unter der anderthalbfachen Menge');
  bei(6, [jus]);
  b.setzeGeraet([{ r, bausteine: [jus] }], b.geraetSchluessel('Schnellkochtopf (6 l)'), true);
  bei(8, [jus]);
  assert.deepEqual(b.geraeteZeilen([{ r, bausteine: [jus] }]), [{ name: 'Schnellkochtopf (8 l)', key: 'geraet:Schnellkochtopf (6 l)', an: true }]);
});

// ---------- Vorauswahl (konzept-verbesserung.md 6.7) ----------

const lange = (r) => { r.bausteine[0].schritte = [{ id: 's01', text: 'Köcheln.', timer: 420, frei: true, waehrend: null }, { id: 's02', text: 'Passieren.', waehrend: null }]; return r; };
const wahl = (r, liste) => { const a = b.bereitAuswahl(r, liste); return [a.fall, a.bausteine.map((x) => x.id)]; };

test('Vorauswahl 1: Heute Fälliges und Überfälliges, von der Teilseite nur dieser Teil', () => {
  const r = geplant('fall1', 3);
  assert.deepEqual(wahl(r), ['heute', ['jus']]);
  z.plan.find((e) => e.rezept === 'fall1').tage = { jus: tagPlus(heute(), -1), teig: heute() };
  assert.deepEqual(wahl(r), ['heute', ['jus', 'teig']]);
  assert.deepEqual(wahl(r, 'teller'), ['gewaehlt', ['teller']]);
});

test('Vorauswahl 2: Der Termin kommt erst, heute ist nichts dran: Nichts ist vorgewählt, jeder Teil nennt seinen Tag', () => {
  const r = geplant('fall2', 6);
  assert.deepEqual(wahl(r), ['spaeter', []]);
  assert.equal(b.heuteErledigt(r), false);
  assert.deepEqual(b.teileZurWahl(r, b.bereitAuswahl(r)).map((x) => [x.vorgewaehlt, x.tag]), [3, 5, 6].map((n) => [false, tagPlus(heute(), n)]));
  const s = geplant('fall2b', 3);
  hakeAb(s, 'jus', true);
  assert.deepEqual([wahl(s), b.heuteErledigt(s)], [['spaeter', []], true]);
});

test('Vorauswahl 3: Ohne Termin alles, was an einem Tag zu schaffen ist; sonst der erste Kochtag, dann der nächste', () => {
  assert.deepEqual(wahl(geplant('fall3', null)), ['alles', ['jus', 'teig', 'teller']]);
  const r = lange(geplant('fall3b', null));
  assert.deepEqual(wahl(r), ['ersterTag', ['jus']]);
  assert.deepEqual([b.bereitAuswahl(r).tage, b.bereitAuswahl(r).nummer], [3, 1]);
  assert.deepEqual(r.bausteine.map((x) => b.kochtagVon(r, x)), [1, 2, 3]);
  plan.inDenPlan('fall3b');
  assert.deepEqual(wahl(r), ['ersterTag', ['jus']], 'im Plan ohne Termin ebenso');
  hakeAb(r, 'jus', true);
  assert.deepEqual(wahl(r), ['alles', ['teig', 'teller']], 'der Rest geht an einem Tag');
});

test('Ein zugekaufter Teil ist eine Zutat des Teils, der ihn braucht: mit Menge, abzuhaken und mitgezählt', () => {
  const r = geplant('zukauf', null);
  r.bausteine[2].zutaten = [{ name: 'Salz' }];
  assert.deepEqual(b.bereitZutaten(r, r.bausteine[2]).map((x) => x.name), ['Salz']);
  r.bausteine[1].zukaufen = { name: 'Nudelteig, frisch', menge: 200, einheit: 'g' };
  setzePortionen(r, 4);
  const teig = b.bereitZutaten(r, r.bausteine[2])[1];
  assert.deepEqual([teig.name, teig.unter, teig.key], ['Nudelteig, frisch', 'zugekauft', 'teller:zukauf-teig']);
  assert.match(teig.menge, /^400\sg$/);
  b.setzeBereit(r, teig.key, true);
  assert.deepEqual(b.bereitStand(r, [r.bausteine[2]]), { fertig: 1, gesamt: 2 });
});
