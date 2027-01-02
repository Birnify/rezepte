// Kochfolge: mehrere Teile in einer sinnvollen Reihenfolge, ein Schritt je Karte (Konzept `konzept-kochfolge.md`).
//
// Vier Abschnitte: Regeln (rein, ohne Speicher), Stand lesen, Handlungen (ändern den Kochstand), Bild (was die
// Ansicht zeigt).
//
// Kochvorgang, wie er in `z.kochen` steht. Ein Schritt heißt immer „rezept/teil/schritt", ein Teil „rezept/teil":
//   anlass        { art: 'gericht', rezept } oder { art: 'menue', datum, zeit }: die Gerichte eines Termins (menue.js)
//   gerichte      nur beim Menü: alle seine Gerichte in der Reihenfolge des Plans, auch die, von denen gerade nichts gekocht wird; daraus
//                 folgen Gänge und Servierzeiten. `fertig`, `jetzt`, `verlauf` nennen dort auch Gang-Karten („gang/rezept/s01")
//   teile         die gekochten Teile
//   fertig        die erledigten Schritte in der Reihenfolge des Erledigens. Ein begonnener Warteschritt zählt als
//                 erledigt; sein Teil wartet, solange es den Timer gibt.
//   jetzt         die aktuelle Karte: ein Schritt oder 'pause'. Festgehalten, damit nichts von selbst wegblättert.
//   ansicht       { karte, ab } eine nur angesehene Karte; `ab`: Stelle in `verlauf`, vor der „Zurück" weitergeht
//   verlauf       gesehene Karten, die zuletzt gesehene hinten
//   vorher        Teil der vorigen Karte, für den Wechselblock und „Angefangenes zu Ende"
//   unterbrochen  Teil, dessen erster Schritt durch Vorholen verdrängt wurde: Er gilt als angefangen
//   ausPause      die Karte kam mit „Jetzt schon weiter", „Zurück" führt wieder in die Pause
//   erschienen    Timer, deren Rückkehrkarte dasteht: Auf ihr entfällt ihre Leiste
//   platz         { key, stelle } die Stelle der angesehenen Karte in der Folge, damit ihre Nummer nicht springt
//   nurTimer      aus Fassungen vor Stufe 6: nur angelegt, um einen Timer nach „Fertig" zu zeigen. Der Start räumt es weg
//   ruecknahme    { art?, key, stand, timer } für „Rückgängig", bis zum nächsten Kartenwechsel: der Stand und der Timer vor
//                 „Timer beenden", (art 'laenger') vor „5 Min. länger" oder (art 'frueh') vor „Schon fertig"; `key`: der Schritt des Timers.
//                 (art 'ohne') vor „Ohne Timer weiter", dazu `weitere` (Timer, die damit endeten oder verstummten) und `ofen` (`z.ofen` davor).
//                 (art 'sprung') vor „Diesen jetzt machen" über `anzahl` offene Schritte, ohne `timer`. Ältere
//                 Fassungen lesen es und zeigen nach „5 Min. länger" kein „Rückgängig"
//   merke         der Vorgang, von dem ein Sprung zu einem Timer hierher geführt hat
//   von           die Adresse, von der aus das Kochen begonnen wurde
//   bekannt       alle Schritte der Teile in der Reihenfolge, mit der zuletzt gekocht wurde; daran erkennt umwandlung.js
//                 nach einer Rezeptänderung neue und umgestellte Schritte. Fehlt an Vorgängen aus Stufe 2
//   ofen          { Schritt: 'kuehlt' | 'laeuft' } erledigte Vorheiz-Schritte, deren Karte anders lautete (ofen.js); darf fehlen
//   begonnen, um  Beginn und letzte Handlung (Ansehen zählt nicht)
import { timerDauer, timerKurz, kurz, grossAnfang, zahl, isoTag } from '../helfer.js';
import { z, speichern } from './stand.js';
import { arbeitVon, dabeiVon, faktor, erledigt, gerichtVon, rezept } from './rezepte.js';
import { topfZeile } from './topf.js';
import { schrittSache, gleicheSache, timerName } from './sache.js';
import { teilKey, vorgang, vorgangFuer, neueKennung, leererVorgang } from './vorgang.js';
import { menuePlan, mitGaengen, naechsterGang, imSchlussstueck, istGangKey, fuerSich, legungAus } from './menue.js';
import { kochSchritte, schrittText, gerundeteRestzeit, gegenText, rundeUhr } from './kochen.js';
import { zutatenImSchritt, bereitzulegen } from './schrittzutaten.js';
import { hinweisZeile, fertigZeile, vorherZeile, lagerZeile, nachsehZeilen } from './schrittangaben.js';
import {
  findeTimer, timerListe, timerOrt, istLose, timerTeil, starteTimer, beendeTimer, setzeTimerZurueck, stelleTimerHer, verlaengereTimer, lassAblaufen, stelleStill,
  timerDesTeils, gehoertZu, raeumeVorgaenger, istLangeDauer, istLangerTimer, istPausenTimer, stellePausenTimer,
  abgelaufen, ablageZeit, restSekunden, uhrText
} from './timer.js';
import { aktiverVorgang, gleicherTermin, hatBegonnen, liegtGeblieben, wartenderTeil } from './lebenslauf.js';
import { istFrei, istGebunden, offener, teilFertig, teilVon, mitKey, gelegtIn } from './kochteil.js';
import {
  belegungen, belegungVon, belegtBis, alsFremde, heissBis, imWeg, haeltSelbst, gestelltVon, neuZuHeizen, istVorheizen, vertraegt, passeAn, angepasst, verlassen,
  belegtWarnung, belegtGrund, ofenEinstellung
} from './ofen.js';
import { nachRang, timerZeile, ruecknahmeText, fertigWort, nochText } from './kochfuss.js';

const MINUTE = 60000;
const PAUSE = 'pause';
/** Minuten hinter „Noch nicht fertig". */
export const LAENGER = 5;

// ---------- Regeln ----------
// Teile und Schritte beschreibt kochteil.js, den Ofen ofen.js. `merk`: { letzter, unterbrochen, reihe, ofen }, womit die Regeln neben
// den Teilen rechnen; `reihe`: die Teile der erledigten Schritte in der Reihenfolge des Erledigens; `ofen`: { fremd, zuletzt,
// gestellt } (andere Belegungen, letzte Benutzung, letzte Einstellung).

const restWarten = (t) => t.schritte.reduce((summe, s) => summe + (istFrei(s) && !t.erledigt.has(s.key) ? s.timer : 0), 0);

/** Wartezeiten des eigenen Teils, deren Ergebnis der Schritt braucht: alle davor, in die er nicht gelegt ist. */
function wartetAuf(t, s, teile) {
  const gelegt = gelegtIn(s, teile);
  return [...t.warten].filter(([key]) => mitKey(t.schritte, key).nr < s.nr && !gelegt.includes(key)).map(([key, ende]) => ({ key, ende }));
}

/** Womit ein Teil weitergeht, und ab wann: { schritt, ab }. Endet er mit Wartezeiten, wird nach der ersten gesehen. */
function wieWeiter(t, teile) {
  const schritt = offener(t);
  if (schritt) return { schritt, ab: Math.max(0, ...wartetAuf(t, schritt, teile).map((w) => w.ende)) };
  const [erste] = [...t.warten].sort((a, b) => a[1] - b[1]);
  return erste ? { schritt: mitKey(t.schritte, erste[0]), ab: erste[1] } : null;
}

/** Menü: der geplante Beginn eines Anrichtens, solange daran nichts getan ist, sonst 0. */
const beginntAb = (t) => (t.ab && !t.erledigt.size && t.offenBis == null ? t.ab : 0);

/**
 * Menü, à la minute: Das Schlussstück eines späteren Gangs beginnt erst, wenn der davor serviert ist. Was dafür aus dem Ofen
 * muss, wartet nie.
 */
function wartetAufGang(t, schritt, teile) {
  const davor = t.nach && teile.find((x) => x.id === t.nach);
  if (!davor || teilFertig(davor) || !schritt || !imSchlussstueck(t, schritt, teile)) return false;
  return !wartetAuf(t, schritt, teile).some(({ key }) => mitKey(t.schritte, key).geraet);
}

/**
 * Menü: Vor manchen Schritten wartet ein geplanter Teil auf die Uhr (`t.halte`), damit er nicht lange fertig herumsteht oder nicht gleich nach
 * der Gang-Karte kommt. 0, wenn es nicht (mehr) zu warten hat: Der Schritt läuft schon, oder etwas muss dafür aus dem Ofen. Was gart,
 * bleibt nie länger dort, als sein Timer läuft.
 */
function haeltAn(t, schritt, teile) {
  const um = schritt && t.offenBis == null && t.halte?.get(schritt.key);
  if (!um || schritt.direkt) return 0;
  if (schritt.wartet) return um;
  return Math.min(um, ...wartetAuf(t, schritt, teile).map(({ key, ende }) => ({ w: mitKey(t.schritte, key), ende })).filter(({ w }) => verkocht(w))
    .map(({ w, ende }) => (w.geraet ? 0 : ende)));
}
/** Menü: Vor diesem Zeitpunkt geht das Anrichten nicht los oder nicht weiter; 0 ohne. */
const wartetBis = (t, teile) => Math.max(beginntAb(t), haeltAn(t, offener(t), teile));

/**
 * Regel 9: Legt das Rezept das Vorheizen in eine Wartezeit, nach der gleich in den Ofen kommt, was gewartet hat, beginnt es erst so spät,
 * dass der Ofen zu ihrem Ende heiß ist: Er läuft sonst lange leer. Der Zeitpunkt; 0, wenn es nichts abzuwarten gibt.
 */
function heiztAb(t, teile) {
  const schritt = offener(t);
  if (!schritt || t.offenBis != null || !istFrei(schritt) || !istVorheizen(schritt)) return 0;
  const [key] = gelegtIn(schritt, teile);
  const x = key && teile.find((y) => mitKey(y.schritte, key));
  const danach = t.schritte.slice(t.schritte.indexOf(schritt) + 1).find((s) => !gelegtIn(s, teile).includes(schritt.key));
  if (!x?.warten.has(key) || !danach || gelegtIn(danach, teile).includes(key) || (x !== t && !t.braucht.includes(x.id))) return 0;
  return x.warten.get(key) - schritt.timer * MINUTE;
}
/** Vor diesem Zeitpunkt ist der Teil nicht dran; 0 ohne. */
const nichtVor = (t, teile) => Math.max(wartetBis(t, teile), heiztAb(t, teile));

/** Menü: Wie lange hielte der Teil den Ofen, wenn er ihn jetzt mit diesem Schritt nähme? */
function ofenDauer(t, schritt, jetzt) {
  const danach = kopie([t]);
  fuehreAus(danach, schritt, jetzt, true);
  return (belegtBis(belegungVon(danach[0]) ?? {}, jetzt) ?? jetzt + schritt.timer * MINUTE) - jetzt;
}

/** Menü: Der Ofen-Plan des früheren Gangs geht vor. Was ihn stören würde, als Belegungen. */
function vorbehalten(t, schritt, teile, jetzt) {
  const fruehere = t.rang == null ? [] : teile.filter((x) => x.rang < t.rang && x.ofenplan?.length && offener(x));
  if (!fruehere.length) return [];
  const bis = jetzt + ofenDauer(t, schritt, jetzt);
  return fruehere.flatMap((x) => x.ofenplan.filter((o) => !x.erledigt.has(o.key) && bis > o.von && !vertraegt(o, schritt.geraet))
    .map((o) => ({ teil: x.id, b: x.b, grad: o.grad, art: o.art, heizt: false, key: null, ende: o.bis, rest: 0 }))).slice(0, 1);
}

/**
 * Regel 6: Ein Teil geht erst, wenn alles fertig ist, was er braucht. Nicht Gewähltes gilt als fertig. Legt das Rezept
 * den Schritt in eine laufende Wartezeit, muss deren Teil nicht fertig sein, alles andere Gebrauchte schon (die Jus
 * lässt sich nicht passieren, während die Ente ruht, solange sie noch nicht eingekocht ist).
 */
function gesperrt(t, schritt, teile, warten) {
  if (wartetAufGang(t, schritt, teile)) return true;
  const gelegt = schritt ? gelegtIn(schritt, teile) : [];
  const wartet = (x) => warten.some((w) => w.teil === x.id && gelegt.includes(w.key));
  return t.braucht.some((id) => teile.some((x) => x.id === id && x !== t && !teilFertig(x) && !wartet(x)));
}

const laufende = (teile, jetzt) => teile.flatMap((t) => [...t.warten].map(([key, ende]) => ({ key, ende, teil: t.id, b: t.b, ohne: !!t.ohne?.has(key) })))
  .filter((w) => w.ende > jetzt).sort((a, b) => a.ende - b.ende);

/**
 * Regel 5: die Wartezeit, die abliefe, während man an diesem Schritt gebunden wäre. Ausgenommen sind die Wartezeit, in
 * die das Rezept den Schritt selbst legt (alle anderen zählen), und was schon begonnen wurde.
 */
function stoerung(t, s, teile, warten) {
  if (t.offenBis != null) return null;
  const gebunden = [s, ...direktDanach(t, s)].reduce((summe, x) => summe + (istGebunden(x) ? x.timer : 0), 0);
  if (!gebunden) return null;
  const gelegt = gelegtIn(s, teile);
  // Eine Wartezeit ohne Timer hält nichts auf: Die Pause davor hätte kein sichtbares Ende.
  return warten.find((w) => !w.ohne && !gelegt.includes(w.key) && w.ende < warten.jetzt + gebunden * MINUTE) || null;
}

/** Die Schritte, die mit diesem zusammen getan werden müssen: alle mit `direkt`, die unmittelbar folgen. */
function direktDanach(t, s) {
  const danach = t.schritte.slice(t.schritte.indexOf(s) + 1);
  const ende = danach.findIndex((x) => x.direkt !== true);
  return ende < 0 ? danach : danach.slice(0, ende);
}

/**
 * Regel 10: Was zusammengehört, bleibt zusammen. Das ist im Teil, an dem gerade
 * gearbeitet wurde, ein Schritt, der nur eine Wartezeit startet („ziehen lassen": ein Tipp, dann läuft sie), und in jedem Teil der
 * Schritt mit `direkt` nach dem eben getanen (die Gelatine in die warme Sahne). Dazwischen kommt nur ein Handgriff an etwas, das
 * sonst verbrennt (`brennt`), und danach geht es hier weiter.
 */
function gehoertDazu({ t, schritt }, letzter) {
  if (!offener(t) || t.offenBis != null || !t.erledigt.size) return false;
  const davor = t.schritte[t.schritte.indexOf(schritt) - 1];
  if (!davor || !t.erledigt.has(davor.key)) return false;
  return schritt.direkt === true || (t.id === letzter && istFrei(schritt) && !istFrei(davor));
}

/** So lange darf etwas, das weitergart, liegen bleiben, wenn der Schritt danach selbst einige Minuten bindet. */
const NACHGAREN = 5 * MINUTE;
/** Was seit mindestens `seit` ms im Ofen oder auf dem Herd fertig ist und weitergart, oder was jemand selbst für fertig erklärt hat. */
const gartWeiter = (t, jetzt, seit = 0) => [...t.warten].some(([key, ende]) => {
  const w = mitKey(t.schritte, key);
  return ende <= jetzt - seit && (t.frueh?.has(key) || (gartNoch(w) && !istVorheizen(w) && fertigWort(w) !== 'Wasser kocht'));
});
const brennt = ({ t, schritt }, jetzt) => gartWeiter(t, jetzt, istGebunden(schritt) ? NACHGAREN : 0);

/** So kurz ist eine Pause keine. */
const KURZE_PAUSE = 3 * MINUTE;
/** So lange darf Abgelaufenes, das nur ruht, zieht oder kühlt, höchstens auf einen angefangenen Teil warten. */
const AUFSCHUB = 10 * MINUTE;
/**
 * Regel 4: Holt das Abgelaufene seinen Teil sofort vor? Was gart, aufgeht oder als Fleisch ruht, verdirbt; heißes Wasser und ein heißer
 * Ofen nicht. Kommt nach dem Vorheizen gleich das Garen, ist es nur ein Handgriff, und der Ofen steht nicht leer. Im Menü zählt die Uhr.
 * `lange`: Sonst käme jetzt etwas mit Timer, bei dem man dabeibleiben muss. Dann geht ein kurzer Handgriff vor (sieben, weiter
 * kühlen: Die nächste Wartezeit läuft nebenher), und kein Wasser kocht minutenlang vor sich hin.
 */
function eilt(t, schritt, jetzt, lange) {
  if (t.rang != null || (t.offenBis != null && t.offenBis <= jetzt)) return true;
  return [...t.warten].filter(([, ende]) => ende <= jetzt).some(([key, ende]) => {
    const w = mitKey(t.schritte, key);
    if (jetzt - ende >= AUFSCHUB || t.frueh?.has(key)) return true;
    if (istVorheizen(w)) return istFrei(schritt);
    if (lange && !istGebunden(schritt)) return true;
    if (fertigWort(w) === 'Wasser kocht') return lange;
    const zustand = zustandText(w);
    return zustand === 'geht auf' || (zustand === 'ruht' && !/teig|masse/i.test(w.text)) || gartNoch(w);
  });
}

/**
 * Regel 9, Ausnahme: Legt das Rezept das Vorheizen in die Wartezeit eines anderen Teils, kommt es erst dort, auch wenn der Ofen schon
 * frei wäre: Was gebacken wird, wäre sonst lange vor dem Rest fertig.
 */
const zuFrueh = ({ t, schritt }, teile) => offener(t) && t.offenBis == null && istVorheizen(schritt)
  && gelegtIn(schritt, teile).some((key) => teile.some((x) => x !== t && mitKey(x.schritte, key) && !x.erledigt.has(key)));

/** Was genau jetzt dran ist: { schritt, zurueckgestellt }; `schritt` null, wenn nichts geht. */
function jetztDran(teile, { letzter, unterbrochen, reihe = [], ofen }, jetzt) {
  const warten = Object.assign(laufende(teile, jetzt), { jetzt });
  // Nachsehen (nichts mehr offen) geht immer.
  const spaeter = teile.some((t) => offener(t) && nichtVor(t, teile) > jetzt);
  const alle = teile.filter((t) => nichtVor(t, teile) <= jetzt).map((t) => ({ t, ...wieWeiter(t, teile) }))
    .filter(({ t, schritt, ab }) => schritt && ab <= jetzt && (!offener(t) || !gesperrt(t, schritt, teile, warten)));
  // Regel 8: Ein Ofen-Schritt beginnt nicht, solange etwas anderes den Ofen anders braucht. Wer ihn selbst so belegt, darf weiter;
  // Nachsehen und Herausnehmen gehen immer.
  const belegt = belegungen(teile, ofen?.fremd ?? [], jetzt);
  const darf = ({ t, schritt }) => !offener(t) || t.offenBis != null || haeltSelbst(schritt, belegt, ofen?.gestellt);
  const imOfenplan = ({ t, schritt }) => (schritt.geraet ? vorbehalten(t, schritt, teile, jetzt) : []);
  const ohneOfen = alle.map((x) => ({ ...x, weg: darf(x) ? [] : [...imWeg(x.schritt, belegt), ...imOfenplan(x)] })).filter((x) => x.weg.length);
  const zurueckgestellt = ohneOfen.sort((a, b) => restWarten(b.t) - restWarten(a.t)).map(({ schritt, weg }) => ({ schritt, belegt: weg[0] }));
  const erlaubt = alle.filter((x) => !ohneOfen.some(({ t }) => t === x.t));
  // Geht sonst nichts und läuft nichts, bleibt die Folge nicht stehen.
  const rechtzeitig = erlaubt.filter((x) => !zuFrueh(x, teile));
  const bereit = rechtzeitig.length || warten.length || spaeter ? rechtzeitig : erlaubt;
  const seit = ({ t }) => Math.min(...[...t.warten.values(), t.offenBis ?? Infinity].filter((ende) => ende <= jetzt));
  const dazu = bereit.filter((x) => gehoertDazu(x, letzter));
  const zusammen = dazu.find(({ t }) => t.id === letzter) ?? dazu[0];
  if (zusammen) {
    const [eilig] = istFrei(zusammen.schritt) ? [] : bereit.filter((x) => brennt(x, jetzt)).sort((a, b) => seit(a) - seit(b));
    return { schritt: (eilig ?? zusammen).schritt, zurueckgestellt };
  }

  const stoert = new Map(bereit.map(({ t, schritt }) => [schritt, stoerung(t, schritt, teile, warten)]));
  // Regel 4: Abgelaufenes geht vor, Garendes zuerst, dann das am längsten abgelaufene. Was nicht eilt, wartet auf die nächste Pause eines angefangenen Teils.
  const offen = bereit.filter((x) => x.t.erledigt.size && offener(x.t) && seit(x) === Infinity && !stoert.get(x.schritt));
  const mittendrin = offen.length > 0;
  const lange = offen.every((x) => istGebunden(x.schritt));
  // Beginnt mit ihm eine Kette, in die ein anderer Timer hineinliefe, wartet es auch darauf: Aus der Kette kommt man nicht heraus.
  const kette = ({ t, schritt }) => t.rang == null && stoert.get(schritt) && direktDanach(t, schritt).length > 0 && ![...t.warten.keys()].some((key) => gartNoch(mitKey(t.schritte, key)));
  const abgelaufen = bereit.filter((x) => seit(x) < Infinity);
  for (const x of abgelaufen.filter(kette)) zurueckgestellt.push({ schritt: x.schritt, nach: stoert.get(x.schritt).b });
  const [zurueck] = abgelaufen.filter((x) => !kette(x) && (!mittendrin || eilt(x.t, x.schritt, jetzt, lange)))
    .sort((a, b) => gartWeiter(b.t, jetzt) - gartWeiter(a.t, jetzt) || seit(a) - seit(b));
  if (zurueck) return { schritt: zurueck.schritt, zurueckgestellt };

  // Menü: Was fertig auf dem Teller ist, wird serviert.
  const servieren = bereit.find(({ schritt }) => schritt.gang);
  if (servieren) return { schritt: servieren.schritt, zurueckgestellt };

  const machbar = bereit.filter((x) => seit(x) === Infinity).filter(({ schritt }) => {
    const nach = stoert.get(schritt);
    if (nach) zurueckgestellt.push({ schritt, nach: nach.b });
    return !nach;
  });
  // Regel 3: beim Teil bleiben, dann zurück zu dem, der zuletzt unterbrochen wurde, dann was das Rezept in eine laufende
  // Wartezeit legt, dann Angefangenes; Regel 1: sonst die längste restliche Wartezeit.
  const gelegt = ({ schritt }) => { const in_ = gelegtIn(schritt, teile); return Number(warten.some((w) => in_.includes(w.key))); };
  const zuletzt = ({ t }) => reihe.lastIndexOf(t.id);
  const angefangen = ({ t }) => Number(t.erledigt.size > 0 || t.id === unterbrochen);
  // Menü: Ein Anrichten, dessen Zeit gekommen ist, geht der Vorbereitung vor, das des früheren Gangs dem späteren.
  const vorn = Math.min(...machbar.map(({ t }) => t.rang ?? Infinity));
  const engere = vorn < Infinity ? machbar.filter(({ t }) => t.rang === vorn) : machbar;
  const wahl = engere.find(({ t }) => t.id === letzter)
    || engere.sort((a, b) => zuletzt(b) - zuletzt(a) || gelegt(b) - gelegt(a) || angefangen(b) - angefangen(a) || (a.t.ab ?? 0) - (b.t.ab ?? 0) || restWarten(b.t) - restWarten(a.t))[0];
  if (wahl) {
    // Regel 9: Ist der Ofen frei, kommt das Vorheizen vor allen Schritten ohne Timer.
    const heizen = wahl.schritt.timer || belegt.length ? [] : machbar.filter(({ schritt }) => schritt.timer && istVorheizen(schritt));
    return { schritt: (heizen.sort((a, b) => restWarten(b.t) - restWarten(a.t))[0] ?? wahl).schritt, zurueckgestellt };
  }
  if (warten.length || spaeter) return { schritt: null, zurueckgestellt };
  // Blockade: Es läuft nichts mehr, und die Folge darf nicht stehen bleiben. Der Ofen-Schritt mit der längsten restlichen
  // Wartezeit wird frei, seine Karte warnt. Auf ein anderes Kochen wird gewartet, solange dessen Ofen-Timer läuft oder es eben erst vorgeheizt hat.
  const laeuftAnderswo = (x) => x.weg.some(({ fremd, inArbeit }) => fremd && inArbeit > jetzt);
  const frei = ohneOfen.find((x) => !laeuftAnderswo(x));
  // Brauchen sich Teile gegenseitig, gilt dasselbe für den ersten offenen Schritt.
  return { schritt: frei?.schritt ?? (ohneOfen.length ? null : teile.map(offener).find(Boolean) ?? null), zurueckgestellt };
}

/**
 * Der nächste Schritt nach den Regeln des Konzepts: { schritt, dann, weiterUm, zurueckgestellt }. `schritt` null heißt
 * Pause bis `weiterUm`, danach kommt `dann`; ist auch das null, ist alles erledigt.
 * `letzter`: der Teil, an dem gerade gearbeitet wurde. `zurueckgestellt`: [{ schritt, nach }] nach Regel 5, [{ schritt, belegt }]
 * wegen des Ofens.
 */
export function naechsterSchritt(teile, { letzter = null, unterbrochen = null, reihe = [], ofen } = {}, jetzt = Date.now()) {
  const merk = { letzter, unterbrochen, reihe, ofen };
  const dran = jetztDran(teile, merk, jetzt);
  if (dran.schritt) return { ...dran, dann: null, weiterUm: null };
  const sonst = [...laufende(teile, jetzt).map((w) => w.ende), ...(ofen?.fremd ?? []).flatMap((x) => [x.inArbeit, x.frei])].filter((ende) => ende > jetzt);
  const enden = [...sonst, ...teile.map((t) => nichtVor(t, teile))].filter((ende) => ende > jetzt);
  for (const ende of enden.sort((a, b) => a - b)) {
    const { schritt } = jetztDran(teile, merk, ende);
    if (!schritt) continue;
    // Wer schon kocht, macht für wenige Minuten keine Pause, wenn nur die Uhr noch nicht so weit ist.
    const nurDieUhr = ende - jetzt <= KURZE_PAUSE && sonst.every((x) => x > ende) && wartetBis(teilVon(teile, schritt), teile) === ende;
    if (nurDieUhr && teile.some((t) => t.erledigt.size)) return { schritt, dann: null, weiterUm: null, zurueckgestellt: [] };
    return { ...dran, dann: schritt, weiterUm: ende };
  }
  return { ...dran, dann: null, weiterUm: null };
}

/** `oben`: bei einer Spanne („60–90 Minuten") mit dem oberen Wert statt mit dem, auf dem der Timer steht. */
const timerMinuten = (s, oben) => (oben && s.timerBis) || s.timer;

/**
 * Geschätzte Minuten Arbeit an einem Schritt; beim Warteschritt läuft die Wartezeit daneben. Die Schritte ohne Timer teilen sich,
 * was von der Arbeit des Teils nach dem Dabeibleiben übrig ist, jeder 1 bis 10 Minuten.
 */
export function schrittMinuten(s, oben = false) {
  if (s.gang) return 0;
  if (s.timer) return istFrei(s) ? 0 : timerMinuten(s, oben);
  if (s.ofen === 'laeuft') return 1;
  const ohne = s.b.schritte.filter((x) => !x.timer).length || 1;
  return Math.min(10, Math.max(1, (arbeitVon(s.b) - dabeiVon(s.b)) / ohne));
}

/** Einen Schritt an den (kopierten) Teilen ausführen; liefert die Uhrzeit danach. */
function fuehreAus(teile, s, um, oben = false) {
  const t = teilVon(teile, s);
  if (t.erledigt.has(s.key)) { t.warten.delete(s.key); return um; } // nachgesehen
  const lief = s.key === offener(t)?.key ? t.offenBis : null;
  wartetAuf(t, s, teile).forEach((w) => t.warten.delete(w.key));
  t.schritte.filter((x) => x.nr <= s.nr).forEach((x) => t.erledigt.add(x.key));
  t.offenBis = null;
  if (istFrei(s)) t.warten.set(s.key, lief ?? um + timerMinuten(s, oben) * MINUTE);
  return lief != null && !istFrei(s) ? Math.max(um, lief) : um + schrittMinuten(s, oben) * MINUTE;
}

/** `oben`: laufende Timer enden so spät, wie ihre Spanne reicht. */
const kopie = (teile, oben = false) => teile.map((t) => {
  const bis = (key, ende) => (oben && t.oben?.get(key)) || ende;
  return {
    ...t, erledigt: new Set(t.erledigt), warten: new Map([...t.warten].map(([key, ende]) => [key, bis(key, ende)])),
    offenBis: t.offenBis == null ? t.offenBis : bis(offener(t)?.key, t.offenBis)
  };
});

/**
 * Die Folge ab der aktuellen Karte (`start`: Schritt oder null für die Pause) vorausberechnen:
 * { eintraege: [{ schritt, um, bis, wartetBis, nachsehen, nachPause, uebersprungen, wieder }], ende, sperren }. `um`: wann er beginnt, `bis`:
 * wann der Handgriff getan ist, `wartetBis`: das Ende seiner Wartezeit. `sperren`: [{ schritt, belegt, von, bis }], wo ein Schritt auf
 * den Ofen warten musste. `nachsehen`: Der Schritt ist getan, nur seine Wartezeit am Ende des Teils war noch offen. `wieder`: noch einmal vorheizen, weil ein anderer Teil den Ofen umstellt.
 * Gerechnet wird mit den Timern, bei einer Spanne also mit dem unteren Wert; `oben`: mit dem oberen.
 */
export const vorausberechnung = (teile, start, merk = {}, jetzt = Date.now(), oben = false) => durchlauf(teile, start, merk, jetzt, oben);

/** Das Ende, wenn jede Spanne bis zum oberen Wert dauert; gezeigt wird es als „spätestens" (`spaetestensUm`). */
export function spaetestesEnde(teile, start, merk = {}, jetzt = Date.now()) {
  return Math.max(durchlauf(teile, start, merk, jetzt, false).ende, durchlauf(teile, start, merk, jetzt, true).ende);
}

function durchlauf(teile, start, merk, jetzt, oben) {
  const sim = kopie(teile, oben);
  const fremd = merk.ofen?.fremd ?? [];
  let { zuletzt, gestellt } = merk.ofen ?? {};
  const wieder = new Set();
  const eintraege = [];
  const sperren = new Map();
  let { letzter = null } = merk;
  const reihe = [...(merk.reihe ?? [])];
  let um = jetzt;
  let schritt = start;
  let nachPause = false;
  for (;;) {
    if (!schritt) {
      const n = naechsterSchritt(sim, { ...merk, letzter, reihe, ofen: { ...merk.ofen, gestellt } }, um);
      schritt = n.schritt || n.dann;
      if (!schritt) return { eintraege, ende: um, sperren: [...sperren.values()].filter((x) => x.bis != null) };
      for (const x of n.zurueckgestellt.filter((y) => y.belegt)) {
        const da = sperren.get(x.schritt.key);
        if (da) da.belegt = x.belegt; else sperren.set(x.schritt.key, { ...x, von: um, bis: null });
      }
      nachPause = !n.schritt;
      if (nachPause) um = n.weiterUm;
    }
    const t = teilVon(sim, schritt);
    const vorher = belegungen(sim, fremd, um);
    if (!t.erledigt.has(schritt.key)) schritt = passeAn(schritt, vorher, { zuletzt, gestellt }, um);
    // Übersprungenes desselben Teils gilt mit diesem Schritt als erledigt und steht deshalb davor.
    for (const s of t.schritte) if (s.nr < schritt.nr && !t.erledigt.has(s.key)) eintraege.push({ schritt: s, um, uebersprungen: true });
    const eintrag = { schritt, um, nachsehen: t.erledigt.has(schritt.key), nachPause, wieder: wieder.has(schritt.key) };
    eintraege.push(eintrag);
    if (sperren.has(schritt.key)) sperren.get(schritt.key).bis ??= um;
    if (!t.erledigt.has(schritt.key)) gestellt = gestelltVon(schritt, gestellt, um);
    const begonnen = um;
    um = fuehreAus(sim, schritt, um, oben);
    Object.assign(eintrag, { bis: um, wartetBis: t.warten.get(schritt.key) ?? null });
    const weg = verlassen(vorher, belegungen(sim, fremd, um), [schritt]);
    if (weg) zuletzt = { grad: weg.grad, art: weg.art, um: istGebunden(schritt) ? um : begonnen };
    for (const x of sim) {
      const neu = neuZuHeizen(x, gestellt, sim);
      if (!neu || wieder.has(neu.key)) continue; // einmal genügt: Die Rechnung muss enden
      wieder.add(neu.key);
      x.erledigt.delete(neu.key);
      x.warten.delete(neu.key);
    }
    letzter = t.id;
    reihe.push(t.id);
    schritt = null;
    nachPause = false;
  }
}

// ---------- Stand lesen ----------

/** Der Timer eines Schritts, soweit er zu diesem Vorgang gehört. */
const eigenerTimer = (id, key) => { const t = findeTimer(key); return t && gehoertZu(t, id) ? t : null; };

const brauchtKeys = (r, b) => (b.braucht || []).map((x) => `${gerichtVon(r, b).id}/${x}`);

/** `id`: der Vorgang; null, solange keiner begonnen hat. `menue`: siehe `menueVon`. */
function teileAus(id, r, bausteine, schritte, fertig, jetzt, menue = null) {
  const ende = (s) => (s && eigenerTimer(id, s.key)?.ende) || null;
  /** Nur, solange der Timer so läuft, wie er gestartet wurde: Verlängert hat ihn jemand, der nachgesehen hat. */
  const spaetestens = (s) => {
    const timer = s.timerBis ? eigenerTimer(id, s.key) : null;
    return timer && timer.dauer === s.timer && !abgelaufen(timer, jetzt) ? timer.ende + (s.timerBis - s.timer) * MINUTE : null;
  };
  const teile = bausteine.filter((b) => b.schritte.length).map((b) => {
    const teil = teilKey(r, b);
    const eigene = schritte.filter((s) => s.teil === teil);
    const t = {
      id: teil, b, schritte: eigene, braucht: brauchtKeys(r, b),
      erledigt: new Set(fertig.filter((key) => mitKey(eigene, key)))
    };
    t.warten = new Map(eigene.filter((s) => istFrei(s) && t.erledigt.has(s.key) && ende(s) != null).map((s) => [s.key, ende(s)]));
    t.frueh = new Set([...t.warten.keys()].filter((key) => eigenerTimer(id, key).frueh));
    t.ohne = new Set([...t.warten.keys()].filter((key) => eigenerTimer(id, key).ohne));
    t.offenBis = ende(offener(t));
    t.oben = new Map(eigene.map((s) => [s.key, spaetestens(s)]).filter(([, bis]) => bis));
    return t;
  });
  return menue ? mitGaengen(teile, menue, fertig) : teile;
}

/**
 * Menü: die Gänge für diese Teile (`menuePlan`). `gerichte`: Rezepte. Den Beginn der Anrichten gibt es erst am Esstag; wer eines
 * früher kocht, wartet nicht darauf. `ordnung`, `gleich`: siehe `legungAus` (menue.js). `ohneOfen`: als bräuchte kein Teil den Ofen, für die Frage, ob er der Grund ist.
 */
export function gaengePlan({ datum, zeit, gerichte, ordnung = null, gleich = null, ohneOfen = false }, teile, jetzt = Date.now()) {
  const heutig = !!datum && isoTag(new Date(jetzt)) >= datum;
  const frisch = gerichte.flatMap((r) => neueTeile(r, r.bausteine)).filter((t) => teile.some((x) => x.id === t.id))
    .map((t) => (ohneOfen ? { ...t, schritte: t.schritte.map((s) => ({ ...s, geraet: undefined })) } : t));
  return menuePlan({ datum: heutig ? datum : null, zeit, gerichte, ordnung, gleich, ohneOfen }, frisch, (x, start, oben = true) => vorausberechnung(x, null, {}, start, oben), { ruht: ruhtNur, gart: verkocht });
}
/** Diese Teile mit den Regeln ihres Menüs und den Gang-Karten, wie sie beim Kochen ab `jetzt` gelten; schon Serviertes bleibt es. */
export function mitMenue(menue, teile, jetzt = Date.now()) {
  const serviert = menue.gerichte.flatMap((r) => aktiverVorgang(r)?.s.fertig ?? []).filter(istGangKey);
  return mitGaengen(teile, gaengePlan(menue, teile, jetzt), serviert);
}
/** Ein Gericht für sich, das heute gegessen wird (oder schon werden sollte): geplant wie ein Menü mit einem Gang, sonst null. */
function heuteFuerSich(r, jetzt) {
  const e = z.plan.find((x) => x.rezept === r.id);
  // Isst noch ein anderes mit, stammt der einzelne Vorgang aus einem früheren Stand: Er bleibt, wie er war, bis er zum Menü wird.
  if (!e?.datum || e.datum > isoTag(new Date(jetzt)) || z.plan.some((x) => x !== e && rezept(x.rezept) && gleicherTermin(x, e))) return null;
  return fuerSich(e, r);
}
/** Der Plan eines Kochvorgangs: beim Menü, und wenn ein einzelnes Gericht heute gegessen wird; sonst null. */
function menueVon({ anlass, gerichte }, r, bausteine, jetzt) {
  if (anlass.art !== 'menue') {
    const allein = heuteFuerSich(r, jetzt);
    return allein && gaengePlan(allein, neueTeile(r, bausteine), jetzt);
  }
  const alle = (gerichte ?? []).map(rezept).filter(Boolean);
  const teile = bausteine.filter((b) => b.schritte.length).map((b) => ({ id: teilKey(r, b) }));
  return alle.length ? gaengePlan({ ...anlass, gerichte: alle, ...legungAus(z.plan, anlass) }, teile, jetzt) : null;
}

// Für die Tagesrechnung (tagesrechnung.js): Teile auch ohne Vorgang und aus mehreren Gerichten.

/** Teile, an denen noch nichts getan ist, ohne Blick in den Stand. */
export function neueTeile(r, bausteine) {
  const schritte = kochSchritte(r, bausteine);
  return bausteine.filter((b) => b.schritte.length).map((b) => {
    const id = teilKey(r, b);
    return {
      id, b, schritte: schritte.filter((s) => s.teil === id), braucht: brauchtKeys(r, b),
      erledigt: new Set(), warten: new Map(), offenBis: null, oben: new Map()
    };
  });
}

/** Die Teile, wie sie gerade stehen: im laufenden Kochen, wartend auf ihren letzten Timer oder noch unberührt. */
export function teileJetzt(r, bausteine, jetzt = Date.now()) {
  const aktiv = aktiverVorgang(r);
  const laufend = aktiv ? liesVorgang(aktiv.id, jetzt).teile : [];
  return neueTeile(r, bausteine).map((t) => {
    const da = laufend.find((x) => x.id === t.id);
    if (da) return da;
    const wartend = wartenderTeil(r, t.b);
    if (!wartend?.fertig) return t;
    return { ...t, erledigt: new Set(t.schritte.map((s) => s.key)), warten: new Map(wartend.alle.filter((x) => mitKey(t.schritte, x.id)).map((x) => [x.id, x.ende])) };
  });
}

/** Wo ein begonnenes Kochen steht, damit eine Vorausberechnung dort weitergeht: { start, merk }. `start`: siehe `vorausberechnung`. */
export function kochstelle(id, jetzt = Date.now()) {
  const { schritte, s } = liesVorgang(id, jetzt);
  return { start: mitKey(schritte, s.jetzt), merk: { letzter: s.vorher, unterbrochen: s.unterbrochen, reihe: reiheVon(s) } };
}

/** Der Ofen, wie ihn diese Teile jetzt vorfinden: belegt von allem, was nicht dazugehört. */
export const ofenJetzt = (teile, jetzt = Date.now()) => ({
  fremd: fremdeBelegungen(null, jetzt).filter((x) => !teile.some((t) => t.id === x.teil)), zuletzt: z.ofen, gestellt: z.ofen?.gestellt
});

const reiheVon = (s) => s.fertig.map((key) => key.slice(0, key.lastIndexOf('/')));
const merkVon = (s, ofen) => ({ letzter: s.vorher, unterbrochen: s.unterbrochen, reihe: reiheVon(s), ofen });

/** Alle Teile, die anderswo den Ofen belegen: in anderen Kochvorgängen und wartende Teile; was vergessen ist, zählt nicht (`alsFremde`). */
function fremdeBelegungen(id, jetzt) {
  const kochen = Object.entries(z.kochen).filter(([x, s]) => x !== id && !s.nurTimer && hatBegonnen(x) && !liegtGeblieben(x, jetzt)).flatMap(([x, s]) => {
    const v = vorgang(x);
    if (!v) return [];
    const schritte = kochSchritte(v.r, v.bausteine);
    const teile = teileAus(x, v.r, v.bausteine, schritte, s.fertig, jetzt).filter((t) => !erledigt(v.r, t.b));
    // Welche Karte dort offen ist, ohne sie zu zeichnen: Vor ihr steht in der Folge nur Erledigtes.
    const da = s.fertig.filter((key) => mitKey(schritte, key)).length;
    const stelle = s.jetzt === PAUSE ? 'Pause' : `Schritt ${Math.min(da + 1, schritte.length)} von ${schritte.length}`;
    return teile.map((t) => belegungVon(t, teile)).filter(Boolean).map((b) => {
      const seins = gerichtVon(v.r, b.b);
      return { ...b, gericht: kurz(seins), r: seins, vorgang: x, stelle, um: s.um ?? s.begonnen ?? 0 };
    });
  });
  const wartend = z.timer.filter(istLose).map((t) => ({ t, ...timerOrt(t) })).filter(({ r, b, schritt }) => schritt?.geraet && !erledigt(r, b)).map(({ t, r, b, schritt }) => ({
    teil: teilKey(r, b), b, grad: schritt.geraet.grad, art: schritt.geraet.art, heizt: false, key: t.id, ende: t.ende, rest: 0,
    gericht: kurz(r), r, vorgang: null, stelle: t.ohne ? 'ohne Timer' : abgelaufen(t, jetzt) ? 'abgelaufen' : 'wartet'
  }));
  return [...kochen, ...wartend].map((x) => alsFremde(x, x.um, jetzt, z.ofen?.gestellt)).filter(Boolean);
}

/** Wo ein anderer Teil den Ofen umgestellt hat, ist das Vorheizen wieder offen, in jedem Kochvorgang. Liefert, was sich geändert hat: [{ id, stand, timer, fertig }] mit dem Stand davor, den beendeten Timern und dem, was danach noch getan ist. */
function oeffneVorheizen(gestellt, jetzt) {
  const geaendert = [];
  for (const [id, s] of Object.entries(z.kochen)) {
    const v = vorgang(id);
    if (!v || (s.begonnen ?? 0) > gestellt.um) continue;
    const teile = teileAus(id, v.r, v.bausteine, kochSchritte(v.r, v.bausteine), s.fertig, jetzt);
    const wieder = teile.filter((t) => !erledigt(v.r, t.b)).map((t) => neuZuHeizen(t, gestellt, teile)).filter(Boolean)
      // Danach selbst vorgeheizt (ein Stand von einem anderen Gerät): gilt.
      .filter((x) => { const t = eigenerTimer(id, x.key); return !(t && t.ende - (t.dauer ?? 0) * MINUTE > gestellt.um); });
    if (!wieder.length) continue;
    const [stand, beendet] = [abschrift(s), z.timer.filter((t) => gehoertZu(t, id) && mitKey(wieder, t.id))];
    s.fertig = s.fertig.filter((key) => !mitKey(wieder, key));
    geaendert.push({ id, stand, timer: beendet, fertig: [...s.fertig] });
    z.timer = z.timer.filter((t) => !beendet.includes(t));
    vergiss(s, 'ansicht', 'platz', 'ausPause', 'ruecknahme');
    if (s.jetzt === PAUSE || wieder.some((x) => s.jetzt?.startsWith(`${x.teil}/`))) {
      delete s.jetzt;
      s.jetzt = lies(v.r, v.bausteine, jetzt, id).s.jetzt;
    }
  }
  return geaendert;
}

/**
 * Jede Handlung, die am Ofen etwas ändern kann. Merkt sich in `z.ofen`, wie heiß er war, wenn sie ihn leert ({ grad, art, um }),
 * und wie er steht, wenn sie ihn stellt (`gestellt`). `getan`: die eben erledigten Schritte, der zuletzt gemachte hinten; fehlt
 * es (Haken, „Erledigt", Verwerfen), ist unbekannt, wann der Ofen leer war. `danach(wieder)` bekommt, was `oeffneVorheizen` geändert hat.
 */
export function mitOfen(tun, jetzt, getan = null, danach = null) {
  const vorher = fremdeBelegungen(null, jetzt);
  const ergebnis = tun();
  const schritte = getan?.() ?? [];
  const weg = verlassen(vorher, fremdeBelegungen(null, jetzt), schritte);
  const { gestellt: bisher, ...ofen } = z.ofen ?? {};
  const gestellt = gestelltVon(schritte.at(-1), bisher, jetzt) ?? undefined;
  if (weg || gestellt !== bisher) {
    z.ofen = { ...(weg ? { grad: weg.grad, art: weg.art, um: getan ? jetzt : heissBis(weg, jetzt) } : ofen), ...(gestellt && { gestellt }) };
  }
  const wieder = gestellt ? oeffneVorheizen(gestellt, jetzt) : [];
  danach?.(wieder);
  if (weg || gestellt !== bisher || wieder.length) speichern();
  return ergebnis;
}

/** Darf dieser Schritt die aktuelle Karte sein? Offene, und nach dem letzten eines Teils einer zum Nachsehen. */
function istOffeneKarte(teile, schritt) {
  if (!schritt) return false;
  const t = teilVon(teile, schritt);
  // Eine Wartezeit am Ende des Teils bleibt auch dann seine Karte, wenn ihr Timer weggewischt ist.
  return !t.erledigt.has(schritt.key) || (!offener(t) && (istFrei(schritt) || schritt === t.schritte.at(-1)));
}

/** Die Karte, mit der es weitergeht: ein Schritt oder 'pause'. Ist alles erledigt, die letzte. */
function naechsteKarte(teile, s, jetzt, ofen) {
  const n = naechsterSchritt(teile, merkVon(s, ofen), jetzt);
  if (n.schritt) return n.schritt.key;
  return n.dann ? PAUSE : teile.findLast((t) => !istGangKey(t.id)).schritte.at(-1).key;
}

/** Eine andere Fassung des Schritts (ofen.js) überall einsetzen, wo dieser Vorgang ihn führt. */
function setzeEin(liste, neu) {
  const i = liste.findIndex((x) => x.key === neu.key);
  if (i >= 0) liste[i] = neu;
}

/**
 * Abschrift des Stands mit gültigen Werten: { id, r, bausteine, jetzt, schritte, teile, s, ofen, menue }. Legt nichts an. Vorheiz-Schritte
 * stehen darin, wie ihre Karte lautet oder lautete. `geplant: false`: ohne die Zeiten des Termins, als würde in einem Zug gekocht. `r` ist beim Menü `alsGericht`; `menue`: seine Gänge, sonst null.
 */
/** Der kleinste Puffer vor „Anfangen um" (tagesrechnung.js), in Minuten. */
export const MINDESTPUFFER = 10;
/**
 * Menü: Ist noch nichts getan und auch nichts vorzubereiten, beginnt das erste Anrichten schon um den Puffer früher. Sonst schickte
 * „Anfangen um 16:25" erst einmal in eine Pause bis 16:35.
 */
function mitPuffer(teile) {
  if (teile.some((t) => t.erledigt.size || t.offenBis != null || (offener(t) && t.rang == null))) return;
  const erste = Math.min(...teile.filter((t) => t.ab).map((t) => t.ab));
  for (const t of teile) if (t.ab === erste) t.ab = rundeUhr(erste - MINDESTPUFFER * 60000);
}

function lies(r, bausteine, jetzt, id = vorgangFuer(r, bausteine), geplant = true) {
  const schritte = kochSchritte(r, bausteine);
  const alt = z.kochen[id] || leererVorgang(r, bausteine, jetzt);
  const s = { ...alt };
  const menue = geplant ? menueVon(alt, r, bausteine, jetzt) : null;
  schritte.push(...(menue?.servieren ?? []).flatMap((t) => t.schritte));
  s.fertig = alt.fertig.filter((key) => mitKey(schritte, key));
  s.vorher = alt.vorher ?? mitKey(schritte, s.fertig.at(-1))?.teil ?? null;
  for (const x of [...schritte]) if (alt.ofen?.[x.key] && s.fertig.includes(x.key)) setzeEin(schritte, angepasst(x, alt.ofen[x.key]));
  const teile = teileAus(id, r, bausteine, schritte, s.fertig, jetzt, menue);
  if (menue) mitPuffer(teile);
  const ofen = { fremd: fremdeBelegungen(id, jetzt), zuletzt: z.ofen, gestellt: z.ofen?.gestellt };
  if (!schritte.length) s.jetzt = null;
  else if (s.jetzt !== PAUSE && !istOffeneKarte(teile, mitKey(schritte, s.jetzt))) s.jetzt = naechsteKarte(teile, s, jetzt, ofen);
  // Alles getan und nichts wartet (Timer anderswo beendet): keine Pause mehr, sondern die letzte Karte.
  else if (s.jetzt === PAUSE && teile.every(teilFertig)) s.jetzt = naechsteKarte(teile, s, jetzt, ofen);
  const gibtEs = (karte) => (karte === PAUSE ? s.jetzt === PAUSE : !!mitKey(schritte, karte));
  s.verlauf = (alt.verlauf || s.fertig).filter(gibtEs);
  if (s.ansicht && (s.ansicht.karte === s.jetzt || !gibtEs(s.ansicht.karte))) delete s.ansicht;
  if (!s.ansicht) s.verlauf = s.verlauf.filter((karte) => karte !== s.jetzt);
  const dran = mitKey(schritte, s.jetzt);
  if (dran && !s.fertig.includes(dran.key) && eigenerTimer(id, dran.key) == null) {
    const neu = passeAn(dran, belegungen(teile, ofen.fremd, jetzt), ofen, jetzt);
    if (neu !== dran) [schritte, teilVon(teile, dran).schritte].forEach((liste) => setzeEin(liste, neu));
  }
  return { id, r, bausteine, jetzt, schritte, teile, s, ofen, menue, timer: (key) => eigenerTimer(id, key) };
}
/** Ein Vorgang ganz, beim Menü mit allen Gerichten. */
function liesVorgang(id, jetzt) {
  const { r, bausteine } = vorgang(id);
  return lies(r, bausteine, jetzt, id);
}

// ---------- Handlungen ----------
// Jede speichert selbst und liefert, ob sich etwas geändert hat.

/**
 * `tun(k)` ändert k.s; bei `false` bleibt alles, wie es war. `ansehen`: zählt nicht als Weiterkochen. `beginnt`: der Schritt, dessen
 * Timer damit startet, ohne dass er getan ist.
 */
function handle(r, bausteine, jetzt, tun, { ansehen: nurAnsehen = false, beginnt = null } = {}) {
  const da = vorgangFuer(r, bausteine);
  if (!da) raeumeVorgaenger(r, bausteine, jetzt);
  const k = lies(r, bausteine, jetzt, da ?? neueKennung(r.id, jetzt));
  const vorher = [...k.s.fertig];
  const neu = () => k.schritte.filter((x) => k.s.fertig.includes(x.key) && !vorher.includes(x.key));
  const los = () => {
    if (!k.schritte.length || tun(k) === false) return false;
    if (!nurAnsehen) k.s.um = jetzt;
    if (k.s.fertig.length > vorher.length) delete k.s.nurTimer;
    z.kochen[k.id] = k.s;
    return true;
  };
  const [ofen, alte] = [structuredClone(z.ofen ?? {}), k.s.ruecknahme];
  let neue = null;
  const handeln = () => {
    const geht = los();
    if (geht && k.s.ruecknahme !== alte) neue = k.s.ruecknahme;
    return geht;
  };
  const danach = (wieder) => { if (neue) k.s.ruecknahme = mitFremdem(neue, k.id, wieder, ofen); };
  const eben = beginnt ? () => k.schritte.filter((x) => x.key === beginnt) : neu;
  if (!(nurAnsehen && !beginnt ? los() : mitOfen(handeln, jetzt, eben, danach))) return false;
  stellePause(k.id, jetzt);
  speichern();
  return true;
}

/**
 * „Rückgängig" nimmt auch zurück, was die Handlung am Ofen anderswo ausgelöst hat: `ofen` davor, `andere` die Kochvorgänge, deren Vorheizen
 * sie wieder geöffnet hat ([{ id, stand, timer, fertig }], siehe `oeffneVorheizen`), `weitere` auch die so beendeten eigenen Timer.
 */
function mitFremdem(ruecknahme, id, wieder, ofen) {
  const eigene = wieder.filter((x) => x.id === id).flatMap((x) => x.timer).filter((t) => t.id !== ruecknahme.timer?.id);
  const andere = wieder.filter((x) => x.id !== id);
  const gestellt = JSON.stringify(ofen) !== JSON.stringify(z.ofen ?? {});
  return { ...ruecknahme, ...(eigene.length && { weitere: [...(ruecknahme.weitere ?? []), ...eigene] }), ...(andere.length && { andere }), ...(gestellt && { ofen }) };
}

/** Ein anderes Kochen wieder so hinstellen, wie es vor der zurückgenommenen Handlung war (`um`); wurde dort seither etwas getan, bleibt es, wie es ist. */
function stelleHer({ id, stand, timer, fertig }, um) {
  const s = z.kochen[id];
  const gleich = s && s.um === stand.um && JSON.stringify(s.fertig) === JSON.stringify(fertig);
  if (!gleich || z.timer.some((t) => t.vorgang === id && !istPausenTimer(t) && t.ende - (t.dauer ?? 0) * MINUTE > um)) return;
  z.kochen[id] = { ...stand, ...(s.bekannt && { bekannt: s.bekannt }) };
  timer.forEach(setzeTimerZurueck);
}

/** Wartet der Vorgang in der Pause auf ein Anrichten, läutet sie zu dessen Zeit wie jeder Timer; sonst gibt es diesen Timer nicht. */
function stellePause(id, jetzt) {
  let ziel = null;
  if (z.kochen[id].jetzt === PAUSE && vorgang(id)) {
    const k = liesVorgang(id, jetzt);
    const n = k.s.jetzt === PAUSE && naechsterSchritt(k.teile, merkVon(k.s, k.ofen), jetzt);
    const pause = n && anrichtenPause(k, n);
    const heizen = n && heizPause(k, n);
    if ((pause || heizen) && !ohneUhr(k, n)) ziel = { teil: (n.schritt || n.dann).teil, ende: pause?.ab ?? heizen, heizen: !pause };
  }
  return stellePausenTimer(id, ziel, jetzt);
}
/**
 * Die Timer der Pausen aller Vorgänge an den Plan anpassen: Ein Termin kann verlegt, ein Kochen beendet sein. Nach jedem Zeichnen und beim
 * Start; liefert, ob sich etwas geändert hat.
 */
export function ordnePausen(jetzt = Date.now()) {
  const vorher = z.timer.length;
  z.timer = z.timer.filter((t) => !istPausenTimer(t) || (t.vorgang != null && !istLose(t)));
  const geaendert = Object.keys(z.kochen).filter((id) => stellePause(id, jetzt)).length > 0 || z.timer.length !== vorher;
  if (geaendert) speichern();
  return geaendert;
}

/**
 * Die Gänge liegen anders, und die offene Karte dieses Vorgangs gilt nicht mehr. Geht es mit einer Pause weiter, steht er gleich wieder in ihr:
 * Nur so läutet sie (`ordnePausen`), auch wenn niemand den Kochmodus öffnet. Sonst bleibt `jetzt` leer; `um` sagt dann, dass schon gekocht wird,
 * falls sich die Gänge noch einmal ändern. Speichert nicht.
 */
export function bestimmeKarteNeu(id, jetzt = Date.now()) {
  delete z.kochen[id].jetzt;
  z.kochen[id].um ??= jetzt;
  if (vorgang(id) && liesVorgang(id, jetzt).s.jetzt === PAUSE) z.kochen[id].jetzt = PAUSE;
}

const gezeigt = (s) => s.ansicht?.karte ?? s.jetzt;
const hinten = (verlauf, karte) => [...verlauf.filter((x) => x !== karte), karte];
const vergiss = (s, ...felder) => felder.forEach((f) => delete s[f]);

/** Die Rückkehrkarte ist erschienen: Das Läuten endet, und auf ihr entfällt die Leiste. */
function erscheint(k) {
  const ids = (rueckkehr(k)?.alle || []).filter((t) => abgelaufen(t, k.jetzt)).map((t) => t.id);
  ids.forEach(stelleStill);
  k.s.erschienen = ids;
}

function wechsleZu(k, karte) {
  const { schritte, s } = k;
  for (const alt of [s.jetzt, s.ansicht?.karte]) {
    if (alt != null && alt !== PAUSE && alt !== karte) s.verlauf = hinten(s.verlauf, alt);
  }
  s.vorher = mitKey(schritte, s.jetzt)?.teil ?? s.vorher;
  s.jetzt = karte;
  s.verlauf = s.verlauf.filter((x) => x !== karte && x !== PAUSE);
  vergiss(s, 'ansicht', 'platz', 'ausPause', 'ruecknahme');
  erscheint(k);
}

function geheWeiter(k) {
  const { id, r, bausteine, schritte, s, jetzt } = k;
  k.teile = teileAus(id, r, bausteine, schritte, s.fertig, jetzt, k.menue);
  const letzter = mitKey(schritte, s.jetzt)?.teil ?? s.vorher;
  wechsleZu(k, naechsteKarte(k.teile, { ...s, vorher: letzter }, jetzt, k.ofen));
}

/** Den Schritt, die früheren desselben Teils und deren Wartezeit erledigen; ein Warteschritt startet seinen Timer, mit `ohne` zählt er nur still mit. */
function schliesseAb({ id, r, teile, s, jetzt, timer: timerVon }, schritt, { ohne = false } = {}) {
  const t = teilVon(teile, schritt);
  const timer = (x) => timerVon(x.key);
  const beende = (x) => { if (timer(x)) beendeTimer(timer(x).id); };
  if (t.erledigt.has(schritt.key)) beende(schritt); // nachgesehen
  else {
    const gelegt = gelegtIn(schritt, teile);
    for (const x of t.schritte.filter((y) => y.nr < schritt.nr)) {
      // Ein in eine Wartezeit gelegter Timer (Ofen vorheizen) darf sie überdauern, solange er läuft.
      const bleibt = istFrei(x) ? gelegt.includes(x.key) : gelegtIn(x, teile).length && timer(x) && !abgelaufen(timer(x), jetzt);
      if (!bleibt) beende(x);
    }
    s.fertig.push(...t.schritte.filter((x) => x.nr <= schritt.nr && !t.erledigt.has(x.key)).map((x) => x.key));
    if (schritt.ofen) s.ofen = { ...s.ofen, [schritt.key]: schritt.ofen };
    if (istFrei(schritt) && !timer(schritt)) starteTimer(schritt, id, jetzt, ohne);
    // Abgelaufene Timer von Schritten, die es im geänderten Rezept nicht mehr gibt.
    for (const x of timerDesTeils(r, t.b, id)) if (!timerOrt(x).schritt && abgelaufen(x, jetzt)) beendeTimer(x.id);
  }
  // Abgelaufene Dabeibleib-Timer fertiger Teile: Es kommt kein Schritt mehr, der sie beenden würde.
  for (const x of teile.filter((y) => y !== t && !offener(y)).flatMap((y) => y.schritte)) {
    if (!istFrei(x) && timer(x) && abgelaufen(timer(x), jetzt)) beende(x);
  }
}

/** Bleibt nach dieser Karte nichts mehr zu tun und nichts zu warten? Dann heißt der Knopf „Fertig". */
function istLetzte(teile, schritt) {
  const danach = kopie(teile);
  fuehreAus(danach, schritt, 0);
  return danach.every(teilFertig);
}

/** Die aktuelle Karte festhalten, damit sie nicht mit der Uhr wechselt. Beim Betreten des Kochmodus aufrufen. */
export const beginneFolge = (r, bausteine, jetzt = Date.now()) => handle(r, bausteine, jetzt, ({ s }) => {
  const da = z.kochen[vorgangFuer(r, bausteine)];
  return !(da && da.jetzt === s.jetzt);
}, { ansehen: true });

/** „Weiter" und „45 Min. starten": die aktuelle Karte abschließen; aus der Pause zum Schritt, der dran ist. */
export const weiter = (r, bausteine, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  const { s, teile, ofen } = k;
  if (s.ansicht) return false;
  const schritt = mitKey(k.schritte, s.jetzt);
  if (schritt) {
    if (istLetzte(teile, schritt)) return false; // dafür gibt es `fertigGekocht`
    const stand = abschrift(s);
    const liefen = z.timer.filter((t) => t.vorgang === k.id && !t.ohne && t.ende - jetzt >= MINUTE).map((t) => ({ ...t }));
    schliesseAb(k, schritt);
    geheWeiter(k);
    // Wer weitergeht, beendet frühere Timer dieses Teils. Lief einer noch, sagt es die nächste Karte: Kein laufender Timer verschwindet stumm.
    const [weg] = liefen.filter((t) => !findeTimer(t.id)).sort((a, b) => b.ende - a.ende);
    if (weg) s.ruecknahme = { key: weg.id, stand, timer: weg };
    eben = { vorgang: k.id, von: schritt.key, nach: s.jetzt };
  } else {
    const { schritt: dran } = naechsterSchritt(teile, merkVon(s, ofen), jetzt);
    if (!dran) return false;
    wechsleZu(k, dran.key);
  }
  delete s.merke;
  return true;
});

/**
 * „Ohne Timer weiter": Der Warteschritt ist getan, der Teil ruht. Seine Wartezeit zählt still mit (`ohne` am Timer): Geplant wird wie sonst,
 * aber es läutet nichts, und keine Uhr läuft. `zuruecknehmen` stellt alles wieder her, was damit endete.
 */
export const ohneTimer = (r, bausteine, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  const { s } = k;
  const schritt = s.ansicht ? null : mitKey(k.schritte, s.jetzt);
  if (!schritt || !istFrei(schritt) || s.fertig.includes(schritt.key) || k.timer(schritt.key)) return false;
  const stand = abschrift(s);
  const vorher = structuredClone(z.timer);
  schliesseAb(k, schritt, { ohne: true });
  geheWeiter(k);
  const weitere = vorher.filter((t) => JSON.stringify(t) !== JSON.stringify(findeTimer(t.id)));
  const [lief = null] = weitere.filter((t) => t.vorgang === k.id && !t.ohne && !findeTimer(t.id) && t.ende - jetzt >= MINUTE).sort((a, b) => b.ende - a.ende);
  s.ruecknahme = { art: 'ohne', key: schritt.key, stand, timer: lief, weitere };
  delete s.merke;
  return true;
});

/** „Jetzt schon weiter" in der Pause: den nächsten Schritt zeigen, sein Timer läuft weiter. */
export const schonWeiter = (r, bausteine, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  if (k.s.jetzt !== PAUSE || k.s.ansicht) return false;
  const { schritt, dann } = naechsterSchritt(k.teile, merkVon(k.s, k.ofen), jetzt);
  wechsleZu(k, (schritt || dann).key);
  if (!schritt) k.s.ausPause = true;
  return true;
});

/** Die Nummer der Karte festhalten, solange sie angesehen wird. */
function merkePlatz(k, key) {
  delete k.s.platz;
  k.s.platz = { key, stelle: folgeListe(k, vorausVon(k)).findIndex((e) => e.key === key) };
}

/** Die Pause ist nur dann das Ziel von „Zurück", wenn sie noch eine wäre. */
const zurPause = ({ s, teile, jetzt, ofen }) => !!s.ausPause && !s.ansicht && !naechsterSchritt(teile, merkVon(s, ofen), jetzt).schritt;

function letzteStelle(s) {
  let ab = Math.min(s.ansicht?.ab ?? Infinity, s.verlauf.length) - 1; // `verlauf` kann seither kürzer geworden sein
  while (ab >= 0 && s.verlauf[ab] === gezeigt(s)) ab--;
  return ab;
}

/**
 * Die Karte einen Schritt vor der gezeigten, in der Reihenfolge, die auch die Schrittnummern zählt; null am Anfang. „Zurück" geht immer genau
 * einen Schritt zurück, gleich, was vorher angesehen wurde (Sören, 02.01.2027). Nur wo die gezeigte Karte keine Nummer hat (Pause, Gang-Karte),
 * gilt die zuletzt gesehene.
 */
function vorigeKarte(k) {
  const { s } = k;
  const liste = folgeListe(k, vorausVon(k));
  const stelle = liste.findIndex((e) => e.key === gezeigt(s));
  if (stelle > 0) return liste[stelle - 1].key;
  if (stelle === 0) return null;
  if (gezeigt(s) === PAUSE) return liste.findLast((e) => e.zustand === 'erledigt')?.key ?? null;
  const ab = letzteStelle(s);
  return ab < 0 ? null : s.verlauf[ab];
}

/**
 * Das letzte „Weiter": { vorgang, von, nach }. Nur im Speicher: Es gilt für den Tipp gleich danach.
 */
let eben = null;

/**
 * „Zurück" gleich nach „Weiter" öffnet den Schritt wieder: Wer nur lesen wollte, was kommt, hat nichts abgehakt (Sören, 02.01.2027).
 * Nicht, wenn das „Weiter" eine Wartezeit gestartet oder einen Timer beendet hat oder an der neuen Karte schon ein Timer läuft.
 */
function oeffneWieder(k, karte) {
  const { s, schritte } = k;
  const schritt = mitKey(schritte, karte);
  const geht = eben && eben.vorgang === k.id && eben.von === karte && eben.nach === s.jetzt && !s.ansicht && !s.ruecknahme
    && s.fertig.at(-1) === karte && schritt && !schritt.gang && !istFrei(schritt) && !eigenerTimer(k.id, s.jetzt);
  eben = null;
  if (!geht) return false;
  s.fertig = s.fertig.filter((x) => x !== karte);
  if (s.ofen?.[karte]) delete s.ofen[karte];
  s.verlauf = s.verlauf.filter((x) => x !== karte);
  s.jetzt = karte;
  vergiss(s, 'platz', 'ausPause');
  return true;
}

/** „Zurück": einen Schritt zurück, nach „Jetzt schon weiter" wieder in die Pause. */
export const zurueckBlaettern = (r, bausteine, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  const { s } = k;
  if (zurPause(k)) {
    s.jetzt = PAUSE;
    vergiss(s, 'ausPause', 'ruecknahme');
    return true;
  }
  const karte = vorigeKarte(k);
  if (karte == null) return false;
  if (oeffneWieder(k, karte)) return true;
  delete s.ruecknahme;
  if (karte === s.jetzt) {
    vergiss(s, 'ansicht', 'platz');
    s.verlauf = s.verlauf.filter((x) => x !== karte);
  } else {
    const ab = Math.max(0, letzteStelle(s));
    merkePlatz(k, karte);
    s.ansicht = { karte, ab };
  }
  return true;
}, { ansehen: true });

/** „Wieder zu Schritt n": zurück zur aktuellen Karte. */
export const zurAktuellen = (r, bausteine, jetzt = Date.now()) => handle(r, bausteine, jetzt, ({ s }) => {
  if (!s.ansicht) return false;
  s.verlauf = hinten(s.verlauf.filter((x) => x !== s.jetzt), s.ansicht.karte);
  vergiss(s, 'ansicht', 'platz', 'ruecknahme');
  return true;
}, { ansehen: true });

/** Balken, Ablauf-Blatt, Timer-Kapsel: einen Schritt nur anzeigen; abgehakt wird nichts. */
export function ansehen(r, bausteine, key, jetzt = Date.now()) {
  if (key === lies(r, bausteine, jetzt).s.jetzt) return zurAktuellen(r, bausteine, jetzt);
  return handle(r, bausteine, jetzt, (k) => {
    const { schritte, s } = k;
    if (!mitKey(schritte, key) || key === gezeigt(s)) return false;
    merkePlatz(k, key);
    s.verlauf = hinten(s.verlauf, gezeigt(s));
    s.ansicht = { karte: key, ab: s.verlauf.length };
    delete s.ruecknahme;
    return true;
  }, { ansehen: true });
}

/** Einen Teil vorziehen. War die verdrängte Karte sein erster Schritt, gilt jener Teil als angefangen. */
function zieheVor(k, karte) {
  const verdraengt = k.teile.find((t) => t.id === mitKey(k.schritte, k.s.jetzt)?.teil);
  if (verdraengt && !verdraengt.erledigt.size) k.s.unterbrochen = verdraengt.id;
  wechsleZu(k, karte);
}

/** „Diesen jetzt machen" bei einem künftigen Schritt. Was davor im selben Teil offen ist, wird übersprungen; das sagt die Karte und lässt es zurücknehmen. */
export const jetztMachen = (r, bausteine, key, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  const schritt = mitKey(k.schritte, key);
  if (!schritt || key === k.s.jetzt || k.s.fertig.includes(key)) return false;
  const anzahl = teilVon(k.teile, schritt).schritte.filter((x) => x.nr < schritt.nr && !k.s.fertig.includes(x.key)).length;
  const stand = abschrift(k.s);
  zieheVor(k, key);
  if (anzahl) k.s.ruecknahme = { art: 'sprung', key, anzahl, stand };
  return true;
});

/** Tipp auf die Leiste eines abgelaufenen Timers: seinen Teil sofort vorholen. `bid`: der Baustein oder, bei nur einem Gericht, seine ID. */
export const holeVor = (r, bausteine, bid, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  const t = k.teile.find((x) => x.b === bid || x.b.id === bid);
  if (!t) return false;
  const karte = (wieWeiter(t, k.teile)?.schritt || t.schritte.at(-1)).key;
  // Ist der Teil schon dran, bleibt seine Karte: Es könnte ein vorgezogener Schritt sein.
  if (mitKey(k.schritte, k.s.jetzt)?.teil !== t.id) zieheVor(k, karte);
  else {
    vergiss(k.s, 'ansicht', 'platz', 'ruecknahme');
    k.s.verlauf = k.s.verlauf.filter((x) => x !== k.s.jetzt);
    erscheint(k);
  }
  // Wer auf die Leiste tippt, hat den Timer bemerkt, auch wenn erst noch etwas anderes kommt.
  timerDesTeils(r, t.b, k.id).filter((x) => abgelaufen(x, jetzt)).forEach((x) => stelleStill(x.id));
  return true;
});

/** Eine Abschrift des Stands, zu der „Rückgängig" zurückführt; eine ältere Rücknahme steckt nicht darin. */
function abschrift(s) {
  const { ruecknahme, ...stand } = structuredClone(s);
  return stand;
}

/**
 * „Noch nicht fertig · 5 Min. länger" auf der Rückkehrkarte: Der Teil wartet wieder, es geht anderswo weiter.
 * `zuruecknehmen` führt zur Rückkehrkarte mit dem abgelaufenen Timer zurück.
 */
export const laenger = (r, bausteine, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  const rueck = k.s.ansicht ? null : rueckkehr(k);
  if (!rueck?.abgelaufen) return false;
  const vorher = { stand: abschrift(k.s), timer: { ...rueck.timer } };
  verlaengereTimer(rueck.timer.id, LAENGER, jetzt);
  geheWeiter(k);
  k.s.ruecknahme = { art: 'laenger', key: rueck.timer.id, ...vorher };
  return true;
});

/** Den Timer eines Schritts starten, bei dem man dabeibleibt, oder einer Wartezeit, die bis jetzt ohne lief: Er zählt ab jetzt. */
export const starteSchrittTimer = (r, bausteine, key, jetzt = Date.now()) => handle(r, bausteine, jetzt, ({ id, s, schritte, timer }) => {
  const schritt = mitKey(schritte, key);
  const da = timer(key);
  if (!schritt || (istFrei(schritt) ? !da?.ohne || abgelaufen(da, jetzt) : da)) return false;
  starteTimer(schritt, id, jetzt);
  // Der eben beendete Timer läuft wieder; ein verlängerter lässt sich weiter zurücknehmen.
  if (s.ruecknahme?.key === key) delete s.ruecknahme;
  return true;
}, { ansehen: true, beginnt: key });

/**
 * „Timer beenden" auf der Karte des Schritts. Ein Warteschritt ist danach wieder offen; `zuruecknehmen` stellt
 * alles mit der ursprünglichen Endzeit wieder her.
 */
export const timerBeenden = (r, bausteine, key, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  const { s, schritte } = k;
  const schritt = mitKey(schritte, key);
  const timer = k.timer(key);
  if (!schritt || !timer) return false;
  const stand = abschrift(s);
  beendeTimer(timer.id);
  if (istFrei(schritt)) {
    s.fertig = s.fertig.filter((x) => x !== key);
    // Was erst nach dieser Wartezeit dran war, ist es jetzt nicht mehr.
    if (s.jetzt === PAUSE || mitKey(schritte, s.jetzt).teil === schritt.teil) {
      s.jetzt = naechsteKarte(teileAus(k.id, r, bausteine, schritte, s.fertig, jetzt, k.menue), { ...s, vorher: schritt.teil }, jetzt, k.ofen);
      s.verlauf = s.verlauf.filter((x) => x !== s.jetzt && x !== PAUSE);
      delete s.ausPause;
      if (s.ansicht?.karte === s.jetzt) delete s.ansicht;
      else if (s.ansicht) s.ansicht = { ...s.ansicht, ab: Math.min(s.ansicht.ab, s.verlauf.length) };
    }
  }
  s.ruecknahme = { key, stand, timer };
  return true;
});

/** Dürfte dieser Teil jetzt weitergehen, wenn man es will? Es gelten dieselben Sperren wie in `jetztDran`, nicht dessen Rangfolge. */
function kannWeiter({ teile, jetzt, ofen }, t, { schritt, ab }) {
  if (ab > jetzt) return false;
  if (!offener(t)) return true;
  if (wartetBis(t, teile) > jetzt || gesperrt(t, schritt, teile, laufende(teile, jetzt))) return false;
  if (!schritt.geraet || t.offenBis != null) return true;
  const belegt = belegungen(teile, ofen.fremd, jetzt);
  return haeltSelbst(schritt, belegt, ofen.gestellt) || !(imWeg(schritt, belegt).length || vorbehalten(t, schritt, teile, jetzt).length);
}

/**
 * „Ofen ist heiß · weiter", „Schon fertig · weiter": Eine laufende Wartezeit ist früher um. Anders als bei „Timer beenden" bleibt der
 * Warteschritt getan; der Teil geht sofort weiter, auch wenn gerade ein anderer dran ist. Braucht er erst noch etwas anderes (Ofen
 * belegt, zweite Wartezeit), bleibt die aktuelle Karte. Der Timer bleibt abgelaufen und stumm stehen: So gibt es „5 Min. länger".
 */
export const schonFertig = (r, bausteine, key, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  const { s, schritte } = k;
  const schritt = mitKey(schritte, key);
  const timer = k.timer(key);
  if (!schritt || !istFrei(schritt) || !timer || abgelaufen(timer, jetzt) || !s.fertig.includes(key)) return false;
  const ruecknahme = { art: 'frueh', key, stand: abschrift(s), timer: { ...timer } };
  lassAblaufen(timer.id, jetzt);
  k.teile = teileAus(k.id, r, bausteine, schritte, s.fertig, jetzt, k.menue);
  const t = teilVon(k.teile, schritt);
  const weiterMit = wieWeiter(t, k.teile);
  // Ist der Teil schon dran, bleibt seine Karte: ein Schritt, den das Rezept in diese Wartezeit legt, oder ein vorgezogener.
  // Es bleibt auch eine Karte, die mit dem eben Getanen zusammengehört (Regel 10): Der fertige Teil kommt gleich danach.
  const karte = mitKey(schritte, s.jetzt);
  const mitten = karte && gehoertDazu({ t: teilVon(k.teile, karte), schritt: karte }, s.vorher);
  if (karte?.teil !== t.id && !mitten && kannWeiter(k, t, weiterMit)) zieheVor(k, weiterMit.schritt.key);
  else if (s.jetzt === PAUSE) geheWeiter(k);
  else {
    vergiss(s, 'ansicht', 'platz');
    s.verlauf = s.verlauf.filter((x) => x !== s.jetzt);
  }
  s.ruecknahme = ruecknahme;
  return true;
});

/** „Rückgängig" nach „Timer beenden", „5 Min. länger", „Schon fertig", „Ohne Timer weiter" und nach einem Sprung über offene Schritte. */
export function zuruecknehmen(r, bausteine, jetzt = Date.now()) {
  const s = z.kochen[vorgangFuer(r, bausteine)];
  const { ofen, andere = [] } = s?.ruecknahme ?? {};
  const um = s?.um;
  // Hat seither ein anderes Kochen den Ofen gestellt, gilt das.
  const unveraendert = Math.max(z.ofen?.um ?? 0, z.ofen?.gestellt?.um ?? 0) <= (s?.um ?? 0);
  // Schon vorher: Sonst öffnete die zurückgenommene Einstellung gleich wieder, was hier zurückkommt.
  const heutiger = z.ofen;
  if (ofen && unveraendert) z.ofen = structuredClone(ofen);
  if (!nimmZurueck(r, bausteine, jetzt)) {
    z.ofen = heutiger;
    return false;
  }
  if (ofen && unveraendert) {
    z.ofen = structuredClone(ofen);
    andere.forEach((x) => stelleHer(x, um));
    ordnePausen(jetzt);
    speichern();
  }
  return true;
}
const nimmZurueck = (r, bausteine, jetzt) => handle(r, bausteine, jetzt, (k) => {
  const { ruecknahme } = k.s;
  if (!ruecknahme) return false;
  if (['laenger', 'frueh'].includes(ruecknahme.art)) stelleTimerHer(ruecknahme.timer);
  else if (!['ohne', 'sprung'].includes(ruecknahme.art)) setzeTimerZurueck(ruecknahme.timer); // ein Sprung hat keinen Timer angefasst
  ruecknahme.weitere?.forEach(stelleTimerHer);
  k.s = ruecknahme.stand;
  // Eine Wartezeit, die das Zurückgenommene erst gestartet hat, läuft nicht weiter.
  for (const t of z.timer.filter((x) => x.vorgang === k.id)) {
    const schritt = mitKey(k.schritte, t.id);
    if (schritt && istFrei(schritt) && !k.s.fertig.includes(t.id)) beendeTimer(t.id);
  }
  return true;
});

/**
 * Einen Timer dieses Kochens wegwischen: „Damit bin ich fertig." Er ist weg, der Schritt bleibt, wie er ist, und der Teil wartet nicht mehr.
 * Die gezeigte Karte bleibt stehen; nur die Pause endet, wenn dadurch etwas zu tun ist. Zurück geht es über die Meldung (`nimmTimerWeg`).
 */
export function entferneTimer(id, timer, jetzt = Date.now()) {
  const { r, bausteine } = vorgang(id);
  const laeuft = !abgelaufen(timer, jetzt);
  const tun = () => {
    const k = liesVorgang(id, jetzt);
    const { s } = k;
    const inPause = s.jetzt === PAUSE;
    // Auf das Anrichten wartet nach dem Wegwischen niemand mehr: wie „Jetzt schon weiter".
    const dann = inPause && istPausenTimer(timer) ? naechsterSchritt(k.teile, merkVon(s, k.ofen), jetzt).dann : null;
    beendeTimer(timer.id);
    if (s.ruecknahme?.key === timer.id) delete s.ruecknahme;
    if (inPause) {
      k.teile = teileAus(id, r, bausteine, k.schritte, s.fertig, jetzt, k.menue);
      const dran = naechsterSchritt(k.teile, merkVon(s, k.ofen), jetzt).schritt ?? dann;
      if (dran && s.ansicht) s.jetzt = dran.key;
      else if (dran) wechsleZu(k, dran.key);
      if (dran && dran === dann) s.ausPause = true;
    }
    s.um = jetzt;
    z.kochen[id] = s;
  };
  mitOfen(tun, jetzt, laeuft ? () => [] : null);
  stellePause(id, jetzt);
  speichern();
}

/** Laufendes ansehen, Abgelaufenes vorholen; einen Schritt, den es nicht mehr gibt, vertritt die aktuelle Karte. */
function zeigeEigenen(timer, { b, schritt }, id, jetzt) {
  const { r, bausteine } = vorgang(id);
  if (abgelaufen(timer, jetzt)) holeVor(r, bausteine, b, jetzt);
  else if (schritt) ansehen(r, bausteine, timer.id, jetzt);
  return id;
}

/**
 * Tipp auf eine Timer-Kapsel oder -Leiste, auch aus einem anderen Gericht. `offen`: der gerade gezeigte Vorgang oder null;
 * führt der Tipp hinaus, wird er für `zurGemerktenStelle` gemerkt. Liefert, wohin es geht: { vorgang }, beim Timer eines
 * wartenden Teils { wartend: Gericht } (er öffnet nie den Kochmodus und verstummt, wenn er abgelaufen ist; das Gericht ist
 * null, wenn diese Fassung es nicht kennt), sonst null: Den Teil gibt es nicht mehr, und ein abgelaufener Timer ist damit beendet.
 */
export function zeigeTimer(id, offen, jetzt = Date.now()) {
  const timer = findeTimer(id);
  const ort = timer ? timerOrt(timer) : {};
  if (!timer) return null;
  if (!ort.r) {
    if (abgelaufen(timer, jetzt)) stelleStill(timer.id);
    return { wartend: null };
  }
  if (!ort.b) {
    if (abgelaufen(timer, jetzt)) beendeTimer(timer.id);
    return null;
  }
  const eigener = vorgang(timer.vorgang);
  if (!eigener?.bausteine.includes(ort.b)) {
    if (abgelaufen(timer, jetzt)) stelleStill(timer.id);
    return { wartend: ort.r.id };
  }
  const ziel = zeigeEigenen(timer, ort, eigener.id, jetzt);
  if (offen && offen !== ziel) {
    z.kochen[ziel].merke = offen;
    speichern();
  }
  return { vorgang: ziel };
}

/**
 * Was „Fertig" auf der jetzigen Karte bedeutet: { fertig, wartend }. `fertig`: Teile, deren Schritte getan sind; `wartend`:
 * [{ b, timer }] mit den Kennungen der Timer, auf die der Teil an seinem Ende noch wartet; `offen`: Teile, die später weitergekocht werden (eine
 * Wartezeit ohne Timer läuft noch); `ruhend`: die davon und von den wartenden, die gerade ohne Timer ruhen; `zuletzt`: der Schritt, der damit getan ist.
 * Ändert nichts.
 */
export function abschlussStand(r, bausteine, jetzt = Date.now()) {
  const k = lies(r, bausteine, jetzt);
  const teile = kopie(k.teile);
  const schritt = mitKey(k.schritte, k.s.jetzt);
  const letzte = schritt && istLetzte(k.teile, schritt);
  const ruht = k.s.jetzt === PAUSE && pausenBild(k, vorausVon(k)).aufhoeren;
  if (letzte) fuehreAus(teile, schritt, jetzt);
  return {
    zuletzt: letzte && !k.s.fertig.includes(schritt.key) ? [schritt] : [],
    fertig: bausteine.filter((b) => teile.every((t) => t.b !== b || teilFertig(t))),
    offen: ruht ? teile.filter((t) => offener(t) && !istGangKey(t.id)).map((t) => t.b) : [],
    ruhend: teile.filter((t) => t.ohne?.size).map((t) => t.b),
    wartend: teile.filter((t) => !offener(t) && t.warten.size).map((t) => ({ b: t.b, timer: [...t.warten.keys()] }))
  };
}

/** Hängt alles, was noch offen ist, an einer Wartezeit? */
export function wartetAlles(r, bausteine, jetzt = Date.now()) {
  const { teile, s, ofen } = lies(r, bausteine, jetzt);
  return s.jetzt === PAUSE && !naechsterSchritt(teile, merkVon(s, ofen), jetzt).schritt;
}

// ---------- Bild ----------

// Wo ein wartender Teil steckt oder was mit ihm geschieht, aus dem Satz des Warteschritts. Ein falsches Wort ist
// schlimmer als keines: Nennt der Satz mehrere Orte, gilt keiner.
const ORTE = [
  [/tiefkühl|gefrier|einfrier|durchfrier|nachfrier/, 'im Tiefkühler'],
  [/kühlschrank|(kalt|kühl) ?stellen|durchkühlen/, 'im Kühlschrank'],
  [/raumtemperatur|zimmertemperatur|an einem warmen ort/, null],
  [/\bsous.vide|wasserbad/, 'im Wasserbad'],
  [/\bring \d|unter druck/, 'unter Druck'],
  [/ofen\b|backen\b|unterhitze|umluft/, 'im Ofen']
];
const VORGAENGE = [
  [/abkühlen|auskühlen|erkalten/, 'kühlt ab'],
  [/druck .*abbauen/, 'baut Druck ab'],
  [/\bruhen/, 'ruht'],
  [/gehen lassen/, 'geht auf'],
  [/quellen|einweichen/, 'quillt'],
  [/abtropfen|ablaufen|durchlaufen/, 'tropft ab'],
  [/ziehen|marinieren|beizen/, 'zieht'],
  [/schmoren|köcheln|simmern|sieden|garen|kochen|dünsten/, 'gart']
];
/** Woher etwas kommt, ist nicht, wo es steht. */
const HERKUNFT = /\b(aus|von|vom) (dem|der)?\s*[a-zäöüß]*(ofen|kühlschrank|tiefkühler|wasserbad|topf)/g;

/** „im Ofen", „kühlt ab", „gart". Das Gerät im Rezept (`geraet`) sagt es sicherer als der Satz. */
export function zustandText(schritt) {
  const text = schritt.text.replaceAll('**', '').toLocaleLowerCase('de').replace(HERKUNFT, '');
  if (/heizen/.test(text) || istVorheizen(schritt)) return 'wartet'; // der Ofen heizt, nicht der Teil
  const vorgang = VORGAENGE.find(([muster]) => muster.test(text))?.[1];
  if (schritt.geraet && !/^(kühlt ab|ruht)$/.test(vorgang)) return 'im Ofen';
  const orte = ORTE.filter(([muster]) => muster.test(text));
  const ort = orte.length === 1 && vorgang !== 'kühlt ab' ? orte[0][1] : null;
  return ort || vorgang || 'wartet';
}

const GART = new Set(['im Ofen', 'im Wasserbad', 'unter Druck', 'baut Druck ab', 'gart']);
const RUHT = new Set(['im Kühlschrank', 'im Tiefkühler', 'kühlt ab', 'ruht']);
/** Gart der Teil in dieser Wartezeit oder steht er am Gerät? Alles andere (kühlen, ruhen, pökeln, gehen) braucht nur noch Zeit. */
export function gartNoch(schritt) {
  const zustand = zustandText(schritt);
  return !!schritt.geraet || GART.has(zustand) || (!RUHT.has(zustand) && /\bstufe \d|\bgrill|garraum/i.test(schritt.text.replaceAll('**', '')));
}

/** Ruht, zieht oder kühlt es nur? Dann darf es auch länger dauern; was gart oder erst heiß wird, nicht. */
export const ruhtNur = (schritt) => !gartNoch(schritt) && !/heiz|koch/i.test(schritt.text);
/** Kürzer ruht nichts, wofür man für heute aufhört (30 Minuten Teigruhe, daneben steht oft schon die rohe Füllung). */
const RUHT_MINDESTENS = 60;
const LIEGT = new Set(['im Kühlschrank', 'im Tiefkühler', 'ruht', 'geht auf']);
/** Darf man bei dieser Wartezeit für heute aufhören? Nur, was kalt liegt, und Teig, der ruht oder geht; im Zweifel nicht. */
const liegtSicher = (schritt) => ruhtNur(schritt) && !schritt.dabei && schritt.timer >= RUHT_MINDESTENS && LIEGT.has(zustandText(schritt));
/** Ist sonst noch etwas heiß? Der Ofen, was angefangen auf dem Herd steht, was warm gehalten wird. */
const nochHeiss = (teile) => teile.some((t) => {
  if (belegungVon(t, teile)) return true;
  const zuletzt = t.schritte.findLast((s) => t.erledigt.has(s.key));
  if (!zuletzt || t.warten.has(zuletzt.key)) return false;
  return /warm ?(ge)?halt/i.test(zuletzt.text) || (!!offener(t) && !zuletzt.geraet && gartNoch(zuletzt) && !/ausschalten/i.test(zuletzt.text));
});
/** Gart es, sodass es nicht beliebig länger dauern darf? Ein heißer Ofen und kochendes Wasser dürfen warten. */
const verkocht = (schritt) => gartNoch(schritt) && !istVorheizen(schritt) && fertigWort(schritt) !== 'Wasser kocht';

// Was ein Teil in einer Wartezeit tut, die ihm nur noch Zeit gibt: „dann 12 Std. kühlen", „Danach kühlt noch: …".
const RUHEWORTE = [
  [/marinier/, 'marinieren', 'mariniert'],
  [/pökel/, 'pökeln', 'pökelt'],
  [/beizen/, 'beizen', 'beizt'],
  [/trocknen/, 'trocknen', 'trocknet'],
  [/(?<![a-zäöüß])(durch)?ziehen/, 'ziehen', 'zieht'],
  [/gehen lassen/, 'gehen', 'geht'],
  [/reifen/, 'reifen', 'reift'],
  [/quellen|einweichen/, 'quellen', 'quillt'],
  [/abtropfen|ablaufen|durchlaufen/, 'abtropfen', 'tropft'],
  [/\bruhen/, 'ruhen', 'ruht'],
  [/^(?!.*kühlschrank).*(tiefkühl|frieren|gefrier)/, 'gefrieren', 'gefriert'],
  [/kühl|kalt/, 'kühlen', 'kühlt']
];
/** { tun: „kühlen", tut: „kühlt" }, aus dem Satz des Warteschritts. */
export function ruhewort(schritt) {
  const text = schritt.text.replaceAll('**', '').toLocaleLowerCase('de').replace(HERKUNFT, '');
  const [, tun, tut] = RUHEWORTE.find(([muster]) => muster.test(text)) ?? [null, 'ruhen', 'ruht'];
  return { tun, tut };
}

/** Für Timer: mit der Temperatur, „im Ofen · 90 °C". */
export function zustandMitGrad(schritt) {
  const text = zustandText(schritt);
  return schritt.geraet?.grad && text === 'im Ofen' ? `${text} · ${schritt.geraet.grad} °C` : text;
}

/** Bei Dabeibleib-Timern „wartet" der Teil nicht: lieber nichts als ein falsches Wort. */
const timerZustand = (s) => (istGebunden(s) && zustandText(s) === 'wartet' ? '' : zustandMitGrad(s));

const nackt = (r, s) => schrittText(r, s).replaceAll('**', '');

/**
 * Hat der Teil auf die aktuelle Karte gewartet? { timer, warteschritt, abgelaufen, alle }, sonst null. Das ist nur der
 * erste Schritt, der die Wartezeit braucht (oder das Nachsehen am Ende), nie einer, der in sie gelegt ist.
 */
function rueckkehr({ schritte, teile, s, jetzt, timer }) {
  const schritt = mitKey(schritte, s.jetzt);
  if (!schritt) return null;
  const t = teilVon(teile, schritt);
  const gemeint = t.erledigt.has(schritt.key) ? [schritt.key] : wartetAuf(t, schritt, teile).map((w) => w.key);
  // Bei mehreren zählt die Wartezeit, die zuletzt endet.
  const alle = gemeint.map(timer).filter(Boolean).sort((a, b) => b.ende - a.ende);
  const [letzte] = alle;
  return letzte ? { timer: letzte, warteschritt: mitKey(schritte, letzte.id), abgelaufen: abgelaufen(letzte, jetzt), alle } : null;
}

/** Der Timer steht auf der kürzesten Zeit; nennt das Rezept eine Spanne, gehört ihr Ende dazu: „(20–30 Min.)". */
const spanne = ({ timer, timerBis }) => {
  if (!timerBis) return '';
  const stunden = timer >= 60 && timer % 30 === 0 && timerBis % 30 === 0;
  const [von, bis] = [timer, timerBis].map((x) => zahl(stunden ? x / 60 : x));
  return ` (${von}–${bis} ${stunden ? 'Std.' : 'Min.'})`;
};

const sacheName = (r, schritt) => schrittSache(r, schritt.b, schritt).name;

/**
 * Der Block über dem Satz, wenn die App den Teil oder in ihm die Sache gewechselt hat oder zu ihr zurückkehrt. Die vorige Sache ist die des zuletzt
 * erledigten Schritts dieses Teils: `verlauf` ordnet sich beim bloßen Zurückblättern um.
 */
function wechselBlock({ r, schritte, teile, s }, rueck) {
  const ruhe = rueck?.timer.ohne && (rueck.abgelaufen ? `Die Wartezeit dürfte um sein${spanne(rueck.warteschritt)}.` : nochText(rueck.warteschritt, zustandText(rueck.warteschritt)));
  const schritt = mitKey(schritte, s.jetzt);
  const { teil } = schritt;
  const name = sacheName(r, schritt);
  const warSchon = s.fertig.some((key) => gleicheSache(r, mitKey(schritte, key), schritt));
  if (rueck) {
    // Nach der Wartezeit kann im selben Teil etwas Neues beginnen.
    const neu = !warSchon && teile.find((t) => t.id === teil).erledigt.size;
    return { art: 'rueckkehr', titel: `${neu ? 'Jetzt' : 'Wieder'} ${name}`, grund: rueck.timer.frueh ? `${fertigWort(rueck.warteschritt)}.` : ruhe || (rueck.abgelaufen ? `Der Timer ist abgelaufen${spanne(rueck.warteschritt)}.` : 'Der Timer läuft noch.') };
  }
  const vorher = teile.find((t) => t.id === s.vorher);
  if (!vorher) return null;
  const davor = mitKey(schritte, s.fertig.findLast((key) => mitKey(schritte, key).teil === vorher.id));
  const neueSache = !davor || !gleicheSache(r, davor, schritt);
  if (vorher.id === teil && (!davor || !neueSache)) return null;
  const wort = warSchon ? 'Weiter mit' : 'Jetzt';
  const wartend = [...vorher.warten.keys()].at(-1);
  let grund = null;
  const wartet = wartend != null && mitKey(schritte, wartend);
  // Was über die Sache zu sagen wäre, zu der es gerade geht, ist kein Grund für den Wechsel.
  if (wartet) grund = gleicheSache(r, wartet, schritt) ? null : `${timerName(r, wartet.b, wartet)}: ${zustandText(wartet)}.`;
  else if (!offener(vorher)) grund = neueSache ? `${davor ? sacheName(r, davor) : vorher.b.name}: ${istGangKey(vorher.id) ? 'serviert' : 'erledigt'}.` : null;
  else if (wort === 'Weiter mit' && neueSache) grund = 'Hier warst du vorhin.';
  return { art: 'wechsel', titel: `${wort} ${name}`, grund };
}

/** Der Block mit „Rückgängig", null ohne: { b, titel, grund, rueckgaengig }. Nach „5 Min. länger" und „Schon fertig" gehört er zur neuen Karte. */
function ruecknahmeBlock({ r, schritte, teile, s, jetzt }, wechsel) {
  const { art, key, timer, anzahl } = s.ruecknahme || {};
  const schritt = mitKey(schritte, key);
  if (!schritt) return null;
  const gezeigte = mitKey(schritte, gezeigt(s));
  const spaeter = art === 'frueh' && gezeigte?.teil !== schritt.teil; // Er braucht erst noch etwas anderes oder wartet im Menü auf seine Zeit; die Karte ist die eines anderen Teils.
  const ab = spaeter ? wartetBis(teilVon(teile, schritt), teile) : 0;
  const text = ruecknahmeText({
    art, anzahl, name: art === 'sprung' ? sacheName(r, schritt) : timerName(r, schritt.b, schritt), zustand: art === 'ohne' && istVorheizen(schritt) ? 'Ofen heizt vor' : zustandText(schritt), minuten: LAENGER,
    ohne: !!timer?.ohne, rest: timer && !timer.ohne && timer.ende > s.um ? ablageZeit(timer, s.um) : null, wort: fertigWort(schritt), frei: istFrei(schritt), spaeter, ab: ab > jetzt ? uhrzeit(ab) : null
  });
  const karte = ['laenger', 'sprung', 'ohne'].includes(art) || (art === 'frueh' && !spaeter) ? gezeigte : null;
  return { art: 'ruecknahme', b: (karte || schritt).b, ...text, ...(karte && { titel: wechsel?.titel ?? `Weiter mit ${sacheName(r, karte)}` }) };
}

/** Der Timer der Pause vor dem Anrichten steht unter dem Namen dieses Teils. */
export const pausenZustand = (um) => (um ? 'kann beginnen' : 'beginnt dann');

/** Ein Timer für Kapsel, Leiste oder Block. `fremd`: gehört nicht zu diesem Kochen; `ohne`: Er zählt nur still, es gibt keine Uhr. */
function timerAngabe(t, { id, r }, jetzt) {
  const { r: seins, schritt } = timerOrt(t);
  const b = timerTeil(t);
  const um = abgelaufen(t, jetzt);
  return {
    id: t.id, b, name: b.name, ende: t.ende, zeit: t.ohne ? null : ablageZeit(t, jetzt), abgelaufen: um && !t.ohne, tonAus: um && !t.still, ohne: !!t.ohne, ohneUm: um && !!t.ohne,
    fremd: !gehoertZu(t, id), zustand: istPausenTimer(t) ? pausenZustand(um) : !seins ? '' : ![r, ...(r.gerichte ?? [])].some((x) => x.id === seins.id) ? kurz(seins) : schritt ? timerZustand(schritt) : ''
  };
}

/** Der Timer auf der Karte seines Schritts; null ohne Timer. Zustand 'ohne': Die Wartezeit läuft, aber keine Uhr. */
function schrittTimer({ s, jetzt, timer }, schritt) {
  if (!schritt.timer) return null;
  const t = timer(schritt.key);
  return {
    id: schritt.key, frei: istFrei(schritt), minuten: schritt.timer, dauer: timerDauer(schritt.timer),
    zustand: t?.ohne ? (abgelaufen(t, jetzt) ? 'vorbei' : 'ohne') : t ? (abgelaufen(t, jetzt) ? 'abgelaufen' : 'laeuft') : s.fertig.includes(schritt.key) ? 'vorbei' : 'offen',
    ende: t && !t.ohne ? t.ende : null, zeit: t && !t.ohne ? ablageZeit(t, jetzt) : null,
    // Bei Dabeibleib-Timern der Knopf auf der Karte, auch beim Zurückblättern zu jedem getanen Schritt: Der Topf steht vielleicht noch auf dem Herd.
    // Eine Wartezeit ohne Timer lässt sich noch auf einen richtigen umstellen.
    startbar: t?.ohne ? !abgelaufen(t, jetzt) && istFrei(schritt) : !t && istGebunden(schritt) && (schritt.key === s.jetzt || s.fertig.includes(schritt.key))
  };
}

/**
 * Die Kartenaktionen nach Rang (kochfuss.js): [{ art, text, bis?, amSchritt? }]. `amSchritt`: Sie gelten einem Timer, bei dem
 * man dabeibleibt; am Tablet steht er in der Ablage. Nach „Timer beenden" steht statt „Diesen jetzt machen" „Rückgängig" da.
 * An einer laufenden Wartezeit „Schon fertig" und, für den Fehlstart, „Timer abbrechen". `key`: der Schritt, dem sie gilt, wenn es
 * nicht die gezeigte Karte ist: in der Pause, solange nur eine Wartezeit läuft. Ruht dort alles sicher, „Für heute beenden". Am offenen Warteschritt „Ohne Timer weiter".
 */
function nebenAktionen({ s, jetzt }, schritt, timer, rueck, pause) {
  const frueher = (warteschritt, key) => ({ art: 'schonFertig', text: `${fertigWort(warteschritt)} · weiter`, ...(key && { key }) });
  if (!schritt) {
    if (pause.bereit) return [];
    // Beenden steht nie rechts: Dort lag eben noch „4 Std. starten".
    if (pause.aufhoeren) return [{ art: 'fertig', text: 'Für heute beenden' }];
    const [w, weitere] = pause.laeuft;
    return w && !weitere && !(pause.nurNochWarten && w.ohne) ? [frueher(w.schritt, w.key)] : [];
  }
  const amSchritt = !!timer && !timer.frei;
  return nachRang([
    rueck?.abgelaufen && { art: 'laenger', text: `Noch nicht fertig · ${LAENGER} Min. länger` },
    s.ansicht && !s.fertig.includes(schritt.key) && !s.ruecknahme && { art: 'jetztMachen', text: 'Diesen jetzt machen' },
    ['laeuft', 'ohne'].includes(timer?.zustand) && timer.frei && s.fertig.includes(schritt.key) && frueher(schritt),
    timer?.zustand === 'laeuft'
      && { art: 'timerBeenden', text: `Timer ${timer.frei ? 'abbrechen · noch' : 'beenden · läuft noch'} ${uhrText(restSekunden(timer, jetzt))}`, bis: timer.ende, amSchritt },
    timer?.frei && timer.zustand === 'offen' && !s.ansicht && { art: 'ohneTimer', text: 'Ohne Timer weiter' },
    timer?.startbar && { art: 'timerStarten', text: `${timer.frei ? '' : 'Timer '}${timer.dauer} starten`, amSchritt: true }
  ].filter(Boolean));
}

/**
 * `dunkel` ist nur die Handlung, die weiterführt: nicht beim Ansehen und nicht beim Warten in der Pause. `kurz` steht am
 * Telefon statt `text`, wo der halbe Bildschirm für den ganzen Text nicht reicht; `eng` nur auf den schmalsten (unter 375 px).
 */
function hauptKnopf({ s, teile }, schritt, nummerJetzt, pause, timer) {
  if (s.ansicht) {
    const ziel = s.jetzt === PAUSE ? 'zur Pause' : istGangKey(s.jetzt) ? 'zum Servieren' : s.fertig.includes(s.jetzt) ? 'zum Nachsehen' : `zu Schritt ${nummerJetzt}`;
    return { art: 'wieder', text: `Wieder ${ziel}`, kurz: grossAnfang(ziel), dunkel: false };
  }
  if (pause && !pause.bereit) {
    // Laufen nur noch richtige Timer, geht der Teil im Plan weiter und läutet dort. Was ohne Timer gart, hat das nicht: kein „Fertig".
    if (pause.nurNochWarten && !pause.aufhoeren && pause.laeuft.every((x) => !x.ohne || liegtSicher(x.schritt))) return { art: 'fertig', text: 'Fertig', dunkel: false };
    const [w, weitere] = pause.laeuft;
    return w?.ohne && !weitere && (pause.aufhoeren || pause.nurNochWarten) ? { art: 'schonFertig', key: w.key, text: `${fertigWort(w.schritt)} · weiter`, kurz: fertigWort(w.schritt), dunkel: false }
      : { art: 'schonWeiter', text: 'Jetzt schon weiter', eng: 'Schon weiter', dunkel: false };
  }
  if (timer?.frei && timer.zustand === 'offen') {
    const knapp = timerKurz(timer.minuten);
    return { art: 'starten', text: `${timer.dauer} starten`, ...(knapp !== timer.dauer && { kurz: `${knapp} starten` }), dunkel: true };
  }
  return schritt && istLetzte(teile, schritt) ? { art: 'fertig', text: 'Fertig', dunkel: true } : { art: 'weiter', text: 'Weiter', dunkel: true };
}

const zutatenVon = (r, s) => zutatenImSchritt(s, s.b, faktor(gerichtVon(r, s.b)));

const bisWann = (x, jetzt) => { const bis = x.fremd ? x.bis : belegtBis(x, jetzt); return bis ? `bis ${gegenText(bis, jetzt).replace('gegen', 'ca.')}` : null; };
/**
 * Warum es am Ofen nicht weitergeht: { text, ziel }. `ziel`: der Weg zu dem, was ihn anderswo belegt ({ r, name, stelle } und
 * `vorgang` oder, bei einem wartenden Teil, `timer`), null beim eigenen Kochen.
 */
function ofenGrund([erster], jetzt) {
  if (!erster) return null;
  const { schritt, belegt: x } = erster;
  return {
    text: belegtGrund(schritt, x, bisWann(x, jetzt)),
    ziel: x.fremd ? { r: x.r, name: x.gericht, stelle: x.vorgang ? x.stelle : `${x.b.name} · ${x.stelle}`, vorgang: x.vorgang, timer: x.vorgang ? null : x.key } : null
  };
}

/** Braucht der aktuelle Schritt den Ofen anders als etwas, das noch darin ist (Blockade, vorgezogen)? Dann warnt jede seiner Ofen-Karten. */
function ofenWarnung({ teile, s, jetzt, ofen, timer }, schritt) {
  if (s.ansicht || s.fertig.includes(schritt.key) || timer(schritt.key)) return null;
  const [x] = imWeg(schritt, belegungen(teile, ofen.fremd, jetzt));
  return x ? belegtWarnung(schritt, x) : null;
}

/**
 * Was in der Pause läuft: [{ key, b, satz, dabei, hinweise, timer, ohne, titel }] je laufender Wartezeit; `ohne`: ohne Timer und deshalb mit
 * Fertig-Zeichen, `titel`: was über dem Satz steht; die kürzeste zuerst. Im Satz kann stehen, was währenddessen zu tun ist
 * („alle 15 Minuten rühren"); deshalb steht er immer da, nie nach Wortsuche.
 */
const laufendesBild = (k) => laufende(k.teile, k.jetzt).map(({ key, b }) => {
  const { r, jetzt } = k;
  const s = mitKey(k.schritte, key);
  // „dabei abschäumen" steht hinter „Nebenbei:"; dort wäre das Wort doppelt.
  const timer = timerAngabe(k.timer(key), k, jetzt);
  const { ohne } = timer;
  return {
    key, b, schritt: s, satz: schrittText(r, s), dabei: s.dabei?.replace(/^dabei /, '') ?? null, timer, ohne,
    hinweise: [hinweisZeile(r, b, s), s.lage, ohne && fertigZeile(r, b, s)].filter(Boolean),
    titel: ohne ? [timer.name, istVorheizen(s) ? 'Ofen heizt vor' : timer.zustand !== 'wartet' && timer.zustand, 'ohne Timer'].filter(Boolean).join(' · ') : `Läuft gerade: ${timer.name}`
  };
});

/** „Jetzt läuft nur noch Gans: im Ofen."; sagt der Schritt nicht, was geschieht: „Jetzt wartet nur noch: Fondant-Masse." */
const nurNoch = ({ timer: { name, zustand } }) => (zustand && zustand !== 'wartet' ? `Jetzt läuft nur noch ${name}: ${zustand}.` : `Jetzt wartet nur noch: ${name}.`);

/**
 * Die Pause. Ist kein Schritt mehr offen (`nurNochWarten`), kommt nichts Neues, und `dann` ist null, solange es läuft. `laeuft` nennt jede
 * Wartezeit einmal; `mitZeit`: Ihre Restzeit steht dort, denn der Satz zählt sie nicht schon herunter. `b`: um welchen Teil es in der
 * Pause geht, auch wenn nichts läuft.
 */
function pausenBild(k, voraus) {
  const { r, teile, s, jetzt, timer, ofen } = k;
  const n = naechsterSchritt(teile, merkVon(s, ofen), jetzt);
  const dran = n.schritt || n.dann;
  const schritt = voraus.eintraege.find((e) => e.schritt.key === dran.key)?.schritt ?? dran;
  const nachsehen = teilVon(teile, schritt).erledigt.has(schritt.key);
  const nurNochWarten = teile.every((t) => !offener(t));
  const amOfen = n.zurueckgestellt.filter((x) => x.belegt);
  // Der gesperrte Schritt steht schon im Grund.
  const dannName = sacheName(r, schritt);
  const dann = (nurNochWarten || amOfen.some((x) => x.schritt.key === dran.key)) && !n.schritt ? null : {
    titel: `Dann ${dannName}`, b: schritt.b, schritt, nachsehen,
    // Der Schritt selbst ist längst getan; sein Satz läse sich wie eine neue Aufgabe.
    satz: nachsehen ? nachsehZeilen(r, schritt.b, schritt, false)[0] || 'Kurz nachsehen.' : schrittText(r, schritt),
    zutaten: nachsehen ? [] : bereitzulegen(schritt, zutatenVon(r, schritt))
  };
  const wartezeiten = laufendesBild(k);
  // Bei Stunden sagt die Uhrzeit mehr als der Countdown.
  const wann = n.weiterUm - jetzt > 60 * MINUTE ? `, ${gegenText(n.weiterUm, jetzt)}` : '';
  // Worauf der Ofen eines anderen Kochens warten lässt, ist nur geschätzt: Uhrzeit statt Countdown.
  const heizen = heizPause(k, n);
  const still = ohneUhr(k, n);
  const geschaetzt = !n.schritt && !heizen && !laufende(teile, jetzt).some((w) => w.ende === n.weiterUm);
  const weiterText = geschaetzt ? gegenText(n.weiterUm, jetzt).replace(/\d+:\d\d/, '**$&**') : `in **${uhrText(Math.ceil((n.weiterUm - jetzt) / 1000))}**${wann}`;
  // „Gerade ist nichts zu tun" stimmt nur, wenn man auch nichts nebenbei tut; mehr als das Erste steht in den Blöcken.
  const nebenbei = wartezeiten.find((x) => x.dabei);
  const tuNebenbei = nebenbei && `Nebenbei: ${nebenbei.dabei}.`;
  const nichts = tuNebenbei ?? 'Gerade ist nichts zu tun.';
  let satz = `${amOfen.length ? ['Der Ofen ist noch belegt.', tuNebenbei].filter(Boolean).join(' ') : nichts}${still ? '' : ` Weiter ${weiterText}.`}`;
  const anrichten = anrichtenPause(k, n);
  if (n.schritt) satz = anrichten ? (anrichten.selbst ? 'Jetzt anrichten.' : `Jetzt weiter mit ${dannName}.`) : heizen ? 'Jetzt den Ofen vorheizen.' : istStill(k, dran) ? `Die Wartezeit dürfte um sein. Jetzt weiter mit ${dannName}.` : 'Der Timer ist abgelaufen.';
  else if (anrichten && !still) satz = `${anrichten.vorbereitet && !nebenbei ? 'Alles vorbereitet.' : nichts} ${anrichten.selbst ? 'Anrichten' : 'Weiter'} ab **${uhrzeit(anrichten.ab)}**.`;
  else if (nurNochWarten && !wartezeiten.some((x) => !x.ohne)) satz = nichts;
  else if (nurNochWarten) satz = [tuNebenbei, wartezeiten.length > 1 ? 'Jetzt laufen nur noch Wartezeiten.' : nurNoch(wartezeiten[0])].filter(Boolean).join(' ');
  const imSatz = !still && !n.schritt && !anrichten && !nurNochWarten && !geschaetzt && !heizen && wartezeiten.length === 1;
  const laeuft = timerListe().filter((t) => gehoertZu(t, k.id) && !abgelaufen(t, jetzt)).sort((a, b) => a.ende - b.ende);
  const lang = laeuft.find(istLangerTimer);
  const laeutet = laeuft.find((t) => istPausenTimer(t) && !istLangerTimer(t));
  return {
    offenLassen: laeuft.some((t) => !istLangerTimer(t)), wecker: lang ? { ende: lang.ende } : null, laeutetUm: laeutet ? uhrzeit(laeutet.ende) : null,
    wechsel: ruecknahmeBlock(k), bereit: !!n.schritt, weiterUm: n.weiterUm, uhrBis: n.schritt || geschaetzt || still ? null : n.weiterUm,
    b: dann?.b ?? wartezeiten[0]?.b ?? schritt.b, gericht: r.gerichte && dann ? kurz(gerichtVon(r, dann.b)) : null, nurNochWarten, satz, laeuft: wartezeiten.map((x) => ({ ...x, mitZeit: !imSatz && !x.ohne })),
    // Alles Offene liegt sicher und ohne Timer, und sonst ist nichts an: Für heute darf Schluss sein.
    aufhoeren: !n.schritt && !laeuft.length && !amOfen.length && wartezeiten.length > 0 && wartezeiten.every((x) => x.ohne && liegtSicher(x.schritt)) && !nochHeiss(teile), anrichten, dann, ofen: n.schritt ? null : ofenGrund(amOfen, jetzt),
    zurueckgestellt: n.zurueckgestellt.filter((x) => x.nach).map(({ schritt: x, nach }) => ({
      b: x.b, schritt: x, nach, text: `${x.b.name} (${timerDauer(x.timer)}, dabeibleiben) erst nach ${nach.name}.`
    }))
  };
}

const uhrzeit = (um) => new Date(um).toLocaleTimeString('de-DE', { hour: 'numeric', minute: '2-digit' });
/** „der 1. Gang"; gibt es nur einen, „das Essen". */
const derGang = ({ name }) => (name ? `der ${name}` : 'das Essen');
/** Hängt das Ende dieser Pause an einer Wartezeit ohne Timer? Dann hat sie keine Uhr und läutet nicht. */
function ohneUhr(k, n) {
  if (n.schritt || n.weiterUm == null) return false;
  const [gelegt] = heizPause(k, n) ? gelegtIn(n.dann, k.teile) : [];
  const enden = laufende(k.teile, k.jetzt).filter((w) => (gelegt ? w.key === gelegt : w.ende === n.weiterUm));
  return enden.length > 0 && enden.every((w) => w.ohne);
}
/** Ging es hier nach einer Wartezeit ohne Timer weiter? Dann ist nichts „abgelaufen". */
function istStill({ teile, jetzt }, schritt) {
  const t = teilVon(teile, schritt);
  const um = [...t.warten].filter(([, ende]) => ende <= jetzt);
  return um.length > 0 && um.every(([key]) => t.ohne.has(key));
}
/** Die Pause wartet darauf, dass es Zeit zum Vorheizen wird: ab wann; 0, wenn sie auf etwas anderes wartet. */
function heizPause({ teile }, n) {
  const schritt = n.schritt || n.dann;
  const t = schritt && teilVon(teile, schritt);
  const ab = t && offener(t)?.key === schritt.key ? heiztAb(t, teile) : 0;
  return n.schritt || n.weiterUm === ab ? ab : 0;
}
/**
 * Die Pause wartet darauf, dass ein geplanter Teil beginnt oder weitergeht (`ab`, `halte`): { ab, selbst, vorbereitet, gang, um, hinweis };
 * `selbst`: Es ist das Anrichten, `vorbereitet`: Sonst ist nichts mehr offen, `um`: wann der Gang serviert wird. null, wenn sie auf etwas anderes wartet.
 */
function anrichtenPause({ r, teile, menue, jetzt }, n) {
  const schritt = n.schritt || n.dann;
  const t = schritt && teilVon(teile, schritt);
  const ab = t && offener(t) ? wartetBis(t, teile) : 0;
  if (!ab || (!n.schritt && n.weiterUm !== ab)) return null;
  // Gewartet wurde auf die eigene Wartezeit, nicht auf die Uhrzeit.
  if (n.schritt && [...t.warten.values()].some((ende) => ende <= jetzt && ende > ab)) return null;
  const gang = menue.gaenge.find((g) => g.rang === t.rang);
  return {
    ab, selbst: gang.anrichten.some((x) => x.id === t.id), vorbereitet: teile.every((x) => x.rang != null || !offener(x)), gang: gang.name, um: gang.um,
    hinweis: `Dann geht es mit ${sacheName(r, schritt)} weiter, damit ${derGang(gang)} um ${uhrzeit(gang.um)} steht.`
  };
}

/**
 * Für eine Wartezeit, für die der Bildschirm nicht an bleibt, stellt der Koch einen Wecker: { ende } des laufenden Timers,
 * { minuten }, solange er noch nicht läuft, sonst null.
 */
function weckerFuer({ s, jetzt, timer }, schritt) {
  if (!istFrei(schritt)) return null;
  const t = timer(schritt.key);
  if (t?.ohne) return null;
  if (t) return !abgelaufen(t, jetzt) && istLangerTimer(t) ? { ende: t.ende } : null;
  return !s.fertig.includes(schritt.key) && istLangeDauer(schritt.timer) ? { minuten: schritt.timer } : null;
}

const LAGER_AB = 2 * 60 * MINUTE;
/**
 * Muss der Teil weggestellt werden? Nicht, wenn ein gewählter Teil, der ihn braucht, schon begonnen ist oder laut
 * Vorausberechnung binnen 2 Stunden beginnt.
 */
function wirdGelagert({ teile, jetzt }, teil, voraus) {
  const beginn = (t) => (t.erledigt.size ? jetzt : voraus.eintraege.find((e) => e.schritt.teil === t.id)?.um ?? Infinity);
  return !teile.some((t) => t.braucht.includes(teil) && beginn(t) - jetzt <= LAGER_AB);
}

/** Die Wartezeit direkt vor diesem Schritt, wenn ihr Timer weggewischt ist: Ihr Fertig-Zeichen steht dann noch einmal da, wo der Schritt selbst nichts zu sagen hat und Platz ist. */
function weggewischt({ s, teile, timer }, schritt, nachsehen) {
  if (s.ansicht || nachsehen || schritt.hinweis || schritt.fertig) return null;
  const { schritte, erledigt } = teilVon(teile, schritt);
  const davor = schritte[schritte.indexOf(schritt) - 1];
  const passt = davor?.fertig && schritt.text.length + davor.fertig.length <= 120; // mehr passt nicht auf jede volle Karte (Maßprobe über alle Rezepte)
  return passt && istFrei(davor) && erledigt.has(davor.key) && !timer(davor.key) && !istVorheizen(davor) ? davor : null;
}

/**
 * Alles, was man vor dem Handeln wissen muss, in fester Reihenfolge: das Fertig-Zeichen der abgelaufenen Wartezeit, die
 * Warnung, das eigene Fertig-Zeichen, am Ende des Teils die Lagerzeile. Endet er mit einer Wartezeit, kommt sie beim Nachsehen.
 * Von zwei Fertig-Zeichen steht nur das da, was gerade gilt: beim Zurückkommen das der Wartezeit, bis der eigene Timer läuft, mit
 * „Vorher:" davor, denn der Satz der Karte handelt schon vom nächsten Schritt.
 * Ein heißer Ofen ist dagegen schon abgehakt.
 */
function hinweiseVon(k, schritt, rueck, nachsehen, voraus) {
  const { r } = k;
  const { b } = schritt;
  const lager = schritt.key === teilVon(k.teile, schritt).schritte.at(-1).key && (nachsehen || !istFrei(schritt)) && wirdGelagert(k, schritt.teil, voraus) && lagerZeile(b);
  const gilt = rueck && !k.timer(schritt.key) && !(schritt.fertig && istVorheizen(rueck.warteschritt));
  const gewartet = gilt ? vorherZeile(r, b, rueck.warteschritt) : vorherZeile(r, b, weggewischt(k, schritt, nachsehen));
  const eigene = nachsehen ? nachsehZeilen(r, b, schritt, false)
    : [gewartet, hinweisZeile(r, b, schritt), topfZeile(gerichtVon(r, b), b, schritt), schritt.lage, !gewartet && fertigZeile(r, b, schritt)];
  return [...eigene, lager].filter(Boolean);
}

function schrittBild(k, schritt, rueck, voraus) {
  const { r, s, teile } = k;
  const nachsehen = !s.ansicht && teilVon(teile, schritt).erledigt.has(schritt.key);
  const wechsel = s.ansicht ? null : wechselBlock(k, rueck);
  return {
    schritt, b: schritt.b, sache: schrittSache(r, schritt.b, schritt), key: schritt.key, nachsehen,
    satz: schrittText(r, schritt), warnung: ofenWarnung(k, schritt),
    hinweise: hinweiseVon(k, schritt, rueck, nachsehen, voraus),
    zutaten: zutatenVon(r, schritt),
    wechsel: ruecknahmeBlock(k, wechsel) || wechsel,
    timer: schrittTimer(k, schritt), wecker: weckerFuer(k, schritt)
  };
}

/** Alle Gerichte des Gangs: „Gans mit Jus, Eigelb-Raviolo und Rotkohl". */
function gangName({ gerichte }) {
  const namen = gerichte.map(kurz);
  return [namen.slice(0, -1).join(', '), namen.at(-1)].filter(Boolean).join(' und ');
}

/**
 * Menü: die Karte zwischen zwei Gängen, gebaut wie die eines Schritts. `danach` nennt die Gerichte des nächsten Gangs, wann er laut
 * Vorausberechnung fertig ist und wann er serviert wird: { gerichte, um, text }, „2. Gang um 19:30", kommt er später, „2. Gang gegen 19:45".
 */
function gangBild(k, schritt, voraus) {
  const { r, s, menue, jetzt } = k;
  const gang = naechsterGang(menue, schritt.teil);
  const teile = gang.anrichten.map((t) => t.id);
  const ende = Math.max(...voraus.eintraege.filter((e) => teile.includes(e.schritt.teil)).flatMap((e) => [e.bis ?? 0, e.wartetBis ?? 0]), jetzt);
  const wann = gang.um == null ? `fertig ${gegenText(ende, jetzt)}` : `${gang.name} ${ende > gang.um + 10 * MINUTE ? gegenText(ende, jetzt) : `um ${uhrzeit(gang.um)}`}`;
  const danach = { gerichte: gang.gerichte, um: ende, text: wann };
  const wechsel = { art: 'gang', b: gang.anrichten[0].b, titel: `Danach ${gangName(gang)}`, grund: danach.text };
  const zurueck = s.ansicht ? null : ruecknahmeBlock(k, wechsel);
  return {
    schritt, b: schritt.b, sache: schrittSache(r, schritt.b, schritt), key: schritt.key, nachsehen: false, satz: schritt.text, warnung: null, hinweise: [], zutaten: [], danach,
    wechsel: s.ansicht ? null : zurueck ? { ...zurueck, grund: `${danach.text}. ${zurueck.grund}` } : wechsel, timer: null, wecker: null
  };
}

/** Alle Timer dieses Geräts, soweit die Karte sie nicht selbst zeigt; in der Pause nennt sie, worauf gewartet wird. */
function timerBild(k, schritt, pause) {
  const { id, s, jetzt, timer } = k;
  const eigener = schritt && timer(schritt.key)?.id;
  const alle = timerListe().sort((a, b) => a.ende - b.ende);
  // Auf der Rückkehrkarte steht der Timer, der zu ihr geführt hat, nicht mehr.
  const erschienen = (t) => !s.ansicht && !!s.erschienen?.includes(t.id);
  // Stumm und abgelaufen, ehe dieses Kochen begann: Der gehört nicht hierher.
  const vonFrueher = (t) => !!t.still && !gehoertZu(t, id) && t.ende <= (s.begonnen ?? 0);
  const angabe = (t) => timerAngabe(t, k, jetzt);
  const inPause = (t) => !!pause && gehoertZu(t, id)
    && (pause.laeuft.some((x) => x.timer.id === t.id) || (!!pause.dann && timerOrt(t).b === pause.dann.b && t.ende === pause.weiterUm));
  return {
    leisten: alle.filter((t) => abgelaufen(t, jetzt) && !erschienen(t) && !vonFrueher(t)).map(angabe),
    kapseln: alle.filter((t) => !abgelaufen(t, jetzt) && t.id !== eigener && !inPause(t)).map(angabe)
  };
}

/** Menü: die Gänge mit ihren Servierzeiten, [{ name, gerichte, um, zeit, zustand }]; leer bei einem Gericht. `zustand`: 'jetzt', 'serviert' oder ''. */
function gaengeBild({ menue, teile, s, schritte }) {
  if (!menue || menue.gaenge.length < 2) return [];
  const gekocht = menue.gaenge.filter((g) => g.anrichten.length);
  const dran = mitKey(schritte, s.jetzt)?.teil;
  return menue.gaenge.map((g) => {
    const karte = menue.servieren[gekocht.indexOf(g)];
    const serviert = !!karte && teilFertig(teile.find((t) => t.id === karte.id));
    return { name: g.name, gerichte: g.gerichte, um: g.um, zeit: g.um == null ? '' : uhrzeit(g.um), zustand: serviert ? 'serviert' : karte && dran === karte.id ? 'jetzt' : '' };
  });
}

/** Erledigtes, die aktuelle Karte, dann das Vorausberechnete: [{ nummer, key, b, schritt, satz, zustand }]. */
function folgeListe({ r, schritte, s }, voraus) {
  const kommend = voraus.eintraege.filter((e) => !e.nachsehen && !e.wieder).map((e) => e.schritt);
  const liste = [...s.fertig.map((key) => mitKey(schritte, key)), ...kommend].filter((x) => !x.gang); // Gang-Karten zählen nicht als Schritte
  // Eine angesehene Karte behält ihren Platz, auch wenn sich um sie herum etwas verschiebt.
  const stelle = liste.findIndex((x) => x.key === s.platz?.key);
  if (stelle >= 0) liste.splice(s.platz.stelle, 0, ...liste.splice(stelle, 1));
  return liste.map((schritt, i) => ({
    nummer: i + 1, key: schritt.key, b: schritt.b, gericht: r.gerichte ? kurz(gerichtVon(r, schritt.b)) : null, schritt, satz: nackt(r, schritt),
    zustand: schritt.key === s.jetzt ? 'jetzt' : s.fertig.includes(schritt.key) ? 'erledigt' : 'offen'
  }));
}

/**
 * Was gerade im Ofen ist: { titel, zeilen: [{ name, was, timer }], danach, geteilt }, null, wenn er frei ist. `was` steht da, wo
 * keine Zeit läuft. `danach`: die nächste andere Einstellung aus der Vorausberechnung.
 */
function ofenZeile({ teile, jetzt, ofen }, voraus) {
  const belegt = belegungen(teile, ofen.fremd, jetzt);
  if (!belegt.length) return null;
  const [erste] = belegt;
  const naechste = voraus.eintraege.find((e) => e.schritt.geraet && !e.nachsehen && !belegt.some((x) => vertraegt(x, e.schritt.geraet)))?.schritt;
  const passen = belegt.every((x) => vertraegt(x, erste));
  return {
    titel: passen ? `Ofen: ${ofenEinstellung(erste)}` : 'Ofen: doppelt belegt',
    zeilen: belegt.map((x) => {
      const t = x.key && findeTimer(x.key);
      const ohne = !!t?.ohne;
      const laeuft = x.ende > jetzt && !ohne ? t : null;
      const frueh = !laeuft && (!!t?.frueh || (ohne && x.ende <= jetzt));
      const was = [!passen && ofenEinstellung(x), x.heizt && (frueh ? 'heiß' : 'heizt vor'), ohne && x.ende > jetzt ? 'ohne Timer' : !laeuft && !frueh && x.key && 'abgelaufen'].filter(Boolean).join(' · ');
      return { name: x.gericht ? `${x.gericht}: ${x.b.name}` : x.b.name, was, timer: laeuft && { id: laeuft.id, zeit: ablageZeit(laeuft, jetzt) } };
    }),
    geteilt: passen && belegt.length > 1 ? `${belegt.length === 2 ? 'Zwei' : belegt.length} Teile teilen sich den Ofen.` : null,
    danach: naechste ? `danach ${ofenEinstellung(naechste.geraet).replace(` ${erste.art}`, '')} (${naechste.b.name})` : null
  };
}

/** Ein wartender Schritt steht unter „Wartet" und unter „Erledigt". `jetzt` null: Pause. */
function ablaufBlatt(k, folge, voraus) {
  const { teile, s, jetzt, timer, ofen } = k;
  const amOfen = naechsterSchritt(teile, merkVon(s, ofen), jetzt).zurueckgestellt.filter((x) => x.belegt).map((x) => x.schritt.key);
  const warten = teile.flatMap((t) => [...t.warten]).filter(([key]) => !timer(key).frueh).sort((a, b) => a[1] - b[1]);
  const gang = mitKey(k.schritte, s.jetzt)?.gang ? mitKey(k.schritte, s.jetzt) : null;
  return {
    jetzt: folge.find((e) => e.zustand === 'jetzt') || null,
    gang: gang && { key: gang.key, b: gang.b, satz: gang.text }, // die Gang-Karte ist dran; sie steht nicht in der Folge
    wartet: warten.map(([key]) => ({ ...folge.find((e) => e.key === key), timer: timerAngabe(timer(key), k, jetzt) })),
    ofen: ofenZeile(k, voraus),
    kommt: folge.filter((e) => e.zustand === 'offen').map((e) => (amOfen.includes(e.key) ? { ...e, amOfen: true } : e)),
    erledigt: folge.filter((e) => s.fertig.includes(e.key))
  };
}

/** Nach der aktuellen Karte (nur am Tablet gezeigt); null am Ende, in der Pause und bei angesehenen Karten. */
function danachBild({ r, schritte, s }, voraus) {
  if (s.ansicht || s.jetzt === PAUSE) return null;
  const e = voraus.eintraege.filter((x) => !x.uebersprungen)[1];
  if (!e) return null;
  const { b, teil } = e.schritt;
  const jetzt = mitKey(schritte, s.jetzt);
  const wechsel = teil !== jetzt.teil || !gleicheSache(r, e.schritt, jetzt);
  return { b, schritt: e.schritt, satz: nackt(r, e.schritt), wechselZu: wechsel ? sacheName(r, e.schritt) : null, gericht: r.gerichte && wechsel && !e.schritt.gang ? kurz(gerichtVon(r, b)) : null, nachPause: e.nachPause, nachsehen: e.nachsehen };
}

const vorausVon = ({ schritte, teile, s, jetzt, ofen }) => vorausberechnung(teile, mitKey(schritte, s.jetzt), merkVon(s, ofen), jetzt);
const restVon = (voraus, jetzt) => gerundeteRestzeit((voraus.ende - jetzt) / MINUTE, jetzt);

/** Reichen Spannen so weit, dass sich das Ende um mindestens eine Stunde verschieben kann: bis wann spätestens, sonst null. */
export function spaetestensUm(teile, start, merk, jetzt, ende) {
  const spaet = spaetestesEnde(teile, start, merk, jetzt);
  return spaet - ende >= 60 * MINUTE ? rundeUhr(spaet) : null;
}

/**
 * Alles, was der Kochmodus gerade zeigt; null ohne Schritte. Ändert nichts. `art`: 'schritt', 'gang' (`karte` ist dann `gangBild`) oder 'pause'. Die Knöpfe nennen in `art` ihre Handlung:
 * `starten` und `weiter` → weiter(), `wieder` → zurAktuellen(), `schonWeiter`, `fertig` → fertigGekocht().
 */
export function kochBild(r, bausteine, jetzt = Date.now()) {
  const k = lies(r, bausteine, jetzt);
  const { schritte, s } = k;
  if (!schritte.length) return null;
  const voraus = vorausVon(k);
  const folge = folgeListe(k, voraus);
  const nummerVon = (key) => folge.find((e) => e.key === key)?.nummer ?? null;
  // Beim Ansehen eines künftigen Schritts die Fassung, die er dann hat.
  const schritt = (s.ansicht && voraus.eintraege.find((e) => e.schritt.key === gezeigt(s))?.schritt) || mitKey(schritte, gezeigt(s));
  const rueck = s.ansicht ? null : rueckkehr(k);
  const karte = schritt && (schritt.gang ? gangBild(k, schritt, voraus) : schrittBild(k, schritt, rueck, voraus));
  const pause = schritt ? null : pausenBild(k, voraus);
  // Beim Nachsehen ist der Schritt längst gezählt: Balken und Zähler bleiben beim Fortschritt.
  const nummer = schritt && !karte.nachsehen ? nummerVon(schritt.key) : null;
  const gesamt = schritte.filter((x) => !x.gang).length;
  const erledigt = s.fertig.filter((key) => !istGangKey(key)).length;
  const stand = `${erledigt} von ${gesamt} erledigt`;
  const art = !schritt ? 'pause' : schritt.gang ? 'gang' : 'schritt';
  const haupt = hauptKnopf(k, schritt, nummerVon(s.jetzt), pause, karte?.timer);
  const neben = nebenAktionen(k, schritt, karte?.timer, rueck, pause);
  const { leisten, kapseln } = timerBild(k, schritt, pause);
  return {
    art, aktuell: !s.ansicht, karte, pause, gaenge: gaengeBild(k),
    // Woher der Teil kommt, solange mehrere Gerichte gekocht werden; auf der Gang-Karte steht es im Block darunter.
    gericht: r.gerichte && art === 'schritt' ? kurz(gerichtVon(r, karte.b)) : null,
    zaehler: nummer ? `Schritt ${nummer} von ${gesamt}` : karte?.nachsehen ? `Nachsehen · ${stand}` : stand,
    zaehlerKurz: nummer ? `${nummer} von ${gesamt}` : karte?.nachsehen ? 'Nachsehen' : `${erledigt} von ${gesamt}`, nummer, gesamt, erledigt,
    haupt, neben, zurueck: zurPause(k) || vorigeKarte(k) != null, leisten, kapseln, timerZeile: timerZeile(leisten, kapseln),
    rest: restVon(voraus, jetzt), danach: danachBild(k, voraus), folge, ablauf: ablaufBlatt(k, folge, voraus),
    von: s.von ?? null, merke: vorgang(s.merke) ? s.merke : null,
    // Ändert sich dieser Text, ohne dass etwas geschah, ist eine Frist am Ofen oder eine Wartezeit ohne Timer verstrichen.
    ofenlage: [karte?.warnung, karte?.schritt.ofen, karte?.timer?.zustand === 'vorbei', karte?.wechsel?.grund, pause?.bereit, pause?.laeuft.map((x) => x.key)].join('|'),
    // Ändert sich dieser Text, nehmen die Knöpfe eine Sekunde lang keinen Tipp an.
    kennung: [gezeigt(s), karte?.timer?.zustand, haupt.art, neben.map((x) => x.art), pause?.laeuft.map((x) => x.key), leisten.map((t) => t.id + t.tonAus), kapseln.map((t) => t.id)].join('|')
  };
}

/** Die gezeigte Karte dieses Kochens in Worten, wie sie im Kochmodus heißt: „Schritt 4", „Pause" oder „Nachsehen". */
export function stelleText(r, bausteine, jetzt = Date.now()) {
  const bild = kochBild(r, bausteine, jetzt);
  if (bild?.pause) return 'Pause';
  if (bild?.art === 'gang') return bild.karte.b.name;
  return bild?.karte.nachsehen ? 'Nachsehen' : `Schritt ${bild?.nummer ?? 1}`;
}

/**
 * Für das Bereitstellen: wie lange die Folge der gewählten Teile noch dauert ({ minuten, fertigUm, gegen, spaetestens }); null ohne Schritte.
 * `id`: der laufende Vorgang des Gerichts, auch wenn er noch nicht alle diese Teile hat. Solange nichts begonnen ist, wartet kein Anrichten auf
 * den Termin: Gefragt ist, wie lange es dauert; wann man anfangen soll, sagt `anfangenUm`.
 */
export function folgeDauer(r, bausteine, jetzt = Date.now(), id = vorgangFuer(r, bausteine)) {
  const k = lies(r, bausteine, jetzt, id, !!id && !!z.kochen[id] && hatBegonnen(id));
  if (!k.schritte.length) return null;
  const voraus = vorausVon(k);
  return { ...restVon(voraus, jetzt), spaetestens: spaetestensUm(k.teile, mitKey(k.schritte, k.s.jetzt), merkVon(k.s, k.ofen), jetzt, voraus.ende) };
}
