// Blatt „Sichern und übertragen" am Ende der Planseite: Sicherung speichern und laden, Zustand des Speichers.
// Vier Seiten in einem Blatt (`seite`): 'start', 'laden' (Gegenüberstellung), 'unlesbar', 'neuer'.
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../../kern/blatt.js';
import { neuZeichnen } from '../../kern/buehne.js';
import { schaueNach } from '../../kern/einstieg.js';
import { gehe } from '../../kern/router.js';
import { adresse, lies } from '../../adressen.js';
import { esc, kurz, anzahl, gerichte, datumMitJahr } from '../../helfer.js';
import { gesperrt } from '../../modell/stand.js';
import { daten } from '../../modell/rezepte.js';
import { alsSicherung, sicherungsName, merkeSicherung, letzteSicherung, liesSicherung, standUebersicht, ladeSicherung } from '../../modell/sicherung.js';
import { kochstandMeldung } from '../../modell/umwandlung.js';
import { gibDatei, waehleDatei } from '../../dienste/datei.js';
import { bitteUmDauerspeicher, istDauerhaft, nutztSafari } from '../../dienste/dauerspeicher.js';
import { ladeNeu } from '../../dienste/fassung.js';
import { ladeGeplanteFotos } from '../../dienste/fotos.js';
import { bogen, foto, pfeil } from '../../ui/bausteine.js';
import { kreuz, pfeilLinks, warnung, zeilenSymbol } from '../../ui/icons.js';
import { hinweis, mitRueckgaengig } from '../../ui/hinweis.js';

const NAME = 'Sichern und übertragen';
const FOTOS = 5; // so viele passen auch bei 320 px neben „12 Gerichte"

const knopfZeile = ({ aktion, symbol, text, unter }) => `<button type="button" class="zeile knopfzeile${unter ? ' gross-zeile' : ''}" data-aktion="${aktion}">
    ${zeilenSymbol(symbol)}<span class="zeile-text"><span>${text}</span>${unter ? `<small>${esc(unter)}</small>` : ''}</span>${pfeil}</button>`;

/** Die Zeile auf der Planseite. */
export const sicherungsZeile = () =>
  `<div class="karte sicherzeile">${knopfZeile({ aktion: 'sicherung', symbol: 'uebertragen', text: NAME })}</div>`;

// ---------- Seiten des Blatts ----------

const schliessen = `<button type="button" class="rund" data-aktion="blattZu" aria-label="Schließen">${kreuz}</button>`;
const zurueck = `<button type="button" class="zurueck" data-aktion="sicherungZurueck" aria-label="Zurück: ${NAME}">${pfeilLinks}<span>${NAME}</span></button>`;

const fuss = (aktion, text) => `<div class="sicherfuss aktionen">
    <button type="button" class="aktion" data-aktion="blattZu">Abbrechen</button>
    <button type="button" class="aktion haupt" data-aktion="${aktion}">${text}</button></div>`;

const seite = (name, kopf, inhalt, unten = '') => bogen(name, `<div class="sicherkopf">${kopf}${schliessen}</div>
    <div class="sicherinhalt">${inhalt}</div>${unten}`, 'sicherblatt');

const statusZeile = (name, wert) => `<div class="zeile statuszeile"><span>${name}</span><span class="wert">${wert}</span></div>`;
const tag = (zeit) => (zeit == null ? null : datumMitJahr(zeit));

function startSeite({ dauerhaft }) {
  const safari = nutztSafari() ? `<div class="sicherwarnung">${warnung}<p><b>Du nutzt die App in Safari.</b> Zum Home-Bildschirm`
    + ' hinzufügen und nur dort nutzen, sonst kann Safari die Daten nach 7 Tagen löschen.</p></div>' : '';
  return seite(NAME, `<h2>${NAME}</h2>`, `${safari}
    <h3 class="abschnittsname">Sicherung</h3>
    <div class="karte">
      ${knopfZeile({ aktion: 'sicherungSpeichern', symbol: 'speichern', text: 'Sicherung speichern', unter: sicherungsName() })}
      ${knopfZeile({ aktion: 'sicherungLaden', symbol: 'ordner', text: 'Sicherung laden', unter: 'erst ansehen, dann ersetzen' })}
    </div>
    <p class="neben">Enthält alles: Plan, Einkauf und Kochstand.</p>
    <h3 class="abschnittsname">Status</h3>
    <div class="karte">
      ${statusZeile('Letzte Sicherung', tag(letzteSicherung()) || 'noch keine')}
      ${statusZeile('Speicher dauerhaft', dauerhaft == null ? '' : dauerhaft ? 'ja' : 'nein')}
      ${statusZeile('Fassung der App', tag(daten.stand) || 'unbekannt')}
    </div>`);
}

const angabe = (symbol, text, unter = '') =>
  `<p>${zeilenSymbol(symbol)}<span>${text}${unter ? `<small>${esc(unter)}</small>` : ''}</span></p>`;

function kochText({ vorgaenge, timer }) {
  const v = vorgaenge ? anzahl(vorgaenge, 'Kochvorgang', 'Kochvorgänge') : 'Kein Kochvorgang';
  return `${v}${vorgaenge && timer ? ' und ' : ', '}${timer ? `${timer} Timer` : 'kein Timer'}`;
}
const gerichteText = (n) => (n ? gerichte(n) : 'Keine Gerichte');

function ausDerDatei({ stand, vom, verloren }) {
  const da = standUebersicht(stand);
  const namen = [...da.gerichte.map(kurz), da.unbekannt ? `${da.unbekannt} in dieser Fassung unbekannt` : ''].filter(Boolean).join(', ');
  const vorbei = da.abgelaufen ? `${da.abgelaufen === 1 ? '1 Timer ist' : `${da.abgelaufen} Timer sind`} schon abgelaufen, ohne Läuten` : '';
  const fehlt = verloren ? 'Ein Teil des Kochens ließ sich nicht lesen und fehlt.' : '';
  return `<div class="karte gegenueber"><div><h3>Sicherung vom ${tag(vom)}</h3></div>
    ${angabe('plan', gerichteText(da.gerichte.length + da.unbekannt), namen)}
    ${angabe('kochen', kochText(da), [vorbei, fehlt].filter(Boolean).join('. '))}</div>`;
}

function diesesGeraet() {
  const hier = standUebersicht();
  const bilder = hier.gerichte.slice(0, FOTOS).map((r) => foto(r, 'stapelfoto', 'width="32" height="32"')).join('');
  const zahl = gerichteText(hier.gerichte.length + hier.unbekannt);
  return `<div class="karte gegenueber"><div><h3>Dieses Gerät</h3><b>wird ersetzt</b></div>
    <p>${zeilenSymbol('plan')}<span class="mitfotos">${zahl}${bilder ? `<span class="fotostapel">${bilder}</span>` : ''}</span></p>
    ${angabe('kochen', kochText(hier), hier.vorgaenge || hier.timer ? 'enden mit dem Ersetzen' : '')}</div>`;
}

const ladeSeite = ({ gelesen }) => seite('Sicherung laden?', zurueck, `<h2>Sicherung laden?</h2>
    ${ausDerDatei(gelesen)}
    ${diesesGeraet()}
    <p class="neben">Der bisherige Stand bleibt als Kopie liegen; danach geht auch „Rückgängig“.</p>`, fuss('sicherungErsetzen', 'Ersetzen'));

const absage = (titel, text, aktion, knopf) => () =>
  seite(titel, zurueck, `<h2>${titel}</h2><p role="alert">${text}</p>`, fuss(aktion, knopf));

const SEITEN = {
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
  const blatt = { art: 'sicherung', dauerhaft: null, ...angaben };
  oeffneBlatt(blatt);
  istDauerhaft().then((dauerhaft) => {
    blatt.dauerhaft = dauerhaft;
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
  sicherungZurueck: () => { offenesBlatt().seite = 'start'; return true; },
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
    if (art === 'voll') { hinweis('Der Speicher dieses Geräts ist voll. Es wurde nichts geändert.', { dauer: 6000 }); return false; }
    bitteUmDauerspeicher();
    ladeGeplanteFotos();
    schliesseBlatt();
    // Beides in einer Meldung: Eine zweite nähme „Rückgängig" weg.
    mitRueckgaengig(['Sicherung geladen.', kochstandMeldung()].filter(Boolean).join(' '), () => {
      const absage = ABSAGE[rueckgaengig()];
      if (absage) hinweis(absage, { dauer: 6000 });
    }, { dauer: 15000 });
    return true;
  },
  neuLaden: (knopf) => {
    knopf.disabled = true;
    knopf.textContent = 'Lädt …';
    return ladeNeu();
  }
};
