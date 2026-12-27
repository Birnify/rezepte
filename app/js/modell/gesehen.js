// „Rest lesen": Ob der Koch eine Karte ganz gesehen hat, und was bis dahin gesperrt ist (konzept-verbesserung.md 1.3).
// Flüchtig: Nach einem Neuladen wird neu gelesen; im gespeicherten Stand steht davon nichts.

/** Diese Kartenaktionen beginnen etwas oder verlassen die Karte. „Ton aus", „Timer beenden" und „Zurück" gehen immer. */
const ERST_LESEN = ['jetztMachen', 'laenger', 'timerStarten'];
export const erstLesen = (art) => ERST_LESEN.includes(art);

const ohneUhr = (text) => text.replace(/\d+(:\d\d)+/g, '');

/** Was auf der Karte zu lesen ist. Timer gehören nicht dazu: Kommt nur eine Zeile unten hinzu, bleibt die Karte gesehen. */
export function leseText({ karte, pause }) {
  if (karte) return JSON.stringify([karte.key, karte.satz, karte.hinweise, karte.warnung]);
  const { satz, laeuft = [], dann, zurueckgestellt, ausserdem, ofen } = pause;
  return JSON.stringify(['pause', ohneUhr(satz), laeuft.map((x) => [x.satz, x.hinweise]), dann?.titel, dann?.satz, ofen?.text, zurueckgestellt.map((x) => x.text), ausserdem.map((x) => x.id)]);
}

/** Merkt sich für die gezeigte Karte, ob ihr Ende im Bild war; `ungelesen`: Rechts steht „Rest lesen". */
export function neuerLeser() {
  let text = null;
  let gesehen = false;
  let ungelesen = false;
  /** Liefert, ob „Rest lesen" damit gerade entfällt. */
  const setze = (neu) => {
    const frei = ungelesen && !neu;
    ungelesen = neu;
    return frei;
  };
  return {
    /** Vor jedem Zeichnen; liefert, ob etwas Neues zu lesen ist. */
    zeige(bild) {
      const neu = leseText(bild);
      if (neu === text) return false;
      text = neu;
      gesehen = false;
      ungelesen = false;
      return true;
    },
    /** Nach jedem Einpassen; `passt` und `seite` aus `waehleTelefon`. */
    misst({ passt, seite }) {
      if (passt) gesehen = true;
      return setze(!passt && !seite && !gesehen);
    },
    /** Das Ende der Karte war im Bild. */
    sah() {
      gesehen = true;
      return setze(false);
    },
    get gesehen() { return gesehen; },
    get ungelesen() { return ungelesen; },
    vergiss() { text = null; gesehen = false; ungelesen = false; }
  };
}

/**
 * Die Tippsperre: `alles` nach jeder Änderung bei den Knöpfen; `nachLesen`, wenn aus „Rest lesen" wieder „Weiter" wird, dann
 * nur für das, was erst nach dem Lesen geht. „Ton aus", „Timer beenden" und „Zurück" hält das Lesen nie auf.
 */
export function neueSperre(dauer = 1000) {
  let alles = 0;
  let lesen = 0;
  return {
    alles(jetzt) { alles = jetzt + dauer; },
    nachLesen(jetzt) { lesen = jetzt + dauer; },
    /** Millisekunden bis zum Ende; `nurLesen`: für einen Knopf, der erst nach dem Lesen geht. */
    /* Mehr als `dauer` kann nicht übrig sein: Wird die Uhr zurückgestellt, bliebe sonst alles gesperrt. */
    rest: (jetzt, nurLesen = false) => {
      const rest = (nurLesen ? Math.max(alles, lesen) : alles) - jetzt;
      return rest > 0 && rest <= dauer ? rest : 0;
    }
  };
}
