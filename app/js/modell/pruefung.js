// Fremde Stände prüfen (Link und Sicherungsdatei): Grenzen für die Größe und die Art jedes Felds. Rein, ohne Speicher.
//
// `zuGross` steht vorn und lehnt ab, was kein Gerät je hätte, bevor etwas damit rechnet. `bereinigt` geht danach jedes Feld
// durch, das die App kennt: Unbekannte Felder an Einträgen fallen weg, ein falsch gebauter Eintrag kostet nur sich selbst. Neue
// Felder an Plan, Timer, Vorgang, Einkauf oder `vonMir` gehören auch hierher, sonst kommen sie auf keinem anderen Gerät an. Unbekannte oberste
// Felder bleiben unberührt; was mit ihnen geschieht, entscheidet der Aufrufer.
import { istAdresse } from '../adressen.js';
import { NOTIZ_HOECHSTENS } from '../helfer.js';

/**
 * Reichlich über allem Echten: Heute gibt es 111 Rezepte mit höchstens 57 Schritten und 30 je Teil; ein ganz gekochtes Gericht
 * bringt rund 230 Einträge.
 */
export const GRENZEN = {
  eintraege: 5000, // was ein Link aus Läufen wie „0-12" entfaltet, zusammen
  lauf: 200, // Länge eines Laufs
  werte: 50_000, // alle Werte eines Stands zusammen
  tiefe: 20, // Verschachtelung; der eigene Stand braucht 7
  text: 5000, // ein beliebiger Text, auch in Feldern, die diese Fassung nicht kennt
  name: 200, // Kennung, Schlüssel eines Schritts oder einer Zutat
  verweis: 1000, // Adresse, von der aus gekocht wurde; sie kann viele Teile nennen
  plan: 200, kochen: 100, timer: 200,
  schritte: 500, // Schritte oder Teile in einer Liste eines Vorgangs
  portionen: 1000,
  menge: 1e6, // Gramm oder Milliliter einer Ware
  minuten: 100 * 24 * 60,
  abstand: [10, 120] // Minuten zwischen zwei Gängen
};
const ZEITEN = [Date.UTC(2000, 0), Date.UTC(2100, 0)];

const istObjekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/** Hat der fremde Stand mehr, als er haben kann? Geht ohne Rekursion durch und hört auf, sobald es zu viel ist. */
export function zuGross(stand) {
  const zuViele = (x, hoechstens) => (Array.isArray(x) ? x.length : istObjekt(x) ? Object.keys(x).length : 0) > hoechstens;
  if (['plan', 'kochen', 'timer'].some((feld) => zuViele(stand?.[feld], GRENZEN[feld]))) return true;
  const offen = [[stand, 0]];
  for (let n = 0; offen.length; n++) {
    const [x, tiefe] = offen.pop();
    if (n > GRENZEN.werte || tiefe > GRENZEN.tiefe) return true;
    if (typeof x === 'string' && x.length > GRENZEN.text) return true;
    if (!x || typeof x !== 'object') continue;
    const inhalt = Object.entries(x);
    if (inhalt.length > GRENZEN.werte) return true;
    for (const [name, wert] of inhalt) {
      if (name.length > GRENZEN.text) return true;
      offen.push([wert, tiefe + 1]);
    }
  }
  return false;
}

// ---------- einzelne Werte ----------
// Jede Prüfung liefert den Wert, wie er gelten soll, oder undefined: Er ist nicht zu brauchen.

/** Ein Name, unter dem etwas nachgeschlagen wird: nicht leer und keiner, den jedes Objekt schon trägt („constructor"). */
const name = (x) => (typeof x === 'string' && x && x.length <= GRENZEN.name && !(x in {}) ? x : undefined);
const zahl = (von, bis) => (x) => (Number.isFinite(x) && x >= von && x <= bis ? x : undefined);
const ganz = (von, bis) => (x) => (Number.isInteger(x) ? zahl(von, bis)(x) : undefined);
const janein = (x) => (typeof x === 'boolean' ? x : undefined);
const zeitpunkt = zahl(...ZEITEN);
const verweis = (x) => (istAdresse(x) && x.length <= GRENZEN.verweis ? x : undefined);
const portion = (x) => (zahl(0, GRENZEN.portionen)(x) || undefined);
/** Eine gedeckte Menge, oder true bei einer Zutat ohne Menge. */
const vorhanden = (x) => (x === true ? x : zahl(0, GRENZEN.menge)(x));
const tag = (x) => {
  const [, j, m, t] = (typeof x === 'string' && /^(20\d\d)-(\d\d)-(\d\d)$/.exec(x)) || [];
  return j && new Date(Date.UTC(j, m - 1, t)).toISOString().startsWith(x) ? x : undefined;
};
const uhrzeit = (x) => (typeof x === 'string' && /^([01]?\d|2[0-3]):[0-5]\d$/.test(x) ? x : undefined);
/** „rezept/teil/schritt" */
const schritt = (x) => (name(x) && x.split('/').length === 3 && x.split('/').every(name) ? x : undefined);
const oderNull = (pruefe) => (x) => (x === null ? null : pruefe(x));

/** Nur die Einträge, die passen, jeden einmal; keine Liste: undefined. */
const liste = (pruefe) => (x) => (Array.isArray(x) && x.length <= GRENZEN.schritte
  ? [...new Set(x.filter((e) => pruefe(e) !== undefined))] : undefined);
/** Nur die Einträge unter brauchbaren Namen mit passendem Wert. */
const jeName = (pruefe) => (x) => (istObjekt(x)
  ? Object.fromEntries(Object.entries(x).filter(([k]) => name(k)).map(([k, w]) => [k, pruefe(w)]).filter(([, w]) => w !== undefined)) : undefined);

/**
 * Ein Objekt mit genau diesen Feldern. Was fehlt oder nicht passt, fehlt danach; fehlt so ein Feld aus `noetig`, ist das ganze
 * Objekt nicht zu brauchen.
 */
const objekt = (felder, noetig = []) => (x) => {
  if (!istObjekt(x)) return undefined;
  const da = Object.fromEntries(Object.entries(x).filter(([feld]) => Object.hasOwn(felder, feld))
    .map(([feld, wert]) => [feld, felder[feld](wert)]).filter(([, wert]) => wert !== undefined));
  return noetig.every((feld) => Object.hasOwn(da, feld)) ? da : undefined;
};

// ---------- der Stand ----------

const terminText = (x) => {
  const [datum, zeit, mehr] = typeof x === 'string' ? x.split(' ') : [];
  return mehr === undefined && tag(datum) && uhrzeit(zeit) ? x : undefined;
};
/** Der selbst gelegte Gang am Plan-Eintrag (menueplan.js). Ein falscher kostet nur sich selbst: Dann gilt wieder der Vorschlag. */
export const menueFeld = objekt({ gang: ganz(1, GRENZEN.plan), abstand: oderNull(ganz(...GRENZEN.abstand)), an: terminText }, ['gang', 'an']);
/** Ob mehrere Hauptspeisen gleichzeitig kommen, so gewählt (`wahlAus`, menue.js). Ein falsches kostet nur sich selbst: Dann gilt die Vorauswahl. */
export const hauptFeld = objekt({ gleich: janein, an: terminText }, ['gleich', 'an']);

/** Ein falsches Datum darf nicht still zu „ohne Termin" werden: Dann ist der Eintrag und mit ihm der Plan nicht zu brauchen. */
const PLANFELDER = {
  rezept: name, datum: oderNull(tag), zeit: oderNull(uhrzeit), ab: oderNull(tag), einkauf: janein, tage: oderNull(jeName(oderNull(tag))), menue: menueFeld, haupt: hauptFeld
};
const planEintrag = (e) => {
  const da = objekt(PLANFELDER, ['rezept'])(e);
  const heil = da && ['datum', 'zeit'].every((feld) => e[feld] == null || da[feld] != null)
    && (e.tage == null || (istObjekt(e.tage) && Object.values(e.tage).every((x) => x == null || tag(x))));
  return heil ? da : undefined;
};
const timerEintrag = objekt({ id: schritt, vorgang: oderNull(name), ende: zeitpunkt, dauer: oderNull(zahl(0, GRENZEN.minuten)), still: janein, frueh: janein, ohne: janein }, ['id', 'ende']);
const timerListe = (x) => liste(timerEintrag)(x)?.map(timerEintrag);
const ofenStand = objekt({ grad: ganz(0, 1000), art: name, um: zeitpunkt, gestellt: objekt({ grad: ganz(0, 1000), art: name, teil: name, um: zeitpunkt }) });

const karte = (x) => (x === 'pause' ? x : schritt(x));
const VORGANG = {
  anlass: objekt({ art: name, rezept: name, datum: oderNull(tag), zeit: oderNull(uhrzeit) }, ['art']), gerichte: liste(name),
  teile: liste(name), fertig: liste(schritt), bekannt: liste(schritt), verlauf: liste(karte), erschienen: liste(schritt),
  jetzt: oderNull(karte), ansicht: objekt({ karte, ab: ganz(0, GRENZEN.schritte) }, ['karte']), platz: objekt({ key: schritt, stelle: ganz(-1, GRENZEN.schritte) }, ['key', 'stelle']),
  vorher: oderNull(name), unterbrochen: oderNull(name), merke: oderNull(name), ausPause: janein, nurTimer: janein,
  ofen: jeName((x) => (['kuehlt', 'laeuft'].includes(x) ? x : undefined)),
  von: verweis, begonnen: zeitpunkt, um: zeitpunkt
};
const NOETIG = ['anlass', 'teile', 'fertig'];
const vorgangsStand = objekt(VORGANG, NOETIG);
const anderes = objekt({ id: name, stand: vorgangsStand, timer: timerListe, fertig: liste(schritt) }, ['id', 'stand', 'timer', 'fertig']);
const anderesKochen = (x) => liste(anderes)(x)?.map(anderes);
const vorgang = objekt({
  ...VORGANG, ruecknahme: objekt({ art: name, key: schritt, stand: vorgangsStand, timer: oderNull(timerEintrag), weitere: timerListe, ofen: ofenStand, andere: anderesKochen, anzahl: ganz(0, GRENZEN.schritte) }, ['key', 'stand'])
}, NOETIG);

const angabe = (pruefe) => objekt({ wert: oderNull(pruefe), um: zeitpunkt }, ['wert', 'um']);
const kochtage = (x) => liste(tag)(x)?.sort();
/** Sterne, Notiz und Kochtage (vonmir.js) */
const vonMir = objekt({
  sterne: angabe(ganz(1, 5)), notiz: angabe((x) => (typeof x === 'string' && x.length <= NOTIZ_HOECHSTENS ? x : undefined)), gekocht: kochtage
});

/** Der Einkauf je Liste (gedeckt.js); `zukauf` und `auswahl` sind immer da. */
const gedeckt = jeName(objekt({ habe: vorhanden, wagen: vorhanden, will: janein }));
const einkaufsStand = objekt({ zukauf: jeName(janein), auswahl: jeName(janein), gedeckt, gekocht: jeName(gedeckt), um: zeitpunkt });

/** Die Einträge, die sich brauchen lassen, je Kennung (`feld`) einer. */
const einmal = (eintraege, feld) => eintraege.filter((e, i) => e && eintraege.findIndex((x) => x?.[feld] === e[feld]) === i);

/**
 * Den Stand im heutigen Format auf das bringen, womit die App rechnen kann: { stand, verloren }, oder null, wenn Plan oder
 * Portionen falsch sind. `verloren`: Ein Kochvorgang oder Timer ist weggefallen.
 */
export function bereinigt(stand) {
  const plan = stand.plan.map(planEintrag);
  const portionen = Object.entries(stand.portionen);
  if (plan.includes(undefined) || portionen.some(([, n]) => portion(n) === undefined)) return null;
  const timer = einmal(stand.timer.map(timerEintrag), 'id');
  const kochen = jeName(vorgang)(stand.kochen);
  return {
    stand: {
      ...stand,
      plan: einmal(plan, 'rezept'),
      portionen: jeName(portion)(stand.portionen),
      erledigt: jeName(jeName(janein))(stand.erledigt),
      bereit: jeName(jeName(janein))(stand.bereit),
      einkauf: jeName((x) => (istObjekt(x) ? { zukauf: {}, auswahl: {}, ...einkaufsStand(x) } : undefined))(stand.einkauf),
      kochen,
      timer,
      vonMir: jeName(vonMir)(stand.vonMir ?? {}),
      auslaufend: jeName(janein)(stand.auslaufend ?? {})
    },
    verloren: timer.length < stand.timer.length || Object.keys(kochen).length < Object.keys(stand.kochen).length
  };
}
