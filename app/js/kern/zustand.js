// Gespeicherter Stand dieses Geräts. Einzige Stelle der App, die den Browserspeicher anfasst (dazu nur das Startskript in
// index.html, das ohne Module auskommen muss). Was darin steht und wie alte Stände umgewandelt werden, beschreibt der
// Aufrufer: { leer, schritte, format, gueltig, entbehrlich, saeubere }.
//
// Neben den Feldern des Aufrufers trägt jeder gespeicherte Stand `format` und die laufende Nummer `nr`. Beide verwaltet nur
// diese Datei; im Objekt `z` stehen sie nicht.
//
// Ein Stand mit älterem Format wartet nach dem Lesen auf `wandleUm` (es braucht die Rezeptdaten). Bis dahin steht er
// unverändert in `z`, und nichts wird geschrieben. Überschrieben wird er erst, wenn seine Abschrift unter `.v<Format>` liegt.

/** Ein anderes Fenster hat inzwischen gespeichert: Die ganze Handlung bricht ab, nichts davon wird geschrieben. */
export class Veraltet extends Error {}
/** Der Stand hat ein neueres Format, als dieser Code kennt: Es wird nichts mehr geschrieben. */
export class Gesperrt extends Error {}

let beiVollem = () => {};
/** `tun` läuft nach jedem `speichern`, das nichts schreiben konnte. Eine Stelle für alle Handlungen; gesetzt in app.js. */
export const beiVollemSpeicher = (tun) => { beiVollem = tun; };

let geaendert = 0;
/** Zählt, wie oft dieses Fenster gespeichert hat. */
export const aenderungen = () => geaendert;
let beilaeufig = 0;
/** Dasselbe ohne das, was mit `speichern({ nebenbei: true })` kam: Einen Timer zu quittieren beendet kein „Rückgängig". */
export const handlungen = () => geaendert - beilaeufig;

/**
 * Ein kleiner Zettel neben dem Stand für Nebensachen, die nur dieses Gerät angehen (die zuletzt benutzte Ansicht). Er hat keine Nummer: Ihn zu schreiben ist keine Änderung am Stand, stört kein anderes Fenster und beendet keine Meldung.
 * Ohne Speicher gilt er bis zum Schließen.
 */
export function oeffneZettel(schluessel) {
  let zettel = {};
  try { zettel = JSON.parse(localStorage.getItem(schluessel)); } catch { /* unlesbar oder kein Speicher */ }
  if (!istObjekt(zettel)) zettel = {};
  return {
    lies: () => zettel,
    schreibe(neu) {
      zettel = { ...zettel, ...neu };
      try { localStorage.setItem(schluessel, JSON.stringify(zettel)); } catch { /* voll oder gesperrt */ }
    }
  };
}

/** So lange bleibt die Abschrift eines alten Formats liegen. */
const AUFBEWAHRT = 30 * 24 * 3600000;

const istObjekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/**
 * Gespeicherten Text in einen vollständigen Stand verwandeln: Grundwerte ergänzen, jeden Schritt ausführen, Form prüfen.
 * Unlesbares oder falsch Gebautes geht an `beiDefekt` und ergibt den leeren Stand. Die Felder in `entbehrlich` reißen den
 * Rest nie mit: Haben sie die falsche Art, beginnen sie leer; einzelne unpassende Einträge nimmt `saeubere(stand)` heraus
 * und sagt, ob etwas Nennenswertes dabei war. Das meldet `beiVerlust`.
 */
export function ausText(text, { leer, schritte, gueltig, entbehrlich = [], saeubere }, beiDefekt, beiVerlust) {
  try {
    const gelesen = JSON.parse(text || '{}');
    if (!istObjekt(gelesen)) throw new Error('unlesbar');
    const stand = { ...structuredClone(leer), ...gelesen };
    const falscheArt = Object.keys(leer).filter((k) => (Array.isArray(leer[k]) ? !Array.isArray(stand[k]) : !istObjekt(stand[k])));
    if (falscheArt.some((k) => !entbehrlich.includes(k))) throw new Error('unlesbar');
    for (const k of falscheArt) stand[k] = structuredClone(leer[k]);
    for (const schritt of schritte) schritt(stand);
    const verlust = saeubere?.(stand) || falscheArt.length > 0;
    if (gueltig && !gueltig(stand)) throw new Error('falsch gebaut');
    if (verlust) beiVerlust?.();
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
 * speichern({ nebenbei }) der einzige Weg in den Speicher; wirft `Veraltet` oder `Gesperrt`, statt Fremdes zu überschreiben. Liefert,
 *               ob es geklappt hat (false: Speicher voll oder gesperrt; `z` gilt dann nur bis zum Schließen, und `beiVollemSpeicher` läuft)
 * ersetze(stand, { aufheben }) alles auf einmal austauschen und speichern. Vorher kommt der bisherige Text unter `.ersetzt`
 *               (30 Tage); `aufheben: false` lässt das weg. false: Es war kein Platz, und alles ist wie zuvor
 * neuLesen()    `z` aus dem Speicher füllen; true, wenn ein anderes Fenster etwas geändert hatte; wirft `Gesperrt`
 * wandleUm(tun) nach dem Laden der Rezepte aufrufen: `tun(stand)` liefert einen alten Stand im heutigen Format und gilt ab
 *               dann auch für jeden, den `neuLesen` findet. Räumt zu alte Abschriften auf
 * gesperrt()    hat der Speicher ein neueres Format?
 * beschaedigt() war der Stand seit der letzten Frage kaputt? 'aufgehoben': Der Text liegt beiseite; 'verloren': Dafür war
 *               kein Platz, das nächste Speichern überschreibt ihn; sonst null
 * gesaeubert()  fielen seit der letzten Frage unpassende Einträge entbehrlicher Felder weg? Gespeichert ist das noch nicht
 */
export function oeffneSpeicher(schluessel, form) {
  const z = {};
  let bekannt = null; // der Text, den dieses Fenster zuletzt gelesen oder geschrieben hat
  let nr = 0;
  let sperre = false;
  let kaputt = null;
  let verlust = false;
  let alt = null; // ein Stand mit älterem Format, der noch nicht überschrieben ist: { text, format }
  let umwandler = null;

  const lies = (unter = schluessel) => {
    try { return localStorage.getItem(unter); } catch { return null; }
  };
  const schreibe = (unter, text) => {
    try { localStorage.setItem(unter, text); return true; } catch { return false; } // privater Modus, Speicher voll
  };
  const entferne = (unter) => {
    try { localStorage.removeItem(unter); return true; } catch { return false; }
  };
  /** Eine Abschrift ablegen; was dort schon anderes liegt, bleibt. Liefert, ob sie sicher da ist. */
  const hebeAuf = (unter, text) => {
    let platz = unter;
    for (let n = 2; lies(platz) != null && lies(platz) !== text; n++) platz = `${unter}.${n}`;
    return schreibe(platz, text) && lies(platz) === text;
  };
  /** Den Rohtext aufheben, bevor mit leerem Stand weitergearbeitet wird. */
  const legeBeiseite = (text) => {
    kaputt = 'verloren';
    if (!hebeAuf(`${schluessel}.defekt`, text)) return;
    kaputt = 'aufgehoben';
    if (lies() !== text) return; // schon wieder überschrieben: gehört einem anderen Fenster
    if (entferne(schluessel)) bekannt = null; // sonst bleibt er bis zum nächsten Speichern stehen
  };
  const fuelle = (stand) => {
    for (const feld of Object.keys(z)) delete z[feld];
    Object.assign(z, stand);
  };

  /** Darf dieses Fenster schreiben? Sonst wirft es, bevor etwas geschehen ist. */
  function pruefeSchreiben() {
    const dort = lies();
    if (sperre || kopf(dort).format > form.format) {
      sperre = true;
      throw new Gesperrt('Der Stand hat ein neueres Format.');
    }
    // Verglichen wird der ganze Text, nicht nur `nr`: So fällt auch auf, wenn eine alte Fassung der App ohne Nummer
    // geschrieben oder jemand den Stand zurückgesetzt hat. `nr` macht jeden gespeicherten Text einmalig.
    if (dort !== bekannt) throw new Veraltet('Ein anderes Fenster hat gespeichert.');
  }

  function speichern({ nebenbei = false } = {}) {
    pruefeSchreiben();
    if (alt) {
      if (!umwandler) throw new Error('Der alte Stand ist noch nicht umgewandelt.');
      // Ohne Abschrift bleibt der alte Stand stehen, wie bei vollem Speicher; das nächste Speichern versucht es wieder.
      if (!hebeAuf(`${schluessel}.v${alt.format}`, alt.text)) return false;
      schreibe(`${schluessel}.v${alt.format}.seit`, String(Date.now()));
    }
    const text = JSON.stringify({ ...z, format: form.format, nr: nr + 1 });
    if (!schreibe(schluessel, text)) return false;
    nr += 1;
    geaendert += 1;
    if (nebenbei) beilaeufig += 1;
    bekannt = text;
    alt = null;
    return true;
  }

  function ersetze(stand, { aufheben = true } = {}) {
    pruefeSchreiben();
    if (aufheben && bekannt != null) {
      if (!hebeAuf(`${schluessel}.ersetzt`, bekannt)) return false;
      schreibe(`${schluessel}.ersetzt.seit`, String(Date.now()));
    }
    const vorher = { ...z };
    fuelle(stand);
    if (speichern()) return true;
    fuelle(vorher);
    return false;
  }

  function wandle() {
    fuelle(umwandler(structuredClone(z)));
    try {
      speichern();
    } catch (fehler) {
      // Ein anderes Fenster war schneller: Die nächste Handlung oder das nächste Nachsehen liest dessen Stand.
      if (!(fehler instanceof Veraltet || fehler instanceof Gesperrt)) throw fehler;
    }
  }

  /** Abschriften alter Formate und ersetzter Stände nach 30 Tagen löschen; `.seit` trägt, wann die letzte entstand. */
  function raeumeAbschriften(jetzt) {
    const formate = Array.from({ length: form.format - 1 }, (_, i) => `v${i + 1}`);
    for (const art of [...formate, 'ersetzt']) {
      const unter = `${schluessel}.${art}`;
      const seit = lies(`${unter}.seit`);
      if (seit == null || jetzt - Number(seit) < AUFBEWAHRT) continue;
      for (let n = 1, platz = unter; lies(platz) != null; platz = `${unter}.${++n}`) entferne(platz);
      entferne(`${unter}.seit`);
    }
  }

  const nimm = (text) => {
    const k = kopf(text);
    if (k.format > form.format) { sperre = true; return; }
    // Nicht noch einmal lesen: Was ein anderes Fenster inzwischen schreibt, kennt dieses nicht.
    bekannt = text;
    let heil = text != null;
    const { format: _, nr: __, ...stand } = ausText(text, form, (t) => { heil = false; legeBeiseite(t); }, () => { verlust = true; });
    fuelle(stand);
    nr = k.nr;
    alt = heil && k.format < form.format ? { text, format: k.format } : null;
    if (alt && umwandler) wandle();
  };

  Object.assign(z, structuredClone(form.leer));
  nimm(lies());

  return {
    z,
    speichern(wie) {
      const geklappt = speichern(wie);
      if (!geklappt) beiVollem();
      return geklappt;
    },
    ersetze,
    neuLesen() {
      const text = lies();
      if (!sperre && text === bekannt) return false;
      if (!sperre) nimm(text);
      if (sperre) throw new Gesperrt('Der Stand hat ein neueres Format.');
      return true;
    },
    wandleUm(tun, jetzt = Date.now()) {
      umwandler = tun;
      if (alt && lies() !== bekannt) nimm(lies()); // seit dem Start hat ein anderes Fenster geschrieben
      else if (alt) wandle();
      raeumeAbschriften(jetzt);
    },
    gesperrt: () => sperre,
    beschaedigt() {
      const war = kaputt;
      kaputt = null;
      return war;
    },
    gesaeubert() {
      const war = verlust;
      verlust = false;
      return war;
    }
  };
}
