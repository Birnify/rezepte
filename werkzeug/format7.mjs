// Prüfregeln für das Rezeptformat der Stufe 7 (konzept-verbesserung.md 1.8, 4.2, 4.3, 5.1 bis 5.3, 15).
// Eingeschaltet mit: node werkzeug/pruefen.mjs --format7 [--streng] [--zaehlen]. Schreibregeln: konzept-rezeptformat.md, Abschnitt 8.
import { ohneKlammern } from './klammern.mjs';
import { mengenzahlen } from './mengenzahlen.mjs';
import { fehlendeKuerzel, TEILFARBEN } from './teilangaben.mjs';

export const UMRECHNUNG = 'daten/umrechnung.json';
export const LAENGEN = { text: 160, hinweis: 90, fertig: 90, 'vorab.hinweis': 60 };
export const OFEN_ARTEN = ['Umluft', 'Ober-/Unterhitze', 'Grill'];

/** Kurzname → was die Regel verlangt. */
export const REGELN = {
  zahl: 'Mengenzahl ohne Zutat steht in {…} oder {=…}',
  zahlwort: 'Zahlwort als Zahl, {…} oder {=…}',
  'zahl-nicht-fett': 'Menge einer Zutat ist fett, sonst rechnet die App sie nicht um',
  klammer: '{…} und {=…} richtig gebaut und am richtigen Ort',
  'portionen-zusatz': 'kein „(für n Portionen)" im Text',
  'fertig-form': '„fertig" ist ein Nebensatz: klein beginnen, kein Punkt',
  'fertig-fehlt': 'Ofen-Schritt mit Hände-frei-Timer hat „fertig"',
  'fertig-im-hinweis': 'das Fertig-Zeichen steht in „fertig", nicht im „hinweis"',
  'geraet-form': '„geraet" ist { name, grad, art } mit bekannter Art',
  'geraet-grad': '„grad" steht im Satz oder im Vorheiz-Schritt davor',
  'geraet-fehlt': 'Ofen-Schritt hat „geraet" (oder ausdrücklich null)',
  vorheizen: 'vor dem Garen im Ofen liegt eine Vorheiz-Wartezeit',
  laenge: 'Längen: Satz 160, hinweis 90, fertig 90, vorab.hinweis 60',
  abkuehlen: 'heißer Teil fürs Kühlen nennt das Abkühlen im vorab.hinweis',
  'brat-ende': 'Gebratenes steht im Anrichten, nicht am Ende eines Teils davor',
  'eier-teig': 'Eier neben Mehl stehen in Gramm',
  'gezaehlt-bruch': 'gezählte Zutaten: ganze oder halbe Stück',
  ansatz: '„ansatz" ist eine ganze Zahl und nicht kleiner als „portionen"',
  kuerzel: 'Teil ohne Foto hat ein eigenes Kürzel aus zwei Zeichen',
  farbkontrast: 'Teilfarbe 3:1 zu Weiß, Schrift darauf 4,5:1',
  einheiten: 'gleicher Zutatenname, gleiche Einheit in allen Rezepten',
  umrechnung: `${UMRECHNUNG} ist richtig gebaut`,
};

/** Diese bleiben auch mit --streng Hinweise: Ob etwas zu ändern ist, entscheidet der Blick ins Rezept. */
export const HINWEISE = ['brat-ende', 'eier-teig', 'einheiten'];
export const istHinweis = (m) => HINWEISE.includes(m.regel);

const istText = (w) => typeof w === 'string' && w.trim() !== '';
const istObjekt = (w) => w !== null && typeof w === 'object' && !Array.isArray(w);
const glatt = (text) => ohneKlammern(text).replaceAll('**', '');
/** Eine Zahl, wie sie im Text steht. */
const alsText = (n) => String(n).replace('.', ',');

// ---- Ofen ----

const OFEN = /(?<!\p{L})(back)?ofens?(?!\p{L})|Unterhitze|Umluft/iu; // nicht „ofenfest", „Ofentür", „Pizzaofen"
const GRILL = /(?<!\p{L})(backofen)?grill(s|funktion)?(?!\p{L})/iu;
const OFENVERB = /(?<!\p{L})(über|weiter|fertig|aus)?backen(?!\p{L})|(?<!\p{L})(rösten|gratinieren)(?!\p{L})/u;
const GRILLVERB = /(?<!\p{L})grillen(?!\p{L})/u;
const GARVERB = /(?<!\p{L})(weiter|fertig)?(garen|braten|schmoren|stocken)(?!\p{L})/u;
// Backen und Rösten auf dem Herd: Pfanne, Stufe, Fett, Rühren.
const HERD = /Stufe\s*\d|pfann|topf|waffel|trocken|je Seite|rütteln|rühr|wendend|schwenk|darin|ins Fett|in der Butter/iu;
const VORHEIZEN = /vorheiz|vorwärm|aufheiz|ofen\s[^.]*?auf\s[^.]*?(stellen|schalten|heizen)/iu;

/** Gasgrill und Pizzaofen stehen draußen und belegen den Backofen nicht: Grillen und Backen zählt dort nicht als Ofen. */
const kochtDraussen = (rezept) => [rezept, ...rezept.bausteine].flatMap((x) => x.geraete || []).some((g) => /(gas|holzkohle|kugel)-?grill|pizzaofen/i.test(g));

/** Zu jedem Schritt des Teils: Belegt er den Ofen? `geraet` entscheidet, `null` heißt ausdrücklich nein, sonst der Satz. */
function ofenSchritte(baustein, draussen) {
  let heiss = false;
  return baustein.schritte.map((s) => {
    const satz = glatt(s.text);
    const ohneHeraus = satz.replace(/aus dem (back)?ofen/giu, '');
    let ofen = OFEN.test(ohneHeraus) || (!draussen && (GRILL.test(ohneHeraus) || GRILLVERB.test(satz)));
    if (ofen || s.geraet) heiss = true;
    if (!ofen && !HERD.test(satz)) {
      ofen = (!draussen && OFENVERB.test(satz)) || (heiss && GARVERB.test(satz) && s.timer >= 5);
    }
    if (s.geraet !== undefined) ofen = s.geraet !== null;
    const vorheizen = ofen && VORHEIZEN.test(satz);
    if (!ofen && /aus dem (back)?ofen|herausnehmen/iu.test(satz)) heiss = false;
    return { s, satz, ofen, vorheizen };
  });
}

/** Alle Temperaturen eines Satzes als Spannen [von, bis]. */
const temperaturen = (satz) => [...satz.matchAll(/(\d+)(?:\s*[–-]\s*(\d+))?\s*°/g)].map(([, a, b]) => [Number(a), Number(b ?? a)]);

function pruefeOfen(rezept, baustein, alle, melde) {
  let vorheizer = null;
  let ohneGemeldet = false;
  for (const { s, satz, ofen, vorheizen } of ofenSchritte(baustein, kochtDraussen(rezept))) {
    if (!ofen) continue;
    const m = (regel, feld, text) => melde(regel, s, feld, text);
    const g = s.geraet;
    let gut = false;
    if (g === undefined) m('geraet-fehlt', 'geraet', 'der Satz klingt nach Ofen; { "name": "ofen", "grad": …, "art": … } eintragen, sonst null');
    else if (!istObjekt(g) || g.name !== 'ofen' || !Number.isInteger(g.grad) || g.grad < 30 || g.grad > 300
      || Object.keys(g).some((k) => !['name', 'grad', 'art'].includes(k))) {
      m('geraet-form', 'geraet', 'erwartet { "name": "ofen", "grad": 30 bis 300, "art": … } ohne weitere Felder');
    } else if (!OFEN_ARTEN.includes(g.art)) m('geraet-form', 'geraet', `Art „${g.art}" ist unbekannt (erlaubt: ${OFEN_ARTEN.join(', ')})`);
    else gut = true;
    if (gut) {
      const genannt = [satz, vorheizen ? '' : vorheizer ?? ''].flatMap(temperaturen);
      if (!genannt.some(([a, b]) => g.grad >= a && g.grad <= b)) m('geraet-grad', 'geraet', `${g.grad} °C steht weder im Satz noch im Vorheiz-Schritt davor`);
    }
    if (s.timer && s.frei === true && !istText(s.fertig)) m('fertig-fehlt', 'fertig', 'Ofen-Schritt mit Hände-frei-Timer braucht ein Fertig-Zeichen');
    if (vorheizen) {
      const wartezeit = s.waehrend ? alle.get(s.waehrend) : null;
      if (!(s.timer && s.frei === true) && !(wartezeit?.frei === true && wartezeit.timer >= 10)) {
        m('vorheizen', 'timer', 'Vorheizen ist eine Wartezeit: Timer 15 mit „frei": true, oder per „waehrend" in einer Wartezeit ab 10 Minuten');
      }
      vorheizer = satz;
    } else if (vorheizer === null && !ohneGemeldet) {
      m('vorheizen', 'text', 'kein Vorheiz-Schritt davor in diesem Teil');
      ohneGemeldet = true;
    }
  }
}

// ---- Texte ----

function pruefeZahlen(text, baustein, melde) {
  for (const z of mengenzahlen(text, baustein)) {
    const stelle = z.roh + (/^\**(\s+[\p{L}-]+){0,2}/u.exec(text.slice(z.bis))?.[0] ?? '').replaceAll('*', '');
    if (z.art === 'offen') melde('zahl', `„${stelle}": wächst sie mit den Portionen, {${z.roh}} schreiben, sonst {=${z.roh}}`);
    if (z.art === 'zahlwort') melde('zahlwort', `„${stelle}": wächst sie mit den Portionen, {${z.wert}} schreiben, sonst {=${z.roh}}`);
    if (z.art === 'ungefettet') melde('zahl-nicht-fett', `„${stelle}" ist die Menge von „${z.zutat.name}": samt Einheit fett setzen, sonst {=${z.roh}}`);
    if (z.art === 'klammer') melde('klammer', `„${z.roh}": ${z.grund}`);
  }
  if (/\(für \d+(,\d+)? Portion(en)?\)/.test(text)) melde('portionen-zusatz', 'den Zusatz „(für n Portionen)" streichen');
}

function pruefeTexte(baustein, melde) {
  const felder = baustein.schritte.flatMap((s) => ['text', 'hinweis', 'fertig'].map((feld) => [s, feld, s[feld]]));
  felder.push([null, 'vorab.hinweis', baustein.vorab.hinweis]);
  for (const [s, feld, text] of felder) {
    if (!istText(text)) continue;
    pruefeZahlen(text, baustein, (regel, was) => melde(regel, s, feld, was));
    const laenge = glatt(text).length;
    if (laenge > LAENGEN[feld]) melde('laenge', s, feld, `${laenge} Zeichen, höchstens ${LAENGEN[feld]}`);
  }
  for (const s of baustein.schritte) {
    if (istText(s.hinweis) && (/fertig, wenn/i.test(s.hinweis) || /^fertig(?!\p{L})/iu.test(s.hinweis))) {
      melde('fertig-im-hinweis', s, 'hinweis', 'das Fertig-Zeichen ins Feld „fertig" verschieben, ohne „Fertig, wenn"');
    }
    if (s.fertig === undefined) continue;
    const f = s.fertig;
    if (!istText(f)) melde('fertig-form', s, 'fertig', 'muss ein Text sein; ohne Fertig-Zeichen das Feld weglassen');
    else if (/^(\p{Lu}|fertig|wenn(?!\p{L}))/u.test(glatt(f)) || /[.!]\s*$/.test(f)) {
      melde('fertig-form', s, 'fertig', 'Nebensatz nach „Fertig, wenn": klein beginnen (mit Artikel), kein Punkt am Ende');
    }
  }
  const verboten = [['vorab.text', baustein.vorab.text], ['name', baustein.name],
    ...baustein.zutaten.flatMap((z) => [['zutaten.name', z.name], ['zutaten.vorbereitung', z.vorbereitung]])];
  for (const [feld, text] of verboten) {
    if (istText(text) && /[{}]/.test(text)) melde('klammer', null, feld, `„${text}": {…} gilt nur in text, hinweis, fertig und vorab.hinweis`);
  }
}

// ---- Teile ----

const HEISS = /Stufe\s*\d|(?<!\p{L})(auf|ein|an|weiter|fertig|mit)?(kochen|köcheln|braten|backen|rösten|schmoren|garen|dünsten|schwitzen|grillen|bräunen|erhitzen|erwärmen|schmelzen)(?!\p{L})|(?<!\p{L})ofen(?!\p{L})/iu;
const KALT = /kühl|kalt (und \p{L}+ )?(stellen|werden|abschrecken)|eiswasser|eiskalt|abschrecken|einfrieren|marinier|über nacht|(raum|zimmer)temperatur/iu;

/** Ist der Teil am Ende noch heiß? Zählt der letzte Schritt, der etwas dazu sagt: kühlen oder erhitzen. */
function endetHeiss(baustein) {
  for (const s of [...baustein.schritte].reverse()) {
    const satz = glatt(s.text);
    if (KALT.test(satz)) return false;
    if (HEISS.test(satz) || temperaturen(satz).some(([a]) => a >= 60)) return true;
  }
  return false;
}

const BRATEN = /(?<!\p{L})(an|mit|fertig|aus|durch|ein)?(braten|schwenken|rösten|arrosieren|sautieren|frittieren|grillen|glasieren|anschwitzen)(?!\p{L})|butter übergießen|ständig übergießen/iu;
const NACHSATZ = /küchenpapier|abtropfen|salzen|abschmecken|beiseite/iu;

/** Der Schritt, mit dem das Braten endet; Abtropfen, Salzen und Beiseitestellen danach zählen nicht. */
function bratEnde(baustein) {
  for (const s of [...baustein.schritte].reverse()) {
    if (BRATEN.test(glatt(s.text))) return s;
    if (!NACHSATZ.test(s.text)) return null;
  }
  return null;
}

const grundname = (z) => z.name.split(',')[0].trim();
const EI = /^(ei|eier|eigelbe?|eiweiße?|vollei)$/i;
const istMehl = (z) => /mehl/i.test(grundname(z)) && !/paniermehl/i.test(grundname(z)) || /^(semola|hartweizengrieß)/i.test(z.name);
const istPanade = (z) => /paniermehl|brösel|panko/i.test(z.name);

// Ganze Eier: pochiert, gekocht, gebraten oder zum Bestreichen. Dann zählt das Stück, nicht das Verhältnis zum Mehl.
const GANZES_EI = /pochier|verloren|wachsweich|hartgekocht|gekochte[ns]? ei|spiegelei|aufschlagen und einzeln|bestreich|bepinsel/i;
function bleibtGanz(z, baustein, titel) {
  if (GANZES_EI.test(`${z.name} ${z.vorbereitung ?? ''}`)) return true;
  const ganzesEi = /^ei(er)?$/i.test(grundname(z));
  if (ganzesEi && /(verlorene|pochierte|gekochte) eier|spiegelei/i.test(titel)) return true;
  const wort = ganzesEi ? /(?<!\p{L})(eiern?|ei|spiegelei\p{L}*)(?!\p{L})/iu : new RegExp(grundname(z).replace(/e$/, ''), 'i');
  return baustein.schritte.some((s) => glatt(s.text).split(/[.;]\s/).some((satz) => wort.test(satz) && GANZES_EI.test(satz)));
}

function pruefeZutaten(baustein, umrechnung, titel, melde) {
  const teig = baustein.zutaten.some(istMehl) && !baustein.zutaten.some(istPanade);
  for (const z of baustein.zutaten) {
    if (z.einheit !== null || z.menge === null) continue;
    if (teig && EI.test(grundname(z)) && !bleibtGanz(z, baustein, titel)) {
      const name = /^ei(er)?$/i.test(grundname(z)) ? 'Vollei' : grundname(z);
      const gramm = umrechnung?.[name]?.gramm?.['Stück'];
      melde('eier-teig', null, 'zutaten', `„${z.name}" steht neben Mehl: in Gramm angeben${gramm ? ` (${alsText(z.menge)} Stück ≈ ${alsText(z.menge * gramm)} g ${name})` : ''}`);
    }
    if (!Number.isInteger(z.menge * 2)) melde('gezaehlt-bruch', null, 'zutaten', `„${z.name}" ${alsText(z.menge)}: gezählt wird in ganzen oder halben Stück, sonst Gramm`);
  }
}

function pruefeKuerzel(rezept, melde) {
  const belegt = new Set();
  const vorschlaege = fehlendeKuerzel(rezept);
  for (const b of rezept.bausteine) {
    const m = (text) => melde('kuerzel', b, text);
    if (b.kuerzel === undefined || b.kuerzel === null) {
      if (b.bild) continue;
      const vorschlag = vorschlaege.get(b);
      m(`fehlt, der Teil hat kein Foto${vorschlag ? ` (Vorschlag „${vorschlag}")` : ''}`);
    } else if (typeof b.kuerzel !== 'string' || !/^\p{Lu}\p{Ll}$/u.test(b.kuerzel)) m(`„${b.kuerzel}": genau zwei Buchstaben, der erste groß, der zweite klein`);
    else if (belegt.has(b.kuerzel.toLocaleLowerCase('de'))) m(`„${b.kuerzel}" kommt im Rezept doppelt vor`);
    else belegt.add(b.kuerzel.toLocaleLowerCase('de'));
  }
}

/** Kontrast zweier Farben #RRGGBB nach WCAG. */
export function kontrast(a, b) {
  const hell = (farbe) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(farbe.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl + 0.05;
  };
  return Math.max(hell(a), hell(b)) / Math.min(hell(a), hell(b));
}

/** Ring gegen Weiß 3:1, Buchstaben auf der Fläche 4,5:1. Auf Gelb steht Schwarz, auf den übrigen Weiß. */
function pruefeFarbe(b, melde) {
  const zahl = (n) => n.toFixed(2).replace('.', ',');
  const ring = kontrast(b.farbe, '#FFFFFF');
  if (ring < 3) return melde(`${b.farbe} hat ${zahl(ring)}:1 zu Weiß, nötig 3:1 (ersetzen: node werkzeug/pruefen.mjs --farben)`);
  const schrift = Object.values(TEILFARBEN).find((x) => x.farbe === b.farbe.toUpperCase())?.schrift ?? '#FFFFFF';
  const buchstabe = kontrast(b.farbe, schrift);
  if (buchstabe < 4.5) melde(`${b.farbe}: Schrift ${schrift} hat darauf ${zahl(buchstabe)}:1, nötig 4,5:1`);
}

// ---- Rezept und Sammlung ----

/** Alle Meldungen zu einem Rezept: [{ regel, rezept, teil, schritt, feld, text }]. */
export function pruefeRezept7(rezept, umrechnung = {}) {
  const meldungen = [];
  const melde = (regel, teil, schritt, feld, text) => meldungen.push({ regel, rezept: rezept.id, teil, schritt, feld, text });
  const alle = new Map(rezept.bausteine.flatMap((b) => b.schritte.map((s) => [`${b.id}/${s.id}`, s])));

  if (rezept.ansatz !== undefined && !(Number.isInteger(rezept.ansatz) && rezept.ansatz >= rezept.portionen)) {
    melde('ansatz', null, null, 'ansatz', `muss eine ganze Zahl ab ${alsText(rezept.portionen)} (portionen) sein`);
  }
  for (const b of rezept.bausteine) {
    const imTeil = (regel, s, feld, text) => melde(regel, b.id, s?.id ?? null, feld, text);
    pruefeTexte(b, imTeil);
    pruefeOfen(rezept, b, alle, imTeil);
    pruefeZutaten(b, umrechnung, rezept.titel ?? '', imTeil);
    if (b.vorab.lagerung === 'Kühlschrank' && endetHeiss(b) && !/(ab|aus)kühl/i.test(b.vorab.hinweis ?? '')) {
      imTeil('abkuehlen', null, 'vorab.hinweis', 'der Teil endet heiß: „abkühlen lassen, binnen 2 Std. kalt stellen" aufnehmen');
    }
    const ende = b.vorab.tage === 0 && b !== rezept.bausteine.at(-1) ? bratEnde(b) : null;
    if (ende) imTeil('brat-ende', ende, 'text', 'Gebratenes wartet nicht: den Schritt ins Anrichten verschieben, per „waehrend" in eine Wartezeit');
    pruefeFarbe(b, (text) => imTeil('farbkontrast', null, 'farbe', text));
  }
  pruefeKuerzel(rezept, (regel, b, text) => melde(regel, b.id, null, 'kuerzel', text));
  return meldungen;
}

/** Einheiten, die sich ohne Tabelle ineinander umrechnen. Prise und Mengen ohne Zahl zählen nicht. */
const EINHEIT = { kg: 'g', l: 'ml', EL: 'ml', TL: 'ml', Zehen: 'Zehe', Zweige: 'Zweig', Blätter: 'Blatt', Scheiben: 'Scheibe', Dosen: 'Dose' };
const kaufeinheit = (z) => (z.einheit === null ? 'Stück' : EINHEIT[z.einheit] ?? z.einheit);

function pruefeEinheiten(rezepte, umrechnung, melde) {
  const orte = new Map(); // Name → Grundeinheit → { wie: geschriebene Einheiten, wo: Rezepte }
  for (const r of rezepte) for (const b of r.bausteine) for (const z of b.zutaten) {
    if (z.menge === null || /^Prisen?$/.test(z.einheit ?? '')) continue;
    if (!orte.has(z.name)) orte.set(z.name, new Map());
    const je = orte.get(z.name);
    const e = kaufeinheit(z);
    if (!je.has(e)) je.set(e, { wie: new Set(), wo: new Set() });
    je.get(e).wie.add(z.einheit ?? 'Stück');
    je.get(e).wo.add(r.id);
  }
  for (const [name, je] of [...orte].sort(([a], [b]) => a.localeCompare(b, 'de'))) {
    const bekannt = Object.keys(umrechnung?.[name]?.gramm ?? {});
    const offen = [...je.keys()].filter((e) => !(bekannt.length && (e === 'g' || bekannt.includes(e))));
    if (je.size < 2 || !offen.length) continue;
    const liste = [...je].sort((a, b) => b[1].wo.size - a[1].wo.size)
      .map(([, { wie, wo }]) => `${[...wie].join('/')} in ${[...wo].slice(0, 3).join(', ')}${wo.size > 3 ? ` und ${wo.size - 3} mehr` : ''}`).join('; ');
    melde('einheiten', 'zutaten', `„${name}": ${liste}. Angleichen oder in ${UMRECHNUNG} eintragen`);
  }
}

/** daten/umrechnung.json: { "Vollei": { "gramm": { "Stück": 50 }, "kauf": "Ei" } }; `gramm` nennt das Gewicht je Einheit. */
export function pruefeUmrechnung(umrechnung) {
  if (!istObjekt(umrechnung)) return ['die Datei fehlt oder enthält kein Objekt'];
  const einheiten = ['Stück', 'ml', 'Zehe', 'Zweig', 'Blatt', 'Scheibe', 'Dose', 'Bund', 'Glas', 'Päckchen'];
  return Object.entries(umrechnung).flatMap(([name, x]) => {
    const falsch = [];
    if (!/^\p{Lu}/u.test(name)) falsch.push(`„${name}" muss groß beginnen`);
    if (!istObjekt(x) || !istObjekt(x.gramm) || !Object.keys(x.gramm).length) return [...falsch, `„${name}" braucht „gramm" mit mindestens einer Einheit`];
    for (const k of Object.keys(x)) if (!['gramm', 'kauf'].includes(k)) falsch.push(`„${name}": Feld „${k}" ist unbekannt`);
    for (const [e, g] of Object.entries(x.gramm)) {
      if (!einheiten.includes(e)) falsch.push(`„${name}": Einheit „${e}" ist unbekannt (erlaubt: ${einheiten.join(', ')})`);
      if (!(typeof g === 'number' && Number.isFinite(g) && g > 0)) falsch.push(`„${name}": Gramm je ${e} muss eine Zahl größer 0 sein`);
    }
    if (x.kauf !== undefined && !(istText(x.kauf) && /^\p{Lu}/u.test(x.kauf))) falsch.push(`„${name}": „kauf" nennt die Ware, die man kauft, groß geschrieben`);
    return falsch;
  });
}

/** Alle Meldungen. Einheiten lassen sich nur über alle Rezepte vergleichen; `auswahl` lässt die Regel weg. */
export function pruefeFormat7(rezepte, umrechnung, auswahl = false) {
  const meldungen = rezepte.flatMap((r) => pruefeRezept7(r, umrechnung));
  const melde = (regel, feld, text) => meldungen.push({ regel, rezept: null, teil: null, schritt: null, feld, text });
  if (!auswahl) pruefeEinheiten(rezepte, umrechnung, melde);
  for (const text of pruefeUmrechnung(umrechnung)) melde('umrechnung', UMRECHNUNG, text);
  return meldungen;
}

export function zeile({ regel, rezept, teil, schritt, feld, text }) {
  const ort = [rezept ? `${rezept}.json` : 'alle Rezepte', [teil, schritt].filter(Boolean).join('/'), feld].filter(Boolean).join(', ');
  return `[${regel}] ${ort}: ${text}.`;
}

/** Die Übersicht für --zaehlen: Zahl je Regel, Hinweise getrennt, und die Summe je Rezept ohne Hinweise. */
export function zaehlung(meldungen) {
  const summe = (feld, liste = meldungen) => {
    const n = new Map();
    for (const m of liste) n.set(m[feld], (n.get(m[feld]) ?? 0) + 1);
    return n;
  };
  const jeRegel = summe('regel');
  const jeZeile = (regeln) => regeln.map((r) => `${String(jeRegel.get(r) ?? 0).padStart(5)}  ${r.padEnd(18)}${REGELN[r]}`);
  const zeilen = ['Je Regel:', ...jeZeile(Object.keys(REGELN).filter((r) => !HINWEISE.includes(r))), 'Hinweise, auch mit --streng kein Fehler:', ...jeZeile(HINWEISE)];
  zeilen.push('Je Rezept, ohne Hinweise:', ...[...summe('rezept', meldungen.filter((m) => !istHinweis(m)))].sort((a, b) => b[1] - a[1]).map(([r, n]) => `${String(n).padStart(5)}  ${r ?? '(über alle Rezepte)'}`));
  return zeilen;
}
