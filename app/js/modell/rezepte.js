// Rezeptdaten und das, was je Rezept auf diesem Gerät eingestellt oder abgehakt ist.
import { anzahl, portionenZahl } from '../helfer.js';
import { z, speichern } from './stand.js';
import { istGebunden } from './kochteil.js';

/**
 * `schrittnummern`: die eingefrorene Tabelle für alte Kochstände, siehe umwandlung.js. `umrechnung`: siehe posten.js. `abteilungen`:
 * { Abteilung: [Waren] } in der Reihenfolge des Ladens. `alteNamen`: wie eine umbenannte Zutat hieß, siehe gedeckt.js.
 */
export const daten = { stand: null, rezepte: [], vorrat: [], schrittnummern: {}, umrechnung: {}, abteilungen: {}, alteNamen: {} };
/** Den Inhalt von `daten.json` übernehmen. Ohne die Tabelle stammt er aus einer Fassung vor den Schritt-IDs und passt nicht. */
export function uebernimmDaten({ stand, rezepte, vorrat, schrittnummern, umrechnung, abteilungen, alteNamen }) {
  if (!Object.keys(schrittnummern || {}).length) throw new Error('daten.json ist älter als die App: Die Schrittnummern fehlen.');
  Object.assign(daten, { stand, rezepte: rezepte || [], vorrat: vorrat || [], schrittnummern,
    umrechnung: umrechnung || {}, abteilungen: abteilungen || {}, alteNamen: alteNamen || {} });
}
export const rezept = (id) => daten.rezepte.find((r) => r.id === id);
export const baustein = (r, id) => r?.bausteine.find((b) => b.id === id);
/** Das Rezept, dem der Teil gehört. Nur beim Menü (`alsGericht` in menue.js) ist es ein anderes als `r`; eine Gang-Karte gehört zum Gericht ihres Gangs. */
export const gerichtVon = (r, b) => r.gerichte?.find((x) => x.bausteine.includes(b)) ?? b?.gericht ?? r;

/** Backen: nur halbe, einfache, doppelte Menge; einen Ansatz (die Springform) gibt es nicht halb. */
const backstufen = (r) => [...(r.ansatz ? [] : [r.portionen / 2]), r.portionen, r.portionen * 2];

/** Die Zahl `n`, höchstens so viele, wie in einem Durchgang in den Topf passen (`portionenBis` im Rezept). */
export const begrenzt = (r, n) => Math.min(n, r.portionenBis ?? Infinity);
/** Der Satz am Regler, sobald `zahl` die Grenze erreicht, sonst leer. */
export const grenzHinweis = (r, zahl = portionen(r)) => (zahl < (r.portionenBis ?? Infinity) ? ''
  : `Mehr passt nicht in den ${r.geraete?.some((g) => /schnellkochtopf/i.test(g)) ? 'Schnellkochtopf' : 'Topf'}. Für mehr zweimal kochen.`);

/**
 * Eine früher eingestellte halbe Menge gilt nicht mehr, wenn das Rezept inzwischen in Ansätzen rechnet, und eine zu große nicht, wenn es
 * inzwischen eine Grenze hat. Gespeichert bleibt sie, bis jemand am Regler dreht.
 */
export function portionen(r) {
  const n = begrenzt(r, z.portionen[r.id] || r.portionen);
  return r.ansatz && r.kategorie === 'Backen' && n < r.portionen ? r.portionen : n;
}

/** Wie viele ganze Ansätze diese Portionszahl braucht (`ansatz`: für wie viele einer reicht). */
const ansaetze = (r, n) => Math.max(1, Math.ceil(n / r.ansatz - 1e-9));
/** Womit alle Mengen malgenommen werden: Mit `ansatz` nur ganze Vielfache, denn eine Gans gibt es nicht anderthalbmal. */
export const faktor = (r) => (r.ansatz ? ansaetze(r, portionen(r)) : portionen(r) / r.portionen);

const MAL = { 2: 'verdoppelt', 3: 'verdreifacht' };
/** Weicht die Zahl von der des Rezepts ab? Dann steht sie überall, wo Mengen stehen. */
export const andereZahl = (r) => portionen(r) !== r.portionen;
/** „für 6 Portionen" bei anderer Zahl, sonst leer. */

/** Der Satz am Portionsregler, wenn das Rezept in Ansätzen rechnet, sonst leer: was die nächste Portion auslöst oder gerade gilt. */
export function ansatzHinweis(r, zahl = portionen(r)) {
  if (!r.ansatz) return '';
  const { ansatz } = r;
  const n = ansaetze(r, zahl);
  if (n === 1) {
    const reicht = ansatz === 1 ? '1 Portion ist das ganze Rezept.' : `Das Rezept reicht bis ${ansatz} Portionen.`;
    return begrenzt(r, ansatz + 1) > ansatz ? `${reicht} Ab ${ansatz + 1} wird alles verdoppelt.` : reicht;
  }
  const [von, bis] = [ansatz * (n - 1) + 1, ansatz * n];
  return `Für ${von === bis ? von : `${von} bis ${bis}`} Portionen wird alles ${MAL[n] ?? `mal ${n} genommen`}.`;
}

/** Nächste Portionszahl nach `n`; richtung ist -1 oder 1. */
export function naechstePortionen(r, richtung, n = portionen(r)) {
  if (r.kategorie !== 'Backen') {
    // Gestellt wird in ganzen Portionen. Von einer krummen Zahl (Fond: 2,2) geht es zur nächsten ganzen, deren Anzeige sich ändert,
    // nach oben höchstens bis zur Grenze: Jeder Tipp ändert, was dasteht, und „1 Portion" rechnet mit 1.
    let k = richtung < 0 ? Math.ceil(n) - 1 : Math.floor(n) + 1;
    while (richtung < 0 && k > 1 && portionenZahl(k) === portionenZahl(n)) k -= 1;
    if (k < 1 || k > 48) return n;
    const bis = r.portionenBis ?? Infinity;
    const x = k > bis || portionenZahl(bis) === portionenZahl(k) ? bis : k;
    return portionenZahl(x) === portionenZahl(n) ? n : x;
  }
  const stufen = backstufen(r).filter((x) => begrenzt(r, x) === x);
  return stufen[Math.min(stufen.length - 1, Math.max(0, stufen.indexOf(n) + richtung))];
}
/**
 * Gilt für alle Teile, für Plan, Einkauf und Kochen. Der Regler geht über portionen.js. Neu gestellt gehört die Zahl nicht mehr
 * zu dem Durchgang, der den Plan verlassen hat (`auslaufend`): Sein Ende nimmt sie nicht mit.
 */
export function setzePortionen(r, n) {
  z.portionen[r.id] = begrenzt(r, n);
  delete z.auslaufend[r.id];
  speichern();
}

export const erledigt = (r, b) => !!z.erledigt[gerichtVon(r, b).id]?.[b.id];
/** Einen Teil abhaken oder das Häkchen zurücknehmen. */
export function hakeAb(r, bid, an) {
  (z.erledigt[r.id] ||= {})[bid] = an;
  speichern();
}

export const tageText = (n) => (n === 0 ? 'am Tag' : n === 1 ? 'am Vortag' : `bis ${n} Tage vorher`);
export const haeltText = (n) => `hält ${anzahl(n, 'Tag', 'Tage')}`;

/** Die Minuten, die ein Teil mit Timern bindet, bei denen man dabeibleibt (bei Spannen der untere Wert). */
export const dabeiVon = (b) => b.schritte.reduce((summe, s) => summe + (istGebunden(s) ? s.timer : 0), 0);
/**
 * Arbeitsminuten eines Teils: die ganze Zeit, in der man an ihm steht, das Dabeibleiben (`dabeiVon`) eingeschlossen. Fehlt die
 * Angabe, grob geschätzt.
 */
export const arbeitVon = (b) => b.arbeit || Math.max(5, Math.round((b.schritte.filter((x) => !x.timer).length * 2 + dabeiVon(b)) / 5) * 5);

const lose = new Map();
/** Eine Zufallszahl je Rezept, fest für die Sitzung. */
const los = (id) => lose.get(id) ?? (lose.set(id, Math.random()), lose.get(id));

/** Karussell: zuerst `vorn` (falls da), dann bis zu 8 zufällige mit Foto, wenn `mitZufall`. */
export function karussellWahl(liste, vorn, mitZufall, wuerfel = los) {
  const rest = mitZufall ? liste.filter((r) => r !== vorn && r.bild).sort((a, b) => wuerfel(a.id) - wuerfel(b.id)).slice(0, 8) : [];
  return [...(vorn ? [vorn] : []), ...rest];
}
