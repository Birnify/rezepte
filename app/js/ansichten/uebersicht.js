// Übersicht: Suche, Kategorien, Karussell und alle Rezepte.
import { esc, dauer, tagKurz, kurz } from '../helfer.js';
import { daten, passt } from '../modell/rezepte.js';
import { planListe, termin } from '../modell/plan.js';
import { faelligHeute } from '../modell/kochen.js';
import { lupe } from '../ui/icons.js';
import { foto, pfeil } from '../ui/bausteine.js';
import { reiter } from '../ui/leisten.js';
import { karussellStarten } from '../ui/karussell.js';

const KATEGORIEN = ['Vorspeise', 'Hauptspeise', 'Dessert', 'Backen', 'Beilage', 'Soßen', 'Fonds'];
let suche = '';
let kategorie = null;

/** Zweite Zeile im Karussell: beim geplanten Rezept, was heute dran ist. */
function heroZeile(r) {
  if (termin()?.rezept !== r.id) return r.untertitel || '';
  const dran = faelligHeute(r);
  if (!dran.length) return r.untertitel || '';
  return dran.length === 1 ? `Heute dran: ${dran[0].name} vorbereiten` : `Heute dran: ${dran.length} Bausteine`;
}

const zahlen = new Map();
const wuerfel = (id) => zahlen.get(id) ?? (zahlen.set(id, Math.random()), zahlen.get(id));

function dia(r, i, geplantFuer) {
  // Das geplante Gericht führt in den Plan.
  return `<a class="hero" href="#/${geplantFuer ? 'plan' : 'rezept'}/${esc(r.id)}">
      ${foto(r, 'hero-bild', i ? 'loading="lazy" decoding="async"' : '')}
      ${geplantFuer ? `<span class="hero-marke glas">Geplant für ${tagKurz(geplantFuer)}</span>` : ''}
      <span class="hero-fuss glas"><span class="gross">${esc(kurz(r))}</span><span class="klein">${esc(heroZeile(r))}</span></span>
    </a>`;
}

/** Geplantes Rezept zuerst, dann zufällige (Reihenfolge je Sitzung fest), nicht während der Suche. */
function karussell(liste) {
  const t = termin();
  const gross = liste.find((r) => r.id === t?.rezept);
  const zufall = suche.trim() ? [] : liste.filter((r) => r !== gross && r.bild)
    .sort((a, b) => wuerfel(a.id) - wuerfel(b.id)).slice(0, 8);
  const dias = [...(gross ? [gross] : []), ...zufall];
  if (!dias.length) return '';
  return `<div class="karussell" id="karussell" aria-label="Rezepte zum Durchblättern">${
    dias.map((r, i) => dia(r, i, r === gross ? t.datum : null)).join('')}</div>`;
}

const rezeptKarte = (r) => `<div class="karte"><a class="rezeptzeile" href="#/rezept/${esc(r.id)}">
      ${foto(r, 'vorschau', 'width="84" height="84" loading="lazy" decoding="async"')}
      <span class="zeile-text"><b>${esc(kurz(r))}</b><small class="kurz">${esc((r.untertitel || '').replace(/^mit /, ''))}</small>`
  + `<small>${esc(r.kategorie)} · ${dauer(r.zeiten?.arbeit)} Arbeit</small></span>
      ${pfeil}</a></div>`;

function treffer() {
  const liste = daten.rezepte.filter((r) => passt(r, suche, kategorie))
    .sort((a, b) => kurz(a).localeCompare(kurz(b), 'de'));
  if (!liste.length) return '<p class="leer">Nichts gefunden.</p>';
  return karussell(liste) + liste.map(rezeptKarte).join('');
}

const chip = (k) =>
  `<button type="button" class="chip" data-aktion="kategorie" data-key="${k || ''}" aria-pressed="${k === kategorie}">${k || 'Alle'}</button>`;

const suchfeld = () => `<label class="suchfeld">${lupe}<input type="search" data-eingabe="suche" `
  + `aria-label="Rezepte durchsuchen" placeholder="Titel oder Zutat" value="${esc(suche)}"></label>`;

export const uebersicht = {
  titel: () => 'Rezepte',
  zeichne: () => ({
    html: `<div class="seite">
      <h1>Rezepte</h1>
      ${suchfeld()}
      <div class="chips">${[null, ...KATEGORIEN].map(chip).join('')}</div>
      <div id="treffer" class="stapel">${treffer()}</div>
    </div>`,
    leiste: reiter('rezepte', planListe().length),
    danach: karussellStarten
  }),
  aktionen: {
    kategorie: (el) => { kategorie = el.dataset.key || null; return true; }
  },
  eingaben: {
    suche: (el) => {
      suche = el.value;
      document.getElementById('treffer').innerHTML = treffer();
      karussellStarten();
    }
  }
};
