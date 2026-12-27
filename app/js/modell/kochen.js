// Was gekocht wird, die Schritte dazu, Beginn und Rückweg eines Kochvorgangs. Die Reihenfolge bestimmt kochfolge.js, dort
// stehen auch die Felder des Vorgangs.
import { heute, isoTag, tagPlus, tagKurz, wochentag } from '../helfer.js';
import { adresse, istKochablauf, lies } from '../adressen.js';
import { z, speichern } from './stand.js';
import { erledigt, faktor } from './rezepte.js';
import { teilKey, schrittKey, vorgang, vorgaengeVon, vorgangFuer, neueKennung, leererVorgang, setzeTeile } from './vorgang.js';
import { aktiverVorgang, begonneneTeile, hatBegonnen, liegtGeblieben, wartet, wartenderTeil } from './lebenslauf.js';
import { raeumeVorgaenger, abgelaufen } from './timer.js';
import { satzUmgerechnet } from './schrittzutaten.js';
import { geplant, terminFuer, tagVon, termin } from './plan.js';

/** Was noch zu tun ist. Ein wartender Teil gehört nicht dazu: Seine Schritte sind getan. */
const offene = (r) => geplant(r).filter((b) => !erledigt(r, b) && !wartet(r, b));
/** Die Bausteine einer Liste („jus,teig", so in Adressen) in der Reihenfolge des Rezepts. */
const ausListe = (r, liste) => {
  const ids = new Set(liste.split(','));
  return r.bausteine.filter((b) => ids.has(b.id));
};
export const listenText = (bausteine) => bausteine.map((b) => b.id).join(',');

/** Heute fällige, offene Bausteine. Ohne Termin: alle offenen. */
export function faelligHeute(r) {
  const t = terminFuer(r);
  return offene(r).filter((b) => !t || tagVon(t, b) <= heute());
}

/** Was heute für dieses Rezept dran ist, wenn es das nächste geplante Essen ist; sonst nichts. */
export const heuteDran = (r) => (termin()?.rezept === r.id ? faelligHeute(r) : []);

/** War für heute etwas vorgesehen, das schon erledigt ist? Ohne Termin zählt immer als ja. */
export function heuteWarEtwas(r) {
  const t = terminFuer(r);
  return !t || geplant(r).some((b) => erledigt(r, b) && tagVon(t, b) <= heute());
}

/** Der nächste Plantag nach heute mit offenen Bausteinen. */
function naechsterTag(r) {
  const t = terminFuer(r);
  if (!t) return null;
  const spaeter = offene(r).filter((b) => tagVon(t, b) > heute());
  const tag = spaeter.map((b) => tagVon(t, b)).sort()[0];
  return tag ? { tag, bausteine: spaeter.filter((b) => tagVon(t, b) === tag) } : null;
}

/**
 * Was gekocht wird: das begonnene Kochen samt den genannten Teilen (auch Abgehaktem), sonst die genannten oder das heute
 * Fällige. Beim begonnenen gilt, was der Koch gewählt hat, auch wenn der Plan für heute anderes vorsieht. Ein wartender Teil
 * gehört nie dazu. `ausgesucht`: Die Teile hat der Koch selbst bestimmt, nicht der Plan. `liste`: die genannten Teile.
 */
export function kochAuswahl(r, liste) {
  const genannt = liste ? ausListe(r, liste) : [];
  const laufend = aktiverVorgang(r)?.bausteine || [];
  const ausgesucht = genannt.length + laufend.length > 0;
  const gewollt = ausgesucht ? r.bausteine.filter((b) => laufend.includes(b) || (genannt.includes(b) && !wartenderTeil(r, b))) : faelligHeute(r);
  return {
    bausteine: gewollt, genannt: genannt.length > 0, liste: genannt, ausgesucht, naechster: gewollt.length || genannt.length ? null : naechsterTag(r)
  };
}

/**
 * Die Schritte der gewählten Bausteine. `key` („rezept/teil/schritt") benennt einen Schritt, auch im gespeicherten Stand;
 * `waehrend` nennt ebenso den Warteschritt, `teil` seinen Teil. `nr` ist nur die Reihenfolge im Rezept und wird nie gespeichert.
 */
export function kochSchritte(r, bausteine) {
  const alle = r.bausteine.flatMap((b) => b.schritte.map((s) => ({
    ...s, b, teil: teilKey(r, b), key: schrittKey(r, b, s), waehrend: s.waehrend ? `${r.id}/${s.waehrend}` : null
  })));
  alle.forEach((s, i) => { s.nr = i; });
  const ids = new Set(bausteine.map((b) => b.id));
  return alle.filter((s) => ids.has(s.b.id));
}

/** Der Satz eines Schritts mit den Mengen für die eingestellten Portionen (fette Stellen in **…**). */
export const schrittText = (r, schritt) => satzUmgerechnet(schritt.text, schritt.b, faktor(r), r.portionen);

/**
 * Der Vorgang für diese Teile; liefert die Kennung. Wird das Gericht schon gekocht, kommen sie dort dazu: Jedes Gericht hat
 * höchstens einen. Sonst beginnt einer, und was von diesem Gericht nur geöffnet oder ganz abgehakt war, entfällt.
 */
export function oeffneVorgang(r, bausteine, jetzt = Date.now()) {
  const da = vorgangFuer(r, bausteine);
  if (da) return da;
  const aktiv = aktiverVorgang(r);
  if (aktiv) {
    setzeTeile(aktiv.id, r, [...aktiv.bausteine, ...bausteine]);
    speichern();
    return aktiv.id;
  }
  raeumeVorgaenger(r, bausteine, jetzt);
  for (const { id } of vorgaengeVon(r)) delete z.kochen[id];
  const id = neueKennung(r.id, jetzt);
  z.kochen[id] = leererVorgang(r, bausteine, jetzt);
  speichern();
  return id;
}

/**
 * „Los geht's", „Weiterkochen" und „Dazunehmen und weiterkochen": genau diese Teile kochen. Begonnenes bleibt immer im
 * Vorgang, nicht Begonnenes lässt sich so auch herausnehmen. Liefert die Kennung.
 */
export function kocheTeile(r, bausteine, jetzt = Date.now()) {
  const aktiv = aktiverVorgang(r);
  if (!aktiv) return oeffneVorgang(r, bausteine, jetzt);
  const begonnen = begonneneTeile(aktiv.id);
  setzeTeile(aktiv.id, r, r.bausteine.filter((b) => begonnen.has(teilKey(r, b)) || bausteine.includes(b)));
  speichern();
  return aktiv.id;
}

/** Wohin „Fertig" führt: zur Herkunft; war das die Seite eines Teils, der nicht gekocht wurde, zu `gericht`. */
export function zielNachFertig(r, bausteine, von, gericht) {
  const { seite, rid, rest } = lies(von);
  const fremderTeil = seite === 'rezept' && rid === r.id && rest && !bausteine.some((b) => b.id === rest);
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
 * Das zuletzt benutzte, noch nicht beendete Kochen ({ id, r, bausteine, i }), sonst null. Beendet ist es nach „Fertig"
 * (Vorgang weg) oder wenn alle Teile abgehakt sind; auf Schritt 1 ist noch nichts begonnen, und liegen Gebliebenes zählt nicht.
 */
export function laufendesKochen(jetzt = Date.now()) {
  let beste = null;
  for (const [id, s] of Object.entries(z.kochen)) {
    const um = s.um ?? s.begonnen ?? 0;
    if (s.nurTimer || !hatBegonnen(id) || liegtGeblieben(id, jetzt) || (beste && um < beste.um)) continue;
    const v = vorgang(id);
    if (!v || v.bausteine.every((b) => erledigt(v.r, b))) continue;
    const schritte = kochSchritte(v.r, v.bausteine).length;
    if (schritte) beste = { ...v, i: Math.min(s.fertig.length, schritte - 1), um };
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

/** „gegen 18:40", an einem anderen Tag „morgen gegen 9:10", „Sa. gegen 18:00" oder „Sa., 9.1. gegen 18:00". */
export const gegenText = (um, jetzt = Date.now()) => `${tagWort(um, jetzt, '')} gegen ${uhrzeit(um)}`.trim();

/** Ein wartender Teil (`wartenderTeil`) in Worten: { text: „wartet · fertig gegen 18:40", um }; `um`: abgelaufen. */
export function wartetAngabe({ timer, fertig }, jetzt = Date.now()) {
  if (abgelaufen(timer, jetzt)) return { text: 'abgelaufen', um: true };
  return { text: `${fertig ? 'wartet · fertig' : 'Timer läuft bis'} ${gegenText(timer.ende, jetzt)}`, um: false };
}

/** Warum ein Teil nicht vorgewählt ist (`wartetAuf` aus bereit.js): „wartet auf Pökeln · fertig gegen 18:40". */
export function wartetAufAngabe({ b, ...w }, jetzt = Date.now()) {
  return `wartet auf ${b.name} · ${wartetAngabe(w, jetzt).text.replace(/^wartet · /, '')}`;
}

/**
 * Richtwert für die Anzeige: auf 5 Minuten gerundet, ab 10 Stunden auf volle Stunden, dazu der Zeitpunkt, zu dem alles
 * fertig wäre, und dessen Text.
 */
export function gerundeteRestzeit(genau, jetzt = Date.now()) {
  const minuten = Math.max(5, Math.round(genau / 5) * 5);
  const fertigUm = new Date(jetzt + minuten * 60000);
  return { minuten: minuten < 600 ? minuten : Math.round(minuten / 60) * 60, fertigUm, gegen: gegenText(fertigUm, jetzt) };
}
