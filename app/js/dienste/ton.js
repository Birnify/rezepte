// Klingelton und Vibration.
let audio = null;

/** Muss aus einer Berührung heraus aufgerufen werden, sonst bleibt der Ton stumm. */
export function tonFreigeben() {
  try {
    const Kontext = window.AudioContext || window.webkitAudioContext;
    if (!audio && Kontext) audio = new Kontext();
    if (audio?.state === 'suspended') audio.resume();
  } catch { /* ohne Ton */ }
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
