// Ein Baustein: Zutaten oder Schritte, Portionen.
import { speichern } from '../kern/zustand.js';
import { esc, fett, portionenText } from '../helfer.js';
import { rezept, baustein, portionen, faktor, naechstePortionen, setzePortionen } from '../modell/rezepte.js';
import { punkt, zutatZeile, mengenHinweis } from '../ui/bausteine.js';
import { zurueckZeile } from '../ui/leisten.js';
import { merkeRollstand, stelleRollstandHer } from '../ui/rollstand.js';
import { rezeptAktionsreihe, rezeptAktionen, rezeptBlatt } from './teile/rezeptleiste.js';
import { blattEingaben } from './teile/terminblatt.js';

// Bleibt beim Wechsel zwischen den Bausteinen eines Rezepts stehen, nicht darüber hinaus.
let reiterBaustein = 'zutaten';
let reiterRezept = null;

function umschalter(b) {
  const knoepfe = [['zutaten', `Zutaten ${b.zutaten.length}`], ['schritte', `Schritte ${b.schritte.length}`]]
    .map(([k, t]) => `<button type="button" data-aktion="reiter" data-key="${k}" aria-pressed="${k === reiterBaustein}">${t}</button>`);
  return `<div class="umschalter">${knoepfe.join('')}</div>`;
}

const portionenWahl = (n) => `<div class="portionen"><b>${portionenText(n)}</b>
            <button type="button" class="rund" data-aktion="portion" data-key="-1" aria-label="Eine Portion weniger">−</button>
            <button type="button" class="rund" data-aktion="portion" data-key="1" aria-label="Eine Portion mehr">+</button></div>`;

const schrittZeile = (s, i) => `<div class="zeile schritt"><span class="nr">${i + 1}</span><span class="zeile-text" lang="de">`
  + `<span>${fett(s.text)}</span>${s.hinweis ? `<small>${esc(s.hinweis)}</small>` : ''}</span></div>`;

function inhalt(r, b) {
  const f = faktor(r);
  if (reiterBaustein === 'zutaten') return b.zutaten.map((x) => zutatZeile(x, f)).join('');
  return mengenHinweis(r, f, 'zeile neben') + b.schritte.map(schrittZeile).join('');
}

export const bausteinSeite = {
  titel: (rid, bid) => baustein(rezept(rid), bid).name,
  zeichne(rid, bid) {
    merkeRollstand();
    const r = rezept(rid);
    const b = baustein(r, bid);
    if (reiterRezept !== rid) { reiterRezept = rid; reiterBaustein = 'zutaten'; }
    const unter = [b.vorab?.text, b.vorab?.lagerung, ...(b.merkmale || [])].filter(Boolean).join(' · ');
    return {
      html: `${zurueckZeile(`#/rezept/${r.id}`)}
      <div class="seite eng">
        <div class="titelzeile">${punkt(b, 56)}<div><h1>${esc(b.name)}</h1><span class="neben">${esc(unter)}</span></div></div>
        ${umschalter(b)}
        <div class="karte">
          ${portionenWahl(portionen(r))}
          ${inhalt(r, b)}
        </div>
      </div>`,
      leiste: { reiter: true, aktionen: rezeptAktionsreihe(r, b.id) },
      blatt: rezeptBlatt(),
      danach: stelleRollstandHer,
      aktionen: {
        ...rezeptAktionen(r),
        reiter: (el) => { reiterBaustein = el.dataset.key; return true; },
        portion: (el) => {
          setzePortionen(r, naechstePortionen(r, Number(el.dataset.key)));
          speichern();
          return true;
        }
      }
    };
  },
  eingaben: blattEingaben
};
