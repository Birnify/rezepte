// Gegenüberstellung vor dem Ersetzen: was von außen kommt und was dieses Gerät hat. Für die Sicherung und die Übergabe.
import { esc, kurz, anzahl, gerichte } from '../../helfer.js';
import { standUebersicht } from '../../modell/sicherung.js';
import { hatVonMir } from '../../modell/vonmir.js';
import { foto } from '../../ui/bausteine.js';
import { zeilenSymbol, warnung } from '../../ui/icons.js';

const FOTOS = 5; // so viele passen auch bei 320 px neben „12 Gerichte"

const angabe = (symbol, text, unter = '') =>
  `<p>${zeilenSymbol(symbol)}<span>${text}${unter ? `<small>${unter}</small>` : ''}</span></p>`;

function kochText({ vorgaenge, timer }) {
  const v = vorgaenge ? anzahl(vorgaenge, 'Kochvorgang', 'Kochvorgänge') : 'Kein Kochvorgang';
  return `${v}${vorgaenge && timer ? ' und ' : ', '}${timer ? `${timer} Timer` : 'kein Timer'}`;
}
const gerichteText = (n) => (n ? gerichte(n) : 'Keine Gerichte');

const unbekannte = ({ unbekannt }) => (unbekannt ? `${gerichte(unbekannt)} kennt dieses Gerät noch nicht` : '');

/** Nennt der fremde Stand Gerichte, die diese Fassung nicht hat? Dann steht „Neu laden" vor dem Übernehmen. */
export const kenntNichtAlles = ({ stand }) => standUebersicht(stand).unbekannt > 0;
/** Dazu der Hinweis über den beiden Ständen; `zusatz`: was nach dem Neuladen zu tun ist. */
export const unbekanntHinweis = ({ stand }, zusatz = '') => `<div class="sicherwarnung">${warnung}<p><b>${unbekannte(standUebersicht(stand))}.</b>`
  + ` „Neu laden“ holt die neue Fassung der App. ${zusatz}Übernimmst du trotzdem, geht nichts verloren.</p></div>`;
const namen = (da) => esc([...da.gerichte.map(kurz), unbekannte(da)].filter(Boolean).join(', '));

function mitFotos(da, unter = '') {
  const bilder = da.gerichte.slice(0, FOTOS).map((r) => foto(r, 'stapelfoto', 'width="32" height="32"')).join('');
  return `<p>${zeilenSymbol('plan')}<span class="mitfotos"><span>${gerichteText(da.geplant)}</span>`
    + `${bilder ? `<span class="fotostapel">${bilder}</span>` : ''}${unter ? `<small>${unter}</small>` : ''}</span></p>`;
}

const BLEIBT = 'Deine Notizen und Sterne bleiben.';
/** Beim Laden einer Sicherung: Was mit Notizen und Sternen geschieht, wenn es welche gibt. */
export const vonMirSatz = ({ stand }) => (hatVonMir(stand)
  ? '<p class="neben">Notizen und Sterne werden nicht ersetzt: Von beiden Seiten bleibt der neuere Eintrag.</p>'
  : hatVonMir() ? `<p class="neben">${BLEIBT}</p>` : '');

const karte = (titel, rechts, inhalt) => `<div class="karte gegenueber"><div><h3>${titel}</h3>${rechts ? `<b>${rechts}</b>` : ''}</div>
    ${inhalt}</div>`;

/** Was abgelaufen ist und ob es läutet; `laut`: Es läutet nach dem Übernehmen. */
function vorbei({ abgelaufen }, laut) {
  if (!abgelaufen) return '';
  return `${abgelaufen === 1 ? '1 Timer ist' : `${abgelaufen} Timer sind`} schon abgelaufen${laut ? '' : ', ohne Läuten'}`;
}
const FEHLT = 'Ein Teil des Kochens ließ sich nicht lesen und fehlt.';

export function ausDerSicherung(titel, { stand, verloren }) {
  const da = standUebersicht(stand);
  return karte(titel, '', angabe('plan', gerichteText(da.geplant), namen(da))
    + angabe('kochen', kochText(da), [vorbei(da, false), verloren ? FEHLT : ''].filter(Boolean).join('. ')));
}

/** `ende`: was mit laufendem Kochen geschieht. */
export function diesesGeraet(ende) {
  const hier = standUebersicht();
  return karte('Dieses Gerät', 'wird ersetzt', mitFotos(hier) + angabe('kochen', kochText(hier), hier.vorgaenge || hier.timer ? ende : ''));
}

// ---------- Übergabe (V-B27, V-B28) ----------

const zeileJeKochen = ({ name, stelle, liegt }) => `${esc(name)}: ${stelle}${liegt ? ', liegen geblieben' : ''}`;

function kochen(da) {
  if (!da.vorgaenge) return angabe('kochen', 'Kein Kochvorgang');
  const laufen = da.kochen.some((k) => k.liegt) ? '' : da.vorgaenge === 1 ? ' läuft' : ' laufen';
  return angabe('kochen', anzahl(da.vorgaenge, 'Kochvorgang', 'Kochvorgänge') + laufen, da.kochen.map(zeileJeKochen).join('<br>'));
}

const FEHLENDES = { bereit: 'Haken beim Bereitstellen', auswahl: 'Einkaufshaken' };
/** Was der Absender weglassen musste, weil der Link sonst zu lang wäre. */
const nichtDabei = (ohne) => (ohne.length ? `<p>${ohne.map((was) => FEHLENDES[was]).join(' und ')} sind nicht dabei.</p>` : '');

export function vomAnderenGeraet({ stand, verloren, frisch, ohne }) {
  const da = standUebersicht(stand);
  return karte('Vom anderen Gerät', '', mitFotos(da) + kochen(da)
    + (da.timer ? angabe('termin', `${da.timer} Timer`, vorbei(da, frisch)) : '') + nichtDabei(ohne) + (verloren ? `<p>${FEHLT}</p>` : ''));
}

/** Dieselbe Karte für das Gerät, auf dem übernommen wird. */
export function wirdErsetzt(titel = 'Dieses Gerät') {
  const hier = standUebersicht();
  const n = hier.geplant;
  const nichts = !n && !hier.vorgaenge && !hier.timer;
  const laeuft = [hier.vorgaenge ? anzahl(hier.vorgaenge, 'Kochvorgang', 'Kochvorgänge') : '', hier.timer ? `${hier.timer} Timer` : ''].filter(Boolean).join(' und ');
  const eines = hier.vorgaenge + hier.timer === 1;
  return karte(titel, nichts ? '' : 'wird ersetzt', angabe('plan', n ? gerichte(n) : 'Noch nichts geplant', namen(hier))
    + (laeuft ? angabe('kochen', laeuft, `${eines ? 'endet' : 'enden'} mit dem Übernehmen`) : '')
    + (hatVonMir() ? `<p>${BLEIBT}</p>` : ''));
}
