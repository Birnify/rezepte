// Einmal kochen in der Kochfolge der App, ohne Bildschirm: gemeinsam für `ablauf.mjs` (Ablauf lesen) und `wasser.mjs` (Prüfung).
// `daten.rezepte` muss das Rezept enthalten. Gekocht wird in `z` (Kochen, Timer, Erledigtes, Ofen); wer den Stand behalten will, legt ihn vorher beiseite.
import './app-module.mjs';

// Unter Node gibt es weder Speicher noch Dokument; was der Aufrufer schon gestellt hat, bleibt.
const speicher = new Map();
globalThis.localStorage ??= { getItem: (k) => speicher.get(k) ?? null, setItem: (k, w) => { speicher.set(k, String(w)); } };
globalThis.document ??= { addEventListener() {}, querySelector: () => null, getElementById: () => null };
const { z } = await import('../app/js/modell/stand.js');
const f = await import('../app/js/modell/kochfolge.js');
const { schrittSache } = await import('../app/js/modell/sache.js');

export const START = 1e12;
export const MIN = 60000;
export const kurz = (key) => key.split('/').slice(1).join('/');
export const uhr = (um) => {
  const min = Math.round((um - START) / MIN);
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
};

/** „[Jus] " vor dem Satz, wenn die Sache nicht einfach der Teil ist, sonst ''. */
const sacheText = (r, schritt) => { const { eigen, name } = schrittSache(r, schritt.b, schritt); return eigen ? `[${name}] ` : ''; };

/**
 * Einmal kochen. `tempo`: so lange brauchen Handgriffe gegenüber der Schätzung; `frueh`: Warteschritt → nach so vielen Minuten schon fertig;
 * `spaet`: Schritt → so oft vorher „5 Min. länger"; `stoerung`: Schritt → Minuten Unterbrechung danach;
 * `bis`: Schritte, nach deren Beginn abgebrochen wird (spart Zeit, wenn nur diese Uhrzeiten zählen).
 */
export function koche(r, { tempo = 1, frueh = {}, spaet = {}, stoerung = {}, knapp = false, bis = null } = {}) {
  const teile = r.bausteine;
  const offen = { ...spaet };
  z.kochen = {};
  z.timer = [];
  z.erledigt = {};
  delete z.ofen;
  const zeilen = [];
  const folge = [];
  const pausen = [];
  const beginn = {};
  const beendet = new Set();
  const um = {};
  let jetzt = START;
  const vorzeitig = (t) => {
    const s = kurz(t.id);
    return frueh[s] && beginn[s] != null && !beendet.has(s) && t.ende > jetzt ? beginn[s] + frueh[s] * MIN : Infinity;
  };
  const fertig = () => ({ zeilen: [...zeilen, `${uhr(jetzt)}  FERTIG`], folge, pausen, um, ende: jetzt });
  f.beginneFolge(r, teile, jetzt);
  for (let i = 0; i < 1000; i++) {
    const frueher = z.timer.find((t) => vorzeitig(t) <= jetzt);
    if (frueher) {
      beendet.add(kurz(frueher.id));
      zeilen.push(`${uhr(jetzt)}  >> „Schon fertig" bei ${kurz(frueher.id)}, ${Math.round((frueher.ende - jetzt) / MIN)} Min. zu früh`);
      f.schonFertig(r, teile, frueher.id, jetzt);
      continue;
    }
    const bild = f.kochBild(r, teile, jetzt);
    if (bild.pause) {
      if (f.weiter(r, teile, jetzt)) continue;
      const bis = Math.min(bild.pause.weiterUm, ...z.timer.map((t) => Math.max(jetzt + 1, vorzeitig(t))));
      zeilen.push(`${uhr(jetzt)}  -- Pause bis ${uhr(bis)}`);
      pausen.push({ von: jetzt, min: Math.round((bis - jetzt) / MIN) });
      jetzt = bis;
      continue;
    }
    const { schritt } = bild.karte;
    const s = kurz(schritt.key);
    if (bild.karte.nachsehen) {
      // Endet das Rezept mit einer Wartezeit, ist nach ihr Schluss.
      if (bild.haupt.art === 'fertig') return fertig();
      jetzt += MIN / 2;
      if (!f.weiter(r, teile, jetzt)) break;
      continue;
    }
    if (offen[s] > 0 && bild.neben.some((n) => n.art === 'laenger')) {
      offen[s] -= 1;
      zeilen.push(`${uhr(jetzt)}  >> „5 Min. länger" vor ${s}`);
      f.laenger(r, teile, jetzt);
      continue;
    }
    folge.push(s);
    um[s] = jetzt;
    if (bis?.every((k) => k in um)) return fertig();
    const name = schritt.timername ? `, Timer „${schritt.timername}"` : '';
    const wartet = schritt.frei ? ` [${schritt.timer} Min., Hände frei${name}]` : schritt.timer ? ` [${schritt.timer} Min. dabei${name}]` : '';
    zeilen.push(`${uhr(jetzt)}  ${s}${knapp ? '' : ` ${sacheText(r, schritt)}${bild.karte.satz.replaceAll('**', '')}`}${wartet}`);
    if (!schritt.frei) jetzt += MIN * f.schrittMinuten(schritt) * tempo;
    if (bild.haupt.art === 'fertig') return fertig();
    jetzt += (stoerung[s] ?? 0) * MIN;
    f.weiter(r, teile, jetzt);
    if (schritt.frei) beginn[s] = jetzt;
  }
  throw new Error(`${r.id}: Der Ablauf kommt nicht zum Ende.\n${zeilen.slice(-5).join('\n')}`);
}
