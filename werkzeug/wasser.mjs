// Kochwasser rechtzeitig: Wasser soll nicht lange leer kochen. Regeln `wasser-frueh` (aus dem Ablauf der Kochfolge) und `wasser-timer`
// (Dauer passt zur Wassermenge). Beides sind Warnungen; fehlt die Menge, ist das ein Hinweis.
import { ohneKlammern } from './klammern.mjs';
import { koche, uhr, MIN } from './kochlauf.mjs';

const { daten } = await import('../app/js/modell/rezepte.js');
const { z } = await import('../app/js/modell/stand.js');

/** So lange darf das Wasser kochen, bevor etwas hineinkommt. */
const LEER_BIS = 3;
/** Ist es dazwischen zurückgeschaltet und siedet nur noch, darf es so lange bereitstehen. */
const SIEDEND_BIS = 10;
/** Ohne genannte Menge ist mehr als das nie nötig. */
const OHNE_MENGE_BIS = 12;
/** [bis Liter, höchstens Minuten]; darüber keine Grenze. */
const GRENZEN = [[0.5, 4], [1, 4], [2, 6], [3, 8], [5, 12]];
const MENGE = /(\d+(?:,\d+)?)?\s*([½¼¾])?\s*(ml|l|Liter)(?!\p{L})(\s+(?:\p{Ll}+\s+)?\p{L}*wasser)?/giu;
const BRUCH = { '½': 0.5, '¼': 0.25, '¾': 0.75 };

const glatt = (text) => ohneKlammern(text).replaceAll('**', '');
const alsText = (n) => String(n).replace('.', ',');

/** Ein Schritt mit freiem Timer, der Wasser zum Kochen bringt. */
const kochtAuf = (s) => !!s.timer && s.frei === true && /wasser/i.test(s.text) && /aufkochen/i.test(s.text) && !LIEGT_DRIN.test(glatt(s.text));
/** Das Gargut liegt schon im kalten Wasser (Kartoffeln): Da kocht nichts leer. */
const LIEGT_DRIN = /\bin (kaltem |kaltes )?(Salz)?wasser\b|mit (kaltem )?Wasser bedecken/i;

/**
 * Gibt der Schritt etwas ins Wasser? Nur dann ist es „gebraucht": „Auf Stufe 4 zurückschalten, das Wasser soll nur sieden" oder ein
 * Handgriff nebenher brauchen es nicht, und es kocht weiter leer. „aufkochen" und „köcheln" meinen eine Sauce, nicht das Wasser.
 */
const NUTZT = /(?<!\p{L})kochen(?!\p{L})|(?<!\p{L})garen(?!\p{L})|sieden lassen|blanchier|überbrüh|übergieß|pochier|dämpfen|hinein(geben|legen|gleiten)|(?<!\p{L})einlegen|gleiten lassen|(?<!\p{L})(ins|im|in das|in dem)\s+(\p{L}+\s+)?\p{L}*wasser(?!\p{L})/iu;
const SCHALTET_ZURUECK = /zurückschalten|soll nur sieden|wallt nur/i;
const nutzt = (s) => NUTZT.test(glatt(s.text)) && !SCHALTET_ZURUECK.test(s.text);

/** Die Wassermenge im Satz in Litern, sonst null. Steht „Wasser" hinter einer Menge, zählt diese; sonst die größte. */
export function wassermenge(text) {
  const mengen = [...glatt(text).matchAll(MENGE)].filter((m) => m[1] || m[2]).map((m) => ({
    liter: (Number((m[1] ?? '0').replace(',', '.')) + (BRUCH[m[2]] ?? 0)) / (m[3].toLowerCase() === 'ml' ? 1000 : 1),
    wasser: !!m[4]
  }));
  const wasser = mengen.filter((m) => m.wasser);
  const wahl = wasser.length ? wasser : mengen;
  return wahl.length ? Math.max(...wahl.map((m) => m.liter)) : null;
}

/** Beginn der Schritte `bis` („teil/schritt" → Zeitpunkt), wenn alles nach Plan läuft. Der Stand bleibt, wie er war. */
function beginne(r, bis) {
  const vorher = { rezepte: daten.rezepte, z: { ...z } };
  try {
    daten.rezepte = [r];
    z.portionen = {};
    return koche(r, { knapp: true, bis }).um;
  } finally {
    daten.rezepte = vorher.rezepte;
    for (const k of Object.keys(z)) if (!(k in vorher.z)) delete z[k];
    Object.assign(z, vorher.z);
  }
}

/** Liegt der Schritt direkt oder über eine Kette per `waehrend` in der Wartezeit `ziel`? */
function haengtAn(s, ziel, alle) {
  const gesehen = new Set();
  for (let w = s.waehrend; w && !gesehen.has(w); w = alle.get(w)?.waehrend) {
    if (w === ziel) return true;
    gesehen.add(w);
  }
  return false;
}

/** Meldungen in der Form von format7.mjs (`zeile` schreibt sie): `{ warnungen, hinweise }`. */
export function pruefeWasser(rezepte) {
  const warnungen = [];
  const hinweise = [];
  for (const r of rezepte) {
    const alle = new Map(r.bausteine.flatMap((b) => b.schritte.map((s) => [`${b.id}/${s.id}`, s])));
    const melde = (regel, b, s, feld, text) => ({ regel, rezept: r.id, teil: b?.id ?? null, schritt: s?.id ?? null, feld, text });
    /** Aufkoch-Schritte, nach denen im Teil noch etwas kommt, das das Wasser braucht. */
    const paare = [];
    for (const b of r.bausteine) {
      b.schritte.forEach((s, i) => {
        if (!kochtAuf(s)) return;
        const key = `${b.id}/${s.id}`;
        const spaeter = b.schritte.slice(i + 1).filter((x) => !haengtAn(x, key, alle));
        const n = spaeter.findIndex(nutzt);
        if (n >= 0) paare.push({ b, s, key, danach: `${b.id}/${spaeter[n].id}`, siedet: spaeter.slice(0, n).some((x) => SCHALTET_ZURUECK.test(x.text)) });

        const liter = wassermenge(s.text);
        if (liter === null && s.timer > OHNE_MENGE_BIS) warnungen.push(melde('wasser-timer', b, s, 'timer', `${alsText(s.timer)} Min. zum Aufkochen sind zu lang; die Wassermenge nennen und die Zeit danach richten`));
        if (liter === null) return hinweise.push({ ...melde('wasser-timer', b, s, 'text', 'Wassermenge nennen'), hinweis: true });
        const grenze = GRENZEN.find(([bis]) => liter <= bis)?.[1];
        if (grenze && s.timer > grenze) warnungen.push(melde('wasser-timer', b, s, 'timer', `Für ${alsText(liter)} l Wasser sind ${alsText(s.timer)} Min. zu lang, höchstens ${grenze} Min`));
      });
    }
    if (!paare.length) continue;
    let um;
    try {
      um = beginne(r, paare.flatMap((p) => [p.key, p.danach]));
    } catch (e) {
      warnungen.push(melde('wasser-frueh', null, null, null, `Der Ablauf lässt sich nicht durchspielen (${e.message.split('\n')[0]})`));
      continue;
    }
    for (const { b, s, key, danach, siedet } of paare) {
      const kocht = um[key] + s.timer * MIN;
      const leer = (um[danach] - kocht) / MIN;
      if (Math.round(leer) > (siedet ? SIEDEND_BIS : LEER_BIS)) warnungen.push(melde('wasser-frueh', b, s, null, `Das Wasser kocht um ${uhr(kocht)}, gebraucht wird es erst ${uhr(um[danach])} (${Math.round(leer)} Min. leer). Den Topf später einschalten`));
    }
  }
  return { warnungen, hinweise };
}
