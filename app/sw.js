// Speicher zuerst. Eine Fassung sind HTML, JS, CSS und daten.json zusammen; jede hat ihren eigenen Speicher. Die Seite und
// alle ihre Dateien kommen immer aus dem Speicher der Fassung, zu der dieser Service Worker gehört: Alt und neu mischen
// sich nie. Eine neue Fassung wird im Hintergrund ganz geladen und wartet, bis die App sie übernimmt (js/dienste/fassung.js).
// Bilder: je Anfrage Netz zuerst mit Zeitgrenze, eigener Speicher über alle Fassungen.
//
// Kennung und Dateiliste trägt nur dist/sw.js; werkzeug/bauen.mjs setzt sie ein. Aus app/ gestartet, hält dieser
// Service Worker keine Dateien der App: Beim Entwickeln kommt alles frisch vom Server.
// FASSUNG:anfang
const KENNUNG = null;
const DATEIEN = [];
// FASSUNG:ende
const FASSUNG = `rezepte-fassung-${KENNUNG}`;
const INHALT = 'rezepte-inhalt';
const GEDULD = 3000;

const hex = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
  .map((b) => b.toString(16).padStart(2, '0')).join('');
const alsBytes = (text) => new TextEncoder().encode(text);

/** Dieselbe Rechnung wie `kennung` in werkzeug/fassung.mjs; `dateien`: [Name, Bytes, Antwort]. */
async function kennungVon(dateien) {
  const zeilen = await Promise.all(dateien.map(async ([name, bytes]) => {
    if (name !== 'daten.json') return `${name}:${await hex(bytes)}`;
    const { stand, ...inhalt } = JSON.parse(new TextDecoder().decode(bytes));
    return `${name}:${await hex(alsBytes(JSON.stringify(inhalt)))}`;
  }));
  return (await hex(alsBytes(zeilen.join('\n')))).slice(0, 12);
}

const vollstaendig = async () => (await (await caches.open(FASSUNG)).keys()).length === DATEIEN.length;

/**
 * Antwort für die Seite. „no-cache": Sonst nähme der Browser nach einem Wechsel Dateien der alten Fassung aus seinem
 * eigenen Gedächtnis.
 */
const alsAntwort = (bytes, antwort) => new Response(bytes, {
  headers: { 'Content-Type': antwort.headers.get('Content-Type') || '', 'Cache-Control': 'no-cache' }
});

let fuellung = null; // läuft gerade ein Nachfüllen? Alle warten auf dasselbe
let ablage = null; // sein letzter Abschnitt: Die geprüften Dateien werden abgelegt

/** Den Speicher dieser Fassung füllen, wenn etwas fehlt; nie zwei Läufe nebeneinander. */
const fuelle = () => (fuellung ||= ladeAlles().finally(() => { fuellung = null; ablage = null; }));

/** Alles laden, prüfen, dann erst ablegen. Fehlt etwas oder gehört es zu einer anderen Fassung, bleibt der Speicher, wie er ist. */
async function ladeAlles() {
  if (await vollstaendig()) return;
  const dateien = await Promise.all(DATEIEN.map(async (name) => {
    const antwort = await fetch(new Request(name, { cache: 'reload' }));
    if (!antwort.ok) throw new Error(`${name}: ${antwort.status}`);
    // Gleich ganz lesen: Halb gelesene Antworten halten ihre Verbindung fest, und die übrigen Dateien kämen nie an.
    const bytes = await antwort.arrayBuffer();
    return [name, bytes, alsAntwort(bytes, antwort)];
  }));
  if (await kennungVon(dateien) !== KENNUNG) throw new Error('Die Dateien gehören nicht zu dieser Fassung.');
  ablage = legeAb(dateien);
  await ablage;
}

async function legeAb(dateien) {
  const speicher = await caches.open(FASSUNG);
  const warLeer = !(await speicher.keys()).length;
  try {
    await Promise.all(dateien.map(([name, , antwort]) => speicher.put(name, antwort)));
  } catch (fehler) {
    // Kein Platz: nichts Halbes hinterlassen; was schon vorher da war, bleibt.
    if (warLeer) await caches.delete(FASSUNG);
    throw fehler;
  }
}

// Ohne skipWaiting: Die neue Fassung wartet auf die Nachricht der App.
self.addEventListener('install', (e) => { if (KENNUNG) e.waitUntil(fuelle()); });
self.addEventListener('message', (e) => { if (e.data === 'uebernehmen') self.skipWaiting(); });

/** Alte Speicher weg, auch die der Zeit vor „Speicher zuerst"; lädt schon die nächste Fassung, räumt diese später auf. */
async function raeumeAuf() {
  await (await caches.open(INHALT)).delete('daten.json');
  if (self.registration.installing || self.registration.waiting) return;
  const alte = (await caches.keys()).filter((n) => n.startsWith('rezepte-') && n !== FASSUNG && n !== INHALT);
  await Promise.all(alte.map((n) => caches.delete(n)));
}
self.addEventListener('activate', (e) => { e.waitUntil(raeumeAuf().then(() => self.clients.claim())); });

/** Nur, wenn der Speicher fehlt. Eine Fehlerantwort des Servers gilt als keine Antwort. */
async function vomNetz(name) {
  const antwort = await fetch(name, { cache: 'no-cache' });
  if (!antwort.ok) throw new Error(`${name}: ${antwort.status}`);
  return alsAntwort(await antwort.arrayBuffer(), antwort);
}

const ausSpeicher = async (name) => (await caches.open(FASSUNG)).match(name);
const istLeer = async () => !(await (await caches.open(FASSUNG)).keys()).length;

/**
 * Eine Datei der Seite. Fehlt nur sie, kann die Seite selbst aus dem Speicher stammen: Dann kommt sie nur über das geprüfte
 * Nachfüllen, denn der Server kann schon weiter sein. Ist der Speicher leer, stammt auch die Seite aus dem Netz.
 */
async function teil(name) {
  const da = await ausSpeicher(name);
  if (da) return da;
  if (await istLeer()) return vomNetz(name);
  await fuelle();
  return (await ausSpeicher(name)) || Promise.reject(new Error(`${name}: fehlt`));
}

/**
 * Hat das System den Speicher angetastet, kommt die ganze Seite aus dem Netz, nie halb und halb. Der Rest im Speicher
 * verschwindet erst, wenn sie da ist: Ohne Netz ist er alles, was es gibt, und in sich einheitlich.
 */
async function seite(ereignis) {
  if (await vollstaendig()) return ausSpeicher('index.html');
  ereignis.waitUntil(fuelle().catch(() => {}));
  let netz;
  try {
    netz = await vomNetz('index.html');
  } catch (fehler) {
    const rest = await ausSpeicher('index.html');
    if (rest) return rest;
    throw fehler;
  }
  // Zwischen dieser Prüfung und dem Löschen darf nichts warten, sonst träfe es frisch Abgelegtes.
  if (!(await vollstaendig()) && !ablage) {
    await caches.delete(FASSUNG);
    return netz;
  }
  await ablage?.catch(() => {});
  return (await istLeer()) ? netz : ausSpeicher('index.html');
}

const nachGeduld = (wert) => new Promise((fertig) => setTimeout(fertig, GEDULD, wert));

/** Bilder: ohne Netz, oder wenn es zu lange dauert, der Speicher; die späte Antwort füllt ihn trotzdem. */
function bild(ereignis) {
  const anfrage = ereignis.request;
  const speicher = caches.open(INHALT);
  const netz = fetch(anfrage).then(async (antwort) => {
    if (antwort.ok) await (await speicher).put(anfrage, antwort.clone()).catch(() => {});
    return antwort;
  });
  ereignis.waitUntil(netz.catch(() => {}));
  return speicher.then((c) => c.match(anfrage, { ignoreSearch: true })).then((alt) => {
    if (!alt) return netz;
    return Promise.race([netz.catch(() => alt), nachGeduld(alt)]);
  });
}

self.addEventListener('fetch', (e) => {
  const anfrage = e.request;
  const url = new URL(anfrage.url);
  if (anfrage.method !== 'GET' || url.origin !== self.location.origin) return;
  const pfad = url.pathname.slice(new URL(self.registration.scope).pathname.length) || 'index.html';
  if (pfad.startsWith('bilder/')) e.respondWith(bild(e));
  else if (DATEIEN.includes(pfad)) e.respondWith(anfrage.mode === 'navigate' ? seite(e) : teil(pfad));
});
