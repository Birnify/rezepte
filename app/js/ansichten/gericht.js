// Ein Gericht im Plan: seine Bausteine mit Tag und Häkchen.
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../kern/blatt.js';
import { verlasse } from '../kern/router.js';
import { adresse } from '../adressen.js';
import { esc, tagDatum, heute, anzahl, kurz } from '../helfer.js';
import { rezept, baustein, erledigt } from '../modell/rezepte.js';
import { portionenWahl, stellePortionen } from '../modell/portionen.js';
import { schrittZahl } from '../modell/ganzesrezept.js';
import { terminFuer, tagVon, setzeTag, planEintrag } from '../modell/plan.js';
import { wartet } from '../modell/lebenslauf.js';
import { teileNachTag, fortschritt } from '../modell/tagesplan.js';
import { titelfoto, pfeil } from '../ui/bausteine.js';
import { breit } from '../ui/lage.js';
import { aktionsSymbol, zeilenSymbol } from '../ui/icons.js';
import { zurueckZeile, zurueckKnopf } from '../ui/leisten.js';
import { merkeRollstand, stelleRollstandHer, vergissRollstand } from '../ui/rollstand.js';
import { oeffneTermin, terminBlatt, blattAktionen, blattEingaben } from './teile/terminblatt.js';
import { tagBlatt } from './teile/tagblatt.js';
import { entfernen } from './teile/entfernen.js';
import { hakeTeilAb } from './teile/teilstand.js';
import { planTeil } from './teile/planteil.js';
import { zutatenKarte } from './teile/allezutaten.js';
import { portionenRegler } from './teile/portionswahl.js';

/** Portionen stellen und das ganze Rezept lesen, ohne Umweg über die Rezeptseite (Sören, 02.01.2027). */
const rezeptKarte = (r) => `<div class="karte portionenkarte">${portionenRegler(portionenWahl(r, { mitTermin: true }), 'portion')}`
  + `<a class="zeile" href="${esc(adresse.ganz(r.id))}"><b class="zeile-text">Ganzes Rezept</b><small>${anzahl(schrittZahl(r), 'Schritt', 'Schritte')}</small>${pfeil}</a></div>`;

const wannText = (t) => (t ? `Essen ${tagDatum(t.datum)} um ${esc(t.zeit)}` : 'ohne Termin');

function tagWahlKnopf(t, b) {
  const tag = tagDatum(tagVon(t, b));
  return `<button type="button" class="tagkapsel" data-aktion="tagOeffnen" data-key="${esc(b.id)}" aria-label="${esc(b.name)}: Tag ändern, jetzt ${tag}">`
    + `${aktionsSymbol('plan')}<span>${tag}</span></button>`;
}

function teilZeile(r, t, b) {
  const fertig = erledigt(r, b);
  const wartend = wartet(r, b);
  const tag = t && tagVon(t, b);
  return planTeil(r, b, { fertig, wartet: wartend, ueberfaelligSeit: tag && tag < heute() ? tag : null, aktion: 'teilAbhaken', key: b.id }, t && !fertig && !wartend ? tagWahlKnopf(t, b) : '');
}

const herausZeile = `<div class="karte"><button type="button" class="zeile knopfzeile" data-aktion="ausDemPlanNehmen">${zeilenSymbol('wegwerfen')}<span class="zeile-text">Aus dem Plan nehmen</span>${pfeil}</button></div>`;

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

const teile = (r, t) => `${t ? '' : '<p class="neben">Mit einem Termin verteilt die App die Teile auf Tage.</p>'}
        <div class="karte">${teileNachTag(r, t).map((b) => teilZeile(r, t, b)).join('')}</div>
        ${planEintrag(r) ? herausZeile : ''}`;

const eineSpalte = (r, t) => `${zurueckZeile(adresse.plan())}
      <div class="seite eng" data-lage>
        <h1>${esc(kurz(r))}</h1>
        <p class="neben">${wannText(t)}</p>
        ${rezeptKarte(r)}
        ${teile(r, t)}
      </div>`;

/** Am Tablet: Foto und Zutaten links, die Teile mit ihren Tagen rechts (V-D25, V-D32). Der Kopf steht rechts oben (app.css), im Dokument zuerst. */
function zweiSpalten(r, t) {
  const { fertig, von } = fortschritt(r);
  const wann = wannText(t);
  return `<div class="zweispalter gerichtseite" data-lage>
      <div class="kopftext"><h1>${esc(kurz(r))}</h1><p class="neben">${wann} · ${fertig} von ${von} Teilen erledigt</p></div>
      <div class="spaltenteil"><div class="kopfbild">${titelfoto(r, 'kopf')}${zurueckKnopf(adresse.plan(), 'glas schwebt')}</div>
        ${rezeptKarte(r)}
        ${zutatenKarte(r)}</div>
      <div class="spaltenteil">
        ${teile(r, t)}
      </div></div>`;
}

// Aus dem Termin-Blatt; erst wenn das Blatt aus dem Verlauf ist, die Seite verlassen.
const herausnehmen = (r) => () => { schliesseBlatt(() => { entfernen(r.id); verlasse(adresse.plan()); }); };

const aktionen = (r) => ({
  ...blattAktionen({ herausnehmen: herausnehmen(r) }),
  ausDemPlanNehmen: () => { entfernen(r.id); verlasse(adresse.plan()); },
  portion: (el) => { stellePortionen(r, Number(el.dataset.key)); return true; },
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
      html: breit() ? zweiSpalten(r, t) : eineSpalte(r, t),
      leiste: { reiter: true, aktionen: aktionsreihe(r) },
      blatt: blattHtml(r, t),
      aktionen: aktionen(r),
      danach: stelleRollstandHer
    };
  },
  eingaben: blattEingaben
};
