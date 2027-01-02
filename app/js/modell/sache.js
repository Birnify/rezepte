// Die Sache eines Kochschritts: das, was gerade entsteht, Jus, Püree oder Ravioli (konzept-sachen.md). `sache` am Schritt nennt einen Teil desselben
// Rezepts oder einen Eintrag in `sachen` am Rezept ([{ id, name, bild? }]). Ohne Angabe ist es der Teil selbst. Ein Eintrag mit der ID
// eines Teils gibt diesem im Kochmodus einen kurzen Namen und, wenn er eines nennt, ein anderes Foto. Rein, ohne Blick in den Stand.
import { baustein, gerichtVon } from './rezepte.js';

const foto = ({ bild, bildfarbe }) => ({ bild, ...(bildfarbe && { bildfarbe }) });

/**
 * { id, name, bild, bildfarbe?, farbe, kuerzel?, eigen }, aufgelöst im Rezept des Teils `b`; `r` darf ein Menü als Gericht sein. `bildfarbe` gehört zum Foto
 * (Platzhalter und Vorschaubild). `eigen`: Es ist nicht einfach der Teil `b` unter seinem normalen Namen. Eine unbekannte ID gilt als
 * keine Angabe. Ohne `schritt`: der Teil, mit seinem kurzen Namen.
 */
export function schrittSache(r, b, schritt) {
  const seins = gerichtVon(r, b);
  // Die Gang-Karte gehört zum Gericht, nicht zu einer seiner Sachen.
  const eintragFuer = (id) => (b.gericht ? undefined : seins?.sachen?.find((x) => x.id === id));
  const gesucht = schritt?.sache;
  const id = gesucht && (eintragFuer(gesucht) || baustein(seins, gesucht)) ? gesucht : b.id;
  const eintrag = eintragFuer(id);
  const teil = id === b.id ? b : baustein(seins, id);
  const name = eintrag?.name || (teil ?? b).name;
  const { farbe, kuerzel } = teil ?? { farbe: b.farbe };
  const mitBild = [eintrag, teil, b, seins].find((x) => x?.bild);
  return { id, name, ...(mitBild ? foto(mitBild) : { bild: null }), farbe, ...(kuerzel && { kuerzel }), eigen: id !== b.id || name !== b.name };
}

/** Meinen zwei Schritte (aus `kochSchritte`) dieselbe Sache? Gleiche IDs in zwei Gerichten eines Menüs sind verschiedene, eine Gang-Karte ist nie eine Sache ihres Gerichts. */
export const gleicheSache = (r, x, y) => !x.b.gericht === !y.b.gericht && gerichtVon(r, x.b) === gerichtVon(r, y.b) && schrittSache(r, x.b, x).id === schrittSache(r, y.b, y).id;

/** Wie der Timer dieses Schritts heißt: `timername`, sonst nach der Sache, und die ist ohne Angabe der Teil. */
export const timerName = (r, b, schritt) => schritt?.timername || schrittSache(r, b, schritt).name;
