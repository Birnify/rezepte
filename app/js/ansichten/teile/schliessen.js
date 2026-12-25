import { esc } from '../../helfer.js';
import { kreuz } from '../../ui/icons.js';
import { herkunftName } from '../../ui/leisten.js';

/** Elternseite von Bereitstellen und Kochen: der eine gekochte Baustein, sonst das Rezept. */
export const elternSeite = (r, bausteine) => `#/rezept/${r.id}${bausteine.length === 1 ? `/${bausteine[0].id}` : ''}`;

/** Kreuz oben in Bereitstellen und Kochmodus: dorthin, wo das Kochen gestartet wurde. */
export const schliessen = (rueckfall) => `<a class="rund" href="${esc(rueckfall)}" data-aktion="herkunft" `
  + `aria-label="Schließen, zurück: ${esc(herkunftName(rueckfall))}">${kreuz}</a>`;
