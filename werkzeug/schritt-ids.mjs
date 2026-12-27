// Vergibt fehlende Schritt-IDs („s01", „s02" …, eindeutig im Teil) und friert beim ersten Lauf die alten Nummern ein.
// Aufruf über node werkzeug/pruefen.mjs --ids. Eine ID wird nie geändert und nie wiederverwendet.
import { closeSync, existsSync, openSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Je Rezept die Liste „teil/schritt"; die Stelle in der Liste ist die laufende Nummer im ganzen Rezept, die der Kochstand
 * im Format 1 gespeichert hat. Einmal geschrieben, danach nie mehr verändert.
 */
export const TABELLE = 'daten/schrittnummern-v1.json';

/**
 * Die höchste je vergebene Nummer je Rezept und Teil. Sie sinkt nie, auch wenn der Schritt, der Teil oder das Rezept
 * verschwindet: So kommt keine ID ein zweites Mal vor. Nur `vergibIds` schreibt sie.
 */
export const ZAEHLER = 'daten/schritt-ids.json';

export const nummer = (id) => Number(/^s(\d+)$/.exec(id ?? '')?.[1] ?? 0);
/** Der Anfang eines Schritts in der Datei: Klammer, dann „id" oder „text" als erstes Feld. */
const ANFANG = /^( {8}\{\r?\n {10})"(id|text)":/gm;
const WAEHREND = /^( {10}"waehrend": )(null|\d+|"[^"]*")/gm;

/** Die höchste Nummer je Teil unter „teil/schritt"-Einträgen, in `zaehler` eingetragen. */
function zaehle(zaehler, namen) {
  for (const name of namen) {
    const [teil, id] = name.split('/');
    zaehler[teil] = Math.max(zaehler[teil] ?? 0, nummer(id));
  }
  return zaehler;
}

/** Die IDs eines Rezepts; Neues zählt hinter `zaehler` weiter und erhöht ihn. */
function idsFuer(rezept, zaehler) {
  return rezept.bausteine.flatMap((b) => {
    const eigene = b.schritte.map((s) => s.id).filter((id) => id !== undefined);
    const zuHoch = eigene.find((id) => nummer(id) > (zaehler[b.id] ?? 0));
    if (zuHoch) throw new Error(`${rezept.id}, ${b.id}/${zuHoch}: „id" stammt nicht aus --ids. Feld weglassen, dann vergibt --ids eine. Nichts geändert.`);
    return b.schritte.map((s) => {
      if (s.id !== undefined) return s.id;
      zaehler[b.id] = (zaehler[b.id] ?? 0) + 1;
      return `s${String(zaehler[b.id]).padStart(2, '0')}`;
    });
  });
}

/** Der Text der Datei mit IDs und `waehrend` als „teil/schritt"; alles andere bleibt Zeichen für Zeichen. */
function umgeschrieben(text, rezept, zaehler, geloest) {
  const schritte = rezept.bausteine.flatMap((b) => b.schritte.map((s) => ({ ...s, teil: b.id })));
  const ids = idsFuer(rezept, zaehler);
  const namen = schritte.map((s, i) => `${s.teil}/${ids[i]}`);
  if (text.match(ANFANG)?.length !== schritte.length || text.match(WAEHREND)?.length !== schritte.length) {
    throw new Error(`${rezept.id}: Aufbau der Schritte in der Datei nicht erkannt, nichts geändert.`);
  }
  let i = 0;
  let j = 0;
  const neu = text
    .replace(ANFANG, (alles, davor, feld) => (feld === 'id' ? (i++, alles) : `${davor}"id": "${ids[i++]}",${davor.slice(davor.indexOf('{') + 1)}"text":`))
    .replace(WAEHREND, (alles, davor, wert) => {
      const hier = j++;
      if (!/^\d+$/.test(wert)) return alles;
      const ziel = schritte[wert];
      // In die Zeit eines Dabeibleib-Timers lässt sich nichts legen: Die Kochfolge hat solche Verweise nie beachtet.
      if (ziel?.timer && ziel.frei === true && Number(wert) < hier) return `${davor}"${namen[wert]}"`;
      geloest.push(`${rezept.id}, ${namen[hier]} (zeigte auf ${namen[wert]})`);
      return `${davor}null`;
    });
  return { neu, namen, vergeben: schritte.filter((s) => s.id === undefined).length };
}

/** JSON mit einer Zeile je Rezept. */
const jeZeile = (objekt) => `{\n${Object.entries(objekt).map(([rid, x]) => `  ${JSON.stringify(rid)}: ${JSON.stringify(x)}`).join(',\n')}\n}\n`;

const BESETZT = ['EEXIST', 'EPERM', 'EBUSY', 'EACCES'];
/** Versucht es, bis die Datei frei ist: Windows sperrt eine Datei, solange ein anderer sie liest oder löscht. */
function geduldig(geduld, tun, meldung) {
  const ende = Date.now() + geduld;
  for (;;) {
    try { return tun(); } catch (e) {
      if (!BESETZT.includes(e.code)) throw e;
      if (Date.now() > ende) throw meldung ? new Error(meldung) : e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
}

/**
 * Nur ein Lauf zur Zeit: Alle Rezepte teilen sich die Zählerdatei, und zwei gleichzeitige Läufe schrieben sich gegenseitig
 * Einträge weg. Wer sie besetzt findet, wartet bis zu `geduld` Millisekunden.
 */
function mitSperre(wurzel, geduld, tun) {
  const sperre = join(wurzel, `${ZAEHLER}.sperre`);
  geduldig(geduld, () => closeSync(openSync(sperre, 'wx')), `${ZAEHLER}.sperre besteht seit über ${geduld / 1000} Sekunden: Läuft kein anderes --ids mehr, die Datei löschen. Nichts geändert.`);
  try { return tun(); } finally { geduldig(5000, () => rmSync(sperre, { force: true })); }
}

/**
 * Liefert, wie viele IDs neu sind, welche `waehrend` entfallen und ob die Tabelle geschrieben wurde. `nur` (Dateinamen)
 * beschränkt den Lauf: Andere Rezepte werden weder gelesen noch geschrieben, ihre Zähler bleiben.
 */
export const vergibIds = (wurzel, nur = null, geduld = 30000) => mitSperre(wurzel, geduld, () => vergib(wurzel, nur));

function vergib(wurzel, nur) {
  const ordner = join(wurzel, 'rezepte');
  const pfad = join(wurzel, TABELLE);
  const lies = (datei) => (existsSync(datei) ? JSON.parse(readFileSync(datei, 'utf8')) : null);
  const eingefroren = lies(pfad);
  const gezaehlt = lies(join(wurzel, ZAEHLER));
  if (nur && !(eingefroren && gezaehlt)) throw new Error(`--nur braucht ${TABELLE} und ${ZAEHLER}. Nichts geändert.`);
  const zaehler = structuredClone(gezaehlt || {});
  for (const [rid, namen] of Object.entries(eingefroren || {})) zaehle(zaehler[rid] ||= {}, namen);
  const geloest = [];
  const tabelle = {};
  const dateien = readdirSync(ordner).filter((d) => d.endsWith('.json') && (!nur || nur.includes(d))).sort().map((d) => {
    const text = readFileSync(join(ordner, d), 'utf8');
    const rezept = JSON.parse(text);
    zaehler[rezept.id] ||= {};
    // Der erste Lauf mit Zähler übernimmt, was schon vergeben ist.
    if (!gezaehlt) zaehle(zaehler[rezept.id], rezept.bausteine.flatMap((b) => b.schritte.filter((s) => s.id).map((s) => `${b.id}/${s.id}`)));
    const { neu, namen, vergeben } = umgeschrieben(text, rezept, zaehler[rezept.id], geloest);
    tabelle[rezept.id] = namen;
    return { pfad: join(ordner, d), text, neu, vergeben };
  });
  // Erst schreiben, wenn jede Datei gelesen und verstanden ist.
  for (const d of dateien) if (d.neu !== d.text) writeFileSync(d.pfad, d.neu);
  if (!eingefroren) writeFileSync(pfad, jeZeile(tabelle));
  if (JSON.stringify(gezaehlt) !== JSON.stringify(zaehler)) {
    // Erst daneben, dann umbenennen: Wer gleichzeitig prüft, liest nie eine halbe Datei.
    const neu = join(wurzel, `${ZAEHLER}.neu`);
    writeFileSync(neu, jeZeile(zaehler));
    geduldig(5000, () => renameSync(neu, join(wurzel, ZAEHLER)));
  }
  return { vergeben: dateien.reduce((n, d) => n + d.vergeben, 0), geloest, tabelle: !eingefroren };
}
