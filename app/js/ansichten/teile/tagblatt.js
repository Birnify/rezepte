// Blatt „… machen am": einen Baustein auf einen anderen Tag legen.
import { esc, dauer, tagKurz, anzahl } from '../../helfer.js';
import { haeltText } from '../../modell/rezepte.js';
import { tagesWahl } from '../../modell/tagesplan.js';
import { punkt, bogen } from '../../ui/bausteine.js';
import { haken } from '../../ui/icons.js';

const lagerort = (l) => (l === 'Kühlschrank' || l === 'Tiefkühler' ? ` im ${l}` : l ? ` · ${l}` : '');

/** Zweite Zeile eines Tages: Vorschlag, Esstag oder was dort schon liegt. */
function unterText({ vorschlag, esstag, vorUhr, minuten }) {
  return [
    vorschlag ? 'Vorschlag' : '',
    esstag ? `am Esstag${vorUhr ? `, vor ${vorUhr}` : ''}` : minuten ? `dort schon ${dauer(minuten)} geplant` : ''
  ].filter(Boolean).join(' · ');
}

function tagZeile(tag) {
  const unter = unterText(tag);
  return `<button type="button" class="zeile gross-zeile tagzeile" data-aktion="tagWahl" data-key="${tag.iso}" aria-pressed="${tag.gewaehlt}">
        <span class="zeile-text"><span>${tagKurz(tag.iso)}</span>${unter ? `<small>${esc(unter)}</small>` : ''}</span>
        ${tag.gewaehlt ? `<span class="box an" aria-hidden="true">${haken}</span>` : ''}</button>`;
}

/** Der Tag vor dem frühesten möglichen wird zur Erklärung gesperrt gezeigt. */
function zuFruehZeile(iso, n) {
  if (!iso) return '';
  const grund = n ? `hält nur ${anzahl(n, 'Tag', 'Tage')}` : 'muss frisch sein';
  return `<button type="button" class="zeile gross-zeile tagzeile" disabled><span class="zeile-text">`
    + `<span>${tagKurz(iso)}</span><small>zu früh, ${grund}</small></span></button>`;
}

export function tagBlatt(r, b) {
  const n = b.vorab?.tage || 0;
  const { tage, zuFrueh } = tagesWahl(r, b);
  const titel = `${b.name} machen am`;
  const haltbar = n ? `${haeltText(n)}${esc(lagerort(b.vorab?.lagerung))}` : 'frisch';
  return bogen(titel, `<div class="titelzeile">${punkt(b)}<div class="spalte"><h2>${esc(titel)}</h2><small>${haltbar}</small></div></div>
    <div class="karte">
      ${zuFruehZeile(zuFrueh, n)}
      ${tage.map(tagZeile).join('')}
    </div>`);
}
