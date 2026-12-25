// Gespeicherter Stand dieses Geräts. Einzige Stelle, die den Browserspeicher anfasst.
const SCHLUESSEL = 'rezepte.zustand';
const LEER = { portionen: {}, plan: [], erledigt: {}, einkauf: {}, bereit: {}, kochen: {}, timer: [] };

/**
 * Alte Stände: ein einzelner Termin und die Vorauswahl werden zu Plan-Einträgen, der gemerkte Einzel-Einkauf entfällt,
 * der Kochstand hängt jetzt an der Liste der Bausteine.
 */
export function uebernehmen(stand) {
  const lege = (rid, datum, zeit) => {
    if (rid && !stand.plan.some((e) => e.rezept === rid)) stand.plan.push({ rezept: rid, datum, zeit: zeit || '19:00', tage: {} });
  };
  lege(stand.termin?.rezept, stand.termin?.datum || null, stand.termin?.zeit);
  lege(stand.planRezept, null);
  delete stand.termin;
  delete stand.planRezept;
  delete stand.einkaufRezept;
  for (const [rid, s] of Object.entries(stand.kochen)) {
    if (s?.schluessel != null) stand.kochen[rid] = { [s.schluessel]: { i: s.i } };
  }
  return stand;
}

/** Gespeicherten Text in einen vollständigen Stand verwandeln; Unlesbares ergibt den leeren Stand. */
export function ausText(text) {
  try {
    return uebernehmen({ ...structuredClone(LEER), ...JSON.parse(text || '{}') });
  } catch {
    return structuredClone(LEER);
  }
}

/** Ohne Speicher (privater Modus, Node) beginnt die App leer. */
function gespeichert() {
  try { return localStorage.getItem(SCHLUESSEL); } catch { return null; }
}

export const z = ausText(gespeichert());

export function speichern() {
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify(z)); } catch { /* privater Modus: nur im Speicher */ }
}

/** Einkaufsentscheidungen je Liste (Rezept-ID oder '*' für den ganzen Plan). */
export const einkaufStand = (rid) => (z.einkauf[rid] ||= { zukauf: {}, auswahl: {} });
