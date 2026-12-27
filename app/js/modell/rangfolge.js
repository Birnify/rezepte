// Was im Kochmodus weicht, wenn der Platz nicht reicht: am Tablet (konzept-tablet.md, „Was immer sichtbar bleibt") und am
// Telefon (konzept-verbesserung.md 1.2).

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
 * Engstufen. `verschiebbar`: „Noch nicht fertig · 5 Min. länger" darf in die rechte Spalte (`rechts`), bevor Restzeit oder
 * Wechselblock weichen; die linke Spalte rollt nie. Liefert { satz, eng, rechts, passt }.
 */
export function waehleQuer(passt, stufen = ENGSTUFEN, verschiebbar = false) {
  const klein = SATZSTUFEN.at(-1);
  const wege = [...SATZSTUFEN.map((satz) => ({ satz, eng: stufen[0], rechts: false })),
    ...stufen.slice(1).flatMap((eng) => (verschiebbar ? eng === 1 ? [false, true] : [true] : [false]).map((rechts) => ({ satz: klein, eng, rechts })))];
  const wahl = wege.find((w) => passt(w));
  return { ...(wahl || wege.at(-1)), passt: !!wahl };
}

/**
 * Was am Telefon gewichen ist: 1 Wechselblock einzeilig, 2 Kopf in einer Zeile, 3 Zutaten als Fließzeile mit allen Mengen,
 * 4 Satz 30 statt 34 px, 5 engere Abstände. Jede Stufe enthält die davor; Satz, Hinweise, Mengen und Restzeit bleiben immer.
 */
export const TELEFONSTUFEN = [0, 1, 2, 3, 4, 5];

/**
 * Die erste Stufe, für die `passt(stufe)` wahr ist, sonst die knappste mit `passt: false`; die Karte rollt dann, und rechts
 * steht „Rest lesen". Die ganze Seite rollt stattdessen (`seite`), wenn `niedrig` ist (Telefon quer, 200 % Zoom; dort gleich
 * Satz 30 px) oder der Karte in der knappsten Stufe weniger als `MINDESTHOEHE` bleibt: `hoehe()` liefert, wie hoch sie gerade
 * ist. Liefert { stufe, passt, seite }.
 */
export function waehleTelefon(passt, niedrig = false, hoehe = () => Infinity) {
  const wahl = (niedrig ? TELEFONSTUFEN.slice(-2) : TELEFONSTUFEN).find((stufe) => passt(stufe));
  return { stufe: wahl ?? TELEFONSTUFEN.at(-1), passt: wahl != null, seite: wahl == null && (niedrig || hoehe() < MINDESTHOEHE) };
}

/** Drei Zeilen Satz mit 30 px und der Verlauf am Rand; darunter ließe sich auf der Karte nichts mehr lesen. */
export const MINDESTHOEHE = 132;

/**
 * Ob nach einer Größenänderung ohne Zeichnen neu eingepasst wird. `vorher`, `jetzt`: { breite, niedrig, seite, karte, inhalt },
 * `karte` und `inhalt` als Höhen. Rollt die ganze Seite, ist alles erreichbar: Dann bleibt der Aufbau stehen, wenn Safari
 * seine Leisten ein- oder ausfährt, und die Seite springt nicht.
 */
export function mussEinpassen(vorher, jetzt) {
  if (!vorher || vorher.breite !== jetzt.breite || vorher.niedrig !== jetzt.niedrig) return true;
  return !vorher.seite && (vorher.karte !== jetzt.karte || vorher.inhalt !== jetzt.inhalt);
}

/** Der Griff des Fortschrittsbalkens, um `anteil` der Schiene gezogen: der Schritt darunter (0 bis n-1). */
export const schrittAmGriff = (start, anteil, n) => Math.min(n - 1, Math.max(0, start + Math.round(anteil * n)));
