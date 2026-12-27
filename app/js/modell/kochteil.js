// Womit Kochfolge und Ofen rechnen: ein Teil und seine Schritte. Rein, ohne Speicher.
//
// Ein Teil: { id, b, schritte, braucht, erledigt, warten, offenBis, oben? }. `id` und `braucht` sind Schlüssel „rezept/teil",
// `erledigt`: Menge der Schritte (`key`), `warten`: laufende und abgelaufene Wartezeiten (Schritt → Ende), bis der Schritt
// danach erledigt ist, `offenBis`: Ende eines Timers am ersten offenen Schritt, `oben`: spätestes Ende laufender Timer, deren
// Rezept eine Spanne nennt (Schritt → Ende). Die Reihenfolge der Schritte sagt `nr`.
//
// Nur im Menü trägt ein Anrichten dazu (menue.js): `rang` (seine Servierzeit; kleiner geht vor), `ab` (früher beginnt es nicht),
// `ofenplan` ([{ key, grad, art, von, bis }], wann es den Ofen brauchen wird) `nach` (das Servieren des Gangs davor, auf das sein
// Schlussstück wartet), `schlussAb` (siehe `imSchlussstueck`) und `schlussUm` (vor dieser Uhrzeit beginnt es nach der Gang-Karte nicht). Eine Gang-Karte ist ein Teil mit einem einzigen Schritt (`gang: true`).

export const istFrei = (s) => !!s.timer && s.frei === true;
export const istGebunden = (s) => !!s.timer && s.frei !== true;
export const offener = (t) => t.schritte.find((s) => !t.erledigt.has(s.key)) || null;
export const teilFertig = (t) => !offener(t) && !t.warten.size;
export const teilVon = (teile, s) => teile.find((t) => t.id === s.teil);
export const mitKey = (schritte, key) => schritte.find((s) => s.key === key) || null;

/** Die Warteschritte, in deren Zeit das Rezept den Schritt legt (`waehrend`, auch über einen weiteren Warteschritt). */
export function gelegtIn(s, teile) {
  const keys = [];
  for (let x = s; x.waehrend != null;) {
    const { waehrend, nr } = x;
    x = teile.map((t) => mitKey(t.schritte, waehrend)).find(Boolean);
    if (!x || x.nr >= nr || !istFrei(x)) break;
    keys.push(x.key);
  }
  return keys;
}
