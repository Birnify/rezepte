// Rezepte finden: Filter, Reihenfolge, Trefferzeile (konzept-verbesserung.md 9.1, 9.2) und die Merkmale, an denen die Filter hängen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import './umgebung.mjs';
import { pruefeMerkmale, vomTier } from '../../werkzeug/merkmale.mjs';

const { daten } = await import('../js/modell/rezepte.js');
const f = await import('../js/modell/finden.js');
const { rezeptZeiten } = await import('../js/modell/tagesrechnung.js');
const { warnFlaechen } = await import('../js/ui/bausteine.js');

const rezept = (titel, kategorie, amTag, merkmale = [], tage = [0], zutaten = [], gesamt = amTag) => ({ id: titel, titel, untertitel: '', kategorie, merkmale,
  zeiten: { arbeit: 5, gesamt, amTag }, bausteine: tage.map((n) => ({ id: `t${n}`, name: 'Teil', vorab: { tage: n }, zutaten: zutaten.map((name) => ({ name })), schritte: [] })) });
const ordner = new URL('../../rezepte/', import.meta.url);
const echte = readdirSync(ordner).filter((d) => d.endsWith('.json')).map((d) => JSON.parse(readFileSync(new URL(d, ordner), 'utf8')));

const kunst = [
  rezept('Zwiebelkuchen', 'Backen', 60, ['vegetarisch']),
  rezept('Ananas', 'Dessert', 30, ['vorbereitbar', 'vegetarisch'], [1, 0]),
  rezept('Kürbissuppe', 'Vorspeise', 10, ['vorbereitbar', 'vegetarisch'], [2, 0]),
  rezept('Braten', 'Hauptspeise', 61),
  rezept('Apfelkompott', 'Dessert', 30, ['vegetarisch']),
  rezept('Ohne Zeit', 'Dessert', undefined)
];
const treffer = (auswahl) => { daten.rezepte = kunst; return f.trefferListe({ ...f.ALLES, ...auswahl }).map((r) => r.titel); };

test('Ohne Filter alle nach Namen; Kategorie, Merkmale und Suche schränken gemeinsam ein', () => {
  assert.deepEqual(treffer({}), ['Ananas', 'Apfelkompott', 'Braten', 'Kürbissuppe', 'Ohne Zeit', 'Zwiebelkuchen']);
  assert.deepEqual(treffer({ filter: ['vegetarisch', 'vorbereitbar'] }), ['Ananas', 'Kürbissuppe']);
  assert.deepEqual(treffer({ filter: ['vegetarisch'], kategorie: 'Dessert' }), ['Ananas', 'Apfelkompott']);
  assert.deepEqual(treffer({ filter: ['vegetarisch'], suche: 'kurbis' }), ['Kürbissuppe']);
  assert.deepEqual(treffer({ filter: ['bis30'], suche: 'zwiebel' }), []);
});

test('Zeitfilter: die Grenze gehört dazu, das Kürzeste zuerst, bei Gleichstand nach Namen; ohne Zeitangabe nicht dabei', () => {
  assert.deepEqual(treffer({ filter: ['bis30'] }), ['Kürbissuppe', 'Ananas', 'Apfelkompott']);
  assert.deepEqual(treffer({ filter: ['bis60'] }), ['Kürbissuppe', 'Ananas', 'Apfelkompott'], 'Gebackenes nur mit seiner Kategorie');
  assert.deepEqual(treffer({ filter: ['bis60'], kategorie: 'Backen' }), ['Zwiebelkuchen']);
  assert.deepEqual(treffer({ filter: ['bis60'], suche: 'ku' }), ['Kürbissuppe'], 'nach Zeit auch in der Suche');
});

test('Schalten: eine Kategorie, eine Zeit, dazu Merkmale; noch einmal getippt ist es wieder aus', () => {
  let a = f.schalteFilter(f.ALLES, 'bis30');
  a = f.schalteFilter(a, 'vegetarisch');
  a = f.schalteFilter(a, 'bis60');
  assert.deepEqual(a.filter, ['vegetarisch', 'bis60']);
  a = f.schalteFilter(a, 'bis60');
  assert.deepEqual(a.filter, ['vegetarisch']);
  a = f.schalteKategorie(a, 'Dessert');
  assert.equal(f.schalteKategorie(a, 'Backen').kategorie, 'Backen');
  assert.equal(f.schalteKategorie(a, 'Dessert').kategorie, null);
  assert.equal(f.schalteKategorie(a, '').kategorie, null);
  assert.deepEqual(f.ohneFilter({ ...a, suche: 'Kürbis' }), { suche: 'Kürbis', kategorie: null, filter: [] });
  assert.deepEqual(f.ALLES, { suche: '', kategorie: null, filter: [] }, 'die Vorlage bleibt, wie sie ist');
});

test('Trefferzeile: Zahl und was eingeengt ist; nichts gefunden nennt den Grund; ohne Auswahl keine', () => {
  const zeile = (auswahl, n) => f.trefferZeile({ ...f.ALLES, ...auswahl }, n);
  assert.equal(zeile({ suche: '  ' }, 111), null);
  assert.deepEqual(zeile({ kategorie: 'Vorspeise', filter: ['bis30'] }, 5), { titel: '5 Rezepte', text: 'Vorspeise, bis 30 Min. · kürzeste zuerst' });
  assert.deepEqual(zeile({ suche: 'Lachs ' }, 1), { titel: '1 Rezept', text: '„Lachs"' });
  assert.deepEqual(zeile({ filter: ['vorbereitbar', 'vegetarisch'] }, 9), { titel: '9 Rezepte', text: 'vegetarisch, vorbereitbar' });
  assert.deepEqual(zeile({ suche: 'Kürbis', kategorie: 'Dessert', filter: ['bis30'] }, 0), { titel: 'Nichts gefunden', text: 'für „Kürbis" in Dessert, bis 30 Min.' });
});

test('Zeit auf der Karte: Vorbereitung, sobald ein Teil an einem früheren Tag liegt als der letzte', () => {
  assert.deepEqual(f.kartenZeit(kunst[1]), { gesamt: 30, amTag: 30, vorbereitung: true });
  assert.deepEqual(f.kartenZeit(kunst[0]), { gesamt: 60, amTag: 60, vorbereitung: false });
  assert.deepEqual(f.kartenZeit(rezept('Beides gestern', 'Dessert', 20, [], [1, 1], [], 900)), { gesamt: 900, amTag: 20, vorbereitung: false });
});

test('Zeitfilter: zählt die Gesamtzeit und zeigt nur, was man isst; eine gewählte Kategorie gilt', () => {
  const alt = daten.rezepte;
  daten.rezepte = [
    rezept('Schnitzel', 'Hauptspeise', 25), rezept('Reis', 'Beilage', 20), rezept('Salat', 'Vorspeise', 10), rezept('Waffeln', 'Dessert', 30),
    rezept('Vinaigrette', 'Soßen', 10), rezept('Brühe', 'Fonds', 15), rezept('Fladen', 'Backen', 25),
    rezept('Mousse', 'Dessert', 5, [], [1, 0], [], 300), rezept('Schmorbraten', 'Hauptspeise', 20, [], [0], [], 240)
  ];
  const namen = (auswahl) => f.trefferListe({ ...f.ALLES, ...auswahl }).map((r) => r.titel);
  assert.deepEqual(namen({ filter: ['bis30'] }), ['Salat', 'Reis', 'Schnitzel', 'Waffeln'], 'ohne Soße, Fond, Gebackenes; nichts mit langer Gesamtzeit');
  assert.deepEqual(namen({ filter: ['bis30'], kategorie: 'Soßen' }), ['Vinaigrette']);
  assert.deepEqual(namen({ filter: ['bis30'], kategorie: 'Dessert' }), ['Waffeln']);
  daten.rezepte = alt;
});

test('Die Sammlung: Suche nach 9.1, Filter treffen, Kategorien bekannt', () => {
  daten.rezepte = echte.map((r) => ({ ...r, zeiten: rezeptZeiten(r) }));
  const ids = (auswahl) => f.trefferListe({ ...f.ALLES, ...auswahl }).map((r) => r.id);
  assert.ok(ids({ suche: 'Suppe' }).includes('kuerbissuppe-aus-geroestetem-hokkaido-sterne'), 'im Wortinneren');
  assert.equal(ids({ suche: 'Zitro' })[0], 'spaghettini-in-zitronenwasser', 'was im Namen steht, vor den Zutaten');
  assert.equal(ids({ suche: 'Suppe' })[0], 'kuerbissuppe-aus-geroestetem-hokkaido-sterne', 'im Namen, auch im Wortinneren');
  for (const wort of ['Hahnchen', 'Haehnchen']) assert.deepEqual(ids({ suche: wort }), ids({ suche: 'Hähnchen' }));
  assert.ok(ids({ suche: 'Fisch' }).includes('graved-lachs-mit-senf-dill'));
  assert.ok(ids({ suche: 'Fisch' }).includes('garnelen-pasta-mit-cocktailtomaten-und'));
  assert.ok(ids({ suche: 'schnell' }).includes('schnelles-haehnchenfrikassee'));
  assert.ok(!ids({ suche: 'schnell' }).includes('boeuf-bourguignon'), 'nicht der Schnellkochtopf');
  assert.deepEqual(ids({ suche: 'vegetarisch' }).length, ids({ filter: ['vegetarisch'] }).length);
  const kurze = f.trefferListe({ ...f.ALLES, filter: ['bis30'] }).map((r) => r.zeiten.gesamt);
  assert.ok(kurze.length > 5 && kurze.every((m, i) => m <= 30 && (!i || kurze[i - 1] <= m)));
  assert.ok(echte.every((r) => f.KATEGORIEN.includes(r.kategorie)));
});

test('Suche: Ein Merkmal zählt nur als ganzes Wort; nur Satzzeichen finden nichts', async () => {
  const { trefferRang } = await import('../js/modell/suche.js');
  const r = { titel: 'Nussbutter', kurztitel: 'Nussbutter', untertitel: '', kategorie: 'Sauce', merkmale: ['einfrierbar', 'vorbereitbar'], bausteine: [{ name: 'Butter', zutaten: [{ name: 'Butter' }] }] };
  assert.deepEqual(['ei', 'ein', 'vor', 'frier'].map((w) => trefferRang(r, w)), [null, null, null, null]);
  assert.deepEqual(['einfrierbar', 'vorbereitbar', 'butter'].map((w) => trefferRang(r, w)), [0, 0, 0]);
  assert.deepEqual(['%', '-', '!!!'].map((w) => trefferRang(r, w)), [null, null, null]);
  assert.equal(trefferRang(r, '  '), 0);
});

test('Merkmal „vegetarisch": Fleisch, Fisch, Fond, Gelatine, Schmalz, Worcestersauce nicht; Käse und pflanzlicher Ersatz schon', () => {
  const tier = (...namen) => vomTier(rezept('x', 'Beilage', 5, [], [0], namen));
  const nein = ['Speck, Südtiroler', 'Hühnerfond, hell', 'Kalbsfond', 'Brühe', 'Fleischbrühe', 'Blattgelatine', 'Gänseschmalz', 'Worcestershiresauce', 'Fischsauce',
    'Demi-Glace', 'Entenbrust, Barbarie', 'Mettenden', 'Brühefett, abgeschöpft', 'Garnelen, roh, mit Kopf', 'Kalbsoberschale', 'Austernsauce', 'Matjes'];
  assert.deepEqual(tier(...nein), nein);
  assert.deepEqual(tier('Gemüsebrühe', 'Gemüsefond', 'Gemüsebrühepulver', 'Fischsauce, vegan', 'Butterschmalz', 'Weißbrot ohne Rinde', 'Tomatenfruchtfleisch', 'Fleischtomaten',
    'Mozzarella', 'Emmentaler', 'Parmesan', 'Parmigiano Reggiano', 'Pecorino Romano DOP', 'Bergkäse', 'Emmentaler, Allgäuer', 'Vollei', 'Honig', 'Pflanzenöl', 'Polenta', 'Fondant'), []);
});

test('Merkmale prüfen: höchstens drei, bekannte, „vorbereitbar" passend zu den Teilen, „vegetarisch" passend zu den Zutaten', () => {
  const pruefe = (...x) => { const [fehler, warnungen] = [[], []]; pruefeMerkmale(rezept('x', 'Beilage', 5, ...x), 'x.json', fehler, warnungen); return { fehler, warnungen }; };
  assert.deepEqual(pruefe(['vegetarisch'], [0], ['Salz']), { fehler: [], warnungen: [] });
  assert.match(pruefe(['vegetarisch'], [0], ['Speck']).fehler.join(), /trotz Speck/);
  assert.match(pruefe([], [0], ['Salz']).warnungen.join(), /„vegetarisch" ergänzen/);
  assert.match(pruefe(['vegetarisch'], [1, 0], ['Salz']).fehler.join(), /vorbereitbar/);
  assert.match(pruefe(['vegetarisch', 'vorbereitbar'], [0], ['Salz']).fehler.join(), /vorbereitbar/);
  assert.match(pruefe(['vegan'], [0], ['Salz']).fehler.join(), /auch vegetarisch/);
  assert.match(pruefe(['vegetarisch', 'lecker'], [0], ['Salz']).fehler.join(), /unbekannt/);
  assert.match(pruefe(['vegetarisch', 'vegan', 'einfrierbar', 'vorbereitbar'], [1, 0], ['Salz']).fehler.join(), /4 Merkmale/);
});

test('„und n weitere Warnungen": zu sind zwei zu sehen, ein Knopf klappt den Rest auf; bis zwei gibt es ihn nicht', () => {
  const warnungen = (n) => Array.from({ length: n }, (_, i) => ({ text: `W${i}` }));
  const html = (n, offen) => warnFlaechen(warnungen(n), { offen, aktion: 'planWarnungen' });
  const zahl = (x) => x.match(/class="planwarnung"/g)?.length ?? 0;
  assert.equal(zahl(html(4, false)), 2);
  assert.match(html(4, false), /data-aktion="planWarnungen" aria-expanded="false"><span>und 2 weitere Warnungen</);
  assert.equal(zahl(html(4, true)), 4);
  assert.match(html(3, true), /aria-expanded="true"><span>und 1 weitere Warnung</);
  assert.doesNotMatch(html(2, true), /button/);
});
