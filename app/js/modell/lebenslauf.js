// Der Lebenslauf eines Kochvorgangs (konzept-verbesserung.md 2.1 bis 2.5), soweit ihn der Stand allein sagt:
//
//   begonnen         ein Schritt ist getan oder ein Timer gestartet; nur geöffnet zählt nicht
//   läuft, ruht      sagt `vorgangsZustand` in laufend.js, denn dafür braucht es die Kochfolge
//   liegen geblieben 24 Stunden keine Handlung und kein laufender Timer; fortsetzen lässt er sich weiter
//   verfallen        nach 7 Tagen: Er wird beim nächsten Start verworfen
//   fertig, verworfen  der Eintrag in `z.kochen` ist weg (abschluss.js)
//
// Jedes Gericht hat höchstens einen Kochvorgang. Ein wartender Teil gehört zu keinem mehr: Seine Schritte sind getan, nur
// sein letzter Timer läuft noch oder ist abgelaufen und wartet auf „Erledigt". Am Timer steht dann `vorgang: null`.
import { z, speichern } from './stand.js';
import { rezept, erledigt } from './rezepte.js';
import { teilKey, ausKey, vorgaengeVon, istBegonnen, setzeTeile } from './vorgang.js';
import { timerOrt, istLose, amEnde } from './timer.js';

const STUNDE = 3600000;
const LIEGEN_GEBLIEBEN = 24 * STUNDE;
const VERFALLEN = 7 * LIEGEN_GEBLIEBEN;

export const timerVon = (id) => z.timer.filter((t) => t.vorgang === id);
/** Hat das Kochen wirklich angefangen? */
export const hatBegonnen = (id) => istBegonnen(z.kochen[id]) || timerVon(id).length > 0;

/** Wann zuletzt etwas geschah: eine Handlung oder das Ende eines Timers. */
export const zuletzt = (id) => Math.max(z.kochen[id].um ?? z.kochen[id].begonnen ?? 0, ...timerVon(id).map((t) => t.ende));
export const liegtGeblieben = (id, jetzt = Date.now()) => jetzt - zuletzt(id) >= LIEGEN_GEBLIEBEN;

/** Der begonnene Vorgang eines Gerichts, in dem noch etwas offen ist ({ id, s, bausteine }), auch ein liegen gebliebener; sonst null. */
export const aktiverVorgang = (r) => vorgaengeVon(r)
  .find(({ id, s, bausteine }) => !s.nurTimer && hatBegonnen(id) && bausteine.some((b) => !erledigt(r, b))) || null;

/** Die Teile eines Vorgangs, an denen schon etwas getan ist, als Menge von „rezept/teil". */
export function begonneneTeile(id) {
  const teil = (key) => { const { rid, bid } = ausKey(key); return `${rid}/${bid}`; };
  return new Set([...z.kochen[id].fertig, ...timerVon(id).map((t) => t.id)].map(teil));
}

/** Ein Gericht verlässt den Plan: Was von seinem Kochen noch nicht begonnen ist, entfällt. Speichert nicht. */
export function nurBegonnenes(r) {
  for (const { id, bausteine } of vorgaengeVon(r)) {
    const teile = begonneneTeile(id);
    if (hatBegonnen(id)) setzeTeile(id, r, bausteine.filter((b) => teile.has(teilKey(r, b))));
    else delete z.kochen[id];
  }
}

// ---------- wartende Teile ----------

const loseTimer = (r, b) => z.timer.filter((t) => istLose(t) && timerOrt(t).b === b).sort((x, y) => y.ende - x.ende);

/**
 * Hat der Teil noch einen Timer ohne Kochvorgang? { timer, alle, schritt, fertig }, sonst null; bei mehreren zählt, was zuletzt
 * endet. `fertig`: Mit „Erledigt" ist der Teil getan. Nur Timer aus früheren Fassungen können mitten im Teil übrig sein.
 */
export function wartenderTeil(r, b) {
  const alle = loseTimer(r, b);
  if (!alle.length) return null;
  const [timer] = alle;
  return { timer, alle, schritt: timerOrt(timer).schritt, fertig: alle.every(amEnde) };
}
/** Nie zum Kochen vorgewählt, nicht überfällig, keine offene Vorbereitung. */
export const wartet = (r, b) => !erledigt(r, b) && !!wartenderTeil(r, b)?.fertig;

// ---------- aufräumen ----------

const ordneZu = (von, nach) => { for (const t of timerVon(von)) t.vorgang = nach; };

/** Zwei Kochvorgänge eines Gerichts aus einer früheren Fassung zu einem machen; bei gleichen Teilen gilt der jüngere. */
function fuehreZusammen(r, [erster, ...weitere]) {
  const s = z.kochen[erster.id];
  for (const { id, s: alt } of weitere) {
    const dazu = alt.teile.filter((t) => !s.teile.includes(t));
    const { fertig } = s;
    setzeTeile(erster.id, r, r.bausteine.filter((b) => s.teile.includes(teilKey(r, b)) || dazu.includes(teilKey(r, b))));
    s.fertig = [...alt.fertig.filter((key) => dazu.some((t) => key.startsWith(`${t}/`))), ...fertig];
    ordneZu(id, erster.id);
    delete z.kochen[id];
  }
}

/**
 * Den Kochstand in Ordnung bringen, beim Start und wenn die App wieder zu sehen ist: Verfallenes verwerfen, Stände früherer
 * Fassungen auf „ein Vorgang je Gericht" und „wartender Teil" bringen. Liefert, ob sich etwas geändert hat.
 */
export function ordneKochstand(jetzt = Date.now()) {
  const vorher = JSON.stringify([z.kochen, z.timer]);
  for (const id of Object.keys(z.kochen)) {
    if (jetzt - zuletzt(id) < VERFALLEN) continue;
    const eigene = timerVon(id);
    z.timer = z.timer.filter((t) => !eigene.includes(t));
    delete z.kochen[id];
  }
  z.timer = z.timer.filter((t) => !istLose(t) || jetzt - t.ende < VERFALLEN);
  for (const rid of new Set(Object.values(z.kochen).map((s) => s.anlass.rezept))) {
    const r = rezept(rid);
    if (!r) continue;
    const alle = vorgaengeVon(r);
    // Nur angelegt, um einen übrigen Timer zu zeigen: Dafür gibt es jetzt den wartenden Teil.
    for (const { id } of alle.filter(({ s }) => s.nurTimer)) delete z.kochen[id];
    const frisch = alle.filter(({ id }) => z.kochen[id] && hatBegonnen(id) && !liegtGeblieben(id, jetzt));
    if (frisch.length > 1) fuehreZusammen(r, frisch);
  }
  for (const t of z.timer) if (istLose(t) && t.vorgang != null && amEnde(t)) t.vorgang = null;
  if (JSON.stringify([z.kochen, z.timer]) === vorher) return false;
  speichern();
  return true;
}

