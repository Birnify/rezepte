// Das Bild eines QR-Codes. Der helle Rand von vier Feldern gehört dazu: Ohne ihn finden Kameras den Code schlecht.
import { esc } from '../helfer.js';

const RAND = 4;

/** `zeilen` aus dienste/qr.js; `name` zum Vorlesen. */
export function qrBild(zeilen, name) {
  const breite = zeilen.length + 2 * RAND;
  // Je Zeile zusammenhängende dunkle Felder als ein Rechteck.
  const weg = zeilen.flatMap((zeile, y) => [...zeile.map(Number).join('').matchAll(/1+/g)]
    .map((lauf) => `M${lauf.index + RAND} ${y + RAND}h${lauf[0].length}v1h-${lauf[0].length}z`)).join('');
  return `<svg class="qrbild" role="img" aria-label="${esc(name)}" viewBox="0 0 ${breite} ${breite}" shape-rendering="crispEdges">
    <path fill="#FFFFFF" d="M0 0h${breite}v${breite}h-${breite}z"/><path fill="#000000" d="${weg}"/></svg>`;
}
