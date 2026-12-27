// QR-Code nach ISO/IEC 18004, selbst geschrieben, ohne Paket: Text als Bytes (UTF-8), Größen 1 bis 40, alle vier Stufen der
// Fehlerkorrektur. Rechnet nur; das Bild daraus macht ui/qrbild.js. test/qr.test.mjs vergleicht mit Mustern eines fremden Erzeugers.

/** Je Stufe: Kennzahl im Code, Prüfbytes je Block und Zahl der Blöcke, beides nach Größe 1 bis 40 (Tabelle 9 der Norm). */
const STUFEN = {
  L: { bits: 1,
    pruef: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    bloecke: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25] },
  M: { bits: 0,
    pruef: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    bloecke: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49] },
  Q: { bits: 3,
    pruef: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    bloecke: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68] },
  H: { bits: 2,
    pruef: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    bloecke: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81] }
};

/** Wie viele Bytes (Daten und Prüfbytes) ein Code dieser Größe fasst. */
function fassung(groesse) {
  let felder = (16 * groesse + 128) * groesse + 64;
  if (groesse >= 2) {
    const marken = Math.floor(groesse / 7) + 2;
    felder -= (25 * marken - 10) * marken - 55;
    if (groesse >= 7) felder -= 36;
  }
  return Math.floor(felder / 8);
}
const datenBytes = (groesse, { pruef, bloecke }) => fassung(groesse) - pruef[groesse - 1] * bloecke[groesse - 1];
/** Kennung „Bytes" (4 Bit) und die Länge davor. */
const kopfBits = (groesse) => (groesse < 10 ? 12 : 20);
const passt = (laenge, groesse, stufe) => kopfBits(groesse) + laenge * 8 <= datenBytes(groesse, stufe) * 8;

// ---------- Fehlerkorrektur: Reed-Solomon über GF(256) mit dem Polynom 0x11D ----------

const HOCH = [];
const LOG = [];
for (let i = 0, x = 1; i < 255; i++) { HOCH[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11D; }
const mal = (a, b) => (a && b ? HOCH[(LOG[a] + LOG[b]) % 255] : 0);

/** Der Teiler (x − 1)(x − 2)(x − 4)… ohne die führende 1. */
function teiler(grad) {
  const p = [...Array(grad - 1).fill(0), 1];
  for (let i = 0; i < grad; i++) for (let j = 0; j < grad; j++) p[j] = mal(p[j], HOCH[i]) ^ (p[j + 1] ?? 0);
  return p;
}
export function pruefBytes(daten, grad) {
  const p = teiler(grad);
  const rest = Array(grad).fill(0);
  for (const b of daten) {
    const f = b ^ rest.shift();
    rest.push(0);
    p.forEach((k, i) => { rest[i] ^= mal(k, f); });
  }
  return rest;
}

/** Kopf, Text und Füllung als Bytes, in Blöcke geteilt, mit Prüfbytes versehen und verschränkt. */
function alsBytes(text, groesse, stufe) {
  const platz = datenBytes(groesse, stufe);
  const bits = [];
  const schreibe = (wert, n) => { for (let i = n - 1; i >= 0; i--) bits.push((wert >>> i) & 1); };
  schreibe(4, 4);
  schreibe(text.length, kopfBits(groesse) - 4);
  for (const b of text) schreibe(b, 8);
  schreibe(0, Math.min(4, platz * 8 - bits.length));
  schreibe(0, (8 - (bits.length % 8)) % 8);
  for (let f = 0xEC; bits.length < platz * 8; f ^= 0xEC ^ 0x11) schreibe(f, 8);
  const daten = Array.from({ length: platz }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));

  const n = stufe.bloecke[groesse - 1];
  const grad = stufe.pruef[groesse - 1];
  const kurz = Math.floor(platz / n);
  const lange = platz % n; // die letzten Blöcke haben ein Datenbyte mehr
  const bloecke = [];
  for (let i = 0, ab = 0; i < n; i++) {
    const bis = ab + kurz + (i >= n - lange ? 1 : 0);
    bloecke.push(daten.slice(ab, bis));
    ab = bis;
  }
  const pruef = bloecke.map((b) => pruefBytes(b, grad));
  const verschraenkt = (listen, laenge) => Array.from({ length: laenge }, (_, i) => listen.map((l) => l[i])).flat().filter((b) => b !== undefined);
  return [...verschraenkt(bloecke, kurz + 1), ...verschraenkt(pruef, grad)];
}

// ---------- Muster ----------

/** Mittelpunkte der kleinen Ausrichtungsmarken auf einer Achse. */
function ausrichtung(groesse) {
  if (groesse === 1) return [];
  const n = Math.floor(groesse / 7) + 2;
  const schritt = groesse === 32 ? 26 : Math.ceil((groesse * 4 + 4) / (n * 2 - 2)) * 2;
  return [6, ...Array.from({ length: n - 1 }, (_, i) => groesse * 4 + 10 - (n - 2 - i) * schritt)];
}

/** `wert` mit angehängtem Rest der Teilung durch `polynom` (Grad `grad`). */
function mitRest(wert, grad, polynom) {
  let rest = wert;
  for (let i = 0; i < grad; i++) rest = (rest << 1) ^ ((rest >>> (grad - 1)) * polynom);
  return (wert << grad) | rest;
}

const MASKEN = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
];

/** Alles, was nicht Daten ist: { bild, fest }, beide als Zeilen; `fest` sagt, welche Felder vergeben sind. */
function geruest(groesse) {
  const n = groesse * 4 + 17;
  const bild = Array.from({ length: n }, () => Array(n).fill(false));
  const fest = Array.from({ length: n }, () => Array(n).fill(false));
  const setze = (x, y, an) => {
    if (x < 0 || y < 0 || x >= n || y >= n) return;
    bild[y][x] = an;
    fest[y][x] = true;
  };
  for (let i = 0; i < n; i++) { setze(6, i, i % 2 === 0); setze(i, 6, i % 2 === 0); }
  const ringe = (mx, my, weite, dunkel) => {
    for (let dy = -weite; dy <= weite; dy++) for (let dx = -weite; dx <= weite; dx++) setze(mx + dx, my + dy, dunkel(Math.max(Math.abs(dx), Math.abs(dy))));
  };
  for (const [x, y] of [[3, 3], [n - 4, 3], [3, n - 4]]) ringe(x, y, 4, (d) => d !== 2 && d !== 4);
  const achse = ausrichtung(groesse);
  const ende = achse.at(-1);
  for (const x of achse) {
    for (const y of achse) if (!((x === 6 && y === 6) || (x === 6 && y === ende) || (x === ende && y === 6))) ringe(x, y, 2, (d) => d !== 1);
  }
  if (groesse >= 7) {
    const bits = mitRest(groesse, 12, 0x1F25);
    for (let i = 0; i < 18; i++) {
      const [a, b] = [n - 11 + (i % 3), Math.floor(i / 3)];
      setze(a, b, ((bits >>> i) & 1) === 1);
      setze(b, a, ((bits >>> i) & 1) === 1);
    }
  }
  return { n, bild, fest, setze };
}

/** Stufe und Maske, zweimal neben den Suchmarken. */
function schreibeFormat({ n, setze }, stufe, maske) {
  const bits = mitRest((stufe.bits << 3) | maske, 10, 0x537) ^ 0x5412;
  const an = (i) => ((bits >>> i) & 1) === 1;
  for (let i = 0; i < 15; i++) {
    const stelle = i < 6 ? i : i < 8 ? i + 1 : null;
    if (stelle != null) setze(8, stelle, an(i)); else setze(i === 8 ? 7 : 14 - i, 8, an(i));
    if (i < 8) setze(n - 1 - i, 8, an(i)); else setze(8, n - 15 + i, an(i));
  }
  setze(8, n - 8, true);
}

/** Die Bytes im Zickzack von rechts unten nach links oben in die freien Felder legen. */
function legeDaten({ n, bild, fest }, bytes) {
  let i = 0;
  for (let rechts = n - 1; rechts >= 1; rechts -= 2) {
    if (rechts === 6) rechts = 5;
    const hinauf = ((rechts + 1) & 2) === 0;
    for (let v = 0; v < n; v++) {
      const y = hinauf ? n - 1 - v : v;
      for (const x of [rechts, rechts - 1]) {
        if (fest[y][x] || i >= bytes.length * 8) continue;
        bild[y][x] = ((bytes[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
        i++;
      }
    }
  }
}

/** Strafpunkte eines Bildes: lange Läufe, Blöcke, Folgen wie eine Suchmarke, ungleich viel Schwarz und Weiß. */
function strafe(bild) {
  const n = bild.length;
  const spalten = bild.map((_, x) => bild.map((zeile) => zeile[x]));
  let punkte = 0;
  for (const linie of [...bild, ...spalten]) {
    const text = linie.map(Number).join('');
    for (const [lauf] of text.matchAll(/0{5,}|1{5,}/g)) punkte += lauf.length - 2;
    const mitRand = `0000${text}0000`; // der helle Rand zählt mit
    for (let i = 0; i + 11 <= mitRand.length; i++) if (['10111010000', '00001011101'].includes(mitRand.slice(i, i + 11))) punkte += 40;
  }
  for (let y = 1; y < n; y++) {
    for (let x = 1; x < n; x++) if (bild[y][x] === bild[y][x - 1] && bild[y][x] === bild[y - 1][x] && bild[y][x] === bild[y - 1][x - 1]) punkte += 3;
  }
  const dunkel = bild.flat().filter(Boolean).length;
  return punkte + Math.floor(Math.abs(dunkel * 20 - n * n * 10) / (n * n)) * 10;
}

function mitMaske({ bild, fest }, maske) {
  bild.forEach((zeile, y) => zeile.forEach((an, x) => { if (!fest[y][x] && MASKEN[maske](x, y)) zeile[x] = !an; }));
}

/**
 * Der Code als Zeilen von Wahrheitswerten (true: dunkel), ohne hellen Rand; null, wenn der Text in keinen passt. Gewählt
 * werden die kleinste Größe für `stufe`, die höchste Fehlerkorrektur, die darin noch Platz hat, und die Maske mit den
 * wenigsten Strafpunkten. `groesse` und `maske` fest vorgeben: für den Vergleich im Test (dann bleibt es bei `stufe`).
 */
export function qrCode(text, { stufe = 'L', groesse, maske } = {}) {
  const bytes = new TextEncoder().encode(text);
  let wahl = STUFEN[stufe];
  const g = groesse ?? Array.from({ length: 40 }, (_, i) => i + 1).find((x) => passt(bytes.length, x, wahl));
  if (!g || !passt(bytes.length, g, wahl)) return null;
  if (groesse == null) wahl = ['H', 'Q', 'M', 'L'].map((s) => STUFEN[s]).find((s) => passt(bytes.length, g, s));
  const inhalt = alsBytes(bytes, g, wahl);
  const zeichne = (m) => {
    const flaeche = geruest(g);
    schreibeFormat(flaeche, wahl, m);
    legeDaten(flaeche, inhalt);
    mitMaske(flaeche, m);
    return flaeche.bild;
  };
  if (maske != null) return zeichne(maske);
  return MASKEN.map((_, m) => zeichne(m)).map((bild) => ({ bild, punkte: strafe(bild) })).reduce((a, b) => (b.punkte < a.punkte ? b : a)).bild;
}
