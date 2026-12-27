// Kürzel und Teilfarben nach dem Entwurf E3 (plan/runder-tisch-entscheidungen.md, Nr. 37): Vorschlag, Zuordnung und das Eintragen.
// Aufruf über node werkzeug/pruefen.mjs --kuerzel und --farben, je mit --nur <datei,…>. Alles andere in den Dateien bleibt Zeichen für Zeichen.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { join } from 'node:path';

/** Die Teilfarben und die Schrift, die im Kreis darauf steht. */
export const TEILFARBEN = {
  Blau: { farbe: '#1F4E9C', schrift: '#FFFFFF' },
  Gelb: { farbe: '#A87900', schrift: '#111111' },
  Orange: { farbe: '#C05500', schrift: '#FFFFFF' },
  Petrol: { farbe: '#177E7E', schrift: '#FFFFFF' },
  Lila: { farbe: '#6B4FA3', schrift: '#FFFFFF' },
  Grau: { farbe: '#6E7480', schrift: '#FFFFFF' },
  Schwarz: { farbe: '#111111', schrift: '#FFFFFF' },
};
const FARBE_NEU = { '#F2C230': TEILFARBEN.Gelb.farbe, '#E07B2E': TEILFARBEN.Orange.farbe };

const NEBENWORT = /^(und|oder|in|im|mit|aus|am|an|auf|vom|von|zum|zur|zu|für|bei|der|die|das|den|dem)$/i;

/**
 * Ein Wort → die ersten zwei Buchstaben („Gä"), mehrere → die Anfangsbuchstaben der ersten zwei („Gp", „Bs"); ein Bindestrich
 * trennt Wörter. Ist das im Rezept vergeben, tritt an die zweite Stelle der nächste freie Konsonant des ersten Worts, zuletzt
 * irgendein Buchstabe daraus. Ohne freie Form null.
 */
export function kuerzelVorschlag(name, belegt = []) {
  const woerter = name.match(/\p{L}+/gu)?.filter((w) => !NEBENWORT.test(w)) ?? [];
  if (!woerter.length) return null;
  const klein = (s) => s.toLocaleLowerCase('de');
  const [eins, zwei] = woerter;
  const rest = [...klein(eins).slice(1)];
  const zweite = [zwei ? klein(zwei)[0] : rest[0], ...rest.filter((c) => !/[aeiouäöüy]/.test(c)), ...rest].filter(Boolean);
  const vergeben = belegt.map(klein);
  return zweite.map((c) => eins[0].toLocaleUpperCase('de') + c).find((k) => !vergeben.includes(klein(k))) ?? null;
}

/** Je Teil ohne Foto und ohne Kürzel ein Vorschlag: Map Teil → Kürzel (oder null). Vorhandene Kürzel gehen vor. */
export function fehlendeKuerzel(rezept) {
  const belegt = rezept.bausteine.map((b) => b.kuerzel).filter((k) => typeof k === 'string');
  const neu = new Map();
  for (const b of rezept.bausteine) {
    if (b.bild || (b.kuerzel !== undefined && b.kuerzel !== null)) continue;
    const k = kuerzelVorschlag(b.name, belegt);
    if (k) belegt.push(k);
    neu.set(b, k);
  }
  return neu;
}

/** Schreibt jede Datei neu, deren Text `aendere(text, rezept)` ändert; `soll` ist das Rezept, das dabei herauskommen muss. */
function schreibe(wurzel, nur, aendere) {
  const ordner = join(wurzel, 'rezepte');
  const dateien = readdirSync(ordner).filter((d) => d.endsWith('.json') && (!nur || nur.includes(d))).sort();
  const neue = dateien.map((d) => {
    const pfad = join(ordner, d);
    const text = readFileSync(pfad, 'utf8');
    const { neu, soll } = aendere(text, JSON.parse(text), d);
    if (!isDeepStrictEqual(JSON.parse(neu), soll)) throw new Error(`${d}: Aufbau der Teile in der Datei nicht erkannt. Nichts geändert.`);
    return { pfad, text, neu };
  });
  for (const { pfad, text, neu } of neue) if (neu !== text) writeFileSync(pfad, neu);
}

/** Trägt fehlende Kürzel hinter dem Namen des Teils ein; ein vorhandenes ändert sich nie. */
export function setzeKuerzel(wurzel, nur) {
  let gesetzt = 0;
  const offen = [];
  schreibe(wurzel, nur, (text, rezept, datei) => {
    const kuerzel = fehlendeKuerzel(rezept);
    let i = 0;
    const neu = text.replace(/^( {6})"name": ("(?:[^"\\]|\\.)*"),(\r?\n)/gm, (alles, einzug, name, ende) => {
      const k = kuerzel.get(rezept.bausteine[i++]);
      return k ? `${alles}${einzug}"kuerzel": "${k}",${ende}` : alles;
    });
    for (const [b, k] of kuerzel) {
      if (k) { b.kuerzel = k; gesetzt++; } else offen.push(`${datei}, ${b.id}: kein freies Kürzel für „${b.name}"`);
    }
    return { neu, soll: rezept };
  });
  return { gesetzt, offen };
}

/** Ersetzt die alten Teilfarben durch die neuen; was in keiner Liste steht, bleibt und wird genannt. */
export function setzeFarben(wurzel, nur) {
  let gesetzt = 0;
  const unbekannt = [];
  const bekannt = Object.values(TEILFARBEN).map((x) => x.farbe);
  schreibe(wurzel, nur, (text, rezept, datei) => {
    const neu = text.replace(/^( {6}"farbe": ")(#[0-9a-fA-F]{6})"/gm, (alles, davor, farbe) => (FARBE_NEU[farbe.toUpperCase()] ? `${davor}${FARBE_NEU[farbe.toUpperCase()]}"` : alles));
    for (const b of rezept.bausteine) {
      const x = FARBE_NEU[b.farbe?.toUpperCase()];
      if (x) { b.farbe = x; gesetzt++; } else if (!bekannt.includes(b.farbe?.toUpperCase())) unbekannt.push(`${datei}, ${b.id}: ${b.farbe}`);
    }
    return { neu, soll: rezept };
  });
  return { gesetzt, unbekannt };
}
