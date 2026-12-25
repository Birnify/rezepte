// Bereitstellen: alle Zutaten der heute fälligen Bausteine zum Abhaken.
import { z, speichern } from '../kern/zustand.js';
import { esc, mengeText, zutatMenge } from '../helfer.js';
import { rezept, faktor, erledigt, tageText } from '../modell/rezepte.js';
import { faellig, bereitSchluessel, geraeteFuer } from '../modell/kochen.js';
import { punkt, hakenZeile } from '../ui/bausteine.js';
import { band } from '../ui/leisten.js';
import { schliessen } from './teile/schliessen.js';

function bausteinKarte(b, haken, f) {
  const zeilen = b.zutaten.map((x, i) => hakenZeile({
    aktion: 'bereit', key: `${b.id}:${i}`, an: haken[`${b.id}:${i}`],
    name: x.name, unter: x.vorbereitung, rechts: mengeText(zutatMenge(x, f), x.einheit)
  }));
  return `<div class="karte"><div class="titelzeile karten-titel">${punkt(b)}<h2>${esc(b.name)}</h2></div>
          ${zeilen.join('')}</div>`;
}

function stand(bausteine, haken) {
  if (!bausteine.length) return '<p>Alles erledigt.</p>';
  const zeilen = bereitSchluessel(bausteine);
  const fertig = zeilen.filter((k) => haken[k]).length;
  const tage = [...new Set(bausteine.map((b) => b.vorab?.tage || 0))];
  const wann = tage.length === 1 ? tageText(tage[0]) : `${bausteine.length} Bausteine`;
  return `<p class="neben">Heute: ${wann} · ${fertig} von ${zeilen.length} bereit</p>`;
}

/** Was schon abgehakt ist, mit Lagerort. */
function schonFertig(r) {
  const namen = r.bausteine.filter((b) => erledigt(r, b))
    .map((b) => (b.vorab?.lagerung ? `${b.name} (${b.vorab.lagerung})` : b.name));
  return namen.length ? `<p>Fertig: ${esc(namen.join(', '))}</p>` : '';
}

export const bereit = {
  zeichne(id) {
    const r = rezept(id);
    const bausteine = faellig(r);
    const haken = (z.bereit[r.id] ||= {});
    const f = faktor(r);
    const geraete = geraeteFuer(r, bausteine);
    return {
      html: `<div class="titelzeile oben">${schliessen(r)}<h1>Bereitstellen</h1></div>
      <div class="seite eng">
        ${stand(bausteine, haken)}
        ${schonFertig(r)}
        ${bausteine.map((b) => bausteinKarte(b, haken, f)).join('')}
        ${geraete.length ? `<p><b>Geräte:</b> ${esc(geraete.join(', '))}</p>` : ''}
      </div>`,
      leiste: band([
        { text: 'Zurück', symbol: 'zurueck', href: `#/rezept/${r.id}` },
        { text: 'Kochen', symbol: 'kochen', href: `#/kochen/${r.id}`, haupt: true }
      ]),
      aktionen: {
        bereit: (el) => { haken[el.dataset.key] = el.checked; speichern(); return true; }
      }
    };
  }
};
