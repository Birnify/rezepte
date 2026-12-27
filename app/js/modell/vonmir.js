// Was der Koch selbst zu einem Rezept festhält: Sterne, Notiz und wann er es gekocht hat (konzept-verbesserung.md 9.3).
//
//   vonMir  { Rezept: { sterne: { wert, um }, notiz: { wert, um }, gekocht: ['2026-12-24', …] } }
//           `wert` null: wieder entfernt; das muss sich gegen eine ältere Sicherung durchsetzen. `um`: wann geändert (ms).
//           `gekocht`: aufsteigend, jeder Tag einmal. Alles darf fehlen.
// `bewertung`, `gekocht` und `notizen` in der Rezeptdatei sind etwas anderes: Sie gehören zum Rezept und kommen mit der App.
import { isoTag, NOTIZ_HOECHSTENS } from '../helfer.js';
import { z, speichern } from './stand.js';

/** { sterne (1–5 oder null), notiz (Text, auch leer), zuletzt (Datum oder null), wieOft } */
export function vonMir(r) {
  const { sterne, notiz, gekocht = [] } = z.vonMir[r.id] ?? {};
  return { sterne: sterne?.wert ?? null, notiz: notiz?.wert ?? '', zuletzt: gekocht.at(-1) ?? null, wieOft: gekocht.length };
}

const setze = (r, feld, wert, jetzt) => {
  z.vonMir[r.id] = { ...z.vonMir[r.id], [feld]: { wert, um: jetzt } };
  speichern();
};

/** `wert`: 1 bis 5, oder null für „keine Bewertung". */
export function setzeSterne(r, wert, jetzt = Date.now()) {
  if (wert !== vonMir(r).sterne) setze(r, 'sterne', wert, jetzt);
}

/** Auf die Länge gebracht, ohne ein Zeichen zu zerschneiden. */
const gekuerzt = (text) => {
  let n = NOTIZ_HOECHSTENS;
  if (text.length > n && /[\uD800-\uDBFF]/.test(text[n - 1])) n -= 1;
  return text.slice(0, n).trim();
};
export function setzeNotiz(r, text, jetzt = Date.now()) {
  const notiz = gekuerzt(text.replace(/\r\n?/g, '\n').trim());
  if (notiz !== vonMir(r).notiz) setze(r, 'notiz', notiz || null, jetzt);
}

/**
 * Teile sind fertig geworden: Gilt das Gericht damit als gekocht? Ja mit dem letzten Teil des Rezepts („… und Anrichten") oder
 * wenn im Plan alles erledigt ist (`ganz`). So zählt eine Gans, die über drei Tage entsteht, einmal. Speichert nicht.
 */
export function merkeGekocht(r, teile, ganz, jetzt = Date.now()) {
  const alt = z.vonMir[r.id]?.gekocht ?? [];
  const esstag = z.plan.find((e) => e.rezept === r.id)?.datum;
  const letzter = teile.includes(r.bausteine.at(-1));
  // Ein Teil, der nach dem Anrichten noch fertig wird, zählt nicht als zweites Mal.
  if (!letzter && !(ganz && !alt.some((tag) => esstag && tag >= esstag))) return;
  z.vonMir[r.id] = { ...z.vonMir[r.id], gekocht: [...new Set([...alt, isoTag(new Date(jetzt))])].sort() };
}

/** Der neuere von zwei Einträgen { wert, um }; bei gleicher Zeit der eigene. */
const neuerer = (hier, dort) => (!hier || (dort && dort.um > hier.um) ? dort : hier);
const ohneFehlende = (x) => Object.fromEntries(Object.entries(x).filter(([, wert]) => wert !== undefined));

/**
 * Zwei Stände von `vonMir` zusammenführen, je Rezept: Bei Sternen und Notiz gilt der neuere Eintrag, Kochtage kommen zusammen.
 * Ein Zeitpunkt aus der Zukunft (falsch gestellte Uhr) gilt als jetzt, sonst ließe sich der Eintrag nie mehr ändern.
 */
export function fuehreZusammen(hier, dort, jetzt = Date.now()) {
  const nichtSpaeter = (x) => x && { ...x, um: Math.min(x.um, jetzt) };
  return Object.fromEntries(Object.keys({ ...hier, ...dort }).map((rid) => {
    const [a, b] = [hier[rid] ?? {}, dort[rid] ?? {}];
    const tage = [...new Set([...(a.gekocht ?? []), ...(b.gekocht ?? [])])].sort();
    return [rid, ohneFehlende({
      sterne: neuerer(a.sterne, nichtSpaeter(b.sterne)), notiz: neuerer(a.notiz, nichtSpaeter(b.notiz)), gekocht: tage.length ? tage : undefined
    })];
  }));
}

/** Steht in einem Stand etwas davon? Entferntes zählt nicht. */
export const hatVonMir = (stand = z) => Object.values(stand.vonMir ?? {})
  .some(({ sterne, notiz, gekocht }) => sterne?.wert || notiz?.wert || gekocht?.length);
