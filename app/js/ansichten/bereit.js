// Bereitstellen: alle Zutaten der Bausteine, die gleich gekocht werden, zum Abhaken.
import { woher } from '../kern/router.js';
import { adresse } from '../adressen.js';
import { esc, kurz, mengeText, zutatMenge, tagKurz } from '../helfer.js';
import { rezept, faktor, tageText, arbeitVon } from '../modell/rezepte.js';
import { kochAuswahl, listenText, merkeStartort } from '../modell/kochen.js';
import {
  bereitHaken, setzeBereit, bereitStand, bereitZaehler, geraeteFuer, geraetSchluessel, portionenHinweis, schonErledigt
} from '../modell/bereit.js';
import { punkt, hakenZeile } from '../ui/bausteine.js';
import { schliessen, elternSeite } from './teile/schliessen.js';
import { nichtsZuTun } from './teile/erledigt.js';

function bausteinKarte(b, haken, f) {
  const zeilen = b.zutaten.map((x, i) => hakenZeile({
    aktion: 'bereit', key: `${b.id}:${i}`, an: haken[`${b.id}:${i}`],
    name: x.name, unter: x.vorbereitung, rechts: mengeText(zutatMenge(x, f), x.einheit)
  }));
  return `<div class="karte bereitgruppe"><div class="titelzeile karten-titel">${punkt(b)}<h2>${esc(b.name)}</h2>`
    + `<span class="bereitminuten nur-tablet">${arbeitVon(b)} Min.</span></div>
          <div class="gruppenzeilen">${zeilen.join('')}</div></div>`;
}

/** Am Telefon eine Zeile Text, am Tablet eine Gruppe zum Abhaken; app.css zeigt je eines. */
function geraeteTeile(geraete, haken) {
  if (!geraete.length) return { satz: '', gruppe: '' };
  const zeilen = geraete.map((name) => hakenZeile({
    aktion: 'bereit', key: geraetSchluessel(name), an: haken[geraetSchluessel(name)], name
  }));
  return {
    satz: `<p class="nur-telefon"><b>Geräte:</b> ${esc(geraete.join(', '))}</p>`,
    gruppe: `<div class="karte bereitgruppe geraetegruppe nur-tablet"><div class="titelzeile karten-titel">`
      + `<h2>Geschirr und Geräte</h2></div><div class="gruppenzeilen">${zeilen.join('')}</div></div>`
  };
}

function stand(r, auswahl) {
  const { fuer, vorlauf, fertig, gesamt } = bereitStand(r, auswahl);
  const tag = fuer === 'heute' ? 'Heute: ' : fuer ? `Für ${tagKurz(fuer)}: ` : '';
  const wann = vorlauf != null ? tageText(vorlauf) : `${auswahl.bausteine.length} Teile`;
  return `<p class="neben nur-telefon">${tag}${wann} · ${fertig} von ${gesamt} bereit</p>`;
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
  const geraete = geraeteTeile(geraeteFuer(r, bausteine), haken);
  return `${stand(r, auswahl)}
        ${schonFertig(r)}
        <div class="bereitgruppen">${bausteine.map((b) => bausteinKarte(b, haken, f)).join('')}${geraete.gruppe}</div>
        ${geraete.satz}`;
}

/** Kopf: am Telefon der Titel, am Tablet dazu Gericht und Zähler. Die Portionszeile steht überall. */
function kopf(r, auswahl, titel, eltern) {
  const { bausteine } = auswahl;
  const { fuer } = bereitStand(r, auswahl);
  // Den Plantag nennt am Telefon die Standzeile; am Tablet gibt es sie nicht.
  const fuerTag = bausteine.length && fuer && fuer !== 'heute' ? ` · für ${tagKurz(fuer)}` : '';
  const portionen = portionenHinweis(r);
  const ueberschrift = titel === 'Bereitstellen' ? titel
    : `<span class="nur-telefon">${esc(titel)}</span><span class="nur-tablet">Bereitstellen</span>`;
  const { fertig, gesamt } = bereitZaehler(r, bausteine);
  return `<div class="titelzeile oben bereitkopf">${schliessen(eltern)}
        <div class="bereittitel"><h1>${ueberschrift}</h1>
          <p class="bereitrezept nur-tablet">${esc(kurz(r))}${fuerTag}</p>
          ${portionen ? `<p class="neben bereitportionen">${portionen}</p>` : ''}</div>
        ${bausteine.length ? `<span class="bereitzaehler nur-tablet">${fertig} von ${gesamt}</span>` : ''}</div>`;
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
      html: `${kopf(r, auswahl, titel, eltern)}
      <div class="seite eng bereitseite">
        ${inhalt(r, auswahl)}
      </div>`,
      leiste: leiste(r, bausteine),
      aktionen: {
        bereit: (el) => { setzeBereit(r, el.dataset.key, el.checked); return true; }
      }
    };
  }
};
