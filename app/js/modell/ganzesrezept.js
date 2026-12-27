// Das ganze Rezept zum Lesen (konzept-ganzes-rezept.md): was einen erwartet und was ineinandergreift. Ändert nichts am Stand.
import { dauer, zahl, minutenText } from '../helfer.js';
import { geplant } from './plan.js';
import { wirdGekauft } from './einkauf.js';
import { geraeteFuer } from './bereit.js';
import { teilZeit } from './tagesrechnung.js';
import { gartNoch, ruhewort } from './kochfolge.js';
import { istFrei } from './kochteil.js';
import { timerBis } from './schrittangaben.js';

/** Kürzere Wartezeiten nennt der Ablauf nicht, in Minuten. */
const NENNENSWERT = 15;

const vorlauf = (b) => b.vorab?.tage || 0;
/** „am Tag", „am Vortag", „3 Tage vorher" */
export const vorlaufWort = (tage) => (tage === 0 ? 'am Tag' : tage === 1 ? 'am Vortag' : `${tage} Tage vorher`);

/** So viele Schritte zeigt die Seite: ohne die Teile, die gekauft werden. */
export const schrittZahl = (r) => geplant(r).reduce((n, b) => n + b.schritte.length, 0);

/** Die Geräte, jedes einmal. Manche stehen nur am Rezept, ohne Teil; wird ein Teil gekauft, zählen nur die der übrigen Teile. */
export function geraete(r) {
  const teile = geplant(r);
  return [...new Set([...(teile.length === r.bausteine.length ? r.geraete ?? [] : []), ...geraeteFuer(r, teile)])];
}

const inWorten = (min) => (Number.isInteger(min) ? dauer(min) : `${minutenText(min)} Min.`);
/** „8–10 Min.", „12–24 Std.", „1 Std.–1 Std. 15 Min."; ohne Ende nur „45 Min." */
export function zeitspanne(von, bis) {
  if (!bis) return inWorten(von);
  if (bis < 60) return `${zahl(von)}–${zahl(bis)} Min.`;
  if (von >= 60 && von % 60 === 0 && bis % 60 === 0) return `${von / 60}–${bis / 60} Std.`;
  return `${inWorten(von)}–${inWorten(bis)}`;
}

/** „45 Min.", wenn man in der Wartezeit dieses Schritts die Hände frei hat, sonst null. */
export const haendeFrei = (s) => (istFrei(s) ? zeitspanne(s.timer, timerBis(s)) : null);

/** Die längste Zeit, in der ein Teil nur kühlt, ruht oder zieht: „24–48 Std. kühlen". Was gart, steckt schon in „insgesamt". */
export function laengstesRuhen(b) {
  const [s] = b.schritte.filter((x) => istFrei(x) && x.timer >= NENNENSWERT && !gartNoch(x)).sort((x, y) => y.timer - x.timer);
  return s ? `${haendeFrei(s)} ${ruhewort(s).tun}` : null;
}

/** Je Vorlauftag, der früheste zuerst: [{ tage, wort, teile: [{ b, gekauft, zeit, ruhen }] }]. `zeit` und `ruhen` fehlen an gekauften Teilen. */
export function ablauf(r) {
  const tage = [...new Set(r.bausteine.map(vorlauf))].sort((x, y) => y - x);
  return tage.map((n) => ({
    tage: n,
    wort: vorlaufWort(n),
    teile: r.bausteine.filter((b) => vorlauf(b) === n).map((b) => (wirdGekauft(r, b)
      ? { b, gekauft: true, zeit: null, ruhen: null }
      : { b, gekauft: false, zeit: teilZeit(r, b), ruhen: laengstesRuhen(b) }))
  }));
}

/**
 * Was ein Schritt nebenbei erledigt, weil das Rezept ihn in eine Wartezeit legt (`waehrend`). Es steht nur am ersten Schritt einer
 * Folge; ist der andere Teil gekauft, gibt es seine Wartezeit nicht.
 */
export function nebenbei(r, b, s) {
  const davor = b.schritte[b.schritte.indexOf(s) - 1];
  if (!s.waehrend || davor?.waehrend === s.waehrend) return null;
  const [teil, id] = s.waehrend.split('/');
  const anderer = r.bausteine.find((x) => x.id === teil);
  const stelle = anderer ? anderer.schritte.findIndex((x) => x.id === id) : -1;
  if (stelle < 0) return null;
  if (anderer === b) return `währenddessen: Schritt ${stelle + 1} läuft`;
  if (wirdGekauft(r, anderer)) return null;
  // Ohne Verb am Teilnamen („Salzkartoffeln gart" stimmt nicht); mehr als einen Tag vorher ist kein brauchbarer Rat.
  const frueher = vorlauf(anderer) - vorlauf(b);
  if (frueher > 1) return null;
  return frueher > 0 ? `geht auch ${vorlaufWort(vorlauf(anderer))}, zusammen mit: ${anderer.name}` : `währenddessen läuft: ${anderer.name}`;
}

/** Die Notizen des Rezepts ohne den Bildnachweis („Bild: https://… (CC BY 4.0)"), der klein darunter steht: { notizen, nachweise }. */
export function notizenVon(r) {
  const istNachweis = (n) => /^Bild:\s*https?:\/\//i.test(n);
  const alle = r.notizen ?? [];
  return { notizen: alle.filter((n) => !istNachweis(n)), nachweise: alle.filter(istNachweis) };
}
