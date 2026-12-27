// Tippsperre im Kochmodus: Nach jedem Kartenwechsel und immer, wenn bei den Knöpfen oder Timern etwas erscheint oder
// verschwindet, nehmen sie eine Sekunde lang keinen Tipp an. Ein Doppeltipp trifft so nie das, was gerade nachrückt.
// Zu sehen ist das an `tippsperre` am Kochmodus (blasse Knöpfe), zu hören an `aria-disabled`. Nach „Rest lesen" gilt sie
// nur für „Weiter" und die Kartenaktionen, die erst nach dem Lesen gehen (`lesesperre`).
import { neueSperre } from '../../modell/gesehen.js';

/** Die Knöpfe, deren Handlung `wennFrei` umhüllt. „Rückgängig" gehört nicht dazu: Es rückt nie unter den Finger. */
const KNOEPFE = ['voriger', 'restLesen', 'kochHaupt', 'kochNeben', 'timerStart', 'timerEnde', 'tonAus', 'timerSprung', 'timerBlatt', 'zurStelle']
  .map((aktion) => `[data-aktion="${aktion}"]`).join();
const zeit = neueSperre();
let gezeigt = null;
let uhr;

const erstLesen = (knopf) => knopf.hasAttribute('data-erst-lesen');
const nachLesen = (knopf) => erstLesen(knopf) || knopf.dataset.aktion === 'kochHaupt';

/** Den Zustand der Knöpfe zeigen, nach jedem Zeichnen; er endet von selbst. */
export function zeigeTippsperre() {
  clearTimeout(uhr);
  const koch = document.querySelector('.kochmodus, .kochtafel');
  if (!koch) return;
  const jetzt = Date.now();
  const ungelesen = koch.classList.contains('ungelesen');
  const [alles, lesen] = [zeit.rest(jetzt), zeit.rest(jetzt, true)];
  koch.classList.toggle('tippsperre', alles > 0);
  koch.classList.toggle('lesesperre', lesen > 0);
  for (const knopf of document.querySelectorAll(KNOEPFE)) {
    if (zeit.rest(jetzt, nachLesen(knopf)) || (ungelesen && erstLesen(knopf))) knopf.setAttribute('aria-disabled', 'true');
    else knopf.removeAttribute('aria-disabled');
  }
  if (lesen) uhr = setTimeout(zeigeTippsperre, alles || lesen);
}

/** Aus „Rest lesen" ist „Weiter" geworden. */
export function sperreNachLesen() {
  zeit.nachLesen(Date.now());
  zeigeTippsperre();
}
export const leseSperre = () => zeit.rest(Date.now(), true) > 0;

/** Bei jedem Zeichnen aufrufen; `kennung` beschreibt, was gerade zum Antippen dasteht. Auch das erste Mal sperrt. */
export function merkeKennung(kennung) {
  if (kennung !== gezeigt) zeit.alles(Date.now());
  gezeigt = kennung;
}

/** Beim Verlassen des Kochmodus. */
export function vergissKennung() {
  gezeigt = null;
  clearTimeout(uhr);
}

/** Umhüllt eine Aktion: Während der Sperre geschieht nichts. */
export const wennFrei = (tun) => (ziel) => (zeit.rest(Date.now()) ? false : tun(ziel));
