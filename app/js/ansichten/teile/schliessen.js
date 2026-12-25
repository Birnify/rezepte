import { esc } from '../../helfer.js';
import { kreuz } from '../../ui/icons.js';

/** Kreuz oben in Bereitstellen und Kochmodus: zurück zum Rezept. */
export const schliessen = (r) => `<a class="rund" href="#/rezept/${esc(r.id)}" aria-label="Schließen">${kreuz}</a>`;
