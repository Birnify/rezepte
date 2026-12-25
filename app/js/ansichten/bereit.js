// Bereitstellen: alle Zutaten der Bausteine, die gleich gekocht werden, zum Abhaken.
import { z, speichern } from '../kern/zustand.js';
import { esc, mengeText, zutatMenge, tagKurz, heute } from '../helfer.js';
import { rezept, faktor, erledigt, tageText } from '../modell/rezepte.js';
import { terminFuer, tagVon } from '../modell/plan.js';
import { kochAuswahl, listenText, bereitSchluessel, geraeteFuer } from '../modell/kochen.js';
import { punkt, hakenZeile } from '../ui/bausteine.js';
import { band } from '../ui/leisten.js';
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

/** Für welchen Tag: ohne genannte Liste heute; bei einer Liste ihr gemeinsamer Plantag, falls er nicht heute ist. */
function fuerWann(r, bausteine, genannt) {
  if (!genannt) return 'Heute: ';
  const t = terminFuer(r);
  const tage = t ? [...new Set(bausteine.map((b) => tagVon(t, b)))] : [];
  return tage.length === 1 && tage[0] > heute() ? `Für ${tagKurz(tage[0])}: ` : '';
}

function stand(r, { bausteine, genannt }, haken) {
  const zeilen = bereitSchluessel(bausteine);
  const fertig = zeilen.filter((k) => haken[k]).length;
  const tage = [...new Set(bausteine.map((b) => b.vorab?.tage || 0))];
  const wann = tage.length === 1 ? tageText(tage[0]) : `${bausteine.length} Bausteine`;
  return `<p class="neben">${fuerWann(r, bausteine, genannt)}${wann} · ${fertig} von ${zeilen.length} bereit</p>`;
}

/** Was schon abgehakt ist, mit Lagerort. */
function schonFertig(r) {
  const namen = r.bausteine.filter((b) => erledigt(r, b))
    .map((b) => (b.vorab?.lagerung ? `${b.name} (${b.vorab.lagerung})` : b.name));
  return namen.length ? `<p>Fertig: ${esc(namen.join(', '))}</p>` : '';
}

function inhalt(r, auswahl, haken) {
  const { bausteine } = auswahl;
  if (!bausteine.length) return `${nichtsZuTun(r, auswahl.naechster)}${schonFertig(r)}`;
  const f = faktor(r);
  const geraete = geraeteFuer(r, bausteine);
  return `${stand(r, auswahl, haken)}
        ${schonFertig(r)}
        ${bausteine.map((b) => bausteinKarte(b, haken, f)).join('')}
        ${geraete.length ? `<p><b>Geräte:</b> ${esc(geraete.join(', '))}</p>` : ''}`;
}

function leiste(r, bausteine, eltern) {
  const zurueck = { text: 'Zurück', symbol: 'zurueck', href: eltern, aktion: 'herkunft' };
  // Der Kochmodus nimmt den Platz von Bereitstellen ein: beides zusammen ist ein Schritt zurück.
  const kochen = { text: 'Kochen', symbol: 'kochen', href: `#/kochen/${r.id}/${listenText(bausteine)}`, ersetzen: true, haupt: true };
  return band(bausteine.length ? [zurueck, kochen] : [zurueck]);
}

export const bereit = {
  titel: () => 'Bereitstellen',
  zeichne(id, liste) {
    const r = rezept(id);
    const auswahl = kochAuswahl(r, liste);
    const { bausteine, genannt } = auswahl;
    const haken = (z.bereit[r.id] ||= {});
    const eltern = elternSeite(r, genannt ? bausteine : []);
    const titel = genannt && bausteine.length === 1 ? bausteine[0].name : 'Bereitstellen';
    return {
      html: `<div class="titelzeile oben">${schliessen(eltern)}<h1>${esc(titel)}</h1></div>
      <div class="seite eng">
        ${inhalt(r, auswahl, haken)}
      </div>`,
      leiste: leiste(r, bausteine, eltern),
      aktionen: {
        bereit: (el) => { haken[el.dataset.key] = el.checked; speichern(); return true; }
      }
    };
  }
};
