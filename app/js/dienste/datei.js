// Dateien hinausgeben und hereinholen.

/** Bytes; größer ist keine Sicherung (die Zeichen zählt modell/sicherung.js). Gar nicht erst einlesen. */
const HOECHSTENS = 4_000_000;

/** Über das Teilen-Menü, wo es Dateien nimmt, sonst als Download. Liefert false, wenn das Menü abgebrochen wurde. */
export async function gibDatei(name, text) {
  const datei = new File([text], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [datei] })) {
    try {
      await navigator.share({ files: [datei] });
      return true;
    } catch (fehler) {
      if (fehler.name === 'AbortError') return false; // sonst nimmt das Menü die Datei nicht: als Download
    }
  }
  const verweis = document.createElement('a');
  verweis.href = URL.createObjectURL(datei);
  verweis.download = name;
  verweis.click();
  setTimeout(() => URL.revokeObjectURL(verweis.href), 60000);
  return true;
}

const liesText = async (datei) => {
  if (datei.size > HOECHSTENS) return '';
  try { return await datei.text(); } catch { return ''; }
};

let feld = null;

/** Eine Datei wählen lassen. Liefert ihren Text ('' wenn sie nicht zu lesen ist) oder null nach „Abbrechen". */
export function waehleDatei() {
  feld?.remove(); // ältere Browser melden kein Abbrechen, dann steht es noch da
  feld = document.createElement('input');
  feld.type = 'file';
  feld.accept = 'application/json,.json';
  feld.hidden = true;
  document.body.append(feld);
  return new Promise((fertig) => {
    feld.addEventListener('change', () => fertig(feld.files[0] ? liesText(feld.files[0]) : null));
    feld.addEventListener('cancel', () => fertig(null));
    feld.click();
  });
}
