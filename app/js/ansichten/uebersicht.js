// Übersicht: Suche, Kategorien und Filter, Karussell und alle Rezepte.
import { esc, dauer, tagKurz, kurz, grossAnfang, kleinesFoto } from '../helfer.js';
import { adresse } from '../adressen.js';
import { karussellWahl } from '../modell/rezepte.js';
import { KATEGORIEN, FILTER, ALLES, schalteKategorie, schalteFilter, ohneFilter, gefiltert, kartenZeit, trefferListe, trefferZeile } from '../modell/finden.js';
import { termin } from '../modell/plan.js';
import { heuteDran } from '../modell/kochen.js';
import { lupe, kreuz } from '../ui/icons.js';
import { foto, pfeil } from '../ui/bausteine.js';
import { zeigeObMehr } from '../ui/kapselreihe.js';
import { bindeSuchfeld } from '../ui/suchfeld.js';
import { passeKartenAn, beobachteKarten } from '../ui/kartenhoehe.js';
import { merkeRollstand, stelleRollstandHer, vergissRollstand } from '../ui/rollstand.js';

let auswahl = ALLES;
/** Vom Antippen des Suchfelds bis „Abbrechen": Das Feld steht oben fest, Titel und Karussell weichen den Treffern. */
let sucht = false;

/** Zweite Zeile im Karussell: beim geplanten Rezept, was heute dran ist. */
function heroZeile(r) {
  const dran = heuteDran(r);
  if (!dran.length) return r.untertitel || '';
  return dran.length === 1 ? `Heute dran: ${dran[0].name} vorbereiten` : `Heute dran: ${dran.length} Teile`;
}

const scharfDa = new Set(); // große Fotos, die schon zu sehen waren: beim Neuzeichnen stehen sie sofort da

/**
 * Das große Foto liegt über dem kleinen und blendet ein, sobald es da ist; bis dahin und ohne Netz bleibt das kleine zu sehen.
 * Das erste Dia lädt es sofort, die übrigen (`data-src`), wenn sie ins Bild kommen.
 */
function scharfesFoto(r, i) {
  if (!r.bild || kleinesFoto(r) === r.bild) return '';
  const da = scharfDa.has(r.bild);
  return `<img class="hero-bild scharf${da ? ' da' : ''}" ${da ? 'decoding="sync"' : ''} ${da || !i ? 'src' : 'data-src'}="${esc(r.bild)}" alt="">`;
}

function blendeEin(img) {
  const adresse = img.getAttribute('src');
  img.decode().then(() => { scharfDa.add(adresse); img.classList.add('da'); }, () => {}); // lädt es nicht, bleibt das kleine
}

let waechter = null;
/** Nach jedem Zeichnen des Karussells. Bei Datensparmodus muss ein Dia zur Hälfte zu sehen sein, bevor sein großes Foto lädt. */
function ladeScharfe() {
  waechter?.disconnect();
  waechter = new IntersectionObserver((stellen) => stellen.filter((s) => s.isIntersecting).forEach(({ target }) => {
    waechter.unobserve(target);
    target.src = target.dataset.src;
    blendeEin(target);
  }), { threshold: navigator.connection?.saveData ? 0.5 : 0 });
  document.querySelectorAll('.scharf:not(.da)').forEach((img) => (img.dataset.src ? waechter.observe(img) : blendeEin(img)));
}

function dia(r, i, geplantFuer) {
  // Das geplante Gericht führt in den Plan.
  return `<a class="hero" href="${esc(geplantFuer ? adresse.gericht(r.id) : adresse.rezept(r.id))}">
      ${foto(r, 'hero-bild')}${scharfesFoto(r, i)}
      ${geplantFuer ? `<span class="hero-marke glas">Geplant für ${tagKurz(geplantFuer)}</span>` : ''}
      <span class="hero-fuss glas"><span class="gross">${esc(kurz(r))}</span><span class="klein">${esc(heroZeile(r))}</span></span>
    </a>`;
}

/** Geplantes Rezept zuerst, dann zufällige. Suche und Filter wollen die Liste sehen: Dann steht hier nichts. */
function karussell(liste) {
  if (sucht || auswahl.filter.length) return '';
  const t = termin();
  const gross = liste.find((r) => r.id === t?.rezept);
  const dias = karussellWahl(liste, gross, true);
  if (!dias.length) return '';
  return `<div class="karussell" id="karussell" aria-label="Rezepte zum Durchblättern">${
    dias.map((r, i) => dia(r, i, r === gross ? t.datum : null)).join('')}</div>`;
}

/** „45 Min." oder „18 Std. · am Tag 10 Min.", umbrochen wird hinter dem Punkt. */
function zeitText(r) {
  const { gesamt, amTag, vorbereitung } = kartenZeit(r);
  return vorbereitung && amTag != null && amTag < gesamt ? `<span class="ganz">${dauer(gesamt)} ·</span> <span class="ganz">am Tag ${dauer(amTag)}</span>` : dauer(gesamt);
}

/** „mit Petersilienkartoffeln" wird „Petersilienkartoffeln"; vor einem gebeugten Wort („mit cremigem …") bleibt das „Mit". */
const unterzeile = (r) => grossAnfang((r.untertitel || '').replace(/^mit (?=\p{Lu})/u, ''));

const rezeptKarte = (r) => `<div class="karte"><a class="rezeptzeile" href="${esc(adresse.rezept(r.id))}">
      ${foto(r, 'vorschau', 'width="84" height="84"')}
      <span class="zeile-text"><b>${esc(kurz(r))}</b><small class="zweizeilig">${esc(unterzeile(r))}</small>`
  + `<span class="klein">${zeitText(r)}</span></span>
      ${pfeil}</a></div>`;

const treffer = (liste) => (liste.length ? karussell(liste) + liste.map(rezeptKarte).join('') : '');

/** Die Zeile über den Treffern; findet sich nichts, eine Karte mit dem Weg zurück. */
function kopfInhalt(n) {
  const zeile = trefferZeile(auswahl, n);
  const text = zeile && esc(zeile.text).replace(/ (?=\d+ Min|Min\.|zuerst)/g, '&nbsp;');
  return {
    klasse: !zeile ? 'nur-vorlesen' : n ? 'trefferzahl' : 'karte nichts',
    status: !zeile ? '' : n ? `${zeile.titel} · ${text}` : `<b>${zeile.titel}</b> <span>${text}</span>`,
    knopf: !n && gefiltert(auswahl) ? '<button type="button" class="zeile knopfzeile" data-aktion="filterWeg">Filter entfernen</button>' : ''
  };
}

const kapsel = (aktion, key, name, an) =>
  `<button type="button" class="chip" data-aktion="${aktion}" data-key="${key}" aria-pressed="${an}">${name}</button>`;
const kapselReihe = () => `<div class="chips" role="group" aria-label="Rezepte eingrenzen">${
  [null, ...KATEGORIEN].map((k) => kapsel('kategorie', k || '', k || 'Alle', k === auswahl.kategorie)).join('')
}<span class="trennstrich" aria-hidden="true"></span>${
  FILTER.map((f) => kapsel('filter', f.id, f.name, auswahl.filter.includes(f.id))).join('')}</div>`;

const suchfeld = () => `<div class="suchkopf"><label class="suchfeld">${lupe}<input type="search" id="suche" data-eingabe="suche" enterkeyhint="search" `
  + `aria-label="Rezepte durchsuchen" placeholder="Titel oder Zutat" value="${esc(auswahl.suche)}">`
  + `<button type="button" class="suche-leeren" data-aktion="sucheLeeren" aria-label="Suche löschen"${auswahl.suche ? '' : ' hidden'}>${kreuz}</button></label>`
  + `<button type="button" class="suche-ende" data-aktion="sucheEnde"${sucht ? '' : ' hidden'}>Abbrechen</button></div>`;

/**
 * Eine neue Auswahl zeigen, ohne die Seite neu zu zeichnen: Suchfeld und Fokus, die Rollstelle der Kapseln und die Zeile mit
 * `role="status"` bleiben dieselben Elemente; eine neu eingesetzte Zeile läse der Bildschirmleser nicht vor.
 */
function zeige(neu) {
  auswahl = neu;
  const liste = trefferListe(auswahl);
  const { klasse, status, knopf } = kopfInhalt(liste.length);
  document.getElementById('trefferkopf').className = klasse;
  document.getElementById('trefferzeile').innerHTML = status;
  document.getElementById('trefferknopf').innerHTML = knopf;
  document.getElementById('treffer').innerHTML = treffer(liste);
  passeKartenAn();
  document.querySelector('.suche-leeren').hidden = !auswahl.suche;
  for (const el of document.querySelectorAll('.chip')) {
    const an = el.dataset.aktion === 'filter' ? auswahl.filter.includes(el.dataset.key) : (el.dataset.key || null) === auswahl.kategorie;
    el.setAttribute('aria-pressed', an);
  }
  ladeScharfe();
  return false;
}

/** Suchen beginnen oder beenden, ohne das Feld neu zu bauen; danach stehen die Treffer am Anfang. */
function stelleSuche(an) {
  sucht = an;
  document.querySelector('.uebersicht').classList.toggle('sucht', an);
  document.querySelector('.suche-ende').hidden = !an;
  zeige(an ? auswahl : { ...auswahl, suche: '' });
  nachOben();
}

const nachOben = () => { if (window.scrollY > 0) window.scrollTo(0, 0); };

function leereFeld() {
  document.getElementById('suche').value = '';
  zeige({ ...auswahl, suche: '' });
  nachOben();
}

function beendeSuche() {
  const feld = document.getElementById('suche');
  feld.value = '';
  feld.blur();
  stelleSuche(false);
  const titel = document.querySelector('.uebersicht h1');
  titel.tabIndex = -1;
  titel.focus({ preventScroll: true });
}

export const uebersicht = {
  bereich: 'rezepte',
  titel: () => 'Rezepte',
  zeichne() {
    merkeRollstand();
    const liste = trefferListe(auswahl);
    const { klasse, status, knopf } = kopfInhalt(liste.length);
    return {
      html: `<div class="seite uebersicht${sucht ? ' sucht' : ''}">
      <h1>Rezepte</h1>
      ${suchfeld()}
      ${kapselReihe()}
      <div id="trefferkopf" class="${klasse}"><p id="trefferzeile" role="status">${status}</p><div id="trefferknopf">${knopf}</div></div>
      <div id="treffer" class="stapel">${treffer(liste)}</div>
    </div>`,
      leiste: { reiter: true },
      danach: () => {
        stelleRollstandHer(); ladeScharfe(); zeigeObMehr(); beobachteKarten();
        bindeSuchfeld({ beginne: () => { if (!sucht) stelleSuche(true); }, escape: () => (auswahl.suche ? leereFeld() : beendeSuche()) });
      }
    };
  },
  zuruecksetzen() {
    auswahl = ALLES;
    sucht = false;
    const reihe = document.querySelector('.chips');
    if (reihe) reihe.scrollLeft = 0;
    vergissRollstand('kapseln');
  },
  aktionen: {
    kategorie: (el) => zeige(schalteKategorie(auswahl, el.dataset.key)),
    filter: (el) => zeige(schalteFilter(auswahl, el.dataset.key)),
    filterWeg() {
      zeige(ohneFilter(auswahl));
      const alle = document.querySelector('.chip');
      alle.parentElement.scrollLeft = 0;
      alle.focus({ preventScroll: true }); // der Knopf selbst ist weg
      return false;
    },
    sucheLeeren() {
      document.getElementById('suche').focus();
      leereFeld();
      return false;
    },
    sucheEnde() { beendeSuche(); return false; }
  },
  eingaben: { suche: (el) => { zeige({ ...auswahl, suche: el.value }); nachOben(); } }
};
