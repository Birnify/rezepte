// Der Portionsregler auf der Rezeptseite und im Termin-Blatt: was er zeigt, wann er gesperrt ist, und welcher Satz darunter steht.
// Die Zahl selbst steht in `z.portionen` (rezepte.js); wann sie wieder die des Rezepts wird, sagt `gibPortionenFrei` (lebenslauf.js).
import { tagDatum, kurz, portionenZahl, portionenText, summeText, aufzaehlung } from '../helfer.js';
import { z } from './stand.js';
import { rezept, portionen, naechstePortionen, passendeZahl, ansatzHinweis, setzePortionen } from './rezepte.js';
import { topfHinweis } from './topf.js';
import { abgelaufen } from './timer.js';
import { aktiverVorgang, gleicherTermin, liegtGeblieben, wartet, wartenderTeil } from './lebenslauf.js';
import { gaengeVon, hauptGleich, istHauptspeise, legungAus, zaehltMit } from './menue.js';
export { zaehltMit };

/** Beim Kochen und solange danach noch der Timer eines Teils läuft, bleiben die Mengen, wie sie sind: warum der Regler gesperrt ist, sonst null. */
export function portionenSperre(r, jetzt = Date.now()) {
  const aktiv = aktiverVorgang(r);
  if (!aktiv) {
    const wartend = r.bausteine.find((b) => wartet(r, b) && !abgelaufen(wartenderTeil(r, b).timer, jetzt));
    return wartend ? `${wartend.name} wartet noch. Die Menge lässt sich danach wieder ändern.` : null;
  }
  return `${liegtGeblieben(aktiv.id, jetzt) ? 'Ein begonnenes Kochen ist noch offen' : 'Wird gerade gekocht'}. Die Menge lässt sich danach wieder ändern.`;
}

/**
 * { zahl, weniger, mehr, saetze } für die Zahl `n`; `weniger` und `mehr` sind die nächsten Zahlen oder null, wenn es dort nicht
 * weitergeht. `mitTermin`: dazu der Satz, dass die Zahl auch für den Termin gilt.
 */
export function portionenWahl(r, { n: gewuenscht = portionen(r), mitTermin = false } = {}) {
  const n = passendeZahl(r, gewuenscht);
  const sperre = portionenSperre(r);
  const zu = (richtung) => { const x = naechstePortionen(r, richtung, n); return sperre || x === n ? null : x; };
  const datum = mitTermin && z.plan.find((e) => e.rezept === r.id)?.datum;
  const saetze = sperre ? [sperre] : [ansatzHinweis(r, n), topfHinweis(r, n), datum && `Gilt auch für den Termin am ${tagDatum(datum)}`];
  return { zahl: n, weniger: zu(-1), mehr: zu(1), saetze: saetze.filter(Boolean) };
}

/** Die Zahl, auf die alle diese Gerichte gestellt sind, sonst null. Es zählt, was dasteht: 1,9 heißt „2". */
export function gemeinsameZahl(gerichte) {
  const groesste = Math.max(...gerichte.map((r) => portionen(r)));
  return gerichte.length && gerichte.every((r) => portionenZahl(portionen(r)) === portionenZahl(groesste)) ? groesste : null;
}

/**
 * „Für wie viele?" am Termin eines Menüs: { zahl, zahlen, weniger, mehr, saetze } für die Zahl `n` (null: noch nicht gedreht). Stehen
 * die Gerichte verschieden, ist `zahl` null, `zahlen` nennt sie („6 · 6 · 2"), und der erste Tipp gleicht an die größte an. Gesetzt
 * wird mit `setzeTermin(…, zahl)`. Je Gericht, für das der Topf seines Rezepts nicht reicht, sagt es ein Satz.
 */
export function menuePortionen(menue, n = null) {
  const gerichte = menue.gerichte.filter(zaehltMit);
  const zahlen = gerichte.map((r) => portionen(r));
  const groesste = Math.max(...zahlen);
  const einig = gemeinsameZahl(gerichte) != null;
  // Gedreht wird möglichst an einem mit ganzer Grundmenge.
  const frei = gerichte.filter((r) => !portionenSperre(r)).sort((a, b) => Number.isInteger(b.portionen) - Number.isInteger(a.portionen));
  const toepfe = (n) => frei.map((r) => [r, topfHinweis(r, n ?? portionen(r))]).filter(([, satz]) => satz).map(([r, satz]) => `${kurz(r)}: ${satz}`);
  const saetze = gerichte.filter((r) => !frei.includes(r)).map((r) => `${kurz(r)}: ${portionenSperre(r)}`);
  if (!frei.length) return { zahl: einig ? groesste : null, zahlen, weniger: null, mehr: null, saetze };
  if (n == null && !einig) return { zahl: null, zahlen, weniger: groesste, mehr: groesste, saetze: [...toepfe(), ...saetze] };
  const { zahl, weniger, mehr } = portionenWahl(frei[0], { n: n ?? groesste });
  return { zahl, zahlen, weniger, mehr, saetze: [ansatzHinweis(frei[0], zahl), ...toepfe(zahl), ...saetze].filter(Boolean) };
}

// ---------- Mehrere Hauptspeisen an einem Termin ----------
//
// Kommen sie gleichzeitig (zusammen oder zur Wahl), hat jede ihre eigene Zahl, und alles andere richtet sich nach der Summe: 4 + 2 = 6. Kommen sie
// nacheinander, essen alle alles: eine Zahl. Gespeichert ist immer die fertige Zahl je Gericht (`z.portionen`); Einkauf, Bereitstellen, Kochen und
// Topf müssen davon nichts wissen. Deshalb rechnet `haltTische` nach jeder Änderung am Plan nach.

/** Die Tische im Plan: Termin → { gerichte, haupt, gleich, summe }; `gleich`: siehe `hauptGleich`, null bei weniger als zwei Hauptspeisen. */
function tische() {
  const da = z.plan.filter((e) => e.datum && rezept(e.rezept));
  return new Map(da.filter((e, i) => da.findIndex((x) => gleicherTermin(x, e)) === i).map((e) => {
    const gerichte = da.filter((x) => gleicherTermin(x, e)).map((x) => rezept(x.rezept));
    const { ordnung = null, gleich = null } = legungAus(da, e);
    const haupt = gerichte.filter(istHauptspeise);
    return [`${e.datum} ${e.zeit}`, { gerichte, haupt, gleich: hauptGleich(gaengeVon(gerichte, ordnung, gleich)), summe: haupt.reduce((n, r) => n + portionen(r), 0) }];
  }));
}

/**
 * Für wie viele jedes Gericht eines Tischs gekocht wird: { je: Gericht → Zahl, eine, summe }. Gleichzeitig: jede Hauptspeise ihre (`zahlen`, sonst `zahl`,
 * sonst wie bisher), die anderen die Summe. Nacheinander: alle `zahl`, ohne sie die größte der Hauptspeisen, auch eine erst im Blatt gestellte (`eine`). Backen zählt nicht mit.
 */
export function tischZahlen(gerichte, gleich, { zahl = null, zahlen = {} } = {}) {
  const haupt = gerichte.filter(istHauptspeise);
  const gaeste = gerichte.filter(zaehltMit);
  if (!gleich) {
    const eine = zahl ?? Math.max(...haupt.map((r) => (portionenSperre(r) ? null : zahlen[r.id]) ?? portionen(r)));
    return { je: new Map(gaeste.map((r) => [r, eine])), eine, summe: null };
  }
  const eigene = new Map(haupt.map((r) => [r, portionenSperre(r) ? portionen(r) : passendeZahl(r, zahlen[r.id] ?? zahl ?? portionen(r))]));
  const summe = [...eigene.values()].reduce((n, x) => n + x, 0);
  return { je: new Map(gaeste.map((r) => [r, eigene.get(r) ?? summe])), eine: null, summe };
}

/** Kamen die Hauptspeisen dieses Menüs im Plan bisher gleichzeitig? Dann gibt es für „nacheinander" noch keine gemeinsame Zahl. */
export function warGleich({ datum, zeit, gerichte }, vorher = tische()) {
  const da = vorher.get(`${datum} ${zeit}`);
  // Ein leerer Termin: Vielleicht ist das ganze Menü hierher gezogen.
  if (da) return da.gleich === true;
  return [...vorher.values()].some((t) => t.gleich && t.haupt.every((r) => gerichte.includes(r)));
}

/**
 * `tun` ändert den Plan oder eine Portionszahl. Danach stimmen die Zahlen an jedem Tisch wieder, an dem sich etwas geändert hat: gleichzeitig die der
 * Beilagen, Soßen, Vorspeisen und Desserts mit der Summe, und wo es ab jetzt nacheinander geht, gibt es wieder eine. Was gerade gekocht wird, bleibt.
 * Liefert { ergebnis, geaendert: die Gerichte mit neuer Zahl }.
 */
export function haltTische(tun) {
  const vorher = tische();
  const ergebnis = tun();
  const geaendert = [];
  for (const [termin, t] of tische()) {
    const [datum, zeit] = termin.split(' ');
    const alt = vorher.get(termin);
    const wer = (x) => x.gerichte.map((r) => r.id).join();
    if (!t.haupt.length || t.gerichte.length < 2 || (alt && alt.gleich === t.gleich && alt.summe === t.summe && wer(alt) === wer(t))) continue;
    if (!t.gleich && !warGleich({ datum, zeit, gerichte: t.gerichte }, vorher)) continue;
    for (const [r, n] of tischZahlen(t.gerichte, !!t.gleich).je) {
      if (portionen(r) === passendeZahl(r, n) || portionenSperre(r)) continue;
      setzePortionen(r, n);
      geaendert.push(r);
    }
  }
  return { ergebnis, geaendert };
}

/** „Kartoffelsalat jetzt für 6 Portionen", bei verschiedenen Zahlen je eine; leer ohne. */
export function mengenSatz(gerichte) {
  const zahlen = [...new Set(gerichte.map((r) => portionen(r)))];
  return zahlen.map((n) => `${aufzaehlung(gerichte.filter((r) => portionen(r) === n).map(kurz))} jetzt für ${portionenText(n)}`).join(', ');
}

/** Gleichzeitig, „Für wie viele?" je Hauptspeise: { zeilen: [{ r, zahl, weniger, mehr, saetze }], saetze }; `saetze`: für wie viele alles andere gekocht wird. */
export function hauptPortionen(menue, wunsch = {}) {
  const { je, summe } = tischZahlen(menue.gerichte, true, wunsch);
  const zeilen = menue.gerichte.filter(istHauptspeise).map((r) => ({ r, ...portionenWahl(r, { n: je.get(r) }) }));
  const andere = [...je.keys()].filter((r) => !istHauptspeise(r));
  const [fest, frei] = [true, false].map((x) => andere.filter((r) => !!portionenSperre(r) === x));
  const saetze = [
    frei.length && `${aufzaehlung(frei.map(kurz))}: für ${portionenText(summe)} (${zeilen.map((x) => portionenZahl(x.zahl)).join(' + ')})`,
    ...frei.map((r) => [r, topfHinweis(r, summe)]).filter(([, satz]) => satz).map(([r, satz]) => `${kurz(r)}: ${satz}`),
    ...fest.map((r) => `${kurz(r)}: ${portionenSperre(r)}`)
  ].filter(Boolean);
  return { zeilen, saetze };
}

/** „6 Portionen" für ein Menü, bei gleichzeitigen Hauptspeisen je eine: „4 + 2 Portionen"; leer, wenn sich die Gerichte nicht einig sind. */
export function menueZahlText(menue) {
  const haupt = menue.gerichte.filter(istHauptspeise);
  if (haupt.length > 1 && tische().get(`${menue.datum} ${menue.zeit}`)?.gleich) {
    const { je } = tischZahlen(menue.gerichte, true);
    return [...je].every(([r, n]) => portionenSperre(r) || portionen(r) === passendeZahl(r, n)) ? summeText(haupt.map((r) => portionen(r))) : '';
  }
  const { zahl } = menuePortionen(menue);
  return zahl == null ? '' : portionenText(zahl);
}

/** Ein Tipp auf − oder +; ändert nichts, solange gekocht wird. */
export function stellePortionen(r, richtung) {
  const { weniger, mehr } = portionenWahl(r);
  const neu = richtung < 0 ? weniger : mehr;
  if (neu != null) haltTische(() => setzePortionen(r, neu));
}
