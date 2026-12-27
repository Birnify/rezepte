// Bereitstellen: die Teile wählen, die jetzt gekocht werden, und ihre Zutaten abhaken.
import { woher, ersetze } from '../kern/router.js';
import { adresse } from '../adressen.js';
import { esc, kurz, dauer, mengeText, zutatMenge, tagKurz, tagPlus, heute } from '../helfer.js';
import { rezept, faktor, arbeitVon } from '../modell/rezepte.js';
import { kochAuswahl, oeffneVorgang, merkeStartort } from '../modell/kochen.js';
import { folgeDauer } from '../modell/kochfolge.js';
import {
  bereitHaken, setzeBereit, bereitStand, bereitZaehler, fuerWann, teileZurWahl, geraeteFuer, geraetSchluessel, portionenHinweis, schonErledigt
} from '../modell/bereit.js';
import { wachhalten, wachBeenden } from '../dienste/wach.js';
import { punkt, hakenZeile, teilHakenZeile } from '../ui/bausteine.js';
import { restAngabe } from './teile/kochteile.js';
import { schliessen, elternSeite } from './teile/schliessen.js';
import { nichtsZuTun } from './teile/erledigt.js';

let gewaehlt = null; // IDs der gewählten Teile; null: die Vorauswahl gilt
let von = null; // von wo aus Bereitstellen geöffnet wurde

const istGewaehlt = (teil) => (gewaehlt ? gewaehlt.has(teil.b.id) : teil.vorgewaehlt);

function unterzeile({ b, erledigt, tag }) {
  if (erledigt) return `erledigt${b.vorab?.lagerung ? ` · ${b.vorab.lagerung}` : ''}`;
  if (tag) return `${tag === tagPlus(heute(), 1) ? 'morgen' : tagKurz(tag)} geplant`;
  return `${dauer(arbeitVon(b))} Arbeit`;
}

const abschnitt = (titel, rechts, klasse = '') => `<div class="abschnitt bereitabschnitt ${klasse}"><h2>${titel}</h2><span>${rechts}</span></div>`;

/** Wie lange die Folge der gewählten Teile dauert; bei einem einzigen Teil wechselt nichts. */
function dauerZeile(r, bausteine) {
  const rest = folgeDauer(r, bausteine);
  if (!rest) return '';
  const wie = bausteine.length > 1 ? 'Im Wechsel ca.' : 'Ca.';
  return `<p class="folgedauer"><b>${wie} ${dauer(rest.minuten)}</b><span>${restAngabe(rest).fertig}</span></p>`;
}

function teileWahl(r, teile, bausteine) {
  const zeilen = teile.map((t) => teilHakenZeile({ aktion: 'teil', key: t.b.id, an: istGewaehlt(t), b: t.b, unter: unterzeile(t) }));
  return `<div class="bereitteile">${abschnitt('Teile', `${bausteine.length} gewählt`)}
        <div class="karte">${zeilen.join('')}</div>${dauerZeile(r, bausteine)}</div>`;
}

function bausteinKarte(b, haken, f) {
  const zeilen = b.zutaten.map((x, i) => hakenZeile({
    aktion: 'bereit', key: `${b.id}:${i}`, an: haken[`${b.id}:${i}`],
    name: x.name, unter: x.vorbereitung, rechts: mengeText(zutatMenge(x, f), x.einheit)
  }));
  return `<div class="karte bereitgruppe"><div class="titelzeile karten-titel">${punkt(b)}<h3>${esc(b.name)}</h3>`
    + `<span class="bereitminuten nur-tablet">${dauer(arbeitVon(b))}</span></div>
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

function zutatenTeil(r, bausteine) {
  if (!bausteine.length) return '';
  const haken = bereitHaken(r);
  const geraete = geraeteTeile(geraeteFuer(r, bausteine), haken);
  const { fertig, gesamt } = bereitStand(r, bausteine);
  return `<div class="bereitzutaten">${abschnitt('Zutaten', `${fertig} von ${gesamt} bereit`, 'nur-telefon')}
        <div class="bereitgruppen">${bausteine.map((b) => bausteinKarte(b, haken, faktor(r))).join('')}${geraete.gruppe}</div>
        ${geraete.satz}</div>`;
}

function schonFertig(r) {
  const namen = schonErledigt(r);
  return namen.length ? `<p>Erledigt: ${esc(namen.join(', '))}</p>` : '';
}

/** Kopf: Gericht und Tag unter dem Titel, am Tablet dazu der Zähler. */
function kopf(r, fuer, bausteine, eltern) {
  const tag = fuer === 'heute' ? ' · heute' : fuer ? ` · für ${tagKurz(fuer)}` : '';
  const portionen = portionenHinweis(r);
  const { fertig, gesamt } = bereitZaehler(r, bausteine);
  return `<div class="titelzeile oben bereitkopf">${schliessen(eltern)}
        <div class="bereittitel"><h1>Bereitstellen</h1>
          <p class="neben bereitrezept">${esc(kurz(r))}${tag}</p>
          ${portionen ? `<p class="neben bereitportionen">${portionen}</p>` : ''}</div>
        ${bausteine.length ? `<span class="bereitzaehler nur-tablet">${fertig} von ${gesamt}</span>` : ''}</div>`;
}

/** Der Kochmodus nimmt den Platz von Bereitstellen ein: beides zusammen ist ein Schritt zurück. */
function losGehts(r, bausteine) {
  merkeStartort(r, bausteine, von);
  ersetze(adresse.kochen(oeffneVorgang(r, bausteine)));
  return false;
}

export const bereit = {
  titel: () => 'Bereitstellen',
  betreten() {
    gewaehlt = null;
    von = woher();
    wachhalten();
  },
  verlassen: wachBeenden,
  zeichne(id, liste) {
    const r = rezept(id);
    const auswahl = kochAuswahl(r, liste);
    const eltern = elternSeite(r, auswahl.genannt ? auswahl.bausteine : []);
    // Nichts vorgesehen: das sagen und den nächsten Tag anbieten.
    const nichts = !auswahl.bausteine.length;
    const teile = nichts ? [] : teileZurWahl(r, auswahl);
    const bausteine = teile.filter(istGewaehlt).map((t) => t.b);
    const inhalt = nichts ? `${nichtsZuTun(r, auswahl.naechster)}${schonFertig(r)}` : teileWahl(r, teile, bausteine) + zutatenTeil(r, bausteine);
    return {
      html: `${kopf(r, nichts ? null : fuerWann(r, auswahl), bausteine, eltern)}
      <div class="seite eng bereitseite${nichts ? '' : ' zweispaltig'}">${inhalt}</div>`,
      leiste: nichts ? null : { aktionen: [{ text: 'Los geht\'s', symbol: 'kochen', aktion: 'losGehts', aus: !bausteine.length, haupt: true }] },
      aktionen: {
        bereit: (el) => { setzeBereit(r, el.dataset.key, el.checked); return true; },
        teil: (el) => {
          gewaehlt = new Set(bausteine.map((b) => b.id));
          if (el.checked) gewaehlt.add(el.dataset.key); else gewaehlt.delete(el.dataset.key);
          return true;
        },
        losGehts: () => losGehts(r, bausteine)
      }
    };
  }
};
