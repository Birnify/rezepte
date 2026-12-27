// Was gekocht wird, die Schritte dazu, Beginn und Rückweg eines Kochvorgangs. Die Reihenfolge bestimmt kochfolge.js, dort
// stehen auch die Felder des Vorgangs.
import { heute, isoTag, tagPlus, tagKurz, wochentag } from '../helfer.js';
import { adresse, istKochablauf } from '../adressen.js';
import { z, speichern } from './stand.js';
import { erledigt, faktor } from './rezepte.js';
import { teilKey, schrittKey, vorgang, vorgaengeVon, vorgangFuer, neueKennung, leererVorgang, istBegonnen } from './vorgang.js';
import { raeumeVorgaenger } from './timer.js';
import { satzUmgerechnet } from './schrittzutaten.js';
import { geplant, terminFuer, tagVon, termin } from './plan.js';

const offene = (r) => geplant(r).filter((b) => !erledigt(r, b));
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
 * Die Teile des zuletzt begonnenen Kochens dieses Gerichts, das noch Offenes hat, sonst null. Es gilt, was der Koch
 * gewählt hat, auch wenn der Plan für heute anderes vorsieht: Sonst ginge die Stelle verloren.
 */
function begonnen(r) {
  const letztes = vorgaengeVon(r).find(({ s, bausteine }) => istBegonnen(s) && !s.nurTimer && bausteine.some((b) => !erledigt(r, b)));
  return letztes ? letztes.bausteine : null;
}

/**
 * Was gekocht wird: die genannte Liste (auch Abgehaktes), sonst das begonnene Kochen oder das heute Fällige.
 * `ausgesucht`: Die Teile hat der Koch selbst bestimmt (genannt oder schon begonnen), nicht der Plan.
 */
export function kochAuswahl(r, liste) {
  const genannt = liste ? ausListe(r, liste) : [];
  if (genannt.length) return { bausteine: genannt, genannt: true, ausgesucht: true, naechster: null };
  const faellig = faelligHeute(r);
  const laufend = begonnen(r);
  const bausteine = laufend || faellig;
  return { bausteine, genannt: false, ausgesucht: !!laufend, naechster: bausteine.length ? null : naechsterTag(r) };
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

/** Der Vorgang für diese Teile; gibt es noch keinen, beginnt einer. Liefert die Kennung. */
export function oeffneVorgang(r, bausteine, jetzt = Date.now()) {
  const da = vorgangFuer(r, bausteine);
  if (da) return da;
  raeumeVorgaenger(r, bausteine, jetzt);
  const id = neueKennung(r.id, jetzt);
  z.kochen[id] = leererVorgang(r, bausteine, jetzt);
  speichern();
  return id;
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
 * Das zuletzt geblätterte, noch nicht beendete Kochen ({ id, r, bausteine, i }), sonst null. Beendet ist es nach „Fertig"
 * (Vorgang weg) oder wenn alle Teile abgehakt sind; auf Schritt 1 ist noch nichts begonnen.
 */
export function laufendesKochen() {
  let beste = null;
  for (const [id, s] of Object.entries(z.kochen)) {
    if (!s.um || !istBegonnen(s) || (beste && s.um < beste.um)) continue;
    const v = vorgang(id);
    if (!v || v.bausteine.every((b) => erledigt(v.r, b))) continue;
    const schritte = kochSchritte(v.r, v.bausteine).length;
    if (schritte) beste = { ...v, i: Math.min(s.fertig.length, schritte - 1), um: s.um };
  }
  return beste;
}

/** „gegen 18:40", an einem anderen Tag „morgen gegen 9:10", „Sa. gegen 18:00" oder „Sa., 9.1. gegen 18:00". */
export function gegenText(um, jetzt = Date.now()) {
  const tag = isoTag(new Date(um));
  const jetztTag = isoTag(new Date(jetzt));
  const uhr = `gegen ${new Date(um).toLocaleTimeString('de-DE', { hour: 'numeric', minute: '2-digit' })}`;
  if (tag === jetztTag) return uhr;
  if (tag === tagPlus(jetztTag, 1)) return `morgen ${uhr}`;
  return `${tag < tagPlus(jetztTag, 7) ? `${wochentag(tag)}.` : tagKurz(tag)} ${uhr}`;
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
