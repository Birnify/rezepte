// Das ganze Rezept zum Lesen: was einen erwartet, dann alle Teile mit ihren Schritten (konzept-ganzes-rezept.md, V-G2 bis V-G7).
// Ein zweiter Kochmodus ist es nicht: keine Haken, keine Timer, kein Fortschritt.
import { esc, fett, kurz, anzahl, grossAnfang, portionenText } from '../helfer.js';
import { rezept, baustein, faktor, erledigt, portionen } from '../modell/rezepte.js';
import { ablauf, geraete, nebenbei, notizenVon, schrittZahl } from '../modell/ganzesrezept.js';
import { topfHinweis } from '../modell/topf.js';
import { lagerZeile } from '../modell/schrittangaben.js';
import { zutatAngabe } from '../modell/beugung.js';
import { vonMir } from '../modell/vonmir.js';
import { adresse } from '../adressen.js';
import { punkt, pfeil, zutatZeile } from '../ui/bausteine.js';
import { stern } from '../ui/icons.js';
import { breit } from '../ui/lage.js';
import { beobachteHaftende } from '../ui/haftend.js';
import { zurueckZeile, teilenKnopf } from '../ui/leisten.js';
import { rezeptAktionsreihe, rezeptAktionen } from './teile/rezeptleiste.js';
import { terminBlatt, blattEingaben } from './teile/terminblatt.js';
import { zutatenKarte } from './teile/allezutaten.js';
import { arbeitGanz, zeitenReihe, umbruch } from './teile/zeitangabe.js';
import { schrittListe } from './teile/schrittzeile.js';

/** Teile, deren Zutaten aufgeklappt sind. Bleibt beim Weg zur Teilseite und zurück stehen, nicht über das Rezept hinaus. */
const offen = new Set();
let offenFuer = null;

const kopfId = (b) => `teil-${b.id}`;

const kopf = (r) => `<div class="kopftext"><h1>${esc(kurz(r))}</h1><p class="neben">Ganzes Rezept · ${portionenText(portionen(r))} · ${anzahl(schrittZahl(r), 'Schritt', 'Schritte')}</p></div>
      <div class="zeiten">${zeitenReihe(r)}</div>`;

// ---------- Was dich erwartet ----------

const sterne = (n) => `<span class="sterne" role="img" aria-label="${n} von 5 Sternen">${[1, 2, 3, 4, 5].map((i) => `<span class="stern${i <= n ? ' voll' : ''}">${stern}</span>`).join('')}</span>`;

const infoZeile = (titel, text, rechts = '') => `<div class="zeile info"><div class="zeile-text"><div class="notizkopf"><b>${titel}</b>${rechts}</div>${text ? `<span class="notiztext">${esc(text)}</span>` : ''}</div></div>`;

/** Die eigene Notiz und die Sterne, nur zum Lesen; geändert werden sie auf der Rezeptseite. */
function meineNotiz(r) {
  const { sterne: n, notiz } = vonMir(r);
  return n || notiz ? infoZeile(notiz ? 'Meine Notiz' : 'Meine Bewertung', notiz, n ? sterne(n) : '') : '';
}

const ablaufZeile = ({ b, gekauft, zeit, ruhen }) => `<button type="button" class="zeile sprungzeile" data-aktion="zumTeil" data-key="${esc(b.id)}">${punkt(b, 32, '')}`
  + `<span class="zeile-text"><b>${esc(b.name)}</b><small>${umbruch([gekauft && 'wird zugekauft', ...arbeitGanz(zeit), ruhen].filter(Boolean))}</small></span></button>`;

const ablaufKarte = (tage) => `<div class="karte ablauf">${tage.map(({ wort, teile }) => `<p class="tagmarke">${grossAnfang(wort)}</p>${teile.map(ablaufZeile).join('')}`).join('')}</div>`;

/** Die Notiz zuerst, dann der Ablauf, dann die Geräte. Mit nur einem Teil gibt es nichts abzulaufen. */
function erwartet(r, tage) {
  const liste = geraete(r);
  // Reicht der Topf des Rezepts nicht, steht der Satz vom Portionsregler auch hier.
  const topf = topfHinweis(r);
  const [notiz, brauchst] = [meineNotiz(r), liste.length ? infoZeile('Du brauchst', grossAnfang(liste.join(', ')) + (topf ? `. ${topf}` : '')) : ''];
  const karte = (inhalt) => (inhalt ? `<div class="karte">${inhalt}</div>` : '');
  const inhalt = r.bausteine.length > 1 ? karte(notiz) + ablaufKarte(tage) + karte(brauchst) : karte(notiz + brauchst);
  return inhalt ? `<section class="stapel"><h2>Was dich erwartet</h2>${inhalt}</section>` : '';
}

// ---------- Die Teile ----------

function zutaten(r, b) {
  if (!b.zutaten.length) return '';
  const auf = offen.has(b.id);
  const zeilen = auf ? `<ul role="list" aria-label="Zutaten, ${esc(b.name)}">${b.zutaten.map((x) => zutatZeile({ ...zutatAngabe(x, faktor(r)), art: 'li' })).join('')}</ul>` : '';
  return `<div class="karte"><button type="button" class="zeile aufklappen" data-aktion="zutaten" data-key="${esc(b.id)}" aria-expanded="${auf}" aria-label="${esc(b.name)}: Zutaten, ${b.zutaten.length}">`
    + `<b class="zeile-text">Zutaten · ${b.zutaten.length}</b>${pfeil}</button>${zeilen}</div>`;
}

/** Wo der Teil steht, bis er dran ist; ohne Lagerort, was der Plan über seine Zeit sagt. */
function lagerung(b) {
  const zeile = lagerZeile(b) ?? (b.vorab?.hinweis && grossAnfang(b.vorab.hinweis));
  return zeile ? `<p class="lager">${fett(zeile)}</p>` : '';
}

const inhalt = (r, b) => `${lagerung(b)}${zutaten(r, b)}${schrittListe(r, b, { klasse: 'karte', nebenbei: (s) => nebenbei(r, b, s) })}`;

function teilKopf(r, { b, gekauft, zeit }) {
  const angaben = [gekauft && 'wird zugekauft', ...arbeitGanz(zeit), b.merkmale?.includes('einfrierbar') && 'einfrierbar', erledigt(r, b) && 'erledigt'];
  return `<a class="teilkopf" href="${esc(adresse.baustein(r.id, b.id))}">${punkt(b)}<div class="zeile-text"><h3 id="${esc(kopfId(b))}" tabindex="-1">${esc(b.name)}</h3>`
    + `<small>${umbruch(angaben)}</small></div>${pfeil}</a>`;
}

const teil = (r, x) => `<section class="teil" aria-labelledby="${esc(kopfId(x.b))}">${teilKopf(r, x)}${inhalt(r, x.b)}</section>`;

const teile = (r, tage) => (r.bausteine.length > 1
  ? tage.map(({ wort, teile: liste }) => `<h2 class="vorlauftag">${grossAnfang(wort)}</h2>${liste.map((x) => teil(r, x)).join('')}`).join('')
  : `<section class="stapel"><h2>Zutaten und Schritte</h2>${inhalt(r, r.bausteine[0])}</section>`);

function notizen(r) {
  const { notizen: liste, nachweise } = notizenVon(r);
  if (!liste.length && !nachweise.length) return '';
  const karte = liste.length ? `<h2>Notizen</h2><div class="karte">${liste.map((n) => `<p class="zeile notiz">${esc(n)}</p>`).join('')}</div>` : '';
  return `<section class="stapel">${karte}${nachweise.map((n) => `<p class="lager nachweis">${esc(n)}</p>`).join('')}</section>`;
}

/** Rollt zum Teil und setzt den Fokus auf seine Überschrift. Kein Verweis: Die Adresse gehört dem Router. */
function zumTeil({ dataset }) {
  const ueberschrift = document.getElementById(kopfId({ id: dataset.key }));
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  ueberschrift?.closest('.teil').scrollIntoView({ block: 'start', behavior: ruhig ? 'auto' : 'smooth' });
  ueberschrift?.focus({ preventScroll: true });
  return false;
}

export const ganzesRezept = {
  titel: () => 'Ganzes Rezept',
  betreten(id) {
    if (offenFuer !== id) { offenFuer = id; offen.clear(); }
  },
  zeichne(id) {
    const r = rezept(id);
    const tage = ablauf(r);
    const vorn = `${kopf(r)}${erwartet(r, tage)}`;
    const hinten = `${teile(r, tage)}${notizen(r)}`;
    return {
      html: `${zurueckZeile(adresse.rezept(r.id), teilenKnopf('Rezept'))}
      <div class="seite eng ganzseite" data-lage>${breit()
        ? `<div class="zweispalter"><div class="spaltenteil">${vorn}${zutatenKarte(r)}</div><div class="spaltenteil">${hinten}</div></div>`
        : `${vorn}${hinten}`}</div>`,
      leiste: { reiter: true, aktionen: rezeptAktionsreihe(r) },
      blatt: terminBlatt(),
      danach: beobachteHaftende,
      aktionen: {
        ...rezeptAktionen(r),
        zumTeil,
        zutaten: ({ dataset: { key } }) => {
          if (!baustein(r, key)) return false;
          if (!offen.delete(key)) offen.add(key);
          return true;
        }
      }
    };
  },
  eingaben: blattEingaben
};
