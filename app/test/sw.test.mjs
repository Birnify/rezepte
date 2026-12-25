// Service Worker: Dateiliste und die Entscheidung „Netz oder Speicher" je Seitenladen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { huellenDateien, listeInSw } from '../../werkzeug/sw-liste.mjs';

test('die Liste in sw.js entspricht dem Dateibaum (sonst: node werkzeug/sw-liste.mjs)', () => {
  assert.deepEqual(listeInSw(), huellenDateien());
});

const horcher = {};
const lager = new Map(); // Adresse → gespeicherte Antwort
let netz; // (adresse) → Promise
let geschrieben = 0;
const antwort = (t) => ({ ok: true, t, clone() { return this; } });
const fach = { match: async (a) => lager.get(a.url), put: async () => { geschrieben++; } };
new Function('self', 'caches', 'fetch', 'setTimeout', readFileSync(new URL('../sw.js', import.meta.url), 'utf8'))(
  { addEventListener: (n, f) => { horcher[n] = f; }, location: { origin: 'https://x' }, registration: { scope: 'https://x/r/' } },
  { open: async () => fach },
  (a) => netz(a),
  (tun, _, wert) => setTimeout(tun, 5, wert) // die Zeitgrenze im Zeitraffer
);

const hole = (pfad, mehr) => {
  let p;
  horcher.fetch({ request: { method: 'GET', url: `https://x/r/${pfad}`, mode: pfad ? 'cors' : 'navigate' }, respondWith: (x) => { p = x; }, waitUntil() {}, ...mehr });
  return p;
};
for (const pfad of ['', 'app.js']) lager.set(`https://x/r/${pfad}`, antwort('alt'));
const spaet = () => new Promise((fertig) => setTimeout(fertig, 30, antwort('neu')));
const offline = async () => { throw new Error('offline'); };

test('Netz antwortet rechtzeitig: alles aus dem Netz, auch wenn eine Datei lange braucht', async () => {
  netz = async () => antwort('neu');
  assert.equal((await hole('', { resultingClientId: 's1' })).t, 'neu');
  netz = spaet;
  assert.equal((await hole('app.js', { clientId: 's1' })).t, 'neu', 'keine Zeitgrenze für Teile');
  assert.equal(geschrieben, 0, 'die Hülle wird nur beim Installieren gefüllt');
});

test('Netz zu langsam: alles aus dem Speicher, auch wenn das Netz danach schnell ist', async () => {
  netz = spaet;
  assert.equal((await hole('', { resultingClientId: 's2' })).t, 'alt');
  netz = async () => antwort('neu');
  assert.equal((await hole('app.js', { clientId: 's2' })).t, 'alt');
  assert.equal((await hole('app.js', { clientId: 's1' })).t, 'neu', 'die andere Seite bleibt beim Netz');
  assert.equal(geschrieben, 0);
});

test('ohne Netz aus dem Speicher; bei neuem Laden wird neu entschieden', async () => {
  netz = offline;
  assert.equal((await hole('', { resultingClientId: 's3' })).t, 'alt');
  assert.equal((await hole('app.js', { clientId: 's3' })).t, 'alt');
  netz = async () => antwort('neu');
  assert.equal((await hole('', { resultingClientId: 's4' })).t, 'neu');
  assert.equal((await hole('app.js', { clientId: 's4' })).t, 'neu');
});
