// Die Kamera und der Leser für QR-Codes (js/fremd/jsQR.js). Höchstens ein Scanner läuft; er endet mit `beendeScanner`, wenn die
// Seite verdeckt wird, wenn die Kamera von sich aus abbricht und wenn sein Bild nicht mehr auf der Seite steht.
// Kein Bild verlässt das Gerät oder wird aufgehoben: Gelesen wird über eine Zeichenfläche, die nur im Arbeitsspeicher liegt.
import { ausschnitt, KEINE_KAMERA, KEIN_LESER } from '../modell/scannen.js';

/** Relativ zur Seite: So liefert der Service Worker die Datei aus dem Speicher der Fassung. */
const LESER = 'js/fremd/jsQR.js';
/** Millisekunden Pause nach einem Leseversuch: höchstens gut sechsmal je Sekunde, und langsame Geräte bekommen Luft für Tipps. */
const TAKT = 160;

const fehler = (name) => Object.assign(new Error(name), { name });

let ladung = null;

/**
 * Den Leser holen, erst wenn gescannt wird: ein klassisches Skript, das `jsQR` an das Fenster hängt. Scheitert das Laden
 * (ohne Netz und nicht im Speicher), wirft es `KeinLeser`; der nächste Versuch lädt neu.
 */
export function ladeLeser() {
  if (typeof globalThis.jsQR === 'function') return Promise.resolve(globalThis.jsQR);
  ladung ||= new Promise((fertig, scheitert) => {
    const skript = document.createElement('script');
    const gehtNicht = () => { ladung = null; skript.remove(); scheitert(fehler(KEIN_LESER)); };
    skript.addEventListener('load', () => (typeof globalThis.jsQR === 'function' ? fertig(globalThis.jsQR) : gehtNicht()));
    skript.addEventListener('error', gehtNicht);
    skript.src = new URL(LESER, document.baseURI).href;
    document.head.append(skript);
  });
  return ladung;
}

/** Die rückwärtige Kamera ohne Ton; wo es nur eine andere gibt, die. Wirft, was der Browser wirft, oder `KeineKamera`. */
export async function oeffneKamera() {
  if (!globalThis.navigator?.mediaDevices?.getUserMedia) throw fehler(KEINE_KAMERA);
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }
  });
}

/** Alle Spuren anhalten: Erst dann erlischt die Kameraanzeige des Geräts. */
export function beendeStrom(strom) {
  for (const spur of strom?.getTracks?.() ?? []) spur.stop();
}

let scanner = null; // { video, strom, takt, lauf, aus, flaeche, stift, beiEnde }

/** Das Bild des laufenden Scanners; die Ansicht stellt es nach jedem Zeichnen wieder an seinen Platz. */
export const scannerVideo = () => scanner?.video ?? null;

/** Kamera aus, Takt aus; beliebig oft aufzurufen. Ruft nichts zurück. */
export function beendeScanner() {
  const alt = scanner;
  if (!alt) return;
  scanner = null;
  alt.aus = true;
  clearTimeout(alt.takt);
  beendeStrom(alt.strom);
  alt.video.srcObject = null;
  alt.video.remove();
}

/** Der Scanner endet, ohne dass jemand es verlangt hat (Seite verdeckt, Bild nicht mehr da): beenden und es der Ansicht sagen. */
function brichAb(dieser) {
  if (scanner !== dieser) return;
  beendeScanner();
  dieser.beiEnde?.();
}

function liesBild(dieser, lies, beiCode) {
  const { video } = dieser;
  if (!video.isConnected) { brichAb(dieser); return; }
  if (video.readyState < 2) return;
  const a = ausschnitt(video.videoWidth, video.videoHeight, dieser.lauf);
  if (!a) return;
  dieser.lauf += 1;
  dieser.flaeche ||= document.createElement('canvas');
  if (dieser.flaeche.width !== a.kante || dieser.flaeche.height !== a.kante) {
    Object.assign(dieser.flaeche, { width: a.kante, height: a.kante });
    dieser.stift = null;
  }
  dieser.stift ||= dieser.flaeche.getContext('2d', { willReadFrequently: true });
  dieser.stift.drawImage(video, a.x, a.y, a.seite, a.seite, 0, 0, a.kante, a.kante);
  const code = lies(dieser.stift.getImageData(0, 0, a.kante, a.kante).data, a.kante, a.kante, { inversionAttempts: 'dontInvert' });
  if (code && scanner === dieser) beiCode(code.data);
}

/**
 * Kamera und Leser starten und von da an lesen. Liefert sofort das `<video>`; das Bild kommt, sobald die Kamera läuft.
 * `beiCode(text)` für jeden gelesenen Code (der Scanner läuft weiter, bis `beendeScanner`), `beiFehler(fehler)`, wenn es nicht
 * beginnt oder die Kamera wegbricht, `beiEnde()`, wenn er von selbst endet. Nach Fehler und Ende ist die Kamera schon aus.
 */
export function starteScanner({ beiCode, beiFehler, beiEnde }) {
  beendeScanner();
  const video = document.createElement('video');
  // iOS zeigt das Bild nur so in der Seite statt im Vollbild und spielt es ohne Tipp ab.
  for (const merkmal of ['playsinline', 'muted', 'autoplay']) video.setAttribute(merkmal, '');
  Object.assign(video, { muted: true, playsInline: true, autoplay: true });
  video.setAttribute('aria-label', 'Kamerabild');
  const dieser = { video, strom: null, takt: 0, lauf: 0, aus: false, beiEnde };
  scanner = dieser;
  const scheitere = (grund) => {
    if (dieser.aus) return;
    beendeScanner();
    beiFehler(grund);
  };
  const kamera = oeffneKamera().then((strom) => {
    // Kam die Erlaubnis erst, nachdem der Scanner schon beendet war, bleibt kein Strom übrig.
    if (dieser.aus) { beendeStrom(strom); return null; }
    dieser.strom = strom;
    for (const spur of strom.getVideoTracks()) spur.addEventListener('ended', () => scheitere(fehler('NotReadableError')));
    return strom;
  });
  Promise.all([kamera, ladeLeser()]).then(([strom, lies]) => {
    if (dieser.aus) return;
    video.srcObject = strom;
    video.play?.()?.catch(() => {});
    const runde = () => {
      if (dieser.aus) return;
      liesBild(dieser, lies, beiCode);
      if (!dieser.aus) dieser.takt = setTimeout(runde, TAKT);
    };
    dieser.takt = setTimeout(runde, TAKT);
  }).catch(scheitere);
  return video;
}

function beiVerdecken() {
  if (scanner && document.visibilityState === 'hidden') brichAb(scanner);
}
if (globalThis.document?.addEventListener) {
  document.addEventListener('visibilitychange', beiVerdecken);
  globalThis.addEventListener?.('pagehide', () => { if (scanner) brichAb(scanner); });
}
