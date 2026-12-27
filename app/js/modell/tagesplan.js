// Was an welchem Tag zu tun ist: Posten, Tagesliste, nächste Schritte und mögliche Tage.
import { heute, tagMinus, tagPlus, tagKurz, uhrMinus } from '../helfer.js';
import { rezept, erledigt, arbeitVon, portionen } from './rezepte.js';
import { wartet } from './lebenslauf.js';
import { planListe, nachDatum, terminFuer, geplant, tagVon, vorschlagTag, moeglicheTage } from './plan.js';

export { moeglicheTage };

/** Alle geplanten Bausteine aller Gerichte mit Termin, je mit ihrem Tag. `wartet`: Nur sein letzter Timer ist noch offen. */
export const posten = () => planListe().filter((e) => e.datum).flatMap((e) => {
  const r = rezept(e.rezept);
  return geplant(r).map((b) => ({ e, r, b, tag: tagVon(e, b), fertig: erledigt(r, b), wartet: wartet(r, b) }));
});
export const arbeit = (liste) => liste.reduce((n, p) => n + arbeitVon(p.b), 0);

/** Ist an dem Posten noch zu arbeiten? */
const zuTun = (p) => !p.fertig && !p.wartet;

/** Posten eines Tages; heute stehen offene von früher davor und sind mit `alt` markiert (überfällig), außer sie warten nur. */
export function postenAmTag(alle, tag) {
  const ueberfaellig = tag === heute()
    ? alle.filter((p) => p.tag < tag && !p.fertig).sort((a, b) => a.tag.localeCompare(b.tag)).map((p) => ({ ...p, alt: !p.wartet }))
    : [];
  return [...ueberfaellig, ...alle.filter((p) => p.tag === tag)];
}

/** Die Liste eines Tages und die Minuten, die darin noch offen sind. */
export function tagesListe(alle, tag) {
  const liste = postenAmTag(alle, tag);
  return { liste, minuten: arbeit(liste.filter(zuTun)) };
}

/** Der angetippte Tag; ohne Wahl oder wenn er vorbei ist: heute. */
export const tagOderHeute = (tag) => (tag > heute() ? tag : heute());

/** Markierung in der Wochenleiste: 'essen', 'vorab' (Vorbereitung offen) oder null. */
export function tagArt(iso, alle, eintraege) {
  if (eintraege.some((e) => e.datum === iso)) return 'essen';
  return alle.some((p) => p.tag === iso && zuTun(p)) ? 'vorab' : null;
}

/** Der Plan gegliedert: Gerichte mit Termin je Tag (mit erster Uhrzeit; `zahl`: Portionen, wenn alle gleich viele haben) und die ohne Termin. */
export function planGliederung() {
  const liste = planListe();
  const datiert = liste.filter((e) => e.datum).sort(nachDatum);
  const tage = [...new Set(datiert.map((e) => e.datum))].map((datum) => {
    const gerichte = datiert.filter((e) => e.datum === datum);
    const zahlen = new Set(gerichte.map((e) => portionen(rezept(e.rezept))));
    return { datum, zeit: gerichte[0].zeit, zahl: zahlen.size === 1 ? [...zahlen][0] : null, gerichte };
  });
  return { liste, datiert, tage, offen: liste.filter((e) => !e.datum) };
}

/** Wie viele geplante Teile eines Gerichts erledigt sind. */
export function fortschritt(r) {
  const alle = geplant(r);
  return { fertig: alle.filter((b) => erledigt(r, b)).length, von: alle.length };
}

/** Was bei einem Gericht als Nächstes dran ist. */
export function naechstes(e, r) {
  const alle = geplant(r);
  const wartend = alle.filter((b) => wartet(r, b));
  const offen = alle.filter((b) => !erledigt(r, b) && !wartend.includes(b));
  if (!offen.length) return wartend.length ? `${wartend.length > 1 ? 'warten' : 'wartet'} noch: ${wartend.map((b) => b.name).join(', ')}` : 'alles erledigt';
  if (alle.every((b) => tagVon(e, b) === e.datum)) return 'alles am Tag';
  const tag = offen.map((b) => tagVon(e, b)).sort()[0];
  const wann = tag < heute() ? 'überfällig' : tag === heute() ? 'heute' : tag === tagPlus(heute(), 1) ? 'morgen' : tagKurz(tag);
  return `${wann}: ${offen.filter((b) => tagVon(e, b) === tag).map((b) => b.name).join(', ')}`;
}

/** Geplante Teile nach Tag; ohne Termin (t null) die am längsten haltbaren zuerst. */
export function teileNachTag(r, t) {
  return [...geplant(r)].sort(t
    ? (a, b) => tagVon(t, a).localeCompare(tagVon(t, b))
    : (a, b) => (b.vorab?.tage || 0) - (a.vorab?.tage || 0));
}

/** Tage, auf die sich die Vorbereitung bei einem Essen am `datum` verteilen würde (ohne den Esstag). */
export function vorbereitungsTage(ids, datum) {
  const tage = new Set();
  for (const id of ids) {
    for (const b of geplant(rezept(id))) {
      const tag = tagMinus(datum, b.vorab?.tage || 0);
      if (tag !== datum && tag >= heute()) tage.add(tag);
    }
  }
  return [...tage].sort();
}

/** Der Tag vor dem frühesten möglichen, wenn er noch bevorsteht: zur Erklärung gesperrt gezeigt. */
function zuFrueh(t, b) {
  const davor = tagMinus(t.datum, (b.vorab?.tage || 0) + 1);
  return davor < heute() || davor >= t.datum ? null : davor;
}

/** Alles für die Wahl des Tages eines Bausteins: je Tag Vorschlag, Esstag oder was dort schon liegt. */
export function tagesWahl(r, b) {
  const t = terminFuer(r);
  const andere = posten().filter((p) => zuTun(p) && !(p.r.id === r.id && p.b.id === b.id));
  const tage = moeglicheTage(t, b).map((iso) => ({
    iso,
    gewaehlt: iso === tagVon(t, b),
    vorschlag: iso === vorschlagTag(t, b),
    esstag: iso === t.datum,
    vorUhr: iso === t.datum && r.zeiten?.amTag ? uhrMinus(t.zeit, r.zeiten.amTag) : null,
    minuten: arbeit(andere.filter((p) => p.tag === iso))
  }));
  return { tage, zuFrueh: zuFrueh(t, b) };
}
