// Kochmodus am Tablet: die Karte mit Satz und Knöpfen, daneben oder darunter die Ablage.
import { esc, fett } from '../../helfer.js';
import { schrittText } from '../../modell/kochen.js';
import { punkt } from '../../ui/bausteine.js';
import { kreuz, aktionsSymbol } from '../../ui/icons.js';
import { fortschritt, restAngabe, rueckText, umgerechnetZeile } from './kochteile.js';
import { kochAblage } from './kochablage.js';

function kopf(b, i, heutige, ziel) {
  const { noch, fertig } = restAngabe(heutige, i);
  return `<div class="tafelkopf">
      <button type="button" class="rund" data-aktion="kochZu" aria-label="Schließen, zurück: ${esc(ziel)}">${kreuz}</button>
      ${punkt(b, 56)}<div class="spalte tafelname"><b id="kochname" lang="de">${esc(b.name)}</b><span id="kochzahl">Schritt ${i + 1} von ${heutige.length}</span></div>
      <div class="spalte tafelzeit"><b>${fertig}</b><span>${noch}</span></div></div>`;
}

function satz(r, schritt) {
  const zusatz = schritt.hinweis ? `<p class="kochhinweis" lang="de">${esc(schritt.hinweis)}</p>` : '';
  return `<div id="satzflaeche" class="satzflaeche"><p id="satz" lang="de">${fett(schrittText(r, schritt))}</p>`
    + `${umgerechnetZeile(r, 'umgerechnet')}${zusatz}</div>`;
}

/** Nach einem Sprung ist „Fertig" hell: Wer nur nachsieht, schließt nicht versehentlich ab. */
function knoepfe(r, s, letzter) {
  const rueck = s.merke
    ? `<button type="button" class="tafelknopf rand" data-aktion="zurStelle">${aktionsSymbol('zurueck', true)}<span>${rueckText(r.id, s.merke)}</span></button>` : '';
  const rechts = letzter
    ? `<button type="button" class="tafelknopf ${s.merke ? 'rand' : 'haupt'}" data-aktion="weiter">${aktionsSymbol('fertig', true)}Fertig</button>`
    : `<button type="button" class="tafelknopf haupt" data-aktion="weiter">Weiter${aktionsSymbol('weiter', true)}</button>`;
  return `<div class="tafelfuss">${rueck}<div class="tafelpaar">
      <button type="button" class="tafelknopf" data-aktion="voriger"${s.i === 0 ? ' disabled' : ''}>${aktionsSymbol('zurueck')}Zurück</button>
      ${rechts}</div></div>`;
}

/** `ziel`: Name der Seite, zu der das Kreuz führt; `quer`: Ablage neben statt unter der Karte. */
export function kochTafel({ r, heutige, s, ziel, quer }) {
  const { i } = s;
  const schritt = heutige[i];
  const n = heutige.length;
  const ablage = kochAblage(r, schritt, heutige[i + 1]);
  return `<div class="kochtafel ${quer ? 'quer' : 'hoch'}"><div class="kochkarte">${kopf(schritt.b, i, heutige, ziel)}
      ${fortschritt(i, n)}${satz(r, schritt)}${quer ? '' : ablage}${knoepfe(r, s, i === n - 1)}</div>${quer ? ablage : ''}</div>`;
}
