// Das ganze Rezept zum Lesen (konzept-ganzes-rezept.md): was einen erwartet und was ineinandergreift. Ändert nichts am Stand.
import { dauer, zahl, minutenText } from '../helfer.js';
import { wirdGekauft } from './einkauf.js';
import { geraeteFuer } from './bereit.js';
import { topfName } from './topf.js';
import { teilZeit } from './tagesrechnung.js';
import { gartNoch, ruhewort } from './kochfolge.js';
import { istFrei } from './kochteil.js';
import { timerBis } from './schrittangaben.js';

/** Kürzere Wartezeiten nennt der Ablauf nicht, in Minuten. */
const NENNENSWERT = 15;

const vorlauf = (b) => b.vorab?.tage || 0;
/** „am Tag", „am Vortag", „3 Tage vorher" */
export const vorlaufWort = (tage) => (tage === 0 ? 'am Tag' : tage === 1 ? 'am Vortag' : `${tage} Tage vorher`);

/** So viele Schritte zeigt die Seite: alle, auch die der Teile, die gekauft werden (die Seite zeigt das ganze Rezept). */
export const schrittZahl = (r) => r.bausteine.reduce((n, b) => n + b.schritte.length, 0);

/** Die Geräte, jedes einmal, für alle Teile, der Schnellkochtopf in der nötigen Größe. Manche stehen nur am Rezept, ohne Teil. */
export const geraete = (r) => [...new Set([...(r.geraete ?? []), ...geraeteFuer(r, r.bausteine)].map((name) => topfName(name, [r])))];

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

/** Die Marke am Schritt: „**Hände frei** · 45 Min.", mit `dabei` auch, was man zwischendurch tut („· alle 15 Min. rühren"). */
export const freiMarke = (s) => (istFrei(s) ? ['**Hände frei**', haendeFrei(s), s.dabei].filter(Boolean).join(' · ') : null);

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
    teile: r.bausteine.filter((b) => vorlauf(b) === n).map((b) => ({ b, gekauft: wirdGekauft(r, b), zeit: teilZeit(r, b), ruhen: laengstesRuhen(b) }))
  }));
}

/**
 * Was ein Schritt nebenbei erledigt, weil das Rezept ihn in eine Wartezeit legt (`waehrend`). Es steht nur am ersten Schritt einer
 * Folge und nennt einen anderen Teil nur einmal; ist der andere Teil gekauft, gibt es seine Wartezeit nicht. Der Rat, einen Teil
 * schon früher mitzumachen, steht nur, wo er sich aufbewahren lässt (`vorab.lagerung`).
 */
export function nebenbei(r, b, s) {
  const davor = b.schritte[b.schritte.indexOf(s) - 1];
  if (!s.waehrend || davor?.waehrend === s.waehrend) return null;
  const [teil, id] = s.waehrend.split('/');
  const anderer = r.bausteine.find((x) => x.id === teil);
  const stelle = anderer ? anderer.schritte.findIndex((x) => x.id === id) : -1;
  if (stelle < 0) return null;
  if (anderer === b) return `währenddessen: Schritt ${stelle + 1} läuft`;
  if (wirdGekauft(r, anderer) || b.schritte.slice(0, b.schritte.indexOf(s)).some((x) => x.waehrend?.startsWith(`${teil}/`))) return null;
  // Ohne Verb am Teilnamen („Salzkartoffeln gart" stimmt nicht); mehr als einen Tag vorher ist kein brauchbarer Rat.
  const frueher = vorlauf(anderer) - vorlauf(b);
  // Liegt der andere Teil an einem früheren Tag, sagt die Seite nichts: Wie lange dieser Teil hält, weiß nur sein eigener Vorlauf.
  return frueher > 0 ? null : `währenddessen läuft: ${anderer.name}`;
}

/** Die Notizen des Rezepts ohne den Bildnachweis („Bild: https://… (CC BY 4.0)"), der klein darunter steht: { notizen, nachweise }. */
export function notizenVon(r) {
  const istNachweis = (n) => /^Bild:\s*https?:\/\//i.test(n);
  const alle = r.notizen ?? [];
  return { notizen: alle.filter((n) => !istNachweis(n)), nachweise: alle.filter(istNachweis) };
}
