// Ein Gericht im Plan: seine Bausteine mit Tag und Häkchen.
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../kern/blatt.js';
import { verlasse } from '../kern/router.js';
import { adresse } from '../adressen.js';
import { esc, dauer, tagKurz, heute, wochentag, portionenText, kurz } from '../helfer.js';
import { rezept, baustein, erledigt, portionen, arbeitVon, haeltText } from '../modell/rezepte.js';
import { terminFuer, tagVon, setzeTag } from '../modell/plan.js';
import { wartet } from '../modell/lebenslauf.js';
import { teileNachTag } from '../modell/tagesplan.js';
import { punkt, foto, pfeil, hakenKnopf } from '../ui/bausteine.js';
import { zurueckZeile } from '../ui/leisten.js';
import { merkeRollstand, stelleRollstandHer, vergissRollstand } from '../ui/rollstand.js';
import { oeffneTermin, terminBlatt, blattAktionen, blattEingaben } from './teile/terminblatt.js';
import { tagBlatt } from './teile/tagblatt.js';
import { entfernen } from './teile/entfernen.js';
import { hakeTeilAb, wartetUnter } from './teile/teilstand.js';

function kopfKarte(r, t) {
  const wann = t ? `${tagKurz(t.datum)} · ${esc(t.zeit)} · ${portionenText(portionen(r))}` : `Noch ohne Termin · ${portionenText(portionen(r))}`;
  return `<a class="karte zeile gross-zeile" href="${esc(adresse.rezept(r.id))}">
          ${foto(r, 'zeilenbild', 'width="48" height="48"')}
          <span class="zeile-text"><b>Rezept ansehen</b><small>${wann}</small></span>
          ${pfeil}</a>`;
}

function tagWahlKnopf(t, b) {
  const tag = tagVon(t, b);
  const label = `${esc(b.name)}: Tag ändern, jetzt ${tagKurz(tag)}`;
  return `<button type="button" class="rund klein" data-aktion="tagOeffnen" data-key="${esc(b.id)}" aria-label="${label}">`
    + `${wochentag(tag)}</button>`;
}

function bausteinZeile(r, t, b) {
  const tage = b.vorab?.tage || 0;
  const unter = wartet(r, b) ? wartetUnter(r, b) : `<small>${tage ? haeltText(tage) : 'frisch'} · ${dauer(arbeitVon(b))}</small>`;
  return `<div class="zeile gross-zeile">
          <a class="zeile-ziel" href="${esc(adresse.baustein(r.id, b.id))}">${punkt(b)}<span class="zeile-text"><b>${esc(b.name)}</b>`
    + `${unter}</span></a>
          ${t ? tagWahlKnopf(t, b) : ''}
          ${hakenKnopf({ aktion: 'teilAbhaken', key: b.id, an: erledigt(r, b), label: `${b.name} erledigt`, gross: true })}</div>`;
}

const aktionsreihe = (r) => [
  { text: 'Kaufen', symbol: 'kaufen', href: adresse.einkauf(r.id) },
  { text: 'Termin', symbol: 'termin', aktion: 'terminOeffnen' },
  { text: 'Kochen', symbol: 'kochen', href: adresse.bereit(r.id), haupt: true }
];

function blattHtml(r, t) {
  const blatt = offenesBlatt();
  const offenerBaustein = blatt?.art === 'tag' && t ? baustein(r, blatt.baustein) : null;
  return offenerBaustein ? tagBlatt(r, offenerBaustein) : terminBlatt();
}

// Aus dem Termin-Blatt; erst wenn das Blatt aus dem Verlauf ist, die Seite verlassen.
const herausnehmen = (r) => () => { schliesseBlatt(() => { entfernen(r.id); verlasse(adresse.plan()); }); };

const aktionen = (r) => ({
  ...blattAktionen({ herausnehmen: herausnehmen(r) }),
  terminOeffnen: () => { oeffneTermin([r.id], false, heute()); return true; },
  tagOeffnen: (el) => { oeffneBlatt({ art: 'tag', baustein: el.dataset.key }); vergissRollstand('bogen'); return true; },
  tagWahl: (el) => {
    setzeTag(r, baustein(r, offenesBlatt().baustein), el.dataset.key);
    schliesseBlatt();
    return true;
  },
  teilAbhaken: (el) => { hakeTeilAb(r, el.dataset.key, el.checked); return true; }
});

export const gericht = {
  bereich: 'plan',
  takt: true,
  titel: (id) => kurz(rezept(id)),
  zeichne(id) {
    merkeRollstand();
    const r = rezept(id);
    const t = terminFuer(r);
    return {
      html: `${zurueckZeile(adresse.plan())}
      <div class="seite eng">
        <h1>${esc(kurz(r))}</h1>
        ${kopfKarte(r, t)}
        <div class="karte">${teileNachTag(r, t).map((b) => bausteinZeile(r, t, b)).join('')}</div>
      </div>`,
      leiste: { reiter: true, aktionen: aktionsreihe(r) },
      blatt: blattHtml(r, t),
      aktionen: aktionen(r),
      danach: stelleRollstandHer
    };
  },
  eingaben: blattEingaben
};
