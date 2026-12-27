// Die kurze Meldung unten.
import { neuZeichnen } from '../kern/buehne.js';
import { sicher, lesung } from '../kern/einstieg.js';
import { Veraltet } from '../kern/zustand.js';

let uhr;

/** Kurze Meldung; mit Knopf oder Verweis bleibt sie mit ihm bedienbar. */
export function hinweis(text, { knopf, href, tun, dauer = 3000 } = {}) {
  const el = document.getElementById('hinweis');
  el.textContent = text;
  el.classList.toggle('unten', !!knopf);
  if (knopf) {
    const k = document.createElement(href ? 'a' : 'button');
    if (href) k.href = href; else k.type = 'button';
    k.textContent = knopf;
    k.addEventListener('click', () => { el.hidden = true; sicher(() => tun?.()); });
    el.append(k);
  }
  el.hidden = false;
  clearTimeout(uhr);
  uhr = setTimeout(() => { el.hidden = true; }, dauer);
}

/**
 * Meldung mit „Rückgängig": `zuruecknehmen` stellt den alten Stand her, danach wird neu gezeichnet. Hat inzwischen ein
 * anderes Fenster etwas geändert, passt das Gemerkte nicht mehr zum Stand: Dann wird nichts zurückgenommen. Liefert
 * `zuruecknehmen` false, ging es nicht mehr, und das wird gesagt.
 */
export function mitRueckgaengig(text, zuruecknehmen, { dauer = 5000 } = {}) {
  const war = lesung();
  hinweis(text, {
    knopf: 'Rückgängig',
    dauer,
    tun: () => {
      if (lesung() !== war) throw new Veraltet('„Rückgängig" gehört zu einem älteren Stand.');
      if (zuruecknehmen() === false) hinweis('Seitdem wurde etwas geändert. Rückgängig geht nicht mehr.', { dauer });
      neuZeichnen();
    }
  });
}
