// Das Menü eines Termins (konzept-verbesserung.md 6.1): Gänge, Servierzeiten, Anrichten und die Planung rückwärts. Rein, ohne Speicher;
// welche Gerichte zusammengehören, sagt `menueVon` in plan.js.
//
//   Menü      { datum, zeit, gerichte }   mehrere Rezepte mit demselben Termin, in der Reihenfolge des Plans
//   Gang      { name, gerichte, um }      `um`: die Servierzeit, null ohne Termin
//   Anrichten der letzte Teil eines Gerichts; alles andere ist Vorbereitung
//   Schlussstück  was am Anrichten nach seiner letzten langen Wartezeit kommt: à la minute
import { alsDatum, wochentag } from '../helfer.js';
import { gelegtIn, istFrei } from './kochteil.js';
import { schnitteVon, stueckeVon, verteilungen, standKosten, zuFrueh, FRUEH } from './endspurt.js';
export { ZU_FRUEH } from './endspurt.js';

const MINUTE = 60000;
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
/** Wann ein Teil den Ofen brauchen wird; `im`: die Uhrzeit zu einer Zeit seit seinem Beginn. */
const ofenzeiten = (eintraege, im) => eintraege.filter((e) => e.schritt.geraet)
  .map((e) => ({ key: e.schritt.key, grad: e.schritt.geraet.grad, art: e.schritt.geraet.art, von: im(e.um), bis: im(e.um) + Math.max(e.bis, e.wartetBis ?? 0) - e.um }));

/** Zu spät zählt beim ersten Gang am meisten. `min`: Abweichung in Minuten, `i`: der wievielte Gang. */
const gangMangel = (min, i) => (min > 0 ? min * (i ? 4 : 10) : zuFrueh(-min) - min / 20);
/** Eine Minute, die etwas länger gart, als das Rezept erlaubt. */
const ZU_LANGE = 8;
/** Etwas anderes kommt zwischen zwei Schritte, die ohne Pause zusammengehören (`direkt`). */
const GETRENNT = 5;
/** So viele Minuten gart in dieser Vorausberechnung eines Teils etwas über seine Zeit, weil niemand kommt. */
const zuLange = (liste, gart, oben) => liste.filter((e) => e.wartetBis && gart(e.schritt)).reduce((summe, { schritt, wartetBis }) => {
  const danach = liste.find((e) => e.um >= wartetBis);
  const spanne = oben ? 0 : (schritt.timerBis ?? schritt.timer) - schritt.timer;
  return summe + (danach ? Math.max(0, (danach.um - wartetBis) / MINUTE - spanne - (danach.schritt.wartet ?? 2)) : 0);
}, 0);
/** So viele Vorausberechnungen darf die Suche kosten. */
const VERSUCHE = 24;

/**
 * Der Beginn jedes geplanten Teils (`aufgaben`, siehe endspurt.js). `verteilungen` schiebt die Teile ineinander, die Kochfolge rechnet nach,
 * was daraus wird: Kommt ein Gang zu spät, wird er auf früher gelegt und neu verteilt. Es gilt der Versuch mit den wenigsten Mängeln.
 * Liefert { zeiten: Teil → [Beginn je Stück], ab, belegt }; `ab`: wie weit jeder Gang von seiner Servierzeit liegt, `belegt`: welcher
 * Teil ihm den Ofen nimmt.
 */
function plane(gaenge, aufgaben, rechne, gart) {
  const soll = gaenge.map((g) => g.um);
  const gesehen = new Set();
  let bester = null;
  const pruefe = ({ zeiten }) => {
    const schluessel = [...zeiten].sort(([a], [b]) => (a < b ? -1 : 1)).join();
    if (gesehen.has(schluessel) || gesehen.size >= VERSUCHE) return null;
    gesehen.add(schluessel);
    const versuch = { zeiten, maengel: 0, spaet: soll.map(() => 0) };
    // Mit oberen Werten kommt der Gang spätestens dann, mit den Werten der Timer steht am meisten herum: Beides muss gut sein.
    for (const oben of [false, true]) {
      const { eintraege, sperren } = rechne(zeiten, oben);
      const je = new Map(aufgaben.map((t) => [t.id, eintraege.filter((e) => e.schritt.teil === t.id)]));
      const enden = gaenge.map((g) => endeVon(g.anrichten.flatMap((t) => je.get(t.id))));
      const beginn = (id) => je.get(id).find((e) => !e.uebersprungen).um;
      versuch.maengel += aufgaben.reduce((summe, t) => {
        const bis = t.fuer.length ? Math.max(...t.fuer.map(beginn)) : Math.max(enden[t.gang], soll[t.gang]);
        return summe + standKosten((bis - endeVon(je.get(t.id))) / MINUTE, t.haelt);
      }, 0);
      versuch.maengel += [...je.values()].reduce((summe, liste) => summe + zuLange(liste, gart, oben), 0) * ZU_LANGE
        + eintraege.filter((e, i) => i && e.schritt.direkt && eintraege[i - 1].schritt.teil !== e.schritt.teil).length * GETRENNT;
      versuch.ab = enden.map((um, i) => um - soll[i]);
      versuch.spaet = versuch.spaet.map((um, i) => Math.max(um, versuch.ab[i]));
      versuch.maengel += versuch.ab.reduce((summe, um, i) => summe + gangMangel(um / MINUTE, i), 0);
      versuch.belegt = gaenge.map((g) => sperren.find((y) => g.anrichten.some((t) => t.id === y.schritt.teil))?.belegt.teil ?? null);
    }
    if (!bester || versuch.maengel < bester.maengel - 0.5) bester = versuch;
    return versuch;
  };
  const rechtzeitig = (x) => x.spaet.every((um) => um <= MINUTE);
  const verlegt = (x, um) => ({ zeiten: new Map(aufgaben.map((t) => [t.id, x.zeiten.get(t.id).map((ab) => ab - um[t.gang])])) });
  let fristen = soll;
  for (let runde = 0; runde < 6; runde++) {
    const versuche = verteilungen(aufgaben, fristen).map(pruefe).filter(Boolean);
    // Was nur etwas zu spät kommt, ist vielleicht trotzdem die beste Folge: dieselbe noch einmal, so viel früher.
    for (const x of versuche.filter((y) => !rechtzeitig(y))) pruefe(verlegt(x, x.spaet));
    const [x] = versuche.sort((a, b) => a.maengel - b.maengel);
    if (!x || rechtzeitig(bester)) break;
    fristen = fristen.map((um, i) => um - x.spaet[i]);
  }
  // Bleibt ein Gang zu spät (sein Vorgänger nimmt ihm den Ofen), wird der davor so viel früher fertig, wie er darf.
  if (!rechtzeitig(bester)) {
    const { spaet } = bester;
    const vor = spaet.map((_, i) => Math.min(FRUEH * MINUTE, Math.max(0, ...spaet.slice(i + 1))));
    verteilungen(aufgaben, soll.map((um, i) => (spaet[i] > MINUTE ? um + Math.max(0, spaet[i] - FRUEH * MINUTE) : um - vor[i]))).forEach(pruefe);
  }
  return bester;
}

/**
 * Die Teile eines Gangs, deren Beginn zählt: seine Anrichten, dazu alles, was nur begrenzt hält (`haelt` im Rezept), und was darauf aufbaut.
 */
function geplanteTeile(gang, frisch) {
  const teile = frisch.filter((t) => gang.gerichte.some((r) => r.bausteine.includes(t.b)));
  const dabei = new Set(teile.filter((t) => t.b.haelt || gang.anrichten.includes(t)).map((t) => t.id));
  for (let vorher = 0; vorher !== dabei.size;) {
    vorher = dabei.size;
    for (const t of teile) if (t.braucht.some((id) => dabei.has(id))) dabei.add(t.id);
  }
  return teile.filter((t) => dabei.has(t.id));
}

/** Um so viele Minuten höchstens dehnt sich eine Ruhezeit, damit das davor nicht steht. */
const HOECHSTENS_FRUEHER = 120;

const gemerkt = [];
/**
 * Was die Regeln der Kochfolge vom Menü wissen müssen, für die Teile, die gekocht werden: { teile: Teil → Angaben, servieren, gaenge }.
 * `angaben` je geplantem Teil (siehe kochteil.js): `rang`, `ab`, `ofenplan` und `halte`, je Anrichten auch `nach`. Ohne Termin sind nur die
 * Anrichten dabei. `servieren`: die Gang-Karten als Teile. `gaenge`: die Servierzeiten, dazu `wird`: wann der Gang nach diesem Plan fertig ist
 * (null ohne Termin oder wenn er nicht gekocht wird), und `belegt`: welcher Teil ihm dabei den Ofen nimmt. `frisch`: die unberührten Teile,
 * `rechne(teile, start, oben)`: die Vorausberechnung, von sich aus mit oberen Werten, `ruht(schritt)`: Schadet es nicht, wenn diese Wartezeit länger dauert? `gart(schritt)`: Verkocht es dann?
 */
export function menuePlan(menue, frisch, rechne, { ruht, gart }) {
  const schluessel = [menue.datum, menue.zeit, ...frisch.map((t) => t.id), '', ...menue.gerichte.map((r) => r.id)].join('|');
  const da = gemerkt.find((x) => x.schluessel === schluessel && x.gerichte.every((r, i) => r === menue.gerichte[i]));
  if (da) return da.plan;
  const gaenge = servierzeiten(menue).map((g, i) => ({
    ...g, rang: g.um ?? i, anrichten: frisch.filter((t) => g.gerichte.some((r) => t.b === anrichtenVon(r)))
  }));
  const gekocht = gaenge.filter((g) => g.anrichten.length);
  const servieren = gekocht.slice(0, -1).map((g, i) => servierTeil(g, g.anrichten, i));
  const heutig = gekocht.length > 0 && gekocht[0].um != null;
  const geplant = gekocht.flatMap((g, i) => (heutig ? geplanteTeile(g, frisch) : g.anrichten).map((t) => {
    const { eintraege } = rechne([t], 0);
    const dauer = endeVon(eintraege);
    const nach = i && g.anrichten.includes(t) ? { nach: servieren[i - 1].id, schlussAb: schlussAb(eintraege, ABSTAND[g.art]) } : {};
    // Womit das Schlussstück beginnt: Auch davor wird auf die Uhr gewartet, nach einer langen Wartezeit und ab dem zweiten Gang.
    const erster = nach.nach || letzteLange(t) ? eintraege.find((e) => !e.uebersprungen && !e.nachsehen && imSchlussstueck({ ...t, ...nach }, e.schritt)) : null;
    const lange = letzteLange(t);
    const stuecke = stueckeVon(eintraege, dauer, schnitteVon(t, lange && ruht(lange) ? lange : null), { schluss: nach.nach && erster ? erster.um : null, ruht });
    return { t, gang: i, rang: g.rang, eintraege, nach, erster, stuecke };
  }));
  const aufgabe = ({ t, gang, stuecke }) => {
    const fuer = gekocht[gang].anrichten.includes(t) ? [] : geplant.filter((x) => x.t.braucht.includes(t.id)).map((x) => x.t.id);
    return { id: t.id, gang, haelt: t.b.haelt ?? null, fuer, stuecke };
  };
  /**
   * Wird etwas, das nicht lange hält, vor der Zeit fertig, weil seine Spannen („3–4 Stunden") nicht ausgeschöpft sind, geht es gleich weiter, wenn
   * der Teil danach noch ruht (das Fleisch vor dem Zupfen): Dort schadet die Zeit nicht.
   */
  const frueher = (t, stuecke) => {
    const lange = letzteLange(t);
    if (stuecke.length < 2 || !lange || gart(lange)) return 0;
    const vorher = geplant.filter((x) => x.t.b.haelt && t.braucht.includes(x.t.id)).map((x) => x.t.schritte.reduce((summe, s) => summe + (istFrei(s) && s.timerBis ? s.timerBis - s.timer : 0), 0));
    return Math.min(HOECHSTENS_FRUEHER, Math.max(0, ...vorher)) * MINUTE;
  };
  const angaben = (zeiten) => new Map(geplant.map(({ t, rang, nach, eintraege, erster, stuecke }) => {
    if (!zeiten) return [t.id, { rang, ...nach }];
    const beginne = zeiten.get(t.id);
    const im = (um) => { const i = stuecke.findLastIndex((s) => s.von <= um); return beginne[i] + um - stuecke[i].von; };
    const halte = new Map([...(erster ? [[erster.schritt.key, im(erster.um)]] : []), ...stuecke.slice(1).map((s, i) => [s.key, beginne[i + 1]])]);
    return [t.id, { rang, ab: beginne[0] - frueher(t, stuecke), ofenplan: ofenzeiten(eintraege, im), ...nach, halte }];
  }));
  const nurGeplantes = (zeiten, oben) => {
    const je = angaben(zeiten);
    return rechne([...geplant.map(({ t }) => ({ ...t, ...je.get(t.id) })), ...servieren], Math.min(...[...zeiten.values()].map(([ab]) => ab)), oben);
  };
  const beste = heutig ? plane(gekocht, geplant.map(aufgabe), nurGeplantes, gart) : null;
  const wird = (g) => {
    const i = beste ? gekocht.indexOf(g) : -1;
    return i < 0 ? { wird: null, belegt: null } : { wird: g.um + beste.ab[i], belegt: beste.belegt[i] };
  };
  const plan = { teile: angaben(beste?.zeiten), servieren, gaenge: gaenge.map((g) => ({ ...g, ...wird(g) })) };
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
