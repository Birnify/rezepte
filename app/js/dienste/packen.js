// Text für einen Link klein machen und wieder auspacken: verdichtet mit `CompressionStream`, als base64url. Vorn steht, wie:
// „p" gepackt (zlib, mit Prüfsumme: Abgeschnittenes und Verändertes fällt auf), „u" ungepackt, wo der Browser nicht verdichten kann.

/** Größer wird kein Stand. Ein fremder Link könnte sich sonst zu Gigabytes entfalten. */
const HOECHSTENS = 100_000;

/** Dieser Browser kann nicht entpacken (vor iOS 16.4); am Link liegt es nicht. */
export class KannNichtEntpacken extends Error { name = 'KannNichtEntpacken'; }

const alsText = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
  .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const ausText = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (z) => z.charCodeAt(0));

/** Durch einen Umwandler schicken; wirft, sobald es zu viel wird oder nicht passt. */
async function schicke(bytes, umwandler) {
  const leser = new Blob([bytes]).stream().pipeThrough(umwandler).getReader();
  const stuecke = [];
  let laenge = 0;
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    laenge += value.length;
    if (laenge > HOECHSTENS) {
      leser.cancel().catch(() => {});
      throw new Error('Der Link ist zu groß.');
    }
    stuecke.push(value);
  }
  return new Uint8Array(await new Blob(stuecke).arrayBuffer());
}

export async function packe(text) {
  const bytes = new TextEncoder().encode(text);
  if (!globalThis.CompressionStream) return `u${alsText(bytes)}`;
  return `p${alsText(await schicke(bytes, new CompressionStream('deflate')))}`;
}

/** Wirft, wenn sich der Text nicht entpacken lässt. */
export async function entpacke(gepackt) {
  const bytes = ausText(gepackt.slice(1));
  const lies = (b) => new TextDecoder('utf-8', { fatal: true }).decode(b);
  if (gepackt[0] === 'u') return lies(bytes);
  if (gepackt[0] !== 'p') throw new Error('unbekannte Packung');
  if (!globalThis.DecompressionStream) throw new KannNichtEntpacken();
  return lies(await schicke(bytes, new DecompressionStream('deflate')));
}
