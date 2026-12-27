// Fotos für die Zeit ohne Netz vorladen. Abgelegt werden sie im Service Worker (app/sw.js); hier steht, wann und in welcher
// Reihenfolge. Ohne eigene Oberfläche: Was nicht klappt, versucht der nächste Start.
import { geplanteFotos, alleKleinenFotos } from '../modell/fotos.js';

const RUHE = 3000; // nach dem Start: erst die Fotos, die man gerade sieht
const FRIST = 25000; // etwas mehr als die Frist im Service Worker

const dienst = globalThis.navigator?.serviceWorker; // fehlt im Test
const warte = (ms) => new Promise((fertig) => { setTimeout(fertig, ms); });
const darf = () => document.visibilityState === 'visible' && navigator.onLine !== false;

/** Ein paar Fotos in Auftrag geben; false: aufhören. */
function bestelle(helfer, fotos) {
  const { port1, port2 } = new MessageChannel();
  const antwort = new Promise((da) => { port1.onmessage = (e) => da(e.data); });
  helfer.postMessage({ fotos }, [port2]);
  return Promise.race([antwort, warte(FRIST).then(() => false)]).finally(() => port1.close());
}

/**
 * In kleinen Portionen, damit das Laden nie im Weg ist: Es endet, sobald die App verdeckt oder ohne Netz ist, und hält den
 * Service Worker nicht lange fest, wenn eine neue Fassung übernehmen will.
 */
async function lade(fotos, jeMal) {
  const helfer = (await dienst.ready).active;
  for (let i = 0; i < fotos.length; i += jeMal) {
    if (!darf() || !await bestelle(helfer, fotos.slice(i, i + jeMal))) return false;
  }
  return true;
}

async function ladeGeplante() {
  const { klein, gross } = geplanteFotos();
  return await lade(klein, 4) && lade(gross, 1);
}

/** Nach dem Einplanen aufrufen. */
export function ladeGeplanteFotos() {
  if (dienst) ladeGeplante().catch(() => {});
}

let laeuft = false;
let vollstaendig = false;

async function ladeAlle() {
  if (laeuft || vollstaendig) return;
  laeuft = true;
  try {
    await warte(RUHE);
    // Bei Datensparmodus nur, was für geplante Gerichte gebraucht wird.
    vollstaendig = await ladeGeplante() && (navigator.connection?.saveData || await lade(alleKleinenFotos(), 4));
  } catch { /* beim nächsten Mal */ } finally { laeuft = false; }
}

/** Nach dem Start aufrufen. Wurde das Laden unterbrochen, geht es weiter, sobald die App wieder zu sehen ist. */
export function beobachteFotos() {
  if (!dienst) return;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') ladeAlle(); });
  window.addEventListener('online', ladeAlle);
  if (document.readyState === 'complete') ladeAlle(); else window.addEventListener('load', ladeAlle, { once: true });
}
