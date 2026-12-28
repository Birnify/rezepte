// Blatt „Sichern und übertragen" am Ende der Planseite: Plan übertragen, Sicherung speichern und laden, Zustand von Speicher und App.
// Mehrere Seiten in einem Blatt (`seite`): 'start'; für die Datei 'laden' (Gegenüberstellung), 'unlesbar', 'neuer'; für die
// Übergabe 'qr', 'einfuegen', 'scannen' (Kamera: scannen.js), 'uebernehmen' (Gegenüberstellung), 'abgelehnt' (Inhalt und Aktionen: uebergabe.js).
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../../kern/blatt.js';
import { neuZeichnen } from '../../kern/buehne.js';
import { schaueNach } from '../../kern/einstieg.js';
import { gehe } from '../../kern/router.js';
import { adresse, lies } from '../../adressen.js';
import { esc, datumMitJahr } from '../../helfer.js';
import { gesperrt } from '../../modell/stand.js';
import { daten } from '../../modell/rezepte.js';
import { alsSicherung, sicherungsName, merkeSicherung, letzteSicherung, liesSicherung, ladeSicherung } from '../../modell/sicherung.js';
import { kochstandMeldung } from '../../modell/umwandlung.js';
import { gibDatei, waehleDatei } from '../../dienste/datei.js';
import { bitteUmDauerspeicher, istDauerhaft, nutztSafari } from '../../dienste/dauerspeicher.js';
import { ladeNeu, wartetNeue, darfWechseln, wechsleJetzt } from '../../dienste/fassung.js';
import { ladeGeplanteFotos } from '../../dienste/fotos.js';
import { bogen, blattlage, pfeil } from '../../ui/bausteine.js';
import { kreuz, pfeilLinks, warnung, zeilenSymbol } from '../../ui/icons.js';
import { hinweis, mitRueckgaengig } from '../../ui/hinweis.js';
import { ausDerSicherung, diesesGeraet, vomAnderenGeraet, wirdErsetzt, vonMirSatz, kenntNichtAlles, unbekanntHinweis } from './gegenueber.js';
import { ABGELEHNT, KOPIE, sendeKarte, qrSeite, einfuegenSeite } from './uebergabe.js';
import { scanSeite } from './scannen.js';

const NAME = 'Sichern und übertragen';

const knopfZeile = ({ aktion, symbol, text, unter }) => `<button type="button" class="zeile knopfzeile${unter ? ' gross-zeile' : ''}" data-aktion="${aktion}">
    ${zeilenSymbol(symbol)}<span class="zeile-text"><span>${text}</span>${unter ? `<small>${esc(unter)}</small>` : ''}</span>${pfeil}</button>`;

/** Die Zeile auf der Planseite. */
export const sicherungsZeile = () =>
  `<div class="karte sicherzeile">${knopfZeile({ aktion: 'sicherung', symbol: 'uebertragen', text: NAME })}</div>`;

/** „Plan übernehmen": im Blatt und auf der leeren Planseite. */
export const uebernehmenZeile = (unter) => knopfZeile({ aktion: 'planUebernahme', symbol: 'uebernehmen', text: 'Plan übernehmen', unter });

// ---------- Seiten des Blatts ----------

const schliessen = `<button type="button" class="rund" data-aktion="blattZu" aria-label="Schließen">${kreuz}</button>`;
const zurueck = `<button type="button" class="zurueck" data-aktion="sicherungZurueck" aria-label="Zurück: ${NAME}">${pfeilLinks}<span>Sichern</span></button>`; // der ganze Name passt bei 320 px nicht

/** Von der Scan-Seite zurück zum Einfügen; die Kamera geht dabei aus. */
const zumEinfuegen = `<button type="button" class="zurueck" data-aktion="scanZurueck" aria-label="Zurück: Plan übernehmen">${pfeilLinks}<span>Plan übernehmen</span></button>`;

const fuss = (aktion, text) => `<div class="sicherfuss aktionen">
    <button type="button" class="aktion" data-aktion="blattZu">Abbrechen</button>
    <button type="button" class="aktion haupt" data-aktion="${aktion}">${text}</button></div>`;

/** Nennt der fremde Stand ein unbekanntes Gericht, steht „Neu laden" vorn; `trotzdem`: die Aktion, die sonst die Hauptaktion ist. */
const fussMitNeuLaden = (aktion, trotzdem, text) => `<div class="sicherfuss stapel">
    <div class="knopfpaar"><button type="button" class="umriss" data-aktion="blattZu">Abbrechen</button>
    <button type="button" class="umriss" data-aktion="${trotzdem}">${text}</button></div>
    <button type="button" class="umriss haupt" data-aktion="${aktion}">Neu laden</button></div>`;

const seite = (name, kopf, inhalt, unten = '') => bogen(name, `<div class="sicherkopf">${kopf}${schliessen}</div>
    ${blattlage}<div class="sicherinhalt">${inhalt}</div>${unten}`, 'sicherblatt');

const statusZeile = (name, wert) => `<div class="zeile statuszeile"><span>${name}</span><span class="wert">${wert}</span></div>`;
const tag = (zeit) => (zeit == null ? null : datumMitJahr(zeit));

/** Eine neue Fassung wartet: Gewechselt wird nur, wenn nichts kocht und kein Timer läuft. */
const neueFassung = () => `<div class="zeile gross-zeile statuszeile"><span class="zeile-text"><b>Neue Fassung liegt bereit</b>`
  + `${darfWechseln() ? '' : '<small>Wechsel erst, wenn nichts kocht und kein Timer läuft</small>'}</span>
      <button type="button" class="pille" data-aktion="jetztWechseln"${darfWechseln() ? '' : ' disabled'}>Jetzt wechseln</button></div>`;

function startSeite({ dauerhaft, neue, heraus, ohne }) {
  const safari = nutztSafari() ? `<div class="sicherwarnung">${warnung}<p><b>Du nutzt die App in Safari.</b> Zum Home-Bildschirm`
    + ' hinzufügen und nur dort nutzen, sonst kann Safari die Daten nach 7 Tagen löschen.</p></div>' : '';
  return seite(NAME, `<h2>${NAME}</h2>`, `${safari}
    <h3 class="abschnittsname">Übertragen</h3>
    ${sendeKarte({ heraus, ohne })}
    <div class="karte">${uebernehmenZeile('Link oder QR-Code vom anderen Gerät')}</div>
    <p class="neben">Kein Abgleich: Nach der Übergabe laufen beide Geräte getrennt weiter. Notizen und Sterne gehen nicht mit.</p>
    <h3 class="abschnittsname">Sicherung</h3>
    <div class="karte">
      ${knopfZeile({ aktion: 'sicherungSpeichern', symbol: 'speichern', text: 'Sicherung speichern', unter: sicherungsName() })}
      ${knopfZeile({ aktion: 'sicherungLaden', symbol: 'ordner', text: 'Sicherung laden', unter: 'erst ansehen, dann ersetzen' })}
    </div>
    <p class="neben">Enthält alles: Plan, Einkauf, Kochstand, Notizen und Sterne. Beim Laden bleibt von Notizen und Sternen der neuere Eintrag.</p>
    <h3 class="abschnittsname">Status</h3>
    <div class="karte">
      ${statusZeile('Letzte Sicherung', tag(letzteSicherung()) || 'noch keine')}
      ${statusZeile('Speicher dauerhaft', dauerhaft == null ? '' : dauerhaft ? 'ja' : 'nein')}
      ${statusZeile('Fassung der App', tag(daten.stand) || 'unbekannt')}
      ${neue ? neueFassung() : ''}
    </div>`);
}

const ladeSeite = ({ gelesen }) => seite('Sicherung laden?', zurueck, `<h2>Sicherung laden?</h2>
    ${kenntNichtAlles(gelesen) ? unbekanntHinweis(gelesen, 'Danach die Datei noch einmal wählen. ') : ''}
    ${ausDerSicherung(`Sicherung vom ${tag(gelesen.vom)}`, gelesen)}
    ${diesesGeraet('enden mit dem Ersetzen')}
    ${vonMirSatz(gelesen)}
    <p class="neben">${KOPIE}</p>`,
  kenntNichtAlles(gelesen) ? fussMitNeuLaden('neuLaden', 'sicherungErsetzen', 'Trotzdem ersetzen') : fuss('sicherungErsetzen', 'Ersetzen'));

const absage = (titel, text, aktion, knopf) => () =>
  seite(titel, zurueck, `<h2>${titel}</h2><p role="alert">${text}</p>`, fuss(aktion, knopf));

function qr(blatt) {
  const { titel, inhalt, fuss: unten } = qrSeite(blatt);
  return seite(titel, zurueck, `<h2>${titel}</h2>${inhalt}`, `<div class="sicherfuss stapel">${unten}</div>`);
}

const uebernehmen = ({ gelesen }) => seite('Plan übernehmen?', zurueck, `<h2>Plan übernehmen?</h2>
    ${kenntNichtAlles(gelesen) ? unbekanntHinweis(gelesen) : ''}
    ${vomAnderenGeraet(gelesen)}
    ${wirdErsetzt()}
    <p class="neben">${KOPIE}</p>`,
  kenntNichtAlles(gelesen) ? fussMitNeuLaden('planNeuLaden', 'planUebernehmen', 'Trotzdem übernehmen') : fuss('planUebernehmen', 'Übernehmen'));

function abgelehnt({ gelesen }) {
  const { titel, text, neuLaden } = ABGELEHNT[gelesen.art];
  return absage(titel, text, neuLaden ? 'neuLaden' : 'planUebernahme', neuLaden ? 'Neu laden' : 'Anderen Link einsetzen')();
}

const SEITEN = {
  qr,
  einfuegen: (blatt) => seite('Plan übernehmen', zurueck, `<h2>Plan übernehmen</h2>${einfuegenSeite(blatt)}`),
  scannen: (blatt) => seite('QR-Code scannen', zumEinfuegen, `<h2>QR-Code scannen</h2>${scanSeite(blatt)}`,
    '<div class="sicherfuss stapel"><button type="button" class="umriss" data-aktion="scanZurueck">Abbrechen</button></div>'),
  uebernehmen,
  abgelehnt,
  start: startSeite,
  laden: ladeSeite,
  unlesbar: absage('Sicherung nicht lesbar',
    'Diese Datei ist beschädigt oder keine Sicherung der Rezept-App. Es wurde nichts geändert.', 'sicherungLaden', 'Andere Datei wählen'),
  neuer: absage('Sicherung ist neuer als die App',
    'Die Sicherung stammt aus einer neueren Fassung der App. Erst hier neu laden, dann noch einmal öffnen. Es wurde nichts geändert.',
    'neuLaden', 'Neu laden')
};

/** Das Blatt, wenn es gerade offen ist; sonst nichts. */
export function sicherungsBlatt() {
  const blatt = offenesBlatt();
  return blatt?.art === 'sicherung' ? SEITEN[blatt.seite](blatt) : '';
}

// ---------- Öffnen und Handeln ----------

function oeffne(angaben) {
  const blatt = { art: 'sicherung', dauerhaft: null, neue: false, ...angaben };
  oeffneBlatt(blatt);
  Promise.all([istDauerhaft(), wartetNeue()]).then(([dauerhaft, neue]) => {
    Object.assign(blatt, { dauerhaft, neue });
    if (offenesBlatt() === blatt && blatt.seite === 'start') neuZeichnen();
  });
}

const alsSeite = (text) => {
  const gelesen = liesSicherung(text);
  return { seite: gelesen.art === 'gut' ? 'laden' : gelesen.art, gelesen };
};

let gemerkt = null; // auf einer anderen Seite gewählt; die Planseite zeigt es beim Betreten

export function zeigeGemerktes() {
  if (gemerkt) oeffne(gemerkt);
  gemerkt = null;
}

/** „Sicherung laden" in der Meldung zum beschädigten Stand: von jeder Seite aus; das Blatt liegt über dem Plan. */
export async function ladeVonDatei() {
  const text = await waehleDatei();
  if (text == null) return;
  const { seite: name, rid } = lies(location.hash);
  if (name === 'plan' && !rid) {
    oeffne(alsSeite(text));
    neuZeichnen();
    return;
  }
  gemerkt = alsSeite(text);
  gehe(adresse.plan());
}

/** Warum „Rückgängig" nach dem Laden nicht ging. */
const ABSAGE = {
  geaendert: 'Seit dem Laden wurde etwas geändert. Rückgängig geht nicht mehr.',
  voll: 'Der Speicher dieses Geräts ist voll. Rückgängig ging nicht, die Sicherung bleibt geladen.'
};

export const sicherungsAktionen = {
  sicherung: () => { oeffne({ seite: 'start' }); return true; },
  sicherungZurueck: () => { Object.assign(offenesBlatt(), { seite: 'start', heraus: null }); return true; },
  planUebernahme: () => { oeffne({ seite: 'einfuegen' }); return true; },
  jetztWechseln: (knopf) => { knopf.disabled = true; wechsleJetzt(); return false; },
  sicherungSpeichern: async () => {
    schaueNach(); // in die Datei kommt, was ein anderes Fenster zuletzt gespeichert hat
    if (gesperrt()) return false;
    const jetzt = Date.now();
    const { name, text } = alsSicherung(jetzt);
    if (!await gibDatei(name, text)) return false;
    schaueNach(); // das Teilen-Menü kann lange offen gewesen sein
    merkeSicherung(jetzt);
    hinweis('Sicherung gespeichert.');
    return true;
  },
  sicherungLaden: async () => {
    const text = await waehleDatei();
    if (text == null) return false;
    oeffne(alsSeite(text));
    return true;
  },
  sicherungErsetzen: () => {
    const blatt = offenesBlatt();
    const { art, rueckgaengig } = ladeSicherung(blatt.gelesen);
    if (art === 'unlesbar') { blatt.seite = art; return true; }
    if (art === 'voll') { hinweis('Der Speicher dieses Geräts ist voll. Es wurde nichts geändert.'); return false; }
    bitteUmDauerspeicher();
    ladeGeplanteFotos();
    schliesseBlatt();
    // Beides in einer Meldung: Eine zweite nähme „Rückgängig" weg.
    mitRueckgaengig(['Sicherung geladen.', kochstandMeldung()].filter(Boolean).join(' '), () => {
      const absage = ABSAGE[rueckgaengig()];
      if (absage) hinweis(absage);
    });
    return true;
  },
  neuLaden: (knopf) => {
    knopf.disabled = true;
    knopf.textContent = 'Lädt …';
    return ladeNeu();
  }
};
