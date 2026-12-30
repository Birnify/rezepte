// Bereitstellen: welche Teile, abzuhakende Zutaten, Geräte und für welchen Tag.
import { heute, kurz } from '../helfer.js';
import { z, speichern } from './stand.js';
import { erledigt, faktor } from './rezepte.js';
import { terminFuer, tagVon, geplant } from './plan.js';
import { teilKey, schrittKey } from './vorgang.js';
import { aktiverVorgang, begonneneTeile, timerVon, wartenderTeil } from './lebenslauf.js';
import { timerOrt } from './timer.js';
import { kochAuswahl } from './kochen.js';
import { wirdGekauft } from './einkauf.js';
import { zutatAngabe } from './beugung.js';
import { folgeMinuten } from './tagesrechnung.js';
import { istDrucktopf, topfHinweis, topfName } from './topf.js';

export const bereitHaken = (r) => z.bereit[r.id] || {};
export function setzeBereit(r, key, an) {
  (z.bereit[r.id] ||= {})[key] = an;
  speichern();
}

/**
 * Was für einen Teil bereitzustellen ist: [{ key, name, menge, unter }], seine Zutaten und die zugekauften Teile, die er braucht
 * („Nudelteig, frisch"). Der Haken einer Zutat hängt an ihrer Stelle in der Liste, der eines Zukaufs am Teil.
 */
export function bereitZutaten(r, b) {
  const zeile = (key, x, unter) => { const { name, menge } = zutatAngabe(x, faktor(r)); return { key, name, menge, unter }; };
  const gekauft = r.bausteine.filter((x) => b.braucht?.includes(x.id) && wirdGekauft(r, x));
  return [
    ...b.zutaten.map((x, i) => zeile(`${b.id}:${i}`, x, x.vorbereitung)),
    ...gekauft.map((x) => zeile(`${b.id}:zukauf-${x.id}`, x.zukaufen, 'zugekauft'))
  ];
}

/** Schlüssel aller Zutaten, die beim Bereitstellen abzuhaken sind. */
export const bereitSchluessel = (r, bausteine) => bausteine.flatMap((b) => bereitZutaten(r, b).map((x) => x.key));

/** Geräte nur für die gekochten Teile. Hat das Rezept nur einen Teil, genügt die Angabe am Rezept. */
export function geraeteFuer(r, bausteine) {
  const amTeil = [...new Set(bausteine.flatMap((b) => b.geraete || []))];
  return !amTeil.length && bausteine.length && r.bausteine.length === 1 ? r.geraete || [] : amTeil;
}

export const geraetSchluessel = (name) => `geraet:${name}`;

const zaehle = (r, zeilen) => ({ fertig: zeilen.filter((k) => bereitHaken(r)[k]).length, gesamt: zeilen.length });
/** Wie viele Zutaten bereitstehen. */
export const bereitStand = (r, bausteine) => zaehle(r, bereitSchluessel(r, bausteine));
/**
 * Die Geräte mehrerer Gerichte, jedes einmal: [{ name, key, an }]. `paare`: [{ r, bausteine }]. Der Haken steht bei jedem Gericht, das
 * das Gerät braucht; so bleibt er, wenn man eines davon für sich öffnet. Der Schlüssel nennt das Gerät, wie es im Rezept steht, `name` den
 * Schnellkochtopf in der nötigen Größe: Der Haken bleibt, wenn sich die Portionen ändern.
 */
export function geraeteZeilen(paare) {
  const brauchen = (name) => paare.filter(({ r, bausteine }) => geraeteFuer(r, bausteine).includes(name));
  const namen = [...new Set(paare.flatMap(({ r, bausteine }) => geraeteFuer(r, bausteine)))];
  return namen.map((name) => ({ name: topfName(name, brauchen(name).map(({ r }) => r)), key: geraetSchluessel(name), an: brauchen(name).every(({ r }) => bereitHaken(r)[geraetSchluessel(name)]) }));
}
export function setzeGeraet(paare, key, an) {
  for (const { r, bausteine } of paare) if (geraeteFuer(r, bausteine).some((name) => geraetSchluessel(name) === key)) setzeBereit(r, key, an);
}

/**
 * Was bei größerer Menge anders ist: Sätze für die graue Zeile „Größere Menge", ab der anderthalbfachen des Gerichts, das am stärksten
 * wächst. Reicht der Schnellkochtopf nicht, den ein gewählter Teil braucht, steht das je Gericht da, statt der allgemeinen Gefäßzeile.
 */
export function groessereMenge(paare) {
  const topf = new Map(paare.filter(({ r, bausteine }) => geraeteFuer(r, bausteine).some(istDrucktopf)).map(({ r }) => [r, topfHinweis(r)]).filter(([, satz]) => satz));
  return [
    ...(paare.some(({ r }) => faktor(r) >= 1.5) ? ['Aufkochen und Einkochen dauern länger. Es gilt das Fertig-Zeichen, nicht die Zeit.'] : []),
    ...[...topf].map(([r, satz]) => (paare.length > 1 ? `${kurz(r)}: ${satz}` : satz)),
    ...(paare.some(({ r }) => faktor(r) >= 2 && !topf.has(r)) ? ['Topf- und Pfannengröße prüfen.'] : [])
  ];
}

/** Länger als das ist kein Gericht für einen Tag, in Minuten bis zum letzten Handgriff. */
const EIN_TAG = 6 * 60;
const vorlauf = (b) => b.vorab?.tage || 0;
/** Über wie viele Tage man das Gericht kocht, das Haltbarste zuerst: [2, 1, 0]. */
const kochtage = (r) => [...new Set(geplant(r).map(vorlauf))].sort((a, b) => b - a);

/**
 * Was beim Bereitstellen vorgewählt ist (konzept-verbesserung.md 6.7): `kochAuswahl` und dazu `fall`:
 *   gewaehlt   der Koch hat die Teile bestimmt, oder es wird schon gekocht
 *   heute      laut Plan heute fällig oder überfällig
 *   spaeter    der Termin kommt erst, heute ist nichts fällig: Nichts ist vorgewählt
 *   alles      ohne Termin, in einem Zug zu schaffen
 *   ersterTag  ohne Termin, über `tage` Tage: vorgewählt ist der Tag `nummer`
 */
export function bereitAuswahl(r, liste) {
  const auswahl = kochAuswahl(r, liste);
  const { bausteine, ausgesucht } = auswahl;
  if (ausgesucht) return { ...auswahl, fall: 'gewaehlt' };
  if (terminFuer(r)) return { ...auswahl, fall: bausteine.length ? 'heute' : 'spaeter' };
  const tage = kochtage(r);
  if (tage.length < 2 || !bausteine.length || folgeMinuten(r, bausteine) <= EIN_TAG) return { ...auswahl, fall: 'alles' };
  const erster = Math.max(...bausteine.map(vorlauf));
  return { ...auswahl, bausteine: bausteine.filter((b) => vorlauf(b) === erster), fall: 'ersterTag', tage: tage.length, nummer: tage.indexOf(erster) + 1 };
}
/** War für heute etwas vorgesehen, das schon erledigt ist? */
export function heuteErledigt(r) {
  const t = terminFuer(r);
  return !!t && geplant(r).some((b) => erledigt(r, b) && tagVon(t, b) <= heute());
}
/** Am wievielten Kochtag der Teil dran ist. */
export const kochtagVon = (r, b) => kochtage(r).indexOf(vorlauf(b)) + 1;

/** Teile, die etwas brauchen, nur, wenn das Gebrauchte erledigt, gekauft oder mitgewählt ist; wartet es noch, ist es nicht da. */
function ohneUnfertige(r, bausteine) {
  const zuMachen = geplant(r).filter((b) => !erledigt(r, b));
  let wahl = bausteine;
  for (;;) {
    const bleibt = wahl.filter((b) => !zuMachen.some((x) => x !== b && b.braucht?.includes(x.id) && !wahl.includes(x)));
    if (bleibt.length === wahl.length) return wahl;
    wahl = bleibt;
  }
}

/**
 * Die Teile zum Wählen in der Reihenfolge des Rezepts: [{ b, vorgewaehlt, erledigt, tag, laeuft, wartet }]. Vorgewählt ist,
 * was laut Auswahl (`bereitAuswahl`) dran ist; was der Koch selbst ausgesucht hat, bleibt ganz. `tag`: für einen späteren Tag
 * geplant. `laeuft` ({ timer }): begonnen im laufenden Kochen und deshalb fest gewählt; `timer` endet als nächster oder ist
 * null. `wartet`: siehe `wartenderTeil`; der Teil lässt sich nicht wählen. `wartetAuf` ({ b, timer, fertig }): Ein Teil, den
 * dieser braucht, wartet noch; wählen lässt er sich trotzdem.
 */
export function teileZurWahl(r, { bausteine, ausgesucht }) {
  const vorgewaehlt = ausgesucht ? bausteine : ohneUnfertige(r, bausteine);
  const selbst = geplant(r);
  const t = terminFuer(r);
  const aktiv = aktiverVorgang(r);
  const begonnen = aktiv ? begonneneTeile(aktiv.id) : new Set();
  const eigene = aktiv ? timerVon(aktiv.id).sort((x, y) => x.ende - y.ende) : [];
  const wartende = new Map(r.bausteine.filter((b) => !begonnen.has(teilKey(r, b))).map((b) => [b, wartenderTeil(r, b)]));
  /** Im laufenden Kochen ist alles getan, nur die letzte Wartezeit läuft noch. */
  const nurTimer = (b) => {
    const timer = eigene.find((x) => timerOrt(x).b === b);
    const getan = b.schritte.every((s) => z.kochen[aktiv?.id]?.fertig.includes(schrittKey(r, b, s)));
    return timer && getan ? { timer, fertig: true } : null;
  };
  const wartetAuf = (b) => r.bausteine.filter((x) => b.braucht?.includes(x.id) && selbst.includes(x) && !erledigt(r, x))
    .map((x) => ({ b: x, ...(wartende.get(x) || nurTimer(x)) })).find((x) => x.timer) || null;
  return r.bausteine.filter((b) => selbst.includes(b) || bausteine.includes(b) || wartende.get(b)).map((b) => {
    const laeuft = begonnen.has(teilKey(r, b)) ? { timer: eigene.find((x) => !x.ohne && timerOrt(x).b === b) || null } : null;
    const fertig = erledigt(r, b);
    const tag = t && !fertig ? tagVon(t, b) : null;
    return { b, vorgewaehlt: vorgewaehlt.includes(b), erledigt: fertig, tag: tag > heute() ? tag : null, laeuft, wartet: wartende.get(b) || null, wartetAuf: fertig || laeuft ? null : wartetAuf(b) };
  });
}

/** Der Hauptknopf: `laufend` sind die Teile des laufenden Kochens (null ohne). */
export function losText(laufend, bausteine) {
  if (!laufend) return 'Los geht\'s';
  return bausteine.every((b) => laufend.includes(b)) ? 'Weiterkochen' : 'Dazunehmen und weiterkochen';
}

