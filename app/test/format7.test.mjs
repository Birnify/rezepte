// Prüfregeln der Stufe 7 und die Erkennung der Mengenzahlen. Aufruf: node --test app/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import './umgebung.mjs';
import { WURZEL, pruefeAlles } from '../../werkzeug/pruefen.mjs';
import { mengenzahlen } from '../../werkzeug/mengenzahlen.mjs';
import { pruefeRezept7, pruefeFormat7, pruefeUmrechnung, kontrast, schriftAuf, zaehlung, zeile, istHinweis, ohneTopfgrenze, topfOhneLiter, REGELN } from '../../werkzeug/format7.mjs';
import { kuerzelVorschlag, fehlendeKuerzel, setzeKuerzel, setzeFarben, TEILFARBEN } from '../../werkzeug/teilangaben.mjs';
import { vergibIds, ZAEHLER } from '../../werkzeug/schritt-ids.mjs';

const { satzUmgerechnet, zutatenImSchritt } = await import('../js/modell/schrittzutaten.js');
const { maskiere } = await import('../js/modell/klammern.js');
const { beugeName } = await import('../js/modell/beugung.js');

const zutat = ([menge, einheit, name]) => ({ menge, einheit, name });
const teil = (mehr = {}) => ({ id: 'a', name: 'Jus', farbe: '#1F4E9C', bild: null, kuerzel: 'Ju', vorab: { tage: 0, text: 'am Tag', lagerung: null, hinweis: null }, zutaten: [], geraete: [], ...mehr,
  schritte: (mehr.schritte || [{ text: 'Alles mischen.' }]).map((s, i) => ({ id: `s0${i + 1}`, timer: null, waehrend: null, ...s })) });
const rezept = (teile, mehr = {}) => ({ id: 'probe', portionen: 2, geraete: [], ...mehr, bausteine: [].concat(teile) });
const regeln = (r, umrechnung) => pruefeRezept7(r, umrechnung).map((m) => m.regel);
const schritte = (...s) => regeln(rezept(teil({ schritte: s })));
const OFEN = { name: 'ofen', grad: 200, art: 'Umluft' };
const VORHEIZEN = { text: 'Ofen auf **200 °C** Umluft vorheizen.', timer: 15, frei: true, fertig: 'der Ofen heiß ist', geraet: OFEN };

test('geraete-teil: Bei mehreren Teilen hat jeder seine Geräte, und beide Listen passen zusammen', () => {
  const faelle = (a, b, imRezept) => pruefeRezept7(rezept([teil({ geraete: a }), teil({ id: 'b', geraete: b })], { geraete: imRezept })).filter((m) => m.regel === 'geraete-teil');
  assert.deepEqual(faelle(['Sieb'], [], ['Sieb']), []);
  assert.equal(faelle(['Sieb'], undefined, ['Sieb']).length, 1, 'Feld fehlt');
  assert.equal(faelle(['Sieb'], [], ['Sieb', 'Wok']).length, 1, 'steht an keinem Teil');
  assert.equal(faelle(['Sieb'], ['Wok'], ['Sieb']).length, 1, 'fehlt am Rezept');
  assert.ok(!istHinweis({ regel: 'geraete-teil' }), 'ein Fehler, kein Hinweis');
  assert.ok(!regeln(rezept(teil({ geraete: undefined }), { geraete: ['Wok'] })).includes('geraete-teil'), 'ein einziger Teil braucht die Angabe nicht');
});

/** Die Zahlen eines Textes als „roh:art". */
const arten = (text, ...zutaten) => mengenzahlen(text, { zutaten: zutaten.map(zutat) }).map((z) => `${z.roh}:${z.art}`);

test('Mengenzahlen: Zutat, Ungefettetes, Offenes', () => {
  assert.deepEqual(arten('**3,2 g** Blattgelatine wiegen.', [3.2, 'g', 'Blattgelatine']), ['3,2:zutat']);
  assert.deepEqual(arten('**2–3 EL** Öl zugeben.', [2, 'EL', 'Öl, neutral']), ['2–3:zutat']);
  assert.deepEqual(arten('**1 l** Wasser mit **10 g** Salz und 1 Prise Zucker.', [1, 'l', 'Wasser'], [10, 'g', 'Salz'], [5, 'g', 'Zucker']), ['1:zutat', '10:zutat', '1:ungefettet']);
  assert.deepEqual(arten('Auf ca. **120 ml** einkochen, ergibt 3 Gläser.'), ['120:offen', '3:offen']);
  assert.deepEqual(arten('**80 g** Tomatensauce verstreichen.', [180, 'g', 'Tomaten']), ['80:offen'], 'Zutat aus einem anderen Teil');
  assert.deepEqual(arten('In **6 Stücke** teilen.'), ['6:offen']);
  const [z] = mengenzahlen('**30 g** kalte Butter einschwenken.', { zutaten: [[20, 'g', 'Butter'], [30, 'g', 'Butter, kalt']].map(zutat) });
  assert.equal(z.zutat.name, 'Butter, kalt');
});

test('Mengenzahlen: Zeit, Stufe, Temperatur, Länge, -mal, Portionen und Gerätegröße bleiben', () => {
  const bleibt = (text) => assert.ok(arten(text).length && arten(text).every((a) => a.endsWith(':bleibt')), `${text} ${arten(text)}`);
  for (const text of ['**45 Minuten** auf **Stufe 5–6**.', 'Kern **92 °C**, **1 cm** dick.', '1:30 Minuten', '**5–6 Mal** falten, 3-mal schütteln, 2× rühren.',
    'In 2 Portionen, ab 4 Portionen in zwei Durchgängen.', 'Ein 0,5-l-Siphon.', 'Bis zur Zwei-Drittel-Marke (4 l).', 'In den Gefrierbeutel (**3 l**).',
    '**14 Minuten** (bis 16) backen.', 'Form **18 × 16 cm**.', 'Nach **30, 60 und 90 Minuten**.', 'Kern 50–52 / 54–56 °C.', 'Mit dem 2. und 3. Drittel.',
    'ab **Minute 13** probieren', 'Zu zwei Dritteln voll, 1 % Salz.', 'Nach zwei Minuten wenden.']) bleibt(text);
});

test('Mengenzahlen: „je", „pro" und „à" bleiben, auch hinter der Zahl', () => {
  assert.deepEqual(arten('Je Portion **2** Quadrate à **13 cm**.'), ['2:bleibt', '13:bleibt']);
  assert.deepEqual(arten('**2** Riegel pro Teller anlegen.'), ['2:bleibt']);
  assert.deepEqual(arten('Teilen, je ca. **87 g**.'), ['87:bleibt']);
  assert.deepEqual(arten('Je **8 g** Zucker aufstreuen.', [16, 'g', 'Zucker']), ['8:bleibt']);
  assert.deepEqual(arten('Je Portion salzen. Dann **3** Teller holen.'), ['3:offen'], 'gilt nur im selben Satz');
  assert.deepEqual(arten('Pfeffer zerstoßen, je Korn **3–4** Stücke.'), ['3–4:bleibt'], 'jedes Hauptwort ist ein Stück');
  assert.deepEqual(arten('Je Form ca. **3** Lagen und **2** Blätter.'), ['3:bleibt', '2:bleibt']);
  assert.deepEqual(arten('Je **3 Scheiben** Chashu und **2** Eihälften auflegen.'), ['3:bleibt', '2:offen'], '„je" vor der Zahl gilt nur für sie');
  assert.deepEqual(arten('Je Seite kurz anbraten, **3** Teller wärmen.'), ['3:offen']);
  assert.deepEqual(arten('Je nach Sorte **3** Stücke.'), ['3:offen']);
});

test('Mengenzahlen: „je" verteilt eine Menge auf mehrere Zutaten', () => {
  const moehren = [[0.25, 'TL', 'Zucker'], [0.25, 'TL', 'Salz']];
  assert.deepEqual(arten('Je 0,25 TL Zucker und Salz', ...moehren), ['0,25:verteilt']);
  assert.deepEqual(arten('Je **150 g** Sellerie und Fenchel schneiden.', [150, 'g', 'Knollensellerie'], [150, 'g', 'Fenchel']), ['150:verteilt'], 'ein Name genügt, wenn die Menge stimmt');
  assert.deepEqual(arten('Je **50 g** Sellerie und Fenchel auflegen.', [150, 'g', 'Knollensellerie'], [150, 'g', 'Fenchel']), ['50:bleibt']);
  assert.deepEqual(arten('Je **8 g** Zucker aufstreuen und Salz zugeben.', [16, 'g', 'Zucker'], [5, 'g', 'Salz']), ['8:bleibt']);
  assert.deepEqual(regeln(rezept(teil({ zutaten: moehren.map(zutat), schritte: [{ text: 'Würzen.', hinweis: 'Je 0,25 TL Zucker und Salz' }] }))), ['zahl']);
});

test('Mengenzahlen: „Portionen" bleibt als Schwelle und Arbeitsgang, als Ergebnis nicht', () => {
  for (const text of ['Ab 4 Portionen teilen.', 'Bei 3 Portionen.', 'Für ca. 2 Portionen.', 'Ein Siphon fasst 3 Portionen.', 'Über 8 Portionen: anders.', 'Butter in **4–5** Portionen einrühren.', 'In 2 Durchgängen teilen.']) {
    assert.ok(arten(text).every((a) => a.endsWith(':bleibt')), `${text} ${arten(text)}`);
  }
  assert.deepEqual(arten('Die Masse in **4 Portionen** von je ca. **135 g** teilen.'), ['4:offen', '135:bleibt']);
  for (const text of ['Ergibt ca. 10 Portionen', 'Reicht für 4 Portionen', 'Teig in **2 Portionen** teilen.', '**3** Portionen abwiegen.']) assert.deepEqual(arten(text).map((a) => a.split(':')[1]), ['offen'], text);
  assert.deepEqual(arten('In zwei Portionen teilen.'), ['zwei:zahlwort']);
  assert.deepEqual(arten('In **{4} Portionen** teilen, ergibt {=2} Portionen.'), ['{4}:waechst', '{=2}:fest']);
  assert.deepEqual(arten('Ab {4} Portionen.'), ['{4}:klammer']);
});

test('Mengenzahlen: Zahlwörter, aber nicht das Verb „sieben"', () => {
  assert.deepEqual(arten('Zwei Teller wärmen, die anderen drei auch.'), ['Zwei:zahlwort', 'drei:zahlwort']);
  assert.deepEqual(arten('Mehl sieben. Eier trennen, zweimal wenden, ein Blatt.'), []);
  assert.deepEqual(arten('In sieben Schalen.'), ['sieben:zahlwort']);
  assert.deepEqual(arten('Mit {=zwei} Gabeln.'), ['{=zwei}:fest']);
});

test('Klammern: wachsend, fest und falsch', () => {
  assert.deepEqual(arten('Auf **{120} ml**, **{2–3} EL**, ab {=3}, {=1,7–2} g.'), ['{120}:waechst', '{2–3}:waechst', '{=3}:fest', '{=1,7–2}:fest']);
  for (const text of ['{120 ml}', '{}', '{=}', '{zwei}', '{120', '120}', '{1.5} g', '{30} Minuten', 'je {2} Stück', 'Auf Stufe {3}.']) {
    assert.ok(arten(text).some((a) => a.endsWith(':klammer')), `${text} ${arten(text)}`);
  }
  assert.deepEqual(arten('**{200} g** Butter schmelzen.', [200, 'g', 'Butter']), ['{200}:klammer']);
  assert.deepEqual(regeln(rezept(teil({ zutaten: [{ menge: 1, einheit: 'g', name: 'Salz', vorbereitung: '{2} g' }] }))), ['klammer']);
});

test('dieselbe Zuordnung wie im Kochmodus, über alle Rezepte', () => {
  let n = 0;
  for (const d of readdirSync(join(WURZEL, 'rezepte')).filter((x) => x.endsWith('.json'))) {
    for (const b of JSON.parse(readFileSync(join(WURZEL, 'rezepte', d), 'utf8')).bausteine) for (const s of b.schritte) {
      const wo = `${d} ${b.id}/${s.id}`;
      const zahlen = mengenzahlen(s.text, b).filter((z) => z.art === 'zutat');
      // Was der Kochmodus bei dreifacher Menge ändert, sind genau diese Stellen, bis auf die festen Zutaten.
      const stellen = (t) => [...t.matchAll(/\*\*(.+?)\*\*/g)];
      // Klammern gehören zu keiner Zutat und sind hier unkenntlich.
      const text = maskiere(s.text);
      const neu = stellen(satzUmgerechnet(text, b, 3, null));
      const anders = stellen(text).filter((m, i) => m[1] !== neu[i][1]).map((m) => m.index);
      const erwartet = zahlen.filter((z) => z.zutat.skalierung !== 'fest').map((z) => stellen(s.text).find((m) => z.von > m.index && z.von < m.index + m[0].length).index);
      assert.deepEqual(erwartet, anders, wo);
      const einzahl = (name) => beugeName(name, 1).split(',')[0];
      const namen = zutatenImSchritt(s, b).map((x) => einzahl(x.name));
      for (const z of zahlen) assert.ok(namen.includes(einzahl(z.zutat.name)), `${wo}: ${z.zutat.name}`);
      n += zahlen.length;
    }
  }
  assert.ok(n > 300, `${n} Zutatenmengen`);
});

test('zahl, zahlwort, zahl-nicht-fett und portionen-zusatz in allen vier Feldern', () => {
  assert.deepEqual(schritte({ text: 'Auf **120 ml** einkochen.', hinweis: 'Ergibt 3 Gläser', fertig: 'noch 2 EL da sind' }), ['zahl', 'zahl', 'zahl']);
  assert.deepEqual(regeln(rezept(teil({ vorab: { tage: 0, lagerung: null, hinweis: 'in 3 Gläsern' } }))), ['zahl']);
  assert.deepEqual(schritte({ text: 'Zwei Teller wärmen.' }), ['zahlwort']);
  assert.deepEqual(regeln(rezept(teil({ zutaten: [zutat([5, 'g', 'Salz'])], schritte: [{ text: '5 g Salz zugeben.' }] }))), ['zahl-nicht-fett']);
  assert.deepEqual(schritte({ text: 'Alles mischen (für 2 Portionen).' }), ['portionen-zusatz']);
  assert.deepEqual(schritte({ text: 'Auf **{120} ml** einkochen, mit {=zwei} Löffeln.' }), []);
});

test('zahl-vorbereitung: was mitwachsen müsste, als Hinweis', () => {
  const mit = (vorbereitung, einheit = 'g') => regeln(rezept(teil({ zutaten: [{ menge: 100, einheit, name: 'Zwiebeln', vorbereitung }] })));
  for (const text of ['2 Stück, grob gewürfelt', 'ca. 100 g ungeschält', 'zwei Stangen', '2 Würfel à 50 ml', 'für 3 l Wasser']) assert.deepEqual(mit(text), ['zahl-vorbereitung'], text);
  for (const text of ['1 Ei Größe M wiegt ca. 50 g', '100 g ergeben ca. 75 g Püree', '2-cm-Würfel', '3,5 % Fett', 'je ca. 220 g', 'in 4 Stücken', '24 Monate gereift', 'Größe 16/20', 'ab 4 Portionen 2 Kapseln', 'fein gewürfelt']) assert.deepEqual(mit(text), [], text);
  assert.deepEqual(mit('ganz, ca. 1,3 kg', null), [], 'Gewicht je Stück');
  assert.deepEqual(mit('zus. ca. 600 g', null), ['zahl-vorbereitung']);
});

test('dabei-form: kurzer Text ohne Punkt, nur am Hände-frei-Schritt', () => {
  const mit = (dabei, frei = true) => schritte({ text: 'Leise köcheln lassen.', timer: 90, frei, dabei });
  assert.deepEqual(mit('alle 15 Min. rühren'), []);
  assert.deepEqual(mit('x'.repeat(40)), []);
  assert.deepEqual(mit('x'.repeat(41)), ['laenge']);
  for (const falsch of ['', ' ', null, 15, 'rühren.', '**rühren**', 'auf {120} ml achten']) assert.deepEqual(mit(falsch), ['dabei-form'], String(falsch));
  assert.deepEqual(mit('rühren', false), ['dabei-form'], 'wer dabeibleibt, braucht keinen Zusatz');
  assert.deepEqual(schritte({ text: 'Alles mischen.', dabei: 'rühren' }), ['dabei-form']);
});

test('bruchteil: nur wo der Bruch eine Stück- oder Tellerzahl ist', () => {
  for (const text of ['Ein Drittel des Teigs eingießen und verschwenken.', 'Je die Hälfte der Gemüsewürfel in die Teller geben.', '**Ein Viertel** der Masse in der Pfanne braten.']) assert.deepEqual(schritte({ text }), ['bruchteil'], text);
  for (const text of ['Die Hälfte der Fleischtomaten zugeben und weiterbraten.', 'Ein Drittel der Sahne unterheben.', 'Je die Hälfte Hackfleisch und Feta darübergeben.', 'Die **Hälfte** des Teigs ausrollen und die Form auskleiden.', 'Auf die Hälfte einkochen.', 'Die Hälfte des Teigs kühlen. Dann backen wir nichts.']) assert.ok(!schritte({ text }).includes('bruchteil'), text);
});

test('zeiten: Summe der Teile, als Hinweis', () => {
  const mit = (arbeit, ...teile) => pruefeRezept7(rezept(teile.map((a, i) => teil({ id: `t${i}`, kuerzel: ['Ab', 'Cd'][i], arbeit: a })), { zeiten: { arbeit, gesamt: 60, amTag: 60 } }));
  assert.deepEqual(mit(30, 10, 20), []);
  const [m] = mit(25, 10, 20);
  assert.equal(m.regel, 'zeiten');
  assert.ok(istHinweis(m));
  assert.match(m.text, /25 Min\., die Teile ergeben 30 \(10 \+ 20\)/);
  assert.deepEqual(mit(25, 10, undefined), [], 'ohne Angabe kein Vergleich');
});

test('fertig: Form, Pflicht am Ofen und nicht im hinweis', () => {
  assert.deepEqual(schritte({ text: 'Kochen.', fertig: 'die Sauce glänzt' }), []);
  for (const fertig of ['Die Sauce glänzt', 'die Sauce glänzt.', 'wenn sie glänzt', 'fertig ist', '', 7]) assert.deepEqual(schritte({ text: 'Kochen.', fertig }), ['fertig-form'], String(fertig));
  for (const hinweis of ['Fertig, wenn sie glänzt.', 'Nicht rühren. Fertig, wenn sie glänzt.', 'Fertig: glänzt']) assert.deepEqual(schritte({ text: 'Kochen.', hinweis }), ['fertig-im-hinweis']);
  assert.deepEqual(schritte({ text: 'Kochen.', hinweis: 'Fertige Stücke warm halten' }), []);
  assert.deepEqual(schritte({ ...VORHEIZEN, fertig: undefined }), ['fertig-fehlt']);
  assert.deepEqual(schritte(VORHEIZEN, { text: '**10 Minuten** backen.', timer: 10, frei: false, geraet: OFEN }), [], 'dabeibleiben: keine Pflicht');
});

test('fertig-im-hinweis: ohne das Wort „Fertig" nur ein Hinweis', () => {
  const m = (hinweis, mehr) => pruefeRezept7(rezept(teil({ schritte: [{ text: 'Kochen.', hinweis, ...mehr }] })));
  for (const hinweis of ['Goldbraun und knusprig', 'Kern 70 °C', 'Kerntemperatur 46–48 °C', 'Bis die Sauce sämig ist.', 'bis die Schalotten weich sind', 'Rundum glänzend, nicht braun', 'Oberfläche trocken und dunkler', 'ca. 70 °C', 'Der Kohl ist dann mürbe.']) {
    const [x, ...rest] = m(hinweis);
    assert.deepEqual([x?.regel, istHinweis(x ?? {}), rest.length], ['fertig-im-hinweis', true, 0], hinweis);
  }
  assert.equal(m('Kern 70 °C', { fertig: 'die Mitte heiß ist' }).length, 1, 'auch neben einem Fertig-Zeichen');
  assert.ok(!istHinweis(m('Fertig, wenn sie glänzt.')[0]));
  for (const hinweis of ['Nicht braun werden lassen', 'Trocken und krümelig ist richtig', 'Kalt, sonst gerinnt das Eiweiß', 'Glatt streichen', 'Knusprig werden sie erst beim Auskühlen', 'Bis die Milch fertig gezogen hat', '200 °C Ober-/Unterhitze', 'Dabei Schaum abheben', 'Zu dick: Wasser zugeben']) assert.deepEqual(m(hinweis), [], hinweis);
});

test('geraet: Form, Grad und Wörter, die nach Ofen klingen', () => {
  assert.deepEqual(schritte(VORHEIZEN), []);
  for (const geraet of [{ ...OFEN, art: 'Heißluft' }, { ...OFEN, name: 'herd' }, { ...OFEN, grad: '200' }, { ...OFEN, stufe: 1 }, 'ofen']) assert.deepEqual(schritte({ ...VORHEIZEN, geraet }), ['geraet-form']);
  assert.deepEqual(schritte(VORHEIZEN, { text: 'Hineinschieben.', geraet: OFEN }), [], 'Grad aus dem Vorheiz-Schritt');
  assert.deepEqual(schritte(VORHEIZEN, { text: 'Hineinschieben.', geraet: { ...OFEN, grad: 180 } }), ['geraet-grad']);
  assert.deepEqual(schritte({ ...VORHEIZEN, text: 'Ofen mit Grill auf **250–275 °C** vorheizen.', geraet: { name: 'ofen', grad: 260, art: 'Grill' } }), []);
  const fehlt = (text, mehr) => schritte(VORHEIZEN, { text, ...mehr }).includes('geraet-fehlt');
  for (const text of ['Im Ofen garen.', 'Unter dem Grill bräunen.', '**30 Minuten** backen.', 'Auf dem Blech rösten.', 'Bei **200 °C** Umluft garen.']) assert.ok(fehlt(text), text);
  assert.ok(fehlt('**25 Minuten** garen.', { timer: 25, frei: false }), 'garen, nachdem der Ofen läuft');
  for (const text of ['Aus dem Ofen nehmen.', 'Auf **Stufe 6** rösten.', 'In der Pfanne goldgelb backen.', 'Unter Rühren rösten.', 'Den Ofenkäse servieren.']) assert.ok(!fehlt(text), text);
  assert.ok(!fehlt('**30 Minuten** backen.', { geraet: null }), 'null heißt: geprüft, kein Ofen');
  assert.deepEqual(regeln(rezept(teil({ schritte: [{ text: 'Auf dem Grill rösten.' }] }), { geraete: ['Gasgrill'] })), []);
});

test('geraet: Tellerwärmen belegt den Ofen nicht; kommt Essen mit hinein, schon', () => {
  const warm = { name: 'ofen', grad: 60, art: 'Ober-/Unterhitze' };
  for (const text of ['Tiefe Teller im Backofen bei **60 °C** Ober-/Unterhitze vorwärmen; ist der Ofen belegt, mit heißem Wasser.', 'Große Schale und Teller im Ofen bei **60 °C** wärmen.', '**{2}** tiefe Teller im Backofen bei **60 °C** vorwärmen.']) {
    assert.deepEqual(schritte({ text }), [], text);
    assert.deepEqual(schritte({ text, geraet: warm }), ['geraet-form'], text);
  }
  for (const text of ['Teller und Fleisch im Ofen bei **60 °C** wärmen.', 'Fleisch im Ofen bei **60 °C** warm halten, Teller dazustellen.', 'Teller im Ofen bei **60 °C** wärmen und das Fleisch dazulegen.', 'Den Backofen mit Auflaufform auf **80 °C** vorwärmen.']) {
    assert.ok(schritte({ text }).includes('geraet-fehlt'), text);
  }
});

test('geraet: Pfanne davor, „je … braten" und der abgeschaltete Ofen', () => {
  const fehlt = (...s) => schritte(...s).includes('geraet-fehlt');
  const pfanne = { text: 'Butter in einer Pfanne erhitzen und den Teig hineingeben.' };
  assert.ok(!fehlt(pfanne, { text: 'Zugedeckt goldgelb backen.' }));
  assert.ok(!fehlt(pfanne, { text: 'Mit Rosinen bestreuen.' }, { text: 'Zugedeckt goldgelb backen.' }));
  assert.ok(fehlt(pfanne, { text: 'In eine Form füllen.' }, { text: '**30 Minuten** backen.' }), 'aus der Pfanne in die Form');
  assert.ok(fehlt(VORHEIZEN, pfanne, { text: '**30 Minuten** backen.' }), 'der Ofen läuft schon');
  for (const text of ['Bäckchen je ca. **7 Minuten** tiefbraun braten.', 'Je **5 Minuten** anbraten.', '**8 Minuten** pro Seite braten.']) assert.ok(!fehlt(VORHEIZEN, { text, timer: 7, frei: false }), text);
  const aus = { text: 'Hitze abschalten und bei leicht geöffneter Ofentür ca. **60 Minuten** auskühlen lassen.', timer: 60, frei: true };
  assert.deepEqual(schritte(VORHEIZEN, aus), ['geraet-fehlt'], 'Auskühlen braucht kein Fertig-Zeichen');
  assert.deepEqual(schritte(VORHEIZEN, { ...aus, geraet: { name: 'ofen', grad: 0, art: 'aus' } }), []);
  assert.deepEqual(schritte(VORHEIZEN, { ...aus, geraet: OFEN }), ['geraet-form'], 'er heizt nicht mehr');
  assert.deepEqual(schritte(VORHEIZEN, { text: 'Bei **200 °C** backen.', geraet: { name: 'ofen', grad: 0, art: 'aus' } }), ['geraet-form']);
  assert.ok(fehlt(VORHEIZEN, { text: 'Im abgeschalteten Ofen auskühlen lassen.' }));
  assert.ok(!fehlt(VORHEIZEN, { text: 'Die Ofentür kurz öffnen.' }));
});

test('vorheizen: eigener Timer oder in einer Wartezeit ab 10 Minuten, und vor dem Garen', () => {
  const backen = { text: 'Bei **200 °C** backen.', geraet: OFEN };
  assert.deepEqual(schritte(VORHEIZEN, backen), []);
  assert.deepEqual(schritte(backen, backen), ['vorheizen'], 'einmal je Teil');
  const ohne = { ...VORHEIZEN, timer: null, frei: undefined };
  assert.deepEqual(schritte(ohne, backen), ['vorheizen']);
  assert.deepEqual(schritte({ ...VORHEIZEN, frei: false }, backen), ['vorheizen']);
  const ruhen = (timer) => ({ text: 'Ruhen lassen.', timer, frei: true });
  assert.deepEqual(schritte(ruhen(10), { ...ohne, waehrend: 'a/s01' }, backen), []);
  assert.deepEqual(schritte(ruhen(5), { ...ohne, waehrend: 'a/s01' }, backen), ['vorheizen']);
});

test('laenge: Klammern und Sterne zählen nicht', () => {
  const lang = (n) => 'x'.repeat(n);
  assert.deepEqual(schritte({ text: lang(160), hinweis: lang(90), fertig: lang(90) }), []);
  assert.deepEqual(schritte({ text: lang(161), hinweis: lang(91), fertig: lang(91) }), ['laenge', 'laenge', 'laenge']);
  assert.deepEqual(schritte({ text: `**{=3} g** ${lang(156)}` }), []);
  const lager = (n) => regeln(rezept(teil({ vorab: { tage: 0, lagerung: null, hinweis: lang(n) } })));
  assert.deepEqual([lager(60), lager(61)], [[], ['laenge']]);
});

test('abkuehlen: heißer Teil für den Kühlschrank', () => {
  const mit = (hinweis, ...texte) => regeln(rezept(teil({ vorab: { tage: 1, lagerung: 'Kühlschrank', hinweis }, schritte: texte.map((text) => ({ text })) })));
  assert.deepEqual(mit('abgedeckt', 'Auf **Stufe 5** einkochen.', 'Durch ein Sieb passieren.'), ['abkuehlen']);
  assert.deepEqual(mit(null, 'Aufkochen.'), ['abkuehlen']);
  assert.deepEqual(mit('abkühlen lassen, dann abdecken', 'Aufkochen.'), []);
  assert.deepEqual(mit(null, 'Aufkochen.', 'Im Eiswasser abschrecken.'), []);
  assert.deepEqual(mit(null, 'Alles verrühren.'), []);
});

test('brat-ende: nur vor dem Anrichten und nur am selben Tag', () => {
  const mit = (tage, ...texte) => regeln(rezept([teil({ vorab: { tage, lagerung: null, hinweis: null }, schritte: texte.map((text) => ({ text })) }), teil({ id: 'b', kuerzel: 'An', schritte: [{ text: 'Pilze braten.' }] })]));
  assert.deepEqual(mit(0, 'Pilze goldbraun braten.'), ['brat-ende']);
  assert.deepEqual(mit(0, 'In Butter schwenken.', 'Auf Küchenpapier abtropfen lassen.'), ['brat-ende']);
  assert.deepEqual(mit(0, 'Pilze braten.', 'Mit Fond ablöschen.'), []);
  assert.deepEqual(mit(1, 'Pilze braten.'), []);
});

test('brat-ende: Handgriffe danach zählen nicht, späteres Erwärmen oder Ruhen hebt es auf', () => {
  const mit = (texte, danach, mehr = {}) => regeln(rezept([
    teil({ name: 'Garnitur', zutaten: [zutat([100, 'g', 'Perlzwiebeln']), zutat([10, 'g', 'Butter'])], schritte: texte.map((text) => ({ text })) }),
    teil({ id: 'b', kuerzel: 'An', schritte: danach.map((text) => ({ text })), ...mehr })]));
  const braten = 'Perlzwiebeln goldbraun braten.';
  assert.deepEqual(mit([braten, 'Eine Seite mit Knoblauch abreiben.'], ['Auflegen.']), ['brat-ende']);
  assert.deepEqual(mit([braten, 'Auf Küchenpapier abkühlen lassen.'], ['Auflegen.']), []);
  assert.deepEqual(mit([braten], ['Perlzwiebeln in die Sauce legen.', '**5 Minuten** auf **Stufe 3** erwärmen.']), []);
  assert.deepEqual(mit([braten], ['Die Garnitur kurz erwärmen.']), [], 'der Name des Teils');
  assert.deepEqual(mit([braten], ['Perlzwiebeln auflegen.', 'Butter in Flocken darauf.']), ['brat-ende']);
  assert.deepEqual(mit([braten], ['Butter erhitzen.', 'Perlzwiebeln auflegen.']), ['brat-ende'], 'etwas anderes wird erhitzt');
  const drei = (braucht) => regeln(rezept([teil({ schritte: [{ text: 'Steaks braten.' }] }), teil({ id: 'b', kuerzel: 'Bc', braucht, schritte: [{ text: 'Steaks ruhen lassen.' }] }), teil({ id: 'c', kuerzel: 'An' })]));
  assert.deepEqual([drei(['a']), drei(undefined)], [[], ['brat-ende']], 'nur ein Teil, der diesen braucht, oder der letzte');
});

test('eier-teig und gezaehlt-bruch', () => {
  const mit = (...z) => pruefeRezept7(rezept(teil({ zutaten: z.map(zutat) })), { Vollei: { gramm: { Stück: 50 } } });
  const [m] = mit([2, null, 'Ei, Größe M'], [200, 'g', 'Mehl Type 405']);
  assert.equal(m.regel, 'eier-teig');
  assert.match(m.text, /2 Stück ≈ 100 g Vollei/);
  assert.deepEqual(mit([50, 'g', 'Vollei'], [200, 'g', 'Mehl']), []);
  assert.deepEqual(mit([2, null, 'Ei'], [50, 'g', 'Mehl'], [100, 'g', 'Semmelbrösel']), [], 'Panierstraße');
  assert.deepEqual(mit([2, null, 'Ei'], [100, 'g', 'Zucker']), []);
  const satz = (text, name = 'Ei') => regeln(rezept(teil({ zutaten: [[2, null, name], [30, 'g', 'Mehl']].map(zutat), schritte: [{ text }] })));
  for (const text of ['Die Eier pochieren.', 'Eier aufschlagen und einzeln mit einer Kelle in die Sauce setzen.', 'Mit dem Ei bestreichen.', 'Spiegelei braten.']) assert.deepEqual(satz(text), [], text);
  assert.deepEqual(satz('Eigelb verquirlen und den Teig damit bestreichen.', 'Eigelb'), []);
  assert.deepEqual(satz('Ei und Mehl verkneten. Mit Milch bestreichen.'), ['eier-teig'], 'anderer Satz');
  assert.deepEqual(mit([0.25, null, 'Salatgurke']).map((x) => x.regel), ['gezaehlt-bruch']);
  assert.deepEqual(mit([0.5, null, 'Zwiebeln'], [0.25, 'TL', 'Salz']), []);
});

test('portionenBis: Zahl ab der Grundmenge; ein Schnellkochtopf ohne Grenze fällt auf', () => {
  for (const [portionenBis, n] of [[2, 0], [4.5, 0], [1, 1], ['8', 1], [null, 1]]) assert.equal(regeln(rezept(teil(), { portionenBis })).length, n, String(portionenBis));
  assert.ok(!ohneTopfgrenze(rezept(teil())));
  assert.ok(ohneTopfgrenze(rezept(teil(), { geraete: ['Schnellkochtopf (6 l)'] })));
  assert.ok(ohneTopfgrenze(rezept(teil({ schritte: [{ text: 'Im Schnellkochtopf garen.' }] }))));
  assert.ok(!ohneTopfgrenze(rezept(teil(), { geraete: ['Vitaquick'], portionenBis: 4 })));
});

test('Topfgröße: Eine unlesbare Angabe fällt auf, eine fehlende ist nur ein Hinweis (dann gelten 6 l)', () => {
  const mit = (...geraete) => rezept(teil(), { geraete, portionenBis: 4 });
  assert.deepEqual(['Schnellkochtopf (6 l)', 'Schnellkochtopf (4,5 Liter)', 'Schnellkochtopf', 'Schnellkochtopf (6 ltr.)'].map((g) => topfOhneLiter(mit(g))), [null, null, null, 'Schnellkochtopf (6 ltr.)']);
  const fehlt = pruefeRezept7(mit('Schnellkochtopf')).filter((m) => m.regel === 'topf-liter');
  assert.deepEqual([fehlt.length, fehlt.every(istHinweis)], [1, true]);
  assert.equal(pruefeRezept7(mit('Schnellkochtopf (6 l)')).filter((m) => m.regel === 'topf-liter').length, 0);
});

test('statt: nennt eine andere Zutat des Teils; „nur statt …" allein genügt nicht', () => {
  const mit = (mehr) => regeln(rezept(teil({ zutaten: [zutat([100, 'ml', 'Demi-Glace']), { ...zutat([300, 'ml', 'Fond']), ...mehr }] })));
  assert.deepEqual(mit({ statt: 'Demi-Glace', vorbereitung: 'nur statt Demi-Glace' }), []);
  assert.deepEqual(mit({ statt: 'Jus' }), ['statt']);
  assert.deepEqual(mit({ statt: 'Fond' }), ['statt']);
  assert.deepEqual(mit({ vorbereitung: 'nur statt Demi-Glace' }), ['statt']);
});

test('ansatz, kuerzel und farbkontrast', () => {
  for (const [ansatz, n] of [[6, 0], [2, 0], [1, 1], [2.5, 1], ['6', 1]]) assert.equal(regeln(rezept(teil(), { ansatz })).length, n, String(ansatz));
  const zwei = (a, b) => regeln(rezept([teil({ kuerzel: a }), teil({ id: 'b', kuerzel: b })]));
  assert.deepEqual(zwei('Ju', 'An'), []);
  assert.deepEqual(zwei('Ju', 'Ju'), ['kuerzel'], 'doppelt');
  for (const falsch of [undefined, 'J', 'Jus', 'ju', 'JU', '']) assert.deepEqual(regeln(rezept(teil({ kuerzel: falsch }))), ['kuerzel'], String(falsch));
  assert.deepEqual(regeln(rezept(teil({ kuerzel: undefined, bild: 'bilder/x.jpg' }))), []);
  assert.ok(Math.abs(kontrast('#000000', '#FFFFFF') - 21) < 0.01);
  for (const alt of ['#F2C230', '#E07B2E']) assert.deepEqual(regeln(rezept(teil({ farbe: alt }))), ['farbkontrast']);
  for (const { farbe, schrift } of Object.values(TEILFARBEN)) {
    assert.deepEqual(regeln(rezept(teil({ farbe }))), [], farbe);
    assert.equal(schriftAuf(farbe), schrift, farbe);
    for (const grund of ['#FFFFFF', '#FAFAF7']) assert.ok(kontrast(farbe, grund) >= 3, `Ring ${farbe} auf ${grund}`);
  }
  assert.deepEqual(regeln(rezept(teil({ farbe: '#949494' }))), ['farbkontrast'], 'auf Weiß gerade noch 3:1 reicht nicht, wenn der Seitengrund dunkler ist');
  assert.ok(kontrast('#A87900', '#FFFFFF') < 4.5, 'deshalb Schwarz auf Gelb');
});

test('Kürzel nach E3: ein Wort, mehrere Wörter, Zusammenstoß', () => {
  const soll = { Gänsejus: 'Gä', 'Gans pökeln': 'Gp', 'Confierte Keulen': 'Ck', 'Brust und Anrichten': 'Ba', 'Bete in Salzkruste': 'Bs', 'Pumpernickel-Crunch': 'Pc', Öl: 'Öl', Anrichten: 'An' };
  for (const [name, k] of Object.entries(soll)) assert.equal(kuerzelVorschlag(name), k, name);
  assert.equal(kuerzelVorschlag('Brust und Anrichten', ['BA']), 'Br');
  assert.equal(kuerzelVorschlag('Tomaten und Mozzarella', ['Tm', 'Tt']), 'Tn');
  assert.equal(kuerzelVorschlag('Öl', ['Öl']), null);
  assert.equal(kuerzelVorschlag('123'), null);
  const r = rezept([teil({ name: 'Pastateig', kuerzel: undefined }), teil({ id: 'b', name: 'Pasta', kuerzel: 'Pa' }), teil({ id: 'c', kuerzel: undefined, bild: 'x.jpg' })]);
  assert.deepEqual([...fehlendeKuerzel(r).values()], ['Ps'], 'vorhandene gehen vor, Teile mit Foto brauchen keins');
});

/** Eine Kopie der Rezepte und Daten zum Ändern; mit `werkzeug` auch das Werkzeug, das dann dort prüft. */
function kopie(t, ...ordner) {
  const ort = mkdtempSync(join(tmpdir(), 'format7-'));
  t.after(() => rmSync(ort, { recursive: true, force: true }));
  for (const o of ['rezepte', 'daten', ...ordner]) cpSync(join(WURZEL, o), join(ort, o), { recursive: true });
  return ort;
}

test('--kuerzel und --farben ändern nur ihre Stellen, nur mit --nur Genanntes und nie Vorhandenes', (t) => {
  const ort = kopie(t);
  const lies = (d) => readFileSync(join(ort, 'rezepte', d), 'utf8');
  const [gans, panna, waffeln] = ['gans-mit-rosa-brust-confierten.json', 'panna-cotta-mit-himbeersauce-sterne.json', 'waffeln.json'];
  // Eigene Ausgangswerte, damit der Test auch nach dem Rezeptdurchgang gilt.
  const schreib = (d, tun) => { const r = JSON.parse(lies(d)); tun(r); writeFileSync(join(ort, 'rezepte', d), `${JSON.stringify(r, null, 2)}\n`); };
  for (const d of [gans, panna, waffeln]) schreib(d, (r) => r.bausteine.forEach((b, i) => { delete b.kuerzel; b.bild = null; b.farbe = ['#F2C230', '#E07B2E', '#1F4E9C', '#111111'][i]; }));
  schreib(gans, (r) => { r.bausteine[1].kuerzel = 'Xy'; r.bausteine[3].farbe = '#123456'; });
  const vorher = [gans, waffeln].map(lies);
  assert.deepEqual(setzeKuerzel(ort, [gans, panna]), { gesetzt: 6, offen: [] });
  const farben = setzeFarben(ort, [gans, panna]);
  assert.equal(farben.gesetzt, 4);
  assert.deepEqual(farben.unbekannt, [`${gans}, ${JSON.parse(lies(gans)).bausteine[3].id}: #123456`]);
  const teile = JSON.parse(lies(gans)).bausteine;
  assert.deepEqual(teile.map((b) => b.kuerzel), ['Gp', 'Xy', 'Ck', 'Ba']);
  assert.deepEqual(teile.map((b) => b.farbe), ['#A87900', '#C05500', '#1F4E9C', '#123456']);
  const zurueck = lies(gans).replace(/^ {6}"kuerzel": "(?!Xy).*\n/gm, '').replace('#A87900', '#F2C230').replace('#C05500', '#E07B2E');
  assert.equal(zurueck, vorher[0], 'sonst Zeichen für Zeichen gleich');
  assert.equal(lies(waffeln), vorher[1], 'nicht genannt');
  assert.equal(setzeKuerzel(ort, [gans, panna]).gesetzt, 0);
  assert.equal(setzeFarben(ort, [gans, panna]).gesetzt, 0);
});

test('--ids --nur: acht Läufe zugleich vergeben alle IDs, andere Rezepte dürfen halb fertig sein', async (t) => {
  const ort = kopie(t, 'werkzeug', 'app');
  const pfad = (d) => join(ort, 'rezepte', d);
  const alle = readdirSync(join(ort, 'rezepte')).filter((d) => d.endsWith('.json'));
  const acht = alle.slice(0, 8);
  const zaehler = () => JSON.parse(readFileSync(join(ort, ZAEHLER), 'utf8'));
  const vorher = zaehler();
  for (const d of acht) writeFileSync(pfad(d), readFileSync(pfad(d), 'utf8').replace(/("schritte": \[)(\r?\n)/, '$1$2        {\n          "text": "Neu.",\n          "timer": null,\n          "waehrend": null\n        },$2'));
  writeFileSync(pfad(alle[20]), '{ halb');
  const laeufe = await Promise.all(acht.map((d) => new Promise((fertig) => {
    const p = spawn(process.execPath, [join(ort, 'werkzeug', 'pruefen.mjs'), '--ids', '--nur', d]);
    let aus = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (x) => { aus += x; });
    p.on('close', () => fertig(aus));
  })));
  // Ohne den Ordner bilder/ endet die Prüfung danach mit Fehlern zu Fotos; hier zählt nur die Vergabe.
  for (const aus of laeufe) { assert.match(aus, /Schritt-IDs: 1 vergeben/); assert.doesNotMatch(aus, /schritt-ids\.json: /); }
  const nachher = zaehler();
  for (const d of acht) {
    const r = JSON.parse(readFileSync(pfad(d), 'utf8'));
    const b = r.bausteine[0];
    assert.equal(nachher[r.id][b.id], vorher[r.id][b.id] + 1, d);
    assert.equal(Number(b.schritte[0].id.slice(1)), nachher[r.id][b.id], d);
  }
  assert.ok(!existsSync(join(ort, `${ZAEHLER}.sperre`)));
  writeFileSync(join(ort, `${ZAEHLER}.sperre`), '');
  assert.throws(() => vergibIds(ort, [acht[0]], 100), /sperre besteht/);
});

test('einheiten über alle Rezepte und die Umrechnungstabelle', () => {
  const r = (id, ...z) => rezept(teil({ zutaten: z.map(zutat) }), { id });
  const tabelle = { Zwiebeln: { gramm: { Stück: 80 } } };
  const meldungen = (rezepte, t = tabelle) => pruefeFormat7(rezepte, t).map((m) => m.regel);
  assert.deepEqual(meldungen([r('x', [10, 'g', 'Butter']), r('y', [1, 'EL', 'Butter'])]), ['einheiten']);
  assert.deepEqual(meldungen([r('x', [100, 'g', 'Zwiebeln']), r('y', [2, null, 'Zwiebeln'])]), [], 'umrechenbar');
  assert.deepEqual(meldungen([r('x', [1, 'l', 'Wasser'], [5, 'g', 'Salz']), r('y', [2, 'EL', 'Wasser'], [1, 'Prise', 'Salz'], [null, null, 'Salz'])]), []);
  assert.deepEqual(pruefeUmrechnung(JSON.parse(readFileSync(join(WURZEL, 'daten', 'umrechnung.json'), 'utf8'))), []);
  for (const falsch of [undefined, [], { ei: { gramm: { Stück: 50 } } }, { Ei: {} }, { Ei: { gramm: { Stück: 0 } } }, { Ei: { gramm: { Eimer: 5 } } }, { Ei: { gramm: { Stück: 50 }, kauf: 'ei' } }, { Ei: { gramm: { Stück: 50 }, x: 1 } }]) {
    assert.equal(pruefeUmrechnung(falsch).length, 1, JSON.stringify(falsch));
  }
  assert.deepEqual(meldungen([r('x')], undefined), []);
  assert.deepEqual(pruefeFormat7([r('x')], undefined).map((m) => m.regel), ['umrechnung']);
});

test('Ausgabe: Zeile und Zählung', () => {
  const [m] = pruefeRezept7(rezept(teil({ schritte: [{ text: 'Auf **120 ml** einkochen.' }] })));
  assert.match(zeile(m), /^\[zahl\] probe\.json, a\/s01, text: „120 ml": .*\{120\}.*\{=120\}\.$/);
  const z = zaehlung([m, m]).join('\n');
  assert.match(z, / 2 {2}zahl /);
  assert.match(z, / 2 {2}probe$/);
  const hinweis = { ...m, regel: 'eier-teig' };
  assert.ok(istHinweis(hinweis) && !istHinweis(m));
  const mitHinweis = zaehlung([m, hinweis]).join('\n');
  assert.ok(mitHinweis.indexOf('Hinweise') < mitHinweis.indexOf('eier-teig'));
  assert.match(mitHinweis, / 1 {2}probe$/, 'Hinweise zählen nicht je Rezept');
  const verdacht = zaehlung([{ ...m, regel: 'fertig-im-hinweis' }, { ...m, regel: 'fertig-im-hinweis', hinweis: true }]).filter((x) => x.includes('fertig-im-hinweis'));
  assert.deepEqual(verdacht.map((x) => x.trim()[0]), ['1', '1'], 'Verstoß und Verdacht getrennt');
  for (const regel of Object.keys(REGELN)) assert.ok(z.includes(regel), regel);
});

test('Das Format gilt bei jedem Lauf: Verstöße sind Fehler, Hinweise nicht', () => {
  const lauf = (...schalter) => spawnSync(process.execPath, [join(WURZEL, 'werkzeug', 'pruefen.mjs'), ...schalter], { encoding: 'utf8' });
  const alle = lauf('--hinweise', '--zaehlen');
  assert.equal(alle.status, 0, alle.stderr);
  assert.match(alle.stdout, /Prüfung: \d+ Rezepte, 0 Fehler, 0 Warnungen/);
  assert.ok(alle.stdout.includes('Je Regel:') && alle.stdout.includes('Hinweis: ['));
  const eins = lauf('--nur', 'waffeln');
  assert.equal(eins.status, 0, eins.stderr);
  assert.match(eins.stdout, /^Prüfung: 1 Rezepte/m);
  for (const falsch of [['--nur'], ['--nur', 'gibt-es-nicht'], ['--nur', '--ids']]) assert.equal(lauf(...falsch).status, 1, String(falsch));

  const ort = mkdtempSync(join(tmpdir(), 'format7-'));
  try {
    for (const d of ['rezepte', 'daten']) mkdirSync(join(ort, d));
    for (const d of ['vorrat.json', 'umrechnung.json', 'schritt-ids.json', 'schrittnummern-v1.json', 'abteilungen.json', 'verschieden.json', 'zutatennamen-v1.json']) cpSync(join(WURZEL, 'daten', d), join(ort, 'daten', d));
    const r = JSON.parse(readFileSync(join(WURZEL, 'rezepte', 'waffeln.json'), 'utf8'));
    const schreibe = () => { writeFileSync(join(ort, 'rezepte', 'waffeln.json'), JSON.stringify(r)); return pruefeAlles(ort, ['waffeln.json']).fehler; };
    assert.deepEqual(schreibe(), []);
    r.bausteine[0].schritte[0].hinweis = 'Ergibt 120 ml.';
    assert.match(schreibe().join(), /^\[zahl\] waffeln\.json/);
  } finally { rmSync(ort, { recursive: true, force: true }); }
});
