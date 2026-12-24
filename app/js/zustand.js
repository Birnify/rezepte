const SCHLUESSEL = 'rezepte.zustand';
const LEER = { portionen: {}, termin: null, erledigt: {}, einkauf: {}, einkaufRezept: null, bereit: {}, kochen: {}, timer: [] };

function laden() {
  try {
    return { ...structuredClone(LEER), ...JSON.parse(localStorage.getItem(SCHLUESSEL) || '{}') };
  } catch {
    return structuredClone(LEER);
  }
}

export const z = laden();

export function speichern() {
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify(z)); } catch { /* privater Modus: nur im Speicher */ }
}

export const einkaufStand = (rid) => (z.einkauf[rid] ||= { zukauf: {}, auswahl: {} });
