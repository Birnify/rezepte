// Bereitstellen und Kochen: was gekocht wird, Schrittfolge, Kochstand, Restzeit, Abschluss.
//
// Kochstand: z.kochen[rezept][liste] = { i, um?, merke?, von? }. `um` ist der Zeitpunkt des letzten Blätterns, `von` die
// Adresse, von der aus das Kochen begonnen wurde. `liste` sind die IDs der gekochten Bausteine („jus,teig"),
// `i` der Schritt darin, `merke` = { rid, liste, i } die Stelle, von der ein Sprung zum Timer weggeführt hat.
import { z, speichern } from '../kern/zustand.js';
import { heute } from '../helfer.js';
import { rezept, baustein, erledigt, hakeAb, arbeitVon } from './rezepte.js';
import { planEintrag, geplant, terminFuer, tagVon, ausDemPlan, zurueckInDenPlan } from './plan.js';

const offene = (r) => geplant(r).filter((b) => !erledigt(r, b));
/** Die Bausteine einer Liste in der Reihenfolge des Rezepts. */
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

/** Alle Schritte des Rezepts mit laufender Nummer und davon die der gewählten Bausteine. */
export function kochSchritte(r, bausteine) {
  const alle = r.bausteine.flatMap((b) => b.schritte.map((s) => ({ ...s, b })));
  alle.forEach((s, i) => { s.nr = i; });
  const ids = new Set(bausteine.map((b) => b.id));
  return { alle, heutige: alle.filter((s) => ids.has(s.b.id)) };
}

/** Ein Schritt je Bildschirm; der Stand hängt nur an Rezept und Bausteinliste. */
export function kochStand(r, bausteine) {
  const { alle, heutige } = kochSchritte(r, bausteine);
  const s = ((z.kochen[r.id] ||= {})[listenText(bausteine)] ||= { i: 0 });
  s.i = Math.min(s.i, Math.max(0, heutige.length - 1));
  return { alle, heutige, s };
}

/** Den Startort festhalten: Kreuz und „Fertig" führen dorthin zurück. Kochseiten selbst sind kein Startort. */
export function merkeStartort(r, bausteine, von) {
  if (von == null || /^#\/(kochen|bereit)\//.test(von)) return;
  const s = ((z.kochen[r.id] ||= {})[listenText(bausteine)] ||= { i: 0 });
  s.von = von || '#/';
  speichern();
}

/** Selbst geblättert: die gemerkte Stelle verfällt. */
export function blaettere(s, i) {
  s.i = i;
  s.um = Date.now();
  delete s.merke;
  speichern();
}

/** In welchem Kochen der Schritt eines Timers liegt: das offene, das beim Start, ein begonnenes, das heutige. */
function listeFuer(r, timer, offen) {
  const hat = (liste) => !!liste && ausListe(r, liste).some((b) => b.id === timer.baustein);
  if (offen?.rid === r.id && hat(offen.liste)) return offen.liste;
  const heutige = listenText(kochAuswahl(r, null).bausteine);
  return [timer.liste, ...Object.keys(z.kochen[r.id] || {}), heutige].find(hat) || timer.baustein;
}

/**
 * Zum Schritt eines Timers springen und die verlassene Stelle merken. `offen` ist das gerade gezeigte Kochen
 * ({ rid, liste }) oder null. Liefert { rid, liste } des Ziels, null ohne passenden Schritt.
 */
export function springeZuTimer(timer, offen) {
  const r = rezept(timer.rezept);
  if (!r) return null;
  const bausteine = ausListe(r, listeFuer(r, timer, offen));
  const liste = listenText(bausteine);
  const vorher = z.kochen[r.id]?.[liste]?.i;
  const { heutige, s } = kochStand(r, bausteine);
  const i = heutige.findIndex((x) => x.nr === timer.nr);
  if (i < 0) return null;
  const woanders = offen && !(offen.rid === r.id && offen.liste === liste);
  if (woanders) s.merke = { ...offen, i: z.kochen[offen.rid]?.[offen.liste]?.i ?? 0 };
  else if (!s.merke && vorher != null && vorher !== i) s.merke = { rid: r.id, liste, i: vorher };
  if (s.merke?.rid === r.id && s.merke.liste === liste && s.merke.i === i) delete s.merke;
  s.i = i;
  s.um = Date.now();
  speichern();
  return { rid: r.id, liste };
}

/** Zurück an die gemerkte Stelle; liefert sie, damit die Seite dorthin wechseln kann. */
export function zurGemerktenStelle(s) {
  const merke = s.merke;
  if (!merke) return null;
  delete s.merke;
  Object.assign(((z.kochen[merke.rid] ||= {})[merke.liste] ||= {}), { i: merke.i, um: Date.now() });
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
      const schritte = kochSchritte(r, bausteine).heutige.length;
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
  return () => { (z.kochen[rid] ||= {})[liste] = stand; };
}

/** Timer, deren Rezept oder Baustein es nicht mehr gibt, aussortieren. */
export function raeumeTimer() {
  const da = z.timer.filter((t) => baustein(rezept(t.rezept), t.baustein));
  if (da.length === z.timer.length) return;
  z.timer = da;
  speichern();
}

/**
 * „Fertig": Kochstand und Bereitstellen leeren und, wenn das Gericht im Plan ist, die gekochten Bausteine abhaken.
 * Ist damit alles erledigt, verlässt das Gericht den Plan. Liefert die Zahl der neu abgehakten, ob es den Plan
 * verlassen hat und wie man alles zurücknimmt.
 */
export function fertigGekocht(r, bausteine) {
  const liste = listenText(bausteine);
  const stand = z.kochen[r.id]?.[liste];
  if (stand) delete z.kochen[r.id][liste];
  const bereit = z.bereit[r.id];
  delete z.bereit[r.id];
  const imPlan = !!planEintrag(r);
  const neu = imPlan ? bausteine.filter((b) => !erledigt(r, b)) : [];
  neu.forEach((b) => hakeAb(r, b.id, true));
  const teile = imPlan ? geplant(r) : [];
  let weg = null;
  let andere = null;
  if (teile.length && teile.every((b) => erledigt(r, b))) {
    andere = z.kochen[r.id];
    delete z.kochen[r.id];
    weg = ausDemPlan(r.id);
  }
  return {
    anzahl: neu.length,
    ausDemPlan: !!weg,
    rueckgaengig() {
      if (weg) zurueckInDenPlan(weg);
      if (andere) z.kochen[r.id] = andere;
      neu.forEach((b) => hakeAb(r, b.id, false));
      if (stand) (z.kochen[r.id] ||= {})[liste] = stand;
      if (bereit) z.bereit[r.id] = bereit;
    }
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

/** Schlüssel aller Zutaten, die beim Bereitstellen abzuhaken sind. */
export const bereitSchluessel = (bausteine) => bausteine.flatMap((b) => b.zutaten.map((x, i) => `${b.id}:${i}`));

/** Geräte nur für die gekochten Bausteine; ohne Angaben an den Bausteinen die des Rezepts. */
export function geraeteFuer(r, bausteine) {
  return r.bausteine.some((b) => b.geraete?.length)
    ? [...new Set(bausteine.flatMap((b) => b.geraete || []))]
    : r.geraete || [];
}
