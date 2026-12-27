const HTML_ZEICHEN = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (z) => HTML_ZEICHEN[z]);

/**
 * Das Vorschaubild zu `x.bild` (Rezept oder Teil): bilder/klein/<derselbe Pfad>. Die Farbe dahinter unterscheidet Fassungen
 * des Fotos: Ein ausgetauschtes Foto hat eine andere und damit eine neue Adresse. Ohne `bildfarbe` gibt es kein Vorschaubild.
 */
export const kleinesFoto = (x) => (x.bild && x.bildfarbe
  ? `${x.bild.replace(/^bilder\//, 'bilder/klein/')}?${x.bildfarbe.slice(1)}`
  : x.bild || null);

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
/** Mit Jahr, aus einem Zeitpunkt: „26.12.2026" */
export const datumMitJahr = (ms) => { const d = new Date(ms); return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`; };
/** „Sa 2.1." */
export const tagDatum = (iso) => { const d = alsDatum(iso); return `${wochentag(iso)} ${d.getDate()}.${d.getMonth() + 1}.`; };
/** Für enge Knöpfe: „Sa 27." in den nächsten 7 Tagen, sonst mit Monat „Sa 2.1." */
export const tagKnapp = (iso) => (iso >= heute() && iso < tagPlus(heute(), 7) ? `${wochentag(iso)} ${alsDatum(iso).getDate()}.` : tagDatum(iso));
/** Heute und die 13 Tage danach. */
export const vierzehnTage = () => Array.from({ length: 14 }, (_, i) => tagPlus(heute(), i));
export const uhrMinus = (zeit, minuten) => {
  const [h, m] = zeit.split(':').map(Number);
  const x = (((h * 60 + m - minuten) % 1440) + 1440) % 1440;
  return `${zwei(Math.floor(x / 60))}:${zwei(x % 60)}`;
};

export function dauer(min) {
  if (min == null) return '–';
  if (min < 60) return `${min} Min.`;
  const h = Math.floor(min / 60);
  return min % 60 ? `${h} Std. ${min % 60} Min.` : `${h} Std.`;
}

export const zahl = (n) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 });

/** Menge mit Faktor umrechnen und küchentauglich runden. */
export function skaliere(menge, faktor, einheit) {
  if (menge == null) return null;
  if (faktor === 1) return menge;
  const x = menge * faktor;
  const e = (einheit || '').toLowerCase();
  const raster = (s) => Math.max(s, Math.round(x / s) * s);
  if (e === 'g' || e === 'ml') return x >= 250 ? raster(10) : x >= 50 ? raster(5) : x >= 10 ? raster(1) : raster(0.5);
  if (e === 'kg' || e === 'l') return raster(0.05);
  return x >= 10 ? raster(1) : raster(0.5);
}

/** Menge einer Zutat beim Umrechnen: „fest" bleibt, „ganz" wird auf ganze Stücke aufgerundet. */
export function zutatMenge(zutat, faktor) {
  const { menge, einheit, skalierung } = zutat;
  if (menge == null || faktor === 1 || skalierung === 'fest') return menge ?? null;
  if (skalierung === 'ganz') return Math.max(1, Math.ceil(menge * faktor - 1e-9));
  return skaliere(menge, faktor, einheit);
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

export function mengeText(menge, einheit) {
  if (menge == null) return einheit || '';
  let m = menge;
  let e = einheit || '';
  if (m >= 1000 && e === 'g') { m /= 1000; e = 'kg'; }
  if (m >= 1000 && e === 'ml') { m /= 1000; e = 'l'; }
  return e ? `${zahl(m)} ${e}` : zahl(m);
}

/** „1 Gericht" / „3 Gerichte" */
export const anzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

/** „1 Gericht" / „3 Gerichte"; `viele` für andere Fälle („von 3 Gerichten"). */
export const gerichte = (n, viele = 'Gerichte') => anzahl(n, 'Gericht', viele);

export const portionenText = (n) => `${zahl(n)} ${n === 1 ? 'Portion' : 'Portionen'}`;

export const grossAnfang = (s) => s.charAt(0).toLocaleUpperCase('de') + s.slice(1);

/** Eine Kennung zum Lesen, wo der Name fehlt: „wiener-schnitzel" → „Wiener schnitzel". */
export const lesbar = (id) => grossAnfang(String(id ?? '').replace(/[-_\s]+/g, ' ').trim());

/** Name eines Rezepts, wie er in Listen steht. */
export const kurz = (r) => r.kurztitel || r.titel;
