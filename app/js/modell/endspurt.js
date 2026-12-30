// Der Endspurt eines Essens: Wann jeder Teil beginnt, damit nichts lange fertig herumsteht. Rein gerechnet, ohne Kochfolge: Jeder Teil ist
// ein Muster aus Händen und Ofen, die Muster werden rückwärts von der Servierzeit so ineinandergeschoben, dass sich nichts überlappt.
// Ob es beim Kochen so kommt, prüft `plane` (menue.js) mit der Kochfolge.
//
//   Aufgabe   { id, gang, haelt, fuer, stuecke }   ein Teil. `gang`: Nummer seines Gangs, `haelt`: so viele Minuten darf er fertig stehen
//             (null: beliebig), `fuer`: die Aufgaben, die ihn brauchen; leer: Er wird serviert
//   Schnitt   { key, wartet }   ein Schritt, vor dem der Teil warten darf, höchstens `wartet` Minuten
//   Stück     { von, dauer, haende: [[von, bis, art]], ofen: [{ von, bis, grad, art }], wartet, heiss, schluss }   was zwischen zwei Schnitten in einem Zug
//             geht. `heiss`: die Ofenzeit, die danach weitergeht. `von`: seit dem Beginn des Teils, die übrigen Zeiten seit dem des Stücks. `schluss`: ab wann der Gang davor serviert sein muss
import { vertraegt, istVorheizen } from './ofen.js';
import { istFrei, istGebunden, gelegtIn } from './kochteil.js';

const MINUTE = 60000;
/** Eine Wartezeit zu starten oder nach ihr zu sehen ist auch ein Handgriff. */
const HANDGRIFF = MINUTE / 2;
/** So lange darf etwas liegen, in Minuten: Vorbereitetes, das noch kalt ist; was gleich in den Ofen kommt; was ruht, zieht oder kühlt. */
const KALT = 120;
const VOR_DEM_OFEN = 45;
const RUHT = 30;
/** Ab hier ist es nicht mehr kalt. */
const WARM = /\bstufe\b|\bherd|koch|erhitz|heiß|schmelz|schäum|\bbrat/i;

const LOCKER = 0;
const FEST = 1;
const GRIFF = 2;
/**
 * Die Hände einer Vorausberechnung: [[von, bis, art]], Aneinanderliegendes derselben Art zusammengefasst. FEST ist, wobei man bleiben muss oder
 * was zusammengehört, LOCKER anderes; ein GRIFF startet nur eine Wartezeit und passt zwischen lockere Schritte.
 */
function haendeVon(eintraege) {
  const liste = [];
  eintraege.forEach(({ schritt, um, bis }, i) => {
    const griff = bis - um < HANDGRIFF;
    const fest = istGebunden(schritt) || schritt.direkt || eintraege[i + 1]?.schritt.direkt;
    const art = griff ? GRIFF : fest ? FEST : LOCKER;
    const da = liste.at(-1);
    if (da && um <= da[1] && da[2] === art) da[1] = Math.max(da[1], bis); else liste.push([um, griff ? um + HANDGRIFF : bis, art]);
  });
  return liste;
}
const stoertSich = (x, y) => (x === GRIFF ? y === FEST : y !== GRIFF || x === FEST);
/** Der Ofen eines Teils, vom ersten Vorheizen an ohne Lücke, bis das Letzte heraus ist; nur Vorgewärmtes (Teller) bleibt bis zum Ende darin. */
function ofenVon(eintraege, dauer) {
  const im = eintraege.filter((e) => e.schritt.geraet);
  const nurWarm = im.every((e) => istVorheizen(e.schritt));
  return im.map(({ schritt: { geraet: { grad, art } }, um, bis, wartetBis }, i) => ({ grad, art, heizt: istVorheizen(im[i].schritt), von: um, bis: im[i + 1]?.um ?? (nurWarm ? dauer : Math.max(bis, wartetBis ?? 0)) }));
}

/** Vor dem Schritt an dieser Stelle warten, ohne Zusammengehöriges zu trennen: weder eine Kette (`direkt`) noch den Start einer Wartezeit von dem Handgriff davor. */
function trennstelle(schritte, i) {
  let n = i;
  while (n > 0 && (schritte[n].direkt || (istFrei(schritte[n]) && !istFrei(schritte[n - 1])))) n -= 1;
  return n;
}
/**
 * Wo dieser Teil warten darf (Schnitte): bevor er warm wird, bevor er in den Ofen kommt und nach `ruhe`, seiner letzten langen Wartezeit, wenn
 * er darin nur ruht (sonst null). Dazu, wo das Rezept es sagt (`wartet` am Schritt: so viele Minuten darf es davor stehen, etwa warm im Topf vor
 * dem Teller).
 */
export function schnitteVon({ schritte }, ruhe) {
  const warm = schritte.findIndex((s) => s.timer || s.geraet || WARM.test(s.text));
  const ofen = schritte.findIndex((s) => s.geraet && !istVorheizen(s));
  // Auf den heißen Ofen wird ohnehin gewartet; sonst gehört das Hineinschieben zum Handgriff davor.
  const heizt = ofen > 0 && !schritte[ofen].direkt && schritte.slice(0, ofen).some((s) => istVorheizen(s) && istFrei(s));
  const danach = ruhe ? schritte.findIndex((s) => s.nr > ruhe.nr && !gelegtIn(s, [{ schritte }]).includes(ruhe.key)) : -1;
  const liste = [[trennstelle(schritte, warm), KALT], [heizt ? ofen : trennstelle(schritte, ofen), VOR_DEM_OFEN]]
    .filter(([i]) => i > 0 && ((heizt && i === ofen) || !istFrei(schritte[i - 1])))
    .concat(danach > 0 ? [[danach, RUHT]] : [], schritte.map((s, i) => [i, s.wartet]).filter(([i, wartet]) => i > 0 && wartet));
  return [...new Map(liste.sort(([a], [b]) => a - b).map(([i, wartet]) => [schritte[i].key, { key: schritte[i].key, wartet }])).values()];
}

/** Die Stücke eines Teils aus seiner Vorausberechnung ab 0. `schluss`: von wann an der Teil auf den Gang davor wartet, sonst null; `ruht(schritt)`: siehe menue.js. */
export function stueckeVon(eintraege, dauer, schnitte, { schluss = null, ruht = () => false } = {}) {
  const getan = eintraege.filter((e) => !e.uebersprungen && !e.nachsehen);
  const ofen = ofenVon(getan, dauer);
  // Endet er mit einer Wartezeit, gehört das Nachsehen dazu, sofern es dabei nicht nur ruht: In ihr Ende hinein beginnt nichts, bei dem man dabeibleiben muss.
  const alle = getan.at(-1).wartetBis === dauer && !ruht(getan.at(-1).schritt) ? [...getan, { schritt: {}, um: dauer - HANDGRIFF, bis: dauer - HANDGRIFF }] : getan;
  // Nicht mitten im Garen; ein nur vorgeheizter Ofen bleibt über die Wartezeit an (`heiss`).
  const mitten = (von) => ofen.find((o) => o.von < von && o.bis > von);
  const grenzen = getan.map((e) => ({ von: e.um, ...schnitte.find((x) => x.key === e.schritt.key) })).filter(({ von, key }) => key && von > 0 && (mitten(von)?.heizt ?? true));
  return [{ von: 0, key: null }, ...grenzen].map(({ von, key, wartet = 0 }, i) => {
    const bis = grenzen[i]?.von ?? dauer;
    const drin = (x) => x >= von && (x < bis || bis === dauer);
    return {
      key, von, dauer: bis - von, wartet: grenzen[i]?.wartet ?? 0,
      haende: haendeVon(alle.filter((e) => drin(e.um)).map((e) => ({ schritt: e.schritt, um: e.um - von, bis: e.bis - von }))),
      ofen: ofen.filter((o) => o.von < bis && o.bis > von).map((o) => ({ ...o, von: Math.max(o.von, von) - von, bis: Math.min(o.bis, bis) - von })), heiss: i < grenzen.length ? mitten(bis) ?? null : null,
      schluss: schluss == null || schluss >= bis ? null : Math.max(0, schluss - von)
    };
  });
}

/** So spät wie möglich, aber bis `ende` fertig und ohne dass Hände oder Ofen doppelt gebraucht werden: der Beginn. */
function setze(stueck, ende, belegt) {
  let ab = ende - stueck.dauer;
  for (let frei = false; !frei;) {
    frei = true;
    for (const [von, bis, x] of stueck.haende) for (const [a, b, y] of belegt.haende) if (ab + von < b && ab + bis > a && stoertSich(x, y)) { ab = a - bis; frei = false; }
    for (const o of stueck.ofen) for (const x of belegt.ofen) if (ab + o.von < x.bis && ab + o.bis > x.von && !vertraegt(o, x)) { ab = x.von - o.bis; frei = false; }
  }
  return ab;
}

/** Was eine Minute über der Zeit kostet, die der Teil hält: Je empfindlicher, desto mehr. */
export const standKosten = (minuten, haelt) => (haelt == null ? 0 : Math.max(0, minuten - haelt) * (1 + 10 / (haelt + 5)));
/** So viel zu früh darf ein Gang fertig sein, in Minuten; geplant wird mit etwas Luft dazu. */
export const ZU_FRUEH = 20;
export const FRUEH = 18;
/** Was es kostet, wenn ein Gang noch früher fertig ist. */
export const zuFrueh = (minuten) => Math.max(0, minuten - FRUEH) * 10;
/** Eine Minute Schlussstück vor dem Servieren des Gangs davor: Die Kochfolge ließe es warten, und der Gang käme zu spät. */
const VOR_DEM_GANG = 4;
/** Der Ofen müsste zwischendurch anders heiß sein. */
const OFEN_WEG = 200;
/** Bei sonst gleichen Verteilungen die, bei der man später anfängt. */
const FRUEHER = 0.05;

/** So viele angefangene Verteilungen verfolgt die Suche nebeneinander. */
const BREITE = 60;
/**
 * Die besten Verteilungen, die beste zuerst: [{ zeiten: Aufgabe → [Beginn je Stück], kosten }]. `fristen`: je Gang, wann er fertig sein soll.
 * Gesetzt wird von hinten, Stück für Stück; gesucht ist die Reihenfolge, denn wer zuerst kommt, steht am kürzesten. Nach jedem Stück bleiben
 * die `BREITE` günstigsten Anfänge übrig.
 */
export function verteilungen(aufgaben, fristen, anzahl = 3) {
  const nr = (id) => aufgaben.findIndex((t) => t.id === id);
  const stellen = aufgaben.flatMap(({ stuecke: alle }, i) => alle.map((s, n) => ({ i, n, s, letztes: n === alle.length - 1 })));
  const fuer = aufgaben.map((t) => t.fuer.map(nr));
  const spaetestens = Math.max(...fristen);
  /** Das Stück so spät wie möglich: { ab, kosten }; null, wenn erst noch etwas gesetzt sein muss, das danach kommt. */
  const lege = ({ i, n, s, letztes }, { zeiten, haende, ofen }) => {
    const belegt = { haende, ofen };
    const { haelt, gang } = aufgaben[i];
    if (!letztes) {
      const danach = zeiten[i][n + 1];
      if (danach == null) return null;
      const ab = setze(s, danach, belegt);
      // Bleibt der Ofen bis zum nächsten Stück an, darf ihn solange niemand anders brauchen.
      const stoert = s.heiss && ofen.some((o) => o.bis > ab + s.dauer && o.von < danach && !vertraegt(o, s.heiss));
      return { ab, kosten: Math.max(0, (danach - ab - s.dauer) / MINUTE - s.wartet) * VOR_DEM_GANG + (stoert ? OFEN_WEG : 0) };
    }
    const beginne = fuer[i].map((x) => zeiten[x][0]);
    if (beginne.includes(null)) return null;
    const ab = setze(s, beginne.length ? Math.min(...beginne) : fristen[gang], belegt);
    const steht = (beginne.length ? Math.max(...beginne) : fristen[gang]) - ab - s.dauer;
    const vorher = s.schluss == null ? 0 : Math.max(0, fristen[gang - 1] - ab - s.schluss);
    return { ab, kosten: standKosten(steht / MINUTE, haelt) + vorher / MINUTE * VOR_DEM_GANG };
  };
  /** Was als Nächstes gesetzt werden kann, und was die Verteilung mindestens kostet: Mehr Gesetztes schiebt alles nur weiter nach vorn. */
  const ergaenzt = (x) => {
    const naechste = x.offen.map((stelle) => ({ stelle, ...lege(stelle, x) })).filter((y) => y.ab != null);
    const anfang = Math.min(x.anfang, ...naechste.map((y) => y.ab));
    // Liegt ein ganzer Gang zu weit vorn, hilft es nicht, dass er dann gleich serviert würde.
    const enden = aufgaben.map((t, i) => (t.fuer.length ? null : { gang: t.gang, um: x.zeiten[i].at(-1) == null ? Infinity : x.zeiten[i].at(-1) + t.stuecke.at(-1).dauer })).filter(Boolean);
    const frueh = fristen.reduce((summe, frist, gang) => summe + zuFrueh((frist - Math.max(...enden.filter((e) => e.gang === gang).map((e) => e.um))) / MINUTE), 0);
    return { ...x, naechste, kosten: frueh + x.bisher + naechste.reduce((summe, y) => summe + y.kosten, 0) + (spaetestens - anfang) / MINUTE * FRUEHER };
  };
  const mit = (x, { stelle: { i, n, s }, ab, kosten }) => ({
    zeiten: x.zeiten.map((y, k) => (k === i ? y.map((um, m) => (m === n ? ab : um)) : y)), offen: x.offen.filter((y) => y.s !== s), bisher: x.bisher + kosten, anfang: Math.min(x.anfang, ab),
    haende: [...x.haende, ...s.haende.map(([von, bis, art]) => [ab + von, ab + bis, art])],
    ofen: [...x.ofen, ...s.ofen.map((o) => ({ ...o, von: ab + o.von, bis: ab + o.bis }))]
  });
  let stand = [ergaenzt({ zeiten: aufgaben.map((t) => t.stuecke.map(() => null)), offen: stellen, bisher: 0, anfang: spaetestens, haende: [], ofen: [] })];
  for (const _ of stellen) {
    const neu = new Map(); // in anderer Reihenfolge dasselbe zählt einmal
    for (const x of stand) for (const y of x.naechste) { const z = mit(x, y); const key = z.zeiten.join(); if (!neu.has(key)) neu.set(key, z); }
    stand = [...neu.values()].map(ergaenzt).sort((a, b) => a.kosten - b.kosten).slice(0, BREITE);
  }
  // Unterscheiden sie sich nur in Vorbereitungen, genügt eine davon.
  const enden = (x) => x.zeiten.map((y) => y.at(-1)).join();
  return stand.filter((x, i) => stand.findIndex((y) => enden(y) === enden(x)) === i).slice(0, anzahl).map(({ zeiten, kosten }) => ({ zeiten: new Map(aufgaben.map((t, i) => [t.id, zeiten[i]])), kosten }));
}
