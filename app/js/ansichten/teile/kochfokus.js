// Fokus im Kochmodus (konzept-verbesserung.md 12.1): Nach jedem Kartenwechsel geht er auf die Karte, die „Schritt 5 von 24"
// heißt, und ein Bildschirmleser liest sie vor. Verschwindet ein Knopf, geht er auf den Nachbarn, nie auf die Seite.
let gezeigt = null; // die zuletzt gezeichnete Karte
let neu = false;
let getippt = null; // Knopf, der beim nächsten Zeichnen verschwunden sein kann: { aktion, key }

const KARTE = '#kochkarte, #satzflaeche';
const RUECKGAENGIG = '[data-aktion="zuruecknehmen"]';
const NACHBARN = {
  tonAn: ['.timerplatz button', '.timerblock button'],
  tonAus: ['.timerplatz button', '.timerblock button'],
  kochNeben: [RUECKGAENGIG, '[data-aktion="kochNeben"]'],
  timerStart: ['[data-aktion="timerEnde"]'],
  timerEnde: [RUECKGAENGIG],
  zuruecknehmen: ['[data-aktion="kochNeben"]', '[data-aktion="timerEnde"]']
};

/** Bei jedem Zeichnen aufrufen. */
export function merkeFokuskarte(id, bild) {
  const karte = `${id}|${bild.karte?.key ?? 'pause'}`;
  neu = karte !== gezeigt;
  gezeigt = karte;
}

/** Beim Tippen: Das iPhone gibt einem angetippten Knopf keinen Fokus, deshalb merkt ihn sich der Kochmodus. */
export const merkeTipp = ({ dataset }) => { getippt = { aktion: dataset.aktion, key: dataset.key }; };

/** Beim Verlassen des Kochmodus. */
export function vergissFokus() {
  gezeigt = null;
  getippt = null;
}

const sichtbar = (auswahl) => [...document.querySelectorAll(auswahl)].find((el) => el.getClientRects().length);

/** Wohin nach dem Zeichnen, oder null, wenn der Fokus bleiben soll. `vorher`: was ihn hatte ({ aktion, key, id }). */
export function fokusZiel(vorher) {
  const tipp = getippt;
  getippt = null;
  // Wer mit den Pfeiltasten durch die Schritte geht, bleibt auf dem Balken.
  if (neu && vorher?.id !== 'fortschritt') return sichtbar(KARTE);
  const weg = tipp || (vorher?.aktion ? vorher : null);
  const da = document.activeElement;
  if (!weg || (da && da !== document.body)) return null;
  const eigener = weg.key ? [`.timerblock [data-key="${CSS.escape(weg.key)}"]`] : [];
  for (const auswahl of [...eigener, ...(NACHBARN[weg.aktion] || [])]) {
    const ziel = sichtbar(auswahl);
    if (ziel) return ziel;
  }
  return sichtbar(KARTE);
}
