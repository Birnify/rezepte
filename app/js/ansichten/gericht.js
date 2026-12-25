// Ein Gericht im Plan: seine Bausteine mit Tag und Häkchen.
import { speichern } from '../kern/zustand.js';
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../kern/blatt.js';
import { verlasse } from '../kern/router.js';
import { esc, tagKurz, heute, wochentag, portionenText, kurz } from '../helfer.js';
import { rezept, baustein, erledigt, hakeAb, portionen, arbeitVon } from '../modell/rezepte.js';
import { terminFuer, geplant, tagVon, setzeTag } from '../modell/plan.js';
import { punkt, foto, pfeil, hakenKnopf } from '../ui/bausteine.js';
import { zurueckZeile } from '../ui/leisten.js';
import { merkeRollstand, stelleRollstandHer, vergissRollstand } from '../ui/rollstand.js';
import { oeffneTermin, terminBlatt, blattAktionen, blattEingaben } from './teile/terminblatt.js';
import { tagBlatt, haelt } from './teile/tagblatt.js';
import { entfernen } from './teile/entfernen.js';

function kopfKarte(r, t) {
  const wann = t ? `${tagKurz(t.datum)} · ${esc(t.zeit)} · ${portionenText(portionen(r))}` : 'Noch ohne Termin';
  return `<a class="karte zeile gross-zeile" href="#/rezept/${esc(r.id)}">
          ${foto(r, 'zeilenbild', 'width="48" height="48"')}
          <span class="zeile-text"><b>Rezept ansehen</b><small>${wann}</small></span>
          ${pfeil}</a>`;
}

function tagWahlKnopf(t, b) {
  const tag = tagVon(t, b);
  const label = `${esc(b.name)}: Tag ändern, jetzt ${tagKurz(tag)}`;
  return `<button type="button" class="rund klein" data-aktion="tagBlatt" data-key="${esc(b.id)}" aria-label="${label}">`
    + `${wochentag(tag)}</button>`;
}

function bausteinZeile(r, t, b) {
  const tage = b.vorab?.tage || 0;
  return `<div class="zeile gross-zeile">
          <a class="zeile-ziel" href="#/rezept/${esc(r.id)}/${esc(b.id)}">${punkt(b)}<span class="zeile-text"><b>${esc(b.name)}</b>`
    + `<small>${tage ? haelt(tage) : 'frisch'} · ${arbeitVon(b)} Min.</small></span></a>
          ${t ? tagWahlKnopf(t, b) : ''}
          ${hakenKnopf({ aktion: 'fertig', key: b.id, an: erledigt(r, b), label: `${b.name} fertig` })}</div>`;
}

/** Nach Tag; ohne Termin die am längsten haltbaren zuerst. */
function sortiert(r, t) {
  return [...geplant(r)].sort(t
    ? (a, b) => tagVon(t, a).localeCompare(tagVon(t, b))
    : (a, b) => (b.vorab?.tage || 0) - (a.vorab?.tage || 0));
}

const aktionsreihe = (r) => [
  { text: 'Kaufen', symbol: 'kaufen', href: `#/einkauf/${r.id}` },
  { text: 'Termin', symbol: 'termin', aktion: 'terminBlatt' },
  { text: 'Kochen', symbol: 'kochen', href: `#/bereit/${r.id}`, haupt: true }
];

function blattHtml(r, t) {
  const blatt = offenesBlatt();
  const offenerBaustein = blatt?.art === 'tag' && t ? baustein(r, blatt.baustein) : null;
  if (offenerBaustein) return tagBlatt(r, offenerBaustein);
  return blatt?.art === 'termin' ? terminBlatt() : '';
}

const aktionen = (r) => ({
  ...blattAktionen,
  terminBlatt: () => { oeffneTermin([r.id], false, heute()); return true; },
  tagBlatt: (el) => { oeffneBlatt({ art: 'tag', baustein: el.dataset.key }); vergissRollstand('bogen'); return true; },
  tagWahl: (el) => {
    setzeTag(r, baustein(r, offenesBlatt().baustein), el.dataset.key);
    schliesseBlatt();
    speichern();
    return true;
  },
  fertig: (el) => { hakeAb(r, el.dataset.key, el.checked); speichern(); return true; },
  // Aus dem Blatt oder von der Seite; erst wenn das Blatt aus dem Verlauf ist, die Seite verlassen.
  herausnehmen: () => { schliesseBlatt(() => { entfernen(r.id); verlasse('#/plan'); }); }
});

export const gericht = {
  titel: (id) => kurz(rezept(id)),
  zeichne(id) {
    merkeRollstand();
    const r = rezept(id);
    const t = terminFuer(r);
    return {
      html: `${zurueckZeile('#/plan')}
      <div class="seite eng">
        <h1>${esc(kurz(r))}</h1>
        ${kopfKarte(r, t)}
        <div class="karte">${sortiert(r, t).map((b) => bausteinZeile(r, t, b)).join('')}</div>
        <button type="button" class="text-knopf" data-aktion="herausnehmen">Aus dem Plan nehmen</button>
      </div>`,
      leiste: { reiter: true, aktionen: aktionsreihe(r) },
      blatt: blattHtml(r, t),
      aktionen: aktionen(r),
      danach: stelleRollstandHer
    };
  },
  eingaben: blattEingaben
};
