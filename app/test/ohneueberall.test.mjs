// Zufallslauf über alle Rezepte und einige Menüs: Wartezeiten mit und ohne Timer, Timer weggewischt, alles einmal zurückgenommen.
// Nichts hängt, jeder Schritt ist am Ende einmal getan, eine Wartezeit ohne Timer läutet nie und steht in keiner Uhr.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const kochen = await import('../js/modell/kochen.js');
const { vorgang } = await import('../js/modell/vorgang.js');
const { menueVon } = await import('../js/modell/plan.js');
const { istVorgang } = await import('../js/modell/stand.js');
const f = await import('../js/modell/kochfolge.js');
const t = await import('../js/modell/timer.js');
const a = await import('../js/modell/abschluss.js');

const MIN = 60000;
const ordner = new URL('../../rezepte/', import.meta.url);
const alle = readdirSync(ordner).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(readFileSync(new URL(n, ordner), 'utf8')));
const heute = new Date(); heute.setHours(9, 0, 0, 0);
const START = heute.getTime();
const TAG = `${heute.getFullYear()}-${String(heute.getMonth() + 1).padStart(2, '0')}-${String(heute.getDate()).padStart(2, '0')}`;

function wuerfel(saat) {
  let x = saat;
  return () => { x = (x * 48271) % 2147483647; return x / 2147483647; };
}
const stand = () => structuredClone({ kochen: z.kochen, timer: z.timer.toSorted((x, y) => x.id.localeCompare(y.id)), ofen: z.ofen });
/** `um` ist die letzte Handlung; auch „Rückgängig" ist eine. */
const ohneUm = (x) => { for (const s of Object.values(x.kochen)) { delete s.um; delete s.ruecknahme; } return x; };

function koche(id, zufall, zahl) {
  const { r, bausteine } = vorgang(id);
  let um = START;
  f.beginneFolge(r, bausteine, um);
  const tu = (name, ...x) => assert.ok(f[name](r, bausteine, ...x, um), `${id}: ${name} geht nicht`);
  for (let i = 0; i < 1500; i += 1) {
    const b = f.kochBild(r, bausteine, um);
    const wo = `${id}, ${b.karte?.key ?? 'Pause'}`;
    assert.ok(istVorgang(z.kochen[id]), wo);
    const still = z.timer.filter((x) => x.ohne).map((x) => x.id);
    assert.ok([...b.leisten, ...b.kapseln, ...t.timerListe()].every((x) => !still.includes(x.id)), `${wo}: eine Uhr`);
    if (still.length === z.timer.length) assert.deepEqual([t.laeutet(um), t.sollWachBleiben(false, um), b.timerZeile], [false, false, null], wo);
    if (b.pause && !b.pause.bereit && b.pause.uhrBis == null && !b.pause.anrichten && !/ gegen /.test(b.pause.satz)) assert.doesNotMatch(b.pause.satz, /\d:\d\d/, wo);
    for (const x of b.ablauf.wartet) if (x.timer.ohne) assert.deepEqual([x.timer.zeit, x.timer.abgelaufen, x.timer.tonAus], [null, false, false], wo);
    const beenden = b.pause && [b.haupt, ...b.neben].some((x) => x.art === 'fertig');
    for (const x of beenden ? b.pause.laeuft.filter((w) => w.ohne) : []) {
      assert.ok(!x.schritt.geraet && x.schritt.timer >= 30, wo);
      assert.doesNotMatch(x.satz.replaceAll('**', ''), /Stufe|Ring \d|heiz|koch|köchel|schmor|dämpf|back|gar(en|t)\b|Druck/i, wo);
    }
    if (b.haupt.art === 'fertig' && b.haupt.dunkel) return { b, r, bausteine, um };

    if (z.timer.length && zufall() < 0.15) {
      const x = z.timer[Math.floor(zufall() * z.timer.length)];
      if (!x.ohne) {
        const vorher = stand();
        const { rueckgaengig } = a.nimmTimerWeg(x.id, um);
        const nachher = f.kochBild(r, bausteine, um);
        if (b.karte) assert.equal(nachher.karte?.key, b.karte.key, `${wo}: Wegwischen von ${x.id} wechselt die Karte`);
        if (nachher.pause) assert.ok(!nachher.pause.bereit || b.pause.bereit, `${wo}: Die Pause geht nicht weiter`);
        zahl.weg += 1;
        const danach = stand();
        assert.ok(rueckgaengig(), wo);
        assert.deepEqual(stand(), vorher, `${wo}: Wegwischen von ${x.id}, Rückgängig nicht genau`);
        if (zufall() < 0.5) Object.assign(z, danach);
        continue;
      }
    }
    if (b.haupt.art === 'starten') {
      assert.ok(b.neben.some((x) => x.art === 'ohneTimer'), `${wo}: kein „Ohne Timer weiter"`);
      if (zufall() < 0.6) {
        const vorher = ohneUm(stand());
        tu('ohneTimer');
        zahl.ohne += 1;
        const { wechsel } = f.kochBild(r, bausteine, um).karte ?? f.kochBild(r, bausteine, um).pause;
        assert.ok(wechsel?.rueckgaengig, `${wo}: kein „Rückgängig"`);
        if (zufall() < 0.3) {
          tu('zuruecknehmen');
          assert.deepEqual(ohneUm(stand()), vorher, `${wo}: Rückgängig nicht genau`);
          tu('ohneTimer');
        }
      } else tu('weiter');
    } else if (b.pause && !b.pause.bereit) {
      if (zufall() < 0.1) tu('schonWeiter');
      else {
        assert.ok(b.pause.weiterUm > um || b.pause.nurNochWarten, `${wo}: hängt`);
        um = Math.max(b.pause.weiterUm ?? 0, um + 1000);
      }
      continue;
    } else {
      if (b.neben.some((x) => x.art === 'timerStarten') && zufall() < 0.7) f.starteSchrittTimer(r, bausteine, b.karte.key, um);
      um += zufall() * 6 * MIN;
      tu('weiter');
    }
  }
  return assert.fail(`${id}: hängt`);
}

function pruefe({ b, r, bausteine, um }) {
  const [s] = Object.values(z.kochen);
  assert.equal(new Set(s.fertig).size, s.fertig.length, `${r.id}: ein Schritt zweimal`);
  const fehlt = bausteine.flatMap((x) => x.schritte).length - s.fertig.filter((key) => !key.startsWith('gang/')).length;
  // Wer in der Pause vorgeht, hat vor der letzten Gang-Karte manchmal schon alles getan.
  assert.ok(fehlt === (b.karte?.nachsehen || b.art === 'gang' ? 0 : 1), `${r.id}: ${fehlt} Schritte fehlen am Ende bei ${b.art} ${b.karte?.key}`);
  a.fertigGekocht(r, bausteine, um);
  assert.deepEqual(z.kochen, {});
}

const leer = () => Object.assign(z, { kochen: {}, timer: [], plan: [], erledigt: {}, bereit: {}, portionen: {}, auslaufend: {}, ofen: {} });

test('Alle Rezepte einzeln', () => {
  const zahl = { weg: 0, ohne: 0 };
  alle.forEach((r, i) => {
    leer();
    daten.rezepte = [r];
    pruefe(koche(kochen.kocheTeile(r, r.bausteine, START), wuerfel(7919 * (i + 1)), zahl));
  });
  assert.ok(zahl.weg > 50 && zahl.ohne > 200, JSON.stringify(zahl));
});

test('Menüs aus zwei und drei Gerichten', () => {
  const zahl = { weg: 0, ohne: 0 };
  const je = (kategorie) => alle.filter((r) => r.kategorie === kategorie);
  const [vor, haupt, nach] = ['Vorspeise', 'Hauptspeise', 'Dessert'].map(je);
  for (let i = 0; i < 12; i += 1) {
    leer();
    const gerichte = [i % 3 && vor[(i * 5) % vor.length], haupt[(i * 7) % haupt.length], nach[(i * 3) % nach.length]].filter(Boolean);
    daten.rezepte = gerichte;
    z.plan = gerichte.map((r) => ({ rezept: r.id, datum: TAG, zeit: '19:00', tage: {} }));
    const menue = menueVon(gerichte[0]);
    pruefe(koche(kochen.kocheTeile(menue, menue.bausteine, START), wuerfel(104729 * (i + 1)), zahl));
  }
  assert.ok(zahl.weg > 10 && zahl.ohne > 30, JSON.stringify(zahl));
});
