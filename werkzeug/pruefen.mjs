// Prüft alle Rezeptdateien gegen die Regeln aus dem Bauplan. Ohne Pakete.
// Aufruf: node werkzeug/pruefen.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const KATEGORIEN = ['Vorspeise', 'Hauptspeise', 'Dessert', 'Backen', 'Beilage', 'Soßen', 'Fonds'];
const ID_MUSTER = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const istText = (w) => typeof w === 'string' && w.trim() !== '';
const istTextOderNull = (w) => w === null || typeof w === 'string';
const istZahl = (w) => typeof w === 'number' && Number.isFinite(w);
const istObjekt = (w) => w !== null && typeof w === 'object' && !Array.isArray(w);
const istTextliste = (w) => Array.isArray(w) && w.every(istText);

function pruefeBild(pfad, wo, fehler) {
  if (pfad === null) return;
  if (!istText(pfad) || !pfad.startsWith('bilder/') || pfad.includes('..')) {
    fehler.push(`${wo}: „bild" muss null oder ein Pfad unter bilder/ sein.`);
  } else if (!existsSync(join(WURZEL, pfad))) {
    fehler.push(`${wo}: Bilddatei „${pfad}" fehlt.`);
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

function pruefeRezept(r, datei, fehler, warnungen) {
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
  if (!istObjekt(r.zeiten) || !['arbeit', 'gesamt', 'amTag'].every((k) => istZahl(r.zeiten[k]) && r.zeiten[k] >= 0)) {
    f('„zeiten" braucht die Zahlen arbeit, gesamt und amTag (Minuten).');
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

  const anzahlSchritte = r.bausteine.reduce((n, b) => n + (Array.isArray(b?.schritte) ? b.schritte.length : 0), 0);
  const bausteinIds = new Set();
  let index = 0;

  r.bausteine.forEach((b, i) => {
    if (!istObjekt(b)) return f(`Baustein ${i + 1} ist kein Objekt.`);
    const wo = `${datei}, Baustein „${b.id ?? i + 1}"`;
    const bf = (text) => fehler.push(`${wo}: ${text}`);
    if (!istText(b.id) || !ID_MUSTER.test(b.id)) bf('id fehlt oder enthält unerlaubte Zeichen.');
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
    b.schritte.forEach((s, j) => {
      const swo = `${wo}, Schritt ${j + 1} (Nr. ${index} im Rezept)`;
      const eigener = index++;
      if (!istObjekt(s) || !istText(s.text) || !istText(s.text.replaceAll('**', ''))) {
        return fehler.push(`${swo}: Schritt ist leer.`);
      }
      if ((s.text.split('**').length - 1) % 2 !== 0) fehler.push(`${swo}: „**" ist nicht paarweise gesetzt.`);
      const laenge = s.text.replaceAll('**', '').length;
      if (laenge > 160) warnungen.push(`${swo}: ${laenge} Zeichen, besser teilen.`);
      if (s.timer !== null && !(istZahl(s.timer) && s.timer > 0)) fehler.push(`${swo}: „timer" muss Minuten größer 0 oder null sein.`);
      const hatTimer = istZahl(s.timer) && s.timer > 0;
      if (s.frei !== undefined && typeof s.frei !== 'boolean') fehler.push(`${swo}: „frei" muss true oder false sein.`);
      if (s.frei !== undefined && !hatTimer) fehler.push(`${swo}: „frei" steht nur an Schritten mit Timer.`);
      if (s.frei === undefined && hatTimer) fehler.push(`${swo}: Timer ohne „frei".`);
      if (s.frei === true && !istText(s.hinweis)) warnungen.push(`${swo}: „frei" ohne Fertig-Zeichen im „hinweis".`);
      if (s.waehrend !== null && !(Number.isInteger(s.waehrend) && s.waehrend >= 0
        && s.waehrend < anzahlSchritte && s.waehrend !== eigener)) {
        fehler.push(`${swo}: „waehrend" verweist auf keinen anderen Schritt (0 bis ${anzahlSchritte - 1}).`);
      }
    });
  });
  pruefeBraucht(r.bausteine, datei, fehler);
}

function liesJson(pfad, name, fehler) {
  try {
    return JSON.parse(readFileSync(pfad, 'utf8'));
  } catch (e) {
    fehler.push(`${name}: Datei fehlt oder ist kein gültiges JSON (${e.message}).`);
    return undefined;
  }
}

export function pruefe() {
  const fehler = [];
  const warnungen = [];
  const rezepte = [];
  const ordner = join(WURZEL, 'rezepte');
  const dateien = existsSync(ordner) ? readdirSync(ordner).filter((d) => d.endsWith('.json')).sort() : [];
  if (dateien.length === 0) fehler.push('Keine Rezeptdateien in rezepte/ gefunden.');

  const ids = new Set();
  for (const datei of dateien) {
    const rezept = liesJson(join(ordner, datei), datei, fehler);
    if (rezept === undefined) continue;
    pruefeRezept(rezept, datei, fehler, warnungen);
    if (istText(rezept?.id)) {
      if (ids.has(rezept.id)) fehler.push(`${datei}: id „${rezept.id}" ist doppelt vergeben.`);
      ids.add(rezept.id);
    }
    rezepte.push(rezept);
  }

  const vorrat = liesJson(join(WURZEL, 'daten', 'vorrat.json'), 'daten/vorrat.json', fehler);
  if (vorrat !== undefined && !istTextliste(vorrat)) fehler.push('daten/vorrat.json: muss eine Liste von Texten sein.');

  return { fehler, warnungen, rezepte, vorrat };
}

export function melde({ fehler, warnungen, rezepte }) {
  for (const w of warnungen) console.warn(`Warnung: ${w}`);
  for (const f of fehler) console.error(`Fehler: ${f}`);
  console.log(`Prüfung: ${rezepte.length} Rezepte, ${fehler.length} Fehler, ${warnungen.length} Warnungen.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const ergebnis = pruefe();
  melde(ergebnis);
  process.exitCode = ergebnis.fehler.length ? 1 : 0;
}
