// „Selbst machen oder zukaufen?" auf der Einkaufsseite (plan/zukauf.md): was jede der beiden Antworten für die Liste heißt. Rein, ändert nichts.
import { dauer, kurz, mengeText } from '../helfer.js';
import { addiere } from './posten.js';
import { alsZeile, teilPosten, wirdGekauft, zukaufbare } from './einkauf.js';

/** So viele Zeichen fasst eine Zeile der Karte am iPhone (14 px); die Folgezeile hat höchstens zwei davon. */
const ZEILE = 40;

/** „200 g Nudelteig, frisch": ein Posten, wie er in der Liste steht. `grundwort`: nur bis zum Komma, für Aufzählungen. */
function alsText(posten, grundwort = false) {
  const { menge, einheit, name } = alsZeile({ ...posten, teile: [] });
  return [menge != null && mengeText(menge, einheit), grundwort ? name.split(',')[0] : name].filter(Boolean).join(' ');
}

/** „Vorsatz: a, b und 2 weitere": so viele Namen, wie in `platz` Zeichen passen, mindestens einer. */
export function aufzaehlung(vorsatz, namen, platz) {
  const text = (n) => `${vorsatz}: ${namen.slice(0, n).join(', ')}${n < namen.length ? ` und ${namen.length - n} weitere` : ''}`;
  let n = namen.length;
  while (n > 1 && text(n).length > platz) n--;
  return text(n);
}

/** Was der Teil selbst gemacht braucht: `liste` (Texte mit Menge, gleiche Ware zusammengezählt) und `vorrat` (Namen wie im Rezept). */
function selbstBedarf(r, b) {
  const liste = new Map();
  const vorrat = new Set();
  for (const posten of teilPosten(r, b, false)) {
    if (posten.vorrat) { vorrat.add(posten.zutat.name.split(',')[0]); continue; }
    if (!liste.has(posten.key)) liste.set(posten.key, { ...posten, menge: null });
    const zeile = liste.get(posten.key);
    zeile.anders ||= posten.anders;
    addiere(zeile, posten);
  }
  return { liste: [...liste.values()].map((x) => alsText(x, true)), vorrat: [...vorrat] };
}

/** Die Folgezeilen unter „Selbst machen": höchstens zwei Zeilen Text, der Rest als „und N weitere". */
function selbstFolgen(r, b) {
  const { liste, vorrat } = selbstBedarf(r, b);
  if (!liste.length) return vorrat.length ? [aufzaehlung('Alles aus dem Vorrat', vorrat, 2 * ZEILE)] : [];
  if (!vorrat.length) return [aufzaehlung('Auf die Liste', liste, 2 * ZEILE)];
  return [aufzaehlung('Auf die Liste', liste, ZEILE), aufzaehlung('Aus dem Vorrat', vorrat, ZEILE)];
}

/**
 * Die Wahl für einen Teil: { kaufen, zukaufen: { titel, folgen }, selbst: { titel, folgen } }. `kaufen`: wie gerade entschieden ist;
 * `folgen`: die Zeilen darunter. Mengen gelten für die Portionen des Gerichts.
 */
export function zukaufWahl(r, b) {
  const ware = teilPosten(r, b, true).map((x) => alsText(x)).join(', ');
  return {
    kaufen: wirdGekauft(r, b),
    zukaufen: { titel: 'Zukaufen', folgen: [`${ware}, auf die Liste`] },
    selbst: { titel: ['Selbst machen', b.arbeit && `${dauer(b.arbeit)} Arbeit`].filter(Boolean).join(' · '), folgen: selbstFolgen(r, b) }
  };
}

/** Alle offenen Wahlen dieser Gerichte, in ihrer Reihenfolge: { r, b, fuer, …zukaufWahl }. `einzeln`: Die Liste meint nur ein Gericht, es wird nicht genannt. */
export const zukaufWahlen = (rezepte, einzeln) => zukaufbare(rezepte)
  .map(({ r, b }) => ({ r, b, fuer: einzeln ? '' : `für ${kurz(r)}`, ...zukaufWahl(r, b) }));
