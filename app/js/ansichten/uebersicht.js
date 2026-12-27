// Übersicht: Suche, Kategorien, Karussell und alle Rezepte.
import { esc, dauer, tagKurz, kurz, anzahl, grossAnfang, kleinesFoto } from '../helfer.js';
import { adresse } from '../adressen.js';
import { trefferListe, karussellWahl } from '../modell/rezepte.js';
import { termin } from '../modell/plan.js';
import { heuteDran } from '../modell/kochen.js';
import { lupe } from '../ui/icons.js';
import { foto, pfeil } from '../ui/bausteine.js';

const KATEGORIEN = ['Vorspeise', 'Hauptspeise', 'Dessert', 'Backen', 'Beilage', 'Soßen', 'Fonds'];
let suche = '';
let kategorie = null;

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

/** Geplantes Rezept zuerst, dann zufällige (nicht während der Suche). */
function karussell(liste) {
  const t = termin();
  const gross = liste.find((r) => r.id === t?.rezept);
  const dias = karussellWahl(liste, gross, !suche.trim());
  if (!dias.length) return '';
  return `<div class="karussell" id="karussell" aria-label="Rezepte zum Durchblättern">${
    dias.map((r, i) => dia(r, i, r === gross ? t.datum : null)).join('')}</div>`;
}

const rezeptKarte = (r) => `<div class="karte"><a class="rezeptzeile" href="${esc(adresse.rezept(r.id))}">
      ${foto(r, 'vorschau', 'width="84" height="84"')}
      <span class="zeile-text"><b>${esc(kurz(r))}</b><small class="kurz">${esc(grossAnfang((r.untertitel || '').replace(/^mit /, '')))}</small>`
  + `<small>${esc(r.kategorie)} · ${dauer(r.zeiten?.arbeit)} Arbeit</small></span>
      ${pfeil}</a></div>`;

function treffer() {
  const liste = trefferListe(suche, kategorie);
  if (!liste.length) return '<p class="leer">Nichts gefunden.</p>';
  return karussell(liste) + liste.map(rezeptKarte).join('');
}

const chip = (k) =>
  `<button type="button" class="chip" data-aktion="kategorie" data-key="${k || ''}" aria-pressed="${k === kategorie}">${k || 'Alle'}</button>`;

const suchfeld = () => `<label class="suchfeld">${lupe}<input type="search" data-eingabe="suche" `
  + `aria-label="Rezepte durchsuchen" placeholder="Titel oder Zutat" value="${esc(suche)}"></label>`;

export const uebersicht = {
  bereich: 'rezepte',
  titel: () => 'Rezepte',
  zeichne: () => ({
    html: `<div class="seite">
      <h1>Rezepte</h1>
      ${suchfeld()}
      <div class="chips">${[null, ...KATEGORIEN].map(chip).join('')}</div>
      <p id="trefferzahl" class="nur-vorlesen" role="status"></p>
      <div id="treffer" class="stapel">${treffer()}</div>
    </div>`,
    leiste: { reiter: true },
    danach: ladeScharfe
  }),
  zuruecksetzen: () => { suche = ''; kategorie = null; },
  aktionen: {
    kategorie: (el) => { kategorie = el.dataset.key || null; return true; }
  },
  eingaben: {
    suche: (el) => {
      suche = el.value;
      document.getElementById('treffer').innerHTML = treffer();
      ladeScharfe();
      const n = trefferListe(suche, kategorie).length;
      document.getElementById('trefferzahl').textContent = n ? anzahl(n, 'Rezept', 'Rezepte') : 'Nichts gefunden';
    }
  }
};
