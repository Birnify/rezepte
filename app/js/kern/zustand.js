// Gespeicherter Stand dieses Geräts. Einzige Stelle der App, die den Browserspeicher anfasst (dazu nur das Startskript in
// index.html, das ohne Module auskommen muss). Was darin steht und wie alte Stände umgewandelt werden, beschreibt der
// Aufrufer: { leer, schritte, format, gueltig }.
//
// Neben den Feldern des Aufrufers trägt jeder gespeicherte Stand `format` und die laufende Nummer `nr`. Beide verwaltet nur
// diese Datei; im Objekt `z` stehen sie nicht.

/** Ein anderes Fenster hat inzwischen gespeichert: Die ganze Handlung bricht ab, nichts davon wird geschrieben. */
export class Veraltet extends Error {}
/** Der Stand hat ein neueres Format, als dieser Code kennt: Es wird nichts mehr geschrieben. */
export class Gesperrt extends Error {}

const istObjekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/**
 * Gespeicherten Text in einen vollständigen Stand verwandeln: Grundwerte ergänzen, jeden Schritt ausführen, Form prüfen.
 * Unlesbares oder falsch Gebautes geht an `beiDefekt` und ergibt den leeren Stand.
 */
export function ausText(text, { leer, schritte, gueltig }, beiDefekt) {
  try {
    const gelesen = JSON.parse(text || '{}');
    if (!istObjekt(gelesen)) throw new Error('unlesbar');
    const stand = { ...structuredClone(leer), ...gelesen };
    if (Object.keys(leer).some((k) => (Array.isArray(leer[k]) ? !Array.isArray(stand[k]) : !istObjekt(stand[k])))) throw new Error('unlesbar');
    for (const schritt of schritte) schritt(stand);
    if (gueltig && !gueltig(stand)) throw new Error('falsch gebaut');
    return stand;
  } catch {
    if (text) beiDefekt?.(text);
    return structuredClone(leer);
  }
}

/** `format` und `nr` eines gespeicherten Textes; Stände von früher haben beides nicht. */
function kopf(text) {
  try {
    const { format, nr } = JSON.parse(text) || {};
    return { format: Number(format) || 1, nr: Number(nr) || 0 };
  } catch { return { format: 1, nr: 0 }; }
}

/**
 * Der Stand unter `schluessel`. Ohne Speicher (privater Modus, Node) beginnt er leer. Liefert
 * z             der Stand; bleibt immer dasselbe Objekt
 * speichern()   der einzige Weg in den Speicher; wirft `Veraltet` oder `Gesperrt`, statt Fremdes zu überschreiben
 * neuLesen()    `z` aus dem Speicher füllen; true, wenn ein anderes Fenster etwas geändert hatte; wirft `Gesperrt`
 * gesperrt()    hat der Speicher ein neueres Format?
 * beschaedigt() war der Stand seit der letzten Frage kaputt? 'aufgehoben': Der Text liegt beiseite; 'verloren': Dafür war
 *               kein Platz, das nächste Speichern überschreibt ihn; sonst null
 */
export function oeffneSpeicher(schluessel, form) {
  const z = {};
  let bekannt = null; // der Text, den dieses Fenster zuletzt gelesen oder geschrieben hat
  let nr = 0;
  let sperre = false;
  let kaputt = null;

  const lies = (unter = schluessel) => {
    try { return localStorage.getItem(unter); } catch { return null; }
  };
  const schreibe = (unter, text) => {
    try { localStorage.setItem(unter, text); return true; } catch { return false; } // privater Modus, Speicher voll
  };
  /** Den Rohtext aufheben, bevor mit leerem Stand weitergearbeitet wird; früher Beiseitegelegtes bleibt. */
  const legeBeiseite = (text) => {
    kaputt = 'verloren';
    let platz = `${schluessel}.defekt`;
    for (let n = 2; lies(platz) != null && lies(platz) !== text; n++) platz = `${schluessel}.defekt.${n}`;
    if (!schreibe(platz, text)) return;
    kaputt = 'aufgehoben';
    if (lies() !== text) return; // schon wieder überschrieben: gehört einem anderen Fenster
    try { localStorage.removeItem(schluessel); } catch { return; } // bleibt bis zum nächsten Speichern stehen
    bekannt = null;
  };
  const nimm = (text) => {
    const k = kopf(text);
    if (k.format > form.format) { sperre = true; return; }
    // Nicht noch einmal lesen: Was ein anderes Fenster inzwischen schreibt, kennt dieses nicht.
    bekannt = text;
    const { format: _, nr: __, ...stand } = ausText(text, form, legeBeiseite);
    for (const feld of Object.keys(z)) delete z[feld];
    Object.assign(z, stand);
    nr = k.nr;
  };

  Object.assign(z, structuredClone(form.leer));
  nimm(lies());

  return {
    z,
    speichern() {
      const dort = lies();
      if (sperre || kopf(dort).format > form.format) {
        sperre = true;
        throw new Gesperrt('Der Stand hat ein neueres Format.');
      }
      // Verglichen wird der ganze Text, nicht nur `nr`: So fällt auch auf, wenn eine alte Fassung der App ohne Nummer
      // geschrieben oder jemand den Stand zurückgesetzt hat. `nr` macht jeden gespeicherten Text einmalig.
      if (dort !== bekannt) throw new Veraltet('Ein anderes Fenster hat gespeichert.');
      const text = JSON.stringify({ ...z, format: form.format, nr: nr + 1 });
      if (!schreibe(schluessel, text)) return;
      nr += 1;
      bekannt = text;
    },
    neuLesen() {
      const text = lies();
      if (!sperre && text === bekannt) return false;
      if (!sperre) nimm(text);
      if (sperre) throw new Gesperrt('Der Stand hat ein neueres Format.');
      return true;
    },
    gesperrt: () => sperre,
    beschaedigt() {
      const war = kaputt;
      kaputt = null;
      return war;
    }
  };
}
