// Wie ein Kochvorgang, ein wartender Teil und ein Timer enden: „Fertig", „Erledigt", „Verwerfen" und der Haken im Plan.
// Jede Handlung liefert { text, rueckgaengig, … }: die Meldung (null: nichts zu sagen) und den Rückweg (`mitRuecknahme`).
import { anzahl, dauer, kurz } from '../helfer.js';
import { z, speichern } from './stand.js';
import { baustein, erledigt, gerichtVon, hakeAb } from './rezepte.js';
import { planEintrag, geplant, ausDemPlan } from './plan.js';
import { vorgang, vorgangFuer } from './vorgang.js';
import { timerVon, hatBegonnen, nimmHeraus, wartenderTeil, raeumePortionen } from './lebenslauf.js';
import { merkeGekocht } from './vonmir.js';
import { mitRuecknahme } from './ruecknahme.js';
import { abschlussStand, timerBeenden, schonFertig, entferneTimer, mitOfen, LAENGER } from './kochfolge.js';
import { fertigWort } from './kochfuss.js';
import { istFrei } from './kochteil.js';
import { istPausenTimer, timerOrt, timerTeil, findeTimer, abgelaufen, stelleStill, verlaengereTimer, beendeTimer, zaehleTimer } from './timer.js';

const beende = (timer) => { z.timer = z.timer.filter((t) => !timer.includes(t)); };

/** Die Teile `fertige` sind fertig geworden. Ist damit alles erledigt, verlässt das Gericht den Plan, und es bleibt kein Kochvorgang von ihm übrig. */
function schliesseAb(r, fertige, jetzt) {
  const ganz = verlaesstPlan(r);
  merkeGekocht(r, fertige, ganz, jetzt); // braucht den Termin
  if (ganz) ausDemPlan(r.id, { gekocht: true });
  return ganz;
}
function verlaesstPlan(r) {
  const teile = planEintrag(r) ? geplant(r) : [];
  if (!teile.length || !teile.every((b) => erledigt(r, b))) return false;
  nimmHeraus(r);
  return true;
}

/** `gegangen`: beim Menü die Gerichte, die fertig sind, während andere noch im Plan bleiben. */
function abschlussText({ neu: alle, wartend, ruhend, ausDemPlan: weg, gegangen }, jetzt) {
  if (weg) return 'Gekocht · aus dem Plan genommen';
  const saetze = gegangen.length ? [`${gegangen.map(kurz).join(' und ')} gekocht`] : [];
  const neu = alle.filter((b) => !gegangen.some((r) => r.bausteine.includes(b)));
  if (neu.length) saetze.push(`${neu.length === 1 ? neu[0].name : anzahl(neu.length, 'Teil', 'Teile')} erledigt`);
  if (ruhend.length) saetze.push(ruhend.length === 1 ? `${ruhend[0].name} ruht` : `${ruhend.length} Teile ruhen`);
  const laufend = wartend.filter((w) => !w.ohne);
  if (laufend.length > 1) saetze.push(`${laufend.length} Teile warten noch`);
  for (const { b, ende } of laufend.length === 1 ? laufend : []) {
    saetze.push(ende > jetzt ? `${b.name} wartet noch ${dauer(Math.ceil((ende - jetzt) / 60000))}` : `${b.name} abgelaufen`);
  }
  return saetze.join(' · ') || null;
}

/**
 * „Fertig": Der Vorgang endet, das Bereitstellen wird geleert. Teile, deren Schritte getan sind, werden abgehakt, wenn das
 * Gericht im Plan ist, und ihre Timer enden. Läuft am Ende eines Teils noch eine Wartezeit, wird er ein wartender Teil: Er
 * bleibt offen, sein Timer läuft ohne Vorgang weiter. Ruht ein Teil ohne Timer und hat noch Schritte, bleibt der Vorgang: Er lässt sich
 * später weiterkochen. Beim Menü gilt das je Gericht. Liefert dazu `anzahl` (neu abgehakt) und `ausDemPlan`.
 */
export function fertigGekocht(r, bausteine, jetzt = Date.now()) {
  const id = vorgangFuer(r, bausteine);
  const gerichte = r.gerichte ?? [r];
  const stand = abschlussStand(r, bausteine, jetzt);
  const { ergebnis, rueckgaengig } = mitRuecknahme(() => mitOfen(() => {
    const eigene = id ? timerVon(id) : [];
    // Der Timer eines Teils, den es im Rezept nicht mehr gibt, läuft unter dem Namen des Gerichts weiter.
    const bleiben = eigene.filter((t) => stand.wartend.some((w) => w.timer.includes(t.id)) || (!timerOrt(t).b && !abgelaufen(t, jetzt)))
      // Ohne Timer und ohne Plan erinnerte nichts mehr an den Teil; er stünde nur beim nächsten Bereitstellen im Weg.
      .filter((t) => stand.offen.length || !t.ohne || !timerOrt(t).r || planEintrag(timerOrt(t).r));
    if (!stand.offen.length) {
      beende(eigene.filter((t) => !bleiben.includes(t)));
      bleiben.forEach((t) => { t.vorgang = null; });
      if (id) delete z.kochen[id];
      for (const x of gerichte) delete z.bereit[x.id];
    }
    const neu = stand.fertig.filter((b) => planEintrag(gerichtVon(r, b)) && !erledigt(r, b));
    neu.forEach((b) => hakeAb(gerichtVon(r, b), b.id, true));
    const gegangen = gerichte.filter((x) => schliesseAb(x, stand.fertig.filter((b) => x.bausteine.includes(b)), jetzt));
    raeumePortionen();
    speichern();
    return { neu, gegangen, ausDemPlan: gegangen.length === gerichte.length };
  }, jetzt, () => stand.zuletzt));
  const wartend = stand.wartend.map(({ b }) => ({ b, timer: wartenderTeil(gerichtVon(r, b), b)?.timer })).map(({ b, timer }) => ({ b, ende: timer?.ende ?? 0, ohne: stand.offen.length > 0 || !timer || !!timer.ohne }));
  return { anzahl: ergebnis.neu.length, ausDemPlan: ergebnis.ausDemPlan, text: abschlussText({ ...ergebnis, wartend, ruhend: stand.ruhend }, jetzt), rueckgaengig };
}

const WOHIN = { Kühlschrank: 'in den Kühlschrank', Tiefkühler: 'in den Tiefkühler', Zimmertemperatur: 'bei Zimmertemperatur aufbewahren' };

/**
 * „Erledigt" am wartenden Teil: Sein Timer endet, und im Plan ist der Teil abgehakt. Ist der Timer mitten im Teil übrig
 * geblieben (aus einer früheren Fassung), endet nur er. null, wenn der Teil nicht mehr wartet.
 */
export function erledigeWartenden(r, b, jetzt = Date.now()) {
  const w = wartenderTeil(r, b);
  if (!w) return null;
  const { ergebnis: weg, rueckgaengig } = mitRuecknahme(() => mitOfen(() => {
    beende(w.alle);
    if (w.fertig && planEintrag(r)) hakeAb(r, b.id, true);
    const verlassen = w.fertig && schliesseAb(r, [b], jetzt);
    raeumePortionen();
    speichern();
    return verlassen;
  }, jetzt));
  const wohin = weg ? 'aus dem Plan genommen' : WOHIN[b.vorab?.lagerung];
  const text = w.fertig ? [`${b.name} erledigt`, wohin].filter(Boolean).join(' · ') : `Timer ${b.name} beendet`;
  return { text, ausDemPlan: weg, rueckgaengig };
}

/** „Noch nicht fertig · 5 Min. länger" am wartenden Teil: Er wartet ab jetzt weiter und läutet dann wieder. */
export function verlaengereWartenden(r, b, jetzt = Date.now()) {
  const w = wartenderTeil(r, b);
  if (!w) return;
  w.alle.filter((t) => t !== w.timer && abgelaufen(t, jetzt)).forEach((t) => stelleStill(t.id));
  verlaengereTimer(w.timer.id, LAENGER, jetzt);
}

/**
 * „Timer beenden" im Blatt „Läuft gerade". Im Kochvorgang ist ein Warteschritt danach wieder offen, wie auf seiner Karte.
 * null, wenn es den Timer nicht mehr gibt.
 */
export function beendeEinzeln(id, jetzt = Date.now()) {
  const timer = findeTimer(id);
  if (!timer) return null;
  const { rueckgaengig } = mitRuecknahme(() => {
    const v = vorgang(timer.vorgang);
    const eigener = v?.bausteine.includes(timerOrt(timer).b) && timerBeenden(v.r, v.bausteine, id, jetzt);
    if (!eigener) { beendeTimer(id); raeumePortionen(); speichern(); return; }
    delete z.kochen[v.id].ruecknahme; // zurück geht es über die Meldung, nicht auch noch auf der Karte
    speichern();
  });
  return { text: `Timer ${timerTeil(timer).name} beendet`, rueckgaengig };
}

/** „Ofen ist heiß", „Schon fertig" im Blatt „Läuft gerade": wie auf der Karte des Warteschritts. null, wenn er nicht (mehr) läuft. */
export function fertigEinzeln(id, jetzt = Date.now()) {
  const timer = findeTimer(id);
  const v = timer && vorgang(timer.vorgang);
  if (!v?.bausteine.includes(timerOrt(timer).b)) return null;
  const { ergebnis, rueckgaengig } = mitRuecknahme(() => {
    if (!schonFertig(v.r, v.bausteine, id, jetzt)) return false;
    delete z.kochen[v.id].ruecknahme;
    speichern();
    return true;
  });
  return ergebnis ? { text: `${timerTeil(timer).name}: ${fertigWort(timerOrt(timer).schritt)}`, rueckgaengig } : null;
}

/** Eine Wartezeit gilt mit dem Wegwischen als vorbei; wo man dabeibleibt, verschwindet nur der Timer. */
function wegText(timer) {
  const { schritt } = timerOrt(timer);
  const { name } = timerTeil(timer);
  if (!schritt || istPausenTimer(timer) || !istFrei(schritt)) return `Timer ${name} entfernt`;
  return { 'Ofen ist heiß': 'Ofen gilt als heiß', 'Wasser kocht': 'Wasser gilt als kochend' }[fertigWort(schritt)] ?? `${name} gilt als fertig`;
}

/**
 * Einen Timer wegwischen, ob er läuft, läutet oder stumm abgelaufen ist: „Damit bin ich fertig." Anders als bei „Timer beenden" gilt seine
 * Wartezeit als vorbei: Kein Schritt geht wieder auf, und die gezeigte Karte bleibt. Ein wartender Teil ohne Kochvorgang ist damit erledigt.
 * null, wenn es den Timer nicht mehr gibt.
 */
export function nimmTimerWeg(id, jetzt = Date.now()) {
  const timer = findeTimer(id);
  if (!timer) return null;
  const text = wegText(timer);
  const { r, b } = timerOrt(timer);
  const v = vorgang(timer.vorgang);
  if (v) {
    const { rueckgaengig } = mitRuecknahme(() => { entferneTimer(v.id, timer, jetzt); raeumePortionen(); speichern(); });
    return { text, rueckgaengig };
  }
  const w = b && wartenderTeil(r, b);
  if (w?.fertig && w.alle.length === 1) return erledigeWartenden(r, b, jetzt);
  const { rueckgaengig } = mitRuecknahme(() => mitOfen(() => { beendeTimer(id); raeumePortionen(); speichern(); }, jetzt));
  return { text, rueckgaengig };
}

/** Der Haken an einem Teil im Plan. Ein erledigter Teil hat keinen Timer mehr; nur dann gibt es etwas zu sagen. */
export function setzeHaken(r, bid, an, jetzt = Date.now()) {
  const { ergebnis: beendet, rueckgaengig } = mitRuecknahme(() => mitOfen(() => {
    const timer = an ? z.timer.filter((t) => timerOrt(t).b === baustein(r, bid)) : [];
    beende(timer);
    hakeAb(r, bid, an);
    return zaehleTimer(timer) > 0;
  }, jetzt));
  return { text: beendet ? `Timer ${baustein(r, bid).name} beendet` : null, rueckgaengig };
}

/** Der Plan ist auf einem anderen Gerät: Hier enden alle Kochvorgänge und Timer, Plan und Haken bleiben. */
export function beendeAlles() {
  const vorgaenge = Object.keys(z.kochen).filter(hatBegonnen).length;
  const timer = zaehleTimer(z.timer);
  const { rueckgaengig } = mitRuecknahme(() => {
    z.kochen = {};
    z.timer = [];
    raeumePortionen();
    speichern();
  });
  const was = [vorgaenge && anzahl(vorgaenge, 'Kochvorgang', 'Kochvorgänge'), timer && `${timer} Timer`].filter(Boolean).join(' und ');
  return { text: `Hier beendet: ${was}`, rueckgaengig };
}

/** Den Vorgang samt seinen Timern wegwerfen; null, wenn es ihn nicht gibt. */
export function verwirf(id, jetzt = Date.now()) {
  if (!z.kochen[id]) return null;
  const { ergebnis: n, rueckgaengig } = mitRuecknahme(() => mitOfen(() => {
    const timer = timerVon(id);
    beende(timer);
    delete z.kochen[id];
    raeumePortionen();
    speichern();
    return zaehleTimer(timer);
  }, jetzt));
  return { text: n ? `Verworfen · ${n} Timer beendet` : 'Verworfen', rueckgaengig };
}
