// Was an welchem Tag zu tun ist: Posten, Tagesliste, nächste Schritte und mögliche Tage.
import { heute, tagMinus } from '../helfer.js';
import { rezept, erledigt, arbeitVon } from './rezepte.js';
import { wartet } from './lebenslauf.js';
import { planListe, nachDatum, geplant, tagVon, moeglicheTage } from './plan.js';

export { moeglicheTage };
/** Der Termin ist vorbei, und es ist noch etwas zu tun: Im Plan steht „überfällig". */
export const istUeberfaellig = (e) => !!e.datum && e.datum < heute() && geplant(rezept(e.rezept)).some((b) => !erledigt(rezept(e.rezept), b) && !wartet(rezept(e.rezept), b));

/** Alle geplanten Bausteine aller Gerichte mit Termin (`liste`: Plan-Einträge), je mit ihrem Tag. `wartet`: Nur sein letzter Timer ist noch offen. */
export const posten = (liste = planListe()) => liste.filter((e) => e.datum).flatMap((e) => {
  const r = rezept(e.rezept);
  return geplant(r).map((b) => ({ e, r, b, tag: tagVon(e, b), fertig: erledigt(r, b), wartet: wartet(r, b) }));
});
export const arbeitDer = (liste) => liste.reduce((n, p) => n + arbeitVon(p.b), 0);

/** Ist an dem Posten noch zu arbeiten? */
export const zuTun = (p) => !p.fertig && !p.wartet;

/** Posten eines Tages; heute stehen offene von früher davor und sind mit `alt` markiert (überfällig), außer sie warten nur. */
export function postenAmTag(alle, tag) {
  const ueberfaellig = tag === heute()
    ? alle.filter((p) => p.tag < tag && !p.fertig).sort((a, b) => a.tag.localeCompare(b.tag)).map((p) => ({ ...p, alt: !p.wartet }))
    : [];
  return [...ueberfaellig, ...alle.filter((p) => p.tag === tag)];
}

/** Der angetippte Tag; ohne Wahl oder wenn er vorbei ist: heute. */
export const tagOderHeute = (tag) => (tag > heute() ? tag : heute());

/** Markierung in der Wochenleiste: { essen, vorab }; `vorab`: Vorbereitung für ein späteres Essen ist offen. */
export const tagArt = (iso, alle, eintraege) => ({
  essen: eintraege.some((e) => e.datum === iso), vorab: alle.some((p) => p.tag === iso && p.e.datum !== iso && zuTun(p))
});

/** Was der Bildschirmleser zu den Zeichen eines Tages sagt: „Essen geplant, Vorbereitung offen". */
export const tagArtText = ({ essen, vorab }) => [essen && 'Essen geplant', vorab && 'Vorbereitung offen'].filter(Boolean).join(', ');

/**
 * Die Zeichen für eine Tagesreihe, in der gerade Gerichte terminiert werden: wie `tagArt`, aber ohne diese Gerichte (`ohne`: ihre
 * Rezept-IDs). Ihr eigener alter Termin sähe sonst aus wie etwas anderes, das an dem Tag schon geplant ist.
 */
export function tagArtOhne(ohne) {
  const liste = planListe().filter((e) => !ohne.has(e.rezept));
  const [alle, datiert] = [posten(liste), liste.filter((e) => e.datum)];
  return (iso) => tagArt(iso, alle, datiert);
}

/**
 * Die Posten eines Tages je Gericht, das nächste Essen zuerst: [{ e, r, posten }]. Überfälliges steht im Gericht vorn, Erledigtes am Ende.
 */
export const nachGericht = (liste) => [...new Set(liste.map((p) => p.e))].sort(nachDatum).map((e) => {
  const eigene = liste.filter((p) => p.e === e);
  return { e, r: eigene[0].r, posten: [...eigene.filter((p) => !p.fertig), ...eigene.filter((p) => p.fertig)] };
});

/**
 * Die Planseite als Liste von Tagen: [{ tag, essen, vorab }], je Gericht { e, r, posten } mit den Teilen dieses Tages. Heute steht immer da
 * und nimmt Überfälliges auf, auch Gerichte, deren Termin vorbei ist. `dazu`: ein angetippter Tag, der sonst fehlte.
 */
export function tagesListe(alle, datiert, dazu = null) {
  const h = heute();
  const tage = new Set([h, dazu, ...alle.map((p) => p.tag), ...datiert.map((e) => e.datum)].filter((t) => t >= h));
  return [...tage].sort().map((tag) => {
    const gruppen = nachGericht(postenAmTag(alle, tag));
    const isst = (e) => e.datum === tag || (tag === h && e.datum < h);
    // Ist alles vorgekocht oder gekauft, hat der Esstag keine Teile; gegessen wird trotzdem.
    const ohneTeile = datiert.filter((e) => isst(e) && !gruppen.some((x) => x.e === e)).map((e) => ({ e, r: rezept(e.rezept), posten: [] }));
    return { tag, essen: [...gruppen.filter((x) => isst(x.e)), ...ohneTeile].sort((a, b) => nachDatum(a.e, b.e)), vorab: gruppen.filter((x) => !isst(x.e)) };
  });
}

/** Der Plan gegliedert: Gerichte mit Termin, das nächste Essen zuerst, und die ohne Termin. */
export function planGliederung() {
  const liste = planListe();
  const datiert = liste.filter((e) => e.datum).sort(nachDatum);
  return { liste, datiert, offen: liste.filter((e) => !e.datum) };
}

/** Wie viele geplante Teile eines Gerichts erledigt sind. */
export function fortschritt(r) {
  const alle = geplant(r);
  return { fertig: alle.filter((b) => erledigt(r, b)).length, von: alle.length };
}

/** Geplante Teile nach Tag; ohne Termin (t null) die am längsten haltbaren zuerst. Erledigte stehen am Ende. */
export function teileNachTag(r, t) {
  return [...geplant(r)].sort((a, b) => erledigt(r, a) - erledigt(r, b)
    || (t ? tagVon(t, a).localeCompare(tagVon(t, b)) : (b.vorab?.tage || 0) - (a.vorab?.tage || 0)));
}

/** Der Tag vor dem frühesten möglichen, wenn er noch bevorsteht: zur Erklärung gesperrt gezeigt. */
export function zuFrueh(t, b) {
  const davor = tagMinus(t.datum, (b.vorab?.tage || 0) + 1);
  return davor < heute() || davor >= t.datum ? null : davor;
}
