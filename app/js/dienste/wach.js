// Hält den Bildschirm wach. Wann, sagt `sollWachBleiben` in modell/timer.js; `halteWach` läuft nach jedem Zeichnen und im Takt.
// Der Browser nimmt die Sperre beim Verdecken der Seite weg, manchmal auch sonst: Dann wird neu gefragt.
const NOCHMAL = 30000; // so lange nach einer Ablehnung, außer es wird getippt oder die App kommt nach vorn
let sperre = null;
let wach = false;
let angefragt = false;
let abgelehnt = false;
let erstAb = 0;
let melder = () => {};

const gibtEs = () => !!globalThis.navigator?.wakeLock;

/** Hält dieses Gerät den Bildschirm nicht wach, obwohl es sollte (kein `wakeLock` oder abgelehnt, etwa im Stromsparmodus)? */
export const haeltNichtWach = () => !gibtEs() || abgelehnt;
/** `tun` läuft, wenn sich `haeltNichtWach` ändert. */
export const beiWachwechsel = (tun) => { melder = tun; };

function merke(neu) {
  if (neu === abgelehnt) return;
  abgelehnt = neu;
  melder();
}

async function frage() {
  if (!wach || sperre || angefragt || !gibtEs() || document.visibilityState !== 'visible') return;
  angefragt = true;
  try {
    const neue = await navigator.wakeLock.request('screen');
    merke(false);
    // Inzwischen kann es nicht mehr nötig sein.
    if (!wach) { neue.release(); return; }
    sperre = neue;
    neue.addEventListener('release', () => { if (sperre === neue) sperre = null; });
  } catch {
    erstAb = Date.now() + NOCHMAL;
    // Verdeckt oder noch ohne jeden Tipp lehnen Browser immer ab: Das sagt nichts über das Gerät.
    if (document.visibilityState === 'visible' && navigator.userActivation?.hasBeenActive !== false) merke(true);
  } finally { angefragt = false; }
}

/** Von jetzt an wach halten oder nicht mehr; beliebig oft aufzurufen. */
export function halteWach(an) {
  wach = an;
  if (an) {
    if (Date.now() >= erstAb) frage();
    return;
  }
  sperre?.release();
  sperre = null;
}

function gleichNochmal() {
  erstAb = 0;
  frage();
}
document.addEventListener('visibilitychange', gleichNochmal);
document.addEventListener('click', gleichNochmal);
