// „Rest lesen" am Telefon: Passt die Karte nicht, rollt sie, und bis ihr Ende im Bild war, steht rechts „Rest lesen".
import { neuerLeser } from '../../modell/gesehen.js';
import { sperre } from './tippsperre.js';

const leser = neuerLeser();
let gesperrt = false;
let stelle = { karte: 0, seite: 0 };

/** Verlauf am unteren Rand (24 px) und eine Zeile Satz: So viel bleibt beim Weiterrollen stehen. */
const UEBERLAPPUNG = 60;

/** Vor dem Zeichnen, solange das alte DOM noch steht: Dieselbe Karte behält ihre Rollstelle, eine neue beginnt oben. */
export function merkeKarte(bild) {
  const neu = leser.zeige(bild);
  stelle = neu ? { karte: 0, seite: 0 } : { karte: document.getElementById('kochkarte')?.scrollTop ?? 0, seite: window.scrollY };
  gesperrt = false;
}

/** Beim Verlassen des Kochmodus. */
export function vergissKarte() {
  leser.vergiss();
  gesperrt = false;
}

/** Umhüllt eine Aktion, die erst nach dem Lesen der ganzen Karte geht. */
export const wennGelesen = (tun) => (ziel) => (gesperrt ? false : tun(ziel));

const amEnde = (karte) => karte.scrollTop + karte.clientHeight >= karte.scrollHeight - 2;

function zeigeSperre(koch, karte) {
  const fokus = document.activeElement?.dataset?.aktion === 'restLesen';
  koch.classList.toggle('ungelesen', gesperrt);
  for (const knopf of koch.querySelectorAll('[data-erst-lesen]')) {
    if (gesperrt) knopf.setAttribute('aria-disabled', 'true'); else knopf.removeAttribute('aria-disabled');
  }
  if (fokus && !gesperrt) koch.querySelector('[data-aktion="kochHaupt"]').focus({ preventScroll: true });
}

/** Nach dem Einpassen: `passt` sagt, ob alles auf der Karte zu sehen ist, `seite`, ob stattdessen die ganze Seite rollt. */
export function zeigeLesestand(koch, karte, { passt, seite }) {
  if (passt) leser.sah();
  const rollt = !passt && !seite;
  gesperrt = rollt && !leser.gesehen;
  karte.classList.toggle('rollt', rollt);
  karte.classList.toggle('am-ende', amEnde(karte));
  const name = karte.dataset.name;
  karte.setAttribute('role', rollt ? 'region' : 'group');
  karte.setAttribute('aria-label', rollt ? `${name}, rollt` : name);
  karte.tabIndex = rollt ? 0 : -1;
  zeigeSperre(koch, karte);
}

/** Nach jedem Zeichnen: Rollstelle zurück und auf das Rollen achten. */
export function beobachteKarte() {
  const karte = document.getElementById('kochkarte');
  if (!karte) return;
  const koch = karte.closest('.kochmodus');
  karte.scrollTop = stelle.karte;
  if (koch.classList.contains('seitig')) window.scrollTo(0, stelle.seite);
  karte.addEventListener('scroll', () => {
    const ende = amEnde(karte);
    karte.classList.toggle('am-ende', ende);
    if (!ende || !gesperrt) return;
    leser.sah();
    gesperrt = false;
    // Aus „Rest lesen" wird „Weiter": Ein zweiter schneller Tipp soll es nicht treffen.
    sperre();
    zeigeSperre(koch, karte);
  }, { passive: true });
}

/** „Rest lesen": eine Kartenhöhe weiter. */
export function rolleWeiter() {
  const karte = document.getElementById('kochkarte');
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  karte.scrollBy({ top: Math.max(karte.clientHeight - UEBERLAPPUNG, karte.clientHeight / 2), behavior: ruhig ? 'auto' : 'smooth' });
}
