// Was eingekauft werden muss: Zukaufen oder selbst machen, Vorrat, Zusammenfassen, Auswahl.
import { heute, tagPlus, zutatMenge, mengeText, kurz } from '../helfer.js';
import { z, speichern } from './stand.js';
import { daten, faktor, erledigt } from './rezepte.js';

// Einkaufsentscheidungen je Liste (Rezept-ID oder '*' für den ganzen Plan). Lesen legt nichts an.
const eintragFuer = (rid) => (z.einkauf[rid] ||= { zukauf: {}, auswahl: {} });

/**
 * Wird dieser Teil gekauft statt selbst gemacht? Voreinstellung: zukaufen, wenn der Baustein `zukaufen` hat.
 * Liste, Plan, Bereitstellen und Kochen fragen alle hier.
 */
export const wirdGekauft = (r, b) => !!b.zukaufen && (z.einkauf[r.id]?.zukauf[b.id] ?? true);

export function setzeZukauf(rid, bid, kaufen) {
  eintragFuer(rid).zukauf[bid] = kaufen;
  speichern();
}

/** Alle Bausteine, bei denen die Wahl „selbst machen oder zukaufen" besteht. */
export const zukaufbare = (rezepte) => rezepte
  .flatMap((r) => r.bausteine.filter((b) => b.zukaufen && !erledigt(r, b)).map((b) => ({ r, b })));

export function istVorrat(zutat) {
  if (zutat.vorrat) return true;
  // Nur der volle Name: „Zucker, braun" ist nicht „Zucker".
  const n = zutat.name.toLowerCase();
  return daten.vorrat.some((v) => v.toLowerCase() === n);
}

const runde = (x) => Math.round(x * 100) / 100;
const GRUNDEINHEIT = { kg: 'g', l: 'ml' };

/** Schreibweisen je Einheit: zuerst Einzahl, dann Mehrzahl, dann weitere. */
const EINHEITEN = [
  ['Zehe', 'Zehen'], ['Zweig', 'Zweige'], ['Stück', 'Stück', 'Stk.', 'Stk'], ['Blatt', 'Blätter'], ['Bund', 'Bund', 'Bd.'],
  ['Prise', 'Prisen'], ['Scheibe', 'Scheiben'], ['Dose', 'Dosen'], ['Päckchen', 'Päckchen', 'Pck.', 'Pkg.'],
  ['Glas', 'Gläser'], ['Stange', 'Stangen'], ['Knolle', 'Knollen'], ['Becher', 'Becher'], ['Tasse', 'Tassen']
];
/** Jede Schreibweise wird zur Einzahl, damit sich gleiche Einheiten zusammenzählen. */
const einzahl = (einheit) => EINHEITEN.find((w) => w.some((x) => x.toLowerCase() === einheit.toLowerCase()))?.[0] ?? einheit;
/** Passend zur Menge: „1 Zehe", „3 Zehen". */
const gebeugt = (menge, einheit) => (menge > 1 && EINHEITEN.find(([x]) => x === einheit)?.[1]) || einheit;

/** Menge einer Zutat mit Faktor; kg und l werden zu g und ml, damit sich alles addieren lässt. */
function grundMenge(zutat, f) {
  const menge = zutatMenge(zutat, f);
  const einheit = einzahl(zutat.einheit || '');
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
      if (wirdGekauft(r, b)) { nimm(kaufen, b.zukaufen, woher, f); continue; }
      for (const zutat of b.zutaten) nimm(istVorrat(zutat) ? vorrat : kaufen, zutat, woher, f);
    }
  }
  const beuge = (x) => { x.einheit = gebeugt(x.menge, x.einheit); };
  for (const zeile of [...kaufen.values(), ...vorrat.values()]) [zeile, ...zeile.teile].forEach(beuge);
  return { kaufen: [...kaufen.values()], vorrat: [...vorrat.values()] };
}

/** Zu kaufen ist vorab angehakt, Vorrat vorab abgewählt. */
export const gewaehlt = (rid, key, ausVorrat) => z.einkauf[rid]?.auswahl[key] ?? !ausVorrat;

export function setzeAuswahl(rid, key, an) {
  eintragFuer(rid).auswahl[key] = an;
  speichern();
}
export function leereAuswahl(rid) {
  if (!z.einkauf[rid]) return;
  z.einkauf[rid].auswahl = {};
  speichern();
}
/** Abschrift der Auswahl mehrerer Listen und das Gegenstück, das sie wiederherstellt. */
export const merkeAuswahl = (listen) => listen.map((id) => [id, z.einkauf[id] ? { ...z.einkauf[id].auswahl } : null]);
export function stelleAuswahlHer(gemerkt) {
  for (const [id, auswahl] of gemerkt) {
    if (auswahl || z.einkauf[id]) eintragFuer(id).auswahl = { ...auswahl };
    // Vorher gab es keinen Eintrag: Nur eine Wahl „selbst machen oder zukaufen" hält ihn noch.
    if (!auswahl && z.einkauf[id] && !Object.keys(z.einkauf[id].zukauf).length) delete z.einkauf[id];
  }
  speichern();
}

/**
 * Der Plan hat sich geändert: Die Auswahl geht von der Liste `von` auf `nach` über (null: es gab keine). Zeilen, die kein
 * Gericht mehr braucht, werden vergessen. Was die Gerichte `neu` brauchen, steht wieder offen da: Abgehakt war nur der alte
 * Bedarf. „Kaufen <Gericht>" nutzt die Liste dieses Gerichts weiter: Sie bleibt beim Übergang auf '*' stehen, und auf dem
 * Rückweg kommt beides zusammen. Widerspricht es sich, bleibt die Zeile angehakt: lieber zu viel auf der Liste als zu wenig.
 */
export function uebertrageAuswahl(von, nach, rezepte, neu) {
  const schluessel = (liste) => { const { kaufen, vorrat } = einkaufsListe(liste); return new Set([...kaufen, ...vorrat].map((x) => x.key)); };
  const gebraucht = schluessel(rezepte);
  const gewachsen = schluessel(neu);
  const alle = { ...z.einkauf[von]?.auswahl };
  if (nach && nach !== von) {
    for (const [key, an] of Object.entries(z.einkauf[nach]?.auswahl || {})) alle[key] = an || !!alle[key];
  }
  const auswahl = Object.entries(alle).filter(([key, an]) => gebraucht.has(key) && (an || !gewachsen.has(key)));
  if (von && von !== nach && nach !== '*') leereAuswahl(von);
  if (nach) eintragFuer(nach).auswahl = Object.fromEntries(auswahl);
}

/** Alle angehakten Zeilen einer Liste, zuerst „Zu kaufen", dann Vorrat. */
export const ausgewaehlt = (stand, { kaufen, vorrat }) => [
  ...kaufen.filter((x) => gewaehlt(stand, x.key, false)),
  ...vorrat.filter((x) => gewaehlt(stand, x.key, true))
];

export const anzahlGewaehlt = (rid, zeilen, ausVorrat) => zeilen.filter((x) => gewaehlt(rid, x.key, ausVorrat)).length;

/** Die Grundnamen der Vorratszeilen, ohne Doppelte: „Salz, Pfeffer". */
export const vorratsNamen = (zeilen) => [...new Set(zeilen.map((x) => x.name.split(',')[0]))].join(', ');

/** Bei mehreren Herkünften: wie viel woher. */
export const herkunftText = (zeile) => (zeile.teile.length < 2 ? '' : zeile.teile
  .map((x) => `${x.menge != null ? `${mengeText(x.menge, x.einheit)} ` : ''}${x.woher}`).join(', '));

/** Vorgewählt: Essen in den nächsten 7 Tagen und alles ohne Termin. */
const istVorgewaehlt = (e) => !e.datum || (e.datum >= heute() && e.datum <= tagPlus(heute(), 7));
/** Gegessen wird erst nach den nächsten 7 Tagen. */
export const erstSpaeter = (e) => !!e.datum && e.datum > tagPlus(heute(), 7);

/** Wird für diesen Plan-Eintrag eingekauft? Ein Antippen gilt, bis das Gericht den Plan verlässt. */
export const wirdEingekauft = (e) => e.einkauf ?? istVorgewaehlt(e);
export const einkaufsWahl = (eintraege) => eintraege.filter(wirdEingekauft);
