// Bereitstellen und Kochen: was heute fällig ist, Schrittfolge, Kochstand, Restzeit.
import { z, speichern } from '../kern/zustand.js';
import { heute } from '../helfer.js';
import { rezept, erledigt, arbeitVon } from './rezepte.js';
import { geplant, terminFuer, tagVon } from './plan.js';

/** Heute fällige, offene Bausteine. Ohne Termin: alle offenen. Ist heute noch nichts fällig: der nächste Plantag. */
export function faellig(r) {
  const offen = geplant(r).filter((b) => !erledigt(r, b));
  const t = terminFuer(r);
  if (!t) return offen;
  const jetzt = offen.filter((b) => tagVon(t, b) <= heute());
  if (jetzt.length || !offen.length) return jetzt;
  const naechster = offen.map((b) => tagVon(t, b)).sort()[0];
  return offen.filter((b) => tagVon(t, b) === naechster);
}

/** Alle Schritte des Rezepts mit laufender Nummer und davon die der gewählten Bausteine. */
export function kochSchritte(r, bausteine) {
  const alle = r.bausteine.flatMap((b) => b.schritte.map((s) => ({ ...s, b })));
  alle.forEach((s, i) => { s.nr = i; });
  const ids = new Set(bausteine.map((b) => b.id));
  return { alle, heutige: alle.filter((s) => ids.has(s.b.id)) };
}

/** Ein Schritt je Bildschirm; Stand bleibt erhalten, solange dieselben Bausteine fällig sind. */
export function kochStand(r) {
  const bausteine = faellig(r);
  const { alle, heutige } = kochSchritte(r, bausteine);
  const schluessel = bausteine.map((b) => b.id).join(',');
  let s = z.kochen[r.id];
  if (!s || s.schluessel !== schluessel) s = z.kochen[r.id] = { schluessel, i: 0 };
  s.i = Math.min(s.i, Math.max(0, heutige.length - 1));
  return { alle, heutige, s };
}

/** Kochstand auf den Schritt mit der Nummer nr setzen; false, wenn er heute nicht ansteht. */
export function springeZu(rid, nr) {
  const r = rezept(rid);
  if (!r) return false;
  const i = kochStand(r).heutige.findIndex((x) => x.nr === nr);
  if (i < 0) return false;
  z.kochen[rid].i = i;
  speichern();
  return true;
}

/**
 * Geschätzte Restzeit in Minuten ab Schritt i (einschließlich). Schritte mit Timer zählen ihre Timerdauer,
 * Schritte während eines Timers nichts, alle anderen ihren Anteil an der Arbeitszeit des Bausteins.
 */
export function restzeit(schritte, i) {
  let summe = 0;
  for (const s of schritte.slice(i)) {
    if (s.timer) summe += s.timer;
    else if (s.waehrend == null) {
      const ohne = s.b.schritte.filter((x) => !x.timer && x.waehrend == null).length || 1;
      summe += Math.min(10, Math.max(1, arbeitVon(s.b) / ohne));
    }
  }
  return summe;
}

/** Schlüssel aller Zutaten, die beim Bereitstellen abzuhaken sind. */
export const bereitSchluessel = (bausteine) => bausteine.flatMap((b) => b.zutaten.map((x, i) => `${b.id}:${i}`));

/** Geräte nur für die heutigen Bausteine; ohne Angaben an den Bausteinen die des Rezepts. */
export function geraeteFuer(r, bausteine) {
  return r.bausteine.some((b) => b.geraete?.length)
    ? [...new Set(bausteine.flatMap((b) => b.geraete || []))]
    : r.geraete || [];
}
