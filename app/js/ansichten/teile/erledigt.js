// Für heute ist nichts (mehr) zu tun: sagen und den nächsten Tag ausdrücklich anbieten.
import { esc, tagKurz } from '../../helfer.js';
import { adresse } from '../../adressen.js';
import { heuteWarEtwas, listenText } from '../../modell/kochen.js';

export function nichtsZuTun(r, naechster) {
  // „alles erledigt" nur, wenn für heute wirklich etwas anstand.
  const satz = heuteWarEtwas(r) ? 'Für heute ist alles erledigt.' : 'Für heute steht nichts an.';
  const weiter = naechster
    ? `<a class="gross-knopf" href="${esc(adresse.bereit(r.id, listenText(naechster.bausteine)))}" data-ersetzen>`
      + `Schon für ${tagKurz(naechster.tag)} vorkochen</a>`
    : '';
  return `<p>${satz}</p>${weiter}`;
}
