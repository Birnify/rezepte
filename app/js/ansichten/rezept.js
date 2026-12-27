// Ein Rezept: Kopfbild, Zeiten, Portionen mit der Gesamtliste, Vorabgruppen, Bausteine, Notizen, „Von mir".
import { esc, dauer, anzahl, kurz, mengeText } from '../helfer.js';
import { rezept, erledigt, tageText } from '../modell/rezepte.js';
import { portionenWahl, stellePortionen } from '../modell/portionen.js';
import { alleZutaten, herkunftText } from '../modell/einkauf.js';
import { adresse } from '../adressen.js';
import { punkt, titelfoto, pfeil, zutatZeile } from '../ui/bausteine.js';
import { zurueckKnopf, teilenKnopf } from '../ui/leisten.js';
import { merkeRollstand, stelleRollstandHer } from '../ui/rollstand.js';
import { rezeptAktionsreihe, rezeptAktionen } from './teile/rezeptleiste.js';
import { portionenRegler } from './teile/portionswahl.js';
import { vonMirAbschnitt, vonMirAktionen, vonMirEingaben, vonMirWahlen, vonMirFokus, sichereEntwurf } from './teile/vonmir.js';
import { terminBlatt, blattEingaben } from './teile/terminblatt.js';

let zutatenOffen = false;
let offenFuer = null;

const ZEITEN = [['arbeit', 'Arbeit'], ['gesamt', 'gesamt'], ['amTag', 'am Tag selbst']];

const zeiten = (r) =>
  `<div class="zeiten">${ZEITEN.map(([k, t]) => `<div><b>${dauer(r.zeiten?.[k])}</b><small>${t}</small></div>`).join('')}</div>`;

/** Eine Zahl für das ganze Gericht, darunter die Gesamtliste über alle Teile (V-C01 bis V-C03). */
function portionenKarte(r) {
  const alle = alleZutaten(r);
  const zeilen = zutatenOffen ? alle.map((x) => zutatZeile({
    name: x.name, menge: mengeText(x.menge, x.einheit), vorbereitung: herkunftText(x) || x.vorbereitung
  })).join('') : '';
  return `<div class="karte portionenkarte">${portionenRegler(portionenWahl(r, { mitTermin: true }), 'portion')}
          <button type="button" class="zeile aufklappen" data-aktion="alleZutaten" aria-expanded="${zutatenOffen}"><b class="zeile-text">Alle Zutaten</b>`
    + `<small>${anzahl(alle.length, 'Zutat', 'Zutaten')}</small>${pfeil}</button>${zeilen}</div>`;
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
      <span class="klein">${tageText(n)}</span><span class="haufen">${liste.map((b) => punkt(b, 32, 'weiss')).join('')}</span></a>`;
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
  return `<details class="karte"><summary class="zeile aufklappen"><b class="zeile-text">Notizen</b>${pfeil}</summary>${zeilen}</details>`;
}

function kopf(r) {
  const merkmale = r.merkmale?.length ? `<small>${esc(r.merkmale.join(' · '))}</small>` : '';
  return `<div class="kopftext"><h1>${esc(kurz(r))}</h1><p class="neben">${esc(r.untertitel)}</p>${merkmale}</div>`;
}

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
      html: `<div class="kopfbild">${titelfoto(r, 'kopf')}${zurueckKnopf(adresse.rezepte(), 'glas schwebt')}${teilenKnopf('Rezept', 'glas schwebt rechts')}</div>
      <div class="blattseite">
        ${kopf(r)}
        ${zeiten(r)}
        ${portionenKarte(r)}
        ${vorabGruppen(r)}
        <div class="karte">${r.bausteine.map((b) => bausteinZeile(r, b)).join('')}</div>
        ${notizen(r)}
        ${vonMirAbschnitt(r)}
        ${quelle(r.quelle)}
      </div>`,
      leiste: { reiter: true, aktionen: rezeptAktionsreihe(r) },
      blatt: terminBlatt(),
      aktionen: {
        ...rezeptAktionen(r),
        ...vonMirAktionen(r),
        portion: (el) => { stellePortionen(r, Number(el.dataset.key)); return true; },
        alleZutaten: () => { zutatenOffen = !zutatenOffen; return true; }
      },
      wahlen: vonMirWahlen(r),
      fokus: vonMirFokus,
      danach: stelleRollstandHer
    };
  },
  eingaben: { ...blattEingaben, ...vonMirEingaben }
};
