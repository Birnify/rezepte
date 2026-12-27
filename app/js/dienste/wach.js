// Hält den Bildschirm wach, solange eine Kochseite offen ist.
let sperre = null;
let wach = false;
let angefragt = false;

export async function wachhalten() {
  wach = true;
  if (sperre || angefragt || document.visibilityState !== 'visible') return;
  angefragt = true;
  try {
    const neue = await navigator.wakeLock.request('screen');
    // Inzwischen kann die Seite verlassen sein.
    if (!wach) { neue.release(); return; }
    sperre = neue;
    neue.addEventListener('release', () => { if (sperre === neue) sperre = null; });
  } catch { /* gibt es hier nicht, oder Stromsparmodus */ } finally { angefragt = false; }
}

/** Die Sperre gilt sofort als weg: Folgt gleich die nächste Kochseite, fordert sie eine neue an. */
export function wachBeenden() {
  wach = false;
  sperre?.release();
  sperre = null;
}

document.addEventListener('visibilitychange', () => { if (wach) wachhalten(); });
