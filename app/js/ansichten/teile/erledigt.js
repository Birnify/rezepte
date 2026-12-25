// Für heute ist nichts (mehr) zu tun: sagen und den nächsten Tag ausdrücklich anbieten.
import { esc, tagKurz, heute } from '../../helfer.js';
import { erledigt } from '../../modell/rezepte.js';
import { terminFuer, geplant, tagVon } from '../../modell/plan.js';
import { listenText } from '../../modell/kochen.js';

/** „alles erledigt" nur, wenn für heute wirklich etwas anstand. */
function satz(r) {
  const t = terminFuer(r);
  const stand = geplant(r).some((b) => erledigt(r, b) && (!t || tagVon(t, b) <= heute()));
  return stand || !t ? 'Für heute ist alles erledigt.' : 'Für heute steht nichts an.';
}

export function nichtsZuTun(r, naechster) {
  const weiter = naechster
    ? `<a class="gross-knopf" href="#/bereit/${esc(r.id)}/${esc(listenText(naechster.bausteine))}" data-ersetzen>`
      + `Schon für ${tagKurz(naechster.tag)} vorkochen</a>`
    : '';
  return `<p>${satz(r)}</p>${weiter}`;
}
