// Die Fassung der gebauten App: welche Dateien dazugehören, ihre Kennung und wie beides in dist/sw.js kommt.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const FEST = ['index.html', 'app.css', 'app.js', 'manifest.webmanifest', 'daten.json'];
const BLOCK = /\/\/ FASSUNG:anfang[\s\S]*?\/\/ FASSUNG:ende/;

const sha = (inhalt) => createHash('sha256').update(inhalt).digest('hex');

/** Alles, was die App ohne Netz braucht: die festen Dateien, jedes Modul unter js/ und die Symbole. */
export function fassungsDateien(ordner) {
  const baum = (name, endung) => readdirSync(join(ordner, name), { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(endung))
    .map((d) => relative(ordner, join(d.parentPath ?? d.path, d.name)).replaceAll('\\', '/'))
    .sort();
  return [...FEST, ...baum('js', '.js'), ...baum('icons', '.png')];
}

/**
 * Kennung aus [Name, Inhalt] aller Dateien. `stand` in daten.json (der Zeitpunkt des Baus) zählt nicht mit: Ein neuer Bau
 * ohne Änderung ist dieselbe Fassung. Der Service Worker rechnet beim Laden genauso nach (`kennungVon`).
 */
export function kennung(dateien) {
  const zeilen = dateien.map(([name, inhalt]) => {
    if (name !== 'daten.json') return `${name}:${sha(inhalt)}`;
    const { stand, ...rest } = JSON.parse(inhalt);
    return `${name}:${sha(JSON.stringify(rest))}`;
  });
  return sha(zeilen.join('\n')).slice(0, 12);
}

/** sw.js mit eingesetzter Kennung und Dateiliste. */
export function swMitFassung(sw, wert, namen) {
  if (!BLOCK.test(sw)) throw new Error('Markierungen für die Fassung fehlen in app/sw.js.');
  return sw.replace(BLOCK, `const KENNUNG = '${wert}';\nconst DATEIEN = ${JSON.stringify(namen, null, 2)};`);
}

/** In den fertigen Ordner schreiben; erst aufrufen, wenn alle anderen Dateien darin stehen. Liefert die Kennung. */
export function schreibeFassung(ordner) {
  const namen = fassungsDateien(ordner);
  const wert = kennung(namen.map((name) => [name, readFileSync(join(ordner, name))]));
  const pfad = join(ordner, 'sw.js');
  writeFileSync(pfad, swMitFassung(readFileSync(pfad, 'utf8'), wert, namen));
  return wert;
}
