// Plan-Seite: Wochenleiste, gewählter Tag, Gerichte nach Termin.
import { speichern } from '../kern/zustand.js';
import { offenesBlatt, schliesseBlatt } from '../kern/blatt.js';
import { neuZeichnen } from '../kern/buehne.js';
import { esc, tagKurz, heute, vierzehnTage, anzahl, kurz } from '../helfer.js';
import { rezept, erledigt, hakeAb, arbeitVon } from '../modell/rezepte.js';
import { planListe, nachDatum, posten, arbeit, postenAmTag, geplant, naechstes } from '../modell/plan.js';
import { punkt, foto, pfeil, hakenKnopf, tagKnopf } from '../ui/bausteine.js';
import { reiter } from '../ui/leisten.js';
import { merkeRollstand, stelleRollstandHer } from '../ui/rollstand.js';
import { wischbar } from '../ui/wischen.js';
import { oeffneTermin, terminBlatt, blattAktionen, blattEingaben } from './teile/terminblatt.js';
import { entfernen } from './teile/entfernen.js';

let gewaehlterTag = null;
const tagGewaehlt = () => (gewaehlterTag > heute() ? gewaehlterTag : heute());
const gerichte = (n) => anzahl(n, 'Gericht', 'Gerichte');

/** Schwarzer Punkt: hier wird gegessen. Grauer Punkt: hier ist Vorbereitung offen. */
function tagZeichen(iso, alle, datiert) {
  if (datiert.some((e) => e.datum === iso)) return '<i class="esstag"></i>';
  return alle.some((p) => p.tag === iso && !p.fertig) ? '<i class="esstag vorab"></i>' : '';
}

function wochenLeiste(alle, datiert) {
  const tage = vierzehnTage().map((iso) => tagKnopf(
    iso, iso === tagGewaehlt(), 'tagAnsehen', `<span class="zeichen">${tagZeichen(iso, alle, datiert)}</span>`
  ));
  return `<div class="karte"><div class="woche">${tage.join('')}</div></div>`;
}

function postenZeile({ r, b, alt, fertig }) {
  const unter = `${alt ? 'überfällig · ' : ''}${esc(kurz(r))}`;
  return `<div class="zeile gross-zeile">
      <a class="zeile-ziel" href="#/rezept/${esc(r.id)}/${esc(b.id)}">${punkt(b)}<span class="zeile-text"><b>${esc(b.name)}</b>`
    + `<small>${unter}</small></span><span class="neben minuten">${arbeitVon(b)} Min.</span></a>
      ${hakenKnopf({ aktion: 'fertig', key: `${r.id}/${b.id}`, an: fertig, label: `${b.name} fertig` })}</div>`;
}

function tagesKarte(alle) {
  const tag = tagGewaehlt();
  const liste = postenAmTag(alle, tag);
  const min = arbeit(liste.filter((p) => !p.fertig));
  const summe = min ? `<span class="neben">gesamt ca. ${min} Min.</span>` : '';
  return `<div class="karte"><div class="kartenkopf"><h2>${tag === heute() ? 'Heute' : tagKurz(tag)}</h2>${summe}</div>
    ${liste.length ? liste.map(postenZeile).join('') : '<div class="zeile neben">Nichts zu tun.</div>'}
  </div>`;
}

function gerichtZeile(e) {
  const r = rezept(e.rezept);
  const alle = geplant(r);
  const stand = e.datum ? `<small>${alle.filter((b) => erledigt(r, b)).length} von ${alle.length}</small>` : '';
  return `<div class="wisch" data-wisch="${esc(r.id)}"><span class="wisch-flaeche" aria-hidden="true">Entfernen</span>
    <a class="zeile gross-zeile wisch-zeile" href="#/plan/${esc(r.id)}" draggable="false">
      ${foto(r, 'zeilenbild', 'width="48" height="48" draggable="false"')}
      <span class="zeile-text"><b class="kurz">${esc(kurz(r))}</b><small class="kurz">${e.datum ? esc(naechstes(e, r)) : 'Termin setzen'}</small></span>
      ${stand}
      ${pfeil}</a></div>`;
}

const leererPlan = () => `<div class="karte">`
  + `<p class="leer">Noch nichts geplant. Öffne ein Rezept und tippe auf „Planen".</p>`
  + `<a class="zeile" href="#/"><span class="zeile-text">Zu den Rezepten</span>${pfeil}</a></div>`;

const einkaufFuerAlles = (n) => `<a class="karte zeile einkauf-alles" href="#/einkauf" data-aktion="einkaufGeplant">`
  + `<span class="zeile-text"><b>Einkauf für alles</b><small>${gerichte(n)}</small></span>${pfeil}</a>`;

function terminAbschnitt(datum, datiert) {
  const amTag = datiert.filter((e) => e.datum === datum);
  return `<div class="abschnitt"><h2>${tagKurz(datum)}</h2><span class="neben">Essen um ${esc(amTag[0].zeit)}</span></div>
          <div class="karte">${amTag.map(gerichtZeile).join('')}</div>`;
}

function ohneTermin(offen, hatDatierte) {
  if (!offen.length) return '';
  const erklaerung = '<p class="neben">Ohne Termin bleiben die Gerichte hier liegen, bis du sie einplanst oder herausnimmst.</p>';
  return `<div class="abschnitt"><h2>Noch ohne Termin</h2><span class="neben">${gerichte(offen.length)}</span></div>
          <div class="karte">${offen.map(gerichtZeile).join('')}</div>
          <button type="button" class="gross-knopf" data-aktion="terminAlle">Termin setzen</button>
          ${hatDatierte ? '' : erklaerung}`;
}

function seitenInhalt(liste, datiert, offen) {
  if (!liste.length) return leererPlan();
  const alle = posten();
  const tage = [...new Set(datiert.map((e) => e.datum))];
  return `${wochenLeiste(alle, datiert)}
        ${tagesKarte(alle)}
        ${einkaufFuerAlles(liste.length)}
        ${tage.map((datum) => terminAbschnitt(datum, datiert)).join('')}
        ${ohneTermin(offen, !!datiert.length)}`;
}

function nachZeichnen() {
  stelleRollstandHer();
  document.querySelectorAll('.wisch').forEach((huelle) => wischbar(huelle, () => {
    entfernen(huelle.dataset.wisch);
    neuZeichnen();
  }));
}

export const plan = {
  zeichne() {
    merkeRollstand();
    const liste = planListe();
    const datiert = liste.filter((e) => e.datum).sort(nachDatum);
    const offen = liste.filter((e) => !e.datum);
    return {
      html: `<div class="seite">
        <div class="planskopf"><h1>Plan</h1><a class="pille" href="#/">+ Rezept</a></div>
        ${seitenInhalt(liste, datiert, offen)}
      </div>`,
      leiste: reiter('plan', liste.length),
      blatt: offenesBlatt()?.art === 'termin' ? terminBlatt() : '',
      aktionen: {
        ...blattAktionen,
        tagAnsehen: (el) => { gewaehlterTag = el.dataset.key; return true; },
        terminAlle: () => { oeffneTermin(offen.map((e) => e.rezept), true, tagGewaehlt()); return true; },
        fertig: (el) => {
          const [rid, bid] = el.dataset.key.split('/');
          hakeAb(rezept(rid), bid, el.checked);
          speichern();
          return true;
        }
      },
      danach: nachZeichnen
    };
  },
  eingaben: blattEingaben,
  verlassen: schliesseBlatt
};
