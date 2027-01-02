// „Zurück" im Kochmodus geht immer genau einen Schritt zurück, gleich, welche Karte vorher angesehen wurde (Sören, 02.01.2027).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const f = await import('../js/modell/kochfolge.js');

const r = JSON.parse(readFileSync(new URL('../../rezepte/fatteh-makdous-syrische-gefuellte-auberginen.json', import.meta.url), 'utf8'));
const bs = r.bausteine;
let um;
function beginne(schritte) {
  Object.assign(z, { kochen: {}, timer: [], plan: [], erledigt: {} });
  daten.rezepte = [r];
  um = 1e12;
  f.beginneFolge(r, bs, um);
  for (let i = 1; i < schritte; i++) f.weiter(r, bs, um += 30000);
}
const nummer = () => Number(f.kochBild(r, bs, um).zaehler.match(/(\d+) von/)[1]);
const zurueck = () => f.zurueckBlaettern(r, bs, um += 5000);

test('Nach „Wieder zu Schritt 7" führt „Zurück" zu Schritt 6, nicht zur zuletzt angesehenen Karte', () => {
  beginne(7);
  for (let i = 0; i < 4; i++) zurueck();
  assert.equal(nummer(), 3);
  f.zurAktuellen(r, bs, um += 5000);
  assert.equal(nummer(), 7);
  zurueck();
  assert.equal(nummer(), 6);
});

test('„Zurück" zählt Schritt für Schritt herunter und endet am ersten', () => {
  beginne(6);
  for (let n = 5; n >= 1; n--) { assert.equal(zurueck(), true); assert.equal(nummer(), n); }
  assert.equal(f.kochBild(r, bs, um).zurueck, false);
  assert.equal(zurueck(), false);
});

test('Nach einem Sprung über den Balken geht „Zurück" von der angesehenen Karte einen Schritt zurück', () => {
  beginne(6);
  const ziel = f.kochBild(r, bs, um).folge.find((e) => e.nummer === 3).key;
  f.ansehen(r, bs, ziel, um += 5000);
  assert.equal(nummer(), 3);
  zurueck();
  assert.equal(nummer(), 2);
  f.zurAktuellen(r, bs, um += 5000);
  zurueck();
  assert.equal(nummer(), 5);
});

test('„Zurück" gleich nach „Weiter" öffnet den Schritt wieder; weiteres „Zurück" blättert nur', () => {
  beginne(5);
  const vor = f.kochBild(r, bs, um);
  f.weiter(r, bs, um += 30000);
  assert.equal(nummer(), 6);
  zurueck();
  const nach = f.kochBild(r, bs, um);
  assert.equal(nach.karte.key, vor.karte.key);
  assert.equal(nach.haupt.art, 'weiter', 'der Schritt ist wieder offen');
  assert.equal(nach.erledigt, vor.erledigt);
  zurueck();
  assert.equal(nummer(), 4);
  assert.equal(f.kochBild(r, bs, um).haupt.art, 'wieder', 'ältere Schritte bleiben erledigt');
  f.zurAktuellen(r, bs, um += 5000);
  f.weiter(r, bs, um += 30000);
  assert.equal(nummer(), 6, '„Weiter" führt wieder zur selben Karte');
});

test('Hat „Weiter" eine Wartezeit gestartet, bleibt sie gestartet', () => {
  beginne(6);
  assert.equal(f.kochBild(r, bs, um).haupt.art, 'starten');
  f.weiter(r, bs, um += 30000);
  const timer = z.timer.length;
  zurueck();
  assert.equal(nummer(), 6);
  assert.equal(f.kochBild(r, bs, um).haupt.art, 'wieder');
  assert.equal(z.timer.length, timer);
});
