// „Portionen − 4 +" auf der Rezeptseite und „Für wie viele?" im Termin-Blatt, und wo die Zahl nur gezeigt wird (V-C03, V-C23).
import { esc, kurz, portionenText, portionenZahl } from '../../helfer.js';
import { portionen } from '../../modell/rezepte.js';
import { adresse } from '../../adressen.js';
import { pfeil } from '../../ui/bausteine.js';

/**
 * Nach einem Tipp bekommt der neu gezeichnete Knopf den Fokus wieder; sein Name nennt die Zahl, damit man sie hört. Gesperrt
 * bleibt er erreichbar (`aria-disabled`): So verliert er am Ende der Reihe nicht den Fokus.
 */
const knopf = (aktion, richtung, n, geht, von) => `<button type="button" class="rund" data-aktion="${aktion}" data-key="${von ? `${esc(von.id)} ` : ''}${richtung}"`
  + ` aria-label="${von ? `${esc(kurz(von))}: ` : ''}Eine Portion ${richtung < 0 ? 'weniger' : 'mehr'}, jetzt ${portionenText(n)}"${geht ? '' : ' aria-disabled="true"'}>${richtung < 0 ? '−' : '+'}</button>`;

/** `wahl`: siehe `portionenWahl` und `menuePortionen`; stehen die Gerichte eines Menüs verschieden, sind alle Zahlen unter der Beschriftung zu sehen: „6 · 4“. Die Aktion bekommt in `data-key` -1 oder 1, mit `von` (dem Rezept, dem der Regler gilt) „<Rezept> 1“. */
export const portionenRegler = ({ zahl: n, zahlen, weniger, mehr, saetze }, aktion, name = 'Portionen', von = null) => `<div class="portionen" role="group" aria-label="${name}">
      <span class="zeile-text">${name}${n == null ? `<b class="zahlenreihe">${zahlen.map(portionenZahl).join(' · ')}</b>` : ''}</span>${knopf(aktion, -1, n ?? zahlen[0], weniger != null, von)}${n == null ? '' : `<b>${portionenZahl(n)}</b>`}${knopf(aktion, 1, n ?? zahlen[0], mehr != null, von)}</div>
      ${saetze.length ? `<p class="ansatzsatz">${saetze.map(esc).join('<br>')}</p>` : ''}`;

/** Auf der Teilseite wird die Zahl nur gezeigt; geändert wird sie im Rezept. */
export const portionenZeile = (r) => `<a class="zeile portionenzeile" href="${esc(adresse.rezept(r.id))}">`
  + `<span class="zeile-text"><span>für <b>${portionenText(portionen(r))}</b></span></span><small>ändern im Rezept</small>${pfeil}</a>`;
