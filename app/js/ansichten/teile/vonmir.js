// „Von mir" auf der Rezeptseite: Sterne, zuletzt gekocht und die eigene Notiz (V-C04).
import { esc, alsDatum, datumMitJahr, NOTIZ_HOECHSTENS } from '../../helfer.js';
import { rezept } from '../../modell/rezepte.js';
import { vonMir, setzeSterne, setzeNotiz } from '../../modell/vonmir.js';
import { stern, stift, kreuz } from '../../ui/icons.js';
import { sicher } from '../../kern/einstieg.js';

// Die Notiz, an der geschrieben wird: { rid, text, war }. `war`: der Text, mit dem sie geöffnet oder zuletzt gesichert wurde.
// Nur was davon abweicht, wird gesichert: Eine bloß geöffnete Notiz überschreibt keine neuere aus einem anderen Fenster.
let entwurf = null;

function sichere() {
  if (!entwurf || entwurf.text === entwurf.war) return;
  const r = rezept(entwurf.rid);
  if (r) setzeNotiz(r, entwurf.text);
  entwurf.war = entwurf.text;
}

/** Beim Verlassen der Seite geht nichts verloren, was schon getippt ist. */
export function sichereEntwurf() {
  sichere();
  entwurf = null;
}

/** iOS beendet die App im Hintergrund, ohne etwas zu sagen. Das Feld bleibt offen; war ein anderes Fenster schneller, noch einmal. */
const sichereNebenbei = () => { for (let n = 0; n < 2; n++) sicher(sichere, { still: true }); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sichereNebenbei(); });
window.addEventListener('pagehide', sichereNebenbei);

const einStern = (n, sterne) => `<label class="stern${n <= sterne ? ' voll' : ''}"><input type="radio" name="sterne" id="stern-${n}" value="${n}" data-wahl="sterne"`
  + ` aria-label="${n} von 5 Sternen"${n === sterne ? ' checked' : ''}>${stern}</label>`;

const sternZeile = (sterne) => `<div class="sternzeile"><div class="sterne" role="radiogroup" aria-label="Bewertung">`
  + `${[1, 2, 3, 4, 5].map((n) => einStern(n, sterne)).join('')}</div>`
  + `${sterne ? `<button type="button" class="rund" data-aktion="sterneWeg" aria-label="Bewertung entfernen, jetzt ${sterne} von 5 Sternen">${kreuz}</button>` : ''}</div>`;

const gekochtZeile = ({ zuletzt, wieOft }) => (zuletzt ? `<p class="zeile gekochtzeile"><span>Zuletzt gekocht</span>`
  + `<span>${datumMitJahr(alsDatum(zuletzt))}${wieOft > 1 ? ` (${wieOft}-mal)` : ''}</span></p>` : '');

const zaehler = (text) => `${text.length} von ${NOTIZ_HOECHSTENS} Zeichen`;
/** Vorgelesen wird der Zähler nur kurz vor der Grenze, sonst bei jedem Buchstaben. */
const ansage = (text) => (NOTIZ_HOECHSTENS - text.length <= 20 ? 'polite' : 'off');

const notizFeld = ({ text }) => `<div class="notizfeld"><label for="notiz"><b>Meine Notiz</b></label>
      <textarea id="notiz" rows="4" maxlength="${NOTIZ_HOECHSTENS}" data-eingabe="notiz" aria-describedby="notizlaenge">${esc(text)}</textarea>
      <div><small id="notizlaenge" aria-live="${ansage(text)}">${zaehler(text)}</small><button type="button" class="umriss" data-aktion="notizSichern">Notiz sichern</button></div></div>`;

const notizZeile = (notiz) => `<button type="button" class="zeile notizzeile" data-aktion="notizBearbeiten"><span class="zeile-text"><b>Meine Notiz</b>`
  + `${notiz ? `<span class="notiztext">${esc(notiz)}</span>` : '<small>noch leer</small>'}</span><span class="nur-vorlesen">, bearbeiten</span>${stift}</button>`;

export function vonMirAbschnitt(r) {
  const { sterne, notiz, zuletzt, wieOft } = vonMir(r);
  return `<div class="stapel"><h2 class="vonmir">Von mir</h2><div class="karte">${sternZeile(sterne)}${gekochtZeile({ zuletzt, wieOft })}`
    + `${entwurf?.rid === r.id ? notizFeld(entwurf) : notizZeile(notiz)}</div></div>`;
}

export const vonMirWahlen = (r) => ({ sterne: (el) => { setzeSterne(r, Number(el.value)); return true; } });
export const vonMirAktionen = (r) => ({
  sterneWeg: () => { setzeSterne(r, null); return true; },
  notizBearbeiten: () => { const { notiz } = vonMir(r); entwurf = { rid: r.id, text: notiz, war: notiz }; return true; },
  notizSichern: () => { sichereEntwurf(); return true; }
});
export const vonMirEingaben = {
  notiz: (el) => {
    if (!entwurf) return;
    entwurf.text = el.value;
    const laenge = document.getElementById('notizlaenge');
    laenge.setAttribute('aria-live', ansage(el.value));
    laenge.textContent = zaehler(el.value);
  }
};

const NACHBAR = { sterneWeg: '#stern-1', notizBearbeiten: '#notiz', notizSichern: '[data-aktion="notizBearbeiten"]' };
/** Der Knopf verschwindet mit seinem Tipp: Der Fokus geht in das Feld oder auf den Nachbarn. */
export function vonMirFokus(vorher) {
  const ziel = NACHBAR[vorher?.aktion];
  const feld = ziel && document.activeElement === document.body ? document.querySelector(ziel) : null;
  if (feld?.id === 'notiz') feld.setSelectionRange(feld.value.length, feld.value.length);
  return feld;
}
