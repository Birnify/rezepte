// Blatt „Essen am": Datum und Uhrzeit für ein oder mehrere Gerichte.
import { speichern } from '../../kern/zustand.js';
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../../kern/blatt.js';
import { esc, tagKurz, heute, vierzehnTage, kurz } from '../../helfer.js';
import { rezept } from '../../modell/rezepte.js';
import { planEintrag, setzeTermin, vorbereitungsTage } from '../../modell/plan.js';
import { tagKnopf, hakenZeile, bogen } from '../../ui/bausteine.js';
import { vergissRollstand } from '../../ui/rollstand.js';
import { hinweis } from '../../ui/hinweis.js';
import { entfernen } from './entfernen.js';

/** mitListe: die Gerichte lassen sich im Blatt einzeln abwählen. */
export function oeffneTermin(ids, mitListe, vorgabe) {
  const e = mitListe ? null : planEintrag(rezept(ids[0]));
  oeffneBlatt({
    art: 'termin', ids, mitListe, an: new Set(ids),
    datum: e?.datum >= heute() ? e.datum : vorgabe,
    zeit: e?.zeit || '19:00',
    entfernbar: !!e?.datum,
    imPlan: !!e
  });
  vergissRollstand('reihe', 'bogen');
}

function vorbereitungsSatz(blatt) {
  const namen = vorbereitungsTage(blatt.an, blatt.datum).map(tagKurz);
  if (!namen.length) return '';
  const text = namen.length === 1 ? namen[0] : `${namen.slice(0, -1).join(', ')} und ${namen.at(-1)}`;
  return `<p class="neben">Die Vorbereitung verteilt sich als Vorschlag auf ${text} Jeden Teil kannst du danach verschieben.</p>`;
}

function gerichtListe(blatt) {
  const zeilen = blatt.ids.map((id) => hakenZeile({
    aktion: 'blattGericht', key: id, an: blatt.an.has(id), name: kurz(rezept(id))
  }));
  return `<div class="karte">${zeilen.join('')}</div>`;
}

export function terminBlatt() {
  const blatt = offenesBlatt();
  const tage = vierzehnTage().map((iso) => tagKnopf(iso, iso === blatt.datum, 'blattDatum'));
  return bogen('Essen am', `<h2>Essen am</h2>
    <div class="tagreihe">${tage.join('')}</div>
    <label class="karte zeile uhrzeit"><span class="zeile-text">Uhrzeit</span><input type="time" data-eingabe="zeit" value="${esc(blatt.zeit)}"></label>
    ${blatt.mitListe ? gerichtListe(blatt) : ''}
    ${vorbereitungsSatz(blatt)}
    <button type="button" class="gross-knopf" data-aktion="einplanen">Termin setzen</button>
    ${blatt.entfernbar ? '<button type="button" class="text-knopf" data-aktion="terminWeg">Termin entfernen</button>' : ''}
    ${blatt.imPlan ? '<button type="button" class="text-knopf" data-aktion="herausnehmen">Aus dem Plan nehmen</button>' : ''}`);
}

export const blattAktionen = {
  blattDatum: (el) => { offenesBlatt().datum = el.dataset.key; return true; },
  blattGericht: (el) => {
    const { an } = offenesBlatt();
    if (el.checked) an.add(el.dataset.key); else an.delete(el.dataset.key);
    return true;
  },
  einplanen: () => {
    const blatt = offenesBlatt();
    if (!blatt.an.size) { hinweis('Nichts ausgewählt.'); return false; }
    setzeTermin([...blatt.an], blatt.datum, blatt.zeit || '19:00');
    schliesseBlatt();
    speichern();
    return true;
  },
  terminWeg: () => {
    setzeTermin(offenesBlatt().ids, null);
    schliesseBlatt();
    speichern();
    return true;
  },
  herausnehmen: () => {
    const [rid] = offenesBlatt().ids;
    schliesseBlatt();
    entfernen(rid);
    return true;
  }
};

export const blattEingaben = { zeit: (el) => { if (offenesBlatt()) offenesBlatt().zeit = el.value; } };
