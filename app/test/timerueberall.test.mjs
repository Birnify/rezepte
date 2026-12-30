// Alle Rezepte: Jeder getane Schritt mit Dabeibleib-Timer bietet ihn beim Zurückblättern an, und „Weiter" beendet keinen laufenden Timer stumm.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import './umgebung.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const { z } = await import('../js/modell/stand.js');
const f = await import('../js/modell/kochfolge.js');

const MIN = 60000;
const ordner = new URL('../../rezepte/', import.meta.url);
const alle = readdirSync(ordner).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(readFileSync(new URL(n, ordner), 'utf8')));

test('In jedem Rezept: kein Timer fehlt beim Zurückblättern, keiner verschwindet ohne Meldung', () => {
  let geprueft = 0;
  let gemeldet = 0;
  for (const r of alle) {
    Object.assign(z, { kochen: {}, timer: [], plan: [], erledigt: {} });
    daten.rezepte = [r];
    const bs = r.bausteine;
    let um = 1e12;
    f.beginneFolge(r, bs, um);
    for (let i = 0; i < 400; i++) {
      const bild = f.kochBild(r, bs, um);
      if (bild.haupt.art === 'fertig') break;
      const key = bild.karte?.key;
      if (bild.neben.some((n) => n.art === 'timerStarten')) f.starteSchrittTimer(r, bs, key, um);
      const liefen = z.timer.filter((t) => t.ende - um >= MIN);
      if (bild.pause) um = Math.max(um + MIN, Math.min(...z.timer.map((t) => t.ende).filter((x) => x > um)));
      assert.ok(f.weiter(r, bs, um) || bild.pause, `${r.id}: hängt an ${key}`);
      const weg = bild.pause ? [] : liefen.filter((t) => !z.timer.some((x) => x.id === t.id));
      if (weg.length) {
        gemeldet++;
        const neu = f.kochBild(r, bs, um);
        assert.match((neu.karte ?? neu.pause).wechsel?.titel ?? '', /^Timer .* beendet$/, `${r.id}: ${weg[0].id} verschwindet stumm`);
      }
      const getan = Object.values(z.kochen)[0].fertig;
      for (const b of bs) for (const s of b.schritte.filter((x) => x.timer && x.frei === false)) {
        const id = `${r.id}/${b.id}/${s.id}`;
        if (!getan.includes(id) || z.timer.some((t) => t.id === id)) continue;
        const stand = structuredClone(z.kochen);
        f.ansehen(r, bs, id, um);
        assert.ok(f.kochBild(r, bs, um).neben.some((n) => n.art === 'timerStarten'), `${id}: kein Timer beim Zurückblättern`);
        z.kochen = stand;
        geprueft++;
      }
    }
  }
  assert.ok(alle.length > 100 && geprueft > 100 && gemeldet > 0, `${alle.length} Rezepte, ${geprueft} Karten, ${gemeldet} Meldungen`);
  console.log(`${alle.length} Rezepte, ${geprueft} Karten, ${gemeldet} Meldungen`);
});
