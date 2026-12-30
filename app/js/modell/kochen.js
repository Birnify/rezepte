// Was gekocht wird, die Schritte dazu, Beginn und Rückweg eines Kochvorgangs. Die Reihenfolge bestimmt kochfolge.js, dort
// stehen auch die Felder des Vorgangs.
import { heute, isoTag, tagPlus, tagKurz, wochentag } from '../helfer.js';
import { adresse, istKochablauf, lies } from '../adressen.js';
import { z, speichern } from './stand.js';
import { erledigt, gerichtVon } from './rezepte.js';
import { teilKey, schrittKey, vorgang, vorgaengeVon, vorgangFuer, neueKennung, kennungsName, leererVorgang, setzeTeile } from './vorgang.js';
import { istGangKey } from './menue.js';
import { aktiverVorgang, begonneneTeile, gleicherTermin, halteHaupt, hatBegonnen, liegtGeblieben, menueVorgang, nimmHeraus, wartet, wartenderTeil } from './lebenslauf.js';
import { raeumeVorgaenger, abgelaufen } from './timer.js';
import { schrittSatz } from './schrittangaben.js';
import { geplant, terminFuer, tagVon, termin, menueVon } from './plan.js';

/** Was noch zu tun ist. Ein wartender Teil gehört nicht dazu: Seine Schritte sind getan. */
const offene = (r) => geplant(r).filter((b) => !erledigt(r, b) && !wartet(r, b));
/** Die Bausteine einer Liste („jus,teig", so in Adressen) in der Reihenfolge des Rezepts. */
const ausListe = (r, liste) => {
  const ids = new Set(liste.split(','));
  return r.bausteine.filter((b) => ids.has(b.id));
};

/** Heute fällige, offene Bausteine. Ohne Termin: alle offenen. */
export function faelligHeute(r) {
  const t = terminFuer(r);
  return offene(r).filter((b) => !t || tagVon(t, b) <= heute());
}

/** Was heute für dieses Rezept dran ist, wenn es das nächste geplante Essen ist; sonst nichts. */
export const heuteDran = (r) => (termin()?.rezept === r.id ? faelligHeute(r) : []);

/** Was heute für ein Menü (`menueVon`, plan.js) offen ist, über alle Gerichte; so an `kocheTeile(menue, …)`. */
export const menueFaellig = (menue) => menue.gerichte.flatMap(faelligHeute);

/**
 * Was gekocht wird: das begonnene Kochen samt den genannten Teilen (auch Abgehaktem), sonst die genannten oder das heute
 * Fällige. Beim begonnenen gilt, was der Koch gewählt hat, auch wenn der Plan für heute anderes vorsieht. Ein wartender Teil
 * gehört nie dazu. `ausgesucht`: Die Teile hat der Koch selbst bestimmt, nicht der Plan. `liste`: die genannten Teile. Was beim
 * Bereitstellen daraus wird, wenn heute nichts fällig ist oder das Gericht über Tage geht, sagt `bereitAuswahl` (bereit.js).
 */
export function kochAuswahl(r, liste) {
  const genannt = liste ? ausListe(r, liste) : [];
  const laufend = aktiverVorgang(r)?.bausteine || [];
  const ausgesucht = genannt.length + laufend.length > 0;
  const gewollt = ausgesucht ? r.bausteine.filter((b) => laufend.includes(b) || (genannt.includes(b) && !wartenderTeil(r, b))) : faelligHeute(r);
  return { bausteine: gewollt, genannt: genannt.length > 0, liste: genannt, ausgesucht };
}

/**
 * Die Schritte der gewählten Bausteine. `key` („rezept/teil/schritt") benennt einen Schritt, auch im gespeicherten Stand;
 * `waehrend` nennt ebenso den Warteschritt, `teil` seinen Teil. `nr` ist nur die Reihenfolge im Rezept und wird nie gespeichert.
 */
export function kochSchritte(r, bausteine) {
  const alle = r.bausteine.flatMap((b) => b.schritte.map((s) => ({
    ...s, b, teil: teilKey(r, b), key: schrittKey(r, b, s), waehrend: s.waehrend ? `${gerichtVon(r, b).id}/${s.waehrend}` : null
  })));
  alle.forEach((s, i) => { s.nr = i; });
  const teile = new Set(bausteine.map((b) => teilKey(r, b)));
  return alle.filter((s) => teile.has(s.teil));
}

/** Der Satz eines Schritts mit den Mengen für die eingestellten Portionen (fette Stellen in **…**). */
export const schrittText = (r, schritt) => schrittSatz(r, schritt.b, schritt);

/** `r`: ein Rezept oder ein Menü als Gericht (`alsGericht`). Gehört es zu einem Menü, wird es immer in dessen gemeinsamem Vorgang gekocht. */
const menueFuer = (r) => (r.gerichte ? r : menueVon(r));
/** Der gemeinsame Vorgang dieses Termins, in dem noch nichts getan ist: Die anderen Gerichte darin sind schon bereitgestellt. */
const geoeffnet = (menue) => vorgaengeVon(menue).find(({ s }) => s.anlass.art === 'menue' && gleicherTermin(s.anlass, menue))?.id ?? null;
/** Der Vorgang, in den Teile dieses Gerichts gehören: beim Menü der gemeinsame, sonst der eigene, wenn er begonnen ist; null ohne. */
function laufender(r, jetzt) {
  const menue = menueFuer(r);
  return menue ? menueVorgang(menue, r, jetzt) ?? geoeffnet(menue) : aktiverVorgang(r)?.id ?? null;
}
const eigeneTeile = (id, r) => vorgaengeVon(r).find((v) => v.id === id)?.bausteine ?? [];

/**
 * Der Vorgang für diese Teile; liefert die Kennung. Wird das Gericht oder ein anderes seines Menüs schon gekocht, kommen sie dort
 * dazu: Jedes Gericht hat höchstens einen. Sonst beginnt einer, und was von diesem Gericht nur geöffnet oder ganz abgehakt war, entfällt.
 */
export function oeffneVorgang(r, bausteine, jetzt = Date.now()) {
  const da = vorgangFuer(r, bausteine);
  if (da) return da;
  const aktiv = laufender(r, jetzt);
  if (aktiv) {
    setzeTeile(aktiv, r, [...(hatBegonnen(aktiv) ? eigeneTeile(aktiv, r) : []), ...bausteine]);
    speichern();
    return aktiv;
  }
  raeumeVorgaenger(r, bausteine, jetzt);
  nimmHeraus(r);
  const menue = menueFuer(r);
  // Was einzeln nur geöffnet war, entfällt wie sonst auch.
  for (const { id } of menue ? vorgaengeVon(menue) : []) if (!hatBegonnen(id)) delete z.kochen[id];
  const id = neueKennung(kennungsName(r, menue), jetzt);
  z.kochen[id] = leererVorgang(r, bausteine, jetzt, menue);
  if (menue) halteHaupt(menue);
  speichern();
  return id;
}

/**
 * „Los geht's", „Weiterkochen" und „Dazunehmen und weiterkochen": genau diese Teile kochen. Begonnenes bleibt immer im
 * Vorgang, nicht Begonnenes lässt sich so auch herausnehmen. Liefert die Kennung.
 */
export function kocheTeile(r, bausteine, jetzt = Date.now()) {
  const aktiv = laufender(r, jetzt);
  if (!aktiv) return oeffneVorgang(r, bausteine, jetzt);
  const begonnen = begonneneTeile(aktiv);
  setzeTeile(aktiv, r, r.bausteine.filter((b) => begonnen.has(teilKey(r, b)) || bausteine.includes(b)));
  speichern();
  return aktiv;
}

/** Wohin „Fertig" führt: zur Herkunft; war das die Seite eines Teils, der nicht gekocht wurde, zu `gericht`. */
export function zielNachFertig(r, bausteine, von, gericht) {
  const { seite, rid, rest } = lies(von);
  const seins = (r.gerichte ?? [r]).find((x) => x.id === rid);
  const fremderTeil = seite === 'rezept' && seins && rest && !bausteine.some((b) => teilKey(r, b) === `${rid}/${rest}`);
  return fremderTeil ? gericht : von;
}

/** Den Startort festhalten: Kreuz und „Fertig" führen dorthin zurück. Kochseiten selbst sind kein Startort. */
export function merkeStartort(r, bausteine, von) {
  const alt = vorgangFuer(r, bausteine);
  // Nur zum Ansehen eines Timers angelegt: Wer neu beginnt, beginnt von vorn.
  if (z.kochen[alt]?.nurTimer) { delete z.kochen[alt]; speichern(); }
  if (von == null || istKochablauf(von)) return;
  z.kochen[oeffneVorgang(r, bausteine)].von = von || adresse.rezepte();
  speichern();
}

/** Zurück an die gemerkte Stelle; liefert die Kennung ihres Vorgangs oder null, wenn es ihn nicht mehr gibt. */
export function zurGemerktenStelle(r, bausteine) {
  const s = z.kochen[vorgangFuer(r, bausteine)];
  const merke = s?.merke;
  if (!merke) return null;
  delete s.merke;
  const da = !!vorgang(merke);
  // Der verlassene Vorgang kennt seine Stelle selbst.
  if (da) z.kochen[merke].um = Date.now();
  speichern();
  return da ? merke : null;
}

/**
 * Das zuletzt benutzte, noch nicht beendete Kochen ({ id, r, bausteine, i }), sonst null. Es gilt ab „Los geht's". Beendet ist es
 * nach „Fertig" (Vorgang weg) oder wenn alle Teile abgehakt sind; liegen Gebliebenes zählt nicht.
 */
export function laufendesKochen(jetzt = Date.now()) {
  let beste = null;
  for (const [id, s] of Object.entries(z.kochen)) {
    const um = s.um ?? s.begonnen ?? 0;
    if (s.nurTimer || liegtGeblieben(id, jetzt) || (beste && um < beste.um)) continue;
    const v = vorgang(id);
    if (!v || v.bausteine.every((b) => erledigt(v.r, b))) continue;
    const schritte = kochSchritte(v.r, v.bausteine).length;
    if (schritte) beste = { ...v, i: Math.min(s.fertig.filter((key) => !istGangKey(key)).length, schritte - 1), um };
  }
  return beste;
}

const uhrzeit = (um) => new Date(um).toLocaleTimeString('de-DE', { hour: 'numeric', minute: '2-digit' });

/** Der Tag eines Zeitpunkts: „heute", „morgen", „Mi." oder „Sa., 9.1."; `heutig` steht für heute. */
function tagWort(um, jetzt, heutig) {
  const [tag, jetztTag] = [um, jetzt].map((x) => isoTag(new Date(x)));
  if (tag === jetztTag) return heutig;
  if (tag === tagPlus(jetztTag, 1)) return 'morgen';
  return tag < tagPlus(jetztTag, 7) ? `${wochentag(tag)}.` : tagKurz(tag);
}

/** Für den Wecker neben einer langen Wartezeit: „morgen 9:13", „heute 21:00", „Mi. 9:13". */
export const weckzeit = (um, jetzt = Date.now()) => `${tagWort(um, jetzt, 'heute')} ${uhrzeit(um)}`;

const FUENF = 5 * 60000;
/**
 * Die eine Rundung für jede geschätzte Uhrzeit, im Plan, beim Bereitstellen und auf der Kochkarte: auf 5 Minuten. Was noch kommt,
 * rückt dabei nicht hinter `jetzt` zurück. Genau bleibt nur, wofür ein Wecker gestellt wird (`weckzeit`).
 */
export function rundeUhr(um, jetzt = um) {
  const rund = Math.round(um / FUENF) * FUENF;
  return um > jetzt && rund <= jetzt ? rund + FUENF : rund;
}

/** „gegen 18:40", an einem anderen Tag „morgen gegen 9:10", „Sa. gegen 18:00" oder „Sa., 9.1. gegen 18:00"; gerundet. */
export function gegenText(um, jetzt = Date.now()) {
  const rund = rundeUhr(um, jetzt);
  return `${tagWort(rund, jetzt, '')} gegen ${uhrzeit(rund)}`.trim();
}

/** Ein wartender Teil (`wartenderTeil`) in Worten: { text: „wartet · fertig gegen 18:40", um }; `um`: abgelaufen. Ohne Timer läuft nichts ab: Dann ist nachzusehen. */
export function wartetAngabe({ timer, fertig }, jetzt = Date.now()) {
  if (abgelaufen(timer, jetzt)) return timer.ohne ? { text: 'wartet · nachsehen, ob fertig', um: false } : { text: 'abgelaufen', um: true };
  return { text: `${fertig || timer.ohne ? 'wartet · fertig' : 'Timer läuft bis'} ${gegenText(timer.ende, jetzt)}`, um: false };
}

/** Warum ein Teil nicht vorgewählt ist (`wartetAuf` aus bereit.js): „wartet auf Pökeln · fertig gegen 18:40". */
export function wartetAufAngabe({ b, ...w }, jetzt = Date.now()) {
  return `wartet auf ${b.name} · ${wartetAngabe(w, jetzt).text.replace(/^wartet · /, '')}`;
}

/** Eine Dauer als Richtwert: auf 5 Minuten gerundet, ab 10 Stunden auf volle Stunden. */
export function richtwert(genau) {
  const minuten = Math.max(5, Math.round(genau / 5) * 5);
  return minuten < 600 ? minuten : Math.round(minuten / 60) * 60;
}

/** Richtwert für die Anzeige (`richtwert`), dazu der Zeitpunkt, zu dem alles fertig wäre (`rundeUhr`), und dessen Text. */
export function gerundeteRestzeit(genau, jetzt = Date.now()) {
  const fertigUm = new Date(rundeUhr(jetzt + Math.max(5, genau) * 60000, jetzt));
  return { minuten: richtwert(genau), fertigUm, gegen: gegenText(fertigUm, jetzt) };
}
