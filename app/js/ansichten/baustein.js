// Ein Baustein: Zutaten oder Schritte, mit den Mengen für die eingestellten Portionen.
import { esc, fett } from '../helfer.js';
import { rezept, baustein, faktor } from '../modell/rezepte.js';
import { schrittSatz, hinweisZeile, fertigZeile } from '../modell/schrittangaben.js';
import { adresse } from '../adressen.js';
import { zutatAngabe } from '../modell/beugung.js';
import { punkt, zutatZeile } from '../ui/bausteine.js';
import { zurueckZeile, teilenKnopf } from '../ui/leisten.js';
import { merkeRollstand, stelleRollstandHer } from '../ui/rollstand.js';
import { rezeptAktionsreihe, rezeptAktionen } from './teile/rezeptleiste.js';
import { portionenZeile } from './teile/portionswahl.js';
import { terminBlatt, blattEingaben } from './teile/terminblatt.js';

// Zutaten oder Schritte. Bleibt beim Wechsel zwischen den Bausteinen eines Rezepts stehen, nicht darüber hinaus.
let gezeigt = 'zutaten';
let gezeigtFuer = null;

function umschalter(b) {
  const knoepfe = [['zutaten', `Zutaten ${b.zutaten.length}`], ['schritte', `Schritte ${b.schritte.length}`]]
    .map(([k, t]) => `<button type="button" data-aktion="umschalten" data-key="${k}" aria-pressed="${k === gezeigt}">${t}</button>`);
  return `<div class="umschalter">${knoepfe.join('')}</div>`;
}

function schrittZeile(r, b, s, i) {
  const dazu = [hinweisZeile(r, b, s), fertigZeile(r, b, s)].filter(Boolean).map((x) => `<small>${fett(x)}</small>`).join('');
  return `<div class="zeile schritt"><span class="nr">${i + 1}</span><span class="zeile-text" lang="de"><span>${fett(schrittSatz(r, b, s))}</span>${dazu}</span></div>`;
}

function inhalt(r, b) {
  if (gezeigt === 'zutaten') return b.zutaten.map((x) => zutatZeile(zutatAngabe(x, faktor(r)))).join('');
  return b.schritte.map((s, i) => schrittZeile(r, b, s, i)).join('');
}

export const bausteinSeite = {
  titel: (rid, bid) => baustein(rezept(rid), bid).name,
  betreten(rid) {
    if (gezeigtFuer !== rid) { gezeigtFuer = rid; gezeigt = 'zutaten'; }
  },
  zeichne(rid, bid) {
    merkeRollstand();
    const r = rezept(rid);
    const b = baustein(r, bid);
    const unter = [b.vorab?.text, b.vorab?.lagerung, ...(b.merkmale || [])].filter(Boolean).join(' · ');
    return {
      html: `${zurueckZeile(adresse.rezept(r.id), teilenKnopf('Teil'))}
      <div class="seite eng">
        <div class="titelzeile">${punkt(b, 56)}<div><h1>${esc(b.name)}</h1><span class="neben">${esc(unter)}</span></div></div>
        ${umschalter(b)}
        <div class="karte">
          ${portionenZeile(r)}
          ${inhalt(r, b)}
        </div>
      </div>`,
      leiste: { reiter: true, aktionen: rezeptAktionsreihe(r, b.id) },
      blatt: terminBlatt(),
      danach: stelleRollstandHer,
      aktionen: {
        ...rezeptAktionen(r, b),
        umschalten: (el) => { gezeigt = el.dataset.key; return true; }
      }
    };
  },
  eingaben: blattEingaben
};
