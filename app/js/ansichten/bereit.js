// Bereitstellen: alle Zutaten der Bausteine, die gleich gekocht werden, zum Abhaken.
import { woher } from '../kern/router.js';
import { adresse } from '../adressen.js';
import { esc, mengeText, zutatMenge, tagKurz } from '../helfer.js';
import { rezept, faktor, tageText } from '../modell/rezepte.js';
import { kochAuswahl, listenText, merkeStartort } from '../modell/kochen.js';
import { bereitHaken, setzeBereit, bereitStand, geraeteFuer, schonErledigt } from '../modell/bereit.js';
import { punkt, hakenZeile } from '../ui/bausteine.js';
import { schliessen, elternSeite } from './teile/schliessen.js';
import { nichtsZuTun } from './teile/erledigt.js';

function bausteinKarte(b, haken, f) {
  const zeilen = b.zutaten.map((x, i) => hakenZeile({
    aktion: 'bereit', key: `${b.id}:${i}`, an: haken[`${b.id}:${i}`],
    name: x.name, unter: x.vorbereitung, rechts: mengeText(zutatMenge(x, f), x.einheit)
  }));
  return `<div class="karte"><div class="titelzeile karten-titel">${punkt(b)}<h2>${esc(b.name)}</h2></div>
          ${zeilen.join('')}</div>`;
}

function stand(r, auswahl) {
  const { fuer, vorlauf, fertig, gesamt } = bereitStand(r, auswahl);
  const tag = fuer === 'heute' ? 'Heute: ' : fuer ? `Für ${tagKurz(fuer)}: ` : '';
  const wann = vorlauf != null ? tageText(vorlauf) : `${auswahl.bausteine.length} Teile`;
  return `<p class="neben">${tag}${wann} · ${fertig} von ${gesamt} bereit</p>`;
}

function schonFertig(r) {
  const namen = schonErledigt(r);
  return namen.length ? `<p>Erledigt: ${esc(namen.join(', '))}</p>` : '';
}

function inhalt(r, auswahl) {
  const { bausteine } = auswahl;
  if (!bausteine.length) return `${nichtsZuTun(r, auswahl.naechster)}${schonFertig(r)}`;
  const f = faktor(r);
  const haken = bereitHaken(r);
  const geraete = geraeteFuer(r, bausteine);
  return `${stand(r, auswahl)}
        ${schonFertig(r)}
        ${bausteine.map((b) => bausteinKarte(b, haken, f)).join('')}
        ${geraete.length ? `<p><b>Geräte:</b> ${esc(geraete.join(', '))}</p>` : ''}`;
}

/** Der Kochmodus nimmt den Platz von Bereitstellen ein: beides zusammen ist ein Schritt zurück. */
function leiste(r, bausteine) {
  if (!bausteine.length) return null;
  const href = adresse.kochen(r.id, listenText(bausteine));
  return { aktionen: [{ text: 'Los geht\'s', symbol: 'kochen', href, ersetzen: true, haupt: true }] };
}

export const bereit = {
  titel: () => 'Bereitstellen',
  betreten(id, liste) {
    const r = rezept(id);
    const { bausteine } = kochAuswahl(r, liste);
    if (bausteine.length) merkeStartort(r, bausteine, woher());
  },
  zeichne(id, liste) {
    const r = rezept(id);
    const auswahl = kochAuswahl(r, liste);
    const { bausteine, genannt } = auswahl;
    const eltern = elternSeite(r, genannt ? bausteine : []);
    const titel = genannt && bausteine.length === 1 ? bausteine[0].name : 'Bereitstellen';
    return {
      html: `<div class="titelzeile oben">${schliessen(eltern)}<h1>${esc(titel)}</h1></div>
      <div class="seite eng">
        ${inhalt(r, auswahl)}
      </div>`,
      leiste: leiste(r, bausteine),
      aktionen: {
        bereit: (el) => { setzeBereit(r, el.dataset.key, el.checked); return true; }
      }
    };
  }
};
