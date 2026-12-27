// Die Einstiege: Alles, was von außen eine Handlung auslöst (Aktion, Wischen, Balken, „Rückgängig", Timer-Takt), läuft
// durch `sicher`. Bricht das Speichern ab, weil ein anderes Fenster schneller war, wird hier der Stand neu gelesen und
// neu gezeichnet. Dazwischen fängt niemand solche Abbrüche.
import { Veraltet, Gesperrt } from './zustand.js';

let app = { neuLesen: () => false, zeichne() {}, melde() {}, sperre() {} };
let lesungen = 0;

/** neuLesen: Stand aus dem Speicher; zeichne: Seite neu; melde: Meldung nach einem Abbruch; sperre: Seite „aktualisiert". */
export const richteEinstiegEin = (angaben) => { app = { ...app, ...angaben }; };

/** Zählt, wie oft Fremdes gelesen wurde. Wer sich etwas für später merkt („Rückgängig"), vergleicht damit. */
export const lesung = () => lesungen;

/** Den Abbruch auflösen; true, wenn es mit dem neuen Stand weitergeht. Andere Fehler fliegen weiter. */
export function loeseAuf(fehler) {
  if (fehler instanceof Veraltet) {
    try {
      if (app.neuLesen()) lesungen += 1;
      return true;
    } catch (weiterer) { return loeseAuf(weiterer); }
  }
  if (!(fehler instanceof Gesperrt)) throw fehler;
  app.sperre();
  return false;
}

function fange(fehler, still) {
  if (!loeseAuf(fehler)) return;
  app.zeichne();
  if (!still) app.melde();
}

/** `still`: ohne Meldung, weil niemand getippt hat (Timer-Takt). Nimmt auch Handlungen, die ein Versprechen liefern. */
export function sicher(tun, { still = false } = {}) {
  try {
    const ergebnis = tun();
    return typeof ergebnis?.then === 'function' ? ergebnis.catch((fehler) => fange(fehler, still)) : ergebnis;
  } catch (fehler) {
    return fange(fehler, still);
  }
}

/** Hat ein anderes Fenster etwas geändert? Dann lesen und neu zeichnen. */
export const schaueNach = () => sicher(() => {
  if (!app.neuLesen()) return;
  lesungen += 1;
  app.zeichne();
}, { still: true });
