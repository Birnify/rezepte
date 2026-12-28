// „Im Laden" (konzept-verbesserung.md 7.1): die Einkaufsliste nach Abteilungen, darunter der Wagen. Rein bis auf `tippeAn`.
//
// Ein Tipp wirkt sofort im Stand, die Zeile rückt aber erst eine Sekunde später. Was dazwischen gilt, steht in `halt` (flüchtig, die
// Ansicht hebt es auf): { gehalten: Map(Schlüssel → { zeile, gruppe, davor }), reihe }. `zeile` und `gruppe`: wie und wo sie vor dem Tipp
// stand; `davor`: was da schon im Wagen lag; `reihe`: die Schlüssel im Wagen, wie sie stehen bleiben.
import { mengeText } from '../helfer.js';
import { einkaufsBild, istOffen, mitMenge, nachAbteilung, setzeImWagen } from './gedeckt.js';
import { oderText } from './einkauf.js';

const text = ({ menge, einheit }) => (menge == null ? '' : mengeText(menge, einheit));

/** „noch 250 g, 150 g hast du" oder „noch 250 g, 100 g im Wagen"; leer, wenn nichts davon da ist. */
export const restText = (x) => (x.zustand !== 'rest' ? '' : [
  `noch ${text(x.fehlt)}`, x.habe && `${text(x.habe)} hast du`, x.wagen && `${text(x.wagen)} im Wagen`
].filter(Boolean).join(', '));

/** Eine Zeile zum Zeigen: { key, name, menge (Text), unter }; in der Liste steht, was fehlt, im Wagen, was darin liegt. */
export function ladenZeile(x) {
  const { key, name, menge, einheit } = mitMenge(x, x.fehlt ?? x.wagen ?? x);
  // Der Ersatz („oder 300 ml Kalbsfond, dunkel") steht auch im Laden dabei.
  return { key, name, menge: text({ menge, einheit }), unter: [restText(x), oderText(x)].filter(Boolean).join(' · ') };
}

/**
 * Was „Im Laden" zeigt: { abteilungen: [{ name, zeilen }], wagen: [Zeilen, die letzte zuerst], imWagen, gesamt, vorrat }. Zeilen wie aus
 * `ladenZeile`, dazu `drin`: Sie liegt im Wagen. Gezählt wird, was zu kaufen war oder ist; was man daheim hat, nicht.
 */
export function ladenBild({ kaufen, vorrat }, halt = null) {
  const zeilen = [...kaufen, ...vorrat].filter((x) => istOffen(x) || x.zustand === 'wagen').map((x) => {
    const drin = x.zustand === 'wagen';
    const fest = halt?.gehalten.get(x.key);
    return { ...(fest?.zeile ?? ladenZeile(x)), drin, stelle: x.stelle, gruppe: fest?.gruppe ?? (drin ? 'wagen' : 'offen') };
  });
  const platz = (x) => halt?.reihe.indexOf(x.key) ?? -x.stelle;
  return {
    abteilungen: nachAbteilung(zeilen.filter((x) => x.gruppe === 'offen')),
    wagen: zeilen.filter((x) => x.gruppe === 'wagen').sort((a, b) => platz(a) - platz(b)),
    imWagen: zeilen.filter((x) => x.drin).length,
    gesamt: zeilen.length,
    vorrat: vorrat.length
  };
}
/** Alle Zeilen von oben nach unten. */
const vonOben = ({ abteilungen, wagen }) => [...abteilungen.flatMap((a) => a.zeilen), ...wagen];

export const zaehlText = ({ imWagen, gesamt }) => `${imWagen} von ${gesamt}`;

/** Ein Tipp auf eine Zeile: in den Wagen oder zurück. Liefert { halt, ansage }, oder null, wenn es die Zeile nicht mehr gibt. */
export function tippeAn(liste, key, halt = null) {
  const vorher = ladenBild(einkaufsBild(liste), halt);
  const zeile = vonOben(vorher).find((x) => x.key === key);
  if (!zeile) return null;
  const gemerkt = halt?.gehalten.get(key);
  const davor = setzeImWagen(liste, key, !zeile.drin, gemerkt?.davor);
  const gehalten = new Map(halt?.gehalten);
  const { drin, gruppe, stelle, ...fest } = zeile;
  if (!gemerkt) gehalten.set(key, { zeile: fest, gruppe, davor: drin ? undefined : davor });
  const neu = { gehalten, reihe: halt?.reihe ?? vorher.wagen.map((x) => x.key) };
  return { halt: neu, ansage: `${zeile.name} ${drin ? 'wieder auf der Liste' : 'im Wagen'}, ${zaehlText(ladenBild(einkaufsBild(liste), neu))}` };
}

const rueckt = (x) => x.gruppe !== (x.drin ? 'wagen' : 'offen');
/** Rückt beim Loslassen überhaupt etwas? Zweimal angetippt bleibt die Zeile, wo sie ist. */
export const wirdRuecken = (bild) => vonOben(bild).some(rueckt);
/**
 * Wohin der Fokus geht, wenn die Zeile `key` gleich wegrückt: auf die, die danach an ihrer Stelle steht, am Ende der Gruppe auf die davor.
 * null: Die Gruppe ist dann leer.
 */
export function nachbarVon(bild, key) {
  const zeilen = vonOben(bild);
  const i = zeilen.findIndex((x) => x.key === key);
  if (i < 0 || !rueckt(zeilen[i])) return key;
  const bleibt = (x) => x.gruppe === zeilen[i].gruppe && !rueckt(x);
  return (zeilen.slice(i).find(bleibt) ?? zeilen.slice(0, i).reverse().find(bleibt))?.key ?? null;
}
