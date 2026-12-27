// Neue Fassungen der App: danach fragen, warten lassen, übernehmen. Wann, entscheidet modell/fassung.js.
import { istKochablauf } from '../adressen.js';
import { nachDemZeichnen, seitenlage, merkeRolle } from '../kern/buehne.js';
import { kochLage, sollWechseln, sollPruefen } from '../modell/fassung.js';

const dienst = navigator.serviceWorker;
let abgeloest = false; // ein anderes Fenster (oder dieses) hat gewechselt, hier läuft noch der alte Code
let verdecktAb = null;
let geprueft = 0;

const warte = (ms) => new Promise((fertig) => { setTimeout(fertig, ms); });
const anmeldung = () => dienst.getRegistration().catch(() => null);
const darf = (anlass, mehr) => sollWechseln(anlass, { imKochablauf: istKochablauf(location.hash), ...kochLage(), ...mehr });
const uebernimm = (wartend) => wartend.postMessage('uebernehmen');

/**
 * Wartet eine neue Fassung, übernimmt sie jetzt, bevor etwas zu sehen ist. Das Neuladen löst das Startskript in index.html
 * aus, sobald sie da ist. Klappt es nicht in 3 Sekunden, startet die vorhandene.
 */
export async function wechsleBeimStart() {
  if (!dienst?.controller) return;
  const stelle = await Promise.race([anmeldung(), warte(1000)]);
  if (!stelle?.waiting || !darf('start')) return;
  uebernimm(stelle.waiting);
  await warte(3000);
}

function ladeNach() {
  if (!abgeloest || !darf('fremd')) return;
  merkeRolle();
  location.reload();
}

const pruefe = (stelle) => {
  geprueft = Date.now();
  stelle?.update().catch(() => {}); // ohne Netz: beim nächsten Mal
};

async function beiSichtwechsel() {
  if (document.visibilityState === 'hidden') { verdecktAb = Date.now(); return; }
  const verdeckt = verdecktAb == null ? 0 : Date.now() - verdecktAb;
  verdecktAb = null;
  if (abgeloest) { ladeNach(); return; }
  const stelle = await anmeldung();
  if (stelle?.waiting && darf('fortsetzen', { verdeckt, ...seitenlage() })) uebernimm(stelle.waiting);
  else if (sollPruefen(geprueft)) pruefe(stelle);
}

/** Nach dem Start aufrufen: Der erste Besuch lädt erst dann den Speicher voll. */
export function beobachteFassung() {
  if (!dienst) return;
  let gesteuert = !!dienst.controller;
  dienst.addEventListener('controllerchange', () => {
    abgeloest = gesteuert; // beim allerersten Besuch wechselt nichts
    gesteuert = true;
    ladeNach();
  });
  document.addEventListener('visibilitychange', beiSichtwechsel);
  // Erst nach dem Zeichnen, wenn auch der Rollstand stimmt.
  nachDemZeichnen(() => { if (abgeloest) setTimeout(ladeNach); });
  dienst.register('sw.js').then((stelle) => { if (gesteuert) pruefe(stelle); }, () => {});
}
