// Klingelton und Vibration. Ob es läutet, hängt am tatsächlichen Zustand des Tons: Nach Neuladen, Sperre, App-Wechsel oder
// Anruf hält ihn der Browser an, bis wieder jemand tippt.
let audio = null;
let vergeblich = false; // Freigeben ging nicht (kein Tonausgang): Die Ton-Zeile stünde sonst für immer vor „Ton aus"
let melder = () => {};

const kontext = () => globalThis.window?.AudioContext || globalThis.window?.webkitAudioContext;

function wechsel() {
  vergeblich = false;
  melder();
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
    const dieser = audio;
    dieser.resume().catch(() => {});
    setTimeout(() => {
      if (dieser.state === 'running' || vergeblich) return;
      vergeblich = true;
      melder();
    }, 1000);
  } catch { /* ohne Ton */ }
}

/** Kann gerade nichts läuten, obwohl ein Tipp es ändern könnte? */
export const tonGesperrt = () => !!kontext() && audio?.state !== 'running' && !vergeblich;

/** `tun` läuft, wenn der Ton angehalten wird oder wieder geht. */
export function beiTonwechsel(tun) {
  melder = tun;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wechsel(); });
}

export function ton() {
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
