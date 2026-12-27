// Blatt „Termin": Datum und Uhrzeit für ein oder mehrere Gerichte, bei einem auch, für wie viele.
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../../kern/blatt.js';
import { esc, tagKurz, vierzehnTage, kurz, portionenText } from '../../helfer.js';
import { rezept, portionen } from '../../modell/rezepte.js';
import { portionenWahl } from '../../modell/portionen.js';
import { setzeTermin, terminText, terminVorgabe } from '../../modell/plan.js';
import { vorbereitungsTage } from '../../modell/tagesplan.js';
import { STANDARD_ZEIT } from '../../modell/stand.js';
import { tagKnopf, hakenZeile, bogen } from '../../ui/bausteine.js';
import { vergissRollstand } from '../../ui/rollstand.js';
import { bitteUmDauerspeicher } from '../../dienste/dauerspeicher.js';
import { ladeGeplanteFotos } from '../../dienste/fotos.js';
import { hinweis, mitRueckgaengig } from '../../ui/hinweis.js';
import { portionenRegler } from './portionswahl.js';
import { entfernen } from './entfernen.js';

/** mitListe: die Gerichte lassen sich im Blatt einzeln abwählen. `zahl`: die Portionen, solange sie noch nicht gesetzt sind. */
export function oeffneTermin(ids, mitListe, vorgabe) {
  oeffneBlatt({ art: 'termin', ids, mitListe, an: new Set(ids), zahl: ids.length === 1 ? portionen(rezept(ids[0])) : null, ...terminVorgabe(ids, mitListe, vorgabe) });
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
    aktion: 'blattGericht', key: id, an: blatt.an.has(id), name: kurz(rezept(id)), unter: blatt.zahl == null ? portionenText(portionen(rezept(id))) : ''
  }));
  return `<div class="karte">${zeilen.join('')}</div>`;
}

/** Die Zahl für das eine Gericht des Blatts; mehrere Gerichte haben je ihre eigene. */
const wahl = ({ ids, zahl }) => portionenWahl(rezept(ids[0]), { n: zahl });

/** Das Blatt, wenn gerade der Termin offen ist; sonst nichts. */
export function terminBlatt() {
  const blatt = offenesBlatt();
  if (blatt?.art !== 'termin') return '';
  const tage = vierzehnTage().map((iso) => tagKnopf(iso, iso === blatt.datum, 'blattDatum'));
  return bogen('Termin', `<h2>Termin</h2>
    <div class="tagreihe">${tage.join('')}</div>
    <div class="karte"><label class="zeile uhrzeit"><span class="zeile-text">Essen um</span><input type="time" data-eingabe="zeit" value="${esc(blatt.zeit)}"></label>
      ${blatt.zahl == null ? '' : portionenRegler(wahl(blatt), 'blattPortion', 'Für wie viele?')}</div>
    ${blatt.mitListe ? gerichtListe(blatt) : ''}
    ${vorbereitungsSatz(blatt)}
    <button type="button" class="gross-knopf" data-aktion="terminSetzen">Termin setzen</button>
    ${blatt.entfernbar ? '<button type="button" class="text-knopf" data-aktion="terminWeg">Termin entfernen</button>' : ''}
    ${blatt.imPlan ? '<button type="button" class="text-knopf" data-aktion="herausnehmen">Aus dem Plan nehmen</button>' : ''}`);
}

function herausnehmenHier() {
  const [rid] = offenesBlatt().ids;
  schliesseBlatt();
  entfernen(rid);
  return true;
}

/** `herausnehmen`: was „Aus dem Plan nehmen" auf dieser Seite tut, wenn es mehr ist als hier. */
export const blattAktionen = ({ herausnehmen = herausnehmenHier } = {}) => ({
  blattDatum: (el) => { offenesBlatt().datum = el.dataset.key; return true; },
  blattPortion: (el) => {
    const blatt = offenesBlatt();
    const { weniger, mehr } = wahl(blatt);
    blatt.zahl = (el.dataset.key === '1' ? mehr : weniger) ?? blatt.zahl;
    return true;
  },
  blattGericht: (el) => {
    const { an } = offenesBlatt();
    if (el.checked) an.add(el.dataset.key); else an.delete(el.dataset.key);
    return true;
  },
  terminSetzen: () => {
    const blatt = offenesBlatt();
    if (!blatt.an.size) { hinweis('Nichts ausgewählt.'); return false; }
    const { umgelegt, zahl, rueckgaengig } = setzeTermin([...blatt.an], blatt.datum, blatt.zeit || STANDARD_ZEIT, blatt.zahl);
    bitteUmDauerspeicher();
    ladeGeplanteFotos();
    schliesseBlatt();
    mitRueckgaengig(terminText(blatt.datum, umgelegt, zahl), rueckgaengig);
    return true;
  },
  terminWeg: () => {
    setzeTermin(offenesBlatt().ids, null);
    schliesseBlatt();
    return true;
  },
  herausnehmen
});

export const blattEingaben = { zeit: (el) => { if (offenesBlatt()) offenesBlatt().zeit = el.value; } };
