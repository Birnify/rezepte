// Wie groß der Schnellkochtopf für die gestellte Portionszahl sein muss. `portionenBis` im Rezept sagt, bis zu welcher Zahl der Topf
// reicht, den es nennt („Schnellkochtopf (6 l)"). Begrenzt wird nichts: Wer mehr kocht, erfährt die Größe oder kocht in Durchgängen.
import { zahl } from '../helfer.js';
import { portionen, passendeZahl, ansaetze } from './rezepte.js';

const DRUCKTOPF = /schnellkochtopf|vitaquick/i;
const LITER = /(\d+(?:,\d+)?)\s*l(?:iter)?(?!\p{L})/iu;
/** Übliche Größen in Litern. */
const GROESSEN = [2.5, 3, 4.5, 6, 8, 10, 12];
/** Gilt, wenn das Rezept keine Größe nennt. */
const OHNE_ANGABE = 6;

export const istDrucktopf = (name) => DRUCKTOPF.test(name);
/** Die Liter aus dem Gerätenamen; null, wenn es kein Schnellkochtopf ist oder keine dastehen. */
export const topfLiter = (name) => { const m = istDrucktopf(name) && name.match(LITER); return m ? Number(m[1].replace(',', '.')) : null; };
/** Die Schnellkochtöpfe eines Rezepts, auch die nur am Teil genannten. */
export const drucktoepfe = (r) => [...new Set([...(r.geraete ?? []), ...r.bausteine.flatMap((b) => b.geraete ?? [])])].filter(istDrucktopf);

/**
 * { liter, reicht, durchgaenge, genannt } für `n` Portionen, null ohne `portionenBis`. `genannt`: die Liter des Topfs im Rezept; `liter`:
 * die nötige übliche Größe, null über der größten; `durchgaenge`: so oft kocht man im genannten Topf.
 */
export function topfBedarf(r, n = portionen(r)) {
  if (!r.portionenBis) return null;
  const genannt = drucktoepfe(r).map(topfLiter).find(Boolean) ?? OHNE_ANGABE;
  // In Ansätzen wächst die Menge in Sprüngen: Die vierte Portion verdoppelt schon alles.
  const mal = r.ansatz ? ansaetze(r, n) / ansaetze(r, r.portionenBis) : passendeZahl(r, n) / r.portionenBis;
  if (mal <= 1 + 1e-9) return { liter: genannt, reicht: true, durchgaenge: 1, genannt };
  return { liter: GROESSEN.find((x) => x >= genannt * mal - 1e-9) ?? null, reicht: false, durchgaenge: Math.ceil(mal - 1e-9), genannt };
}

/** Der Satz am Portionsregler und beim Bereitstellen, wenn der Topf des Rezepts nicht reicht, sonst leer. */
export function topfHinweis(r, n = portionen(r)) {
  const bedarf = topfBedarf(r, n);
  if (!bedarf || bedarf.reicht) return '';
  const { liter, durchgaenge, genannt } = bedarf;
  return `${liter ? `Dafür braucht es einen Schnellkochtopf mit ${zahl(liter)} l.` : 'Dafür reicht kein üblicher Schnellkochtopf.'}`
    + ` ${liter ? 'Oder im' : 'Im'} ${zahl(genannt)}-l-Topf in ${durchgaenge} Durchgängen kochen.`;
}

/** Der Gerätename, wie er in der Liste steht: am Schnellkochtopf mit der Größe, die das anspruchsvollste dieser Gerichte braucht. */
export function topfName(name, rezepte) {
  if (!istDrucktopf(name)) return name;
  const zuKlein = rezepte.map((r) => topfBedarf(r)).filter((x) => x && !x.reicht);
  if (!zuKlein.length) return name;
  const liter = Math.max(...zuKlein.map((x) => x.liter ?? Infinity));
  const groesse = liter === Infinity ? `mehr als ${zahl(GROESSEN.at(-1))} l` : `${zahl(liter)} l`;
  return LITER.test(name) ? name.replace(LITER, groesse) : `${name.replace(/\s*\([^()]*\)$/, '')} (${groesse})`;
}
