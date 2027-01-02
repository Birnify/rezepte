// Teile des Kochmodus, die Telefon und Tablet gemeinsam haben. `bild` ist überall `kochBild` aus modell/kochfolge.js.
import { esc, fett, dauer, kurz, portionenText } from '../../helfer.js';
import { faktor, portionen, andereZahl } from '../../modell/rezepte.js';
import { vorgang } from '../../modell/vorgang.js';
import { stelleText } from '../../modell/kochfolge.js';
import { schrittSache } from '../../modell/sache.js';
import { punkt, foto, pfeil } from '../../ui/bausteine.js';
import { zeitHtml } from '../../ui/zeit.js';
import { wegwischbar } from './timerwisch.js';
import { aktionsSymbol, ofen as ofenSymbol, warnung, uhr, glocke } from '../../ui/icons.js';

/** Die Stelle im Balken (ab 0): die gezeigte Karte, in der Pause das zuletzt Erledigte. */
export const stelle = (bild) => (bild.nummer ?? bild.erledigt) - 1;

/** Wie weit der Balken gefüllt ist (0 bis 1); die Breite daraus rechnet app.css. */
export const balkenAnteil = (bis, gesamt) => Math.round((bis / gesamt) * 100) / 100;

export function fortschritt(bild) {
  const bis = stelle(bild) + 1;
  return `<div class="fortschritt" id="fortschritt" role="slider" tabindex="0" aria-label="Schritt" `
    + `aria-valuemin="1" aria-valuemax="${bild.gesamt}" aria-valuenow="${bis}" aria-valuetext="${bild.zaehler}"><div style="--p:${balkenAnteil(bis, bild.gesamt)}"></div></div>`;
}

/** { noch, fertig }: „noch ca. 25 Min.", „fertig gegen 18:40", an einem anderen Tag „fertig morgen gegen 9:10" (`lang`) */
export const restAngabe = ({ minuten, gegen }) => ({ noch: `noch ca. ${dauer(minuten)}`, fertig: `fertig ${gegen}`, lang: !gegen.startsWith('gegen') });

/** Die Zeile bricht am Telefon nie um: „noch" und „gegen" weichen dort, wenn sie sonst zu lang wäre (app.css). */
export const restHtml = (text) => esc(text).replace(/^noch | gegen/, '<span class="weglassbar">$&</span>');

/** Restzeit und Ende stehen lange auf derselben Karte: hier ohne Neuzeichnen auffrischen. */
export function zeigeRest(rest) {
  const { noch, fertig, lang } = restAngabe(rest);
  document.querySelector('.tafelkopf, .restzeit')?.classList.toggle('lang', lang);
  for (const [id, text] of [['restnoch', noch], ['restfertig', fertig]]) {
    const el = document.getElementById(id);
    if (el && el.textContent !== text) el.innerHTML = restHtml(text);
  }
}

/** Beschriftung des Knopfs zurück an die gemerkte Stelle (als HTML). `merke`: ihr Vorgang. */
export function rueckText(rid, merke) {
  const { r, bausteine } = vorgang(merke);
  const ort = stelleText(r, bausteine);
  if (r.id !== rid) return `Wieder zu ${esc(kurz(r))}, ${ort}`;
  return `Wieder ${{ Pause: 'zur Pause', Nachsehen: 'zum Nachsehen' }[ort] || `zu ${ort}`}`;
}

/** Über den Zutaten des Schritts: für wie viele, wenn es nicht die Zahl des Rezepts ist. */
export const schrittTitel = (r) => `Dieser Schritt${andereZahl(r) ? ` · ${portionenText(portionen(r))}` : ''}`;

/** Am Tablet, bei anderer Portionszahl: Die Mengen im Satz sind schon umgerechnet. */
export const umgerechnetZeile = (r, klasse) => (faktor(r) === 1 ? ''
  : `<p class="${klasse}">Mengen für ${portionenText(portionen(r))} umgerechnet</p>`);

/** „70 °C" bricht nie auseinander. */
export const gradFest = (html) => html.replace(/(\d) °C/g, '$1&nbsp;°C');

/** Die Uhrzeit in einem fertigen HTML-Text läuft bis zum Zeitpunkt `bis` weiter; ohne `bis` bleibt der Text. */
export const mitUhr = (html, bis) => (bis == null ? html : html.replace(/\d+(:\d\d)+/, `<span data-bis="${bis}">$&</span>`));

/** Restzeit oder Zeit seit dem Ablauf, im Takt weitergezählt. */
export const zeit = (t, klasse = 'fusszeit') => `<b class="${klasse}" data-rest="${esc(t.id)}"${t.zeit?.length > 5 ? ' data-lang' : ''}>${zeitHtml(t.zeit)}</b>`;

/** Block mit Strich in der Farbe des Teils: Wechsel, Rückkehr und „Dann …" in der Pause. */
export const farbBlock = (b, titel, text) => `<div class="farbblock" style="--farbe:${esc(b.farbe || '#6E7480')}">`
  + `<b lang="de">${esc(titel)}</b>${text ? `<span lang="de">${esc(text)}</span>` : ''}</div>`;

/** Der Kopf mit Restzeit führt zur Karte des Schritts, wie jede Timerzeile. */
const laeuftKopf = ({ timer, mitZeit, ohne, titel }, klasse) => {
  const name = `<b lang="de">${esc(titel)}</b>`;
  return mitZeit || ohne ? `<button type="button" class="laeuftkopf" data-aktion="timerSprung" data-key="${esc(timer.id)}">${name}${ohne ? '' : zeit(timer, klasse)}</button>` : name;
};
/** Mit Timer lässt sich der Block wegwischen; ohne gibt es nichts zu entfernen. */
const laeuftBlock = ({ b, timer, ohne }, inhalt) => {
  const block = `<div class="farbblock laeuftblock${ohne ? '' : ' wisch-zeile'}" style="--farbe:${esc(b.farbe || '#6E7480')}">${inhalt}</div>`;
  return ohne ? block : wegwischbar(timer.id, block, 'blockwisch');
};
/** Nur, was man nebenbei tut, sonst eine Zeile des Satzes; ein Tipp auf den Kopf zeigt die ganze Karte. */
const knapperBlock = (x, klasse) => laeuftBlock(x, `${laeuftKopf(x, klasse)}<span${x.dabei ? '' : ' class="einzeilig"'} lang="de">${gradFest(x.dabei ? `Nebenbei: ${esc(x.dabei)}` : fett(x.satz))}</span>`);
/**
 * In der Pause: was gerade läuft, jeder Teil einmal, mit Restzeit und ganzem Satz. Muss man dabei rühren oder abschäumen, steht es hier.
 * `knapp` (Telefon): ab dem zweiten nur das Nötigste, sonst reicht die Karte über mehrere Bildschirme.
 */
export const laeuftBloecke = ({ laeuft }, klasse, knapp = false) => laeuft.map((x, i) => (knapp && i ? knapperBlock(x, klasse)
  : laeuftBlock(x, `${laeuftKopf(x, klasse)}<span lang="de">${gradFest(fett([x.satz, ...x.hinweise].join(' ')))}</span>`))).join('');

/** Foto mit Farbring für eine Sache; ist sie einfach der Teil, der des Teils. */
export const sachPunkt = (sache, b, groesse) => punkt(sache?.eigen ? sache : b, groesse);
/** Trägt an der nächsten Karte und am Teil nach der Pause ein, worum es dort geht. `r`: was gekocht wird, im Menü das ganze. */
export function mitSachen(r, bild) {
  const dazu = (x) => x && { ...x, sache: schrittSache(r, x.b, x.schritt) };
  return { ...bild, danach: dazu(bild.danach), pause: bild.pause && { ...bild.pause, dann: dazu(bild.pause.dann) } };
}
/** Im Kopf ohne Fotoband: das Foto der Sache, sonst wofür die Karte steht. */
export const kopfZeichen = ({ art, karte }) => (art === 'schritt' ? sachPunkt(karte.sache, karte.b, 56) : `<span class="pausenpunkt">${art === 'gang' ? glocke : uhr}</span>`);
/** Hinter dem Namen der Zutat, wofür sie ist: „· für die Pilze"; Längeres stört mehr, als es hilft. */
const ZWECK_LAENGE = 24;
export const zweckText = ({ zweck }) => (zweck && zweck.length <= ZWECK_LAENGE ? ` <span class="zweck">${esc(zweck)}</span>` : '');
/** Im Menü unter dem Teil: aus welchem Gericht er kommt. */
export const kopfGericht = ({ gericht }) => (gericht ? `<span class="kopfgericht" lang="de">${esc(gericht)}</span>` : '');

/** Die Hinweise der Pause: wofür der Ofen noch gebraucht wird, wie es weitergeht und dass die App dafür offen bleiben muss. */
export const pausenHinweise = ({ ofen, anrichten, bereit, laeutetUm, offenLassen }, offenText) => [
  ofen?.text, !bereit && anrichten?.hinweis, !bereit && laeutetUm ? `App offen lassen, sie läutet um ${laeutetUm}.` : offenLassen && offenText
].filter(Boolean);
/** Was nach der Pause kommt; wartet sie auf das Anrichten, sagt es schon ihr Hinweis. */
export const pausenDann = ({ dann, anrichten, bereit }) => (anrichten && !bereit ? null : dann);

/** Wechsel oder Rückkehr; nach „5 Min. länger" und „Timer beenden" steht darin „Rückgängig". `b`: der Teil der Karte; `gericht`: im Menü sein Gericht. */
export function wechselBlock({ wechsel, b, sache }, gericht = null) {
  if (!wechsel) return '';
  if (!wechsel.rueckgaengig) {
    const block = farbBlock(wechsel.b ?? b, wechsel.titel, wechsel.grund);
    // Weicht im Kopf das Gericht, nennt es dieser Block (app.css).
    return gericht ? block.replace('</b>', `</b><b class="mitgericht" aria-hidden="true" lang="de">${esc((sache ?? b).name)} · ${esc(gericht)}</b>`).replace('farbblock"', 'farbblock menueblock"') : block;
  }
  const teil = wechsel.b || b;
  return `<div class="farbblock mitknopf" style="--farbe:${esc(teil.farbe || '#6E7480')}"><b lang="de">${esc(wechsel.titel)}</b><span lang="de">${esc(wechsel.grund)}</span>`
    + `<button type="button" class="rueckgaengig" data-aktion="zuruecknehmen" aria-label="${esc(wechsel.rueckgaengig)}">${aktionsSymbol('rueckgaengig')}Rückgängig</button></div>`;
}

/** Eine Warnung vor den übrigen Hinweisen: Warnsymbol, halbfett, nie rot (Rot heißt nur „abgelaufen"). */
export const warnZeile = (text, klasse = '') => (text ? `<p class="warnzeile ${klasse}" lang="de">${warnung}<b>${gradFest(esc(text))}</b></p>` : '');

/** Der Weg zu dem, was den Ofen anderswo belegt: in das andere Kochen oder zur Zeile des wartenden Teils (entwurf-vorschau V-C42). */
export const ofenZiel = (ziel) => (ziel ? `<button type="button" class="ofenziel" ${ziel.vorgang ? `data-aktion="laeuftWeiter" data-key="${esc(ziel.vorgang)}"` : `data-aktion="timerSprung" data-key="${esc(ziel.timer)}"`}>`
  + `${foto(ziel.r, 'zeilenbild', 'width="40" height="40"')}<span class="zeile-text"><b lang="de">Zu ${esc(ziel.name)}</b><span>${esc(ziel.stelle)}</span></span>${pfeil}</button>` : '');

/** Was gerade im Ofen ist (V-C45, V-C49, V-C50). */
export const ofenFlaeche = (ofen) => (ofen ? `<div class="ofenflaeche">${ofenSymbol}<div class="spalte"><b>${gradFest(esc(ofen.titel))}</b>`
  + ofen.zeilen.map((x) => `<span lang="de">${esc(x.name)}${x.was ? ` · ${gradFest(esc(x.was))}` : ''}${x.timer ? ` · noch ${zeit(x.timer, 'ofenzeit')}` : ''}</span>`).join('')
  + `${ofen.geteilt ? `<span>${esc(ofen.geteilt)}</span>` : ''}${ofen.danach ? `<span class="leise">${gradFest(esc(ofen.danach))}</span>` : ''}</div></div>` : '');

/** Aussehen der Knöpfe je Handlung; Text und Handlung nennt das Modell. */
const HAUPT = {
  starten: { symbol: 'timer' },
  weiter: { symbol: 'weiter', symbolRechts: true },
  fertig: { symbol: 'fertig' }
};
/** Zurück und die Hauptaktion als Angaben für die Aktionsreihe. */
export const kochKnoepfe = ({ zurueck, haupt }) => [
  { text: 'Zurück', symbol: 'zurueck', aktion: 'voriger', aus: !zurueck },
  { ...HAUPT[haupt.art], text: haupt.text, kurz: haupt.kurz, eng: haupt.eng, aktion: 'kochHaupt', haupt: haupt.dunkel }
];
