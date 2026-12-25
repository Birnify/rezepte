// Ein Baustein: Zutaten oder Schritte, Portionen.
import { speichern } from '../kern/zustand.js';
import { esc, fett, anzahl, kurz } from '../helfer.js';
import { rezept, baustein, portionen, faktor, naechstePortionen, setzePortionen } from '../modell/rezepte.js';
import { punkt, zutatZeile, mengenHinweis } from '../ui/bausteine.js';
import { zurueckKnopf } from '../ui/leisten.js';
import { kochBand, bandAktionen } from './teile/rezeptleiste.js';

// Bleibt beim Wechsel zwischen Bausteinen stehen.
let reiterBaustein = 'zutaten';

function umschalter(b) {
  const knoepfe = [['zutaten', `Zutaten ${b.zutaten.length}`], ['schritte', `Schritte ${b.schritte.length}`]]
    .map(([k, t]) => `<button type="button" data-aktion="reiter" data-key="${k}" aria-pressed="${k === reiterBaustein}">${t}</button>`);
  return `<div class="umschalter">${knoepfe.join('')}</div>`;
}

const portionenWahl = (n) => `<div class="portionen"><b>${anzahl(n, 'Portion', 'Portionen')}</b>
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
  zeichne(rid, bid) {
    const r = rezept(rid);
    const b = baustein(r, bid);
    const unter = [b.vorab?.text, b.vorab?.lagerung, ...(b.merkmale || [])].filter(Boolean).join(' · ');
    return {
      html: `<div class="kopfzeile">${zurueckKnopf(`#/rezept/${esc(r.id)}`)}<b>${esc(kurz(r))}</b></div>
      <div class="seite eng">
        <div class="titelzeile">${punkt(b, 56)}<div><h1>${esc(b.name)}</h1><span class="neben">${esc(unter)}</span></div></div>
        ${umschalter(b)}
        <div class="karte">
          ${portionenWahl(portionen(r))}
          ${inhalt(r, b)}
        </div>
      </div>`,
      leiste: kochBand(r),
      aktionen: {
        ...bandAktionen(r),
        reiter: (el) => { reiterBaustein = el.dataset.key; return true; },
        portion: (el) => {
          setzePortionen(r, naechstePortionen(r, Number(el.dataset.key)));
          speichern();
          return true;
        }
      }
    };
  }
};
