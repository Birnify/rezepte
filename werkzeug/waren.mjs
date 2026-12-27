// Die Zutaten aller Rezepte als Einkaufsware (konzept-verbesserung.md 7.1 und 7.4). Gerechnet wird wie in der App
// (app/js/modell/posten.js). daten/umrechnung.json ist dort beschrieben, dazu gehören:
//   daten/abteilungen.json       { Abteilung: [Waren] }; die Reihenfolge ist die des Ladens
//   daten/verschieden.json       [[Waren]]: gleiches Hauptwort, absichtlich getrennt; ohne Eintrag ist das eine Warnung
//   daten/zutatennamen-v1.json   { 'rezept/teil': { heutiger Name: Name vor Stufe 11 } }; eingefroren, damit Haken einer alten Fassung passen
import './app-module.mjs';

const { daten } = await import('../app/js/modell/rezepte.js');
const { grundMenge, alsKauf, wareVon, warenwort } = await import('../app/js/modell/posten.js');
const { istVorrat } = await import('../app/js/modell/einkauf.js');

export const ABTEILUNGEN = 'daten/abteilungen.json';
export const VERSCHIEDEN = 'daten/verschieden.json';
export const ALTE_NAMEN = 'daten/zutatennamen-v1.json';

const alle = (rezepte) => rezepte.flatMap((r) => r.bausteine.flatMap((b) => [
  ...b.zutaten.map((z) => ({ r, z, vorrat: istVorrat(z) })), ...(b.zukaufen ? [{ r, z: b.zukaufen, vorrat: false }] : [])
]));
/** Mit diesen Daten rechnen, ohne sie zu behalten. */
function mitDaten(neu, tun) {
  const vorher = { ...daten };
  Object.assign(daten, neu);
  try { return tun(); } finally { Object.assign(daten, vorher); }
}

/** Waren, deren Mengen sich nicht zu einer Zeile zusammenzählen lassen, als Text je Ware. */
export const unvereinbareEinheiten = (rezepte, umrechnung) => mitDaten({ rezepte, umrechnung: umrechnung ?? {} }, () => {
  const orte = new Map(); // Ware → Posten → { wie: geschriebene Einheiten, wo: Rezepte }
  for (const { r, z } of alle(rezepte)) {
    const { menge, einheit } = grundMenge(z, 1);
    const { key, menge: gilt } = alsKauf(z.name, menge, einheit);
    if (gilt == null) continue;
    const ware = wareVon(z.name);
    const je = orte.get(warenwort(ware))?.je ?? orte.set(warenwort(ware), { ware, je: new Map() }).get(warenwort(ware)).je;
    if (!je.has(key)) je.set(key, { wie: new Set(), wo: new Set() });
    je.get(key).wie.add(z.einheit ?? 'Stück');
    je.get(key).wo.add(r.id);
  }
  return [...orte.values()].filter(({ je }) => je.size > 1).sort((a, b) => a.ware.localeCompare(b.ware, 'de')).map(({ ware, je }) => {
    const liste = [...je.values()].sort((a, b) => b.wo.size - a.wo.size)
      .map(({ wie, wo }) => `${[...wie].join('/')} in ${[...wo].slice(0, 3).join(', ')}${wo.size > 3 ? ` und ${wo.size - 3} mehr` : ''}`).join('; ');
    return `„${ware}": ${liste}`;
  });
});

const hauptwort = (ware) => warenwort(ware.split(',')[0]);

/** Warnungen: Hauptwort in mehreren Schreibweisen, Ware ohne Abteilung oder mit mehreren, Eintrag ohne Zutat, mal Vorrat und mal nicht. */
export const pruefeWaren = (rezepte, { umrechnung, vorrat, abteilungen, verschieden }) => mitDaten({ rezepte, umrechnung, vorrat }, () => {
  const waren = new Map();
  for (const { r, z, vorrat: da } of alle(rezepte)) {
    const wort = warenwort(wareVon(z.name));
    if (!waren.has(wort)) waren.set(wort, { name: wareVon(z.name), wo: r.id, vorrat: new Set() });
    waren.get(wort).vorrat.add(da);
  }
  const warnungen = [];
  const gruppen = new Map();
  for (const { name } of waren.values()) gruppen.set(hauptwort(name), [...(gruppen.get(hauptwort(name)) ?? []), name]);
  const getrennt = verschieden.map((liste) => new Set(liste.map(warenwort)));
  for (const namen of gruppen.values()) {
    if (namen.length < 2 || getrennt.some((g) => namen.every((n) => g.has(warenwort(n))))) continue;
    warnungen.push(`Gleiches Hauptwort: ${namen.map((n) => `„${n}"`).join(', ')}. Angleichen, in daten/umrechnung.json als eine Ware führen („kauf") oder in ${VERSCHIEDEN} als verschieden eintragen.`);
  }
  const zugeordnet = Object.values(abteilungen).flat().map(warenwort);
  for (const [wort, { name, wo, vorrat: arten }] of waren) {
    const n = zugeordnet.filter((x) => x === wort).length;
    if (n !== 1) warnungen.push(`${ABTEILUNGEN}: „${name}" (${wo}) ${n ? `steht ${n}-mal da` : 'hat keine Abteilung'}.`);
    if (arten.size > 1) warnungen.push(`daten/vorrat.json: „${name}" ist mal Vorrat und mal nicht.`);
  }
  for (const wort of zugeordnet) if (!waren.has(wort)) warnungen.push(`${ABTEILUNGEN}: „${wort}" kommt in keinem Rezept vor.`);
  return warnungen;
});
