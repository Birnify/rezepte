// Maßprobe der Kochkarte am Telefon (konzept-verbesserung.md 1.2): Wie viele Schritte passen, und wo steht „Rest lesen"?
// Aufruf: node werkzeug/kartenprobe.mjs [--dist Ordner] [--fenster 390x797] [--nur Rezept] [--reserve 5] [--schrift Inter]
// Misst die gebaute App (dist/), nicht nachgerechnete Höhen. Braucht Python mit Playwright und Chrome; läuft nur lokal.
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const HIER = dirname(fileURLToPath(import.meta.url));
const { values: wahl } = parseArgs({ options: {
  dist: { type: 'string', default: join(HIER, '..', 'dist') }, port: { type: 'string', default: '8776' }, fenster: { type: 'string' },
  nur: { type: 'string', default: '' }, reserve: { type: 'string', default: '5' }, schrift: { type: 'string', default: '' }
} });

/** `unten`: Rand unter den Knöpfen; ohne Angabe gilt, was app.css setzt. `streng`: Hier darf in den ersten n Fällen kein Schritt „Rest lesen" brauchen. */
const FENSTER = [
  { name: 'iPhone installiert', breite: 390, hoehe: 797, unten: 40, streng: 4 },
  { name: 'iPhone Safari', breite: 390, hoehe: 664, unten: 22, streng: 1 },
  { name: 'klein installiert', breite: 375, hoehe: 647, unten: 22, streng: 1 },
  { name: 'klein Safari', breite: 375, hoehe: 553, unten: 22, streng: 0 },
  { name: 'schmal', breite: 320, hoehe: 568, unten: 22, streng: 0 },
  { name: 'quer', breite: 844, hoehe: 390, niedrig: true },
  { name: 'quer klein', breite: 667, hoehe: 375, niedrig: true },
  { name: 'Zoom 200 %', breite: 195, hoehe: 422, niedrig: true }
];
const FAELLE = [
  { name: 'nur Knöpfe' },
  { name: '+ Timerzeile', zeile: true },
  { name: '+ Timerzeile und Kartenaktion', zeile: true, aktion: true },
  { name: 'vollster Fall', zeile: true, aktion: true, voll: true },
  { name: 'vollster Fall mit „Rückgängig"', zeile: true, aktion: true, voll: true, rueckgaengig: true },
  { name: 'vier abgelaufene Timer', viele: 4 },
  { name: 'nur Knöpfe, dazu der Timer des Schritts', knopf: true },
  { name: 'vollster Fall, Timer des Schritts in der Karte', zeile: true, aktion: true, voll: true, knopf: true },
  { name: 'Ton-Zeile', ton: 'aus' },
  { name: 'vollster Fall mit roter Ton-Zeile', ton: 'um', aktion: true, voll: true, rueckgaengig: true },
  { name: 'Restzeit wird nach dem Zeichnen länger', nachher: true, zeile: true },
  { name: 'Ofen-Schritte mit Warnung, Vorheizen als Abkühl-Karte', ofen: true, zeile: true },
  { name: 'andere Portionszahl', portionen: 14, zeile: true },
  { name: 'Menü: Gericht hinter dem Teil', gericht: true, zeile: true },
  { name: 'Menü: Gericht, vollster Fall', gericht: true, zeile: true, aktion: true, voll: true },
  { name: 'Menü: Gang-Karte', gang: true, zeile: true },
  { name: 'Pause: Der Warteschritt läuft, sein Satz steht da', pause: true },
  { name: 'Pause mit Timerzeile', pause: true, zeile: true }
];

const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };

function liefereAus(ordner) {
  return createServer((anfrage, antwort) => {
    const pfad = decodeURIComponent(new URL(anfrage.url, 'http://x').pathname);
    let datei = join(ordner, normalize(pfad));
    if (existsSync(datei) && statSync(datei).isDirectory()) datei = join(datei, 'index.html');
    if (!datei.startsWith(ordner) || !existsSync(datei)) { antwort.writeHead(404).end(); return; }
    antwort.writeHead(200, { 'Content-Type': TYP[extname(datei)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    createReadStream(datei).pipe(antwort);
  });
}

const messe = (fenster, adresse) => new Promise((fertig, scheitert) => {
  const auftrag = { fenster, adresse, faelle: FAELLE, nur: wahl.nur, reserve: Number(wahl.reserve), schrift: wahl.schrift };
  const lauf = spawn('python', [join(HIER, 'kartenprobe.py')], { stdio: ['pipe', 'pipe', 'inherit'] });
  const teile = [];
  lauf.stdout.on('data', (x) => teile.push(x));
  lauf.on('error', scheitert);
  lauf.on('close', (code) => (code ? scheitert(new Error(`kartenprobe.py endet mit ${code}`)) : fertig(JSON.parse(Buffer.concat(teile).toString('utf8')))));
  lauf.stdin.end(JSON.stringify(auftrag));
});

/** Druckt ein Fenster und liefert die Verstöße gegen die Abnahme. */
function berichte(fenster, { schritte, faelle }) {
  const verstoesse = [];
  console.log(`\n${fenster.name}, ${fenster.breite} × ${fenster.hoehe}, ${schritte} Schritte`);
  faelle.forEach((e, i) => {
    const { name } = FAELLE[i];
    const ergebnis = fenster.niedrig ? `ganze Seite rollt ${e.seite}, Fuß steht fest ${e.gemessen - e.seite}`
      : `„Rest lesen" ${e.rest.length}${e.seite ? ` · ganze Seite rollt ${e.seite}` : ''} · Stufe 0–5: ${e.stufen.join(' ')}`;
    console.log(`  ${name}${e.gemessen < schritte ? ` (${e.gemessen} Karten)` : ''}: ${ergebnis}`);
    if (e.rest.length <= 12) for (const { wo, ueber } of e.rest) console.log(`      ${wo} (${ueber} px)`);
    if ((e.rest.length || (e.seite && !fenster.niedrig)) && (fenster.niedrig || i < fenster.streng)) verstoesse.push(`${fenster.name}, ${name}: ${e.rest.length}-mal „Rest lesen", ${e.seite}-mal rollt die Seite`);
    for (const m of e.maengel.slice(0, 5)) verstoesse.push(`${fenster.name}, ${name}: ${m}`);
    if (e.maengel.length > 5) verstoesse.push(`${fenster.name}, ${name}: … und ${e.maengel.length - 5} weitere`);
  });
  return verstoesse;
}

const ordner = resolve(wahl.dist);
if (!existsSync(join(ordner, 'index.html'))) throw new Error(`Keine gebaute App in ${ordner}. Zuerst: node werkzeug/bauen.mjs`);
const gewaehlt = FENSTER.filter((f) => !wahl.fenster || wahl.fenster.split(',').includes(`${f.breite}x${f.hoehe}`));
const server = liefereAus(ordner).listen(Number(wahl.port), '127.0.0.1');
try {
  const ergebnisse = await Promise.all(gewaehlt.map((f) => messe(f, `http://localhost:${wahl.port}/`)));
  const verstoesse = gewaehlt.flatMap((f, i) => berichte(f, ergebnisse[i]));
  console.log(verstoesse.length ? `\nNicht bestanden:\n  ${verstoesse.join('\n  ')}` : '\nBestanden.');
  if (verstoesse.length) process.exitCode = 1;
} finally {
  server.close();
  server.closeAllConnections();
}
