// Welche Zahl in einem Rezepttext ist was? (konzept-verbesserung.md 4.2, Regeln in konzept-rezeptformat.md, Abschnitt 8)
// Welche Zutat zu einer Zahl gehört und was „je Stück" gilt, entscheidet die App selbst: Hier wird `satzUmgerechnet` befragt,
// nichts nachgebaut. So kann die Prüfung nie etwas anderes für eine Zutatenmenge halten als der Kochmodus.
import { register } from 'node:module';

// Die App hat keine package.json; ohne den Hinweis hielte Node ihre ES-Module für CommonJS.
register(`data:text/javascript,${encodeURIComponent(`export function load(url, kontext, weiter) {
  return weiter(url, url.includes('/app/js/') ? { ...kontext, format: 'module' } : kontext);
}`)}`);
const { satzUmgerechnet } = await import('../app/js/modell/schrittzutaten.js');

const ZAHL = String.raw`\d+(?:[.,:]\d+)?`;
const BEREICH = String.raw`${ZAHL}(?:\s*[–-]\s*${ZAHL})?`;
const ZAHLEN = new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${BEREICH}|[½¼¾⅓⅔⅛])`, 'gu');
const MENGE = new RegExp(`^${BEREICH}$`);

const WORT_ZAHL = { zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12 };
// „-" dahinter: „Zwei-Drittel-Marke", „zwei- bis dreimal". „ein" ist fast immer der Artikel und wird nicht gemeldet.
const ZAHLWOERTER = new RegExp(String.raw`(?<![\p{L}\p{N}-])(?:${Object.keys(WORT_ZAHL).join('|')})(?![\p{L}\p{N}-])`, 'giu');

/** Was direkt hinter der Zahl steht und sie zu einer festen Angabe macht. */
const FESTE_EINHEIT = [
  ['Zeit', /^-?\s*(min|minuten?|std|stunden?|h|sek|sekunden?|tage?n?|wochen?|monate?n?|uhr)(?!\p{L})/iu],
  ['Temperatur', /^-?\s*(°|grad(?!\p{L}))/iu],
  ['Länge', /^-?\s*(cm|mm|m)(?!\p{L})/u],
  ['Anteil', /^\s*(%|prozent(?!\p{L})|(drittel|viertel|achtel|hälften?)n?(?!\p{L}))/iu],
  ['-mal', /^(-?\s*mal(?!\p{L})|\s*[×x](?!\s*\d)(?!\p{L}))/iu],
  ['Portionen', /^\s*(portion(en)?|durchg[aä]ng(e|en)?)(?!\p{L})/iu],
  ['Gerätegröße', /^-(m?l|liter)-/iu],
  ['Reihenfolge', /^\.\s+(und|oder|bis|drittel|viertel|hälfte|mal|schicht|lage|durchgang)(?!\p{L})/iu],
];
const FEST_DAVOR = /(?<!\p{L})(stufen?|ring|minute|schritt|größe|typ|type|tipo)\s*$/iu;
// „bis zur Marke (4 l)", „Gefrierbeutel (3 l)", „Förmchen (150–180 ml …)"
const GEFAESS = /(marke|markierung|förmchen|form|topf|beutel|schüssel|siphon|glas|kanne|becher|bräter|kelle|box|schale)n?\s*\((je\s+|ca\.\s*)*$/iu;
const FUELLWORT = /(ca\.|etwa|rund|knapp|gut|höchstens|mindestens|genau|zuerst|weitere)\s*$/iu;

const maske = (n) => '_'.repeat(n);
const fetteStellen = (text) => [...text.matchAll(/\*\*(.+?)\*\*/g)];

/** Je fetter Stelle die Zutat, deren Menge die App dort umrechnet, sonst null. */
export function zutatenDerStellen(text, zutaten) {
  const vorher = fetteStellen(text);
  const treffer = vorher.map(() => null);
  if (!vorher.length) return treffer;
  zutaten.forEach((z, i) => {
    // Alle anderen stehen fest: Was sich jetzt ändert, gehört zu dieser Zutat. Die Menge × 3 ist nach dem Runden nie die alte.
    const nurDiese = zutaten.map((x, j) => ({ ...x, skalierung: i === j ? undefined : 'fest' }));
    fetteStellen(satzUmgerechnet(text, { zutaten: nurDiese }, 3)).forEach((m, k) => {
      if (m[1] !== vorher[k][1]) treffer[k] = z;
    });
  });
  return treffer;
}

/** Gilt eine Zahl hinter diesem Satzanfang „je Stück"? Die App hängt an eine Menge ohne Zutat „(für …)" an, außer nach „je". */
function jeDavor(davor) {
  let t = davor.replace(/\*\*$/, '');
  if (fetteStellen(t).length * 2 !== t.split('**').length - 1) t = t.replace(/\*\*(?!.*\*\*)/s, '');
  while (FUELLWORT.test(t)) t = t.replace(FUELLWORT, '');
  return !satzUmgerechnet(`${t}**5 g**`, { zutaten: [] }, 2, 2).includes('(für');
}
/** „2 Riegel pro Teller": „je" oder „pro" höchstens vier Wörter hinter der Zahl, im selben Satzteil. */
const jeDahinter = (danach) => /^(\s+[\p{L}-]+){1,4}\s+(pro|je)\s+\p{Lu}/u.test(danach);

/** Warum die Zahl vor `danach` bei jeder Portionszahl stehen bleibt, sonst null. */
function festWeil(davor, danach) {
  if (FEST_DAVOR.test(davor.replaceAll('*', ''))) return 'Stufe';
  const d = danach.replaceAll('*', '');
  for (const [grund, muster] of FESTE_EINHEIT) if (muster.test(d)) return grund;
  if (GEFAESS.test(davor.replaceAll('*', '')) && /^\s*(ml|l)(?!\p{L})/u.test(d)) return 'Gerätegröße';
  // „18 × 16 cm", „30, 60 und 90 Minuten", „50–52 / 54–56 °C": Die Einheit steht erst hinter der letzten Zahl.
  const weiter = new RegExp(String.raw`^\s*(?:[×x/,]|und|oder|bis)\s*${BEREICH}`, 'u').exec(d);
  if (weiter) return festWeil('', d.slice(weiter[0].length));
  // „**10 Minuten** (bis 15)": Die Einheit steht vor der Klammer.
  const zurueck = /(\p{L}+|°C?)\.?\s*\(bis $/u.exec(davor.replaceAll('*', ''));
  if (zurueck && d.startsWith(')')) return festWeil('', ` ${zurueck[1]}`);
  return null;
}

/**
 * Jede Zahl eines Textes mit ihrer Art, in Textreihenfolge: { von, bis, roh, art, grund?, zutat?, wert? }.
 *   zutat      fette Menge einer Zutat des Teils; die App rechnet sie um
 *   bleibt     Zeit, Stufe, Temperatur, Länge, -mal, Portionen, Gerätegröße, „je"/„pro" (`grund`)
 *   waechst    `{120}`
 *   fest       `{=2}`
 *   ungefettet Menge einer Zutat, die die App nicht umrechnet, weil sie nicht fett ist
 *   zahlwort   „zwei Teller" (`wert` als Zahl)
 *   offen      alles andere: gehört in `{…}` oder `{=…}`
 *   klammer    falsch gebaute oder falsch gesetzte Klammer (`grund`)
 */
export function mengenzahlen(text, baustein) {
  const zutaten = baustein?.zutaten || [];
  const funde = [];
  const fuege = (von, roh, art, mehr) => funde.push({ von, bis: von + roh.length, roh, art, ...mehr });

  const klammern = [...text.matchAll(/\{([^{}]*)\}/g)];
  const maskiert = text.replace(/\{[^{}]*\}/g, (m) => maske(m.length));
  for (const m of maskiert.matchAll(/[{}]/g)) fuege(m.index, m[0], 'klammer', { grund: 'die Klammer hat kein Gegenstück' });
  for (const m of klammern) {
    const [roh, inhalt] = m;
    if (inhalt.startsWith('=')) {
      if (inhalt.slice(1).trim()) fuege(m.index, roh, 'fest');
      else fuege(m.index, roh, 'klammer', { grund: 'hinter „=" fehlt die Angabe' });
      continue;
    }
    if (!MENGE.test(inhalt) || inhalt.includes(':') || inhalt.includes('.')) {
      fuege(m.index, roh, 'klammer', { grund: 'darin steht nur eine Zahl oder Spanne wie {120} oder {2–3}, die Einheit dahinter' });
      continue;
    }
    const davor = maskiert.slice(0, m.index);
    const danach = maskiert.slice(m.index + roh.length);
    const zutat = einzeln(davor, inhalt, danach, zutaten);
    const feste = festWeil(davor, danach);
    if (jeDavor(davor) || jeDahinter(danach)) fuege(m.index, roh, 'klammer', { grund: 'hinter „je" oder „pro" wächst die Zahl nicht mit; ohne Klammer schreiben' });
    else if (feste) fuege(m.index, roh, 'klammer', { grund: `${feste} wächst nicht mit den Portionen; ohne Klammer schreiben` });
    else if (zutat) fuege(m.index, roh, 'klammer', { grund: `ist die Menge der Zutat „${zutat.name}"; ohne Klammer und fett schreiben` });
    else fuege(m.index, roh, 'waechst');
  }

  const fette = fetteStellen(maskiert);
  const zutatJe = zutatenDerStellen(maskiert, zutaten);
  for (const m of maskiert.matchAll(ZAHLEN)) {
    const roh = m[0];
    const davor = maskiert.slice(0, m.index);
    const danach = maskiert.slice(m.index + roh.length);
    const k = fette.findIndex((f) => m.index > f.index && m.index < f.index + f[0].length);
    const vorn = k >= 0 && /^(ca\.\s*)?$/.test(maskiert.slice(fette[k].index + 2, m.index));
    const grund = festWeil(davor, danach) || (jeDavor(davor) || jeDahinter(danach.replaceAll('*', '')) ? 'je' : null);
    if (vorn && zutatJe[k]) fuege(m.index, roh, 'zutat', { zutat: zutatJe[k] });
    else if (grund) fuege(m.index, roh, 'bleibt', { grund });
    else {
      const zutat = k < 0 ? einzeln(davor, roh, danach, zutaten) : null;
      if (zutat) fuege(m.index, roh, 'ungefettet', { zutat });
      else fuege(m.index, roh, 'offen');
    }
  }

  for (const m of maskiert.matchAll(ZAHLWOERTER)) {
    const roh = m[0];
    const davor = maskiert.slice(0, m.index);
    const danach = maskiert.slice(m.index + roh.length);
    // „Mehl sieben." ist ein Verb, „acht geben" auch: Diese beiden zählen nur vor einem Hauptwort oder „davon", „weitere".
    if (/^(sieben|acht)$/i.test(roh) && !/^\s+(\p{Lu}|davon|weitere)/u.test(danach)) continue;
    const grund = festWeil(davor, danach) || (jeDavor(davor) || jeDahinter(danach) ? 'je' : null);
    if (grund) fuege(m.index, roh, 'bleibt', { grund });
    else fuege(m.index, roh, 'zahlwort', { wert: WORT_ZAHL[roh.toLocaleLowerCase('de')] });
  }
  return funde.sort((a, b) => a.von - b.von);
}

/** Die Zutat, deren Menge diese eine Zahl wäre, stünde sie samt dem Wort dahinter (der Einheit) fett da. */
function einzeln(davor, zahl, danach, zutaten) {
  const wort = /^\s*[\p{L}-]+/u.exec(danach.replaceAll('*', ''))?.[0] ?? '';
  const rest = danach.replaceAll('*', '').slice(wort.length);
  // Andere fette Stellen verlieren ihre Sterne, damit nur diese eine zählt.
  return zutatenDerStellen(`${davor.replaceAll('**', '')}**${zahl}${wort}**${rest}`, zutaten)[0];
}
