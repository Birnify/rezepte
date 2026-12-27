// Einzahl und Mehrzahl gezählter Dinge: aus „2 Kugeln" wird „1 Kugel", aus „2 Zwiebel" „2 Zwiebeln". Alle Listen (Zutaten,
// Bereitstellen, Schrittzutaten, Einkauf, Bring) zeigen Menge und Namen einer Zutat so, wie `zutatAngabe` sie liefert.
import { mengeText, zutatMenge } from '../helfer.js';

/** [Einzahl, Mehrzahl]; die Mehrzahl steht auch hinter einem Bereich. */
export const MEHRZAHL = [['Zweig', 'Zweige'], ['Zehe', 'Zehen'], ['Scheibe', 'Scheiben'], ['Blatt', 'Blätter'], ['Prise', 'Prisen'],
  ['Dose', 'Dosen'], ['Ei', 'Eier'], ['Tomate', 'Tomaten'], ['Orange', 'Orangen'], ['Zitrone', 'Zitronen'],
  ['Zwiebel', 'Zwiebeln'], ['Schalotte', 'Schalotten'], ['Karotte', 'Karotten'], ['Gurke', 'Gurken'],
  ['Portion', 'Portionen'], ['Stück', 'Stücke'], ['Kugel', 'Kugeln'], ['Platte', 'Platten'], ['Teigling', 'Teiglinge'],
  ['Schale', 'Schalen'], ['Abschnitt', 'Abschnitte'], ['Bogen', 'Bögen'], ['Umdrehung', 'Umdrehungen'], ['Ring', 'Ringe'],
  ['Dessertring', 'Dessertringe'], ['Schlauchstück', 'Schlauchstücke'], ['Handtuch', 'Handtücher'], ['Bahn', 'Bahnen'],
  ['Roulade', 'Rouladen'], ['Fladen', 'Fladen'], ['Form', 'Formen'], ['Glas', 'Gläser'],
  ['Knolle', 'Knollen'], ['Stange', 'Stangen'], ['Tasse', 'Tassen'], ['Aubergine', 'Auberginen'], ['Feige', 'Feigen'],
  ['Schote', 'Schoten'], ['Nelke', 'Nelken'], ['Keule', 'Keulen'], ['Beere', 'Beeren'], ['Korn', 'Körner'], ['Stiel', 'Stiele'],
  ['Rinde', 'Rinden'], ['Kapsel', 'Kapseln'], ['Chili', 'Chilis'], ['Biskuit', 'Biskuits'], ['Mettende', 'Mettenden'],
  ['Brust', 'Brüste'], ['Gans', 'Gänse'], ['Brot', 'Brote'], ['Camembert', 'Camemberts'], ['Kartoffel', 'Kartoffeln']];
/** Als Zutat gezählt, in Ein- und Mehrzahl gleich oder ohne gebräuchliche Mehrzahl: Der Name bleibt, wie er ist. */
export const GLEICH = ['Brötchen', 'Hähnchen', 'Schenkel', 'Würfel', 'Eigelb', 'Eiweiß', 'Zucchini', 'Paprika', 'Peperoni', 'Cannelloni',
  'Burrata', 'Galgant', 'Zitronengras', 'Ingwer', 'Knoblauch'];
/** Dritter Fall der Mehrzahl: „auf 2 Tellern". Nur für die Einzahl. */
const DRITTER_FALL = [['Teller', 'Tellern'], ['Förmchen', 'Förmchen'], ['Stück', 'Stücken'], ['Riegel', 'Riegeln']];

/** Einzahl oder Mehrzahl eines Zähl- oder Hauptworts passend zur Zahl. */
export function beuge(wort, n) {
  for (const [eins, viele] of MEHRZAHL) {
    if (n > 1 && wort === eins) return viele;
    if (n > 0 && n <= 1 && wort === viele) return eins;
  }
  return n > 0 && n <= 1 ? DRITTER_FALL.find(([, viele]) => viele === wort)?.[0] ?? wort : wort;
}

/** Endet das Wort so? „ei" und „Ei" nur als ganzes Wort: „Petersilei" ist kein Ei. */
const endetAuf = (wort, ende) => { const [w, e] = [wort, ende].map((x) => x.toLocaleLowerCase('de')); return w === e || (e.length > 3 && w.endsWith(e)); };
/** Das längste bekannte Ende, damit „Mettende" nicht an einem kürzeren hängen bleibt. */
const laengstes = (paare, wort, i) => paare.filter((p) => endetAuf(wort, p[i])).sort((a, b) => b[i].length - a[i].length)[0];

/** Auch zusammengesetzt: „Frühlingszwiebeln" → „Frühlingszwiebel", „Bio-Orange" → „Bio-Orangen". */
function beugeEnde(wort, n) {
  const [von, nach] = n > 1 ? [0, 1] : [1, 0];
  const vorn = wort.slice(0, wort.lastIndexOf('-') + 1);
  const ende = wort.slice(vorn.length);
  if (GLEICH.some((x) => endetAuf(ende, x)) || laengstes(MEHRZAHL, ende, nach)) return wort;
  const paar = laengstes(MEHRZAHL, ende, von);
  if (!paar) return wort;
  const stamm = ende.slice(0, ende.length - paar[von].length);
  return vorn + stamm + (stamm || ende[0] !== paar[von][0] ? paar[nach].toLocaleLowerCase('de') : paar[nach]);
}

/**
 * Der Name einer Zutat passend zur gezeigten Zahl: „Zwiebeln, rot" zu 1 wird „Zwiebel, rot". Mit Einheit zählt die Einheit, und
 * der Name bleibt. „Knoblauch, Knolle": Gezählt wird, was hinter dem Komma steht.
 */
export function beugeName(name, menge, einheit) {
  if (!(menge > 0) || (einheit && !/^stück$/i.test(einheit))) return name;
  const [, kopf, luecke, zaehlwort, rest] = /^([^\s,]+)(?:(, )(Knolle|Knollen|Stück|Stücke)(?!\p{L}))?(.*)$/su.exec(name) ?? [];
  if (!kopf) return name;
  return zaehlwort ? `${kopf}${luecke}${beuge(zaehlwort, menge)}${rest}` : beugeEnde(kopf, menge) + rest;
}

/** Einheiten, wie sie im Satz stehen („mit **4 Zweigen** Thymian"), für die Liste. */
const NENNFORM = { Zweigen: 'Zweige', Blättern: 'Blätter', Stücken: 'Stücke' };

/** „2 Zweige", „1,5 kg", „2–3 EL"; fallen beide Enden zusammen, steht eine Zahl da. */
export function mengeSpanne(zahlen, einheit) {
  const e = beuge(einheit || '', zahlen.at(-1));
  const texte = zahlen.map((n) => mengeText(n, e));
  if (texte.length === 1 || texte[0] === texte[1]) return texte[0];
  const [a, b] = texte.map((t) => t.split(' '));
  return a[1] === b[1] ? `${a[0]}–${texte[1]}` : `${texte[0]}–${texte[1]}`;
}
/** Dasselbe für eine Liste, in der die Einheit im ersten Fall steht. */
export const mengeInListe = (zahlen, einheit) => mengeSpanne(zahlen, NENNFORM[einheit] ?? einheit);

/** Eine Zutat, wie sie in jeder Liste steht: { name, menge (Text), vorbereitung }. */
export function zutatAngabe(zutat, faktor) {
  const menge = zutatMenge(zutat, faktor);
  return {
    name: beugeName(zutat.name, menge, zutat.einheit), menge: menge == null ? zutat.einheit || '' : mengeSpanne([menge], zutat.einheit),
    vorbereitung: zutat.vorbereitung
  };
}
