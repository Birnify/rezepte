// Alles: Netz zuerst, ohne Netz aus dem Zwischenspeicher.
// Die Hülle ist je Fassung neu; Daten und Bilder behalten ihren Speicher.
const HUELLE = 'rezepte-huelle-v14';
const INHALT = 'rezepte-inhalt';
const GEDULD = 3000;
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
  const frisch = (d) => new Request(d, { cache: 'reload' });
  e.waitUntil(Promise.all([
    caches.open(HUELLE).then((c) => c.addAll(DATEIEN.map(frisch))),
    // Damit die App schon nach dem ersten Besuch ohne Netz läuft.
    caches.open(INHALT).then((c) => c.add(frisch('daten.json')))
  ]).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((namen) => Promise.all(namen
      .filter((n) => n.startsWith('rezepte-') && n !== HUELLE && n !== INHALT)
      .map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

/**
 * Netz zuerst (immer frisch nachgefragt). Ohne Netz, oder wenn es länger als GEDULD dauert, aus dem Zwischenspeicher;
 * die späte Antwort füllt ihn trotzdem.
 */
function netzZuerst(ereignis, name, frisch = true) {
  const anfrage = ereignis.request;
  const speicher = caches.open(name);
  const netz = (frisch ? fetch(anfrage.url, { cache: 'no-cache' }) : fetch(anfrage)).then(async (antwort) => {
    if (antwort.ok) await (await speicher).put(anfrage, antwort.clone()).catch(() => {});
    return antwort;
  });
  ereignis.waitUntil(netz.catch(() => {}));
  return speicher.then((c) => c.match(anfrage, { ignoreSearch: true })).then((alt) => {
    if (!alt) return netz;
    const spaet = new Promise((fertig) => setTimeout(fertig, GEDULD, alt));
    return Promise.race([netz.catch(() => alt), spaet]);
  });
}

self.addEventListener('fetch', (e) => {
  const anfrage = e.request;
  const url = new URL(anfrage.url);
  if (anfrage.method !== 'GET' || url.origin !== self.location.origin) return;
  const pfad = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (pfad === 'daten.json') e.respondWith(netzZuerst(e, INHALT));
  else if (pfad.startsWith('bilder/')) e.respondWith(netzZuerst(e, INHALT, false));
  else if (DATEIEN.includes(pfad || './')) e.respondWith(netzZuerst(e, HUELLE));
});
