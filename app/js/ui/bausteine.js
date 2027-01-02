// Wiederverwendbare HTML-Bausteine ohne Fachlogik.
import { esc, kleinesFoto, schriftAuf, tagKurz, wochentag, alsDatum } from '../helfer.js';
import { haken, pfeilRechts, warnung } from './icons.js';

const geladen = new Set(); // diese Adressen hat der Browser schon gezeigt
const fehlend = new Map(); // Adresse → wann sie zuletzt nicht lud
const PAUSE = 30000;

const fehlt = (adresse) => Date.now() - fehlend.get(adresse) < PAUSE;

/** Für das load-Ereignis: Beim nächsten Zeichnen steht das Foto sofort da, statt kurz der Platzhalterfarbe zu weichen. */
export function merkeGeladenesFoto({ target }) {
  if (target.tagName === 'IMG') geladen.add(target.getAttribute('src'));
}

/** Fotos in Listen laden erst, wenn sie ins Bild kommen. */
const ladeart = (adresse) => (geladen.has(adresse) ? 'decoding="sync"' : 'loading="lazy" decoding="async"');
const grundfarbe = (x) => (x.bildfarbe ? `--foto:${esc(x.bildfarbe)}` : '');

/** Foto mit Farbring; ohne Foto Kreis in der Farbe mit dem Kürzel des Teils (`kuerzel`), sonst dem Anfangsbuchstaben. */
export function punkt(b, groesse = 48, ring = 'ring') {
  const stil = `--g:${groesse}px;--farbe:${esc(b.farbe || '#6E7480')}`;
  const klasse = `punkt ${ring}`;
  const adresse = kleinesFoto(b);
  const kuerzel = b.kuerzel || b.name[0];
  if (adresse && !fehlt(adresse)) {
    return `<img class="${klasse}" style="${stil};${grundfarbe(b)}" ${ladeart(adresse)} src="${esc(adresse)}" alt="" data-buchstabe="${esc(kuerzel)}">`;
  }
  return ersatz(klasse, stil, kuerzel);
}

export function ersatz(klasse, stil, buchstabe) {
  const farbe = /--farbe:(#[0-9a-f]{6})/i.exec(stil)?.[1];
  const g = Number(/--g:(\d+)px/.exec(stil)?.[1]);
  return `<span class="${klasse} buchstabe${farbe && schriftAuf(farbe) !== '#FFFFFF' ? ' hell' : ''}${g < 40 ? ' klein' : ''}" style="${stil}" aria-hidden="true">${g < 24 ? '' : esc(buchstabe)}</span>`; // darunter ist kein Platz für lesbare Schrift
}

/** Für das error-Ereignis eines Bildes, das nicht lädt. Beim Neuzeichnen steht dann gleich der Ersatz da, statt zu flackern. */
export function ersetzeFehlendesFoto(ereignis) {
  const img = ereignis.target;
  if (img.tagName !== 'IMG') return;
  fehlend.set(img.getAttribute('src'), Date.now());
  if (img.dataset.buchstabe) img.outerHTML = ersatz(img.className, img.getAttribute('style'), img.dataset.buchstabe);
  else if (img.className === 'bandfoto') img.remove(); // der Kopf steht dann ohne Bild
  else if ('ersatz' in img.dataset) img.outerHTML = `<span class="${img.className} ohne-bild" aria-hidden="true"></span>`;
}

/** Fehlt das Foto, bleibt eine ruhige Fläche. */
const bildplatz = (r, klasse, adresse, zusatz) => (adresse && !fehlt(adresse)
  ? `<img class="${klasse}" style="${grundfarbe(r)}" ${zusatz} src="${esc(adresse)}" alt="" data-ersatz>`
  : `<span class="${klasse} ohne-bild" aria-hidden="true"></span>`);

/** Vorschaubild eines Rezepts in Zeilen, Karten und Karussell. */
export const foto = (r, klasse, zusatz = '') => {
  const adresse = kleinesFoto(r);
  return bildplatz(r, klasse, adresse, `${zusatz} ${ladeart(adresse)}`);
};

/** Das große Foto oben auf der Rezeptseite; es lädt vor allen anderen. */
export const titelfoto = (r, klasse) => bildplatz(r, klasse, r.bild, 'fetchpriority="high"');

/** Das große Foto hinter dem Kopf der Kochkarte, reine Zierde. Lädt es nicht, fällt es weg. `x`: { bild, bildfarbe }. */
export const bandfoto = (x) => (x.bild && !fehlt(x.bild)
  ? `<img class="bandfoto" style="${grundfarbe(x)}" fetchpriority="high" decoding="${geladen.has(x.bild) ? 'sync' : 'async'}" src="${esc(x.bild)}" alt="" aria-hidden="true">` : '');

const vorgeladen = new Map(); // die Bilder selbst, sonst gibt der Browser sie wieder her
/** Große Fotos laden und bereithalten, die gleich gebraucht werden. */
export function ladeFotosVor(adressen) {
  for (const adresse of adressen) {
    if (vorgeladen.has(adresse) || fehlt(adresse)) continue;
    const img = new Image();
    img.onload = () => geladen.add(adresse);
    img.onerror = () => vorgeladen.delete(adresse);
    img.src = adresse;
    vorgeladen.set(adresse, img);
    if (vorgeladen.size > 6) vorgeladen.delete(vorgeladen.keys().next().value);
  }
}

export const pfeil = `<span class="pfeil">${pfeilRechts}</span>`;

const kaestchen = (aktion, key, an, zusatz = '') =>
  `<input type="checkbox" class="cb" data-aktion="${aktion}" data-key="${esc(key)}"${an ? ' checked' : ''}${zusatz}>`;

/** Runder Haken rechts in Zeilen, die selbst woandershin führen; 64 px Trefferfläche. */
export const hakenKnopf = ({ aktion, key, an, label }) => `<label class="haken-knopf">
  ${kaestchen(aktion, key, an, ` aria-label="${esc(label)}"`)}
  <span class="box kreis" aria-hidden="true">${haken}</span></label>`;

/**
 * Die eine Zutatenzeile (V-D20), auf jeder Seite gleich: Menge links in fester Spalte, Name, rechts ein eckiges Kästchen. Ohne Menge
 * beginnt der Name in der Mengenspalte; so stehen auch die Geräte da.
 * `menge`: der fertige Text, `name` und `vorbereitung` wie aus `zutatAngabe`; `unter`: zweite Zeile, sonst die Vorbereitung.
 * `kasten` { aktion, key, an }: Kästchen; `knopf` { aktion, key, an }: die Zeile selbst ist der Knopf; `stand`: ein Wort statt des Kästchens;
 * `art`: 'li' in einer Liste.
 */
export function zutatZeile({ name, menge, vorbereitung, unter = vorbereitung, kasten, knopf, stand, art = 'div' }) {
  const inhalt = `<span class="zutat-innen">${menge ? `<span class="menge">${esc(menge)}</span> ` : ''}<span class="zeile-text"><span>${esc(name)}</span>`
    + `${unter ? `<small>${esc(unter)}</small>` : ''}</span></span>`;
  if (kasten) {
    return `<label class="zeile zutat">${kaestchen(kasten.aktion, kasten.key, kasten.an)}${inhalt}<span class="box" aria-hidden="true">${haken}</span></label>`;
  }
  if (knopf) return `<button type="button" class="zeile zutat" data-aktion="${knopf.aktion}" data-key="${esc(knopf.key)}" aria-pressed="${knopf.an}">${inhalt}</button>`;
  return `<${art} class="zeile zutat${stand ? ' weg' : ''}">${inhalt}${stand ? ` <small class="ganz">${esc(stand)}</small>` : ''}</${art}>`;
}

/** Zeile eines Gerichts mit Foto; der runde Haken steht rechts. */
export function fotoHakenZeile({ aktion, key, an, r, name, unter }) {
  return `<label class="zeile gross-zeile">${foto(r, 'zeilenbild', 'width="48" height="48"')}
        <span class="zeile-text"><b>${esc(name)}</b><small>${unter}</small></span>
        ${kaestchen(aktion, key, an)}
        <span class="box kreis" aria-hidden="true">${haken}</span></label>`;
}

/** Restzeit eines Timers im Fließtext; der Takt schreibt sie fort. */
export const restHtml = (id) => `<span data-rest="${esc(id)}"></span>`;

/** Unterzeile, die von einem Timer spricht (17 px); `um`: abgelaufen, rot. Der Inhalt ist HTML. */
export const timerUnter = (html, um) => `<small class="timerunter${um ? ' um' : ''}">${html}</small>`;

/**
 * Ein Teil zum Wählen: Foto mit Farbring und runder Haken rechts. `b`: { name, farbe, bild }; `unter`: HTML der Unterzeile;
 * `fest`: gewählt und nicht abzuwählen.
 */
export function teilHakenZeile({ aktion, key, an, b, unter, fest }) {
  return `<label class="zeile gross-zeile teilzeile${fest ? ' fest' : ''}">${punkt(b)}
        <span class="zeile-text"><b>${esc(b.name)}</b>${unter}</span>
        ${kaestchen(aktion, key, an, fest ? ' disabled' : '')}
        <span class="box kreis" aria-hidden="true">${haken}</span></label>`;
}

/** Ein wartender Teil: eine Zeile, die sich aufklappen lässt. `zeit`: Kennung des abgelaufenen Timers; `inhalt`: HTML darunter. */
export function warteZeile({ aktion, key, b, unter, zeit, offen, inhalt }) {
  return `<div class="wartezeile"><button type="button" class="zeile gross-zeile teilzeile aufklappen" data-aktion="${aktion}" data-key="${esc(key)}" aria-expanded="${offen}">
        ${punkt(b)}<span class="zeile-text"><b>${esc(b.name)}</b>${unter}</span>
        ${zeit ? `<span class="wartezeit" data-rest="${esc(zeit)}"></span>` : ''}<span class="pfeil">${pfeilRechts}</span></button>
        ${offen ? `<div class="warteinhalt">${inhalt}</div>` : ''}</div>`;
}

/** Die Zeichen eines Tages: Punkt = hier wird gegessen, Ring = Vorbereitung offen. Die Zeile hält immer ihren Platz. */
export const tagZeichen = ({ essen, vorab }) => `<span class="zeichen">${essen ? '<i class="esstag"></i>' : ''}${vorab ? '<i class="esstag vorab"></i>' : ''}</span>`;
/** Die Erklärung der Zeichen unter einer Tagesreihe; die Tage sagen es dem Bildschirmleser selbst. `dazu`: weitere Einträge (HTML). */
export const tagLegende = (dazu = '') => `<p class="neben taglegende" aria-hidden="true"><span><i class="esstag"></i>Essen geplant</span><span><i class="esstag vorab"></i>Vorbereitung offen</span>${dazu}</p>`;
export const TAG_LEGENDE = tagLegende();

/** Ein Tag in der Wochenleiste; `dazu`: was der Bildschirmleser außer dem Datum sagt. */
export function tagKnopf(iso, an, aktion, inhalt = '', dazu = '') {
  return `<button type="button" class="tag" data-aktion="${aktion}" data-key="${iso}" aria-pressed="${an}" aria-label="${[tagKurz(iso), dazu].filter(Boolean).join(', ')}">
  <span class="klein">${wochentag(iso)}</span><b>${alsDatum(iso).getDate()}</b>${inhalt}</button>`;
}

/** Warnung mit Symbol, der Grund darunter: { text, grund }; mehrere Gründe als Liste stehen untereinander. */
const warnFlaeche = ({ text, grund }) => `<div class="planwarnung">${warnung}<div><b>${esc(text)}</b>${[grund].flat().filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('')}</div></div>`;

/** Zwei Warnungen, darunter „und 2 weitere Warnungen"; ein Tipp darauf (`aktion`) klappt sie darunter auf. */
export function warnFlaechen(warnungen, { offen, aktion, key }) {
  const mehr = warnungen.length - 2;
  const flaechen = warnungen.map(warnFlaeche);
  if (mehr <= 0) return flaechen.join('');
  return `${flaechen.slice(0, 2).join('')}<button type="button" class="mehrwarnungen" data-aktion="${aktion}"${key ? ` data-key="${key}"` : ''} aria-expanded="${offen}">`
    + `<span>und ${mehr} weitere ${mehr > 1 ? 'Warnungen' : 'Warnung'}</span>${pfeil}</button>${offen ? flaechen.slice(2).join('') : ''}`;
}

/**
 * Platz für Ablaufzeile und Meldung in jedem modalen Blatt; gefüllt wird er von teile/unterezeile.js und hinweis.js. Ein
 * Blatt mit eigenem Kopf setzt ihn selbst darunter.
 */
export const blattlage = '<div class="blattlage"><div data-ablauf></div><div data-meldung></div></div>';

/** Blatt von unten; ein Tipp daneben löst die Aktion `blattZu` aus. */
export const bogen = (name, inhalt, klasse = 'bogen') => `<div class="abdeckung" data-aktion="blattZu"></div>
  <div class="${klasse}" role="dialog" aria-modal="true" aria-label="${esc(name)}" tabindex="-1">`
  + `${klasse.startsWith('bogen') ? '<span class="griff" aria-hidden="true"></span>' : ''}${inhalt.includes(blattlage) ? '' : blattlage}${inhalt}</div>`;

export const LEERER_PLAN = 'Noch nichts geplant. Öffne ein Rezept und tippe auf „Einplanen".';
