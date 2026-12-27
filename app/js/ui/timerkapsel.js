// Die Kapsel eines Timers; im Takt werden die Restzeit in `data-zeit` und der Name zum Vorlesen (`data-name`) geschrieben.
import { esc } from '../helfer.js';
import { punkt } from './bausteine.js';

/** Eine Zeit als HTML; „Std." steht darin kleiner als die Zahl. */
export const zeitHtml = (text) => esc(text).replace(/ Std\.$/, '<span class="std"> Std.</span>');

/** `b`: der Baustein ({ name, farbe, bild }); `um`: abgelaufen. */
export function timerKapsel(id, b, um) {
  const attribute = `class="kapsel${um ? ' um' : ''}" data-aktion="kapsel" data-key="${esc(id)}" data-name="${esc(id)}"`;
  return `<button type="button" ${attribute}>
        ${punkt(b, 36, 'weiss')}<span class="kapsel-name">${esc(b.name)}</span>`
    + `<span class="kapsel-zeit" data-zeit="${esc(id)}"></span></button>`;
}
