// Kochfolge: mehrere Teile in einer sinnvollen Reihenfolge, ein Schritt je Karte (Konzept `konzept-kochfolge.md`).
//
// Vier Abschnitte: Regeln (rein, ohne Speicher), Stand lesen, Handlungen (ändern den Kochstand), Bild (was die
// Ansicht zeigt).
//
// Kochstand, zusätzlich zu den Feldern in kochen.js:
//   fertig        Nummern der erledigten Schritte in der Reihenfolge des Erledigens. Ein begonnener Warteschritt
//                 zählt als erledigt; sein Teil wartet, solange es den Timer gibt.
//   jetzt         die aktuelle Karte: Schrittnummer oder 'pause'. Festgehalten, damit nichts von selbst wegblättert.
//   ansicht       { karte, ab } eine nur angesehene Karte; `ab`: Stelle in `verlauf`, vor der „Zurück" weitergeht
//   verlauf       gesehene Karten, die zuletzt gesehene hinten
//   vorher        Teil der vorigen Karte, für den Wechselblock und „Angefangenes zu Ende"
//   unterbrochen  Teil, dessen erster Schritt durch Vorholen verdrängt wurde: Er gilt als angefangen
//   ausPause      die Karte kam mit „Jetzt schon weiter", „Zurück" führt wieder in die Pause
//   erschienen    Timer, deren Rückkehrkarte dasteht: Auf ihr entfällt ihre Leiste
//   platz         { nr, stelle } die Stelle der angesehenen Karte in der Folge, damit ihre Nummer nicht springt
//   nurTimer      nur angelegt, um einen Timer nach „Fertig" noch zu zeigen; mit dem Weiterkochen entfällt es
//   ruecknahme    { nr, stand, timer } für „Rückgängig" nach „Timer beenden", bis zum nächsten Kartenwechsel
// `i` ist die Zahl der erledigten Schritte.
import { timerDauer, kurz } from '../helfer.js';
import { z, speichern } from './stand.js';
import { rezept, baustein, arbeitVon, faktor } from './rezepte.js';
import { ausListe, listenText, kochSchritte, schrittText, standEintrag, gerundeteRestzeit, gegenText } from './kochen.js';
import { zutatenImSchritt } from './schrittzutaten.js';
import {
  timerId, findeTimer, timerListe, starteTimer, beendeTimer, setzeTimerZurueck, verlaengereTimer, stelleStill, timerDesTeils,
  gehoertZu, loeseUebrige,
  abgelaufen, ablageZeit, restSekunden, uhrText
} from './timer.js';

const MINUTE = 60000;
const PAUSE = 'pause';
const LAENGER = 5;

// ---------- Regeln ----------
// Ein Teil: { id, b, schritte, braucht, erledigt, warten, offenBis }. `erledigt`: Menge der Schrittnummern,
// `warten`: laufende und abgelaufene Wartezeiten (Schrittnummer → Ende), bis der Schritt danach erledigt ist,
// `offenBis`: Ende eines Timers am ersten offenen Schritt.

const istFrei = (s) => !!s.timer && s.frei === true;
const istGebunden = (s) => !!s.timer && s.frei !== true;
const offener = (t) => t.schritte.find((s) => !t.erledigt.has(s.nr)) || null;
const teilFertig = (t) => !offener(t) && !t.warten.size;
const restWarten = (t) => t.schritte.reduce((summe, s) => summe + (istFrei(s) && !t.erledigt.has(s.nr) ? s.timer : 0), 0);
const teilVon = (teile, s) => teile.find((t) => t.id === s.b.id);
const mitNr = (schritte, nr) => schritte.find((s) => s.nr === nr) || null;

/** Die Warteschritte, in deren Zeit das Rezept den Schritt legt (`waehrend`, auch über einen weiteren Warteschritt). */
function gelegtIn(s, teile) {
  const nummern = [];
  for (let x = s; x?.waehrend != null && x.waehrend < x.nr;) {
    const nr = x.waehrend;
    x = teile.map((t) => mitNr(t.schritte, nr)).find(Boolean);
    if (!x || !istFrei(x)) break;
    nummern.push(nr);
  }
  return nummern;
}

/** Wartezeiten des eigenen Teils, deren Ergebnis der Schritt braucht: alle davor, in die er nicht gelegt ist. */
function wartetAuf(t, s, teile) {
  const gelegt = gelegtIn(s, teile);
  return [...t.warten].filter(([nr]) => nr < s.nr && !gelegt.includes(nr)).map(([nr, ende]) => ({ nr, ende }));
}

/** Womit ein Teil weitergeht, und ab wann: { schritt, ab }. Endet er mit Wartezeiten, wird nach der ersten gesehen. */
function wieWeiter(t, teile) {
  const schritt = offener(t);
  if (schritt) return { schritt, ab: Math.max(0, ...wartetAuf(t, schritt, teile).map((w) => w.ende)) };
  const [erste] = [...t.warten].sort((a, b) => a[1] - b[1]);
  return erste ? { schritt: mitNr(t.schritte, erste[0]), ab: erste[1] } : null;
}

/**
 * Regel 6: Ein Teil geht erst, wenn alles fertig ist, was er braucht. Nicht Gewähltes gilt als fertig. Legt das Rezept
 * den Schritt in eine laufende Wartezeit, muss deren Teil nicht fertig sein, alles andere Gebrauchte schon (die Jus
 * lässt sich nicht passieren, während die Ente ruht, solange sie noch nicht eingekocht ist).
 */
function gesperrt(t, schritt, teile, warten) {
  const gelegt = schritt ? gelegtIn(schritt, teile) : [];
  const wartet = (x) => warten.some((w) => w.b.id === x.id && gelegt.includes(w.nr));
  return t.braucht.some((id) => teile.some((x) => x.id === id && x !== t && !teilFertig(x) && !wartet(x)));
}

const laufende = (teile, jetzt) => teile.flatMap((t) => [...t.warten].map(([nr, ende]) => ({ nr, ende, b: t.b })))
  .filter((w) => w.ende > jetzt).sort((a, b) => a.ende - b.ende);

/**
 * Regel 5: die Wartezeit, die abliefe, während man an diesem Schritt gebunden wäre. Ausgenommen sind die Wartezeit, in
 * die das Rezept den Schritt selbst legt (alle anderen zählen), und was schon begonnen wurde.
 */
function stoerung(t, s, teile, warten) {
  if (!istGebunden(s) || t.offenBis != null) return null;
  const gelegt = gelegtIn(s, teile);
  return warten.find((w) => !gelegt.includes(w.nr) && w.ende < warten.jetzt + s.timer * MINUTE) || null;
}

/** Was genau jetzt dran ist: { schritt, zurueckgestellt }; `schritt` null, wenn nichts geht. */
function jetztDran(teile, { letzter, unterbrochen }, jetzt) {
  const warten = Object.assign(laufende(teile, jetzt), { jetzt });
  // Nachsehen (nichts mehr offen) geht immer.
  const bereit = teile.map((t) => ({ t, ...wieWeiter(t, teile) }))
    .filter(({ t, schritt, ab }) => schritt && ab <= jetzt && (!offener(t) || !gesperrt(t, schritt, teile, warten)));
  // Regel 4: Abgelaufenes geht vor, das am längsten abgelaufene zuerst.
  const seit = ({ t }) => Math.min(...[...t.warten.values(), t.offenBis ?? Infinity].filter((ende) => ende <= jetzt));
  const [zurueck] = bereit.filter((x) => seit(x) < Infinity).sort((a, b) => seit(a) - seit(b));
  if (zurueck) return { schritt: zurueck.schritt, zurueckgestellt: [] };

  const zurueckgestellt = [];
  const machbar = bereit.filter(({ t, schritt }) => {
    const nach = stoerung(t, schritt, teile, warten);
    if (nach) zurueckgestellt.push({ schritt, nach: nach.b });
    return !nach;
  });
  // Regel 3: beim Teil bleiben, dann was das Rezept in eine laufende Wartezeit legt, dann Angefangenes; Regel 1: sonst
  // die längste restliche Wartezeit.
  const gelegt = ({ schritt }) => { const in_ = gelegtIn(schritt, teile); return Number(warten.some((w) => in_.includes(w.nr))); };
  const angefangen = ({ t }) => Number(t.erledigt.size > 0 || t.id === unterbrochen);
  const wahl = machbar.find(({ t }) => t.id === letzter)
    || machbar.sort((a, b) => gelegt(b) - gelegt(a) || angefangen(b) - angefangen(a) || restWarten(b.t) - restWarten(a.t))[0];
  if (wahl) return { schritt: wahl.schritt, zurueckgestellt };
  // Brauchen sich Teile gegenseitig, darf die Folge trotzdem nicht stehen bleiben.
  return { schritt: warten.length ? null : teile.map(offener).find(Boolean) || null, zurueckgestellt };
}

/**
 * Der nächste Schritt nach den Regeln des Konzepts: { schritt, dann, weiterUm, zurueckgestellt }. `schritt` null heißt
 * Pause bis `weiterUm`, danach kommt `dann`; ist auch das null, ist alles erledigt.
 * `letzter`: der Teil, an dem gerade gearbeitet wurde.
 */
export function naechsterSchritt(teile, { letzter = null, unterbrochen = null } = {}, jetzt = Date.now()) {
  const merk = { letzter, unterbrochen };
  const dran = jetztDran(teile, merk, jetzt);
  if (dran.schritt) return { ...dran, dann: null, weiterUm: null };
  for (const { ende } of laufende(teile, jetzt)) {
    const { schritt } = jetztDran(teile, merk, ende);
    if (schritt) return { ...dran, dann: schritt, weiterUm: ende };
  }
  return { ...dran, dann: null, weiterUm: null };
}

/** Geschätzte Minuten Arbeit an einem Schritt; beim Warteschritt läuft die Wartezeit daneben. */
export function schrittMinuten(s) {
  if (s.timer) return istFrei(s) ? 0 : s.timer;
  const ohne = s.b.schritte.filter((x) => !x.timer).length || 1;
  return Math.min(10, Math.max(1, arbeitVon(s.b) / ohne));
}

/** Einen Schritt an den (kopierten) Teilen ausführen; liefert die Uhrzeit danach. */
function fuehreAus(teile, s, um) {
  const t = teilVon(teile, s);
  if (t.erledigt.has(s.nr)) { t.warten.delete(s.nr); return um; } // nachgesehen
  const lief = s === offener(t) ? t.offenBis : null;
  wartetAuf(t, s, teile).forEach((w) => t.warten.delete(w.nr));
  t.schritte.filter((x) => x.nr <= s.nr).forEach((x) => t.erledigt.add(x.nr));
  t.offenBis = null;
  if (istFrei(s)) t.warten.set(s.nr, lief ?? um + s.timer * MINUTE);
  return lief != null && !istFrei(s) ? Math.max(um, lief) : um + schrittMinuten(s) * MINUTE;
}

const kopie = (teile) => teile.map((t) => ({ ...t, erledigt: new Set(t.erledigt), warten: new Map(t.warten) }));

/**
 * Die Folge ab der aktuellen Karte (`start`: Schritt oder null für die Pause) vorausberechnen:
 * { eintraege: [{ schritt, nachsehen, nachPause, uebersprungen }], ende }. `nachsehen`: Der Schritt ist getan, nur seine
 * Wartezeit am Ende des Teils war noch offen.
 */
export function vorausberechnung(teile, start, merk = {}, jetzt = Date.now()) {
  const sim = kopie(teile);
  const eintraege = [];
  let { letzter = null } = merk;
  let um = jetzt;
  let schritt = start;
  let nachPause = false;
  for (;;) {
    if (!schritt) {
      const n = naechsterSchritt(sim, { ...merk, letzter }, um);
      schritt = n.schritt || n.dann;
      if (!schritt) return { eintraege, ende: um };
      nachPause = !n.schritt;
      if (nachPause) um = n.weiterUm;
    }
    const t = teilVon(sim, schritt);
    // Übersprungenes desselben Teils gilt mit diesem Schritt als erledigt und steht deshalb davor.
    for (const s of t.schritte) if (s.nr < schritt.nr && !t.erledigt.has(s.nr)) eintraege.push({ schritt: s, uebersprungen: true });
    eintraege.push({ schritt, nachsehen: t.erledigt.has(schritt.nr), nachPause });
    um = fuehreAus(sim, schritt, um);
    letzter = t.id;
    schritt = null;
    nachPause = false;
  }
}

// ---------- Stand lesen ----------

/** Der Timer eines Schritts, soweit er zu diesem Kochen gehört. */
const eigenerTimer = (r, liste, nr) => { const t = findeTimer(timerId(r.id, nr)); return t && gehoertZu(t, r.id, liste) ? t : null; };

/**
 * Ein alter Stand mit nur einer Stelle `i`: Alles davor ist erledigt, und wo schon ein Warteschritt läuft, wird er samt
 * den Schritten davor übernommen.
 */
function ausAlterStelle(r, schritte, liste, i) {
  const davor = schritte.slice(0, Math.min(i, schritte.length - 1));
  const uebernommen = schritte.filter((s) => istFrei(s) && eigenerTimer(r, liste, s.nr))
    .flatMap((w) => schritte.filter((s) => s.b.id === w.b.id && s.nr <= w.nr));
  return [...new Set([...davor, ...uebernommen].map((s) => s.nr))];
}

/** `neu`: Der Kochgang hat noch nicht begonnen; Timer aus einem früheren zählen nicht. */
function teileAus(r, bausteine, schritte, fertig, neu = false) {
  const liste = listenText(bausteine);
  const ende = (s) => (s && !neu && eigenerTimer(r, liste, s.nr)?.ende) || null;
  return bausteine.filter((b) => b.schritte.length).map((b) => {
    const eigene = schritte.filter((s) => s.b.id === b.id);
    const t = { id: b.id, b, schritte: eigene, braucht: b.braucht || [], erledigt: new Set(fertig.filter((nr) => mitNr(eigene, nr))) };
    t.warten = new Map(eigene.filter((s) => istFrei(s) && t.erledigt.has(s.nr) && ende(s) != null).map((s) => [s.nr, ende(s)]));
    t.offenBis = ende(offener(t));
    return t;
  });
}

const merkVon = (s) => ({ letzter: s.vorher, unterbrochen: s.unterbrochen });

/** Darf dieser Schritt die aktuelle Karte sein? Offene, und nach dem letzten eines Teils einer zum Nachsehen. */
function istOffeneKarte(teile, schritt) {
  if (!schritt) return false;
  const t = teilVon(teile, schritt);
  return !t.erledigt.has(schritt.nr) || (!offener(t) && (t.warten.has(schritt.nr) || schritt === t.schritte.at(-1)));
}

/** Die Karte, mit der es weitergeht: Schrittnummer oder 'pause'. Ist alles erledigt, die letzte. */
function naechsteKarte(teile, s, jetzt) {
  const n = naechsterSchritt(teile, merkVon(s), jetzt);
  if (n.schritt) return n.schritt.nr;
  return n.dann ? PAUSE : teile.at(-1).schritte.at(-1).nr;
}

/** Abschrift des Stands mit gültigen Werten: { r, bausteine, jetzt, schritte, teile, s }. Legt nichts an. */
function lies(r, bausteine, jetzt) {
  const schritte = kochSchritte(r, bausteine);
  const liste = listenText(bausteine);
  const alt = z.kochen[r.id]?.[liste] || {};
  const s = { ...alt };
  const neu = !Array.isArray(alt.fertig) && !(alt.i > 0);
  if (neu) s.fertig = [];
  else s.fertig = Array.isArray(alt.fertig) ? alt.fertig.filter((nr) => mitNr(schritte, nr)) : ausAlterStelle(r, schritte, liste, alt.i);
  s.i = s.fertig.length;
  s.vorher = alt.vorher ?? mitNr(schritte, s.fertig.at(-1))?.b.id ?? null;
  const teile = teileAus(r, bausteine, schritte, s.fertig, neu);
  if (!schritte.length) s.jetzt = null;
  else if (s.jetzt !== PAUSE && !istOffeneKarte(teile, mitNr(schritte, s.jetzt))) s.jetzt = naechsteKarte(teile, s, jetzt);
  // Alles getan und nichts wartet (Timer anderswo beendet): keine Pause mehr, sondern die letzte Karte.
  else if (s.jetzt === PAUSE && teile.every(teilFertig)) s.jetzt = naechsteKarte(teile, s, jetzt);
  const gibtEs = (karte) => (karte === PAUSE ? s.jetzt === PAUSE : !!mitNr(schritte, karte));
  s.verlauf = (alt.verlauf || s.fertig).filter(gibtEs);
  if (s.ansicht && (s.ansicht.karte === s.jetzt || !gibtEs(s.ansicht.karte))) delete s.ansicht;
  if (!s.ansicht) s.verlauf = s.verlauf.filter((karte) => karte !== s.jetzt);
  return { r, bausteine, liste, jetzt, neu, schritte, teile, s, timer: (nr) => (neu ? null : eigenerTimer(r, liste, nr)) };
}

// ---------- Handlungen ----------
// Jede speichert selbst und liefert, ob sich etwas geändert hat.

/** `tun(k)` ändert k.s; bei `false` bleibt alles, wie es war. `ansehen`: zählt nicht als Weiterkochen. */
function handle(r, bausteine, jetzt, tun, { ansehen: nurAnsehen = false } = {}) {
  // Was ein beendeter Kochgang an Timern hinterlassen hat, zählt für den neuen nicht, bleibt aber sichtbar.
  if (lies(r, bausteine, jetzt).neu) loeseUebrige(r, bausteine, jetzt);
  const k = { ...lies(r, bausteine, jetzt), neu: false };
  k.timer = (nr) => eigenerTimer(r, k.liste, nr);
  const vorher = k.s.fertig.length;
  if (!k.schritte.length || tun(k) === false) return false;
  k.s.i = k.s.fertig.length;
  if (!nurAnsehen) k.s.um = jetzt;
  if (k.s.fertig.length > vorher) delete k.s.nurTimer;
  const eintrag = standEintrag(r.id, listenText(bausteine));
  for (const feld of Object.keys(eintrag)) delete eintrag[feld];
  Object.assign(eintrag, k.s);
  speichern();
  return true;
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
  s.vorher = mitNr(schritte, s.jetzt)?.b.id ?? s.vorher;
  s.jetzt = karte;
  s.verlauf = s.verlauf.filter((x) => x !== karte && x !== PAUSE);
  vergiss(s, 'ansicht', 'platz', 'ausPause', 'ruecknahme');
  erscheint(k);
}

function geheWeiter(k) {
  const { r, bausteine, schritte, s, jetzt } = k;
  k.teile = teileAus(r, bausteine, schritte, s.fertig);
  const letzter = mitNr(schritte, s.jetzt)?.b.id ?? s.vorher;
  wechsleZu(k, naechsteKarte(k.teile, { ...s, vorher: letzter }, jetzt));
}

/** Den Schritt, die früheren desselben Teils und deren Wartezeit erledigen; ein Warteschritt startet seinen Timer. */
function schliesseAb({ r, liste, teile, s, jetzt, timer: timerVon }, schritt) {
  const t = teilVon(teile, schritt);
  const timer = (x) => timerVon(x.nr);
  const beende = (x) => { if (timer(x)) beendeTimer(timer(x).id); };
  if (t.erledigt.has(schritt.nr)) beende(schritt); // nachgesehen
  else {
    const gelegt = gelegtIn(schritt, teile);
    for (const x of t.schritte.filter((y) => y.nr < schritt.nr)) {
      // Ein in eine Wartezeit gelegter Timer (Ofen vorheizen) darf sie überdauern, solange er läuft.
      const bleibt = istFrei(x) ? gelegt.includes(x.nr) : gelegtIn(x, teile).length && timer(x) && !abgelaufen(timer(x), jetzt);
      if (!bleibt) beende(x);
    }
    s.fertig.push(...t.schritte.filter((x) => x.nr <= schritt.nr && !t.erledigt.has(x.nr)).map((x) => x.nr));
    if (istFrei(schritt) && !timer(schritt)) starteTimer(r, schritt, liste, jetzt);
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
  const da = z.kochen[r.id]?.[listenText(bausteine)];
  return !(Array.isArray(da?.fertig) && da.jetzt === s.jetzt);
}, { ansehen: true });

/** „Weiter" und „45 Min. starten": die aktuelle Karte abschließen; aus der Pause zum Schritt, der dran ist. */
export const weiter = (r, bausteine, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  const { s, teile } = k;
  if (s.ansicht) return false;
  const schritt = mitNr(k.schritte, s.jetzt);
  if (schritt) {
    if (istLetzte(teile, schritt)) return false; // dafür gibt es `fertigGekocht`
    schliesseAb(k, schritt);
    geheWeiter(k);
  } else {
    const { schritt: dran } = naechsterSchritt(teile, merkVon(s), jetzt);
    if (!dran) return false;
    wechsleZu(k, dran.nr);
  }
  delete s.merke;
  return true;
});

/** „Jetzt schon weiter" in der Pause: den nächsten Schritt zeigen, sein Timer läuft weiter. */
export const schonWeiter = (r, bausteine, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  if (k.s.jetzt !== PAUSE || k.s.ansicht) return false;
  const { schritt, dann } = naechsterSchritt(k.teile, merkVon(k.s), jetzt);
  wechsleZu(k, (schritt || dann).nr);
  if (!schritt) k.s.ausPause = true;
  return true;
});

/** Die Nummer der Karte festhalten, solange sie angesehen wird. */
function merkePlatz(k, nr) {
  delete k.s.platz;
  k.s.platz = { nr, stelle: folgeListe(k, vorausVon(k)).findIndex((e) => e.nr === nr) };
}

/** Die Pause ist nur dann das Ziel von „Zurück", wenn sie noch eine wäre. */
const zurPause = ({ s, teile, jetzt }) => !!s.ausPause && !s.ansicht && !naechsterSchritt(teile, merkVon(s), jetzt).schritt;

function letzteStelle(s) {
  let ab = (s.ansicht?.ab ?? s.verlauf.length) - 1;
  while (ab >= 0 && s.verlauf[ab] === gezeigt(s)) ab--;
  return ab;
}

/** „Zurück": zur zuletzt gesehenen Karte, nach „Jetzt schon weiter" wieder in die Pause. */
export const zurueckBlaettern = (r, bausteine, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  const { s } = k;
  if (zurPause(k)) {
    s.jetzt = PAUSE;
    vergiss(s, 'ausPause', 'ruecknahme');
    return true;
  }
  const ab = letzteStelle(s);
  if (ab < 0) return false;
  const karte = s.verlauf[ab];
  delete s.ruecknahme;
  if (karte === s.jetzt) {
    vergiss(s, 'ansicht', 'platz');
    s.verlauf = s.verlauf.filter((x) => x !== karte);
  } else {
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
export function ansehen(r, bausteine, nr, jetzt = Date.now()) {
  if (nr === lies(r, bausteine, jetzt).s.jetzt) return zurAktuellen(r, bausteine, jetzt);
  return handle(r, bausteine, jetzt, (k) => {
    const { schritte, s } = k;
    if (!mitNr(schritte, nr) || nr === gezeigt(s)) return false;
    merkePlatz(k, nr);
    s.verlauf = hinten(s.verlauf, gezeigt(s));
    s.ansicht = { karte: nr, ab: s.verlauf.length };
    delete s.ruecknahme;
    return true;
  }, { ansehen: true });
}

/** Einen Teil vorziehen. War die verdrängte Karte sein erster Schritt, gilt jener Teil als angefangen. */
function zieheVor(k, karte) {
  const verdraengt = k.teile.find((t) => t.id === mitNr(k.schritte, k.s.jetzt)?.b.id);
  if (verdraengt && !verdraengt.erledigt.size) k.s.unterbrochen = verdraengt.id;
  wechsleZu(k, karte);
}

/** „Diesen jetzt machen" bei einem künftigen Schritt. */
export const jetztMachen = (r, bausteine, nr, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  if (nr === k.s.jetzt || k.s.fertig.includes(nr) || !mitNr(k.schritte, nr)) return false;
  zieheVor(k, nr);
  return true;
});

/** Tipp auf die Leiste eines abgelaufenen Timers: seinen Teil sofort vorholen. `bid`: die Baustein-ID. */
export const holeVor = (r, bausteine, bid, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  const t = k.teile.find((x) => x.id === bid);
  if (!t) return false;
  const karte = (wieWeiter(t, k.teile)?.schritt || t.schritte.at(-1)).nr;
  // Ist der Teil schon dran, bleibt seine Karte: Es könnte ein vorgezogener Schritt sein.
  if (mitNr(k.schritte, k.s.jetzt)?.b.id !== bid) zieheVor(k, karte);
  else {
    vergiss(k.s, 'ansicht', 'platz', 'ruecknahme');
    k.s.verlauf = k.s.verlauf.filter((x) => x !== k.s.jetzt);
    erscheint(k);
  }
  // Wer auf die Leiste tippt, hat den Timer bemerkt, auch wenn erst noch etwas anderes kommt.
  timerDesTeils(r.id, bid, k.liste).filter((x) => abgelaufen(x, jetzt)).forEach((x) => stelleStill(x.id));
  return true;
});

/** „Noch nicht fertig · 5 Min. länger" auf der Rückkehrkarte: Der Teil wartet wieder, es geht anderswo weiter. */
export const laenger = (r, bausteine, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  const rueck = k.s.ansicht ? null : rueckkehr(k);
  if (!rueck?.abgelaufen) return false;
  verlaengereTimer(rueck.timer.id, LAENGER, jetzt);
  geheWeiter(k);
  return true;
});

/** Den Timer eines Schritts starten, bei dem man dabeibleibt. */
export const starteSchrittTimer = (r, bausteine, nr, jetzt = Date.now()) => handle(r, bausteine, jetzt, ({ s, schritte, liste, timer }) => {
  const schritt = mitNr(schritte, nr);
  if (!schritt || !istGebunden(schritt) || timer(nr)) return false;
  starteTimer(r, schritt, liste, jetzt);
  delete s.ruecknahme;
  return true;
}, { ansehen: true });

/**
 * „Timer beenden" auf der Karte des Schritts. Ein Warteschritt ist danach wieder offen; `timerZuruecknehmen` stellt
 * alles mit der ursprünglichen Endzeit wieder her.
 */
export const timerBeenden = (r, bausteine, nr, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  const { s, schritte } = k;
  const schritt = mitNr(schritte, nr);
  const timer = k.timer(nr);
  if (!schritt || !timer) return false;
  const { ruecknahme, ...stand } = structuredClone(s);
  beendeTimer(timer.id);
  if (istFrei(schritt)) {
    s.fertig = s.fertig.filter((x) => x !== nr);
    // Was erst nach dieser Wartezeit dran war, ist es jetzt nicht mehr.
    if (s.jetzt === PAUSE || mitNr(schritte, s.jetzt).b.id === schritt.b.id) {
      s.jetzt = naechsteKarte(teileAus(r, bausteine, schritte, s.fertig), { ...s, vorher: schritt.b.id }, jetzt);
      s.verlauf = s.verlauf.filter((x) => x !== s.jetzt && x !== PAUSE);
      delete s.ausPause;
      if (s.ansicht?.karte === s.jetzt) delete s.ansicht;
      else if (s.ansicht) s.ansicht = { ...s.ansicht, ab: Math.min(s.ansicht.ab, s.verlauf.length) };
    }
  }
  s.ruecknahme = { nr, stand, timer };
  return true;
});

/** „Rückgängig" nach „Timer beenden". */
export const timerZuruecknehmen = (r, bausteine, jetzt = Date.now()) => handle(r, bausteine, jetzt, (k) => {
  const { ruecknahme } = k.s;
  if (!ruecknahme) return false;
  setzeTimerZurueck(ruecknahme.timer);
  k.s = ruecknahme.stand;
  return true;
});

/** Ein übriger Timer, dessen Schritt gerade neu gekocht wird: den Schritt dort nur zeigen. Liefert die Liste oder null. */
function zeigeUebrigen(timer, r, offen, jetzt) {
  const hat = (x) => z.kochen[r.id]?.[x]?.fertig && ausListe(r, x).some((b) => b.id === timer.baustein);
  const liste = [offen?.rid === r.id ? offen.liste : null, timer.liste, timer.baustein].find((x) => x && hat(x));
  if (!liste) return null;
  if (abgelaufen(timer, jetzt)) stelleStill(timer.id);
  ansehen(r, ausListe(r, liste), timer.nr, jetzt);
  return liste;
}

/**
 * Tipp auf eine Timer-Kapsel oder -Leiste, auch aus einem anderen Gericht: Laufendes ansehen, Abgelaufenes vorholen.
 * `offen`: das gerade gezeigte Kochen ({ rid, liste }) oder null; führt der Tipp hinaus, wird es für
 * `zurGemerktenStelle` gemerkt. Liefert { rid, liste } des Ziels, null, wenn es den Schritt nicht mehr gibt.
 */
export function zeigeTimer(id, offen, jetzt = Date.now()) {
  const timer = findeTimer(id);
  const r = rezept(timer?.rezept);
  if (!r) return null;
  const hat = (liste) => !!liste && ausListe(r, liste).some((b) => b.id === timer.baustein);
  const staende = z.kochen[r.id] || {};
  const neuer = timer.uebrig ? zeigeUebrigen(timer, r, offen, jetzt) : null;
  if (neuer) return merkeStelle(r, neuer, offen);
  delete timer.uebrig;
  // Ist das Kochen schon beendet, genügt der Teil des Timers.
  const liste = [timer.liste, timer.liste == null && offen?.rid === r.id ? offen.liste : null].find((x) => staende[x] && hat(x)) || timer.baustein;
  const bausteine = ausListe(r, liste);
  const schritte = kochSchritte(r, bausteine);
  if (mitNr(schritte, timer.nr)?.b.id !== timer.baustein) return null;
  if (!gehoertZu(timer, r.id, liste)) {
    timer.liste = liste;
    if (!staende[liste]?.fertig) {
      Object.assign(standEintrag(r.id, liste), { fertig: schritte.filter((s) => s.nr <= timer.nr).map((s) => s.nr), nurTimer: true });
    }
  }
  if (abgelaufen(timer, jetzt)) holeVor(r, bausteine, timer.baustein, jetzt);
  else ansehen(r, bausteine, timer.nr, jetzt);
  return merkeStelle(r, liste, offen);
}

/** Führt ein Tipp aus dem gezeigten Kochen hinaus, dessen Stelle für den Rückweg merken. Liefert das Ziel. */
function merkeStelle(r, liste, offen) {
  if (offen && !(offen.rid === r.id && offen.liste === liste)) {
    standEintrag(r.id, liste).merke = { rid: offen.rid, liste: offen.liste, i: z.kochen[offen.rid]?.[offen.liste]?.i ?? 0 };
    speichern();
  }
  return { rid: r.id, liste };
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

export function zustandText(schritt) {
  const text = schritt.text.replaceAll('**', '').toLocaleLowerCase('de').replace(HERKUNFT, '');
  if (/heizen/.test(text)) return 'wartet'; // der Ofen heizt, nicht der Teil
  const vorgang = VORGAENGE.find(([muster]) => muster.test(text))?.[1];
  const orte = ORTE.filter(([muster]) => muster.test(text));
  const ort = orte.length === 1 && vorgang !== 'kühlt ab' ? orte[0][1] : null;
  return ort || vorgang || 'wartet';
}

/** Bei Dabeibleib-Timern „wartet" der Teil nicht: lieber nichts als ein falsches Wort. */
const timerZustand = (s) => (istGebunden(s) && zustandText(s) === 'wartet' ? '' : zustandText(s));

const nackt = (r, s) => schrittText(r, s).replaceAll('**', '');

/**
 * Hat der Teil auf die aktuelle Karte gewartet? { timer, warteschritt, abgelaufen, alle }, sonst null. Das ist nur der
 * erste Schritt, der die Wartezeit braucht (oder das Nachsehen am Ende), nie einer, der in sie gelegt ist.
 */
function rueckkehr({ schritte, teile, s, jetzt, timer }) {
  const schritt = mitNr(schritte, s.jetzt);
  if (!schritt) return null;
  const t = teilVon(teile, schritt);
  const gemeint = t.erledigt.has(schritt.nr) ? [schritt.nr] : wartetAuf(t, schritt, teile).map((w) => w.nr);
  // Bei mehreren zählt die Wartezeit, die zuletzt endet.
  const alle = gemeint.map(timer).filter(Boolean).sort((a, b) => b.ende - a.ende);
  const [letzte] = alle;
  return letzte ? { timer: letzte, warteschritt: mitNr(schritte, letzte.nr), abgelaufen: abgelaufen(letzte, jetzt), alle } : null;
}

/** Der Block über dem Satz, wenn die App den Teil gewechselt hat oder zu ihm zurückkehrt. */
function wechselBlock({ schritte, teile, s }, rueck) {
  const { b } = mitNr(schritte, s.jetzt);
  if (rueck) {
    return { art: 'rueckkehr', titel: `Wieder ${b.name}`, grund: rueck.abgelaufen ? 'Der Timer ist abgelaufen.' : 'Der Timer läuft noch.' };
  }
  const vorher = teile.find((t) => t.id === s.vorher);
  if (!vorher || vorher.id === b.id) return null;
  const wort = teile.find((t) => t.id === b.id).erledigt.size ? 'Wieder' : 'Jetzt';
  const wartend = [...vorher.warten.keys()].at(-1);
  let grund = null;
  if (wartend != null) grund = `${vorher.b.name}: ${zustandText(mitNr(schritte, wartend))}.`;
  else if (!offener(vorher)) grund = `${vorher.b.name}: erledigt.`;
  return { art: 'wechsel', titel: `${wort} ${b.name}`, grund };
}

/** Ein Timer für Kapsel, Leiste oder Block. `fremd`: gehört nicht zu diesem Kochen. */
function timerAngabe(t, r, bausteine, jetzt) {
  const seins = rezept(t.rezept);
  const b = baustein(seins, t.baustein);
  const schritt = mitNr(kochSchritte(seins, [b]), t.nr);
  const um = abgelaufen(t, jetzt);
  return {
    id: t.id, b, name: b.name, ende: t.ende, zeit: ablageZeit(t, jetzt), abgelaufen: um, tonAus: um && !t.still,
    fremd: !gehoertZu(t, r.id, listenText(bausteine)) || !bausteine.some((x) => x.id === b.id),
    zustand: seins.id !== r.id ? kurz(seins) : schritt ? timerZustand(schritt) : ''
  };
}

/** Der Timer auf der Karte seines Schritts; null ohne Timer. */
function schrittTimer({ r, schritte, s, jetzt, timer }, schritt) {
  if (!schritt.timer) return null;
  const t = timer(schritt.nr);
  const zuletzt = s.fertig.findLast((nr) => mitNr(schritte, nr).b.id === schritt.b.id);
  return {
    id: timerId(r.id, schritt.nr), frei: istFrei(schritt), minuten: schritt.timer, dauer: timerDauer(schritt.timer),
    zustand: t ? (abgelaufen(t, jetzt) ? 'abgelaufen' : 'laeuft') : s.fertig.includes(schritt.nr) ? 'vorbei' : 'offen',
    ende: t?.ende ?? null, zeit: t ? ablageZeit(t, jetzt) : null,
    // Bei Dabeibleib-Timern der Knopf auf der Karte, auch noch, wenn man eben erst weitergeblättert hat.
    startbar: !t && istGebunden(schritt) && (schritt.nr === s.jetzt || schritt.nr === zuletzt)
  };
}

function nebenAktionen({ s, jetzt }, schritt, timer, rueck) {
  if (!schritt) return [];
  if (s.ruecknahme?.nr === schritt.nr) return [{ art: 'zuruecknehmen', text: 'Rückgängig' }];
  if (timer?.frei && timer.zustand === 'laeuft') {
    return [{ art: 'timerBeenden', text: `Timer beenden · läuft noch ${uhrText(restSekunden(timer, jetzt))}`, bis: timer.ende }];
  }
  if (s.ansicht && !s.fertig.includes(schritt.nr)) return [{ art: 'jetztMachen', text: 'Diesen jetzt machen' }];
  if (rueck?.abgelaufen) return [{ art: 'laenger', text: `Noch nicht fertig · ${LAENGER} Min. länger` }];
  return [];
}

/** `dunkel` ist nur die Handlung, die weiterführt: nicht beim Ansehen und nicht beim Warten in der Pause. */
function hauptKnopf({ s, teile }, schritt, nummerJetzt, pause, timer) {
  if (s.ansicht) {
    const ziel = s.jetzt === PAUSE ? 'zur Pause' : s.fertig.includes(s.jetzt) ? 'zum Nachsehen' : `zu Schritt ${nummerJetzt}`;
    return { art: 'wieder', text: `Wieder ${ziel}`, dunkel: false };
  }
  if (pause && !pause.bereit) {
    return pause.nurNochWarten ? { art: 'fertig', text: 'Fertig', dunkel: false }
      : { art: 'schonWeiter', text: 'Jetzt schon weiter', dunkel: false };
  }
  if (timer?.frei && timer.zustand === 'offen') return { art: 'starten', text: `${timer.dauer} starten`, dunkel: true };
  return schritt && istLetzte(teile, schritt) ? { art: 'fertig', text: 'Fertig', dunkel: true } : { art: 'weiter', text: 'Weiter', dunkel: true };
}

const zutatenVon = (r, s) => zutatenImSchritt(s, s.b, faktor(r));

/**
 * Die Pause. Ist kein Schritt mehr offen (`nurNochWarten`), kommt nichts Neues: `dann` ist null, solange es läuft, und
 * `ausserdem` nennt alles, was noch läuft.
 */
function pausenBild({ r, bausteine, teile, s, jetzt, timer }) {
  const n = naechsterSchritt(teile, merkVon(s), jetzt);
  const schritt = n.schritt || n.dann;
  const nachsehen = teilVon(teile, schritt).erledigt.has(schritt.nr);
  const nurNochWarten = teile.every((t) => !offener(t));
  const dann = nurNochWarten && !n.schritt ? null : {
    titel: `Dann ${schritt.b.name}`, b: schritt.b, schritt, nachsehen,
    // Der Schritt selbst ist längst getan; sein Satz läse sich wie eine neue Aufgabe.
    satz: nachsehen ? schritt.hinweis || 'Kurz nachsehen.' : schrittText(r, schritt),
    zutaten: nachsehen ? [] : zutatenVon(r, schritt)
  };
  const ausserdem = laufende(teile, jetzt).filter((w) => w.b.id !== dann?.b.id).map((w) => timerAngabe(timer(w.nr), r, bausteine, jetzt));
  // Bei Stunden sagt die Uhrzeit mehr als der Countdown.
  const wann = n.weiterUm - jetzt > 60 * MINUTE ? `, ${gegenText(n.weiterUm, jetzt)}` : '';
  let satz = `Gerade ist nichts zu tun. Weiter in **${uhrText(Math.ceil((n.weiterUm - jetzt) / 1000))}**${wann}.`;
  if (n.schritt) satz = 'Der Timer ist abgelaufen.';
  else if (nurNochWarten) satz = ausserdem.length > 1 ? 'Jetzt laufen nur noch Wartezeiten.' : `Jetzt läuft nur noch ${ausserdem[0].name}: ${ausserdem[0].zustand}.`;
  return {
    bereit: !!n.schritt, weiterUm: n.weiterUm, nurNochWarten, satz, dann, ausserdem,
    zurueckgestellt: n.zurueckgestellt.map(({ schritt: x, nach }) => ({
      b: x.b, schritt: x, nach, text: `${x.b.name} (${timerDauer(x.timer)}, dabeibleiben) erst nach ${nach.name}.`
    }))
  };
}

function schrittBild(k, schritt, rueck) {
  const { r, s, teile } = k;
  const nachsehen = !s.ansicht && teilVon(teile, schritt).erledigt.has(schritt.nr);
  const zeichen = rueck?.warteschritt.hinweis ? `Vorher prüfen: ${rueck.warteschritt.hinweis}` : null;
  return {
    schritt, b: schritt.b, nr: schritt.nr, nachsehen,
    satz: schrittText(r, schritt),
    // Das Fertig-Zeichen zuerst; beim Nachsehen ist es der eigene Hinweis.
    hinweise: [zeichen, nachsehen && zeichen ? null : schritt.hinweis].filter(Boolean),
    zutaten: zutatenVon(r, schritt),
    wechsel: s.ansicht ? null : wechselBlock(k, rueck),
    timer: schrittTimer(k, schritt)
  };
}

/** Alle Timer dieses Geräts, soweit die Karte sie nicht selbst zeigt; in der Pause nennt sie, worauf gewartet wird. */
function timerBild({ r, bausteine, s, jetzt, timer }, schritt, pause) {
  const eigener = schritt && timer(schritt.nr)?.id;
  const alle = timerListe().sort((a, b) => a.ende - b.ende);
  // Auf der Rückkehrkarte steht der Timer, der zu ihr geführt hat, nicht mehr.
  const erschienen = (t) => !s.ansicht && !!s.erschienen?.includes(t.id);
  const angabe = (t) => timerAngabe(t, r, bausteine, jetzt);
  const inPause = (t) => !!pause && t.rezept === r.id && !t.uebrig
    && (pause.ausserdem.some((x) => x.id === t.id) || (t.baustein === pause.dann?.b.id && t.ende === pause.weiterUm));
  return {
    leisten: alle.filter((t) => abgelaufen(t, jetzt) && !erschienen(t)).map(angabe),
    kapseln: alle.filter((t) => !abgelaufen(t, jetzt) && t.id !== eigener && !inPause(t)).map(angabe)
  };
}

/** Erledigtes, die aktuelle Karte, dann das Vorausberechnete: [{ nummer, nr, b, schritt, satz, zustand }]. */
function folgeListe({ r, schritte, s }, voraus) {
  const kommend = voraus.eintraege.filter((e) => !e.nachsehen).map((e) => e.schritt);
  const liste = [...s.fertig.map((nr) => mitNr(schritte, nr)), ...kommend];
  // Eine angesehene Karte behält ihren Platz, auch wenn sich um sie herum etwas verschiebt.
  const stelle = liste.findIndex((x) => x.nr === s.platz?.nr);
  if (stelle >= 0) liste.splice(s.platz.stelle, 0, ...liste.splice(stelle, 1));
  return liste.map((schritt, i) => ({
    nummer: i + 1, nr: schritt.nr, b: schritt.b, schritt, satz: nackt(r, schritt),
    zustand: schritt.nr === s.jetzt ? 'jetzt' : s.fertig.includes(schritt.nr) ? 'erledigt' : 'offen'
  }));
}

/** Ein wartender Schritt steht unter „Wartet" und unter „Erledigt". `jetzt` null: Pause. */
function ablaufBlatt({ r, bausteine, teile, s, jetzt, timer }, folge) {
  const warten = teile.flatMap((t) => [...t.warten]).sort((a, b) => a[1] - b[1]);
  return {
    jetzt: folge.find((e) => e.zustand === 'jetzt') || null,
    wartet: warten.map(([nr]) => ({
      ...folge.find((e) => e.nr === nr), timer: timerAngabe(timer(nr), r, bausteine, jetzt)
    })),
    kommt: folge.filter((e) => e.zustand === 'offen'),
    erledigt: folge.filter((e) => s.fertig.includes(e.nr))
  };
}

/** Nach der aktuellen Karte (nur am Tablet gezeigt); null am Ende, in der Pause und bei angesehenen Karten. */
function danachBild({ r, schritte, s }, voraus) {
  if (s.ansicht || s.jetzt === PAUSE) return null;
  const e = voraus.eintraege.filter((x) => !x.uebersprungen)[1];
  if (!e) return null;
  const { b } = e.schritt;
  const wechsel = b.id !== mitNr(schritte, s.jetzt).b.id;
  return { b, schritt: e.schritt, satz: nackt(r, e.schritt), wechselZu: wechsel ? b.name : null, nachPause: e.nachPause, nachsehen: e.nachsehen };
}

const vorausVon = ({ schritte, teile, s, jetzt }) => vorausberechnung(teile, mitNr(schritte, s.jetzt), merkVon(s), jetzt);
const restVon = (voraus, jetzt) => gerundeteRestzeit((voraus.ende - jetzt) / MINUTE, jetzt);

/**
 * Alles, was der Kochmodus gerade zeigt; null ohne Schritte. Ändert nichts. Die Knöpfe nennen in `art` ihre Handlung:
 * `starten` und `weiter` → weiter(), `wieder` → zurAktuellen(), `schonWeiter`, `fertig` → fertigGekocht().
 */
export function kochBild(r, bausteine, jetzt = Date.now()) {
  const k = lies(r, bausteine, jetzt);
  const { schritte, s } = k;
  if (!schritte.length) return null;
  const voraus = vorausVon(k);
  const folge = folgeListe(k, voraus);
  const nummerVon = (nr) => folge.find((e) => e.nr === nr)?.nummer ?? null;
  const schritt = mitNr(schritte, gezeigt(s));
  const rueck = s.ansicht ? null : rueckkehr(k);
  const karte = schritt && schrittBild(k, schritt, rueck);
  const pause = schritt ? null : pausenBild(k);
  // Beim Nachsehen ist der Schritt längst gezählt: Balken und Zähler bleiben beim Fortschritt.
  const nummer = schritt && !karte.nachsehen ? nummerVon(schritt.nr) : null;
  const gesamt = schritte.length;
  const erledigt = s.fertig.length;
  const stand = `${erledigt} von ${gesamt} erledigt`;
  const haupt = hauptKnopf(k, schritt, nummerVon(s.jetzt), pause, karte?.timer);
  const neben = nebenAktionen(k, schritt, karte?.timer, rueck);
  const { leisten, kapseln } = timerBild(k, schritt, pause);
  return {
    art: schritt ? 'schritt' : 'pause', aktuell: !s.ansicht, karte, pause,
    zaehler: nummer ? `Schritt ${nummer} von ${gesamt}` : karte ? `Nachsehen · ${stand}` : stand, nummer, gesamt, erledigt,
    haupt, neben, zurueck: zurPause(k) || letzteStelle(s) >= 0, leisten, kapseln,
    rest: restVon(voraus, jetzt), danach: danachBild(k, voraus), folge, ablauf: ablaufBlatt(k, folge),
    von: s.von ?? null, merke: s.merke ?? null,
    // Ändert sich dieser Text, nehmen die Knöpfe eine Sekunde lang keinen Tipp an.
    kennung: [gezeigt(s), karte?.timer?.zustand, haupt.art, neben.map((x) => x.art), leisten.map((t) => t.id + t.tonAus), kapseln.map((t) => t.id)].join('|')
  };
}

/** Die gezeigte Karte dieses Kochens in Worten, wie sie im Kochmodus heißt: „Schritt 4", „Pause" oder „Nachsehen". */
export function stelleText(r, bausteine, jetzt = Date.now()) {
  const bild = kochBild(r, bausteine, jetzt);
  if (bild?.pause) return 'Pause';
  return bild?.karte.nachsehen ? 'Nachsehen' : `Schritt ${bild?.nummer ?? 1}`;
}

/** Für das Bereitstellen: wie lange die Folge der gewählten Teile dauert ({ minuten, fertigUm }); null ohne Schritte. */
export function folgeDauer(r, bausteine, jetzt = Date.now()) {
  const k = lies(r, bausteine, jetzt);
  return k.schritte.length ? restVon(vorausVon(k), jetzt) : null;
}
