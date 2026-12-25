// Alles: Netz zuerst, ohne Netz aus dem Zwischenspeicher.
const HUELLE = 'rezepte-huelle-v13';
const INHALT = 'rezepte-inhalt-v13';
const DATEIEN = [
  './', 'index.html', 'app.css', 'app.js', 'manifest.webmanifest',
  'js/helfer.js', 'js/routen.js',
  'js/ansichten/baustein.js', 'js/ansichten/bereit.js', 'js/ansichten/einkauf.js', 'js/ansichten/gericht.js',
  'js/ansichten/kochen.js', 'js/ansichten/plan.js', 'js/ansichten/rezept.js', 'js/ansichten/uebersicht.js',
  'js/ansichten/teile/entfernen.js', 'js/ansichten/teile/erledigt.js', 'js/ansichten/teile/kochanzeige.js', 'js/ansichten/teile/rezeptleiste.js',
  'js/ansichten/teile/schliessen.js', 'js/ansichten/teile/tagblatt.js', 'js/ansichten/teile/terminblatt.js',
  'js/dienste/bring.js', 'js/dienste/picnic.js', 'js/dienste/timer.js', 'js/dienste/unterzone.js',
  'js/kern/blatt.js', 'js/kern/buehne.js', 'js/kern/router.js', 'js/kern/zustand.js',
  'js/modell/einkauf.js', 'js/modell/kochen.js', 'js/modell/plan.js', 'js/modell/rezepte.js',
  'js/ui/bausteine.js', 'js/ui/hinweis.js', 'js/ui/icons.js', 'js/ui/karussell.js', 'js/ui/leisten.js', 'js/ui/rollstand.js',
  'js/ui/wischen.js',
  'icons/symbol-180.png', 'icons/symbol-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(HUELLE)
    .then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((namen) => Promise.all(namen
      .filter((n) => n.startsWith('rezepte-') && n !== HUELLE && n !== INHALT)
      .map((n) => caches.delete(n))))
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
