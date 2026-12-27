// Ein Schritt zum Lesen, auf der Teilseite und im ganzen Rezept gleich (V-G3 bis V-G3c).
import { esc, fett } from '../../helfer.js';
import { schrittSatz, hinweisZeile, fertigZeile } from '../../modell/schrittangaben.js';
import { haendeFrei } from '../../modell/ganzesrezept.js';

/** `dazu`: was der Schritt nebenbei erledigt („währenddessen: …"). Die Nummer sagt dem Bildschirmleser schon die Liste. */
function schrittZeile(r, b, s, i, dazu) {
  const frei = haendeFrei(s);
  const klein = [hinweisZeile(r, b, s), fertigZeile(r, b, s), frei && `**Hände frei** · ${frei}`, dazu].filter(Boolean);
  return `<li class="zeile schritt"><span class="nr" aria-hidden="true">${i + 1}</span><span class="zeile-text" lang="de"><span>${fett(schrittSatz(r, b, s))}</span>`
    + `${klein.map((x) => `<small>${fett(x)}</small>`).join('')}</span></li>`;
}

/** Alle Schritte eines Teils als Liste; `nebenbei(s)` liefert den Zusatz. */
export const schrittListe = (r, b, { klasse = '', nebenbei = () => null } = {}) => `<ol${klasse ? ` class="${klasse}"` : ''} role="list" aria-label="Schritte, ${esc(b.name)}">`
  + `${b.schritte.map((s, i) => schrittZeile(r, b, s, i, nebenbei(s))).join('')}</ol>`;
