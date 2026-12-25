// Was gekocht wird, Schrittfolge, Kochstand, Restzeit.
//
// Kochstand: z.kochen[rezept][liste] = { i, um?, merke?, von? }. `um` ist der Zeitpunkt des letzten Blätterns, `von` die
// Adresse, von der aus das Kochen begonnen wurde. `liste` sind die IDs der gekochten Bausteine („jus,teig"),
// `i` der Schritt darin, `merke` = { rid, liste, i } die Stelle, von der ein Sprung zum Timer weggeführt hat.
import { heute } from '../helfer.js';
import { adresse, istKochablauf } from '../adressen.js';
import { z, speichern } from './stand.js';
import { rezept, erledigt, arbeitVon, faktor } from './rezepte.js';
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
 * Ein begonnenes Kochen, das alles heute Fällige enthält und noch Offenes hat. So geht die Stelle nicht verloren,
 * wenn unterwegs ein Teil abgehakt wird. Ist heute nichts mehr fällig, wird nichts Altes als „heute" ausgegeben.
 */
function begonnen(r, faellig) {
  if (!faellig.length) return null;
  for (const [liste, s] of Object.entries(z.kochen[r.id] || {})) {
    const bausteine = ausListe(r, liste);
    const ids = new Set(bausteine.map((b) => b.id));
    if (s.i > 0 && faellig.every((b) => ids.has(b.id)) && bausteine.some((b) => !erledigt(r, b))) return bausteine;
  }
  return null;
}

/** Was gekocht wird: die genannte Liste (auch Abgehaktes), sonst das begonnene Kochen oder das heute Fällige. */
export function kochAuswahl(r, liste) {
  const genannt = liste ? ausListe(r, liste) : [];
  if (genannt.length) return { bausteine: genannt, genannt: true, naechster: null };
  const faellig = faelligHeute(r);
  const bausteine = begonnen(r, faellig) || faellig;
  return { bausteine, genannt: false, naechster: bausteine.length ? null : naechsterTag(r) };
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

/** Zum Lesen: { heutige, s }; `s` ist eine Abschrift des Stands mit gültigem `i`. Legt nichts an. */
export function kochStand(r, bausteine) {
  const heutige = kochSchritte(r, bausteine);
  const stand = z.kochen[r.id]?.[listenText(bausteine)];
  const i = Math.min(stand?.i || 0, Math.max(0, heutige.length - 1));
  return { heutige, s: { ...stand, i } };
}

/** Den Startort festhalten: Kreuz und „Fertig" führen dorthin zurück. Kochseiten selbst sind kein Startort. */
export function merkeStartort(r, bausteine, von) {
  if (von == null || istKochablauf(von)) return;
  standEintrag(r.id, listenText(bausteine)).von = von || adresse.rezepte();
  speichern();
}

/** Selbst geblättert: die gemerkte Stelle verfällt. */
export function blaettere(r, bausteine, i) {
  const s = standEintrag(r.id, listenText(bausteine));
  s.i = i;
  s.um = Date.now();
  delete s.merke;
  speichern();
}

/** Zurück an die gemerkte Stelle; liefert sie, damit die Seite dorthin wechseln kann. */
export function zurGemerktenStelle(r, bausteine) {
  const s = standEintrag(r.id, listenText(bausteine));
  const merke = s.merke;
  if (!merke) return null;
  delete s.merke;
  Object.assign(standEintrag(merke.rid, merke.liste), { i: merke.i, um: Date.now() });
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

/**
 * Geschätzte Restzeit in Minuten ab Schritt i (einschließlich). Schritte während eines Timers zählen nichts (auch mit
 * eigenem Timer), Schritte mit Timer ihre Timerdauer, alle anderen ihren Anteil an der Arbeitszeit des Bausteins.
 */
export function restzeit(schritte, i) {
  let summe = 0;
  for (const s of schritte.slice(i)) {
    if (s.waehrend != null) continue;
    if (s.timer) summe += s.timer;
    else {
      const ohne = s.b.schritte.filter((x) => !x.timer && x.waehrend == null).length || 1;
      summe += Math.min(10, Math.max(1, arbeitVon(s.b) / ohne));
    }
  }
  return summe;
}

/** Richtwert für die Anzeige: auf 5 Minuten gerundet, dazu der Zeitpunkt, zu dem alles fertig wäre. */
export function restSchaetzung(schritte, i, jetzt = Date.now()) {
  const minuten = Math.max(5, Math.round(restzeit(schritte, i) / 5) * 5);
  return { minuten, fertigUm: new Date(jetzt + minuten * 60000) };
}
