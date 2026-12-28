// QR-Code in der App scannen: was aus einem gelesenen Code wird, welcher Teil des Kamerabilds gelesen wird und was die App
// sagt, wenn die Kamera nicht geht. Rein; Kamera und Leser stehen in dienste/kamera.js, die Seite in ansichten/teile/scannen.js.
import { paketAus } from '../adressen.js';

/**
 * So viele Bildpunkte hat die Kante des gelesenen Bilds höchstens. Der größte Code der Übergabe hat 117 Felder je Seite
 * (modell/uebergabe.js); füllt er zwei Drittel der Kante, bleiben gut 6 Punkte je Feld. Mehr kostet nur Rechenzeit.
 */
export const KANTE_HOECHSTENS = 1080;
/** Kleiner wird nie gerechnet, außer die Kamera liefert weniger. */
const KANTE_MINDESTENS = 480;
/**
 * Der Leser trifft einen großen Code (ab etwa 100 Feldern je Seite) nicht in jedem Bild: Ob er ihn findet, hängt davon ab, wie die
 * Felder auf den Bildpunkten liegen. Deshalb wechselt die Größe von Versuch zu Versuch; die volle ist immer dabei. Gemessen an
 * einem Code mit 117 Feldern trägt jede der drei Stufen Treffer bei, die die anderen nicht haben.
 */
export const LESESTUFEN = [1, 0.85, 0.7];

/**
 * Der Ausschnitt des Kamerabilds, der gelesen wird: das Quadrat in der Mitte, so wie es die Karte zeigt. { x, y, seite, kante };
 * `kante` ist die Größe, in der gelesen wird: nie vergrößert, im ersten von je drei Versuchen (`lauf` zählt sie) erst über
 * `KANTE_HOECHSTENS` verkleinert, in den anderen nach `LESESTUFEN`. Ohne Bild null.
 */
export function ausschnitt(breite, hoehe, lauf = 0) {
  if (!(breite > 0) || !(hoehe > 0)) return null;
  const seite = Math.min(breite, hoehe);
  const voll = Math.min(seite, KANTE_HOECHSTENS);
  const kante = Math.max(Math.round(voll * LESESTUFEN[lauf % LESESTUFEN.length]), Math.min(voll, KANTE_MINDESTENS));
  return { x: Math.floor((breite - seite) / 2), y: Math.floor((hoehe - seite) / 2), seite, kante };
}

/**
 * Was ein gelesener Code ist: { art: 'plan', text } für einen Link mit einem Plan (er geht denselben Weg wie ein eingefügter),
 * { art: 'fremd' } für jeden anderen Code, null, wenn im Bild keiner war.
 */
export function gelesenerCode(text) {
  if (text == null) return null;
  return paketAus(text) ? { art: 'plan', text } : { art: 'fremd' };
}

export const FREMDER_CODE = 'Das ist kein Code mit einem Plan.';

/** Namen der Fehler, die dienste/kamera.js selbst wirft. */
export const KEINE_KAMERA = 'KeineKamera';
export const KEIN_LESER = 'KeinLeser';

const ARTEN = {
  NotAllowedError: 'gesperrt', SecurityError: 'gesperrt', PermissionDeniedError: 'gesperrt',
  NotFoundError: 'keine', DevicesNotFoundError: 'keine', OverconstrainedError: 'keine', NotSupportedError: 'keine', [KEINE_KAMERA]: 'keine',
  NotReadableError: 'belegt', TrackStartError: 'belegt', AbortError: 'belegt',
  [KEIN_LESER]: 'leser'
};
const SAETZE = {
  gesperrt: 'Die Kamera ist für diese Seite gesperrt. In den Einstellungen erlauben oder den Link einfügen.',
  keine: 'Hier gibt es keine Kamera. Füge den Link ein.',
  belegt: 'Die Kamera ist gerade belegt. Andere Apps mit Kamera schließen und noch einmal versuchen, oder den Link einfügen.',
  leser: 'Der Scanner ließ sich nicht laden. Mit Netz noch einmal versuchen oder den Link einfügen.',
  sonst: 'Die Kamera ließ sich nicht starten. Füge den Link ein.'
};

/** Warum das Scannen nicht begann: { art, text }; `fehler` ist, was Browser oder Dienst geworfen haben. */
export function kameraFehler(fehler) {
  const art = Object.hasOwn(ARTEN, fehler?.name ?? '') ? ARTEN[fehler.name] : 'sonst';
  return { art, text: SAETZE[art] };
}
