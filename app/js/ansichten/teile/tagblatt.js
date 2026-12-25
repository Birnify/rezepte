// Blatt „… machen am": einen Baustein auf einen anderen Tag legen.
import { esc, tagKurz, tagMinus, uhrMinus, heute, anzahl } from '../../helfer.js';
import { terminFuer, posten, arbeit, tagVon, vorschlagTag, moeglicheTage } from '../../modell/plan.js';
import { punkt, bogen } from '../../ui/bausteine.js';
import { haken } from '../../ui/icons.js';

const lagerort = (l) => (l === 'Kühlschrank' || l === 'Tiefkühler' ? ` im ${l}` : l ? ` · ${l}` : '');
export const haelt = (n) => `hält ${anzahl(n, 'Tag', 'Tage')}`;

/** Zweite Zeile eines Tages: Vorschlag, Esstag oder was dort schon liegt. */
function unterText(r, b, t, iso, andere) {
  const min = arbeit(andere.filter((p) => p.tag === iso));
  const amTag = r.zeiten?.amTag ? `, vor ${uhrMinus(t.zeit, r.zeiten.amTag)}` : '';
  return [
    iso === vorschlagTag(t, b) ? 'Vorschlag' : '',
    iso === t.datum ? `am Esstag${amTag}` : min ? `dort schon ${min} Min. geplant` : ''
  ].filter(Boolean).join(' · ');
}

function tagZeile(iso, unter, an) {
  return `<button type="button" class="zeile gross-zeile tagzeile" data-aktion="tagWahl" data-key="${iso}" aria-pressed="${an}">
        <span class="zeile-text"><span>${tagKurz(iso)}</span>${unter ? `<small>${esc(unter)}</small>` : ''}</span>
        ${an ? `<span class="box an" aria-hidden="true">${haken}</span>` : ''}</button>`;
}

/** Der Tag vor dem frühesten möglichen wird zur Erklärung gesperrt gezeigt. */
function zuFrueh(t, n) {
  const davor = tagMinus(t.datum, n + 1);
  if (davor < heute() || davor >= t.datum) return '';
  const grund = n ? `hält nur ${anzahl(n, 'Tag', 'Tage')}` : 'muss frisch sein';
  return `<button type="button" class="zeile gross-zeile tagzeile" disabled><span class="zeile-text">`
    + `<span>${tagKurz(davor)}</span><small>zu früh, ${grund}</small></span></button>`;
}

export function tagBlatt(r, b) {
  const t = terminFuer(r);
  const n = b.vorab?.tage || 0;
  const andere = posten().filter((p) => !p.fertig && !(p.r.id === r.id && p.b.id === b.id));
  const zeilen = moeglicheTage(t, b).map((iso) => tagZeile(iso, unterText(r, b, t, iso, andere), iso === tagVon(t, b)));
  const titel = `${b.name} machen am`;
  const haltbar = n ? `${haelt(n)}${esc(lagerort(b.vorab?.lagerung))}` : 'frisch';
  return bogen(titel, `<div class="titelzeile">${punkt(b)}<div class="spalte"><h2>${esc(titel)}</h2><small>${haltbar}</small></div></div>
    <div class="karte">
      ${zuFrueh(t, n)}
      ${zeilen.join('')}
    </div>`);
}
