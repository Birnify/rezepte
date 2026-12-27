// Plan-Seite: Wochenleiste, gewählter Tag, Gerichte nach Termin.
import { neuZeichnen } from '../kern/buehne.js';
import { adresse } from '../adressen.js';
import { esc, dauer, tagKurz, heute, vierzehnTage, gerichte, kurz, portionenText } from '../helfer.js';
import { rezept, arbeitVon, portionen, andereZahl } from '../modell/rezepte.js';
import { hakeTeilAb, wartetUnter } from './teile/teilstand.js';
import { posten, tagesListe, tagOderHeute, tagArt, planGliederung, fortschritt, naechstes } from '../modell/tagesplan.js';
import { punkt, foto, pfeil, hakenKnopf, tagKnopf, LEERER_PLAN } from '../ui/bausteine.js';
import { zeilenSymbol } from '../ui/icons.js';
import { merkeRollstand, stelleRollstandHer, vergissRollstand } from '../ui/rollstand.js';
import { wischbar } from '../ui/wischen.js';
import { oeffneTermin, terminBlatt, blattAktionen, blattEingaben } from './teile/terminblatt.js';
import { entfernen } from './teile/entfernen.js';
import { sicherungsZeile, uebernehmenZeile, sicherungsBlatt, sicherungsAktionen, zeigeGemerktes } from './teile/sicherungsblatt.js';
import { haltLinksFrisch, uebergabeAktionen, uebergabeEingaben } from './teile/uebergabe.js';

let gewaehlterTag = null;

/** Schwarzer Punkt: hier wird gegessen. Grauer Punkt: hier ist Vorbereitung offen. */
const ZEICHEN = { essen: '<i class="esstag"></i>', vorab: '<i class="esstag vorab"></i>' };

function wochenLeiste(alle, datiert) {
  const tage = vierzehnTage().map((iso) => tagKnopf(
    iso, iso === tagOderHeute(gewaehlterTag), 'tagAnsehen', `<span class="zeichen">${ZEICHEN[tagArt(iso, alle, datiert)] || ''}</span>`
  ));
  return `<div class="karte"><div class="woche">${tage.join('')}</div></div>`;
}

function postenZeile({ r, b, alt, fertig, wartet }) {
  const unter = `${alt ? 'überfällig · ' : ''}${esc(kurz(r))}`;
  const minuten = wartet ? '' : `<span class="neben minuten">${dauer(arbeitVon(b))}</span>`;
  return `<div class="zeile gross-zeile">
      <a class="zeile-ziel" href="${esc(adresse.baustein(r.id, b.id))}">${punkt(b)}<span class="zeile-text"><b>${esc(b.name)}</b>`
    + `${wartet ? wartetUnter(r, b) : ''}<small>${unter}</small></span>${minuten}</a>
      ${hakenKnopf({ aktion: 'teilAbhaken', key: `${r.id}/${b.id}`, an: fertig, label: `${b.name} erledigt` })}</div>`;
}

function tagesKarte(alle) {
  const tag = tagOderHeute(gewaehlterTag);
  const { liste, minuten } = tagesListe(alle, tag);
  const summe = minuten ? `<span class="neben">gesamt ca. ${dauer(minuten)}</span>` : '';
  return `<div class="karte"><div class="kartenkopf"><h2>${tag === heute() ? 'Heute' : tagKurz(tag)}</h2>${summe}</div>
    ${liste.length ? liste.map(postenZeile).join('') : '<div class="zeile neben">Nichts zu tun.</div>'}
  </div>`;
}

/** `mitZahl`: Die Portionen stehen in der Zeile, weil die Überschrift sie nicht für alle nennen kann. */
function gerichtZeile(e, mitZahl) {
  const r = rezept(e.rezept);
  const { fertig, von } = fortschritt(r);
  const zahl = mitZahl ? portionenText(portionen(r)) : '';
  const unter = e.datum ? [zahl, esc(naechstes(e, r))] : ['ohne Termin', zahl];
  const stand = e.datum ? `<small>${fertig} von ${von}</small>` : '';
  return `<div class="wisch" data-wisch="${esc(r.id)}"><span class="wisch-flaeche" aria-hidden="true">Aus dem Plan</span>
    <a class="zeile gross-zeile wisch-zeile" href="${esc(adresse.gericht(r.id))}" draggable="false">
      ${foto(r, 'zeilenbild', 'width="48" height="48" draggable="false"')}
      <span class="zeile-text"><b class="kurz">${esc(kurz(r))}</b><small class="kurz">${unter.filter(Boolean).join(' · ')}</small></span>
      ${stand}
      ${pfeil}</a></div>`;
}

const leererPlan = () => `<div class="karte">`
  + `<p class="leer">${LEERER_PLAN}</p>`
  + `<a class="zeile" href="${esc(adresse.rezepte())}">${zeilenSymbol('rezepte')}<span class="zeile-text">Zu den Rezepten</span>${pfeil}</a>`
  + `${uebernehmenZeile('auf dem anderen Gerät „Kopieren“, dann hier tippen')}</div>`;

const terminAbschnitt = ({ datum, zeit, zahl, gerichte: amTag }) =>
  `<div class="abschnitt"><h2>${tagKurz(datum)}</h2><span class="neben">Essen ${esc(zeit)}${zahl == null ? '' : ` · ${portionenText(zahl)}`}</span></div>
          <div class="karte">${amTag.map((e) => gerichtZeile(e, zahl == null)).join('')}</div>`;

function ohneTermin(offen, hatDatierte) {
  if (!offen.length) return '';
  const erklaerung = '<p class="neben">Ohne Termin bleiben die Gerichte hier liegen, bis du einen Termin setzt oder sie aus dem Plan nimmst.</p>';
  return `<div class="abschnitt"><h2>Noch ohne Termin</h2><span class="neben">${gerichte(offen.length)}</span></div>
          <div class="karte">${offen.map((e) => gerichtZeile(e, andereZahl(rezept(e.rezept)))).join('')}</div>
          <button type="button" class="gross-knopf" data-aktion="terminAlle">Termin setzen</button>
          ${hatDatierte ? '' : erklaerung}`;
}

function seitenInhalt({ liste, datiert, tage, offen }) {
  if (!liste.length) return leererPlan();
  const alle = posten();
  return `${wochenLeiste(alle, datiert)}
        ${tagesKarte(alle)}
        ${tage.map(terminAbschnitt).join('')}
        ${ohneTermin(offen, !!datiert.length)}`;
}

function nachZeichnen() {
  stelleRollstandHer();
  haltLinksFrisch();
  document.querySelectorAll('.wisch').forEach((huelle) => wischbar(huelle, () => {
    entfernen(huelle.dataset.wisch);
    neuZeichnen();
  }));
}

export const plan = {
  bereich: 'plan',
  takt: true,
  titel: () => 'Plan',
  betreten: zeigeGemerktes,
  zeichne() {
    merkeRollstand();
    const gliederung = planGliederung();
    const kopfKnopf = gliederung.liste.length ? `<a class="pille" href="${esc(adresse.rezepte())}">Rezept hinzufügen</a>` : '';
    return {
      html: `<div class="seite">
        <div class="planskopf"><h1>Plan</h1>${kopfKnopf}</div>
        ${seitenInhalt(gliederung)}
        ${sicherungsZeile()}
      </div>`,
      leiste: { reiter: true },
      blatt: terminBlatt() || sicherungsBlatt(),
      aktionen: {
        ...blattAktionen(),
        ...sicherungsAktionen,
        ...uebergabeAktionen,
        tagAnsehen: (el) => { gewaehlterTag = el.dataset.key; return true; },
        terminAlle: () => { oeffneTermin(gliederung.offen.map((e) => e.rezept), true, tagOderHeute(gewaehlterTag)); return true; },
        teilAbhaken: (el) => {
          const [rid, bid] = el.dataset.key.split('/');
          hakeTeilAb(rezept(rid), bid, el.checked);
          return true;
        }
      },
      danach: nachZeichnen
    };
  },
  eingaben: { ...blattEingaben, ...uebergabeEingaben },
  zuruecksetzen() {
    gewaehlterTag = null;
    const woche = document.querySelector('.woche');
    if (woche) woche.scrollLeft = 0;
    vergissRollstand('woche');
  }
};
