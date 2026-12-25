// Die kurze Meldung unten.
import { neuZeichnen } from '../kern/buehne.js';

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
    k.addEventListener('click', () => { el.hidden = true; tun?.(); });
    el.append(k);
  }
  el.hidden = false;
  clearTimeout(uhr);
  uhr = setTimeout(() => { el.hidden = true; }, dauer);
}

/** Meldung mit „Rückgängig": `zuruecknehmen` stellt den alten Stand her, danach wird neu gezeichnet. */
export const mitRueckgaengig = (text, zuruecknehmen) => hinweis(text, {
  knopf: 'Rückgängig',
  dauer: 5000,
  tun: () => { zuruecknehmen(); neuZeichnen(); }
});
