// Was gekocht wird, die Schritte dazu und der gespeicherte Kochstand. Die Reihenfolge bestimmt kochfolge.js.
//
// Kochstand: z.kochen[rezept][liste] = { i, um?, merke?, von? }. `um` ist der Zeitpunkt des letzten Blätterns, `von` die
// Adresse, von der aus das Kochen begonnen wurde. `liste` sind die IDs der gekochten Bausteine („jus,teig"),
// `i` die Zahl der erledigten Schritte, `merke` = { rid, liste, i } die Stelle, von der ein Sprung zum Timer weggeführt hat.
// Die Felder der Kochfolge beschreibt kochfolge.js.
import { heute, isoTag, tagPlus, tagKurz, wochentag } from '../helfer.js';
import { adresse, istKochablauf } from '../adressen.js';
import { z, speichern } from './stand.js';
import { rezept, erledigt, faktor } from './rezepte.js';
import { satzUmgerechnet } from './schrittzutaten.js';
import { geplant, terminFuer, tagVon, termin } from './plan.js';

const offene = (r) => geplant(r).filter((b) => !erledigt(r, b));
/** Die Bausteine einer Liste in der Reihenfolge des Rezepts. */
export const ausListe = (r, liste) => {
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
  const [letztes] = Object.entries(z.kochen[r.id] || {})
    .filter(([liste, s]) => s.i > 0 && !s.nurTimer && ausListe(r, liste).some((b) => !erledigt(r, b)))
    .sort(([, a], [, b]) => (b.um ?? 0) - (a.um ?? 0));
  return letztes ? ausListe(r, letztes[0]) : null;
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

/** Die Schritte der gewählten Bausteine; `nr` ist die laufende Nummer im ganzen Rezept. */
export function kochSchritte(r, bausteine) {
  const alle = r.bausteine.flatMap((b) => b.schritte.map((s) => ({ ...s, b })));
  alle.forEach((s, i) => { s.nr = i; });
  const ids = new Set(bausteine.map((b) => b.id));
  return alle.filter((s) => ids.has(s.b.id));
}

/** Der Satz eines Schritts mit den Mengen für die eingestellten Portionen (fette Stellen in **…**). */
export const schrittText = (r, schritt) => satzUmgerechnet(schritt.text, schritt.b, faktor(r), r.portionen);

/** Zum Ändern: der gespeicherte Eintrag dieses Kochens, wird bei Bedarf angelegt. */
export const standEintrag = (rid, liste) => ((z.kochen[rid] ||= {})[liste] ||= { i: 0 });

/** Den Startort festhalten: Kreuz und „Fertig" führen dorthin zurück. Kochseiten selbst sind kein Startort. */
export function merkeStartort(r, bausteine, von) {
  const liste = listenText(bausteine);
  // Nur zum Ansehen eines Timers angelegt: Wer neu beginnt, beginnt von vorn.
  if (z.kochen[r.id]?.[liste]?.nurTimer) { delete z.kochen[r.id][liste]; speichern(); }
  if (von == null || istKochablauf(von)) return;
  standEintrag(r.id, liste).von = von || adresse.rezepte();
  speichern();
}

/** Zurück an die gemerkte Stelle; liefert sie, damit die Seite dorthin wechseln kann. */
export function zurGemerktenStelle(r, bausteine) {
  const s = standEintrag(r.id, listenText(bausteine));
  const merke = s.merke;
  if (!merke) return null;
  delete s.merke;
  // Die verlassene Kochfolge kennt ihre Stelle selbst.
  standEintrag(merke.rid, merke.liste).um = Date.now();
  speichern();
  return merke;
}

/**
 * Das zuletzt geblätterte, noch nicht beendete Kochen ({ r, liste, i }), sonst null. Beendet ist es nach „Fertig"
 * (Stand weg) oder wenn alle Teile abgehakt sind; auf Schritt 1 ist noch nichts begonnen.
 */
export function laufendesKochen() {
  let beste = null;
  for (const [rid, listen] of Object.entries(z.kochen)) {
    const r = rezept(rid);
    if (!r) continue;
    for (const [liste, s] of Object.entries(listen)) {
      if (!s.um || !(s.i > 0) || (beste && s.um < beste.um)) continue;
      const bausteine = ausListe(r, liste);
      if (bausteine.every((b) => erledigt(r, b))) continue;
      const schritte = kochSchritte(r, bausteine).length;
      if (schritte) beste = { r, liste, i: Math.min(s.i, schritte - 1), um: s.um };
    }
  }
  return beste;
}

/** Ein begonnenes Kochen wegwerfen. Liefert, wie man es zurückholt, oder null. */
export function verwerfeKochen(rid, liste) {
  const stand = z.kochen[rid]?.[liste];
  if (!stand) return null;
  delete z.kochen[rid][liste];
  speichern();
  return () => {
    (z.kochen[rid] ||= {})[liste] = stand;
    speichern();
  };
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
