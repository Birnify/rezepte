// Die Hülle, in der sich ein Timer nach links wegwischen lässt. Gebunden wird sie an einer Stelle: `teile/laeuftgerade.js`.
import { esc } from '../../helfer.js';

/** `zeile`: HTML mit genau einer `.wisch-zeile`; `klasse`: für die Form der Hülle (app.css). */
export const wegwischbar = (id, zeile, klasse = '') => `<div class="wisch timerwisch ${klasse}" data-timerweg="${esc(id)}"><span class="wisch-flaeche" aria-hidden="true">Entfernen</span>${zeile}</div>`;
