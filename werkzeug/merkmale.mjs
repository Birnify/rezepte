// Merkmale der Rezepte: Die Übersicht filtert danach, also müssen sie stimmen.
//
// „vegetarisch": nichts vom getöteten Tier unter den Zutaten, auch nicht im Fond, im Fett oder in der Würze. Milch, Ei und Honig sind
// erlaubt. Käse zählt nur dann nicht als vegetarisch, wenn es ihn unter seinem Namen nur mit tierischem Lab gibt (Parmesan, Grana Padano,
// Pecorino, Appenzeller); wo es auch mikrobielles gibt (Mozzarella, Feta, Bergkäse), entscheidet der Einkauf. Nicht betrachtet wird, womit
// Wein und Saft geklärt sind. Vorschläge in den Notizen („dazu Speck") zählen nicht.

export const MERKMALE = ['vorbereitbar', 'einfrierbar', 'vegetarisch', 'vegan'];
const HOECHSTENS = 3;

const TIER = new RegExp([
  // Fleisch und Wurst
  'rind(er|fleisch|s)', 'kalb', 'schwein', 'lamm', 'ochse(?!nherz)', 'wild(?!reis|kräuter)', '(?<!\\p{L})reh', 'hirsch', 'kaninchen', 'hack(?!t)', '(?<!frucht|tomaten)fleisch(?!tomate)',
  'steak(?!gewürz)', 'entrecôte', 'kotelett', 'kasseler', 'spareribs', 'rippchen', 'speck', 'bacon', 'guanciale', 'pancetta', 'schinken', 'salami', 'chorizo',
  'würst', 'wurst(?!kraut)', 'mettenden', 'nduja', 'ragù',
  // Geflügel
  'huhn', 'hühner', 'hähnchen', 'geflügel', '(?<!\\p{L})(gans|gänse|ente|enten|pute|puten)(?!ei)', 'wachtel(?!ei)',
  // Fisch und Meeresfrüchte
  'fisch', 'lachs', 'forelle', 'kabeljau', 'garnele', 'krabbe', 'hummer', 'muschel(?!nudel)', 'tintenfisch', 'sardelle', 'anchovi', 'bonito', 'dashi', 'worcester',
  'austern', 'shrimp', 'scampi', 'oktopus', 'calamar', 'kaviar', 'matjes', 'hering', 'makrele', 'zander', 'dorade', 'saibling', 'thunfisch', 'krebs',
  'lardo', 'coppa', 'mortadella', 'leberkäse', 'leberwurst',
  // Was daraus gekocht ist
  '(?<!gemüse|pilz)(brühe|fond)(?!ant)', 'demi-glace', 'knochen', '(?<!butter|pflanzen)schmalz', 'gelatine',
  // Käse nur mit tierischem Lab
  'parmesan', 'parmigiano', 'grana padano', 'pecorino', 'appenzeller', 'emmentaler, allgäuer', 'allgäuer emmentaler', 'bergkäse', 'gruyère', 'comté'
].join('|'), 'iu');
const ERSATZ = /vegan|vegetarisch|pflanzlich/i;

/** Die Zutaten, deretwegen ein Rezept nicht vegetarisch ist. */
export const vomTier = (r) => [...new Set(r.bausteine.flatMap((b) => (Array.isArray(b?.zutaten) ? b.zutaten : [])).map((z) => z?.name)
  .filter((name) => typeof name === 'string' && TIER.test(name) && !ERSATZ.test(name)))];

/** Verstöße kommen in `fehler`; ein vergessenes „vegetarisch" nur in `warnungen`, denn die Wortliste kennt nicht jede Zutat. */
export function pruefeMerkmale(r, datei, fehler, warnungen) {
  const hat = (m) => r.merkmale.includes(m);
  for (const m of r.merkmale) if (!MERKMALE.includes(m)) fehler.push(`${datei}: Merkmal „${m}" ist unbekannt (erlaubt: ${MERKMALE.join(', ')}).`);
  if (new Set(r.merkmale).size !== r.merkmale.length) fehler.push(`${datei}: Ein Merkmal steht doppelt.`);
  if (r.merkmale.length > HOECHSTENS) fehler.push(`${datei}: ${r.merkmale.length} Merkmale, erlaubt sind ${HOECHSTENS}.`);
  const vorab = r.bausteine.some((b) => b?.vorab?.tage >= 1);
  if (vorab !== hat('vorbereitbar')) fehler.push(`${datei}: „vorbereitbar" gehört genau dann ans Rezept, wenn ein Teil mindestens 1 Tag vorher geht (vorab.tage).`);
  if (hat('vegan') && !hat('vegetarisch')) fehler.push(`${datei}: Was vegan ist, ist auch vegetarisch.`);
  const tier = vomTier(r);
  if (hat('vegetarisch') && tier.length) fehler.push(`${datei}: „vegetarisch" trotz ${tier.join(', ')}.`);
  if (!hat('vegetarisch') && !tier.length) warnungen.push(`${datei}: keine Zutat vom Tier gefunden. Merkmal „vegetarisch" ergänzen, oder die Zutat in werkzeug/merkmale.mjs aufnehmen.`);
}
