// Die Kapsel eines Timers; die Restzeit wird im Takt in `data-zeit` geschrieben.
import { esc } from '../helfer.js';
import { punkt } from './bausteine.js';

/** `b`: der Baustein ({ name, farbe, bild }); `um`: abgelaufen. */
export function timerKapsel(id, b, um) {
  const label = `${esc(b.name)}: ${um ? 'Timer abgelaufen, antippen zum Beenden' : 'Timer läuft, zum Schritt springen'}`;
  const attribute = `class="kapsel${um ? ' um' : ''}" data-aktion="kapsel" data-key="${esc(id)}" aria-label="${label}"`;
  return `<button type="button" ${attribute}>
        ${punkt(b, 36, 'weiss')}<span class="kapsel-name">${esc(b.name)}</span>`
    + `<span class="kapsel-zeit" data-zeit="${esc(id)}"></span></button>`;
}
