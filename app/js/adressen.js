// Alle Adressen der App werden hier gebaut und gelesen. Kein anderes Modul setzt eine Adresse selbst zusammen.

const entschluesselt = (teil) => {
  try { return decodeURIComponent(teil); } catch { return teil; }
};

/** Die Teile einer Adresse, z. B. ['kochen', 'huhn', 'jus']. */
export const adressTeile = (hash) => hash.replace(/^#\/?/, '').split('/').map(entschluesselt);

const seite = (...teile) => `#/${teile.filter(Boolean).map(encodeURIComponent).join('/')}`;
/** „jus,teig": jede ID einzeln kodiert, das Komma trennt. Nimmt eine Liste als Text oder als Feld. */
const mitListe = (basis, ids) => {
  const liste = [].concat(ids || []).join(',');
  return liste ? `${basis}/${liste.split(',').map(encodeURIComponent).join(',')}` : basis;
};

export const adresse = {
  seite,
  rezepte: () => seite(),
  plan: () => seite('plan'),
  rezept: (id) => seite('rezept', id),
  baustein: (id, bid) => seite('rezept', id, bid),
  /** Das ganze Rezept zum Lesen; `pruefen.mjs` sperrt „ganz" als Kennung eines Teils. */
  ganz: (id) => seite('rezept', id, 'ganz'),
  gericht: (id) => seite('plan', id),
  einkauf: (id) => seite('einkauf', id),
  bereit: (id, teile) => mitListe(seite('bereit', id), teile),
  /** `vorgang`: die Kennung des Kochvorgangs. Adressen von früher („rezept/teile") führt `routen.js` ans Ziel. */
  kochen: (vorgang) => seite('kochen', vorgang),
  /** Der Plan eines anderen Geräts; das Paket (modell/uebergabe.js) steht hinter „#" und geht an keinen Server. */
  uebernahme: (paket) => seite('uebernahme', paket),
  /** Seite zum Weitergeben, relativ zur App: Sie trägt die Vorschau (Foto, Name) und leitet in die App weiter. */
  teilen: (id, teil) => `r/${encodeURIComponent(id)}/${teil ? `?teil=${encodeURIComponent(teil)}` : ''}`
};

/** { seite, rid, rest }; `rest` ist der Baustein oder die Bausteinliste. Im Kochmodus steht in `rid` der Vorgang. */
export function lies(hash) {
  const [name, rid, rest] = adressTeile(hash);
  return { seite: name, rid, rest };
}

/** Führt der Text in die App? Fremde Eingabe kann sonst wohin zeigen. */
export const istAdresse = (text) => typeof text === 'string' && text.startsWith('#/');

/** Das Paket aus einem eingefügten Text, auch mitten aus einer Nachricht; sonst null. Vom Rest wird nichts verwendet. */
export const paketAus = (text) => /#\/uebernahme\/([\w-]+)/.exec(text ?? '')?.[1] ?? null;

/** Bereitstellen oder Kochmodus. */
export const istKochablauf = (hash) => ['bereit', 'kochen'].includes(lies(hash).seite);
