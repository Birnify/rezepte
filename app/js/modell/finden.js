// Rezepte finden (konzept-verbesserung.md 9.1, 9.2): Suche, Kategorie und Filter zusammen, dazu die Reihenfolge und die Trefferzeile.
// Eine Auswahl ist { suche, kategorie, filter }: höchstens eine Kategorie (null: alle), höchstens eine Zeit, dazu die Merkmale.
import { anzahl, kurz } from '../helfer.js';
import { daten } from './rezepte.js';
import { trefferRang, trefferImNamen, unbekannteWorte } from './suche.js';

export const KATEGORIEN = ['Vorspeise', 'Hauptspeise', 'Dessert', 'Backen', 'Beilage', 'Soßen', 'Fonds'];
/**
 * Die Zeitfilter fragen „Was steht in einer halben Stunde auf dem Tisch?": Sie zählen die ganze Zeit von jetzt bis zum Servieren
 * (`zeiten.gesamt`, also auch Kühlen, Ruhen, Einkochen) und zeigen nur, was man isst. Soßen, Fonds und Gebackenes kommen nur, wenn
 * ihre Kategorie gewählt ist (Sören, 29.12.2026).
 */
export const ZEIT_KATEGORIEN = ['Vorspeise', 'Hauptspeise', 'Dessert', 'Beilage'];
/** Mit `minuten` eine Zeit, sonst ein Merkmal, das am Rezept steht. */
export const FILTER = [
  { id: 'bis30', name: 'bis 30 Min.', minuten: 30 },
  { id: 'bis60', name: 'bis 60 Min.', minuten: 60 },
  { id: 'vegetarisch', name: 'vegetarisch' },
  { id: 'vorbereitbar', name: 'vorbereitbar' }
];
export const ALLES = { suche: '', kategorie: null, filter: [] };

const gewaehlt = ({ filter }) => FILTER.filter((f) => filter.includes(f.id));
const zeitVon = (auswahl) => gewaehlt(auswahl).find((f) => f.minuten);

/** Noch einmal dieselbe Kategorie heißt wieder alle. */
export const schalteKategorie = (auswahl, kategorie) => ({ ...auswahl, kategorie: kategorie && kategorie !== auswahl.kategorie ? kategorie : null });
/** An oder aus; eine Zeit löst die andere ab. */
export function schalteFilter(auswahl, id) {
  const { filter } = auswahl;
  if (filter.includes(id)) return { ...auswahl, filter: filter.filter((x) => x !== id) };
  const zeit = !!FILTER.find((f) => f.id === id)?.minuten;
  return { ...auswahl, filter: [...filter.filter((x) => !(zeit && FILTER.find((f) => f.id === x)?.minuten)), id] };
}
export const ohneFilter = (auswahl) => ({ ...ALLES, suche: auswahl.suche });
export const gefiltert = ({ kategorie, filter }) => !!kategorie || filter.length > 0;
const eingeengt = (auswahl) => gefiltert(auswahl) || !!auswahl.suche.trim();

/**
 * Die Zeit auf der Karte: { gesamt, amTag, vorbereitung }. `gesamt`: von jetzt bis zum Servieren; `vorbereitung`: Ein Teil liegt an
 * einem früheren Tag, dann sagt `amTag`, was am Tag des Essens bleibt.
 */
export function kartenZeit(r) {
  const tage = r.bausteine.map((b) => b.vorab?.tage || 0);
  return { gesamt: r.zeiten?.gesamt ?? null, amTag: r.zeiten?.amTag ?? null, vorbereitung: Math.max(0, ...tage) > Math.min(...tage) };
}

const passt = (r, f, kategorie) => (f.minuten
  ? (r.zeiten?.gesamt ?? Infinity) <= f.minuten && (!!kategorie || ZEIT_KATEGORIEN.includes(r.kategorie))
  : !!r.merkmale?.includes(f.id));

/** Mit Zeitfilter das Kürzeste zuerst, sonst was im Namen steht, dann Wortanfänge vor Treffern im Wortinneren; bei Gleichstand nach Namen. */
export function trefferListe(auswahl) {
  const { suche, kategorie } = auswahl;
  const filter = gewaehlt(auswahl);
  const vertippt = unbekannteWorte(daten.rezepte, suche);
  const nachZeit = zeitVon(auswahl) ? (a, b) => a.r.zeiten.gesamt - b.r.zeiten.gesamt : () => 0;
  return daten.rezepte
    .filter((r) => (!kategorie || r.kategorie === kategorie) && filter.every((f) => passt(r, f, kategorie)))
    .map((r) => ({ r, rang: trefferRang(r, suche, vertippt), name: trefferImNamen(r, suche) })).filter((x) => x.rang != null)
    .sort((a, b) => nachZeit(a, b) || b.name - a.name || a.rang - b.rang || kurz(a.r).localeCompare(kurz(b.r), 'de')).map((x) => x.r);
}

/**
 * Die Zeile über den Treffern: { titel, text }, null ohne Suche und Filter. „5 Rezepte" und „Vorspeise, bis 30 Min. · kürzeste zuerst",
 * bei einem Tippfehler „ähnlich wie „Spazle"", bei nichts „Nichts gefunden" und „für „Kürbis" in Dessert, bis 30 Min.".
 */
export function trefferZeile(auswahl, n) {
  if (!eingeengt(auswahl)) return null;
  const { kategorie } = auswahl;
  const wort = auswahl.suche.trim() && `„${auswahl.suche.trim()}"`;
  const namen = gewaehlt(auswahl).map((f) => f.name);
  const liste = (...teile) => teile.filter(Boolean).join(', ');
  const vertippt = unbekannteWorte(daten.rezepte, auswahl.suche);
  const aehnlich = vertippt.length > 0 && daten.rezepte.some((r) => trefferRang(r, auswahl.suche, vertippt) != null);
  if (!n) return { titel: 'Nichts gefunden', text: liste([wort && `für ${wort}`, kategorie && `in ${kategorie}`].filter(Boolean).join(' '), ...namen) };
  return { titel: anzahl(n, 'Rezept', 'Rezepte'), text: [liste(aehnlich ? `ähnlich wie ${wort}` : wort, kategorie, ...namen), n > 1 && zeitVon(auswahl) && 'kürzeste zuerst'].filter(Boolean).join(' · ') };
}
