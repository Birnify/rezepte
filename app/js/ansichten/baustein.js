// Ein Baustein: Zutaten oder Schritte, mit den Mengen für die eingestellten Portionen.
import { esc, fett, kurz, heute, tagDatum, anzahl } from '../helfer.js';
import { rezept, baustein, faktor, erledigt } from '../modell/rezepte.js';
import { planEintrag, tagVon, geplant } from '../modell/plan.js';
import { wartet } from '../modell/lebenslauf.js';
import { schrittSatz, hinweisZeile, fertigZeile } from '../modell/schrittangaben.js';
import { adresse } from '../adressen.js';
import { zutatAngabe } from '../modell/beugung.js';
import { punkt, zutatZeile } from '../ui/bausteine.js';
import { breit } from '../ui/lage.js';
import { zurueckZeile, teilenKnopf } from '../ui/leisten.js';
import { merkeRollstand, stelleRollstandHer } from '../ui/rollstand.js';
import { teilAktionsreihe, rezeptAktionen } from './teile/rezeptleiste.js';
import { hakeTeilAb, wartetUnter } from './teile/teilstand.js';
import { teilHaken } from './teile/planteil.js';
import { teilArbeit } from './teile/zeitangabe.js';
import { portionenZeile } from './teile/portionswahl.js';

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

/** Ist das Gericht im Plan: wann der Teil dran ist, mit dem Haken (V-C23 bis V-C25). */
function planZeile(r, b) {
  const e = planEintrag(r);
  if (!e || !geplant(r).includes(b)) return '';
  const stand = { fertig: erledigt(r, b), wartet: wartet(r, b), aktion: 'teilAbhaken', key: b.id };
  const tag = e.datum && tagVon(e, b);
  const satz = stand.fertig ? 'erledigt' : !tag ? 'im Plan, ohne Termin'
    : tag === heute() ? 'Heute dran' : `${tag < heute() ? 'überfällig seit' : 'geplant für'} ${tagDatum(tag)}`;
  return `<div class="karte"><div class="zeile planteil planstand"><div class="zeile-text">${stand.wartet ? wartetUnter(r, b) : `<b>${satz}</b>`}`
    + `<small>${esc(kurz(r))}${tag ? ` · Essen ${tagDatum(e.datum)}` : ''}</small></div>${teilHaken(r, b, stand)}</div></div>`;
}

const zutaten = (r, b) => b.zutaten.map((x) => zutatZeile(zutatAngabe(x, faktor(r)))).join('');
const schritte = (r, b) => b.schritte.map((s, i) => schrittZeile(r, b, s, i)).join('');

const eineSpalte = (r, b) => `${planZeile(r, b)}
        ${umschalter(b)}
        <div class="karte">
          ${portionenZeile(r)}
          ${gezeigt === 'zutaten' ? zutaten(r, b) : schritte(r, b)}
        </div>`;

const kartenkopf = (titel, zahl) => `<div class="kartenkopf"><h2>${titel}</h2><small>${zahl}</small></div>`;
/** Am Tablet stehen Zutaten und Schritte nebeneinander (V-D26, V-D33). */
const zweiSpalten = (r, b) => `<div class="zweispalter">
          <div class="spaltenteil">${planZeile(r, b)}<div class="karte">${kartenkopf('Zutaten', anzahl(b.zutaten.length, 'Zutat', 'Zutaten'))}${portionenZeile(r)}${zutaten(r, b)}</div></div>
          <div class="spaltenteil"><div class="karte">${kartenkopf('Schritte', anzahl(b.schritte.length, 'Schritt', 'Schritte'))}${schritte(r, b)}</div></div>
        </div>`;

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
      <div class="seite eng teilseite" data-lage>
        <div class="titelzeile">${punkt(b, 56)}<div class="spalte"><h1>${esc(b.name)}</h1><span class="neben">${esc(unter)}</span><span class="neben">${teilArbeit(r, b)}</span></div></div>
        ${breit() ? zweiSpalten(r, b) : eineSpalte(r, b)}
      </div>`,
      leiste: { reiter: true, aktionen: teilAktionsreihe(r, b) },
      danach: stelleRollstandHer,
      aktionen: {
        ...rezeptAktionen(r, b),
        teilAbhaken: (el) => { hakeTeilAb(r, b.id, el.checked); return true; },
        umschalten: (el) => { gezeigt = el.dataset.key; return true; }
      }
    };
  }
};
