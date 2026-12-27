// Kochvorgänge im gespeicherten Stand finden, anlegen und ihre Teile ändern. Wann einer läuft, ruht oder verfällt, steht in lebenslauf.js. Was darin geschieht, steht in kochfolge.js.
//
// Die Kennung („huhn~mjk3x1") ist einmalig und sagt nichts über die gekochten Teile; vor dem ~ steht das Gericht, damit
// eine Adresse auch dann noch zu ihm führt, wenn der Vorgang beendet ist.
//
// Der Vorgang eines Menüs (`anlass.art` 'menue') hat Teile mehrerer Gerichte. Sein `r` ist dann das zusammengesetzte Gericht aus
// `alsGericht` (menue.js), solange Teile von mehr als einem dabei sind; sonst das eine Rezept. Seine Kennung beginnt mit dem Termin.
// Wird ein laufender Vorgang zum Menü, behält er seine Kennung: Was gilt, sagt `anlass`, nie die Kennung.
import { z } from './stand.js';
import { rezept, gerichtVon } from './rezepte.js';
import { alsGericht, menueName, istGangKey } from './menue.js';

export const teilKey = (r, b) => `${gerichtVon(r, b).id}/${b.id}`;
export const schrittKey = (r, b, s) => `${gerichtVon(r, b).id}/${b.id}/${s.id}`;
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

/** Die IDs der Gerichte, von denen dieser Vorgang Teile hat, beim Menü in dessen Reihenfolge. */
export function gerichteIn(s) {
  if (s.anlass.rezept) return [s.anlass.rezept];
  const da = [...new Set(s.teile.map((t) => ausKey(t).rid))];
  const stelle = (rid) => { const i = (s.gerichte ?? []).indexOf(rid); return i < 0 ? Infinity : i; };
  return da.sort((a, b) => (stelle(a) === stelle(b) ? 0 : stelle(a) - stelle(b)));
}
/** Das Rezept eines Vorgangs, beim Menü mit mehreren Gerichten `alsGericht`; undefined, wenn dieses Gerät keines kennt. */
export function gerichtZu(s) {
  const gerichte = gerichteIn(s).map(rezept).filter(Boolean);
  return gerichte.length > 1 ? alsGericht({ ...s.anlass, gerichte }) : gerichte[0];
}

/** Die Bausteine eines Vorgangs in der Reihenfolge des Rezepts; Teile, die es nicht mehr gibt, fehlen. */
const bausteineVon = (r, s) => r.bausteine.filter((b) => s.teile.includes(teilKey(r, b)));

const ihre = (r) => (r.gerichte ?? [r]).map((x) => x.id);

/** Alle Vorgänge mit Teilen dieses Gerichts, der zuletzt benutzte zuerst: [{ id, s, bausteine }]. `bausteine`: nur seine eigenen Teile. */
export function vorgaengeVon(r) {
  const ids = ihre(r);
  return Object.entries(z.kochen).filter(([, s]) => gerichteIn(s).some((rid) => ids.includes(rid)))
    .sort(([, a], [, b]) => (b.um ?? 0) - (a.um ?? 0))
    .map(([id, s]) => ({ id, s, bausteine: bausteineVon(r, s) }));
}

/** Der Vorgang hinter einer Kennung ({ id, r, bausteine }); null, wenn es ihn, sein Rezept oder alle Teile nicht mehr gibt. */
export function vorgang(id) {
  const s = Object.hasOwn(z.kochen, id ?? '') ? z.kochen[id] : null;
  const r = s && gerichtZu(s);
  const bausteine = r ? bausteineVon(r, s) : [];
  return bausteine.length ? { id, r, bausteine } : null;
}

/** Die Kennung des Vorgangs für genau diese Teile, sonst null. */
export function vorgangFuer(r, bausteine) {
  const da = bausteine.length ? vorgaengeVon(r).find((v) => v.bausteine.length === bausteine.length
    && (vorgang(v.id)?.bausteine.length ?? v.bausteine.length) === bausteine.length && bausteine.every((b) => v.bausteine.some((x) => teilKey(r, x) === teilKey(r, b)))) : null;
  return da ? da.id : null;
}

/** Die Schritte dieser Teile in der Reihenfolge des Rezepts, als Schlüssel. */
export const schrittKeys = (r, bausteine) => bausteine.flatMap((b) => b.schritte.map((s) => schrittKey(r, b, s)));

/** Der Stand eines Vorgangs, in dem noch nichts geschehen ist. */
export const leererVorgang = (r, bausteine, jetzt = Date.now(), menue = r.gerichte ? r : null) => ({
  ...(menue ? alsMenue(menue) : { anlass: { art: 'gericht', rezept: r.id } }),
  teile: bausteine.map((b) => teilKey(r, b)), fertig: [], bekannt: schrittKeys(r, bausteine), begonnen: jetzt
});
/** Die Felder, die einen Vorgang zu dem eines Menüs machen. */
export const alsMenue = ({ datum, zeit, gerichte }) => ({ anlass: { art: 'menue', datum, zeit }, gerichte: gerichte.map((r) => r.id) });
/** Vor dem ~ der Kennung: das Gericht oder der Termin. */
export const kennungsName = (r, menue = null) => (menue ? menueName(menue) : r.id);

/** Ist ein Schritt getan? Nur geöffnet zählt nicht. */
export const istBegonnen = (s) => s.fertig?.length > 0;

const teilVon = (key) => key.slice(0, key.lastIndexOf('/'));

/**
 * Ein Vorgang bekommt andere Teile dieses Gerichts, die anderer Gerichte (Menü) bleiben: Neue kommen dazu, fehlende verlassen ihn
 * samt ihren Schritten. Die Karte bleibt, wenn es sie noch gibt; aus der Pause geht es mit einem neuen Teil weiter. Speichert nicht.
 */
export function setzeTeile(id, r, bausteine) {
  const s = z.kochen[id];
  const gewaehlt = r.bausteine.filter((b) => bausteine.includes(b));
  const ids = ihre(r);
  const fremd = (key) => !istGangKey(key) && !ids.includes(ausKey(key).rid);
  const andere = s.teile.filter(fremd);
  const teile = [...andere, ...gewaehlt.map((b) => teilKey(r, b))];
  if (teile.length === s.teile.length && teile.every((t) => s.teile.includes(t))) return;
  const dazu = teile.some((t) => !s.teile.includes(t));
  const da = (karte) => (karte === 'pause' ? !dazu : istGangKey(karte) || teile.includes(teilVon(karte)));
  s.teile = teile;
  s.fertig = s.fertig.filter(da);
  s.bekannt = [...(andere.length ? s.bekannt ?? [] : []).filter(fremd), ...schrittKeys(r, gewaehlt)];
  if (s.verlauf) s.verlauf = s.verlauf.filter(da);
  for (const feld of ['vorher', 'unterbrochen']) if (s[feld] && !istGangKey(s[feld]) && !teile.includes(s[feld])) delete s[feld];
  for (const feld of ['ansicht', 'platz', 'ruecknahme', 'ausPause']) delete s[feld];
  if (s.jetzt != null && !da(s.jetzt)) delete s.jetzt; // die Kochfolge bestimmt die nächste Karte
}
