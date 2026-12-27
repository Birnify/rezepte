// Bereitstellen: die Teile wählen, die jetzt gekocht werden, und ihre Zutaten abhaken.
import { woher, ersetze, verlasse } from '../kern/router.js';
import { adresse } from '../adressen.js';
import { esc, fett, kurz, dauer, tagKurz, tagPlus, heute } from '../helfer.js';
import { rezept, baustein, faktor, arbeitVon, portionenHinweis } from '../modell/rezepte.js';
import { kochAuswahl, kocheTeile, merkeStartort, wartetAufAngabe } from '../modell/kochen.js';
import { vorgang } from '../modell/vorgang.js';
import { folgeDauer, LAENGER } from '../modell/kochfolge.js';
import { laufAngabe } from '../modell/laufend.js';
import { erledigeWartenden, verlaengereWartenden } from '../modell/abschluss.js';
import { abgelaufen } from '../modell/timer.js';
import { zutatAngabe } from '../modell/beugung.js';
import { nachsehZeilen } from '../modell/schrittangaben.js';
import {
  bereitHaken, setzeBereit, bereitStand, bereitZaehler, fuerWann, teileZurWahl, geraeteFuer, geraetSchluessel, groessereMenge, schonErledigt, losText
} from '../modell/bereit.js';
import { punkt, hakenZeile, teilHakenZeile, warteZeile, timerUnter, restHtml } from '../ui/bausteine.js';
import { warnung } from '../ui/icons.js';
import { mitRueckgaengig } from '../ui/hinweis.js';
import { restAngabe } from './teile/kochteile.js';
import { schliessen, elternSeite } from './teile/schliessen.js';
import { nichtsZuTun } from './teile/erledigt.js';
import { wartetUnter } from './teile/teilstand.js';
import { tonhinweis } from './teile/tonhinweis.js';

let gewaehlt = null; // IDs der gewählten Teile; null: die Vorauswahl gilt
let von = null; // von wo aus Bereitstellen geöffnet wurde
const aufgeklappt = new Map(); // wartende Teile (`stufe` → offen); ohne Eintrag steht ein abgelaufener offen da

/** Begonnenes ist fest gewählt; ein wartender Teil lässt sich nicht wählen. */
const istGewaehlt = (teil) => !!teil.laeuft || (!teil.wartet && (gewaehlt ? gewaehlt.has(teil.b.id) : teil.vorgewaehlt));

function unterzeile(teil) {
  const { b, erledigt, tag, laeuft } = teil;
  if (laeuft?.timer) {
    const um = abgelaufen(laeuft.timer);
    return timerUnter(um ? 'läuft · Timer abgelaufen' : `läuft · <span class="nur-breit">Timer </span>noch ${restHtml(laeuft.timer.id)}`, um);
  }
  if (laeuft) return '<small>läuft</small>';
  if (erledigt) return `<small>erledigt${b.vorab?.lagerung ? ` · ${esc(b.vorab.lagerung)}` : ''}</small>`;
  if (teil.wartetAuf) return `<small>${esc(wartetAufAngabe(teil.wartetAuf))}</small>`;
  const geplant = tag && `${tag === tagPlus(heute(), 1) ? 'morgen' : tagKurz(tag)} geplant`;
  const arbeit = `${dauer(arbeitVon(b))} Arbeit`;
  return `<small>${!geplant ? arbeit : istGewaehlt(teil) ? `${arbeit} · ${geplant}` : geplant}</small>`;
}

/** Nachsehen: das Fertig-Zeichen und die Lagerzeile, „5 Min. länger" nach dem Ablauf und „Erledigt". */
function nachsehen(r, { b, wartet }) {
  const knopf = (aktion, inhalt) => `<button type="button" class="umriss" data-aktion="${aktion}" data-key="${esc(b.id)}">${inhalt}</button>`;
  const zeichen = nachsehZeilen(r, b, wartet.schritt);
  return `${zeichen.map((x) => `<p>${fett(x)}</p>`).join('')}<div class="warteknoepfe">`
    + `${abgelaufen(wartet.timer) ? knopf('wartetLaenger', `<span>Noch nicht fertig</span> <span>${LAENGER} Min. länger</span>`) : ''}`
    + `${knopf('wartetErledigt', wartet.fertig ? 'Erledigt' : 'Timer beenden')}</div>`;
}

/** Zugeklappt vor dem Ablauf gilt danach nicht mehr. */
const stufe = (id, um) => `${id}:${um}`;
const istOffen = ({ b, wartet }) => { const um = abgelaufen(wartet.timer); return aufgeklappt.get(stufe(b.id, um)) ?? um; };

function teilZeile(r, teil) {
  const { b, wartet, laeuft } = teil;
  if (!wartet) return teilHakenZeile({ aktion: 'teil', key: b.id, an: istGewaehlt(teil), b, unter: unterzeile(teil), fest: !!laeuft });
  return warteZeile({
    aktion: 'wartetAuf', key: b.id, b, unter: wartetUnter(r, b), zeit: abgelaufen(wartet.timer) ? wartet.timer.id : null,
    offen: istOffen(teil), inhalt: nachsehen(r, teil)
  });
}

/** Das Gericht wird schon gekocht (oder ist liegen geblieben): wo es steht, und „Verwerfen". */
const laufKarte = ({ id, titel, stelle, verwerfen }) => `<div class="karte laufkarte"><div class="laufort"><b>${esc(titel)}</b><small>${esc(stelle)}</small></div>
        <button type="button" class="umriss" data-aktion="verwerfen" data-key="${esc(id)}"><span>Verwerfen</span>${verwerfen ? ` <span class="verwirft">${esc(verwerfen)}</span>` : ''}</button></div>`;

const abschnitt = (titel, rechts, klasse = '') => `<div class="abschnitt bereitabschnitt ${klasse}"><h2>${titel}</h2><span>${rechts}</span></div>`;

/** Wie lange die Folge der gewählten Teile dauert; bei einem einzigen Teil wechselt nichts. */
function dauerZeile(r, bausteine, lauf) {
  const rest = lauf ? folgeDauer(r, bausteine, Date.now(), lauf.id) : folgeDauer(r, bausteine);
  if (!rest) return '';
  const wie = lauf ? 'Noch ca.' : bausteine.length > 1 ? 'Im Wechsel ca.' : 'Ca.';
  return `<p class="folgedauer"><b>${wie} ${dauer(rest.minuten)}</b><span>${restAngabe(rest).fertig}</span></p>`;
}

function mengenZeile(r) {
  const [satz, ...weitere] = groessereMenge(r);
  return satz ? `<div class="tonhinweis">${warnung}<div><p><b>Größere Menge:</b> ${satz}</p>${weitere.map((x) => `<p>${x}</p>`).join('')}</div></div>` : '';
}

/** Läuft es schon, steht das zuerst; dann, was für die Timer der gewählten und wartenden Teile und für größere Mengen gilt. */
function oben(r, teile, bausteine, lauf) {
  const mitTimer = teile.some((t) => t.wartet) || bausteine.some((b) => b.schritte.some((s) => s.timer));
  const inhalt = `${lauf ? laufKarte(lauf) : ''}${mitTimer ? tonhinweis() : ''}${bausteine.length ? mengenZeile(r) : ''}`;
  return inhalt && `<div class="bereitoben">${inhalt}</div>`;
}

function teileWahl(r, teile, bausteine, lauf) {
  const zeilen = teile.map((t) => teilZeile(r, t));
  return `<div class="bereitteile">${abschnitt('Teile', `${bausteine.length} gewählt`)}
        <div class="karte">${zeilen.join('')}</div>${dauerZeile(r, bausteine, lauf)}</div>`;
}

function bausteinKarte(b, haken, f) {
  const zeilen = b.zutaten.map((x) => zutatAngabe(x, f)).map((x, i) => hakenZeile({
    aktion: 'bereit', key: `${b.id}:${i}`, an: haken[`${b.id}:${i}`], name: x.name, unter: x.vorbereitung, rechts: x.menge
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
  const id = kocheTeile(r, bausteine);
  merkeStartort(r, vorgang(id).bausteine, von);
  ersetze(adresse.kochen(id));
  return false;
}

/** „Erledigt" am wartenden Teil. War es der letzte des Gerichts im Plan, gibt es hier nichts mehr zu tun. */
function erledige(r, b, eltern) {
  const getan = erledigeWartenden(r, b);
  if (!getan) return true;
  mitRueckgaengig(getan.text, getan.rueckgaengig);
  if (!getan.ausDemPlan) return true;
  verlasse(von ?? eltern);
  return false;
}

/** Ein Knopf, der mit seinem Tipp verschwindet, gibt den Fokus an die Zeile seines Teils weiter. */
function fokusNachbar(vorher) {
  if (!vorher || document.activeElement !== document.body) return null;
  const { aktion, key } = vorher;
  const zeile = ['wartetErledigt', 'wartetLaenger'].includes(aktion) ? `:is([data-aktion="wartetAuf"], [data-aktion="teil"])[data-key="${CSS.escape(key)}"]` : null;
  return (zeile && document.querySelector(zeile)) || (zeile || aktion === 'verwerfen' ? document.querySelector('[data-aktion="teil"]:not(:disabled), [data-aktion="losGehts"]') : null);
}

export const bereit = {
  titel: () => 'Bereitstellen',
  takt: true,
  betreten() {
    gewaehlt = null;
    aufgeklappt.clear();
    von = woher();
  },
  zeichne(id, liste) {
    const r = rezept(id);
    const auswahl = kochAuswahl(r, liste);
    const eltern = elternSeite(r, auswahl.liste);
    const alle = teileZurWahl(r, auswahl);
    // Nichts vorgesehen, und es wartet auch nichts: das sagen und den nächsten Tag anbieten.
    const nichts = !auswahl.bausteine.length && !alle.some((t) => t.wartet);
    const teile = nichts ? [] : alle;
    const lauf = laufAngabe(r);
    const bausteine = teile.filter(istGewaehlt).map((t) => t.b);
    const inhalt = nichts ? `${nichtsZuTun(r, auswahl.naechster)}${schonFertig(r)}` : oben(r, teile, bausteine, lauf) + teileWahl(r, teile, bausteine, lauf) + zutatenTeil(r, bausteine);
    return {
      html: `${kopf(r, nichts ? null : fuerWann(r, auswahl), bausteine, eltern)}
      <div class="seite eng bereitseite${nichts ? '' : ' zweispaltig'}">${inhalt}</div>`,
      leiste: nichts ? null : { aktionen: [{ text: losText(lauf && vorgang(lauf.id).bausteine, bausteine), symbol: 'kochen', aktion: 'losGehts', aus: !bausteine.length, haupt: true }] },
      aktionen: {
        bereit: (el) => { setzeBereit(r, el.dataset.key, el.checked); return true; },
        teil: (el) => {
          gewaehlt = new Set(bausteine.map((b) => b.id));
          if (el.checked) gewaehlt.add(el.dataset.key); else gewaehlt.delete(el.dataset.key);
          return true;
        },
        wartetAuf: (el) => {
          const teil = alle.find((t) => t.b.id === el.dataset.key);
          if (teil?.wartet) aufgeklappt.set(stufe(teil.b.id, abgelaufen(teil.wartet.timer)), el.getAttribute('aria-expanded') !== 'true');
          return true;
        },
        wartetLaenger: (el) => { aufgeklappt.clear(); verlaengereWartenden(r, baustein(r, el.dataset.key)); return true; },
        wartetErledigt: (el) => erledige(r, baustein(r, el.dataset.key), eltern),
        losGehts: () => losGehts(r, bausteine)
      },
      fokus: fokusNachbar
    };
  }
};
