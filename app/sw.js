// Netz zuerst, ohne Netz aus dem Zwischenspeicher.
//
// Hülle (HTML, JS, CSS): Woher eine Seite ihre Dateien nimmt, wird EINMAL bei der Navigation entschieden und gilt dann
// für alle Dateien dieser Seite. So mischt die Zeitgrenze nie alte und neue Fassung. Ihr Speicher wird nur beim
// Installieren gefüllt, alle Dateien in einem Zug; er enthält deshalb immer genau eine Fassung.
// Daten und Bilder: je Anfrage Netz zuerst mit Zeitgrenze, eigener Speicher.
const HUELLE = 'rezepte-huelle-v16';
const INHALT = 'rezepte-inhalt';
const GEDULD = 3000;
// DATEIEN:anfang (erzeugt von werkzeug/sw-liste.mjs, nicht von Hand ändern)
const STAND = '4af3533a0aea';
const DATEIEN = [
  './',
  'index.html',
  'app.css',
  'app.js',
  'manifest.webmanifest',
  'js/adressen.js',
  'js/ansichten/baustein.js',
  'js/ansichten/bereit.js',
  'js/ansichten/einkauf.js',
  'js/ansichten/gericht.js',
  'js/ansichten/kochen.js',
  'js/ansichten/plan.js',
  'js/ansichten/rezept.js',
  'js/ansichten/teile/entfernen.js',
  'js/ansichten/teile/erledigt.js',
  'js/ansichten/teile/kochablage.js',
  'js/ansichten/teile/kochanzeige.js',
  'js/ansichten/teile/kochblatt.js',
  'js/ansichten/teile/kochtafel.js',
  'js/ansichten/teile/kochteile.js',
  'js/ansichten/teile/kochtelefon.js',
  'js/ansichten/teile/rezeptleiste.js',
  'js/ansichten/teile/schliessen.js',
  'js/ansichten/teile/tagblatt.js',
  'js/ansichten/teile/terminblatt.js',
  'js/ansichten/teile/timer.js',
  'js/ansichten/teile/tippsperre.js',
  'js/ansichten/teile/weiterkochen.js',
  'js/ansichten/uebersicht.js',
  'js/dienste/bring.js',
  'js/dienste/einkaufsdienste.js',
  'js/dienste/picnic.js',
  'js/dienste/teilen.js',
  'js/dienste/ton.js',
  'js/helfer.js',
  'js/kern/blatt.js',
  'js/kern/buehne.js',
  'js/kern/router.js',
  'js/kern/zustand.js',
  'js/modell/abschluss.js',
  'js/modell/bereit.js',
  'js/modell/einkauf.js',
  'js/modell/einkaufsauftrag.js',
  'js/modell/kochen.js',
  'js/modell/kochfolge.js',
  'js/modell/plan.js',
  'js/modell/rangfolge.js',
  'js/modell/rezepte.js',
  'js/modell/schrittzutaten.js',
  'js/modell/stand.js',
  'js/modell/tagesplan.js',
  'js/modell/timer.js',
  'js/routen.js',
  'js/ui/bausteine.js',
  'js/ui/hinweis.js',
  'js/ui/icons.js',
  'js/ui/karussell.js',
  'js/ui/lage.js',
  'js/ui/leisten.js',
  'js/ui/rollstand.js',
  'js/ui/timerkapsel.js',
  'js/ui/unterzone.js',
  'js/ui/wischen.js',
  'icons/symbol-180.png',
  'icons/symbol-512.png'
];
// DATEIEN:ende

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

const nachGeduld = (wert) => new Promise((fertig) => setTimeout(fertig, GEDULD, wert));
const vomNetz = (anfrage) => fetch(anfrage.url, { cache: 'no-cache' });
const ausHuelle = (anfrage) => caches.open(HUELLE).then((c) => c.match(anfrage, { ignoreSearch: true }));

// Je Seite (Client) 'netz' oder 'speicher'; für Unbekannte gilt die letzte Entscheidung.
const quellen = new Map();
let letzteQuelle = 'netz';
function merke(client, quelle) {
  letzteQuelle = quelle;
  if (!client) return;
  quellen.set(client, quelle);
  if (quellen.size > 20) quellen.delete(quellen.keys().next().value);
}

/** Die Seite selbst: Antwortet das Netz rechtzeitig, kommt alles von dort, sonst alles aus dem Speicher. */
async function seite(ereignis) {
  const alt = await ausHuelle(ereignis.request);
  const netz = vomNetz(ereignis.request);
  const antwort = alt ? await Promise.race([netz.catch(() => null), nachGeduld(null)]) : await netz;
  merke(ereignis.resultingClientId, antwort ? 'netz' : 'speicher');
  return antwort || alt;
}

/** Eine Datei der Hülle folgt der Entscheidung ihrer Seite, ohne eigene Zeitgrenze. */
async function teil(ereignis) {
  const anfrage = ereignis.request;
  if ((quellen.get(ereignis.clientId) ?? letzteQuelle) === 'speicher') return (await ausHuelle(anfrage)) || vomNetz(anfrage);
  try {
    return await vomNetz(anfrage);
  } catch (fehler) {
    // Die Verbindung ist mitten im Laden weg: lieber die gespeicherte Datei als eine leere Seite.
    const alt = await ausHuelle(anfrage);
    if (alt) return alt;
    throw fehler;
  }
}

/** Daten und Bilder: ohne Netz, oder wenn es zu lange dauert, der Speicher; die späte Antwort füllt ihn trotzdem. */
function inhalt(ereignis, frisch) {
  const anfrage = ereignis.request;
  const speicher = caches.open(INHALT);
  const netz = (frisch ? vomNetz(anfrage) : fetch(anfrage)).then(async (antwort) => {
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
  const pfad = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (pfad === 'daten.json') e.respondWith(inhalt(e, true));
  else if (pfad.startsWith('bilder/')) e.respondWith(inhalt(e, false));
  else if (DATEIEN.includes(pfad || './')) e.respondWith(anfrage.mode === 'navigate' ? seite(e) : teil(e));
});
