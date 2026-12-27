// Zutaten je Schritt und umgerechnete Mengen im Satz.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import './umgebung.mjs';

const { zutatenImSchritt, satzUmgerechnet } = await import('../js/modell/schrittzutaten.js');

const ordner = new URL('../../rezepte/', import.meta.url);
const lies = (datei) => JSON.parse(readFileSync(new URL(datei, ordner), 'utf8'));
const teil = (...zutaten) => ({ zutaten: zutaten.map(([menge, einheit, name, skalierung]) => ({ menge, einheit, name, skalierung })) });
const um = (text, b, faktor = 2) => satzUmgerechnet(text, b, faktor, 2);
const zeilen = (text, b, faktor = 1) => zutatenImSchritt({ text }, b, faktor).map((x) => `${x.text}|${x.name}`);

test('Faktor 1 lässt den Text unverändert', () => {
  const t = '**20 g** Butter und **120 ml** Irgendwas.';
  assert.equal(satzUmgerechnet(t, teil([30, 'g', 'Butter']), 1, 2), t);
});

test('Zahl, Einheit, Zutat wird umgerechnet, auch gebeugt und mit Beiwort', () => {
  const b = teil([2, 'Zweige', 'Thymian'], [2, 'Zehen', 'Knoblauch'], [20, 'g', 'Steinpilze, getrocknet'], [1.2, 'l', 'Wasser, kalt']);
  assert.equal(um('**2 Zweige** Thymian zugeben.', b), '**4 Zweige** Thymian zugeben.');
  assert.equal(um('**2 Zehen** Knoblauch andrücken.', b), '**4 Zehen** Knoblauch andrücken.');
  assert.equal(um('**20 g** getrocknete Steinpilze und **1,2 l** kaltes Wasser.', b), '**40 g** getrocknete Steinpilze und **2,4 l** kaltes Wasser.');
  assert.equal(um('**2 Zweige** Thymian zugeben.', b, 0.5), '**1 Zweig** Thymian zugeben.');
});

test('die Menge im Satz geht vor der Menge der Liste', () => {
  const b = teil([30, 'g', 'Butter']);
  assert.equal(um('**20 g** Butter aufschäumen.', b), '**40 g** Butter aufschäumen.');
  assert.deepEqual(zutatenImSchritt({ text: '**20 g** Butter aufschäumen.' }, b, 2),
    [{ name: 'Butter', menge: 40, einheit: 'g', text: '40 g' }]);
});

test('gleichnamige Zutaten: das Beiwort oder die Menge entscheidet', () => {
  const b = teil([30, 'g', 'Butter, kalt, gewürfelt'], [20, 'g', 'Butter']);
  assert.deepEqual(zeilen('**30 g** kalte Butter einschwenken.', b), ['30 g|Butter, kalt, gewürfelt']);
  assert.deepEqual(zeilen('**20 g** Butter aufschäumen.', b), ['20 g|Butter']);
  assert.deepEqual(zeilen('Die Butter schmelzen.', b), ['|Butter'], 'offen, welche: der gemeinsame Name ohne Menge');
});

test('gleichnamige Zutaten, eine ohne Menge: Die Hauptzutat fehlt nie', () => {
  const b = teil([250, 'g', 'Mehl'], [null, null, 'Mehl, für die Arbeitsfläche'], [2, 'EL', 'Sojasauce, hell'], [1, 'EL', 'Sojasauce, dunkel']);
  assert.deepEqual(zeilen('Mehl und Hefe vermengen.', b), ['|Mehl']);
  assert.deepEqual(zeilen('Mit dem übrigen Mehl bestäuben.', b), ['Rest|Mehl']);
  assert.deepEqual(zeilen('Mehl sieben, Mehl einrühren.', b), ['|Mehl'], 'nur einmal');
  assert.deepEqual(zeilen('Mit heller und dunkler Sojasauce mischen.', b), ['|Sojasauce']);
  const zwei = teil([25, 'g', 'Butter'], [30, 'g', 'Butter, kalt']);
  assert.deepEqual(zeilen('**10 g** Butter schmelzen.', zwei), ['10 g|Butter'], 'die Menge steht im Satz');
  assert.deepEqual(zeilen('**10 g** Butter schmelzen.', zwei, 2), ['20 g|Butter']);
  assert.deepEqual(zeilen('**25 g** Butter schmelzen, Butter bräunen.', zwei), ['25 g|Butter'], 'eindeutig geht vor');
  assert.deepEqual(zeilen('Den Fond angießen.', teil([1, 'l', 'Kalbsfond'], [1, 'l', 'Fischfond'])), [], 'verschiedene Zutaten: nichts raten');
});

test('gleichnamige Zutaten: was frühere Schritte verbraucht haben, zählt nicht mehr', () => {
  const b = teil([25, 'g', 'Butter'], [30, 'g', 'Butter, kalt'], [20, 'g', 'Butter'], [5, 'g', 'Salz'], [null, null, 'Salz']);
  b.schritte = ['**25 g** Butter schmelzen.', '**30 g** kalte Butter einschwenken.', 'Mit der Butter überglänzen.',
    '**20 g** Butter aufschäumen.', 'Noch einmal Butter zugeben.', '**5 g** Salz lösen.', 'Mit Salz abschmecken.']
    .map((text, i) => ({ id: `s0${i + 1}`, text }));
  const karte = (i, faktor = 1) => zutatenImSchritt({ ...b.schritte[i] }, b, faktor).map((x) => `${x.text}|${x.name}`);
  assert.deepEqual(karte(0), ['25 g|Butter']);
  assert.deepEqual(karte(1, 2), ['60 g|Butter, kalt'], 'auch umgerechnet');
  assert.deepEqual(karte(2), ['20 g|Butter'], 'nur die letzte ist noch da');
  assert.deepEqual(karte(4), ['|Butter'], 'alle verbraucht: nur der Name');
  assert.deepEqual(karte(6), ['|Salz'], 'ohne Menge ist nie verbraucht');
});

test('Zeiten, Stufe, Ring, Temperatur, Maße und Portionen bleiben', () => {
  const b = teil([3, 'g', 'Salz']);
  for (const t of ['**45 Minuten** auf **Stufe 5** halten.', 'Sauce bei **50–58 °C**, nie über **60 °C**.',
    'Butter in **4–5** Portionen einmontieren.', 'In **3 cm** dicke Stücke schneiden.', 'Auf Stufe **3** und Ring **2**.',
    '**2 Minuten 45 Sekunden** garen.', 'In **10 Scheiben** schneiden und in die Form legen.']) assert.equal(um(t, b), t);
});

test('Angaben je Stück bleiben', () => {
  const b = teil([2, 'Scheiben', 'Speck'], [2, null, 'Gewürzgurken'], [10, 'g', 'Salz'], [40, 'g', 'Nussbutter'], [1, 'TL', 'Zitronensaft']);
  for (const t of ['Je Roulade **1 Scheibe** Speck und **1** Gewürzgurke auflegen.', 'Darauf je **1 Scheibe** Speck.',
    'Wasser mit **10 g** Salz pro Liter aufkochen.', 'Je **40 g** Nussbutter **1 TL** Zitronensaft einrühren.']) assert.equal(um(t, b), t);
  assert.deepEqual(zeilen('Darauf je **1 Scheibe** Speck.', b, 2), ['je 1 Scheibe|Speck']);
  assert.deepEqual(zeilen('Wasser mit **10 g** Salz pro Liter.', b, 2), ['10 g pro Liter|Salz']);
});

test('„fest" bleibt, „ganz" wird aufgerundet, Bereiche werden an beiden Enden gerechnet', () => {
  const b = teil([1, null, 'Lorbeerblatt', 'fest'], [1, null, 'Ei', 'ganz'], [2, 'EL', 'Milch']);
  assert.equal(um('**1** Lorbeerblatt zugeben.', b), '**1** Lorbeerblatt zugeben.');
  assert.equal(um('**1 Ei** unterrühren.', b, 1.5), '**2 Eier** unterrühren.');
  assert.equal(um('**1–2 EL** Milch untermischen.', b), '**2–4 EL** Milch untermischen.');
});

test('eine Menge ohne Zutat bekommt den Zusatz, andere Zahlen nicht', () => {
  const b = teil([150, 'ml', 'Rotwein']);
  assert.equal(um('Auf ca. **120 ml** einkochen.', b), 'Auf ca. **120 ml** (für 2 Portionen) einkochen.');
  assert.equal(um('**5–6 Mal** wiederholen, **4 Quadrate** schneiden.', b), '**5–6 Mal** wiederholen, **4 Quadrate** schneiden.');
});

test('eine blanke Zahl ist nie eine gewogene Menge', () => {
  assert.equal(um('**4** Butterwürfel formen.', teil([200, 'g', 'Butter'])), '**4** Butterwürfel formen.');
});

test('Teilmengen ohne Zahl', () => {
  const b = teil([30, 'g', 'Butter'], [50, 'g', 'Pinienkerne'], [400, 'ml', 'Milch'], [6, 'g', 'Salz, fein']);
  assert.deepEqual(zeilen('Die übrige Butter einrühren.', b), ['Rest|Butter']);
  assert.deepEqual(zeilen('**Die Hälfte** der Pinienkerne untermischen.', b), ['die Hälfte|Pinienkerne']);
  assert.deepEqual(zeilen('Ein Drittel der heißen Milch einrühren.', b), ['ein Drittel|Milch']);
  assert.deepEqual(zeilen('Mit etwas Butter bepinseln.', b), ['|Butter']);
  assert.deepEqual(zeilen('Mit der Hälfte der **3 g** Salz würzen.', b, 2), ['die Hälfte|Salz, fein']);
});

test('Zutaten in Satzreihenfolge; Verben und Teilwörter zählen nicht', () => {
  const b = teil([150, 'ml', 'Tawny Port'], [200, 'ml', 'Rotwein, trocken'], [3, 'g', 'Salz'], [1, null, 'Ei'], [100, 'ml', 'Kalbsfond']);
  assert.deepEqual(zeilen('Mit Port und Rotwein ablöschen.', b), ['150 ml|Tawny Port', '200 ml|Rotwein, trocken']);
  assert.deepEqual(zeilen('Erst danach salzen und ein wenig warten.', b), []);
  assert.deepEqual(zeilen('Den Fond angießen.', b), ['100 ml|Kalbsfond']);
});

test('echtes Rezept: Jus der Eigelb-Raviolo', () => {
  const jus = lies('eigelb-raviolo.json').bausteine.find((x) => x.id === 'jus');
  const s = jus.schritte.find((x) => x.text.includes('Steinpilze'));
  assert.deepEqual(zutatenImSchritt(s, jus, 2).map((x) => x.text), ['40 g', '30 ml', '4 Zweige', '2', '2,4 l']);
});

const fest = (text) => [...text.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1])
  .filter((x) => /Minute|Stunde|Sekunde|Stufe|Ring|°|\bcm\b|\bmm\b/.test(x));

test('alle Rezepte: keine Ausnahme, Zeiten, Stufen und Temperaturen bleiben', () => {
  let geprueft = 0;
  for (const datei of readdirSync(ordner).filter((d) => d.endsWith('.json'))) {
    const r = lies(datei);
    for (const b of r.bausteine ?? []) {
      for (const s of b.schritte) {
        for (const faktor of [0.5, 2]) {
          const neu = satzUmgerechnet(s.text, b, faktor, r.portionen);
          assert.deepEqual(fest(neu), fest(s.text), `${datei}: ${s.text}`);
          assert.equal(neu.split('**').length, s.text.split('**').length, datei);
          zutatenImSchritt(s, b, faktor);
        }
        geprueft++;
      }
    }
  }
  assert.ok(geprueft > 1000);
});
