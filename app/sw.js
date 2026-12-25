// Alles: Netz zuerst, ohne Netz aus dem Zwischenspeicher.
const HUELLE = 'rezepte-huelle-v10';
const INHALT = 'rezepte-inhalt-v10';
const DATEIEN = [
  './', 'index.html', 'app.css', 'app.js', 'manifest.webmanifest',
  'js/helfer.js', 'js/icons.js', 'js/zustand.js', 'js/modell.js', 'js/ui.js', 'js/timer.js',
  'js/ansichten/rezepte.js', 'js/ansichten/planen.js', 'js/ansichten/kochen.js',
  'icons/symbol-180.png', 'icons/symbol-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(HUELLE).then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((namen) => Promise.all(namen.filter((n) => n.startsWith('rezepte-') && n !== HUELLE && n !== INHALT).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

/** Netz zuerst (immer frisch nachgefragt), ohne Netz aus dem Zwischenspeicher. So ist die App nie halb alt, halb neu. */
async function netzZuerst(anfrage, name, frisch = true) {
  const speicher = await caches.open(name);
  try {
    const antwort = await (frisch ? fetch(anfrage.url, { cache: 'no-cache' }) : fetch(anfrage));
    if (antwort.ok) speicher.put(anfrage, antwort.clone());
    return antwort;
  } catch (fehler) {
    const alt = await speicher.match(anfrage, { ignoreSearch: true });
    if (alt) return alt;
    throw fehler;
  }
}

self.addEventListener('fetch', (e) => {
  const anfrage = e.request;
  const url = new URL(anfrage.url);
  if (anfrage.method !== 'GET' || url.origin !== self.location.origin) return;
  const pfad = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (pfad === 'daten.json') e.respondWith(netzZuerst(anfrage, INHALT));
  else if (pfad.startsWith('bilder/')) e.respondWith(netzZuerst(anfrage, INHALT, false));
  else if (DATEIEN.includes(pfad || './')) e.respondWith(netzZuerst(anfrage, HUELLE));
});
