// Teile des Kochmodus, die Telefon und Tablet gemeinsam haben.
import { esc, dauer, kurz, portionenText } from '../../helfer.js';
import { rezept, faktor, portionen } from '../../modell/rezepte.js';
import { restSchaetzung } from '../../modell/kochen.js';

export function fortschritt(i, n) {
  const balken = `<div style="width:${Math.round(((i + 1) / n) * 100)}%"></div>`;
  return `<div class="fortschritt" id="fortschritt" role="slider" tabindex="0" aria-label="Schritt" `
    + `aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${i + 1}">${balken}</div>`;
}

/** { noch, fertig }: „noch ca. 25 Min.", „fertig gegen 18:40" */
export function restAngabe(heutige, i) {
  const { minuten, fertigUm } = restSchaetzung(heutige, i);
  const uhrzeit = fertigUm.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return { noch: `noch ca. ${dauer(minuten)}`, fertig: `fertig gegen ${uhrzeit}` };
}

/** Beschriftung des Knopfs zurück an die gemerkte Stelle (als HTML). */
export function rueckText(rid, merke) {
  const fremd = merke.rid !== rid && rezept(merke.rid);
  return `Wieder zu ${fremd ? `${esc(kurz(fremd))}, ` : ''}Schritt ${merke.i + 1}`;
}

/** Bei anderer Portionszahl: Die Mengen im Satz sind schon umgerechnet. */
export const umgerechnetZeile = (r, klasse) => (faktor(r) === 1 ? ''
  : `<p class="${klasse}">Mengen für ${portionenText(portionen(r))} umgerechnet</p>`);
