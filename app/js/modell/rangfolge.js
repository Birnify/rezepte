// Was im Kochmodus am Tablet weicht, wenn der Platz nicht reicht (Konzept „Was immer sichtbar bleibt").

/** Schriftgrößen des Satzes in px, die größte zuerst. */
export const SATZSTUFEN = [56, 48, 40];
/** Wie viel gewichen ist: 1 „Danach", 2 zweite Zeile der Timer, 3 übrige Timer eingeklappt, 4 flache Zutatenzeilen. */
export const WEICHSTUFEN = [0, 1, 2, 3, 4];
/** So viele Zutaten des Schritts bleiben immer stehen. */
export const MINDEST_ZUTATEN = 3;

/**
 * Die erste Aufteilung { satz, weg, zutaten }, für die `passt` wahr ist. Der Satz bleibt so groß wie möglich: Erst
 * weicht alles andere, dann wird er kleiner; was bei der gefundenen Größe wieder Platz hat, bleibt stehen. Zuletzt
 * werden Zutaten ausgelassen. Reicht auch das nicht, kommt die knappste Aufteilung mit `passt: false`.
 * `saetze`: die erlaubten Größen; `zutaten`: Zahl der Zutaten dieses Schritts.
 */
export function waehleRang({ saetze = SATZSTUFEN, zutaten }, passt) {
  for (const satz of saetze) {
    for (const weg of WEICHSTUFEN) {
      const wahl = { satz, weg, zutaten };
      if (passt(wahl)) return { ...wahl, passt: true };
    }
  }
  const knapp = { satz: saetze.at(-1), weg: WEICHSTUFEN.at(-1) };
  const wenigste = Math.min(MINDEST_ZUTATEN, zutaten);
  for (let n = zutaten - 1; n >= wenigste; n--) {
    if (passt({ ...knapp, zutaten: n })) return { ...knapp, zutaten: n, passt: true };
  }
  return { ...knapp, zutaten: wenigste, passt: false };
}

/**
 * Wie eng Kopf, Abstände und Knöpfe am Tablet stehen, wenn der Satz auch in der kleinsten Stufe nicht passt:
 * 1 kleinere Abstände und flachere Knöpfe, 2 auch ohne Restzeit, 3 auch ohne
 * Wechselblock (der Teil steht im Kopf). Satz und Hinweis werden nie abgeschnitten.
 */
export const ENGSTUFEN = [0, 1, 2, 3];

/**
 * Quer hat der Satz seine eigene Spalte: Erst wird er kleiner, dann rückt alles andere zusammen. `stufen`: die erlaubten
 * Engstufen. Liefert { satz, eng, passt }.
 */
export function waehleQuer(passt, stufen = ENGSTUFEN) {
  const wege = [...SATZSTUFEN.map((satz) => ({ satz, eng: stufen[0] })), ...stufen.slice(1).map((eng) => ({ satz: SATZSTUFEN.at(-1), eng }))];
  const wahl = wege.find((w) => passt(w));
  return { ...(wahl || wege.at(-1)), passt: !!wahl };
}

/**
 * Dasselbe am Telefon, in dieser Reihenfolge: { satz, zu }; `zu`: die Zutaten des Schritts als eine Zeile.
 * Zugeklappt darf der Satz wieder die Grundgröße haben, 30 px bleibt die Ausnahme.
 */
const TELEFON = [{ satz: 34, zu: false }, { satz: 30, zu: false }, { satz: 34, zu: true }, { satz: 30, zu: true }];
/** Die erste Aufteilung, für die `passt` wahr ist, sonst die knappste mit `passt: false`. */
export function waehleTelefon(passt) {
  const wahl = TELEFON.find((w) => passt(w));
  return { ...(wahl || TELEFON.at(-1)), passt: !!wahl };
}

/** Der Griff des Fortschrittsbalkens, um `anteil` der Schiene gezogen: der Schritt darunter (0 bis n-1). */
export const schrittAmGriff = (start, anteil, n) => Math.min(n - 1, Math.max(0, start + Math.round(anteil * n)));
