// Was eingekauft werden muss: Zukaufen oder selbst machen, Vorrat, Zusammenfassen, Auswahl.
import { einkaufStand } from '../kern/zustand.js';
import { heute, tagPlus, zutatMenge, kurz } from '../helfer.js';
import { daten, faktor, erledigt } from './rezepte.js';

/** Anzeige im Einkauf: Zukaufen ist die Voreinstellung. */
export const zukaufGewaehlt = (r, b) => !!b.zukaufen && (einkaufStand(r.id).zukauf[b.id] ?? true);
/** Aus Plan und Kochen fällt ein Baustein erst, wenn Zukaufen ausdrücklich angetippt wurde (Entwurf zeigt ihn sonst). */
export const wirdGekauft = (r, b) => !!b.zukaufen && einkaufStand(r.id).zukauf[b.id] === true;

export function istVorrat(zutat) {
  if (zutat.vorrat) return true;
  const n = zutat.name.toLowerCase();
  return daten.vorrat.some((v) => { const x = v.toLowerCase(); return x === n || x === n.split(',')[0]; });
}

const runde = (x) => Math.round(x * 100) / 100;
const GRUNDEINHEIT = { kg: 'g', l: 'ml' };

/** Menge einer Zutat mit Faktor; kg und l werden zu g und ml, damit sich alles addieren lässt. */
function grundMenge(zutat, f) {
  const menge = zutatMenge(zutat, f);
  const einheit = zutat.einheit || '';
  if (menge == null || !Object.hasOwn(GRUNDEINHEIT, einheit)) return { menge, einheit };
  return { menge: menge * 1000, einheit: GRUNDEINHEIT[einheit] };
}

/** Eine Zutat in die passende Zeile zählen und festhalten, woher sie kommt. */
function nimm(zeilen, zutat, woher, f) {
  const { menge, einheit } = grundMenge(zutat, f);
  const key = `${zutat.name.toLowerCase()}|${einheit.toLowerCase()}`;
  let zeile = zeilen.get(key);
  if (!zeile) zeilen.set(key, (zeile = { key, name: zutat.name, einheit, menge: null, teile: [] }));
  if (menge != null) zeile.menge = runde((zeile.menge || 0) + menge);
  const teil = zeile.teile.find((x) => x.woher === woher);
  if (!teil) zeile.teile.push({ menge, einheit, woher });
  else if (teil.menge != null && menge != null) teil.menge = runde(teil.menge + menge);
}

/** Einkaufszeilen für ein oder mehrere Rezepte: gleiche Zutaten zusammengefasst, erledigte Bausteine ausgenommen. */
export function einkaufsListe(rezepte) {
  const liste = [].concat(rezepte);
  const mehrere = liste.length > 1;
  const kaufen = new Map();
  const vorrat = new Map();
  for (const r of liste) {
    const f = faktor(r);
    for (const b of r.bausteine) {
      // Bei mehreren Gerichten steht je Gericht eine Herkunft, sonst je Baustein.
      const woher = mehrere ? kurz(r) : b.name;
      if (erledigt(r, b)) continue;
      if (zukaufGewaehlt(r, b)) { nimm(kaufen, b.zukaufen, woher, f); continue; }
      for (const zutat of b.zutaten) nimm(istVorrat(zutat) ? vorrat : kaufen, zutat, woher, f);
    }
  }
  return { kaufen: [...kaufen.values()], vorrat: [...vorrat.values()] };
}

/** Zu kaufen ist vorab angehakt, Vorrat vorab abgewählt. */
export const gewaehlt = (rid, key, ausVorrat) => einkaufStand(rid).auswahl[key] ?? !ausVorrat;

/** Alle angehakten Zeilen einer Liste, zuerst „Zu kaufen", dann Vorrat. */
export const ausgewaehlt = (stand, { kaufen, vorrat }) => [
  ...kaufen.filter((x) => gewaehlt(stand, x.key, false)),
  ...vorrat.filter((x) => gewaehlt(stand, x.key, true))
];

/** Im Einkauf vorausgewählt: Gerichte der nächsten 7 Tage; ein Antippen gilt, bis das Gericht den Plan verlässt. */
export const imEinkauf = (e) => e.einkauf ?? (!!e.datum && e.datum >= heute() && e.datum <= tagPlus(heute(), 7));
