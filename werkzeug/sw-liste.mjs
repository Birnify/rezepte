// Schreibt die Liste der Hüllen-Dateien aus dem Dateibaum in app/sw.js, zwischen die beiden Markierungen.
// Aufruf: node werkzeug/sw-liste.mjs   (werkzeug/bauen.mjs ruft es selbst auf)
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = fileURLToPath(new URL('../app/', import.meta.url));
const ANFANG = '// DATEIEN:anfang (erzeugt von werkzeug/sw-liste.mjs, nicht von Hand ändern)';
const ENDE = '// DATEIEN:ende';
const FEST = ['index.html', 'app.css', 'app.js', 'manifest.webmanifest'];

const baum = (ordner, passt) => readdirSync(join(APP, ordner), { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile() && passt(d.name))
  .map((d) => join(d.parentPath ?? d.path, d.name).slice(APP.length).replaceAll('\\', '/').replace(/^\//, ''))
  .sort();

/** Alles, was die App ohne Netz braucht: die festen Dateien, jedes Modul unter js/ und die Symbole. */
export const huellenDateien = () => ['./', ...FEST, ...baum('js', (n) => n.endsWith('.js')), ...baum('icons', (n) => n.endsWith('.png'))];

/** Die Dateiliste, wie sie gerade in sw.js steht. */
export function listeInSw() {
  const sw = readFileSync(join(APP, 'sw.js'), 'utf8');
  const block = sw.slice(sw.indexOf('const DATEIEN'), sw.indexOf(ENDE));
  return [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

/** Ändert sich eine Datei, ändert sich `STAND` und damit sw.js: Der Browser füllt den Speicher neu. */
function stand(dateien) {
  const hash = createHash('sha1');
  for (const d of dateien.slice(1)) hash.update(readFileSync(join(APP, d), 'latin1').replaceAll('\r\n', '\n'), 'latin1');
  return hash.digest('hex').slice(0, 12);
}

export function schreibe() {
  const pfad = join(APP, 'sw.js');
  const sw = readFileSync(pfad, 'utf8');
  const von = sw.indexOf(ANFANG);
  const bis = sw.indexOf(ENDE);
  if (von < 0 || bis < 0) throw new Error('Markierungen für die Dateiliste fehlen in app/sw.js.');
  const dateien = huellenDateien();
  const block = `${ANFANG}\nconst STAND = '${stand(dateien)}';\nconst DATEIEN = [\n${dateien.map((d) => `  '${d}'`).join(',\n')}\n];\n`;
  const neu = sw.slice(0, von) + block + sw.slice(bis);
  if (neu !== sw) writeFileSync(pfad, neu);
  return dateien.length;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) console.log(`app/sw.js: ${schreibe()} Dateien.`);
