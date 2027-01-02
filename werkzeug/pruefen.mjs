// Prüft alle Rezeptdateien gegen die Regeln aus dem Bauplan. Ohne Pakete.
// Aufruf: node werkzeug/pruefen.mjs
//         node werkzeug/pruefen.mjs --ids   vergibt vorher fehlende Schritt-IDs
//         node werkzeug/pruefen.mjs --kuerzel   trägt fehlende Kürzel der Teile ein, --farben ersetzt alte Teilfarben
//         --hinweise  zeigt auch, was kein Fehler ist, aber einen Blick ins Rezept lohnt; --zaehlen die Zahl je Regel und je Rezept
//         --nur <datei,…>   beschränkt alles auf diese Rezepte; andere Dateien werden weder gelesen noch geschrieben
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import './app-module.mjs';
import { vergibIds, nummer, TABELLE, ZAEHLER } from './schritt-ids.mjs';
import { ohneKlammern } from './klammern.mjs';
import { setzeKuerzel, setzeFarben } from './teilangaben.mjs';
import { pruefeMerkmale } from './merkmale.mjs';
import { pruefeFormat7, ohneTopfgrenze, topfOhneLiter, zaehlung, zeile, istHinweis, UMRECHNUNG } from './format7.mjs';
import { pruefeWasser } from './wasser.mjs';
import { pruefeWaren, ABTEILUNGEN, VERSCHIEDEN, ALTE_NAMEN } from './waren.mjs';

const { rezeptZeiten } = await import('../app/js/modell/tagesrechnung.js');
const { dabeiVon } = await import('../app/js/modell/rezepte.js');

export const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const KATEGORIEN = ['Vorspeise', 'Hauptspeise', 'Dessert', 'Backen', 'Beilage', 'Soßen', 'Fonds'];
const { anrichtenVon } = await import('../app/js/modell/menue.js');
/** Was dort entsteht, wird nicht zu einer Uhrzeit angerichtet. */
const OHNE_HAELT = ['Backen', 'Fonds'];
const ID_MUSTER = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SCHRITT_ID = /^s\d{2,}$/;

const istText = (w) => typeof w === 'string' && w.trim() !== '';
const istTextOderNull = (w) => w === null || typeof w === 'string';
const istZahl = (w) => typeof w === 'number' && Number.isFinite(w);
const istObjekt = (w) => w !== null && typeof w === 'object' && !Array.isArray(w);
const istTextliste = (w) => Array.isArray(w) && w.every(istText);

const WARTEN = /(?<!\p{L})(ruhen|entspannen|ziehen|durchziehen|quellen|gehen lassen|einweichen|wässern|marinieren|(ab|aus)kühlen|einfrieren|gefrieren|aufkochen)(?!\p{L})|kühlschrank|kühlen|kalt stellen|tiefkühl|salzwasser legen|(zimmer|raum)temperatur|zum kochen bringen|auf \*{0,2}ring \d|druck[^.]*abbauen/iu;
const GAREN = /(?<!\p{L})(\p{L}*(backen|braten|schmoren|rösten|garen|köcheln|dämpfen|dünsten|grillen|simmern)|einkochen|reduzieren|pochieren|(?<!zum |nicht |mehr )kochen)(?!\p{L})|ofen(?!\p{L})|(?<!\d)([5-9]\d|\d{3})\s*°/iu;
/** Eine Wartezeit, in der es nichts zu prüfen gibt: ruhen, kühlen, ziehen, marinieren, quellen, gehen, Druck halten oder abbauen, aufkochen. */
export function reineWartezeit(text) {
  if (!WARTEN.test(text) || GAREN.test(text)) return false;
  // „auf Stufe 4 ziehen" ist Garen. Eine Stufe gehört nur zum Druckhalten („auf Ring 2") und zum Aufkochen.
  return !/stufe\s*\d/i.test(text) || /ring \d|aufkochen|zum kochen bringen/i.test(text);
}
/** Einkochen auf eine genannte Menge („auf ca. **{120} ml** einkochen"): Die Menge ist das Fertig-Zeichen. */
export const nenntEndmenge = (text) => /auf (ca\. )?\*\*\{?=?\d[\d.,]*\}? (ml|l)\*\* einkochen/i.test(text);

function pruefeBild(pfad, wo, fehler) {
  if (pfad === null) return;
  if (!istText(pfad) || !pfad.startsWith('bilder/') || pfad.includes('..')) {
    fehler.push(`${wo}: „bild" muss null oder ein Pfad unter bilder/ sein.`);
  } else if (!existsSync(join(WURZEL, pfad))) {
    fehler.push(`${wo}: Bilddatei „${pfad}" fehlt.`);
  }
}

const FARBEN = 'bilder/klein/farben.json';
/** Wo das Vorschaubild eines Fotos liegt; die App leitet ihn genauso ab (`kleinesFoto` in app/js/helfer.js). */
export const kleinerPfad = (bild) => bild.replace(/^bilder\//, 'bilder/klein/');

/** Mittlere Farbe je Foto, das auch ein Vorschaubild hat; der Rest ist eine Warnung, die App nimmt dort das große Foto. */
function pruefeVorschau(wurzel, rezepte, warnungen) {
  const datei = join(wurzel, FARBEN);
  let farben = {};
  if (existsSync(datei)) {
    try { farben = JSON.parse(readFileSync(datei, 'utf8')); } catch (e) { warnungen.push(`${FARBEN}: kein gültiges JSON (${e.message}).`); }
  }
  const bilder = new Set(rezepte.flatMap((r) => [r, ...(r?.bausteine ?? []), ...(Array.isArray(r?.sachen) ? r.sachen : [])]).map((x) => x?.bild).filter(istText));
  const gut = {};
  for (const bild of bilder) {
    const farbe = farben[bild];
    if (/^#[0-9a-f]{6}$/.test(farbe) && existsSync(join(wurzel, kleinerPfad(bild)))) gut[bild] = farbe;
    else warnungen.push(`${bild}: Vorschaubild oder Farbe fehlt (erzeugen: python grafik/vorschaubilder.py).`);
  }
  return gut;
}

/** Der Zweck einer Zutat, wie ihn die Kochkarte zeigt: „für die Pilze", höchstens 24 Zeichen. */
const ZWECK = /^(?=.{1,24}$)(für|zum|zur) /;

const EILIG = /(?<!\p{L})(sofort|zügig|rasch|unterheben|gleich danach|noch (heiß|warm)\p{L}*)(?!\p{L})/iu;

/** `direkt`: Der Schritt duldet keine Pause nach dem davor; die Kochfolge legt nichts dazwischen. `false` heißt: geprüft, er kann warten. */
function pruefeDirekt(s, davor, teil, wo, fehler, warnungen) {
  const in_ = davor?.waehrend?.startsWith?.(`${teil}/`) ? davor.waehrend : null;
  const nachWartezeit = davor && s.waehrend !== `${teil}/${davor.id}` && (davor.frei === true || (in_ !== null && s.waehrend !== in_));
  if (s.direkt === undefined) {
    if (davor && !nachWartezeit && s.frei !== true && EILIG.test(s.text)) warnungen.push(`${wo}: klingt eilig, aber „direkt" fehlt (true: keine Pause nach dem Schritt davor; false: geprüft, er kann warten).`);
    return;
  }
  if (typeof s.direkt !== 'boolean') fehler.push(`${wo}: „direkt" muss true oder false sein.`);
  else if (s.direkt && !davor) fehler.push(`${wo}: „direkt" am ersten Schritt, davor steht nichts.`);
  else if (s.direkt && s.frei === true) fehler.push(`${wo}: „direkt" an einem Schritt mit freien Händen; er kommt ohnehin sofort.`);
  else if (s.direkt && nachWartezeit) fehler.push(`${wo}: „direkt" nach einer Wartezeit; dazwischen kann Zeit liegen.`);
}

/** `wartet`: so viele Minuten darf der Teil vor diesem Schritt stehen, etwa warm im Topf vor dem Teller; nicht mitten in einer Kette. */
function pruefeWartet(s, davor, wo, fehler) {
  if (s.wartet === undefined) return;
  if (!(Number.isInteger(s.wartet) && s.wartet >= 2 && s.wartet <= 60)) fehler.push(`${wo}: „wartet" muss eine ganze Zahl von 2 bis 60 sein (Minuten, die der Teil davor stehen darf).`);
  else if (!davor || s.direkt || s.waehrend) fehler.push(`${wo}: „wartet" geht nicht am ersten Schritt, nicht mit „direkt" und nicht in einer Wartezeit.`);
}

const istKurzerName = (w) => istText(w) && w === w.trim() && w.length >= 2 && w.length <= 24;

/** `sachen` am Rezept: [{ id, name, bild? }]. Die ID eines Teils ist erlaubt, sie gibt ihm im Kochmodus einen kurzen Namen (app/js/modell/sache.js). */
function pruefeSachen(sachen, datei, fehler) {
  if (sachen === undefined) return;
  if (!Array.isArray(sachen)) return void fehler.push(`${datei}: „sachen" muss eine Liste aus { id, name, bild? } sein.`);
  const ids = new Set();
  sachen.forEach((x, i) => {
    const wo = `${datei}, Sache „${x?.id ?? i + 1}"`;
    if (!istObjekt(x)) return fehler.push(`${wo}: ist kein Objekt.`);
    if (!istText(x.id) || !ID_MUSTER.test(x.id)) fehler.push(`${wo}: id fehlt oder enthält unerlaubte Zeichen.`);
    else if (x.id === 'ganz') fehler.push(`${wo}: id „ganz" ist vergeben.`);
    else if (ids.has(x.id)) fehler.push(`${wo}: id kommt in „sachen" doppelt vor.`);
    ids.add(x.id);
    if (!istKurzerName(x.name)) fehler.push(`${wo}: „name" braucht 2 bis 24 Zeichen.`);
    if (x.bild !== undefined) pruefeBild(x.bild, wo, fehler);
    const fremd = Object.keys(x).filter((k) => !['id', 'name', 'bild'].includes(k));
    if (fremd.length) fehler.push(`${wo}: kennt nur id, name und bild, nicht „${fremd.join('", „')}".`);
  });
}

/** `sache` und `timername` am Schritt; `bekannt`: die IDs der Teile und der Einträge in `sachen`. */
function pruefeSache(s, bekannt, wo, fehler) {
  if (s.sache !== undefined && !bekannt.has(s.sache)) fehler.push(`${wo}: „sache" nennt „${s.sache}", weder einen Teil noch einen Eintrag in „sachen".`);
  if (s.timername === undefined) return;
  if (!s.timer) fehler.push(`${wo}: „timername" steht nur an Schritten mit Timer.`);
  if (!istKurzerName(s.timername)) fehler.push(`${wo}: „timername" braucht 2 bis 24 Zeichen.`);
}

/** In einem Teil, der Sachen nennt: Fehlt an einem Schritt die Angabe, heißt er still wie der Teil; gleiche Ware braucht ihren Zweck. */
function pruefeSammelteil(b, wo, warnungen) {
  const sachen = new Set(b.schritte.map((s) => s?.sache).filter((x) => x !== undefined));
  if (!sachen.size) return;
  const ohne = b.schritte.filter((s) => istObjekt(s) && s.sache === undefined);
  if (ohne.length) warnungen.push(`${wo}: „sache" fehlt an ${ohne.map((s) => s.id ?? '?').join(', ')}; in einem Teil haben alle Schritte die Angabe oder keiner.`);
  const waren = new Map();
  for (const z of Array.isArray(b.zutaten) ? b.zutaten : []) {
    const ware = istText(z?.name) ? z.name.split(',')[0].trim() : null;
    if (ware) waren.set(ware, [...(waren.get(ware) ?? []), z]);
  }
  for (const [ware, alle] of waren) {
    if (alle.length > 1 && !alle.every((z) => ZWECK.test(z.vorbereitung))) warnungen.push(`${wo}: „${ware}" kommt ${alle.length}-mal vor; jede braucht ihren Zweck in „vorbereitung" (beginnt mit „für", „zum" oder „zur", höchstens 24 Zeichen).`);
  }
}

function pruefeName(name, wo, fehler) {
  if (!istText(name)) fehler.push(`${wo}: Zutatenname fehlt.`);
  else if (!/^\p{Lu}/u.test(name)) fehler.push(`${wo}: Zutatenname „${name}" muss groß beginnen.`);
}

// „braucht": IDs anderer Teile desselben Rezepts, ohne Kreis.
function pruefeBraucht(bausteine, datei, fehler) {
  const teile = new Map(bausteine.filter(istObjekt).map((b) => [b.id, b]));
  const gebraucht = (id) => {
    const liste = teile.get(id)?.braucht;
    return Array.isArray(liste) ? liste.filter((z) => z !== id && teile.has(z)) : [];
  };
  for (const [id, b] of teile) {
    if (b.braucht === undefined) continue;
    const wo = `${datei}, Baustein „${id}"`;
    if (!istTextliste(b.braucht)) {
      fehler.push(`${wo}: „braucht" muss eine Liste von Baustein-IDs sein.`);
      continue;
    }
    for (const z of b.braucht) {
      if (z === id || !teile.has(z)) fehler.push(`${wo}: „braucht" nennt „${z}", keinen anderen Baustein des Rezepts.`);
    }
    const offen = gebraucht(id);
    const gesehen = new Set();
    while (offen.length) {
      const z = offen.pop();
      if (z === id) {
        fehler.push(`${wo}: „braucht" bildet einen Kreis.`);
        break;
      }
      if (gesehen.has(z)) continue;
      gesehen.add(z);
      offen.push(...gebraucht(z));
    }
  }
}

export function pruefeRezept(r, datei, fehler, warnungen) {
  const f = (text) => fehler.push(`${datei}: ${text}`);
  if (!istObjekt(r)) return f('Die Datei muss genau ein Rezept-Objekt enthalten.');

  for (const feld of ['id', 'titel', 'kurztitel', 'untertitel', 'kategorie', 'status']) {
    if (!istText(r[feld])) f(`Pflichtfeld „${feld}" fehlt oder ist leer.`);
  }
  if (istText(r.id)) {
    if (!ID_MUSTER.test(r.id)) f(`id „${r.id}" darf nur Kleinbuchstaben, Ziffern und Bindestriche enthalten.`);
    if (`${r.id}.json` !== datei) f(`Dateiname passt nicht zur id „${r.id}" (erwartet ${r.id}.json).`);
  }
  if (istText(r.kategorie) && !KATEGORIEN.includes(r.kategorie)) {
    f(`Kategorie „${r.kategorie}" ist unbekannt (erlaubt: ${KATEGORIEN.join(', ')}).`);
  }
  if (!istZahl(r.portionen) || r.portionen <= 0) f('„portionen" muss eine Zahl größer 0 sein.');
  // `gesamt` und `amTag` errechnet der Bau aus den Schritten; eingetragen dienen sie nur noch zum Vergleich (zeitHinweise).
  if (!istObjekt(r.zeiten) || !istZahl(r.zeiten.arbeit) || ['arbeit', 'gesamt', 'amTag'].some((k) => r.zeiten[k] !== undefined && !(istZahl(r.zeiten[k]) && r.zeiten[k] >= 0))) {
    f('„zeiten" braucht die Zahl arbeit (Minuten); gesamt und amTag dürfen fehlen.');
  }
  for (const feld of ['merkmale', 'notizen', 'geraete']) {
    if (!istTextliste(r[feld])) f(`„${feld}" muss eine Liste von Texten sein.`);
  }
  if (typeof r.quelle !== 'string') f('„quelle" muss ein Text sein (darf leer sein).');
  if (r.bewertung !== null && !istZahl(r.bewertung)) f('„bewertung" muss eine Zahl oder null sein.');
  if (!Array.isArray(r.gekocht)) f('„gekocht" muss eine Liste sein.');
  if (r.bild === undefined) f('Pflichtfeld „bild" fehlt (Pfad oder null).');
  else pruefeBild(r.bild, datei, fehler);

  if (!Array.isArray(r.bausteine) || r.bausteine.length === 0) return f('„bausteine" muss eine nicht leere Liste sein.');

  pruefeSachen(r.sachen, datei, fehler);
  const sachen = new Set([...r.bausteine, ...(Array.isArray(r.sachen) ? r.sachen : [])].map((x) => x?.id).filter(istText));
  const bausteinIds = new Set();
  const fruehere = new Map(); // „teil/schritt" → der Schritt, für `waehrend`
  let index = 0;

  r.bausteine.forEach((b, i) => {
    if (!istObjekt(b)) return f(`Baustein ${i + 1} ist kein Objekt.`);
    const wo = `${datei}, Baustein „${b.id ?? i + 1}"`;
    const bf = (text) => fehler.push(`${wo}: ${text}`);
    if (!istText(b.id) || !ID_MUSTER.test(b.id)) bf('id fehlt oder enthält unerlaubte Zeichen.');
    else if (b.id === 'ganz') bf('id „ganz" ist vergeben: Unter #/rezept/<rezept>/ganz steht das ganze Rezept.');
    else if (bausteinIds.has(b.id)) bf('id kommt im Rezept doppelt vor.');
    else bausteinIds.add(b.id);
    if (!istText(b.name)) bf('„name" fehlt.');
    if (!/^#[0-9a-fA-F]{6}$/.test(b.farbe ?? '')) bf('„farbe" muss die Form #RRGGBB haben.');
    if (b.bild !== undefined) pruefeBild(b.bild, wo, fehler);
    const v = b.vorab;
    if (!istObjekt(v) || !Number.isInteger(v.tage) || v.tage < 0 || !istText(v.text)
      || !istTextOderNull(v.lagerung) || !istTextOderNull(v.hinweis)) {
      bf('„vorab" braucht tage (ganze Zahl ab 0), text, lagerung und hinweis (Text oder null).');
    }
    if (!istTextliste(b.merkmale)) bf('„merkmale" muss eine Liste von Texten sein.');
    if (b.zukaufen !== null) {
      const z = b.zukaufen;
      if (!istObjekt(z) || !istZahl(z.menge) || !istTextOderNull(z.einheit)) {
        bf('„zukaufen" muss null oder ein Objekt mit name, menge und einheit sein.');
      } else pruefeName(z.name, `${wo}, zukaufen`, fehler);
    }

    if (!Array.isArray(b.zutaten)) bf('„zutaten" muss eine Liste sein.');
    else b.zutaten.forEach((z, j) => {
      const zwo = `${wo}, Zutat ${j + 1}`;
      if (!istObjekt(z)) return fehler.push(`${zwo}: ist kein Objekt.`);
      pruefeName(z.name, zwo, fehler);
      if (z.menge !== null && !(istZahl(z.menge) && z.menge > 0)) fehler.push(`${zwo}: „menge" muss eine Zahl größer 0 oder null sein.`);
      if (!istTextOderNull(z.einheit)) fehler.push(`${zwo}: „einheit" muss ein Text oder null sein.`);
      if (z.vorrat !== undefined && typeof z.vorrat !== 'boolean') fehler.push(`${zwo}: „vorrat" muss true oder false sein.`);
    });

    if (!Array.isArray(b.schritte) || b.schritte.length === 0) return bf('„schritte" muss eine nicht leere Liste sein.');
    const schrittIds = new Set();
    b.schritte.forEach((s, j) => {
      const swo = `${wo}, Schritt ${j + 1} (Nr. ${index} im Rezept)`;
      index += 1;
      if (!istObjekt(s) || !istText(s.text) || !istText(s.text.replaceAll('**', ''))) {
        return fehler.push(`${swo}: Schritt ist leer.`);
      }
      if (s.id === undefined) fehler.push(`${swo}: „id" fehlt (vergeben: node werkzeug/pruefen.mjs --ids).`);
      else if (typeof s.id !== 'string' || !SCHRITT_ID.test(s.id)) fehler.push(`${swo}: „id" muss die Form s01, s02 … haben.`);
      else if (schrittIds.has(s.id)) fehler.push(`${swo}: „id" ${s.id} kommt im Baustein doppelt vor.`);
      schrittIds.add(s.id);
      if ((s.text.split('**').length - 1) % 2 !== 0) fehler.push(`${swo}: „**" ist nicht paarweise gesetzt.`);
      const laenge = ohneKlammern(s.text).replaceAll('**', '').length;
      if (laenge > 160) warnungen.push(`${swo}: ${laenge} Zeichen, besser teilen.`);
      if (s.timer !== null && !(istZahl(s.timer) && s.timer > 0)) fehler.push(`${swo}: „timer" muss Minuten größer 0 oder null sein.`);
      const hatTimer = istZahl(s.timer) && s.timer > 0;
      if (s.frei !== undefined && typeof s.frei !== 'boolean') fehler.push(`${swo}: „frei" muss true oder false sein.`);
      if (s.frei !== undefined && !hatTimer) fehler.push(`${swo}: „frei" steht nur an Schritten mit Timer.`);
      if (s.frei === undefined && hatTimer) fehler.push(`${swo}: Timer ohne „frei".`);
      if (s.frei === true && !istText(s.hinweis) && !istText(s.fertig) && !reineWartezeit(s.text) && !nenntEndmenge(s.text)) warnungen.push(`${swo}: „frei" ohne Fertig-Zeichen in „fertig".`);
      if (s.waehrend !== null) {
        const ziel = typeof s.waehrend === 'string' ? fruehere.get(s.waehrend) : undefined;
        if (!ziel) fehler.push(`${swo}: „waehrend" muss null sein oder einen früheren Schritt als „teil/schritt" nennen.`);
        else if (!ziel.timer || ziel.frei !== true) fehler.push(`${swo}: „waehrend" nennt ${s.waehrend}, einen Schritt ohne Hände-frei-Timer.`);
      }
      pruefeDirekt(s, b.schritte[j - 1], b.id, swo, fehler, warnungen);
      pruefeWartet(s, b.schritte[j - 1], swo, fehler);
      pruefeSache(s, sachen, swo, fehler);
      fruehere.set(`${b.id}/${s.id}`, s);
    });
    pruefeSammelteil(b, wo, warnungen);
    // `arbeit` ist die ganze Zeit, in der man am Teil steht: Weniger als das Dabeibleiben kann es nicht sein.
    const dabei = b.schritte.every(istObjekt) ? dabeiVon(b) : 0;
    if (istZahl(b.arbeit) && b.arbeit < dabei) warnungen.push(`${wo}: „arbeit" ${b.arbeit} Min., allein die Timer mit Dabeibleiben ergeben ${dabei}.`);
  });
  pruefeBraucht(r.bausteine, datei, fehler);
  pruefeHaelt(r, datei, fehler, warnungen);
  if (istTextliste(r.merkmale)) pruefeMerkmale(r, datei, fehler, warnungen);
}

/** `haelt`: so viele Minuten darf der fertige Teil stehen. Gebraucht wird es vor allem am letzten Teil, der serviert wird; Gebäck, Fonds und was Tage vorher fertig sein darf, dürfen ohne. */
function pruefeHaelt(r, datei, fehler, warnungen) {
  for (const b of r.bausteine) {
    if (b.haelt !== undefined && !(Number.isInteger(b.haelt) && b.haelt >= 2 && b.haelt <= 240)) fehler.push(`${datei}, Baustein „${b.name || b.id}": „haelt" muss eine ganze Zahl von 2 bis 240 sein (Minuten, die der fertige Teil stehen darf).`);
  }
  if (OHNE_HAELT.includes(r.kategorie) || !r.bausteine.every((b) => Array.isArray(b.schritte))) return;
  const letzter = anrichtenVon(r);
  if (letzter && !letzter.vorab?.tage && letzter.haelt === undefined) warnungen.push(`${datei}, Baustein „${letzter.name || letzter.id}": „haelt" fehlt am letzten Teil: Wie viele Minuten darf er fertig stehen?`);
}

/** Der Zähler gegen Rezepte und Tabelle: Liegt er unter einer ID, käme sie beim nächsten Vergeben ein zweites Mal. */
function pruefeZaehler(rezepte, schrittnummern, zaehler, fehler) {
  const falsch = (rid, teil, id) => {
    if (nummer(id) > (zaehler[rid]?.[teil] ?? 0)) fehler.push(`${ZAEHLER}: ${rid}, ${teil}/${id} liegt über dem Zähler (${zaehler[rid]?.[teil] ?? 'fehlt'}). IDs vergibt nur --ids.`);
  };
  for (const r of rezepte) for (const b of r.bausteine) for (const s of b.schritte) falsch(r.id, b.id, s.id);
  for (const [rid, namen] of Object.entries(schrittnummern)) for (const name of namen) falsch(rid, ...name.split('/'));
}

function liesJson(pfad, name, fehler) {
  try {
    return JSON.parse(readFileSync(pfad, 'utf8'));
  } catch (e) {
    fehler.push(`${name}: Datei fehlt oder ist kein gültiges JSON (${e.message}).`);
    return undefined;
  }
}

/** `nur`: Dateinamen, auf die sich die Prüfung beschränkt; ohne Angabe alle. */
export function pruefe(wurzel = WURZEL, nur = null) {
  const fehler = [];
  const warnungen = [];
  const rezepte = [];
  const ordner = join(wurzel, 'rezepte');
  const dateien = existsSync(ordner) ? readdirSync(ordner).filter((d) => d.endsWith('.json')).sort() : [];
  if (dateien.length === 0) fehler.push('Keine Rezeptdateien in rezepte/ gefunden.');

  const ids = new Set();
  for (const datei of nur ?? dateien) {
    const rezept = liesJson(join(ordner, datei), datei, fehler);
    if (rezept === undefined) continue;
    pruefeRezept(rezept, datei, fehler, warnungen);
    if (istText(rezept?.id)) {
      if (ids.has(rezept.id)) fehler.push(`${datei}: id „${rezept.id}" ist doppelt vergeben.`);
      ids.add(rezept.id);
    }
    rezepte.push(rezept);
  }

  const vorrat = liesJson(join(wurzel, 'daten', 'vorrat.json'), 'daten/vorrat.json', fehler);
  if (vorrat !== undefined && !istTextliste(vorrat)) fehler.push('daten/vorrat.json: muss eine Liste von Texten sein.');

  // Ohne die eingefrorene Tabelle könnte die App laufendes Kochen aus Format 1 nicht übernehmen.
  const schrittnummern = liesJson(join(wurzel, TABELLE), TABELLE, fehler);
  if (schrittnummern !== undefined && !(istObjekt(schrittnummern) && Object.values(schrittnummern).every(istTextliste))) {
    fehler.push(`${TABELLE}: muss je Rezept eine Liste „teil/schritt" enthalten.`);
  }

  const zaehler = liesJson(join(wurzel, ZAEHLER), ZAEHLER, fehler);
  if (zaehler !== undefined && !(istObjekt(zaehler) && Object.values(zaehler).every((x) => istObjekt(x) && Object.values(x).every(Number.isInteger)))) {
    fehler.push(`${ZAEHLER}: muss je Rezept und Baustein die höchste vergebene Nummer enthalten.`);
  } else if (zaehler && fehler.length === 0) pruefeZaehler(rezepte, schrittnummern, zaehler, fehler);

  const abteilungen = liesJson(join(wurzel, ABTEILUNGEN), ABTEILUNGEN, fehler);
  if (abteilungen !== undefined && !(istObjekt(abteilungen) && Object.values(abteilungen).every(istTextliste))) fehler.push(`${ABTEILUNGEN}: muss je Abteilung eine Liste von Waren enthalten.`);
  const verschieden = liesJson(join(wurzel, VERSCHIEDEN), VERSCHIEDEN, fehler);
  if (verschieden !== undefined && !(Array.isArray(verschieden) && verschieden.every(istTextliste))) fehler.push(`${VERSCHIEDEN}: muss eine Liste von Listen sein.`);
  const alteNamen = liesJson(join(wurzel, ALTE_NAMEN), ALTE_NAMEN, fehler);
  if (alteNamen !== undefined && !(istObjekt(alteNamen) && Object.values(alteNamen).every((x) => istObjekt(x) && Object.values(x).every(istText)))) fehler.push(`${ALTE_NAMEN}: muss je „rezept/teil" den alten Namen je Zutat enthalten.`);

  const bildfarben = pruefeVorschau(wurzel, rezepte, warnungen);

  return { fehler, warnungen, rezepte, vorrat, schrittnummern, bildfarben, abteilungen, verschieden, alteNamen };
}

export function melde({ fehler, warnungen, rezepte }) {
  for (const w of warnungen) console.warn(`Warnung: ${w}`);
  for (const f of fehler) console.error(`Fehler: ${f}`);
  console.log(`Prüfung: ${rezepte.length} Rezepte, ${fehler.length} Fehler, ${warnungen.length} Warnungen.`);
}

const weitAb = (a, b) => Math.abs(a - b) > Math.max(30, 0.3 * Math.min(a, b));
/** Wo die errechneten Zeiten weit von den eingetragenen abliegen, stimmt oft ein Timer, `frei` oder `arbeit` nicht. Nur Hinweise. */
export function zeitHinweise(r) {
  const errechnet = rezeptZeiten(r);
  const melde = (feld, text) => ({ regel: 'zeiten', rezept: r.id, teil: null, schritt: null, feld, text });
  return ['gesamt', 'amTag'].filter((k) => istZahl(r.zeiten[k]) && weitAb(r.zeiten[k], errechnet[k]))
    .map((k) => melde(`zeiten.${k}`, `${r.zeiten[k]} Min. eingetragen, die Schritte ergeben ${errechnet[k]}`));
}

/**
 * Alle Regeln, wie sie für den Bau und den Aufruf gelten: `pruefe` und, wenn die Dateien an sich stimmen, das Rezeptformat aus
 * format7.mjs. Dessen Verstöße stehen in `fehler`; `hinweise` nennt, was nur der Blick ins Rezept entscheidet.
 */
export function pruefeAlles(wurzel = WURZEL, nur = null) {
  const ergebnis = pruefe(wurzel, nur);
  if (ergebnis.fehler.length) return { ...ergebnis, meldungen: [], hinweise: [] };
  // Fehlt die Datei, meldet das die Regel „umrechnung".
  const umrechnung = liesJson(join(wurzel, UMRECHNUNG), UMRECHNUNG, []);
  const meldungen = pruefeFormat7(ergebnis.rezepte, umrechnung, !!nur);
  ergebnis.warnungen.push(...ergebnis.rezepte.filter(ohneTopfgrenze)
    .map((r) => `${r.id}.json: kocht im Schnellkochtopf, aber „portionenBis" fehlt (so viele Portionen passen in einem Durchgang hinein).`),
    ...ergebnis.rezepte.filter(topfOhneLiter).map((r) => `${r.id}.json: Größe nicht lesbar an „${topfOhneLiter(r)}" (richtig: „Schnellkochtopf (6 l)").`));
  // Die Waren lassen sich nur über alle Rezepte vergleichen.
  if (!nur && umrechnung) ergebnis.warnungen.push(...pruefeWaren(ergebnis.rezepte, { ...ergebnis, umrechnung }));
  meldungen.push(...ergebnis.rezepte.flatMap(zeitHinweise));
  const wasser = pruefeWasser(ergebnis.rezepte);
  ergebnis.warnungen.push(...wasser.warnungen.map(zeile));
  meldungen.push(...wasser.hinweise);
  return {
    ...ergebnis, umrechnung, meldungen, fehler: meldungen.filter((m) => !istHinweis(m)).map(zeile), hinweise: meldungen.filter(istHinweis).map(zeile)
  };
}

/** Die Dateien hinter --nur (mit oder ohne „.json", durch Komma getrennt), sonst null. */
function auswahlAus(argumente) {
  const i = argumente.indexOf('--nur');
  if (i < 0) return null;
  const nur = (argumente[i + 1] ?? '').split(',').map((d) => d.trim()).filter(Boolean).map((d) => (d.endsWith('.json') ? d : `${d}.json`));
  const fehlt = nur.filter((d) => !existsSync(join(WURZEL, 'rezepte', d)));
  if (!nur.length || nur[0].startsWith('--') || fehlt.length) throw new Error(`--nur braucht Rezeptdateien aus rezepte/, durch Komma getrennt${fehlt.length ? `; nicht gefunden: ${fehlt.join(', ')}` : ''}.`);
  return nur;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const an = (schalter) => process.argv.includes(schalter);
  const nur = auswahlAus(process.argv);
  if (an('--ids')) {
    const { vergeben, geloest, tabelle } = vergibIds(WURZEL, nur);
    console.log(`Schritt-IDs: ${vergeben} vergeben, ${tabelle ? `${TABELLE} geschrieben` : `${TABELLE} bleibt unverändert`}.`);
    for (const x of geloest) console.log(`waehrend entfernt: ${x}`);
  }
  if (an('--kuerzel')) {
    const { gesetzt, offen } = setzeKuerzel(WURZEL, nur);
    console.log(`Kürzel: ${gesetzt} eingetragen.`);
    for (const x of offen) console.log(`Kürzel offen: ${x}`);
  }
  if (an('--farben')) {
    const { gesetzt, unbekannt } = setzeFarben(WURZEL, nur);
    console.log(`Teilfarben: ${gesetzt} ersetzt.`);
    for (const x of unbekannt) console.log(`Teilfarbe unbekannt, nicht geändert: ${x}`);
  }
  const ergebnis = pruefeAlles(WURZEL, nur);
  if (an('--zaehlen')) for (const z of zaehlung(ergebnis.meldungen)) console.log(z);
  if (an('--hinweise')) for (const h of ergebnis.hinweise) console.log(`Hinweis: ${h}`);
  melde(ergebnis);
  if (ergebnis.hinweise.length && !an('--hinweise')) console.log(`Dazu ${ergebnis.hinweise.length} Hinweise zum Ansehen (--hinweise); sie sind keine Fehler.`);
  process.exitCode = ergebnis.fehler.length ? 1 : 0;
}
