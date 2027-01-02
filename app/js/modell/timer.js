// Mehrere Timer, als Endzeit gespeichert: Sie laufen über Ansichtswechsel und Neuladen weiter. Ein Timer heißt wie sein
// Schritt („rezept/teil/schritt") und nennt den Kochvorgang, aus dem er stammt. Ist der beendet, ist der Timer lose
// (`vorgang: null`, in älteren Ständen eine Kennung, die es nicht mehr gibt): Er gehört zu einem wartenden Teil (lebenslauf.js)
// und zählt für kein anderes Kochen.
// Eine Ausnahme heißt „rezept/teil/pause": Er läutet, wenn die Pause vor dem Anrichten dieses Teils um ist, und gehört zu keinem Schritt.
// Stellen und beenden darf ihn nur die Kochfolge (`ordnePausen`).
// `frueh`: Er ist nicht abgelaufen, sondern die Wartezeit war früher um („Schon fertig").
// `ohne`: „Ohne Timer weiter": Die Wartezeit zählt still mit, damit die Kochfolge mit ihr plant. Sie läutet nie, steht in keiner Uhr und hält den
// Bildschirm nicht an. Dazu steht immer `still`: Eine ältere Fassung, die `ohne` nicht kennt, zeigt höchstens eine Uhr.
// `still`: Es wird nicht mehr geläutet („Ton aus", oder die Karte des Teils ist erschienen).
import { kurz, anzahl, lesbar } from '../helfer.js';
import { z, speichern } from './stand.js';
import { rezept, baustein, gerichtVon } from './rezepte.js';
import { ausKey } from './vorgang.js';
import { timerName } from './sache.js';

/** Wohin ein Timer gehört: { r, b, schritt }; was es im Rezept nicht mehr gibt, ist undefined. */
export function timerOrt(t) {
  const { rid, bid, sid } = ausKey(t.id);
  const r = rezept(rid);
  const b = baustein(r, bid);
  return { r, b, schritt: b?.schritte.find((s) => s.id === sid) };
}
/**
 * Der Teil für die Anzeige. Sein `name` ist der des Timers (`timerName`: „Nudelwasser", „Jus"), nicht unbedingt der des Teils; den liefert `timerOrt`.
 * Gibt es den Teil nicht mehr, steht dort das Gericht, kennt diese Fassung auch das nicht, seine Kennung lesbar.
 */
export function timerTeil(t) {
  const { r, b, schritt } = timerOrt(t);
  const { rid, bid } = ausKey(t.id);
  // Es läutet zum Vorheizen: Unter dem Namen des Teils klänge es, als wäre er schon fertig.
  if (b && t.heizen) return { ...b, name: 'Ofen vorheizen' };
  if (b) return { ...b, name: timerName(r, b, schritt) };
  return { id: bid, name: r ? kurz(r) : lesbar(rid) || 'Timer' };
}

/** „Schon fertig" getippt, und das Kochen läuft noch: Der Timer bleibt nur für „5 Min. länger" da. Niemand muss mehr von ihm hören. */
const schonGesagt = (t) => !!t.frueh && !istLose(t);
/**
 * Alle Timer, von denen etwas zu sagen ist. Auch die eines Gerichts, das diese Fassung nicht kennt (übernommen von einem Gerät mit neuerer): Sie läuten,
 * stehen in jeder Zeile und enden nur von Hand. Lernt die App das Rezept kennen, sind sie wie alle anderen.
 */
export const timerListe = () => z.timer.filter((t) => !t.ohne && !schonGesagt(t));
export const findeTimer = (id) => z.timer.find((t) => t.id === id);
export const hatTimer = () => z.timer.some((t) => !t.ohne);
/** So viele davon sind richtige Timer: Nur die nennt eine Meldung „beendet". */
export const zaehleTimer = (timer) => timer.filter((t) => !t.ohne).length;

/** `schritt` aus `kochSchritte`, `vorgang`: seine Kennung. Ein übrig gebliebener Timer desselben Schritts endet. `ohne`: Die Wartezeit zählt nur still mit. */
export function starteTimer(schritt, vorgang, jetzt = Date.now(), ohne = false) {
  const ende = jetzt + Math.round(schritt.timer * 60) * 1000;
  z.timer = z.timer.filter((t) => t.id !== schritt.key);
  z.timer.push({ id: schritt.key, vorgang, ende, dauer: schritt.timer, ...(ohne && { ohne: true, still: true }) });
  if (!ohne) z.laeuten = { endlos: true };
  speichern();
}

export const pausenKey = (teil) => `${teil}/pause`;
export const istPausenTimer = (t) => t.id.endsWith('/pause');
/** Die Pause dieses Vorgangs läutet um `ende`, zum Anrichten oder (`heizen`) zum Vorheizen; null: Er wartet auf beides nicht mehr. Liefert, ob sich etwas geändert hat; speichert nicht. */
export function stellePausenTimer(vorgang, ziel, jetzt) {
  const da = z.timer.filter((t) => istPausenTimer(t) && t.vorgang === vorgang);
  const passt = ziel && da.length === 1 && da[0].id === pausenKey(ziel.teil) && da[0].ende === ziel.ende;
  // Um, ohne dass er gestellt war oder nachdem ihn jemand beendet hat: Er läutet nicht nachträglich.
  const neu = ziel && ziel.ende > jetzt;
  if (passt || (!da.length && !neu)) return false;
  z.timer = z.timer.filter((t) => !da.includes(t) && !(neu && t.id === pausenKey(ziel.teil)));
  if (neu) {
    z.timer.push({ id: pausenKey(ziel.teil), vorgang, ende: ziel.ende, dauer: Math.ceil((ziel.ende - jetzt) / 60000), ...(ziel.heizen && { heizen: true }) });
    z.laeuten = { endlos: true };
  }
  return true;
}

/** Einen beendeten Timer mit seiner alten Endzeit wieder aufnehmen; ein inzwischen neu gestarteter bleibt. */
export function setzeTimerZurueck(timer) {
  if (!timer || findeTimer(timer.id)) return;
  z.timer.push(timer);
  speichern();
}

/** Einen verlängerten Timer wieder so hinstellen, wie er war. */
export function stelleTimerHer(timer) {
  z.timer = [...z.timer.filter((t) => t.id !== timer.id), timer];
  speichern();
}

/** Liefert, wie man den Timer zurückholt. */
export function beendeTimer(id) {
  const weg = findeTimer(id);
  z.timer = z.timer.filter((t) => t.id !== id);
  speichern();
  return () => setzeTimerZurueck(weg);
}

/** Gehört der Timer zu keinem Kochvorgang (mehr)? */
export const istLose = (t) => t.vorgang == null || !Object.hasOwn(z.kochen, t.vorgang);
/** Endet mit diesem losen Timer sein Teil? Eine alte Kennung sagt es nicht; dann muss es der letzte Schritt sein. */
export function amEnde(t) {
  const { b, schritt } = timerOrt(t);
  return t.vorgang === null || (!!schritt && schritt === b.schritte.at(-1));
}

/** Stammt der Timer aus diesem Kochvorgang? */
export const gehoertZu = (t, vorgang) => vorgang != null && t.vorgang === vorgang;
const vomTeil = (t, r, b) => { const { rid, bid } = ausKey(t.id); return rid === gerichtVon(r, b).id && bid === b.id; };
export const timerDesTeils = (r, b, vorgang) => z.timer.filter((t) => gehoertZu(t, vorgang) && vomTeil(t, r, b));

/** Der Name einer Kapsel zum Vorlesen, auf Minuten genau: „Jus, noch 12 Minuten". */
export function kapselName(t, jetzt = Date.now()) {
  const { name } = timerTeil(t);
  const min = Math.ceil((t.ende - jetzt) / 60000);
  if (min <= 0) return `${name}, abgelaufen`;
  const h = Math.floor(min / 60);
  const worte = [h ? anzahl(h, 'Stunde', 'Stunden') : '', min % 60 ? anzahl(min % 60, 'Minute', 'Minuten') : ''];
  return `${name}, noch ${worte.filter(Boolean).join(' ')}`;
}

/** „Ton aus": Der Timer bleibt stehen, läutet aber nicht mehr. */
export function stelleStill(id) {
  const t = findeTimer(id);
  if (!t || t.still) return;
  t.still = true;
  speichern({ nebenbei: true });
}

/** „Ton aus" am Telefon: Alle abgelaufenen Timer verstummen zugleich, auch die anderer Gerichte. */
export function stelleAlleStill(jetzt = Date.now()) {
  const laut = z.timer.filter((t) => !t.still && abgelaufen(t, jetzt));
  if (!laut.length) return;
  laut.forEach((t) => { t.still = true; });
  speichern({ nebenbei: true });
}

/** Den Timer ab jetzt noch einmal `minuten` laufen lassen; danach läutet er wieder. */
export function verlaengereTimer(id, minuten, jetzt = Date.now()) {
  const t = findeTimer(id);
  if (!t) return;
  t.ende = jetzt + minuten * 60000;
  t.dauer = minuten;
  delete t.still;
  delete t.frueh;
  delete t.ohne;
  speichern();
}

/** „Schon fertig": Die Wartezeit ist jetzt um, und zu läuten gibt es nichts. `dauer` wird, was er gelaufen ist: Daraus folgt sein Beginn. */
export function lassAblaufen(id, jetzt = Date.now()) {
  const t = findeTimer(id);
  if (!t) return;
  if (t.dauer != null) t.dauer = Math.max(0, t.dauer - (t.ende - jetzt) / 60000);
  Object.assign(t, { ende: jetzt, still: true, frueh: true });
  speichern();
}

/** Beim Start: abgelaufene Timer aussortieren, deren Teil es im Rezept nicht mehr gibt. Kennt die App das Rezept nicht, bleiben sie. */
export function raeumeTimer(jetzt = Date.now()) {
  const da = z.timer.filter((t) => { const { r, b } = timerOrt(t); return !r || b || !abgelaufen(t, jetzt); });
  if (da.length === z.timer.length) return;
  z.timer = da;
  speichern();
}

const quittiert = (t, jetzt) => !!t.still && abgelaufen(t, jetzt);

/** Ein neues Kochen dieser Teile beginnt: Was ein beendetes an Timern hinterlassen hat und bemerkt ist, endet. */
export function raeumeVorgaenger(r, bausteine, jetzt = Date.now()) {
  const vorbei = (t) => !z.kochen[t.vorgang] && quittiert(t, jetzt) && bausteine.some((b) => vomTeil(t, r, b));
  if (!z.timer.some(vorbei)) return;
  z.timer = z.timer.filter((t) => !vorbei(t));
  speichern();
}

/** Gehört der lose Timer zu einem Teil, der noch auf „Erledigt" wartet? Dann endet er nie von selbst. Ohne Rezept kann das sein. */
export function wartetAufErledigt(t, haken = z.erledigt) {
  const { r, b } = timerOrt(t);
  return !istPausenTimer(t) && (!r || !!b && amEnde(t) && !haken[r.id]?.[b.id]);
}

/**
 * Beim Verlassen des Kochmodus: Abgelaufene Timer ohne laufendes Kochen enden, wenn sie bemerkt wurden. Der eines wartenden
 * Teils bleibt: Erst „Erledigt" sagt, dass der Teil getan ist.
 */
export function raeumeQuittierte(jetzt = Date.now()) {
  const bleibt = z.timer.filter((t) => !(quittiert(t, jetzt) && istLose(t) && !wartetAufErledigt(t)));
  if (bleibt.length === z.timer.length) return;
  z.timer = bleibt;
  speichern({ nebenbei: true });
}

export const restSekunden = (t, jetzt = Date.now()) => Math.max(0, Math.ceil((t.ende - jetzt) / 1000));
export const abgelaufen = (t, jetzt = Date.now()) => t.ende <= jetzt;
export const abgelaufeneIds = (jetzt = Date.now()) => timerListe().filter((t) => abgelaufen(t, jetzt)).map((t) => t.id);

const istLaut = (t, jetzt) => !t.still && abgelaufen(t, jetzt);
/** Läuft oder läutet ein Timer? Gilt auch, bevor die Rezepte geladen sind. */
export const timerAktiv = (jetzt = Date.now()) => z.timer.some((t) => !t.ohne && (!abgelaufen(t, jetzt) || istLaut(t, jetzt)));

/** Geläutet wird ohne Zeitgrenze. */
export const laeutet = (jetzt = Date.now()) => timerListe().some((t) => istLaut(t, jetzt));
/** Millisekunden von einem Läuten zum nächsten: in der ersten Minute nach einem Ablauf dicht, danach alle 10 s. */
export const laeutAbstand = (jetzt = Date.now()) => (timerListe().some((t) => istLaut(t, jetzt) && jetzt - t.ende < 60000) ? 2000 : 10000);

/** Früher endete das Läuten nach einer Minute. Was so verstummt ist, läutet nach der Umstellung nicht wieder los. Beim Start. */
export function stelleAlteStill(jetzt = Date.now()) {
  if (z.laeuten.endlos || !z.timer.length) return;
  for (const t of z.timer) if (istLaut(t, jetzt) && jetzt - t.ende >= 60000) t.still = true;
  z.laeuten = { endlos: true };
  speichern();
}

/** Bis zu dieser Dauer (Minuten) bleibt der Bildschirm für einen Timer an; für längere nennt die App eine Weckzeit. */
const WACHGRENZE = 6 * 60;
export const istLangeDauer = (minuten) => minuten > WACHGRENZE;
/** Ältere Stände nennen nicht immer eine Dauer; dann gilt die des Schritts. */
export const istLangerTimer = (t) => istLangeDauer(t.dauer ?? timerOrt(t).schritt?.timer ?? 0);

/**
 * Soll der Bildschirm an bleiben? `seite`: Die gezeigte Seite will es immer (Bereitstellen, Kochmodus, „Im Laden"). Sonst, solange ein Timer bis 6 Stunden läuft
 * oder irgendeiner läutet: Ginge der Bildschirm aus, verstummte er.
 */
export const sollWachBleiben = (seite, jetzt = Date.now()) => seite || laeutet(jetzt)
  || timerListe().some((t) => !abgelaufen(t, jetzt) && !istLangerTimer(t));

/** Ist der Ablauf eine Ansage wert? Ein längst abgelaufener, quittierter Timer (aus einer Sicherung) nicht. */
export const anzusagen = (t, jetzt = Date.now()) => !t.still || jetzt - t.ende < 60000;

/** 90 → „1:30", 3600 → „1:00:00". */
export function uhrText(s) {
  const h = Math.floor(s / 3600);
  const m = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  return `${h ? `${h}:` : ''}${m}:${String(s % 60).padStart(2, '0')}`;
}

const zweistellig = (n) => String(n).padStart(2, '0');

/** Unter einer Stunde „12:04", bis zehn Stunden „2:15 Std.", darüber „18 Std.": So passt die Zeit groß in jede Kapsel. */
function zeitText(s, runde) {
  if (s < 3600) return uhrText(s);
  if (s > 36000) return `${Math.round(s / 3600)} Std.`;
  const min = runde(s / 60);
  return `${Math.floor(min / 60)}:${zweistellig(min % 60)} Std.`;
}

/** Restzeit eines Timers; nach dem Ablauf die Zeit seitdem, „+1:12". */
export const ablageZeit = (t, jetzt = Date.now()) => (abgelaufen(t, jetzt)
  ? `+${zeitText(Math.floor((jetzt - t.ende) / 1000), Math.floor)}` : zeitText(restSekunden(t, jetzt), Math.ceil));
