// Ein Rezept: Kopfbild, Zeiten, Portionen mit der Gesamtliste, Vorabgruppen, Bausteine, Notizen, „Von mir".
import { esc, anzahl, kurz } from '../helfer.js';
import { rezept, erledigt, tageText } from '../modell/rezepte.js';
import { portionenWahl, stellePortionen } from '../modell/portionen.js';
import { schrittZahl } from '../modell/ganzesrezept.js';
import { adresse } from '../adressen.js';
import { punkt, titelfoto, pfeil } from '../ui/bausteine.js';
import { breit } from '../ui/lage.js';
import { zurueckKnopf, teilenKnopf } from '../ui/leisten.js';
import { merkeRollstand, stelleRollstandHer } from '../ui/rollstand.js';
import { rezeptAktionsreihe, rezeptAktionen } from './teile/rezeptleiste.js';
import { zutatenListe, zutatenKarte } from './teile/allezutaten.js';
import { zeitenReihe } from './teile/zeitangabe.js';
import { portionenRegler } from './teile/portionswahl.js';
import { vonMirAbschnitt, vonMirAktionen, vonMirEingaben, vonMirWahlen, vonMirFokus, sichereEntwurf } from './teile/vonmir.js';
import { terminBlatt, blattEingaben } from './teile/terminblatt.js';
import { fotoKnopf, fotoBlatt, fotoAktionen, richteFoto } from './teile/fotoblatt.js';

let zutatenOffen = false;
let offenFuer = null;

/** Stehen als Marken über den Zeiten; die übrigen Merkmale klein unter dem Namen. */
const MARKEN = ['vorbereitbar', 'einfrierbar'];

function zeiten(r) {
  const marken = MARKEN.filter((m) => r.merkmale?.includes(m)).map((m) => `<span class="marke">${m}</span>`).join('');
  return `<div class="zeiten">${marken && `<div class="markenzeile">${marken}</div>`}${zeitenReihe(r)}</div>`;
}

const regler = (r) => portionenRegler(portionenWahl(r, { mitTermin: true }), 'portion');

/** Der Weg zum ganzen Rezept, gleich unter der anderen Gesamtsicht (V-G1). */
const ganzZeile = (r) => `<a class="zeile" href="${esc(adresse.ganz(r.id))}"><b class="zeile-text">Ganzes Rezept</b><small>${anzahl(schrittZahl(r), 'Schritt', 'Schritte')}</small>${pfeil}</a>`;

/** Eine Zahl für das ganze Gericht, darunter die Gesamtliste über alle Teile (V-C01 bis V-C03). */
function portionenKarte(r) {
  const { zahl, zeilen } = zutatenListe(r);
  return `<div class="karte portionenkarte">${regler(r)}
          <button type="button" class="zeile aufklappen" data-aktion="alleZutaten" aria-expanded="${zutatenOffen}"><b class="zeile-text">Alle Zutaten</b>`
    + `<small>${zahl}</small>${pfeil}</button>${zutatenOffen ? zeilen : ''}${ganzZeile(r)}</div>`;
}

/** Ein Feld je Vorlauf, das früheste zuerst. */
function vorabGruppen(r) {
  const tage = [...new Set(r.bausteine.map((b) => b.vorab?.tage || 0))].sort((a, b) => b - a);
  return `<div class="gruppen">${tage.map((n) => vorabGruppe(r, n)).join('')}</div>`;
}

function vorabGruppe(r, n) {
  const liste = r.bausteine.filter((b) => (b.vorab?.tage || 0) === n);
  const label = `${tageText(n)}: ${esc(liste.map((b) => b.name).join(', '))}`;
  return `<a class="gruppe" href="${esc(adresse.baustein(r.id, liste[0].id))}" aria-label="${label}">
      <span class="klein">${tageText(n)}</span><span class="haufen">${liste.map((b) => (breit() ? punkt(b) : punkt(b, 32, 'weiss'))).join('')}</span></a>`;
}

const marke = (b) => (b.merkmale?.includes('einfrierbar')
  ? 'einfrierbar'
  : b.zukaufen || b.merkmale?.includes('grundrezept') ? 'Grundrezept' : '');

function bausteinZeile(r, b) {
  const fertig = erledigt(r, b);
  const umfang = `${anzahl(b.zutaten.length, 'Zutat', 'Zutaten')} · ${anzahl(b.schritte.length, 'Schritt', 'Schritte')}`;
  return `<a class="zeile bausteinzeile${fertig ? ' erledigt' : ''}" href="${esc(adresse.baustein(r.id, b.id))}">
          ${punkt(b)}<span class="zeile-text"><b>${esc(b.name)}</b><small>${umfang}${fertig ? ' · erledigt' : ''}</small></span>
          <small>${marke(b)}</small>${pfeil}</a>`;
}

/** Internetadressen werden zum Verweis mit dem Seitennamen. */
function quelle(text) {
  if (!text) return '';
  if (!/^https?:\/\//i.test(text)) return `<p class="neben">Quelle: ${esc(text)}</p>`;
  let name = text;
  try { name = new URL(text).hostname.replace(/^www\./, ''); } catch { /* ganze Adresse zeigen */ }
  return `<p class="neben">Quelle: <a class="textlink" href="${esc(text)}" target="_blank" rel="noopener">${esc(name)}</a></p>`;
}

function notizen(r) {
  if (!r.notizen?.length) return '';
  const zeilen = r.notizen.map((n) => `<p class="zeile notiz">${esc(n)}</p>`).join('');
  if (breit()) return `<div class="stapel"><h2 class="vonmir">Notizen</h2><div class="karte">${zeilen}</div></div>`;
  return `<details class="karte"><summary class="zeile aufklappen"><b class="zeile-text">Notizen</b>${pfeil}</summary>${zeilen}</details>`;
}

function kopf(r) {
  const uebrige = (r.merkmale ?? []).filter((m) => !MARKEN.includes(m));
  const merkmale = uebrige.length ? `<small>${esc(uebrige.join(' · '))}</small>` : '';
  return `<div class="kopftext"><h1>${esc(kurz(r))}</h1><p class="neben">${esc(r.untertitel)}</p>${merkmale}</div>`;
}

const titelbild = (r) => `<div class="kopfbild">${fotoKnopf(r, titelfoto(r, 'kopf'))}${zurueckKnopf(adresse.rezepte(), 'glas schwebt')}${teilenKnopf('Rezept', 'glas schwebt rechts')}</div>`;

const teile = (r) => `${vorabGruppen(r)}
        <div class="karte">${r.bausteine.map((b) => bausteinZeile(r, b)).join('')}</div>
        ${notizen(r)}
        ${vonMirAbschnitt(r)}
        ${quelle(r.quelle)}`;

const eineSpalte = (r) => `${titelbild(r)}
      <div class="blattseite" data-lage>
        ${kopf(r)}
        ${zeiten(r)}
        ${portionenKarte(r)}
        ${teile(r)}
      </div>`;

/** Am Tablet: Foto und Zutaten links, Teile rechts (V-D24, V-D31, V-D37). Der Kopf steht rechts oben (app.css), im Dokument zuerst. */
const zweiSpalten = (r) => `<div class="zweispalter rezeptseite" data-lage>
      ${kopf(r)}
      <div class="spaltenteil">${titelbild(r)}<div class="karte portionenkarte">${regler(r)}${ganzZeile(r)}</div>${zutatenKarte(r)}</div>
      <div class="spaltenteil">
        ${zeiten(r)}
        ${teile(r)}
      </div></div>`;

export const rezeptSeite = {
  titel: (id) => kurz(rezept(id)),
  betreten(id) {
    sichereEntwurf();
    if (offenFuer !== id) { offenFuer = id; zutatenOffen = false; }
  },
  verlassen: sichereEntwurf,
  zeichne(id) {
    merkeRollstand();
    const r = rezept(id);
    return {
      html: breit() ? zweiSpalten(r) : eineSpalte(r),
      leiste: { reiter: true, aktionen: rezeptAktionsreihe(r) },
      blatt: fotoBlatt(r) || terminBlatt(),
      aktionen: {
        ...rezeptAktionen(r),
        ...vonMirAktionen(r),
        ...fotoAktionen,
        portion: (el) => { stellePortionen(r, Number(el.dataset.key)); return true; },
        alleZutaten: () => { zutatenOffen = !zutatenOffen; return true; }
      },
      wahlen: vonMirWahlen(r),
      fokus: vonMirFokus,
      danach: () => { stelleRollstandHer(); richteFoto(); }
    };
  },
  eingaben: { ...blattEingaben, ...vonMirEingaben }
};
