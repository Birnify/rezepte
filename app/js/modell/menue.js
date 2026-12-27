// Das Menü eines Termins (konzept-verbesserung.md 6.1): Gänge, Servierzeiten, Anrichten und die Planung rückwärts. Rein, ohne Speicher;
// welche Gerichte zusammengehören, sagt `menueVon` in plan.js.
//
//   Menü      { datum, zeit, gerichte }   mehrere Rezepte mit demselben Termin, in der Reihenfolge des Plans
//   Gang      { name, gerichte, um }      `um`: die Servierzeit, null ohne Termin
//   Anrichten der letzte Teil eines Gerichts; alles andere ist Vorbereitung
//   Schlussstück  was am Anrichten nach seiner letzten langen Wartezeit kommt: à la minute
import { alsDatum, wochentag } from '../helfer.js';
import { gelegtIn, istFrei } from './kochteil.js';

const MINUTE = 60000;
const FUENF = 5 * MINUTE;
/** Ab so vielen Minuten trennt eine Wartezeit das Schlussstück ab. */
const LANGE = 10;
/** Minuten nach dem Gang davor. */
const ABSTAND = { Vorspeise: 30, Hauptspeise: 30, Dessert: 45 };
const FOLGE = ['Vorspeise', 'Hauptspeise', 'Dessert'];
const NAMEN = { Hauptspeise: 'Hauptgang' };
const DAZU = ['Beilage', 'Soßen'];

/**
 * Die Gänge dieser Gerichte: [{ name, art, gerichte }]. Beilagen und Soßen gehören zur Hauptspeise, die vor ihnen steht, sonst zur
 * ersten; ohne Hauptspeise sind sie zusammen ein Gang. Backen und Fonds haben keinen.
 */
export function gaengeVon(gerichte) {
  const gaenge = [];
  for (const r of gerichte) if (FOLGE.includes(r.kategorie)) gaenge.push({ art: r.kategorie, gerichte: [r] });
  const haupt = gaenge.filter((g) => g.art === 'Hauptspeise');
  const dazu = gerichte.filter((r) => DAZU.includes(r.kategorie));
  if (!haupt.length && dazu.length) gaenge.push({ art: 'Hauptspeise', gerichte: dazu });
  else {
    for (const r of dazu) {
      const davor = haupt.findLast((g) => gerichte.indexOf(g.gerichte[0]) < gerichte.indexOf(r));
      (davor ?? haupt[0]).gerichte.push(r);
    }
  }
  const sortiert = FOLGE.flatMap((art) => gaenge.filter((g) => g.art === art));
  return sortiert.map((g) => {
    const gleiche = sortiert.filter((x) => x.art === g.art);
    const name = NAMEN[g.art] ?? g.art;
    return { ...g, name: gleiche.length > 1 ? `${gleiche.indexOf(g) + 1}. ${name}` : name };
  });
}

/** Gilt die Portionszahl des Termins für dieses Gericht? Backen rechnet in Stücken oder Blechen, nicht in Gästen. */
export const zaehltMit = (r) => r.kategorie !== 'Backen';

/** Der Zeitpunkt eines Termins; null ohne Datum. */
export function zeitpunkt(datum, zeit) {
  if (!datum || !zeit) return null;
  const [h, m] = zeit.split(':').map(Number);
  return alsDatum(datum).setHours(h, m, 0, 0);
}

/** Die Gänge mit Servierzeit: Der erste hat die Essenszeit, jeder weitere folgt 30, ein Dessert 45 Minuten nach dem davor. */
export function servierzeiten({ gerichte, datum, zeit }) {
  let um = zeitpunkt(datum, zeit);
  return gaengeVon(gerichte).map((g, i) => {
    if (um != null && i) um += ABSTAND[g.art] * MINUTE;
    return { ...g, um };
  });
}

/** Der Teil, mit dem das Gericht auf den Teller kommt: am Esstag, braucht andere (bei mehreren der letzte), sonst der letzte überhaupt. */
export function anrichtenVon(r) {
  return r.bausteine.findLast((b) => !b.vorab?.tage && b.braucht?.length) ?? r.bausteine.at(-1);
}
export const vorbereitungVon = (r) => r.bausteine.filter((b) => b !== anrichtenVon(r));

/**
 * Gehört der Schritt dieses Anrichtens zum Schlussstück? Das ist alles nach seiner letzten langen Wartezeit. Hat es keine (Rotkohl, der
 * 75 Minuten gerührt wird), ist es, was in die Zeit seit dem Gang davor passt (`t.schlussAb`: ab welchem Schritt): Wäre mehr
 * gesperrt, käme der Gang immer zu spät.
 */
export function imSchlussstueck(t, s, teile = [t]) {
  const w = t.schritte.findLast((x) => istFrei(x) && x.timer >= LANGE);
  return w ? s.nr > w.nr && !gelegtIn(s, teile).includes(w.key) : s.nr >= (t.schlussAb ?? 0);
}
/** Der erste Schritt, von dem an der Rest dieses Anrichtens in `minuten` zu schaffen ist; `eintraege`: seine Vorausberechnung. */
function schlussAb(eintraege, minuten) {
  const ende = endeVon(eintraege);
  return (eintraege.find((e) => !e.uebersprungen && ende - e.um <= minuten * MINUTE) ?? eintraege.at(-1)).schritt.nr;
}

// ---------- Mehrere Rezepte als ein Gericht ----------

const uhrOhne = (zeit) => (zeit ?? '').replace(':', '');
/** Vor dem ~ einer Kennung, wo sonst das Gericht steht. */
export const menueName = ({ datum, zeit }) => ['menue', datum, uhrOhne(zeit)].filter(Boolean).join('-');
export const istMenueName = (name) => /^menue(-\d|$)/.test(name);

/**
 * Was Kochfolge und Seiten statt eines Rezepts bekommen: die Teile aller Gerichte. Welchem Gericht ein Teil gehört, sagt
 * `gerichtVon` (rezepte.js). Mengen, Haken und Sätze gelten immer für das einzelne Gericht.
 */
export function alsGericht({ datum, zeit, gerichte }) {
  const [{ bild, bildfarbe, portionen }] = gerichte;
  const titel = ['Menü', datum && wochentag(datum), zeit].filter(Boolean).join(' ');
  return { id: menueName({ datum, zeit }), titel, gerichte, datum, zeit, bild, bildfarbe, portionen, bausteine: gerichte.flatMap((r) => r.bausteine) };
}

// ---------- Rückwärts planen ----------

export const GANG = 'gang';
export const istGangKey = (key) => typeof key === 'string' && key.startsWith(`${GANG}/`);

/** Zwischen zwei Gängen: ein Teil mit einem einzigen Schritt, der alle Anrichten des Gangs braucht. Sein Schritt ist die Gang-Karte. */
function servierTeil(gang, anrichten, i) {
  const [r] = gang.gerichte;
  const id = `${GANG}/${r.id}`;
  const b = { id: r.id, name: gang.name, farbe: anrichten[0].b.farbe, bild: r.bild, bildfarbe: r.bildfarbe, gericht: r, arbeit: 0, zutaten: [], schritte: [] };
  const schritt = { id: 's01', key: `${id}/s01`, teil: id, b, nr: 1e6 + i, text: `${gang.name} servieren.`, waehrend: null, gang: true };
  b.schritte.push(schritt);
  return { id, b, schritte: [schritt], braucht: anrichten.map((t) => t.id), rang: gang.rang, erledigt: new Set(), warten: new Map(), offenBis: null, oben: new Map() };
}

const endeVon = (eintraege) => Math.max(0, ...eintraege.flatMap((e) => [e.bis ?? e.um, e.wartetBis ?? 0]));
const abgerundet = (um) => Math.floor(um / FUENF) * FUENF;

/** Wann jeder Teil den Ofen brauchen wird, wenn er um `ab` beginnt. */
const ofenzeiten = (eintraege, ab) => eintraege.filter((e) => e.schritt.geraet)
  .map((e) => ({ key: e.schritt.key, grad: e.schritt.geraet.grad, art: e.schritt.geraet.art, von: ab + e.um, bis: ab + Math.max(e.bis, e.wartetBis ?? 0) }));

const spaet = (x) => Math.max(0, x);
/** Ist der Versuch mit den Abweichungen `a` besser als der mit `b`? Zuerst zählt, wie viel zu spät der früheste Gang kommt, dann, wie viel zu früh alle. */
function besser(a, b) {
  const n = a.findIndex((x, i) => Math.abs(spaet(x) - spaet(b[i])) > FUENF);
  if (n >= 0) return spaet(a[n]) < spaet(b[n]);
  const zuFrueh = (liste) => liste.reduce((summe, x) => summe + Math.max(0, -x), 0);
  return zuFrueh(a) < zuFrueh(b) - MINUTE;
}

/**
 * Der Beginn jedes Anrichtens: Servierzeit minus Dauer, Spannen mit dem oberen Wert. Kommen sich die Anrichten in die Quere, beginnt
 * der Gang, der zu spät fertig würde, entsprechend früher und der zu frühe später; es gilt der beste Versuch (`besser`).
 */
function plane(gaenge, allein, baue, rechne) {
  let versuch = new Map(gaenge.flatMap((g) => g.anrichten.map((t) => [t.id, g.um - allein.get(t.id).dauer])));
  let bester = null;
  for (let i = 0; i < 8; i++) {
    const zeiten = new Map([...versuch].map(([id, um]) => {
      const ab = abgerundet(um);
      return [id, { ab, ofenplan: ofenzeiten(allein.get(id).eintraege, ab) }];
    }));
    const { eintraege } = rechne(baue(zeiten), Math.min(...[...zeiten.values()].map((x) => x.ab)));
    const ab = gaenge.map((g) => endeVon(eintraege.filter((e) => g.anrichten.some((t) => t.id === e.schritt.teil))) - g.um);
    if (!bester || besser(ab, bester.ab)) bester = { zeiten, ab };
    if (ab.every((x) => x <= MINUTE && x >= -FUENF)) break;
    versuch = new Map(gaenge.flatMap((g, n) => g.anrichten.map((t) => [t.id, versuch.get(t.id) - ab[n]])));
  }
  return bester.zeiten;
}

const gemerkt = [];
/**
 * Was die Regeln der Kochfolge vom Menü wissen müssen, für die Teile, die gekocht werden: { teile: Teil → Angaben, servieren, gaenge }.
 * `angaben` je Anrichten (siehe kochteil.js): `rang`, `ab`, `ofenplan` und `nach`. `servieren`: die Gang-Karten als Teile. `gaenge`: die
 * Servierzeiten. `frisch`: die unberührten Teile, `rechne(teile, start)`: die Vorausberechnung mit oberen Werten.
 */
export function menuePlan(menue, frisch, rechne) {
  const schluessel = [menue.datum, menue.zeit, ...frisch.map((t) => t.id), '', ...menue.gerichte.map((r) => r.id)].join('|');
  const da = gemerkt.find((x) => x.schluessel === schluessel && x.gerichte.every((r, i) => r === menue.gerichte[i]));
  if (da) return da.plan;
  const gaenge = servierzeiten(menue).map((g, i) => ({
    ...g, rang: g.um ?? i, anrichten: frisch.filter((t) => g.gerichte.some((r) => t.b === anrichtenVon(r)))
  }));
  const gekocht = gaenge.filter((g) => g.anrichten.length);
  const servieren = gekocht.slice(0, -1).map((g, i) => servierTeil(g, g.anrichten, i));
  const allein = new Map(gekocht.flatMap((g) => g.anrichten).map((t) => {
    const { eintraege } = rechne([t], 0);
    return [t.id, { eintraege, dauer: endeVon(eintraege) }];
  }));
  const angaben = (zeiten) => new Map(gekocht.flatMap((g, i) => g.anrichten.map((t) => [
    t.id, { rang: g.rang, ...zeiten?.get(t.id), ...(i && { nach: servieren[i - 1].id, schlussAb: schlussAb(allein.get(t.id).eintraege, ABSTAND[g.art]) }) }
  ])));
  const nurAnrichten = (versuch) => {
    const je = angaben(versuch);
    return [...gekocht.flatMap((g) => g.anrichten).map((t) => ({ ...t, ...je.get(t.id) })), ...servieren];
  };
  const zeiten = gekocht.length && gekocht[0].um != null ? plane(gekocht, allein, nurAnrichten, rechne) : null;
  const plan = { teile: angaben(zeiten), servieren, gaenge };
  gemerkt.unshift({ schluessel, gerichte: menue.gerichte, plan });
  gemerkt.length = Math.min(gemerkt.length, 30);
  return plan;
}

/** Den Teilen die Angaben des Menüs mitgeben und die Gang-Karten dazustellen. `fertig`: die erledigten Schritte. */
export const mitGaengen = (teile, plan, fertig = []) => [
  ...teile.map((t) => ({ ...t, ...plan.teile.get(t.id) })),
  ...plan.servieren.map((t) => ({ ...t, erledigt: new Set(t.schritte.map((s) => s.key).filter((key) => fertig.includes(key))), warten: new Map() }))
];

/** Der Gang nach diesem Servierteil, zu dem gekocht wird; null ohne. */
export function naechsterGang(plan, id) {
  const gekocht = plan.gaenge.filter((g) => g.anrichten.length);
  return gekocht[plan.servieren.findIndex((t) => t.id === id) + 1] ?? null;
}
