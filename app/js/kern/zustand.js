// Gespeicherter Stand dieses Geräts. Einzige Stelle, die den Browserspeicher anfasst.
// Was darin steht und wie alte Stände umgewandelt werden, beschreibt der Aufrufer: { leer, schritte }.

/**
 * Gespeicherten Text in einen vollständigen Stand verwandeln: Grundwerte ergänzen, dann jeden Schritt ausführen.
 * Unlesbares geht an `beiDefekt` und ergibt den leeren Stand.
 */
export function ausText(text, { leer, schritte }, beiDefekt) {
  try {
    const stand = { ...structuredClone(leer), ...JSON.parse(text || '{}') };
    if (Object.keys(leer).some((k) => Array.isArray(leer[k]) && !Array.isArray(stand[k]))) throw new Error('unlesbar');
    for (const schritt of schritte) schritt(stand);
    return stand;
  } catch {
    if (text) beiDefekt?.(text);
    return structuredClone(leer);
  }
}

/** Liefert { z, speichern } für den Stand unter `schluessel`. Ohne Speicher (privater Modus, Node) beginnt er leer. */
export function oeffneSpeicher(schluessel, form) {
  const lies = () => {
    try { return localStorage.getItem(schluessel); } catch { return null; }
  };
  const schreibe = (unter, text) => {
    try { localStorage.setItem(unter, text); } catch { /* privater Modus: nur im Speicher */ }
  };
  // Den Rohtext aufheben, bevor mit leerem Stand weitergearbeitet (und darüber gespeichert) wird.
  const z = ausText(lies(), form, (text) => schreibe(`${schluessel}.defekt`, text));
  return { z, speichern: () => schreibe(schluessel, JSON.stringify(z)) };
}
