// Klingelton und Vibration. Ob es läutet, hängt am tatsächlichen Zustand des Tons: Nach Neuladen, Sperre, App-Wechsel oder
// Anruf hält ihn der Browser an, bis wieder jemand tippt.
let audio = null;
let versucht = false; // seit der letzten Änderung getippt: Geht der Ton trotzdem nicht, stünde die Ton-Zeile sonst für immer vor „Ton aus"
let laut = false;
let melder = () => {};

const kontext = () => globalThis.window?.AudioContext || globalThis.window?.webkitAudioContext;

function wechsel() {
  versucht = false;
  melder();
}

/** Fortsetzen; was der Browser dabei wirft oder statt eines Promise liefert, stört nichts. */
function setzeFort() {
  try { Promise.resolve(audio.resume()).catch(() => {}); } catch { /* bleibt gesperrt */ }
}

/** Muss aus einem Tipp heraus aufgerufen werden (`click` oder `touchend`), sonst bleibt der Ton stumm. */
export function tonFreigeben() {
  try {
    const Kontext = kontext();
    if (!Kontext || audio?.state === 'running') return;
    if (!audio || audio.state === 'closed') {
      audio = new Kontext();
      audio.onstatechange = wechsel;
    }
    setzeFort();
  } catch { /* ohne Ton */ }
  // Das Ende eines Wischens kommt auch als `touchend`, gibt aber nichts frei: Dann bleibt die Ton-Zeile stehen.
  if (globalThis.navigator?.userActivation?.isActive === false) return;
  if (versucht) return;
  versucht = true;
  melder();
}

/** Kann gerade nichts läuten, obwohl ein Tipp es ändern könnte? */
export const tonGesperrt = () => !!kontext() && audio?.state !== 'running' && !versucht;

/** `tun` läuft, wenn der Ton angehalten wird, wieder geht oder jemand zum Freigeben getippt hat. */
export function beiTonwechsel(tun) {
  melder = tun;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    wechsel();
    // Manche Browser lassen den Ton nach der Rückkehr ohne Tipp weiterlaufen; sonst bleibt die Ton-Zeile stehen.
    if (audio && !['running', 'closed'].includes(audio.state)) setzeFort();
  });
}

/**
 * Nur während des Läutens gilt der Ton als Wiedergabe: Am iPhone läutet es dann auch bei stumm geschaltetem Gerät, und sonst
 * läuft fremde Musik weiter.
 */
function alsWiedergabe(an) {
  laut = an;
  try { if (navigator.audioSession) navigator.audioSession.type = an ? 'playback' : 'auto'; } catch { /* kennt der Browser nicht */ }
}

/** Einmal läuten: drei kurze Töne. */
export function ton() {
  if (!laut) alsWiedergabe(true);
  if (audio?.state === 'running') {
    for (let i = 0; i < 3; i++) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      const t = audio.currentTime + i * 0.3;
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.35, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + 0.25);
    }
  }
  navigator.vibrate?.([300, 150, 300]);
}

/** Es läutet nichts mehr. */
export const tonRuhe = () => { if (laut) alsWiedergabe(false); };
