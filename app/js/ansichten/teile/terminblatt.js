// Blatt „Termin": Datum, Uhrzeit und für wie viele, für ein oder mehrere Gerichte (Maße: entwurf-vorschau V-C05 bis V-C08).
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../../kern/blatt.js';
import { esc, tagDatum, tagKurz, tageAbHeute, heute, tagPlus, alsDatum, wochentag, kurz, portionenText, aufzaehlung } from '../../helfer.js';
import { rezept, portionen } from '../../modell/rezepte.js';
import { portionenWahl, menuePortionen, hauptPortionen, zaehltMit } from '../../modell/portionen.js';
import { setzeTermin, terminText, terminVorgabe, menueMit, zahlFuerTermin } from '../../modell/plan.js';
import { hauptWahl, kannFragen, wahlSchluessel, setzeEssen } from '../../modell/hauptwahl.js';
import { terminProbe, anfangAngabe } from '../../modell/tagesrechnung.js';
import { STANDARD_ZEIT } from '../../modell/stand.js';
import { tagArtOhne, tagArtText } from '../../modell/tagesplan.js';
import { fotoHakenZeile, warnFlaechen, bogen, blattlage, tagZeichen, TAG_LEGENDE } from '../../ui/bausteine.js';
import { haken, kreuz, zeilenSymbol } from '../../ui/icons.js';
import { vergissRollstand } from '../../ui/rollstand.js';
import { bitteUmDauerspeicher } from '../../dienste/dauerspeicher.js';
import { ladeGeplanteFotos } from '../../dienste/fotos.js';
import { hinweis, mitRueckgaengig } from '../../ui/hinweis.js';
import { portionenRegler } from './portionswahl.js';
import { entfernen } from './entfernen.js';

/** mitListe: die Gerichte lassen sich im Blatt einzeln abwählen. `zahl`: die Portionen, sobald im Blatt daran gedreht wurde (siehe `wahl`). `gewaehlt`: „Gleichzeitig" oder „Nacheinander" je `wahlSchluessel`, `zahlen`: die eigenen
 * Portionen der Hauptspeisen. Was gerade nicht gilt, bleibt am Blatt stehen: Umschalten verliert keine Eingabe. */
export function oeffneTermin(ids, mitListe, vorgabe) {
  oeffneBlatt({ art: 'termin', ids, mitListe, an: new Set(ids), zahl: null, gewaehlt: {}, zahlen: {}, ...terminVorgabe(ids, mitListe, vorgabe) });
  vergissRollstand('reihe', 'bogen');
}

const zeitVon = (blatt) => blatt.zeit || STANDARD_ZEIT;
/** Das Menü, das mit den gewählten Gerichten entsteht, samt denen, die schon an diesem Termin gegessen werden; null bei einem. */
const menueIm = (blatt) => (blatt.an.size ? menueMit([...blatt.an], blatt.datum, zeitVon(blatt), gewaehlt(blatt)) : null);
/** Wo die Wahl im Blatt steht, solange dort dieselben anderen essen. */
const stelleVon = (blatt) => wahlSchluessel([...blatt.an], blatt.datum, zeitVon(blatt));
const gewaehlt = (blatt) => blatt.gewaehlt[stelleVon(blatt)] ?? null;
/** Die gemeinsame Zahl, solange sie gilt: Bei „Gleichzeitig" hat jede Hauptspeise ihre eigene. */
const zahlVon = (blatt) => (hauptIm(blatt)?.gleich ? null : blatt.zahl);
const wunschVon = (blatt) => ({ gleich: gewaehlt(blatt), zahlen: blatt.zahlen });
const hauptIm = (blatt) => hauptWahl([...blatt.an], blatt.datum, zeitVon(blatt), gewaehlt(blatt));

/** Im niedrigen Fenster läge eine neue Warnung unter dem festen Knopf: Das Blatt rollt gerade so weit, dass sie zu sehen ist. */
const zeigeWarnung = () => document.querySelector('#terminfolgen .planwarnung')?.scrollIntoView({ block: 'nearest' });

/** Worauf sich die Vorbereitung verteilt, und ob der Termin so zu halten ist. */
function folgen(blatt) {
  const { tage, anfang, warnungen } = terminProbe([...blatt.an], blatt.datum, zeitVon(blatt), Date.now(), gewaehlt(blatt));
  // Je Tag und Uhrzeit einmal, nach dem Zeichnen; beim Stellen der Portionen bliebe sonst der Knopf nicht unter dem Finger.
  const gewarnt = warnungen.length ? `${blatt.datum} ${zeitVon(blatt)}` : '';
  if (gewarnt && gewarnt !== blatt.gewarnt) setTimeout(zeigeWarnung);
  blatt.gewarnt = gewarnt;
  const beginn = anfangAngabe(anfang, blatt.datum, warnungen.length > 0, Date.now(), 'gegen');
  const satz = tage.length ? `<p class="neben">Am ${tagDatum(blatt.datum)} Die Vorbereitung verteilt sich auf ${aufzaehlung(tage.map(tagDatum))} Jeden Teil kannst du danach verschieben.</p>` : '';
  return `${beginn ? `<p class="terminanfang"><b>${esc(beginn.text)}</b></p>` : ''}${satz}${warnungen.length ? `${warnFlaechen(warnungen, { offen: !!blatt.warnungenOffen, aktion: 'blattWarnungen' })}<p class="neben">Setzen geht trotzdem. Der Plan zeigt dann ${warnungen.length > 1 ? 'dieselben Warnungen' : 'dieselbe Warnung'}.</p>` : ''}`;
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
  const blatt = offenesBlatt();
  // Mit dem Termin ändert sich auch, mit wem zusammen gegessen wird: Servierzeiten und „Für wie viele?“.
  for (const [id, html] of [['terminfolgen', folgen], ['terminportionen', reglerOben], ['terminhaupt', hauptTeil], ['terminliste', gerichtListe]]) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html(blatt);
  }
}

export const WOCHEN = 8;
export const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
/** „27." in den nächsten sieben Tagen, danach und in einem anderen Monat „2.1." */
export function tagWort(iso) {
  const nah = iso < tagPlus(heute(), 7) && iso.slice(0, 7) === heute().slice(0, 7);
  const d = alsDatum(iso);
  return nah ? `${d.getDate()}.` : `${d.getDate()}.${d.getMonth() + 1}.`;
}

/** Die Zeichen zeigen, was sonst schon geplant ist: ohne die Gerichte, die hier gerade ihren Termin bekommen. */
function tagesReihe({ datum, an }) {
  const tage = tageAbHeute(WOCHEN * 7);
  const art = tagArtOhne(an);
  const ansage = (iso, i) => [i ? '' : 'Heute', tagKurz(iso), tagArtText(art(iso))].filter(Boolean).join(', ');
  const zellen = tage.map((iso, i) => `<div class="terminzelle"><span class="monat">${!i || alsDatum(iso).getDate() === 1 ? MONATE[alsDatum(iso).getMonth()] : ''}</span>`
    + `<button type="button" class="tag" data-aktion="blattDatum" data-key="${iso}" aria-pressed="${iso === datum}" aria-label="${ansage(iso, i)}">`
    + `<span class="klein">${i ? wochentag(iso) : 'Heute'}</span><b>${tagWort(iso)}</b>${tagZeichen(art(iso))}</button></div>`);
  const anders = !tage.includes(datum);
  return `<div class="tagreihe" role="group" aria-label="Tag">${zellen.join('')}<div class="terminzelle anders"><span class="monat"></span>`
    + `<label class="tag${anders ? ' gewaehlt' : ''}">${zeilenSymbol('plan')}<b>${anders ? tagDatum(datum) : 'Anderes Datum'}</b>`
    + `<input type="date" data-eingabe="datum" min="${heute()}" value="${anders ? datum : ''}" aria-label="Anderes Datum"></label></div></div>${TAG_LEGENDE}`;
}

function gerichtListe(blatt) {
  const gaenge = menueIm(blatt)?.gaenge ?? [];
  const wann = (r) => { const g = gaenge.find((x) => x.gerichte.includes(r)); return g && `${g.name || 'Essen'} ${new Date(g.um).toLocaleTimeString('de-DE', { hour: 'numeric', minute: '2-digit' })}`; };
  const zeilen = blatt.ids.map(rezept).map((r) => fotoHakenZeile({
    aktion: 'blattGericht', key: r.id, an: blatt.an.has(r.id), r, name: kurz(r), unter: esc((blatt.an.has(r.id) && wann(r)) || portionenText(portionen(r)))
  }));
  return `<div class="karte">${zeilen.join('')}</div>`;
}

/** „Für wie viele?": die geltende Zahl, bis hier daran gedreht wird; beim Menü gilt sie für alle Gerichte des Termins. */
function wahl(blatt) {
  const menue = menueIm(blatt);
  const n = zahlFuerTermin([...blatt.an], blatt.datum, zeitVon(blatt), zahlVon(blatt), wunschVon(blatt));
  if (menue?.gerichte.some(zaehltMit)) return menuePortionen(menue, n);
  const [r] = [...blatt.an, ...blatt.ids].map(rezept);
  return portionenWahl(r, { n: n ?? portionen(r) });
}
function regler(blatt) {
  const menue = menueIm(blatt);
  const { saetze, ...rest } = wahl(blatt);
  const fuer = menue && `Gilt für das Menü: ${menue.gerichte.filter(zaehltMit).map((r) => kurz(r)).join(', ')}`;
  return portionenRegler({ ...rest, saetze: [fuer, ...saetze].filter(Boolean) }, 'blattPortion', 'Für wie viele?');
}

/** Ohne die Frage nach den Hauptspeisen steht der Regler gleich unter der Uhrzeit, sonst unter ihr. */
const reglerOben = (blatt) => (hauptIm(blatt) ? '' : regler(blatt));

/** Mehrere Hauptspeisen am selben Termin: gleichzeitig oder nacheinander, und für wie viele. */
function hauptTeil(blatt) {
  const wie = hauptIm(blatt);
  if (!wie) return '';
  const option = ({ gleich, name, unter }) => `<label class="zeile gross-zeile"><input type="radio" class="cb" name="hauptwahl" id="hauptwahl-${gleich}" data-aktion="blattHaupt" data-key="${gleich}"`
    + `${gleich === wie.gleich ? ' checked' : ''}><span class="zeile-text"><b>${name}</b><small>${esc(unter)}</small></span><span class="box" aria-hidden="true">${haken}</span></label>`;
  const fest = ({ name, unter }) => `<div class="zeile gross-zeile"><span class="zeile-text"><b>${name}</b><small>${esc(unter)}</small></span></div>`;
  const karte = `<div class="karte"${wie.fest ? '' : ' role="radiogroup" aria-labelledby="haupttitel"'}>${wie.optionen.map(wie.fest ? fest : option).join('')}</div>`
    + `${wie.fest ? '<p class="neben">Daran wird schon gekocht, die Reihenfolge bleibt.</p>' : ''}`;
  return `<h3 id="haupttitel">${esc(wie.titel)}</h3>${karte}${wie.gleich ? hauptRegler(blatt) : `<div class="karte">${regler(blatt)}</div>`}`;
}
function hauptRegler(blatt) {
  const { zeilen, saetze } = hauptPortionen(menueIm(blatt), wunschVon(blatt));
  return `<h3>Für wie viele?</h3><div class="karte">${zeilen.map(({ r, ...x }) => portionenRegler(x, 'blattHauptPortion', esc(kurz(r)), r)).join('')}
    ${saetze.length ? `<p class="ansatzsatz summensatz">${saetze.map(esc).join('<br>')}</p>` : ''}</div>`;
}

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
      <div id="terminportionen">${reglerOben(blatt)}</div></div>
    <div class="terminrest"${blatt.resthoehe ? ` style="min-height:${blatt.resthoehe}px"` : ''}><div id="terminhaupt">${hauptTeil(blatt)}</div>
    ${blatt.mitListe ? `<div id="terminliste">${gerichtListe(blatt)}</div>` : ''}
    <div id="terminfolgen" role="status">${folgen(blatt)}</div>
    ${neben.length ? `<div class="terminneben">${neben.join('')}</div>` : ''}</div>
    <button type="button" class="umriss haupt" data-aktion="terminSetzen">${blatt.entfernbar ? 'Termin ändern' : 'Termin setzen'}</button>`, `bogen terminblatt${kannFragen(blatt.ids) ? ' hoch' : ''}`);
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
    if (neu != null) {
      // Ohne die Frage gehört die Zahl auch der einzelnen Hauptspeise und geht mit, wenn sie an einem anderen Tag nicht mehr allein ist.
      if (!hauptIm(blatt)) for (const rid of blatt.an) blatt.zahlen[rid] = neu;
      blatt.zahl = neu;
    }
    return true;
  },
  blattHaupt: (el) => {
    const blatt = offenesBlatt();
    blatt.gewaehlt[stelleVon(blatt)] = el.dataset.key === 'true';
    // Ganz unten gerollt rutschten die beiden Zeilen sonst weg, wenn es darunter kürzer wird, und der nächste Tipp träfe die andere.
    blatt.resthoehe = document.querySelector('.terminrest')?.offsetHeight;
    return true;
  },
  // Wer jeder Hauptspeise ihre Zahl gibt, hat damit „Gleichzeitig" gewählt: Ein Dessert, das später dazukommt, macht daraus keine Gänge.
  blattHauptPortion: (el) => {
    const blatt = offenesBlatt();
    const [rid, richtung] = el.dataset.key.split(' ');
    const { zeilen } = hauptPortionen(menueIm(blatt), wunschVon(blatt));
    const { weniger, mehr } = zeilen.find((x) => x.r.id === rid);
    const neu = richtung === '1' ? mehr : weniger;
    if (neu != null) {
      // Ab jetzt gelten die Zahlen, die dastehen; eine frühere gemeinsame ist überholt.
      Object.assign(blatt.zahlen, Object.fromEntries(zeilen.map((x) => [x.r.id, x.zahl])), { [rid]: neu });
      blatt.zahl = null;
      blatt.gewaehlt[stelleVon(blatt)] = true;
    }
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
    const { umgelegt, zahl, mengen, rueckgaengig } = setzeEssen([...blatt.an], blatt.datum, zeitVon(blatt), zahlVon(blatt), wunschVon(blatt));
    bitteUmDauerspeicher();
    ladeGeplanteFotos();
    schliesseBlatt();
    mitRueckgaengig([terminText(blatt.datum, umgelegt, zahl), mengen].filter(Boolean).join(' · '), rueckgaengig);
    return true;
  },
  terminWeg: () => {
    const { ids } = offenesBlatt();
    const { mengen, rueckgaengig } = setzeTermin(ids, null);
    schliesseBlatt();
    mitRueckgaengig([`${kurz(rezept(ids[0]))} ist wieder ohne Termin`, mengen].filter(Boolean).join(' · '), rueckgaengig);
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
