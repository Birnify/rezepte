// Das Suchfeld der Übersicht am Telefon und Tablet. Am iPhone verkleinert die Tastatur das Fenster nicht, sie schiebt den Ausschnitt:
// Festes am unteren Rand stünde dann mitten im Bild. Solange geschrieben wird, trägt `body` deshalb `tippt` (app.css): Die Reiter
// weichen, was läutet, steht unter dem Suchfeld. Wer die Treffer mit dem Finger rollt, schließt die Tastatur.
const ZUG = 10;
/** Erst nach dem Klick, der die Tastatur schließt: Käme die Leiste sofort zurück, läge sie unter dem Finger. */
const RUHE = 300;

let gebunden = null;
let uhr = 0;

const schreibt = () => !!gebunden && document.activeElement === gebunden;

function stelle() {
  clearTimeout(uhr);
  document.body.classList.toggle('tippt', schreibt());
}

/** Senkrecht gezogen schließt die Tastatur, auch unterhalb weniger Treffer; ein Wisch über die Kapseln nicht. */
function beiZug() {
  let von = null;
  document.addEventListener('touchstart', ({ touches }) => { von = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null; }, { passive: true });
  document.addEventListener('touchmove', ({ touches }) => {
    if (!von || !schreibt()) return;
    const [x, y] = [Math.abs(touches[0].clientX - von.x), Math.abs(touches[0].clientY - von.y)];
    if (y > ZUG && y > x) gebunden.blur();
  }, { passive: true });
}

/**
 * Nach jedem Zeichnen der Seite; ein Feld, in dem geschrieben wird, bleibt dabei dasselbe Element (kern/buehne.js).
 * beginne()  das Feld bekommt den Fokus
 * escape()   Escape im Feld
 */
export function bindeSuchfeld({ beginne, escape }) {
  const feld = document.querySelector('#suche');
  if (!feld) return;
  if (!gebunden) beiZug();
  if (feld !== gebunden) {
    gebunden = feld;
    feld.addEventListener('focus', () => { stelle(); beginne(); });
    feld.addEventListener('blur', () => { clearTimeout(uhr); uhr = setTimeout(stelle, RUHE); });
    feld.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Enter') feld.blur();
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); escape(); }
    });
    // Ein Tipp auf Kreuz, Kapsel oder „Abbrechen" nimmt dem Feld nicht den Fokus, sonst ginge die Tastatur beim Filtern zu.
    feld.closest('.uebersicht').addEventListener('mousedown', (e) => { if (schreibt() && e.target.closest('button')) e.preventDefault(); });
  }
  stelle();
}
