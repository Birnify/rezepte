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

/**
 * Ein Gericht, das für sich gegessen wird, geplant wie ein Menü mit einem Gang: { datum, zeit, gerichte }. null ohne Termin, ohne Gang (Backen,
 * Fonds) und bei nur einem Teil: Dort gibt es nichts vorzubereiten, was auf das Anrichten warten könnte.
 */
export function fuerSich(e, r) {
  if (!e?.datum || !gaengeVon([r]).length || r.bausteine.filter((b) => b.schritte.length).length < 2) return null;
  return { datum: e.datum, zeit: e.zeit, gerichte: [r] };
}

/** Der Teil, mit dem das Gericht auf den Teller kommt: am Esstag, braucht andere (bei mehreren der letzte), sonst der letzte überhaupt. */
export function anrichtenVon(r) {
  return r.bausteine.findLast((b) => !b.vorab?.tage && b.braucht?.length) ?? r.bausteine.at(-1);
}
export const vorbereitungVon = (r) => r.bausteine.filter((b) => b !== anrichtenVon(r));

const letzteLange = (t) => t.schritte.findLast((x) => istFrei(x) && x.timer >= LANGE);
/**
 * Gehört der Schritt dieses Anrichtens zum Schlussstück? Das ist alles nach seiner letzten langen Wartezeit. Hat es keine (Rotkohl, der
 * 75 Minuten gerührt wird), ist es, was in die Zeit seit dem Gang davor passt (`t.schlussAb`: ab welchem Schritt): Wäre mehr
 * gesperrt, käme der Gang immer zu spät.
 */
export function imSchlussstueck(t, s, teile = [t]) {
  const w = letzteLange(t);
  return w ? s.nr > w.nr && !gelegtIn(s, teile).includes(w.key) : t.schritte.findIndex((x) => x.key === s.key) >= (t.schlussAb ?? 0); // Stelle im Teil: Die Nummer zählt im Menü über alle Gerichte
}
/** Der erste Schritt, von dem an der Rest dieses Anrichtens in `minuten` zu schaffen ist; `eintraege`: seine Vorausberechnung. */
function schlussAb(eintraege, minuten) {
  const ende = endeVon(eintraege);
  const x = (eintraege.find((e) => !e.uebersprungen && ende - e.um <= minuten * MINUTE) ?? eintraege.at(-1)).schritt;
  return x.b.schritte.findIndex((y) => y.id === x.id);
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

/** So viel zu früh darf ein Gang fertig sein. */
export const ZU_FRUEH = 20;
/**
 * Wie schlecht ein Versuch ist, aus den Abweichungen der Gänge von ihrer Servierzeit. Zu spät zählt beim ersten Gang am meisten, zu früh
 * erst über `ZU_FRUEH` richtig: Ein Gang, der eine Stunde steht, ist schlimmer als einer, auf den man eine Viertelstunde wartet.
 */
const maengel = (abweichungen) => abweichungen.reduce((summe, x, i) => {
  const min = x / MINUTE;
  return summe + (min > 0 ? min * (i ? 1 : 4) : Math.max(0, -min - ZU_FRUEH) * 4 - min / 20);
}, 0);
/** Die Suche ist fertig, wenn jeder Gang so gut liegt. */
const passt = (abweichungen) => abweichungen.every((x) => x <= MINUTE && x >= -FUENF);
const VERSCHIEBEN = [5, -5, 15, -15, 30, -30, 60, -60, 90];

/**
 * Der Beginn jedes Anrichtens: Servierzeit minus Dauer, Spannen mit dem oberen Wert. Kommen sich die Anrichten in die Quere (Ofen,
 * Hände), beginnt der Gang, der zu spät fertig würde, entsprechend früher und der zu frühe später; danach wird jeder für sich
 * verschoben, solange es besser wird (`maengel`). Liefert { zeiten, ab, belegt }, `ab`: was an Abweichung bleibt, `belegt`: je Gang
 * das Anrichten, das ihm den Ofen nimmt.
 */
function plane(gaenge, allein, baue, rechne) {
  const gesehen = new Map();
  /** `beginn`: je Gang die Verschiebung seines Beginns gegenüber dem, was er allein bräuchte. */
  const versuche = (beginn) => {
    const zeiten = new Map(gaenge.flatMap((g, n) => g.anrichten.map((t) => {
      const ab = abgerundet(g.um - allein.get(t.id).dauer + beginn[n]);
      return [t.id, { ab, frueher: Math.min(0, beginn[n]), ofenplan: ofenzeiten(allein.get(t.id).eintraege, ab) }];
    })));
    const schluessel = [...zeiten.values()].map((x) => x.ab).join();
    if (!gesehen.has(schluessel)) {
      const { eintraege, sperren } = rechne(baue(zeiten), Math.min(...[...zeiten.values()].map((x) => x.ab)));
      const ab = gaenge.map((g) => endeVon(eintraege.filter((e) => g.anrichten.some((t) => t.id === e.schritt.teil))) - g.um);
      const belegt = gaenge.map((g) => sperren.find((x) => g.anrichten.some((t) => t.id === x.schritt.teil))?.belegt.teil ?? null);
      gesehen.set(schluessel, { zeiten, ab, belegt, beginn, maengel: maengel(ab) });
    }
    return gesehen.get(schluessel);
  };
  let bester = versuche(gaenge.map(() => 0));
  for (let i = 0, x = bester; i < 6 && !passt(x.ab); i++) {
    x = versuche(x.beginn.map((um, n) => um - x.ab[n]));
    if (x.maengel < bester.maengel) bester = x;
  }
  for (let runde = 0; runde < 4 && !passt(bester.ab); runde++) {
    const { beginn } = bester;
    for (const n of gaenge.keys()) {
      for (const min of VERSCHIEBEN) {
        const x = versuche(beginn.map((um, i) => (i === n ? um + min * MINUTE : um)));
        if (x.maengel < bester.maengel - 0.5) bester = x;
      }
    }
    if (bester.beginn === beginn) break;
  }
  return bester;
}

const gemerkt = [];
/**
 * Was die Regeln der Kochfolge vom Menü wissen müssen, für die Teile, die gekocht werden: { teile: Teil → Angaben, servieren, gaenge }.
 * `angaben` je Anrichten (siehe kochteil.js): `rang`, `ab`, `ofenplan`, `nach` und `schlussUm`. `servieren`: die Gang-Karten als Teile. `gaenge`: die
 * Servierzeiten, dazu `wird`: wann der Gang nach diesem Plan fertig ist (null ohne Termin oder wenn er nicht gekocht wird), und `belegt`:
 * welcher Teil ihm dabei den Ofen nimmt. `frisch`: die
 * unberührten Teile, `rechne(teile, start)`: die Vorausberechnung mit oberen Werten.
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
  /** Worauf das Schlussstück ab dem zweiten Gang wartet, und bei allen, die vorher lange garen, wann es laut Servierzeit
   *  beginnt (`frueher`: so viel früher, wenn der ganze Gang früher beginnen muss). */
  const schluss = (g, i, t, frueher = 0) => {
    const { eintraege, dauer } = allein.get(t.id);
    const ab = i ? { nach: servieren[i - 1].id, schlussAb: schlussAb(eintraege, ABSTAND[g.art]) } : {};
    const erster = eintraege.find((e) => !e.uebersprungen && !e.nachsehen && imSchlussstueck({ ...t, ...ab }, e.schritt));
    return g.um == null || !erster || !(i || letzteLange(t)) ? ab : { ...ab, schlussUm: abgerundet(g.um - dauer + erster.um + frueher) };
  };
  const angaben = (zeiten) => new Map(gekocht.flatMap((g, i) => g.anrichten.map((t) => {
    const { frueher, ...zeit } = zeiten?.get(t.id) ?? {};
    return [t.id, { rang: g.rang, ...zeit, ...schluss(g, i, t, frueher) }];
  })));
  const nurAnrichten = (versuch) => {
    const je = angaben(versuch);
    return [...gekocht.flatMap((g) => g.anrichten).map((t) => ({ ...t, ...je.get(t.id) })), ...servieren];
  };
  const geplant = gekocht.length && gekocht[0].um != null ? plane(gekocht, allein, nurAnrichten, rechne) : null;
  const wird = (g) => {
    const i = geplant ? gekocht.indexOf(g) : -1;
    return i < 0 ? { wird: null, belegt: null } : { wird: g.um + geplant.ab[i], belegt: geplant.belegt[i] };
  };
  const plan = { teile: angaben(geplant?.zeiten), servieren, gaenge: gaenge.map((g) => ({ ...g, ...wird(g) })) };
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
