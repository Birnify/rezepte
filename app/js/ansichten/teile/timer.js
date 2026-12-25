// Verbindet die Timer (Modell) mit Ton, Kapseln und dem Sprung zum Schritt.
import { registriereAktion, neuZeichnen } from '../../kern/buehne.js';
import { gehe, ersetze } from '../../kern/router.js';
import { adresse, lies, istKochablauf } from '../../adressen.js';
import { rezept, baustein } from '../../modell/rezepte.js';
import * as timer from '../../modell/timer.js';
import { ton, tonFreigeben } from '../../dienste/ton.js';
import { timerKapsel } from '../../ui/timerkapsel.js';
import { hinweis } from '../../ui/hinweis.js';

let letzterTon = 0;
let geaendert = () => {};
let abgelaufen = () => {};
let gezeigt = '';

/** Kapseln neu aufbauen, wenn sich die Liste ändert; die Zeiten bei jedem Aufruf. */
export function zeichneKapseln() {
  const leiste = document.getElementById('timerleiste');
  const liste = timer.timerListe();
  const um = (t) => timer.restSekunden(t) === 0;
  const schluessel = liste.map((t) => `${t.id}:${um(t)}`).join('|');
  if (schluessel !== gezeigt) {
    gezeigt = schluessel;
    leiste.innerHTML = liste.map((t) => timerKapsel(t.id, baustein(rezept(t.rezept), t.baustein), um(t))).join('');
  }
  for (const el of leiste.querySelectorAll('[data-zeit]')) {
    const t = liste.find((x) => x.id === el.dataset.zeit);
    if (t) el.textContent = um(t) ? 'fertig' : timer.uhrText(timer.restSekunden(t));
  }
  // Ablage am Tablet
  for (const el of document.querySelectorAll('[data-rest]')) {
    const t = timer.findeTimer(el.dataset.rest);
    if (t) el.textContent = timer.ablageZeit(t);
  }
}

/** Was geschieht, sobald ein Timer abläuft, noch vor dem Neuzeichnen. */
export const beiAblauf = (tun) => { abgelaufen = tun; };

/** Aus einer Berührung heraus aufrufen, damit der Ton später spielen darf. */
export function starten(r, schritt, liste) {
  tonFreigeben();
  timer.starteTimer(r, schritt, liste);
  zeichneKapseln();
}

/** Liefert, wie man den Timer zurückholt. */
export function beenden(id) {
  const zurueck = timer.beendeTimer(id);
  zeichneKapseln();
  geaendert();
  return zurueck;
}

export function takt(beiAenderung) {
  geaendert = beiAenderung;
  timer.raeumeTimer();
  let zuletzt = timer.anzahlAbgelaufen();
  setInterval(() => {
    zeichneKapseln();
    const jetzt = timer.anzahlAbgelaufen();
    if (jetzt > zuletzt) { zuletzt = jetzt; abgelaufen(); geaendert(); }
    zuletzt = jetzt;
    if (timer.klingelt() && Date.now() - letzterTon > 1900) { letzterTon = Date.now(); ton(); }
  }, 500);
  document.addEventListener('pointerdown', () => { if (timer.hatTimer()) tonFreigeben(); });
  zeichneKapseln();
}

/** Das gerade gezeigte Kochen, sonst null. */
function offenesKochen() {
  const { seite, rid, rest } = lies(location.hash);
  return seite === 'kochen' && rid && rest ? { rid, liste: rest } : null;
}

/** Zum Schritt eines Timers springen, auch in ein anderes Kochen. */
export function springe(id) {
  const t = timer.findeTimer(id);
  if (!t) return;
  const wohin = timer.springeZuTimer(t, offenesKochen());
  if (!wohin) return hinweis('Den Schritt gibt es nicht mehr.');
  const hin = adresse.kochen(wohin.rid, wohin.liste);
  if (location.hash === hin) neuZeichnen();
  // Aus Kochen oder Bereitstellen ohne neuen Eintrag, damit ein Schritt zurück hinausführt.
  else if (istKochablauf(location.hash)) ersetze(hin);
  else gehe(hin);
}

/** Tipp auf eine Kapsel: abgelaufen beenden, sonst zum Schritt springen. */
registriereAktion('kapsel', (ziel) => {
  const t = timer.findeTimer(ziel.dataset.key);
  if (!t) return;
  if (timer.abgelaufen(t)) beenden(t.id); else springe(t.id);
});
