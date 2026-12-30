// Das Blatt von unten als eigener Verlaufseintrag.
import test from 'node:test';
import assert from 'node:assert/strict';
import './umgebung.mjs';
import { baueVerlauf } from './verlauf.mjs';

const verlauf = baueVerlauf('#/plan');
history.replaceState({ i: 0 }, '');
const b = await import('../js/kern/blatt.js');

test('öffnen legt einen Eintrag an, wechseln keinen weiteren', () => {
  b.oeffneBlatt({ art: 'a' });
  b.oeffneBlatt({ art: 'b' });
  assert.equal(verlauf.anzahl(), 2);
  assert.equal(history.state.blatt, true);
  assert.equal(location.hash, '#/plan');
  assert.equal(b.offenesBlatt().art, 'b');
});

test('schließen nimmt den Eintrag weg; `danach` läuft erst, wenn der Verlauf zurück ist', () => {
  let lief = 0;
  b.schliesseBlatt(() => lief++);
  assert.equal(b.offenesBlatt(), null);
  assert.equal(verlauf.stelle(), 0);
  assert.equal(lief, 0);
  assert.equal(b.verlaufGeaendert(), false);
  assert.equal(lief, 1);
  b.schliesseBlatt(() => lief++);
  assert.equal(lief, 2, 'ohne offenes Blatt sofort');
});

test('Zurück-Wischen schließt das Blatt und verlangt ein Neuzeichnen', () => {
  b.oeffneBlatt({ art: 'c' });
  history.back();
  assert.equal(b.verlaufGeaendert(), true);
  assert.equal(b.offenesBlatt(), null);
  assert.equal(b.verlaufGeaendert(), false);
});

test('Schließen ohne Wahl geht erst im Blatt zurück, beim Wischen bleibt der Verlaufseintrag; dann sagt es Bescheid', () => {
  for (const wischen of [false, true]) {
    let tief = 1;
    let verlassen = 0;
    const stelle = verlauf.stelle();
    b.oeffneBlatt({ art: 'tief', zurueck: () => tief-- > 0, verlassen: () => verlassen++ });
    const zu = () => { if (wischen) { history.back(); return b.verlaufGeaendert(); } b.verlasseBlatt(); return true; };
    assert.equal(zu(), true);
    assert.deepEqual([b.offenesBlatt()?.art, verlauf.stelle(), history.state.blatt, verlassen], ['tief', stelle + 1, true, 0]);
    assert.equal(zu(), true);
    assert.deepEqual([b.offenesBlatt(), verlauf.stelle(), verlassen], [null, stelle, 1]);
    b.verlaufGeaendert();
  }
});

test('Seitenwechsel verwirft das Blatt, ohne den Verlauf zu bewegen', () => {
  b.oeffneBlatt({ art: 'd' });
  const stelle = verlauf.stelle();
  b.verwerfeBlatt();
  assert.equal(b.offenesBlatt(), null);
  assert.equal(verlauf.stelle(), stelle);
});
