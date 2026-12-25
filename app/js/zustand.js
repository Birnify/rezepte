const SCHLUESSEL = 'rezepte.zustand';
const LEER = { portionen: {}, plan: [], erledigt: {}, einkauf: {}, einkaufRezept: null, bereit: {}, kochen: {}, timer: [] };

/** Alte Stände: ein einzelner Termin und die Vorauswahl werden zu Plan-Einträgen. */
function uebernehmen(stand) {
  const lege = (rid, datum, zeit) => {
    if (rid && !stand.plan.some((e) => e.rezept === rid)) stand.plan.push({ rezept: rid, datum, zeit: zeit || '19:00', tage: {} });
  };
  lege(stand.termin?.rezept, stand.termin?.datum || null, stand.termin?.zeit);
  lege(stand.planRezept, null);
  delete stand.termin;
  delete stand.planRezept;
  return stand;
}

function laden() {
  try {
    return uebernehmen({ ...structuredClone(LEER), ...JSON.parse(localStorage.getItem(SCHLUESSEL) || '{}') });
  } catch {
    return structuredClone(LEER);
  }
}

export const z = laden();

export function speichern() {
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify(z)); } catch { /* privater Modus: nur im Speicher */ }
}

export const einkaufStand = (rid) => (z.einkauf[rid] ||= { zukauf: {}, auswahl: {} });
