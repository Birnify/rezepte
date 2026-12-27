// Neue Fassungen der App: danach fragen, warten lassen, übernehmen. Wann, entscheidet modell/fassung.js.
import { istKochablauf } from '../adressen.js';
import { nachDemZeichnen, seitenlage, merkeRolle } from '../kern/buehne.js';
import { kochLage, sollWechseln, sollPruefen, beiUnbekanntemRezept } from '../modell/fassung.js';

const dienst = globalThis.navigator?.serviceWorker; // fehlt im Test
const GEDULD = 5000; // unter der Frist der Startwache in index.html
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

/** Nach einer neuen Fassung fragen und warten, bis sie ganz geladen ist, höchstens GEDULD: { neue, wartend? }. */
async function frageNach() {
  let neue = 'keine';
  const suche = async () => {
    const stelle = await anmeldung();
    await stelle?.update().catch(() => {});
    const wartend = stelle?.waiting || stelle?.installing;
    if (!wartend) return { neue };
    neue = 'unterwegs';
    return new Promise((da) => {
      const schaue = () => {
        if (wartend.state === 'installed') da({ neue: 'bereit', wartend });
        else if (wartend.state === 'redundant') da({ neue: 'keine' });
      };
      wartend.addEventListener('statechange', schaue);
      schaue();
    });
  };
  return Promise.race([suche(), warte(GEDULD).then(() => ({ neue }))]);
}

/**
 * Die verlangte Adresse nennt ein unbekanntes Rezept: erst nach einer neuen Fassung sehen. Beim Wechsel lädt das Startskript
 * dieselbe Adresse neu. Liefert 'fehlt' oder 'spaeter' (modell/fassung.js).
 */
export async function sucheUnbekanntesRezept() {
  if (!dienst?.controller) return 'fehlt'; // die Seite kam aus dem Netz, neuer geht es nicht
  const { neue, wartend } = await frageNach();
  const was = beiUnbekanntemRezept({ neue, darf: darf('start') });
  if (was !== 'wechseln') return was;
  uebernimm(wartend);
  await warte(3000);
  return 'spaeter';
}

/**
 * „Neu laden" auf Wunsch: erst eine neue Fassung holen und übernehmen, sonst käme dieselbe wieder. Anders als beim
 * Wechsel von selbst auch mitten im Kochen: Der Kochstand liegt im Speicher.
 */
export async function ladeNeu() {
  if (dienst?.controller) {
    const { wartend } = await frageNach();
    if (wartend) {
      const da = new Promise((fertig) => { dienst.addEventListener('controllerchange', fertig, { once: true }); });
      uebernimm(wartend);
      await Promise.race([da, warte(3000)]);
    }
  }
  location.reload();
}

/** Wartet eine geladene neue Fassung auf den Wechsel? */
export const wartetNeue = async () => !!dienst?.controller && !!(await anmeldung())?.waiting;
/** Erlauben die Regeln „Jetzt wechseln"? */
export const darfWechseln = () => darf('wunsch');
/** Die wartende Fassung übernehmen; das Neuladen löst `controllerchange` aus. */
export async function wechsleJetzt() {
  const wartend = (await anmeldung())?.waiting;
  if (wartend && darfWechseln()) uebernimm(wartend);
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
