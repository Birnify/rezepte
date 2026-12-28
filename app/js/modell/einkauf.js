// Was eingekauft werden muss: Zukaufen oder selbst machen, Vorrat, Zusammenfassen, für welche Gerichte. Was davon schon da ist: gedeckt.js.
import { heute, tagPlus, mengeText, kurz } from '../helfer.js';
import { z, speichern } from './stand.js';
import { beugeName } from './beugung.js';
import { daten, faktor, erledigt } from './rezepte.js';
import { wartet } from './lebenslauf.js';
import { addiere, angabe, gebeugt, grundMenge, kaufPosten, postenVon, runde } from './posten.js';

// Einkaufsentscheidungen je Liste (Rezept-ID oder '*' für den ganzen Plan). Lesen legt nichts an.
export const eintragFuer = (rid) => (z.einkauf[rid] ||= { zukauf: {}, auswahl: {} });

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
  .flatMap((r) => r.bausteine.filter((b) => b.zukaufen && !schonGemacht(r, b)).map((b) => ({ r, b })));

export function istVorrat(zutat) {
  if (zutat.vorrat) return true;
  // Nur der volle Name: „Zucker, braun" ist nicht „Zucker".
  const n = zutat.name.toLowerCase();
  return daten.vorrat.some((v) => v.toLowerCase() === n);
}

/** Einen Posten in seine Zeile zählen und festhalten, woher er kommt. */
function zaehle(zeilen, posten, woher) {
  const { key, name, einheit, anders = false } = posten;
  let zeile = zeilen.get(key);
  if (!zeile) zeilen.set(key, (zeile = { key, name, einheit, menge: null, anders: false, teile: [] }));
  zeile.anders ||= anders;
  addiere(zeile, posten);
  let herkunft = zeile.teile.find((x) => x.woher === woher);
  if (!herkunft) zeile.teile.push((herkunft = { menge: null, einheit, woher }));
  addiere(herkunft, posten);
  return zeile;
}
/** So, wie das Rezept sie nennt. */
const wieImRezept = (zutat, f) => { const x = grundMenge(zutat, f); return { ...x, name: zutat.name, key: postenVon(zutat.name, x.einheit) }; };

/**
 * Alle Zutaten des Gerichts über alle Teile, in der Reihenfolge des Rezepts: gleiche zusammengezählt, auch Vorrat und Erledigtes.
 * `vorbereitung` nur, wo es eine einzige gibt; sonst nennt `herkunftText` die Teile.
 */
export function alleZutaten(r) {
  const zeilen = new Map();
  for (const b of r.bausteine) for (const zutat of b.zutaten) zaehle(zeilen, wieImRezept(zutat, faktor(r)), b.name);
  const liste = [...zeilen.values()].map(({ anders, ...zeile }) => beugeZeile(zeile));
  const nach = new Map(liste.map((zeile) => [zeile.key, zeile]));
  // Steht dieselbe Zutat mehrmals im Teil (Mehl fürs Kochstück und für den Teig), gilt keine der Angaben für die Summe.
  const angaben = new Map();
  for (const b of r.bausteine) {
    for (const zutat of b.zutaten) {
      const zeile = nach.get(wieImRezept(zutat, 1).key);
      if (!angaben.has(zeile)) angaben.set(zeile, new Set());
      angaben.get(zeile).add(zutat.vorbereitung ?? null);
    }
  }
  for (const [zeile, alle] of angaben) if (zeile.teile.length === 1 && alle.size === 1) zeile.vorbereitung ??= [...alle][0] ?? undefined;
  return liste;
}

/** Ein wartender Teil im Plan ist gekocht: Seine Zutaten sind verbraucht. */
export const schonGemacht = (r, b) => erledigt(r, b) || (z.plan.some((e) => e.rezept === r.id) && wartet(r, b));

function beugeZeile(zeile) {
  for (const x of [zeile, ...zeile.teile]) { if (x.menge != null) x.menge = runde(x.menge); x.einheit = gebeugt(x.menge, x.einheit); }
  zeile.name = beugeName(zeile.name, zeile.menge, zeile.einheit);
  return zeile;
}

/** Was gekauft wird. Eine Zutat mit `statt` (sie ersetzt eine andere des Teils) gehört nie dazu, sonst stünden beide auf der Liste. */
export const gekaufteZutaten = (b) => b.zutaten.filter((zutat) => !zutat.statt);

/** Was für einen Teil zu kaufen ist, als Posten: seine Zutaten, oder er selbst, wenn er zugekauft wird. `zutat`: wie im Rezept. `kaufen`: so gefragt, als wäre so entschieden (zukaufwahl.js). */
export function teilPosten(r, b, kaufen = wirdGekauft(r, b)) {
  const f = faktor(r);
  if (kaufen) return [{ ...kaufPosten(b.zukaufen, f), zutat: b.zukaufen, vorrat: false }];
  return gekaufteZutaten(b).map((zutat) => {
    const posten = kaufPosten(zutat, f);
    const vorrat = istVorrat(zutat);
    // „Muskat", nicht „1 Prise Muskat": Nachzusehen ist nur, ob er da ist.
    // Was die Zutat ersetzen kann (`statt`), steht nicht auf der Liste, aber bei ihr: „oder 300 ml Kalbsfond, dunkel".
    const oder = b.zutaten.filter((x) => x.statt === zutat.name).map((x) => ({ ...grundMenge(x, f), name: x.name }));
    return { ...posten, ...(vorrat && posten.einheit === 'Prise' && { menge: null }), zutat, vorrat, ...(oder.length && { oder }) };
  });
}

/**
 * Der genaue Bedarf dieser Rezepte ohne gemachte Teile: Schlüssel → { key, name, einheit, menge, anders, vorrat, teile }. Mengen sind
 * nicht gerundet. `vorrat`: Niemand braucht die Ware als etwas, das man eigens kauft. `trotzdem`: gemachte Teile, die mitzählen
 * ('rezept/teil'); `ohne`: Teile, die nicht mitzählen, auch wenn sie offen sind.
 */
export function bedarfVon(rezepte, trotzdem = new Set(), ohne = new Set()) {
  const zeilen = new Map();
  for (const r of rezepte) for (const b of r.bausteine) {
    const teil = `${r.id}/${b.id}`;
    if (ohne.has(teil) || (schonGemacht(r, b) && !trotzdem.has(teil))) continue;
    for (const posten of teilPosten(r, b)) {
      // Bei mehreren Gerichten steht je Gericht eine Herkunft, sonst je Baustein.
      const zeile = zaehle(zeilen, posten, rezepte.length > 1 ? kurz(r) : b.name);
      zeile.vorrat = (zeile.vorrat ?? true) && posten.vorrat;
      for (const x of posten.oder ?? []) {
        const gleich = (zeile.oder ??= []).find((y) => y.name === x.name && y.einheit === x.einheit);
        if (gleich) gleich.menge = gleich.menge == null || x.menge == null ? null : gleich.menge + x.menge;
        else zeile.oder.push({ ...x });
      }
    }
  }
  return zeilen;
}

/** Eine Bedarfszeile, wie sie in der Liste steht: Gezähltes ganz, Einheit und Name passend zur Zahl. */
export function alsZeile({ key, name, einheit, menge, anders, teile, oder }) {
  const zahl = angabe(menge, einheit, { anders });
  return { key, ...zahl, name: beugeName(name, zahl.menge, zahl.einheit), ...(oder && { oder }), teile: teile.map((x) => ({ ...angabe(x.menge, einheit, { genau: true, anders }), woher: x.woher })) };
}

/** Einkaufszeilen für ein oder mehrere Rezepte, ohne den Stand der Liste: gleiche Waren zusammengefasst, gemachte Bausteine ausgenommen. */
export function einkaufsListe(rezepte) {
  const alle = [...bedarfVon([].concat(rezepte)).values()];
  return { kaufen: alle.filter((x) => !x.vorrat).map(alsZeile), vorrat: alle.filter((x) => x.vorrat).map(alsZeile) };
}

/** Die Grundnamen der Vorratszeilen, ohne Doppelte: „Salz, Pfeffer". */
export const vorratsNamen = (zeilen) => [...new Set(zeilen.map((x) => x.name.split(',')[0]))].join(', ');

/** Womit sich die Ware ersetzen lässt: „oder 300 ml Kalbsfond, dunkel". */
export const oderText = (zeile) => (zeile.oder ?? []).map((x) => `oder ${x.menge != null ? `${mengeText(x.menge, x.einheit)} ` : ''}${x.name}`).join(', ');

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
