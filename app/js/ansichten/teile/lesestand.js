// „Rest lesen", am Telefon und am Tablet: Passt die Karte nicht, rollt sie, und bis ihr Ende im Bild war, steht rechts „Rest lesen".
import { neuerLeser } from '../../modell/gesehen.js';
import { sperreNachLesen, leseSperre, zeigeTippsperre } from './tippsperre.js';

const leser = neuerLeser();
let stelle = { karte: 0, seite: 0 };
/** Was rollt: am Telefon die Karte, am Tablet die Fläche mit dem Satz. */
const rolle = () => document.querySelector('#kochkarte, #satzflaeche');

/** Verlauf am unteren Rand (24 px) und eine Zeile Satz: So viel bleibt beim Weiterrollen stehen. */
const UEBERLAPPUNG = 60;

/** Vor dem Zeichnen, solange das alte DOM noch steht: Dieselbe Karte behält ihre Rollstelle, eine neue beginnt oben. */
export function merkeKarte(bild) {
  const neu = leser.zeige(bild);
  stelle = neu ? { karte: 0, seite: 0 } : { karte: rolle()?.scrollTop ?? 0, seite: window.scrollY };
}

/** Beim Verlassen des Kochmodus. */
export function vergissKarte() {
  leser.vergiss();
}

/** Umhüllt eine Aktion, die erst nach dem Lesen der ganzen Karte geht. */
export const wennGelesen = (tun) => (ziel) => (leser.ungelesen || leseSperre() ? false : tun(ziel));

const amEnde = (karte) => karte.scrollTop + karte.clientHeight >= karte.scrollHeight - 2;

/** `frei`: Aus „Rest lesen" wurde eben „Weiter"; ein zweiter schneller Tipp soll es nicht treffen. */
function zeigeSperre(koch, frei) {
  const fokus = document.activeElement?.dataset?.aktion === 'restLesen';
  koch.classList.toggle('ungelesen', leser.ungelesen);
  if (frei) sperreNachLesen(); else zeigeTippsperre();
  if (fokus && !leser.ungelesen) koch.querySelector('[data-aktion="kochHaupt"]').focus({ preventScroll: true });
}

/** Nach dem Einpassen: `passt` sagt, ob alles auf der Karte zu sehen ist, `seite`, ob stattdessen die ganze Seite rollt. */
export function zeigeLesestand(koch, karte, { passt, seite }) {
  const rollt = !passt && !seite;
  const frei = leser.misst({ passt, seite });
  karte.classList.toggle('rollt', rollt);
  karte.classList.toggle('am-ende', amEnde(karte));
  const name = karte.dataset.name;
  karte.setAttribute('role', rollt ? 'region' : 'group');
  karte.setAttribute('aria-label', rollt ? `${name}, rollt` : name);
  karte.tabIndex = rollt ? 0 : -1;
  zeigeSperre(koch, frei);
}

/** Nach jedem Zeichnen: Rollstelle zurück und auf das Rollen achten. */
export function beobachteKarte() {
  const karte = rolle();
  if (!karte) return;
  const koch = karte.closest('.kochmodus, .kochtafel');
  karte.scrollTop = stelle.karte;
  if (koch.classList.contains('seitig')) window.scrollTo(0, stelle.seite);
  karte.addEventListener('scroll', () => {
    const ende = amEnde(karte);
    karte.classList.toggle('am-ende', ende);
    if (ende && karte.classList.contains('rollt') && leser.ungelesen) zeigeSperre(koch, leser.sah());
  }, { passive: true });
}

/** „Rest lesen": eine Kartenhöhe weiter. */
export function rolleWeiter() {
  const karte = rolle();
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  karte.scrollBy({ top: Math.max(karte.clientHeight - UEBERLAPPUNG, karte.clientHeight / 2), behavior: ruhig ? 'auto' : 'smooth' });
}
