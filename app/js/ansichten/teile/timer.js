// Verbindet die Timer (Modell) mit Ton, Kapseln und dem Sprung zum Schritt.
import { registriereAktion, neuZeichnen } from '../../kern/buehne.js';
import { sicher } from '../../kern/einstieg.js';
import { gehe, ersetze } from '../../kern/router.js';
import { adresse, lies, istKochablauf } from '../../adressen.js';
import { vorgang } from '../../modell/vorgang.js';
import { gesperrt } from '../../modell/stand.js';
import * as timer from '../../modell/timer.js';
import { zeigeTimer } from '../../modell/kochfolge.js';
import { ton, tonFreigeben } from '../../dienste/ton.js';
import { timerKapsel, zeitHtml } from '../../ui/timerkapsel.js';
import { hinweis } from '../../ui/hinweis.js';

let letzterTon = 0;
let abgelaufen = () => {};
let gezeigt = '';

/** Breiter als „+9:59": Neben einer zweiten Kapsel rückt „abgelaufen" dann nach oben. */
export const istLang = (text) => text.length > 5;

/** Kapseln neu aufbauen, wenn sich die Liste ändert; die Zeiten bei jedem Aufruf. */
export function zeichneKapseln() {
  const leiste = document.getElementById('timerleiste');
  const liste = timer.timerListe();
  const um = (t) => timer.restSekunden(t) === 0;
  const schluessel = liste.map((t) => `${t.id}:${um(t)}`).join('|');
  if (schluessel !== gezeigt) {
    gezeigt = schluessel;
    leiste.innerHTML = liste.map((t) => timerKapsel(t.id, timer.timerTeil(t), um(t))).join('');
  }
  for (const el of leiste.querySelectorAll('[data-zeit]')) {
    const t = liste.find((x) => x.id === el.dataset.zeit);
    if (t) el.textContent = um(t) ? 'fertig' : timer.uhrText(timer.restSekunden(t));
  }
  // Der Name wechselt nur je Minute, damit nicht jede Sekunde etwas Neues zum Vorlesen da ist.
  for (const el of document.querySelectorAll('[data-name]')) {
    const t = timer.findeTimer(el.dataset.name);
    const name = t && timer.kapselName(t) + (el.dataset.namezusatz || '');
    if (name && el.getAttribute('aria-label') !== name) el.setAttribute('aria-label', name);
  }
  // Kochmodus: Zeiten je Timer (`data-rest`) und Uhren bis zu einem Zeitpunkt (`data-bis`)
  for (const el of document.querySelectorAll('[data-rest]')) {
    const t = timer.findeTimer(el.dataset.rest);
    const text = t && timer.ablageZeit(t);
    if (!t || el.textContent === text) continue;
    el.innerHTML = zeitHtml(text);
    el.toggleAttribute('data-lang', istLang(text));
  }
  for (const el of document.querySelectorAll('[data-bis]')) {
    el.textContent = timer.uhrText(timer.restSekunden({ ende: Number(el.dataset.bis) }));
  }
}

/** Einmal je Timer; #ablaufansage ist nicht zu sehen und wird nur vorgelesen. */
function sageAblaufAn(ids) {
  const namen = ids.map(timer.findeTimer).filter((t) => timer.anzusagen(t)).map((t) => timer.timerTeil(t).name);
  if (!namen.length) return;
  document.getElementById('ablaufansage').textContent = namen.map((name) => `${name} abgelaufen`).join('. ');
}

/** Was geschieht, sobald ein Timer abläuft, noch vor dem Neuzeichnen. */
export const beiAblauf = (tun) => { abgelaufen = tun; };

export function takt(beiAenderung) {
  sicher(() => timer.raeumeTimer(), { still: true });
  let zuletzt = timer.abgelaufeneIds();
  const uhr = setInterval(() => sicher(() => {
    // Unter der Seite „aktualisiert" ist „Ton aus" nicht zu erreichen: Nach dem Neuladen läutet der Timer weiter.
    if (gesperrt()) { clearInterval(uhr); return; }
    zeichneKapseln();
    const vorher = zuletzt;
    zuletzt = timer.abgelaufeneIds();
    const neue = zuletzt.filter((id) => !vorher.includes(id));
    if (neue.length) { sageAblaufAn(neue); abgelaufen(); beiAenderung(); }
    if (!gesperrt() && timer.klingelt() && Date.now() - letzterTon > 1900) { letzterTon = Date.now(); ton(); }
  }, { still: true }), 500);
  document.addEventListener('pointerdown', () => { if (timer.hatTimer()) tonFreigeben(); });
  zeichneKapseln();
}

/** Der gerade gezeigte Kochvorgang, sonst null. */
function offenerVorgang() {
  const { seite, rid } = lies(location.hash);
  return (seite === 'kochen' && vorgang(rid)?.id) || null;
}

/** Zum Schritt eines laufenden Timers oder zum Teil eines abgelaufenen, auch in ein anderes Kochen; ein wartender Teil öffnet nie den Kochmodus. */
export function springe(id) {
  if (!timer.findeTimer(id)) return;
  const wohin = zeigeTimer(id, offenerVorgang());
  if (!wohin) {
    neuZeichnen(); // ein abgelaufener ist damit beendet
    return hinweis('Den Schritt gibt es nicht mehr.');
  }
  if (wohin.wartend) {
    // Bis zum Blatt „Läuft gerade" ist das Bereitstellen des Gerichts der Ort für einen wartenden Teil. Mit neuem Eintrag:
    // Ein Schritt zurück führt wieder zum Kochen.
    const hier = lies(location.hash);
    if (hier.seite === 'bereit' && hier.rid === wohin.wartend) neuZeichnen(); else gehe(adresse.bereit(wohin.wartend));
    return undefined;
  }
  const hin = adresse.kochen(wohin.vorgang);
  if (location.hash === hin) neuZeichnen();
  // Aus Kochen oder Bereitstellen ohne neuen Eintrag, damit ein Schritt zurück hinausführt.
  else if (istKochablauf(location.hash)) ersetze(hin);
  else gehe(hin);
  return undefined;
}

/** Tipp auf eine Kapsel. Beendet wird ein Timer nur im Kochmodus, damit kein wartender Teil verloren geht. */
registriereAktion('kapsel', (ziel) => { springe(ziel.dataset.key); });
