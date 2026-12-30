// Die Suche in den Rezepten. Text und Suchwort werden gleich geschrieben: klein, ohne Akzente, ä = ae = a und ß = ss.
import { OBERBEGRIFFE, NUR_ALS_STUECK, KEIN_STUECK, OHNE_TIER } from './oberbegriffe.js';

const einheitlich = (s) => String(s ?? '').toLocaleLowerCase('de').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss')
  .normalize('NFD').replace(/\p{M}/gu, '').replace(/([aou])e/g, '$1');
const worte = (s) => einheitlich(s).match(/[\p{L}\p{N}]+/gu) || [];

const BEGRIFFE = new Map(Object.entries(OBERBEGRIFFE).map(([wort, liste]) => [einheitlich(wort), liste.map(einheitlich)]));
const STUECK = new Set(NUR_ALS_STUECK.map(einheitlich));
const ENDEN = KEIN_STUECK.map(einheitlich);
const PFLANZLICH = OHNE_TIER.map(einheitlich);
const istStueck = (wort) => !ENDEN.some((x) => wort.endsWith(x));
/** Die Wörter einer Zutat, die für „Fleisch" oder „Fisch" zählen: keine bei „Fischsauce" und bei „Hack, vegan". */
function stueckWorte(name) {
  const alle = worte(name);
  return istStueck(alle[0] || '') && !alle.some((w) => PFLANZLICH.some((x) => w.startsWith(x))) ? alle.filter(istStueck) : [];
}
/** Ab so vielen Zeichen zählt ein Suchwort auch mitten im Wort. */
const INNEN_AB = 3;

/**
 * Die durchsuchten Wörter. Was ein Gerät dieses Rezepts nennt („aus dem Schnellkochtopf"), steht für sich: Es zählt nur
 * vom Wortende her, damit „schnell" es nicht findet, „Topf" und „Schnellkochtopf" aber schon.
 */
function wortliste(r) {
  const geraete = new Set([...(r.geraete || []), ...r.bausteine.flatMap((b) => b.geraete || [])].flatMap(worte));
  const alle = [r.titel, r.kurztitel, r.untertitel, r.kategorie,
    ...r.bausteine.flatMap((b) => [b.name, ...b.zutaten.map((x) => x.name)])].flatMap(worte);
  const stuecke = [r.untertitel, ...r.bausteine.map((b) => b.name)].flatMap(worte).filter(istStueck);
  for (const b of r.bausteine) for (const x of b.zutaten) stuecke.push(...stueckWorte(x.name));
  return { worte: alle.filter((w) => !geraete.has(w)), geraete: alle.filter((w) => geraete.has(w)), titel: [r.titel, r.kurztitel].flatMap(worte), name: worte(r.kurztitel || r.titel), stuecke, merkmale: (r.merkmale || []).flatMap(worte) };
}
const gemerkt = new WeakMap();
function wortlisteVon(r) {
  if (!gemerkt.has(r)) gemerkt.set(r, wortliste(r));
  return gemerkt.get(r);
}

/** Fisch und Fleisch: Der Titel zählt wörtlich („Fischfond"), sonst nur, was als Stück darin ist. */
function rangAlsStueck(wort, { titel, stuecke }) {
  const alle = [...titel.filter(istStueck), ...stuecke];
  if (titel.some((w) => w.startsWith(wort)) || [wort, ...BEGRIFFE.get(wort)].some((x) => alle.some((w) => w.startsWith(x)))) return 0;
  return alle.some((w) => w.includes(wort)) ? 1 : null;
}

/** 0: am Wortanfang (oder über einen Oberbegriff), 1: im Wortinneren, null: nicht gefunden. */
function genauerRang(wort, liste) {
  if (STUECK.has(wort)) return rangAlsStueck(wort, liste);
  const beginnt = (x) => liste.worte.some((w) => w.startsWith(x));
  const gemeint = (x) => (x.length < INNEN_AB ? liste.worte.includes(x) : beginnt(x));
  // Ein Merkmal zählt nur als ganzes Wort, sonst fände „Ei" alles Einfrierbare.
  if (beginnt(wort) || liste.geraete.includes(wort) || liste.merkmale.includes(wort) || BEGRIFFE.get(wort)?.some(gemeint)) return 0;
  if (wort.length < INNEN_AB) return null;
  return liste.worte.some((w) => w.includes(wort)) || liste.geraete.some((w) => w.endsWith(wort)) ? 1 : null;
}

/** Kürzere Wörter sind zu vielen anderen ähnlich. */
const TIPPFEHLER_AB = 4;
/** Ein Buchstabe zu viel, zu wenig, anders oder zwei vertauscht. */
function fastGleich(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}
/** Beginnt ein Wort fast so („spazle", „Spätzle")? Der erste Buchstabe muss stimmen. */
const aehnlich = (wort, { worte: alle, geraete }) => wort.length >= TIPPFEHLER_AB && [...alle, ...geraete]
  .some((w) => w[0] === wort[0] && [-1, 0, 1].some((n) => fastGleich(wort, w.slice(0, wort.length + n))));
const rangVon = (wort, liste, vertippt) => genauerRang(wort, liste) ?? (vertippt.includes(wort) && aehnlich(wort, liste) ? 2 : null);
/** Die Suchwörter, die in keinem dieser Rezepte so stehen: Nur bei ihnen kann es ein Tippfehler sein. */
export const unbekannteWorte = (rezepte, suche) => worte(suche).filter((wort) => !BEGRIFFE.has(wort) && !rezepte.some((r) => genauerRang(wort, wortlisteVon(r)) != null));

/** Wie gut die Suchwörter zum Namen des Rezepts passen; was in der Liste zu lesen ist (der Kurztitel), zählt doppelt. Wer „Zitro" tippt, meint eher die Zitronen-Spaghettini als eine Sauce mit Zitronensaft. */
export function trefferImNamen(r, suche) {
  const { titel, name } = wortlisteVon(r);
  const zahl = (alle) => worte(suche).filter((wort) => alle.some((w) => (wort.length < INNEN_AB ? w.startsWith(wort) : w.includes(wort)))).length;
  return zahl(name) + zahl(titel);
}

/** Jedes Suchwort muss vorkommen. Liefert null oder den Rang des Treffers: je kleiner, desto weiter oben. `vertippt`: Bei diesen Wörtern geht ein Tippfehler durch. */
export function trefferRang(r, suche, vertippt = []) {
  const liste = wortlisteVon(r);
  let rang = 0;
  if (suche.trim() && !worte(suche).length) return null; // nur Satzzeichen: nichts gefunden
  for (const wort of worte(suche)) {
    const x = rangVon(wort, liste, vertippt);
    if (x == null) return null;
    rang += x;
  }
  return rang;
}
