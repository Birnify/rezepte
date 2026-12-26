// Teile des Kochmodus, die Telefon und Tablet gemeinsam haben. `bild` ist überall `kochBild` aus modell/kochfolge.js.
import { esc, fett, dauer, kurz, portionenText } from '../../helfer.js';
import { rezept, faktor, portionen } from '../../modell/rezepte.js';
import { ausListe } from '../../modell/kochen.js';
import { stelleText } from '../../modell/kochfolge.js';
import { punkt } from '../../ui/bausteine.js';

/** Die Stelle im Balken (ab 0): die gezeigte Karte, in der Pause das zuletzt Erledigte. */
export const stelle = (bild) => (bild.nummer ?? bild.erledigt) - 1;

export function fortschritt(bild) {
  const bis = stelle(bild) + 1;
  const balken = `<div style="width:${Math.round((bis / bild.gesamt) * 100)}%"></div>`;
  return `<div class="fortschritt" id="fortschritt" role="slider" tabindex="0" aria-label="Schritt" `
    + `aria-valuemin="1" aria-valuemax="${bild.gesamt}" aria-valuenow="${bis}">${balken}</div>`;
}

/** { noch, fertig }: „noch ca. 25 Min.", „fertig gegen 18:40", an einem anderen Tag „fertig morgen gegen 9:10" (`lang`) */
export const restAngabe = ({ minuten, gegen }) => ({ noch: `noch ca. ${dauer(minuten)}`, fertig: `fertig ${gegen}`, lang: !gegen.startsWith('gegen') });

/** Restzeit und Ende stehen lange auf derselben Karte: hier ohne Neuzeichnen auffrischen. */
export function zeigeRest(rest) {
  const { noch, fertig, lang } = restAngabe(rest);
  document.querySelector('.tafelkopf')?.classList.toggle('lang', lang);
  for (const [id, text] of [['restnoch', noch], ['restfertig', fertig]]) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }
}

/** Beschriftung des Knopfs zurück an die gemerkte Stelle (als HTML). */
export function rueckText(rid, merke) {
  const r = rezept(merke.rid);
  const ort = r ? stelleText(r, ausListe(r, merke.liste)) : 'Schritt 1';
  if (r && merke.rid !== rid) return `Wieder zu ${esc(kurz(r))}, ${ort}`;
  return `Wieder ${{ Pause: 'zur Pause', Nachsehen: 'zum Nachsehen' }[ort] || `zu ${ort}`}`;
}

/** Bei anderer Portionszahl: Die Mengen im Satz sind schon umgerechnet. */
export const umgerechnetZeile = (r, klasse) => (faktor(r) === 1 ? ''
  : `<p class="${klasse}">Mengen für ${portionenText(portionen(r))} umgerechnet</p>`);

/** Die Uhrzeit in einem fertigen HTML-Text läuft bis zum Zeitpunkt `bis` weiter; ohne `bis` bleibt der Text. */
export const mitUhr = (html, bis) => (bis == null ? html : html.replace(/\d+(:\d\d)+/, `<span data-bis="${bis}">$&</span>`));

/** Restzeit oder Zeit seit dem Ablauf, im Takt weitergezählt. */
export const zeit = (t, klasse = '') => `<b class="${klasse}" data-rest="${esc(t.id)}">${t.zeit}</b>`;

/** Block mit Strich in der Farbe des Teils: Wechsel, Rückkehr und „Dann …" in der Pause. */
const farbBlock = (b, titel, text) => `<div class="farbblock" style="--farbe:${esc(b.farbe || '#6E7480')}">`
  + `<b lang="de">${esc(titel)}</b>${text ? `<span lang="de">${esc(text)}</span>` : ''}</div>`;

export const wechselBlock = ({ wechsel, b }) => (wechsel ? farbBlock(b, wechsel.titel, wechsel.grund) : '');

/** Satz mit Hinweisen; `zusatz` steht dazwischen. */
export const satzFlaeche = (karte, zusatz = '') => `<div id="satzflaeche" class="satzflaeche"><p id="satz" lang="de">${fett(karte.satz)}</p>`
  + `${zusatz}${karte.hinweise.map((h) => `<p class="kochhinweis" lang="de">${esc(h)}</p>`).join('')}</div>`;

/** Der Satz der Pause und was danach kommt; `zusatz` steht darunter. */
export function pausenFlaeche({ satz, weiterUm, bereit, dann, zurueckgestellt }, zusatz = '') {
  const spaeter = zurueckgestellt.map((x) => `<p class="zurueckgestellt" lang="de">${esc(x.text)}</p>`).join('');
  return `<div id="satzflaeche" class="satzflaeche"><p id="satz" lang="de">${mitUhr(fett(satz), bereit ? null : weiterUm)}</p>`
    + `<div class="pausenteil">${dann ? farbBlock(dann.b, dann.titel, dann.satz.replaceAll('**', '')) : ''}${spaeter}${zusatz}</div></div>`;
}

/** Aussehen der Knöpfe je Handlung; Text und Handlung nennt das Modell. */
const HAUPT = {
  starten: { symbol: 'timer' },
  weiter: { symbol: 'weiter', symbolRechts: true },
  fertig: { symbol: 'fertig' }
};
/** Zurück und die Hauptaktion als Angaben für die Aktionsreihe. */
export const kochKnoepfe = ({ zurueck, haupt }) => [
  { text: 'Zurück', symbol: 'zurueck', aktion: 'voriger', aus: !zurueck },
  { ...HAUPT[haupt.art], text: haupt.text, aktion: 'kochHaupt', haupt: haupt.dunkel }
];

/** Helle Kapseln über Zurück und Weiter („Noch nicht fertig · 5 Min. länger", „Timer beenden …", „Rückgängig"). */
export const nebenKnoepfe = ({ neben }, klasse) => neben.map(({ art, text, bis }) => `<button type="button" class="${klasse}" `
  + `data-aktion="kochNeben" data-key="${art}"><span>${mitUhr(esc(text), bis)}</span></button>`).join('');

/** Zeile eines laufenden Timers am Telefon: in der Pause und im Blatt „Alle Timer". */
export const timerZeile = (t) => `<button type="button" class="zeile gross-zeile timerzeile" data-aktion="timerSprung" data-key="${esc(t.id)}">
    ${punkt(t.b)}<span class="zeile-text"><b lang="de">${esc(t.name)}</b>${t.zustand ? `<small>${esc(t.zustand)}</small>` : ''}</span>${zeit(t, 'timerzeit')}</button>`;
