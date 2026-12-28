// Was nach „An Bring" dort von Hand zu tun ist (konzept-verbesserung.md 7.5). Bring übernimmt immer das ganze Rezept, so wie es auf der
// Seite r/<Rezept>/ steht (werkzeug/bauen.mjs): alle Zutaten aller Teile, keine zugekauften Teile. Rein.
import { zutatMenge } from '../helfer.js';
import { faktor } from './rezepte.js';
import { schonGemacht, wirdGekauft, gekaufteZutaten } from './einkauf.js';
import { kaufPosten } from './posten.js';
import { beugeName } from './beugung.js';
import { istOffen, mitMenge } from './gedeckt.js';

const grundname = (name) => name.split(',')[0];

/** Namen kurz („Rotwein"), außer etwas Gleichnamiges aus dem Rezept gehört nicht dazu: „Paprika (edelsüß)" neben „Paprika, rot". */
function kurzeNamen(namen, alle) {
  const genuegt = (name) => alle.every((x) => grundname(x) !== grundname(name) || namen.includes(x));
  return [...new Set(namen.map((name) => (genuegt(name) ? grundname(name) : name.replace(/, (.*)$/, ' ($1)'))))];
}

/**
 * `bild` aus `einkaufsBild`. Liefert Namen, an denen man sie in Bring erkennt: { loeschen: steht dort, brauchst du nicht; vorrat: nur löschen, wenn es
 * daheim ist; fehlt: zugekaufte Teile, die Bring nicht bekommt } und `weniger`: Zeilen { key, name, menge, einheit }, von denen weniger
 * nötig ist, als dort steht.
 */
export function bringHinweis(r, { kaufen, vorrat }) {
  const liste = new Map([...kaufen, ...vorrat].map((x) => [x.key, x]));
  const waren = new Map(); // Posten → { namen, noetig, unnoetig }
  for (const b of r.bausteine) {
    const kocht = !schonGemacht(r, b) && !wirdGekauft(r, b);
    for (const zutat of gekaufteZutaten(b)) {
      const { key } = kaufPosten(zutat, faktor(r));
      if (!waren.has(key)) waren.set(key, { namen: new Set(), noetig: false, unnoetig: false });
      const ware = waren.get(key);
      ware.namen.add(beugeName(zutat.name, zutatMenge(zutat, faktor(r)), zutat.einheit || ''));
      ware[kocht ? 'noetig' : 'unnoetig'] = true;
    }
  }
  const loeschen = [];
  const daheim = [];
  const weniger = [];
  for (const [key, { namen, noetig, unnoetig }] of waren) {
    const zeile = liste.get(key);
    if (!noetig || ['habe', 'wagen'].includes(zeile?.zustand)) loeschen.push(...namen);
    else if (zeile?.zustand === 'vorrat') daheim.push(...namen);
    else if (zeile?.fehlt?.menge != null && (zeile.zustand === 'rest' || unnoetig)) weniger.push(mitMenge(zeile, zeile.fehlt));
  }
  const fehlt = r.bausteine.filter((b) => wirdGekauft(r, b) && !schonGemacht(r, b))
    .map((b) => liste.get(kaufPosten(b.zukaufen, faktor(r)).key)).filter((x) => x && istOffen(x)).map((x) => x.name);
  const alle = [...waren.values()].flatMap((x) => [...x.namen]);
  return { loeschen: kurzeNamen(loeschen, alle), vorrat: kurzeNamen(daheim, alle), fehlt, weniger };
}
