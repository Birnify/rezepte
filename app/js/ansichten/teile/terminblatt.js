// Blatt „Termin": Datum und Uhrzeit für ein oder mehrere Gerichte, bei einem auch, für wie viele.
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../../kern/blatt.js';
import { esc, tagDatum, tageAbHeute, heute, tagPlus, alsDatum, wochentag, kurz, portionenText } from '../../helfer.js';
import { rezept, portionen } from '../../modell/rezepte.js';
import { portionenWahl } from '../../modell/portionen.js';
import { setzeTermin, terminText, terminVorgabe } from '../../modell/plan.js';
import { terminProbe } from '../../modell/tagesrechnung.js';
import { STANDARD_ZEIT } from '../../modell/stand.js';
import { hakenZeile, warnFlaechen, bogen, blattlage } from '../../ui/bausteine.js';
import { kreuz, zeilenSymbol } from '../../ui/icons.js';
import { vergissRollstand } from '../../ui/rollstand.js';
import { bitteUmDauerspeicher } from '../../dienste/dauerspeicher.js';
import { ladeGeplanteFotos } from '../../dienste/fotos.js';
import { hinweis, mitRueckgaengig } from '../../ui/hinweis.js';
import { portionenRegler } from './portionswahl.js';
import { entfernen } from './entfernen.js';

/** mitListe: die Gerichte lassen sich im Blatt einzeln abwählen. `zahl`: die Portionen, sobald im Blatt daran gedreht wurde (siehe `wahl`). */
export function oeffneTermin(ids, mitListe, vorgabe) {
  oeffneBlatt({ art: 'termin', ids, mitListe, an: new Set(ids), zahl: null, ...terminVorgabe(ids, mitListe, vorgabe) });
  vergissRollstand('reihe', 'bogen');
}

const aufzaehlung = (namen) => (namen.length < 2 ? namen.join('') : `${namen.slice(0, -1).join(', ')} und ${namen.at(-1)}`);

/** Worauf sich die Vorbereitung verteilt, und ob der Termin so zu halten ist. */
function folgen(blatt) {
  const { tage, warnungen } = terminProbe([...blatt.an], blatt.datum, blatt.zeit || STANDARD_ZEIT);
  const satz = tage.length ? `<p class="neben">Am ${tagDatum(blatt.datum)} Die Vorbereitung verteilt sich auf ${aufzaehlung(tage.map(tagDatum))} Jeden Teil kannst du danach verschieben.</p>` : '';
  return `${satz}${warnungen.length ? `${warnFlaechen(warnungen, { offen: !!blatt.warnungenOffen, aktion: 'blattWarnungen' })}<p class="neben">Setzen geht trotzdem. Der Plan zeigt dann ${warnungen.length > 1 ? 'dieselben Warnungen' : 'dieselbe Warnung'}.</p>` : ''}`;
}
/** Die gewählte Marke in der Tagesreihe, ohne neu zu zeichnen (siehe `zeigeFolgen`). */
function zeigeTag({ datum }) {
  const tage = [...document.querySelectorAll('.tagreihe button')];
  tage.forEach((el) => el.setAttribute('aria-pressed', el.dataset.key === datum));
  const anders = !tage.some((el) => el.dataset.key === datum);
  const feld = document.querySelector('.anders .tag');
  feld.classList.toggle('gewaehlt', anders);
  feld.querySelector('b').textContent = anders ? tagDatum(datum) : 'Anderes Datum';
}
/** Nur dieser Teil des Blatts: Neu gezeichnet verlören Uhrzeit und Datum am iPhone ihr Rad. */
function zeigeFolgen() {
  const el = document.getElementById('terminfolgen');
  if (el) el.innerHTML = folgen(offenesBlatt());
}

const WOCHEN = 8;
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
/** „27." in den nächsten sieben Tagen, danach und in einem anderen Monat „2.1." */
function tagWort(iso) {
  const nah = iso < tagPlus(heute(), 7) && iso.slice(0, 7) === heute().slice(0, 7);
  const d = alsDatum(iso);
  return nah ? `${d.getDate()}.` : `${d.getDate()}.${d.getMonth() + 1}.`;
}

function tagesReihe({ datum }) {
  const tage = tageAbHeute(WOCHEN * 7);
  const zellen = tage.map((iso, i) => `<div class="terminzelle"><span class="monat">${!i || alsDatum(iso).getDate() === 1 ? MONATE[alsDatum(iso).getMonth()] : ''}</span>`
    + `<button type="button" class="tag" data-aktion="blattDatum" data-key="${iso}" aria-pressed="${iso === datum}" aria-label="${tagDatum(iso)}">`
    + `<span class="klein">${i ? wochentag(iso) : 'Heute'}</span><b>${tagWort(iso)}</b></button></div>`);
  const anders = !tage.includes(datum);
  return `<div class="tagreihe" role="group" aria-label="Tag">${zellen.join('')}<div class="terminzelle anders"><span class="monat"></span>`
    + `<label class="tag${anders ? ' gewaehlt' : ''}">${zeilenSymbol('plan')}<b>${anders ? tagDatum(datum) : 'Anderes Datum'}</b>`
    + `<input type="date" data-eingabe="datum" min="${heute()}" value="${anders ? datum : ''}" aria-label="Anderes Datum"></label></div></div>`;
}

function gerichtListe(blatt) {
  const zeilen = blatt.ids.map((id) => hakenZeile({
    aktion: 'blattGericht', key: id, an: blatt.an.has(id), name: kurz(rezept(id)), unter: blatt.ids.length > 1 ? portionenText(portionen(rezept(id))) : ''
  }));
  return `<div class="karte">${zeilen.join('')}</div>`;
}

/** Die Zahl für das eine Gericht des Blatts: die geltende, bis hier daran gedreht wird. Mehrere Gerichte haben je ihre eigene. */
const wahl = ({ ids, zahl }) => portionenWahl(rezept(ids[0]), { n: zahl ?? portionen(rezept(ids[0])) });

/** Das Blatt, wenn gerade der Termin offen ist; sonst nichts. */
export function terminBlatt() {
  const blatt = offenesBlatt();
  if (blatt?.art !== 'termin') return '';
  const titel = blatt.ids.length > 1 ? 'Gemeinsamer Termin' : 'Termin';
  const neben = [blatt.imPlan && ['herausnehmen', 'Aus dem Plan nehmen'], blatt.entfernbar && ['terminWeg', 'Ohne Termin']].filter(Boolean)
    .map(([aktion, text]) => `<button type="button" class="umriss" data-aktion="${aktion}">${text}</button>`);
  return bogen(titel, `<div class="blattkopf"><h2>${titel}</h2><button type="button" class="rund" data-aktion="blattZu" aria-label="Schließen">${kreuz}</button></div>
    ${blattlage}
    ${tagesReihe(blatt)}
    <div class="karte"><label class="zeile uhrzeit"><span class="zeile-text">Essen um</span><input type="time" data-eingabe="zeit" value="${esc(blatt.zeit)}"></label>
      ${blatt.ids.length > 1 ? '' : portionenRegler(wahl(blatt), 'blattPortion', 'Für wie viele?')}</div>
    ${blatt.mitListe ? gerichtListe(blatt) : ''}
    <div id="terminfolgen" role="status">${folgen(blatt)}</div>
    ${neben.length ? `<div class="terminneben">${neben.join('')}</div>` : ''}
    <button type="button" class="umriss haupt" data-aktion="terminSetzen">${blatt.entfernbar ? 'Termin ändern' : 'Termin setzen'}</button>`, 'bogen terminblatt');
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
  blattWarnungen: () => { const blatt = offenesBlatt(); blatt.warnungenOffen = !blatt.warnungenOffen; return true; },
  blattPortion: (el) => {
    const blatt = offenesBlatt();
    const { weniger, mehr } = wahl(blatt);
    const neu = el.dataset.key === '1' ? mehr : weniger;
    if (neu != null) blatt.zahl = neu;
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
    const { ids } = offenesBlatt();
    const { rueckgaengig } = setzeTermin(ids, null);
    schliesseBlatt();
    mitRueckgaengig(`${kurz(rezept(ids[0]))} ist wieder ohne Termin`, rueckgaengig);
    return true;
  },
  herausnehmen
});

export const blattEingaben = {
  zeit: (el) => { if (offenesBlatt()) { offenesBlatt().zeit = el.value; zeigeFolgen(); } },
  datum: (el) => {
    const blatt = offenesBlatt();
    if (!blatt || !el.value || el.value < heute()) return;
    blatt.datum = el.value;
    zeigeTag(blatt);
    zeigeFolgen();
  }
};
