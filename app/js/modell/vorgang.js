// Kochvorgänge im gespeicherten Stand finden, anlegen und verwerfen. Was darin geschieht, steht in kochfolge.js.
//
// Die Kennung („huhn~mjk3x1") ist einmalig und sagt nichts über die gekochten Teile; vor dem ~ steht das Gericht, damit
// eine Adresse auch dann noch zu ihm führt, wenn der Vorgang beendet ist.
import { z, speichern } from './stand.js';
import { rezept } from './rezepte.js';

export const teilKey = (r, b) => `${r.id}/${b.id}`;
export const schrittKey = (r, b, s) => `${r.id}/${b.id}/${s.id}`;
/** „huhn/jus/s03" → { rid, bid, sid } */
export function ausKey(key) {
  const [rid, bid, sid] = key.split('/');
  return { rid, bid, sid };
}

/** Das Gericht aus einer Kennung. */
export const gerichtAus = (kennung) => String(kennung ?? '').split('~')[0];

/** Eine Kennung, die es nicht gibt und die auch kein Timer noch nennt. */
export function neueKennung(rid, jetzt = Date.now(), { kochen, timer } = z) {
  for (let n = jetzt; ; n++) {
    const id = `${rid}~${n.toString(36)}`;
    if (!kochen[id] && !timer.some((t) => t.vorgang === id)) return id;
  }
}

/** Die Bausteine eines Vorgangs in der Reihenfolge des Rezepts; Teile, die es nicht mehr gibt, fehlen. */
const bausteineVon = (r, s) => r.bausteine.filter((b) => s.teile.includes(teilKey(r, b)));

/** Alle Vorgänge eines Gerichts, der zuletzt benutzte zuerst: [{ id, s, bausteine }]. */
export function vorgaengeVon(r) {
  return Object.entries(z.kochen).filter(([, s]) => s.anlass.rezept === r.id)
    .sort(([, a], [, b]) => (b.um ?? 0) - (a.um ?? 0))
    .map(([id, s]) => ({ id, s, bausteine: bausteineVon(r, s) }));
}

/** Der Vorgang hinter einer Kennung ({ id, r, bausteine }); null, wenn es ihn, sein Rezept oder alle Teile nicht mehr gibt. */
export function vorgang(id) {
  const s = Object.hasOwn(z.kochen, id ?? '') ? z.kochen[id] : null;
  const r = s && rezept(s.anlass.rezept);
  const bausteine = r ? bausteineVon(r, s) : [];
  return bausteine.length ? { id, r, bausteine } : null;
}

/** Die Kennung des Vorgangs für genau diese Teile, sonst null. */
export function vorgangFuer(r, bausteine) {
  const da = bausteine.length ? vorgaengeVon(r).find((v) => v.bausteine.length === bausteine.length
    && bausteine.every((b) => v.bausteine.some((x) => x.id === b.id))) : null;
  return da ? da.id : null;
}

/** Die Schritte dieser Teile in der Reihenfolge des Rezepts, als Schlüssel. */
export const schrittKeys = (r, bausteine) => bausteine.flatMap((b) => b.schritte.map((s) => schrittKey(r, b, s)));

/** Der Stand eines Vorgangs, in dem noch nichts geschehen ist. */
export const leererVorgang = (r, bausteine, jetzt = Date.now()) => ({
  anlass: { art: 'gericht', rezept: r.id }, teile: bausteine.map((b) => teilKey(r, b)), fertig: [], bekannt: schrittKeys(r, bausteine), begonnen: jetzt
});

/** Ist ein Schritt getan? Nur geöffnet zählt nicht. */
export const istBegonnen = (s) => s.fertig?.length > 0;

/** Ein begonnenes Kochen wegwerfen. Liefert, wie man es zurückholt, oder null. */
export function verwerfeKochen(id) {
  const stand = z.kochen[id];
  if (!stand) return null;
  delete z.kochen[id];
  speichern();
  return () => {
    z.kochen[id] = stand;
    speichern();
  };
}
