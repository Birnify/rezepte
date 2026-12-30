// Ein Teil im Plan und auf der Gerichtseite: Foto, Name, Arbeit und Dauer, rechts der Haken (Maße: entwurf-vorschau V-C11, V-C14, V-C20, V-C21).
import { esc, tagDatum } from '../../helfer.js';
import { adresse } from '../../adressen.js';
import { punkt, hakenKnopf } from '../../ui/bausteine.js';
import { uhr } from '../../ui/icons.js';
import { wartetUnter, ohneTimer } from './teilstand.js';
import { teilArbeit } from './zeitangabe.js';

/**
 * Rechts der Haken; ein wartender Teil hat dort die Uhr: Sie führt zum Nachsehen beim Bereitstellen, wo „Erledigt" steht. Läuft er ohne
 * Timer, gibt es keine Uhr, und er lässt sich gleich hier abhaken.
 * `aktion`, `key`: siehe `hakenKnopf`.
 */
export const teilHaken = (r, b, { fertig, wartet, aktion, key }) => (wartet && !ohneTimer(r, b)
  ? `<a class="haken-knopf" href="${esc(adresse.bereit(r.id))}" aria-label="${esc(b.name)}: nachsehen">${uhr}</a>`
  : hakenKnopf({ aktion, key, an: fertig, label: `${b.name} erledigt` }));

function unterzeile(r, b, { fertig, wartet, ueberfaelligSeit }) {
  if (fertig) return '<small>erledigt</small>';
  if (wartet) return wartetUnter(r, b);
  return `${ueberfaelligSeit ? `<small class="ueberfaellig">überfällig <span class="ganz">seit ${tagDatum(ueberfaelligSeit)}</span></small>` : ''}<small>${teilArbeit(r, b)}</small>`;
}

/** `stand`: { fertig, wartet, ueberfaelligSeit, aktion, key }; `knopf`: HTML unter dem Text (der Tag auf der Gerichtseite). */
export const planTeil = (r, b, stand, knopf = '') => `<div class="zeile planteil${stand.fertig ? ' erledigt' : ''}" data-teil="${esc(`${r.id}/${b.id}`)}">
      <div class="planteil-mitte"><a class="zeile-ziel" draggable="false" href="${esc(adresse.baustein(r.id, b.id))}">${punkt(b)}<span class="zeile-text"><b>${esc(b.name)}</b>${unterzeile(r, b, stand)}</span></a>${knopf}</div>
      ${teilHaken(r, b, stand)}</div>`;
