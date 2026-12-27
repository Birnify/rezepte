// „Rest lesen": Ob der Koch eine Karte ganz gesehen hat, und was bis dahin gesperrt ist (konzept-verbesserung.md 1.3).
// Flüchtig: Nach einem Neuladen wird neu gelesen; im gespeicherten Stand steht davon nichts.

/** Diese Kartenaktionen beginnen etwas oder verlassen die Karte. „Ton aus", „Timer beenden" und „Zurück" gehen immer. */
const ERST_LESEN = ['jetztMachen', 'laenger'];
export const erstLesen = (art) => ERST_LESEN.includes(art);

const ohneUhr = (text) => text.replace(/\d+(:\d\d)+/g, '');

/** Was auf der Karte zu lesen ist. Timer gehören nicht dazu: Kommt nur eine Zeile unten hinzu, bleibt die Karte gesehen. */
export function leseText({ karte, pause }) {
  if (karte) return JSON.stringify([karte.key, karte.satz, karte.hinweise]);
  const { satz, dann, zurueckgestellt, ausserdem } = pause;
  return JSON.stringify(['pause', ohneUhr(satz), dann?.titel, dann?.satz, zurueckgestellt.map((x) => x.text), ausserdem.map((x) => x.id)]);
}

/** Merkt sich für die gezeigte Karte, ob ihr Ende im Bild war. */
export function neuerLeser() {
  let text = null;
  let gesehen = false;
  return {
    /** Vor jedem Zeichnen; liefert, ob etwas Neues zu lesen ist. */
    zeige(bild) {
      const neu = leseText(bild);
      if (neu === text) return false;
      text = neu;
      gesehen = false;
      return true;
    },
    sah() { gesehen = true; },
    get gesehen() { return gesehen; },
    vergiss() { text = null; gesehen = false; }
  };
}
