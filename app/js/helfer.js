const HTML_ZEICHEN = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (z) => HTML_ZEICHEN[z]);

/**
 * Das Vorschaubild zu `x.bild` (Rezept oder Teil): bilder/klein/<derselbe Pfad>. Die Farbe dahinter unterscheidet Fassungen
 * des Fotos: Ein ausgetauschtes Foto hat eine andere und damit eine neue Adresse. Ohne `bildfarbe` gibt es kein Vorschaubild.
 */
export const kleinesFoto = (x) => (x.bild && x.bildfarbe
  ? `${x.bild.replace(/^bilder\//, 'bilder/klein/')}?${x.bildfarbe.slice(1)}`
  : x.bild || null);

/** Kontrast zweier Farben #RRGGBB nach WCAG, 1 bis 21. */
export function kontrast(a, b) {
  const licht = (farbe) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(farbe.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl + 0.05;
  };
  return Math.max(licht(a), licht(b)) / Math.min(licht(a), licht(b));
}
const SCHWARZ = '#111111';
const WEISS = '#FFFFFF';
/** Die Schrift, die auf dieser Farbe besser zu lesen ist: Schwarz oder Weiß. Danach richten sich App und `pruefen.mjs`. */
export const schriftAuf = (farbe) => (kontrast(farbe, SCHWARZ) > kontrast(farbe, WEISS) ? SCHWARZ : WEISS);

/** **…** wird halbfett und nicht umbrochen. */
export const fett = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

const TAGE = ['So.', 'Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.'];
const zwei = (n) => String(n).padStart(2, '0');

export const isoTag = (d) => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
export const heute = () => isoTag(new Date());
export const alsDatum = (iso) => { const [j, m, t] = iso.split('-').map(Number); return new Date(j, m - 1, t); };
export const tagMinus = (iso, n) => { const d = alsDatum(iso); d.setDate(d.getDate() - n); return isoTag(d); };
export const tagKurz = (iso) => { const d = alsDatum(iso); return `${TAGE[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.`; };
export const wochentag = (iso) => TAGE[alsDatum(iso).getDay()].slice(0, 2);
export const tagPlus = (iso, n) => tagMinus(iso, -n);
/** Wie viele Tage `bis` nach `von` liegt. */
export const tageZwischen = (von, bis) => Math.round((alsDatum(bis) - alsDatum(von)) / 86400000);
/** Mit Jahr, aus einem Zeitpunkt oder Datum: „26.12.2026" */
export const datumMitJahr = (zeit) => { const d = new Date(zeit); return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`; };
/** „Sa 2.1." */
export const tagDatum = (iso) => { const d = alsDatum(iso); return `${wochentag(iso)} ${d.getDate()}.${d.getMonth() + 1}.`; };
/** Für enge Knöpfe: „Sa 27." in den nächsten 7 Tagen, sonst mit Monat „Sa 2.1." */
export const tagKnapp = (iso) => (iso >= heute() && iso < tagPlus(heute(), 7) ? `${wochentag(iso)} ${alsDatum(iso).getDate()}.` : tagDatum(iso));
/** Heute und die Tage danach, zusammen `n`. */
export const tageAbHeute = (n) => Array.from({ length: n }, (_, i) => tagPlus(heute(), i));

export function dauer(min) {
  if (min == null) return '–';
  if (min < 60) return `${min} Min.`;
  const h = Math.floor(min / 60);
  return min % 60 ? `${h} Std. ${min % 60} Min.` : `${h} Std.`;
}

export const zahl = (n) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 });

/**
 * Menge mit Faktor umrechnen und küchentauglich runden, nie auf 0. Gezähltes (ohne Einheit, „Stück") wird ganz, mit einer
 * Hälfte in `menge` oder `basis` (der Menge der Zutatenliste) halb. Kleine Mengen runden feiner, damit 0,25 g Hefe nicht 0,5 g werden.
 */
export function skaliere(menge, faktor, einheit, basis = menge) {
  if (menge == null) return null;
  if (faktor === 1) return menge;
  const x = menge * faktor;
  const e = (einheit || '').toLowerCase();
  // Die 1e-9: 0,15 / 0,05 ist im Rechner knapp unter 3.
  const raster = (s) => Math.max(s, Math.round(x / s + 1e-9) * s);
  if (e === 'g' || e === 'ml') return raster(x >= 250 ? 10 : x >= 50 ? 5 : x >= 10 ? 1 : x >= 3 ? 0.5 : x >= 1 ? 0.1 : x >= 0.1 ? 0.05 : 0.01);
  if (e === 'kg' || e === 'l') return raster(x >= 0.25 ? 0.05 : x >= 0.05 ? 0.005 : 0.001);
  if (x >= 10 || e === 'prise' || e === 'prisen') return raster(1);
  if (e === 'el') return raster(x >= 1 ? 0.5 : x >= 0.5 ? 0.25 : 1 / 12);
  if (e === 'tl') return raster(x >= 1 ? 0.5 : x >= 0.2 ? 0.25 : 0.125);
  if (!e || e === 'stück') return raster([menge, basis].every(Number.isInteger) ? 1 : 0.5);
  // Packungen lassen sich vierteln: ein halber Bund für die halbe Portion ist ein Viertel.
  if (['bund', 'dose', 'dosen', 'päckchen', 'packung', 'glas', 'becher'].includes(e)) return raster(x >= 1 ? 0.5 : 0.25);
  return raster(0.5);
}

/** Menge einer Zutat beim Umrechnen: „fest" bleibt, „ganz" wird auf ganze Stücke aufgerundet. */
export function zutatMenge(zutat, faktor) {
  const { menge, einheit, skalierung, basis } = zutat;
  if (menge == null || faktor === 1 || skalierung === 'fest') return menge ?? null;
  if (skalierung === 'ganz') return Math.max(1, Math.ceil(menge * faktor - 1e-9));
  return skaliere(menge, faktor, einheit, basis);
}

/** Timerdauer in Minuten, Sekunden als Dezimalminute: 2.75 wird „2:45". */
export function minutenText(min) {
  const s = Math.round(min * 60);
  return s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s / 60}`;
}

/** Dauer eines Timers: „45 Min.", ganze Stunden ab zwei als „36 Std." */
export const timerDauer = (min) => (min >= 120 && min % 60 === 0 ? dauer(min) : `${minutenText(min)} Min.`);

/** Für halbbreite Knöpfe am Telefon: „3:30 Std." statt „210 Min.", sonst wie `timerDauer`. */
export const timerKurz = (min) => (min >= 120 && Number.isInteger(min) && min % 60 ? `${Math.floor(min / 60)}:${zwei(min % 60)} Std.` : timerDauer(min));

/** „1,5 kg", „2 Zehen"; was in seiner Einheit unhandlich klein ist, in der nächstkleineren: „75 g", „0,5 TL", „1 Prise". */
export function mengeText(menge, einheit) {
  if (menge == null) return einheit || '';
  let m = menge;
  let e = einheit || '';
  if (m >= 1000 && e === 'g') { m /= 1000; e = 'kg'; }
  if (m >= 1000 && e === 'ml') { m /= 1000; e = 'l'; }
  if (m < 0.1 && (e === 'kg' || e === 'l')) { m *= 1000; e = e === 'kg' ? 'g' : 'ml'; }
  if (m < 0.4 && e === 'EL') { m = Math.round(m * 12) / 4; e = 'TL'; }
  if (m < 0.2 && e === 'TL') return '1 Prise';
  return e ? `${zahl(m)} ${e}` : zahl(m);
}

/** „1 Gericht" / „3 Gerichte" */
export const anzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

/** „1 Gericht" / „3 Gerichte"; `viele` für andere Fälle („von 3 Gerichten"). */
export const gerichte = (n, viele = 'Gerichte') => anzahl(n, 'Gericht', viele);

/** So lang darf „Meine Notiz" sein, in Zeichen. */
export const NOTIZ_HOECHSTENS = 280;

/** Eine Portionszahl, auf halbe gerundet: Ein Fond ergibt 1,9 l, das sind „2 Portionen". Gerechnet wird mit der genauen. */
export const portionenZahl = (n) => zahl(Math.max(0.5, Math.round(n * 2) / 2));
export const portionenText = (n) => `${portionenZahl(n)} ${portionenZahl(n) === '1' ? 'Portion' : 'Portionen'}`;
/** „4 + 2 Portionen": je Hauptspeise eine Zahl, wenn sie gleichzeitig auf den Tisch kommen. */
export const summeText = (zahlen) => `${zahlen.map(portionenZahl).join(' + ')} Portionen`;
/** „Bifteki, Curry und Steak" */
export const aufzaehlung = (namen) => (namen.length < 2 ? namen.join('') : `${namen.slice(0, -1).join(', ')} und ${namen.at(-1)}`);

export const grossAnfang = (s) => s.charAt(0).toLocaleUpperCase('de') + s.slice(1);

/** Eine Kennung zum Lesen, wo der Name fehlt: „wiener-schnitzel" → „Wiener schnitzel". */
export const lesbar = (id) => grossAnfang(String(id ?? '').replace(/[-_\s]+/g, ' ').trim());

/** Name eines Rezepts, wie er in Listen steht. */
export const kurz = (r) => r.kurztitel || r.titel;
