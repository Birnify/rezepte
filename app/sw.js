// App-Hülle: aus dem Zwischenspeicher, im Hintergrund erneuern.
// daten.json und Bilder: Netz zuerst, sonst Zwischenspeicher.
const HUELLE = 'rezepte-huelle-v1';
const INHALT = 'rezepte-inhalt-v1';
const DATEIEN = [
  './', 'index.html', 'app.css', 'app.js', 'manifest.webmanifest',
  'js/helfer.js', 'js/icons.js', 'js/zustand.js', 'js/modell.js', 'js/ui.js', 'js/timer.js',
  'js/ansichten/rezepte.js', 'js/ansichten/planen.js', 'js/ansichten/kochen.js',
  'icons/symbol-180.png', 'icons/symbol-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(HUELLE).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((namen) => Promise.all(namen.filter((n) => n.startsWith('rezepte-') && n !== HUELLE && n !== INHALT).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function netzZuerst(anfrage) {
  const speicher = await caches.open(INHALT);
  try {
    const antwort = await fetch(anfrage);
    if (antwort.ok) speicher.put(anfrage, antwort.clone());
    return antwort;
  } catch (fehler) {
    const alt = await speicher.match(anfrage);
    if (alt) return alt;
    throw fehler;
  }
}

async function huelle(ereignis) {
  const speicher = await caches.open(HUELLE);
  const treffer = await speicher.match(ereignis.request, { ignoreSearch: true });
  const netz = fetch(ereignis.request).then((antwort) => {
    if (antwort.ok) speicher.put(ereignis.request, antwort.clone());
    return antwort;
  });
  if (treffer) {
    ereignis.waitUntil(netz.catch(() => {}));
    return treffer;
  }
  return netz;
}

self.addEventListener('fetch', (e) => {
  const anfrage = e.request;
  const url = new URL(anfrage.url);
  if (anfrage.method !== 'GET' || url.origin !== self.location.origin) return;
  const pfad = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (pfad === 'daten.json' || pfad.startsWith('bilder/')) e.respondWith(netzZuerst(anfrage));
  else if (DATEIEN.includes(pfad || './')) e.respondWith(huelle(e));
});
