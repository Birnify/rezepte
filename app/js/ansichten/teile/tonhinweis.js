// Was die App über ihre Grenzen sagt (konzept-verbesserung.md 3.4): feste Zeilen beim Bereitstellen und im Blatt „Läuft
// gerade" (Maße: entwurf-vorschau V-B17, V-B18, V-B34) und die Weckzeit an langen Wartezeiten (V-A11, V-A42, V-B41).
import { esc } from '../../helfer.js';
import { weckzeit } from '../../modell/kochen.js';
import { haeltNichtWach, beiWachwechsel } from '../../dienste/wach.js';
import { geraetName } from '../../dienste/geraet.js';
import { tonAn } from '../../ui/icons.js';

const nichtWachSatz = () => `<p data-nichtwach${haeltNichtWach() ? '' : ' hidden'}>Dieses Gerät hält den Bildschirm nicht selbst wach: Einstellungen › Anzeige › Automatische Sperre › Nie.</p>`;

/** Der zweite Satz kommt und geht, ohne dass neu gezeichnet wird: Ob der Bildschirm wach bleibt, weiß erst der Browser. */
export const tonhinweis = () => `<div class="tonhinweis">${tonAn}<div>
      <p>Timer läuten nur, solange die App offen und das ${geraetName()} entsperrt ist.</p>
      ${nichtWachSatz()}</div></div>`;
/** Für „Im Laden": ob der Bildschirm an bleibt. */
export const wachhinweis = () => `<p data-wach${haeltNichtWach() ? ' hidden' : ''}>Der Bildschirm bleibt an.</p>${nichtWachSatz()}`;

beiWachwechsel(() => {
  for (const satz of document.querySelectorAll('[data-nichtwach]')) satz.hidden = !haeltNichtWach();
  for (const satz of document.querySelectorAll('[data-wach]')) satz.hidden = haeltNichtWach();
});

export const OFFEN_LASSEN = 'App offen lassen – sonst kein Ton.';

/** `wecker`: { ende } eines laufenden Timers oder { minuten } eines, der erst startet; die Zeit rückt dann mit der Uhr vor. Auf engster Karte weicht der Grund. */
export const weckerSatz = ({ ende, minuten }) => '<span class="weckergrund">Die App läutet dafür nur, wenn sie gerade offen ist. </span>'
  + `<b class="wecker">Wecker stellen: <span ${ende ? `data-wecker="${ende}"` : `data-weckdauer="${minuten}"`}>${esc(weckText({ ende, minuten }))}</span>.</b>`;

const weckText = ({ ende, minuten }) => weckzeit(ende ?? Date.now() + minuten * 60000);

/** Im Takt. */
export function schreibeWeckzeiten() {
  for (const el of document.querySelectorAll('[data-wecker], [data-weckdauer]')) {
    const { wecker, weckdauer } = el.dataset;
    const text = weckText(wecker ? { ende: Number(wecker) } : { minuten: Number(weckdauer) });
    if (el.textContent !== text) el.textContent = text;
  }
}
