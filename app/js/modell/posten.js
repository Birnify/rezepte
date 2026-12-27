// Aus einer Zutat wird ein Posten zum Kaufen (konzept-verbesserung.md 7.4): welche Ware, in welcher Einheit, wie viel.
// Rein, ohne Stand. Die Tabelle steht in daten/umrechnung.json: { Name: { gramm?, einheit?, kauf?, teilVon?, ohneMenge? } }
//   gramm    Gewicht je Stück, Zehe, Zweig …; `ml` ist die Dichte und gilt auch für EL und TL
//   einheit  worin die Ware gekauft wird
//   kauf     die Ware, wenn man sie anders kauft, als das Rezept sie nennt („Butter, kalt" → „Butter")
//   teilVon  wie `kauf`, aber nur ein Teil der Ware: Verschiedene Teile stecken in demselben Stück. 4 Eigelb und 3 Eiweiß sind 4 Eier,
//            4 Eigelb und 3 Eier sind 7. Welcher Teil es ist, sagt das Hauptwort: „Eigelb, Größe L" ist auch Eigelb.
//   ohneMenge  [Einheiten], in denen es zu wenig ist, um eine Kaufmenge zu nennen: „8 Pfefferkörner" → „Pfefferkörner"
import { zutatMenge } from '../helfer.js';
import { beugeName } from './beugung.js';
import { daten } from './rezepte.js';

/** Schreibweisen je Einheit: zuerst Einzahl, dann Mehrzahl, dann weitere. */
const EINHEITEN = [
  ['Zehe', 'Zehen'], ['Zweig', 'Zweige'], ['Stück', 'Stück', 'Stk.', 'Stk'], ['Blatt', 'Blätter'], ['Bund', 'Bund', 'Bd.'],
  ['Prise', 'Prisen'], ['Scheibe', 'Scheiben'], ['Dose', 'Dosen'], ['Päckchen', 'Päckchen', 'Pck.', 'Pkg.'],
  ['Glas', 'Gläser'], ['Stange', 'Stangen'], ['Knolle', 'Knollen'], ['Becher', 'Becher'], ['Tasse', 'Tassen']
];
const GRUNDEINHEIT = { kg: 'g', l: 'ml' };
const LOEFFEL = { ml: 1, TL: 5, EL: 15 };
/** Davon kauft man nur ganze; was höchstens so viel zu wenig ist, reicht. */
const GEZAEHLT = new Set(['', ...EINHEITEN.map(([x]) => x).filter((x) => x !== 'Prise')]);
const REICHT = 0.15;

export const runde = (x, stellen = 2) => Math.round(x * 10 ** stellen) / 10 ** stellen;
/** Jede Schreibweise wird zur Einzahl, damit sich gleiche Einheiten zusammenzählen. */
const einzahl = (einheit) => EINHEITEN.find((w) => w.some((x) => x.toLowerCase() === einheit.toLowerCase()))?.[0] ?? einheit;
/** Passend zur Menge: „1 Zehe", „3 Zehen". */
export const gebeugt = (menge, einheit) => (menge > 1 && EINHEITEN.find(([x]) => x === einheit)?.[1]) || einheit;

/** Menge einer Zutat mit Faktor; kg und l werden zu g und ml, damit sich alles addieren lässt. */
export function grundMenge(zutat, f) {
  const menge = zutatMenge(zutat, f);
  const einheit = einzahl(zutat.einheit || '');
  if (!Object.hasOwn(GRUNDEINHEIT, einheit)) return { menge, einheit };
  return { menge: menge == null ? null : menge * 1000, einheit: GRUNDEINHEIT[einheit] };
}

/** „Zwiebeln" und „Zwiebel" sind ein Posten: Der Schlüssel „name|einheit" nennt die Einzahl. */
export const postenVon = (name, einheit) => `${beugeName(name, 1, einheit)}|${einheit}`.toLowerCase();
/** Auch ein Schlüssel, den eine frühere Fassung mit der Mehrzahl gespeichert hat. */
export const alsPosten = (key) => { const i = key.lastIndexOf('|'); return i < 0 ? key : postenVon(key.slice(0, i), key.slice(i + 1)); };
/** Unter welchem Wort eine Ware in der Tabelle, im Verzeichnis und bei den Abteilungen steht. */
export const warenwort = (name) => beugeName(name, 1).toLowerCase();

/** Die Einheit, in der eine Ware gekauft wird, wenn die Tabelle keine nennt; undefined: Die Rezepte nennen Unvereinbares. */
function gemeinsameEinheit(einheiten) {
  const ohnePrise = [...einheiten].filter((e) => e !== 'Prise').map((e) => (e === 'Stück' ? '' : e));
  if (!ohnePrise.length) return einheiten.size ? 'Prise' : '';
  const alle = new Set(ohnePrise);
  if (alle.size === 1) return einheiten.has('') || !einheiten.has('Stück') ? ohnePrise[0] : 'Stück';
  if (![...alle].every((e) => LOEFFEL[e])) return undefined;
  return alle.has('ml') ? 'ml' : 'TL';
}

/** Tabelle und Rezepte, nach Warenwort: { tabelle, einheiten }. Ändert sich nur, wenn neue Daten geladen werden. */
let gemerkt = {};
function verzeichnis() {
  const { rezepte, umrechnung } = daten;
  if (gemerkt.rezepte === rezepte && gemerkt.umrechnung === umrechnung) return gemerkt;
  const tabelle = new Map(Object.entries(umrechnung).map(([name, { teilVon, ...x }]) => [
    warenwort(name), { name, ...x, ...(teilVon && { kauf: teilVon, teil: warenwort(name.split(',')[0]) }) }
  ]));
  const genannt = new Map();
  for (const r of rezepte) for (const b of r.bausteine) for (const zutat of [...b.zutaten, b.zukaufen].filter(Boolean)) {
    const wort = warenwort(tabelle.get(warenwort(zutat.name))?.kauf ?? zutat.name);
    if (!genannt.has(wort)) genannt.set(wort, new Set());
    if (zutat.menge != null) genannt.get(wort).add(grundMenge(zutat, 1).einheit);
  }
  gemerkt = { rezepte, umrechnung, tabelle, einheiten: new Map([...genannt].map(([wort, e]) => [wort, gemeinsameEinheit(e)])) };
  return gemerkt;
}

/** Die Ware hinter dem Namen, wie sie im Einkauf heißt. */
export const wareVon = (name) => {
  const { tabelle } = verzeichnis();
  const kauf = tabelle.get(warenwort(name))?.kauf;
  return kauf ?? tabelle.get(warenwort(name))?.name ?? name;
};

/** Gramm je Einheit; undefined, wenn die Tabelle es nicht weiß. */
const grammJe = (gramm, einheit) => (einheit === 'g' ? 1 : LOEFFEL[einheit] ? gramm.ml * LOEFFEL[einheit] || undefined : gramm[einheit || 'Stück']);

/** `menge` in `von` als Menge in `nach`; undefined, wenn sich das nicht umrechnen lässt. */
function umgerechnet(menge, von, nach, quelle, ziel) {
  if (von === nach || (GEZAEHLT.has(von) && (von || 'Stück') === (nach || 'Stück'))) return menge;
  if (LOEFFEL[von] && LOEFFEL[nach]) return (menge * LOEFFEL[von]) / LOEFFEL[nach];
  // Das Gewicht unter dem Namen im Rezept geht vor: 40 g Zitronensaft sind eine Zitrone, auch wenn die ganze 100 g wiegt.
  const gramm = { ...ziel?.gramm, ...quelle?.gramm };
  const [a, b] = [grammJe(gramm, von), grammJe(gramm, nach)];
  return a && b ? (menge * a) / b : undefined;
}

/**
 * Eine Menge unter einem Rezeptnamen als Posten zum Kaufen: { key, name, einheit, menge, anders, teil? }. `menge` null: ohne Zahl; auch
 * eine Prise, wo die Ware sonst gewogen oder gezählt wird, und was die Tabelle `ohneMenge` nennt. `anders`: Die Zahl ist umgerechnet. `teil`: welcher Teil der Ware, siehe `teilVon`;
 * zusammengezählt wird mit `addiere`. Was sich nicht umrechnen lässt, behält seine Einheit und wird eine eigene Zeile.
 */
export function alsKauf(name, menge, einheit) {
  const { tabelle, einheiten } = verzeichnis();
  const ware = wareVon(name);
  const ziel = tabelle.get(warenwort(ware));
  const tafel = ziel?.einheit === 'Stück' ? '' : ziel?.einheit;
  const nach = tafel ?? einheiten.get(warenwort(ware)) ?? (ziel?.gramm ? 'g' : einheit);
  const quelle = tabelle.get(warenwort(name));
  const posten = (e, m, anders = false) => ({ key: postenVon(ware, e), name: ware, einheit: e, menge: m, anders, ...(quelle?.teil && { teil: quelle.teil }) });
  if (menge == null || (einheit === 'Prise' && nach !== 'Prise') || quelle?.ohneMenge?.includes(einheit || 'Stück')) return posten(nach, null);
  const neu = umgerechnet(menge, einheit, nach, quelle, ziel);
  return neu === undefined ? posten(einheit, menge) : posten(nach, neu, neu !== menge);
}
/** Eine Zutat des Rezepts als Posten, umgerechnet auf die Portionen. */
export function kaufPosten(zutat, f) {
  const { menge, einheit } = grundMenge(zutat, f);
  return alsKauf(zutat.name, menge, einheit);
}
/**
 * Zählt einen Posten zu `summe` { menge, geteilt? } dazu. Von den Teilen einer Ware zählt nur der, von dem am meisten gebraucht wird;
 * `geteilt` hält fest, wie viel von welchem.
 */
export function addiere(summe, { menge, teil }) {
  if (menge == null) return summe;
  let mehr = menge;
  if (teil) {
    const geteilt = (summe.geteilt ??= {});
    const bisher = Math.max(0, ...Object.values(geteilt));
    geteilt[teil] = (geteilt[teil] ?? 0) + menge;
    mehr = Math.max(bisher, geteilt[teil]) - bisher;
  }
  summe.menge = (summe.menge ?? 0) + mehr;
  return summe;
}
/** Eine gespeicherte Menge unter ihrem Schlüssel nach der heutigen Tabelle: { key, menge }. */
export function heutigerPosten(key, menge) {
  const i = key.lastIndexOf('|');
  const einheit = key.slice(i + 1);
  const klein = [...EINHEITEN.map(([x]) => x), 'EL', 'TL'].find((x) => x.toLowerCase() === einheit) ?? einheit;
  return alsKauf(key.slice(0, i), menge, klein);
}

/** Ab wann fehlt etwas: Ein Zehntel Zitrone oder ein halbes Gramm ist kein Einkauf. */
export const fehlt = (menge, einheit) => menge > (GEZAEHLT.has(einheit) ? REICHT : 0.05);
/** Gramm und Milliliter glatt, nie weniger als gebraucht: bis 10 auf 1, bis 100 auf 5, darüber auf 10; 125 und 375 g sind schon glatt. */
function glatt(menge) {
  const m = runde(menge, 3);
  if (m > 100 && m % 25 === 0) return m;
  const schritt = m < 10 ? 1 : m <= 100 ? 5 : 10;
  return Math.max(1, Math.ceil(m / schritt) * schritt);
}
/** Was man kauft, um `menge` zu haben: Gezähltes nur ganz, Gewogenes glatt. */
export function ganze(menge, einheit) {
  if (GEZAEHLT.has(einheit)) return Math.max(1, Math.ceil(menge - REICHT));
  return einheit === 'g' || einheit === 'ml' ? glatt(menge) : menge;
}

/** Menge und Einheit, wie sie in der Liste stehen: { menge, einheit }. `genau`: Teilmenge, die nicht aufgerundet wird. */
export function angabe(menge, einheit, { genau = false, anders = false } = {}) {
  if (menge == null) return { menge, einheit: '' }; // „Pfeffer", nicht „Pfeffer TL"
  let m = genau ? menge : ganze(menge, einheit);
  if (anders && (einheit === 'g' || einheit === 'ml')) m = Math.max(0.1, runde(m, m >= 10 ? 0 : 1));
  else if (anders && einheit === 'TL') m = Math.max(0.25, (genau ? Math.round(m * 4) : Math.ceil(runde(m * 4, 3))) / 4);
  else m = runde(m, anders ? 1 : 2);
  if (einheit === 'TL' && m >= 3 && Number.isInteger((m / 3) * 2)) return { menge: m / 3, einheit: 'EL' };
  return { menge: m, einheit: gebeugt(m, einheit) };
}
