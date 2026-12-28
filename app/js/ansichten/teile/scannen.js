// Seite „QR-Code scannen" im Blatt „Sichern und übertragen": das Kamerabild und was mit einem gelesenen Code geschieht.
// Kamera und Leser: dienste/kamera.js; was ein Code ist und die Sätze zu den Fehlern: modell/scannen.js.
import { offenesBlatt } from '../../kern/blatt.js';
import { nachDemZeichnen, neuZeichnen } from '../../kern/buehne.js';
import { sicher } from '../../kern/einstieg.js';
import { gelesenerCode, kameraFehler, FREMDER_CODE } from '../../modell/scannen.js';
import { starteScanner, beendeScanner, scannerVideo } from '../../dienste/kamera.js';

const BILD = 'scanbild';
const HINWEIS = 'scanhinweis';

const istScanSeite = (blatt) => blatt?.art === 'sicherung' && blatt.seite === 'scannen';

/** `fremd`: Eben war ein Code im Bild, der keinen Plan trägt. Die Zeile dafür steht immer da, damit sie vorgelesen wird. */
export const scanSeite = ({ fremd }) => `<div class="karte scankarte" id="${BILD}"></div>
    <div class="scantext"><p>Halte die Kamera auf den Code am anderen Gerät.</p>
    <p id="${HINWEIS}" role="status">${fremd ? FREMDER_CODE : ''}</p></div>`;

/**
 * Nach jedem Zeichnen, auf jeder Seite: Steht die Scan-Seite da, kommt dasselbe `<video>` wieder an seinen Platz (es wird nie
 * neu aufgebaut). Steht sie nicht mehr da (Blatt zu, andere Seite, Zurück, Escape), geht die Kamera aus.
 */
function pflegeScanner() {
  const platz = istScanSeite(offenesBlatt()) && document.getElementById(BILD);
  if (!platz) { beendeScanner(); return; }
  const video = scannerVideo();
  if (!video || video.parentNode === platz) return;
  platz.replaceChildren(video);
  video.play?.()?.catch(() => {}); // manche Browser halten ein umgehängtes Video an
}
nachDemZeichnen(pflegeScanner);

/**
 * Die Scan-Seite des Blatts öffnen und die Kamera starten; der Aufrufer zeichnet danach neu. `beiLink(text)`: Ein Code mit
 * einem Plan ist gelesen, die Kamera ist schon aus. Geht es nicht, steht wieder die Seite zum Einfügen da, mit dem Grund.
 */
export function oeffneScan(blatt, beiLink) {
  Object.assign(blatt, { seite: 'scannen', fremd: false, kamera: '', fehler: '' });
  const hier = () => offenesBlatt() === blatt && blatt.seite === 'scannen';
  const zumEinfuegen = (kamera) => {
    if (!hier()) return;
    Object.assign(blatt, { seite: 'einfuegen', kamera });
    neuZeichnen();
  };
  starteScanner({
    beiCode: (text) => sicher(() => {
      if (!hier()) { beendeScanner(); return; }
      const code = gelesenerCode(text);
      if (code.art === 'plan') {
        beendeScanner();
        return beiLink(code.text);
      }
      // Einmal sagen, nicht bei jedem Bild; ohne neu zu zeichnen.
      if (blatt.fremd) return;
      blatt.fremd = true;
      const zeile = document.getElementById(HINWEIS);
      if (zeile) zeile.textContent = FREMDER_CODE;
    }),
    beiFehler: (fehler) => zumEinfuegen(kameraFehler(fehler).text),
    beiEnde: () => zumEinfuegen('')
  });
}

/** „Abbrechen" und Zurück auf der Scan-Seite. */
export function schliesseScan(blatt) {
  beendeScanner();
  Object.assign(blatt, { seite: 'einfuegen', fremd: false });
}
