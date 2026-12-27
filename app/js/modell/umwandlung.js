// Den gespeicherten Kochstand an die geladenen Rezepte anpassen, einmal je Start:
// 1. `wandleAltenStand`: Format 1 (Schrittnummern) wird Format 2 (feste Schritt-IDs). Kann später ganz entfallen.
// 2. `gleicheRezepteAb`: Ein Vorgang folgt dem geänderten Rezept: Entfallenes verschwindet, Neues und Umgestelltes findet
//    seinen Platz (Regel an `vergleiche`).
import { z, speichern, wandleUm, gueltig, istVorgang, gesaeubert } from './stand.js';
import { daten, rezept } from './rezepte.js';
import { ausKey, teilKey, schrittKeys, neueKennung, istBegonnen, gerichtZu } from './vorgang.js';
import { istGangKey } from './menue.js';

const TAG = 24 * 3600000;
const PAUSE = 'pause';
const VERLOREN = 'Laufendes Kochen konnte nicht übernommen werden. Dein Plan ist unverändert.';
let meldung = null;

/** Was dem Koch zu sagen ist, einmal nach dem Start oder nach dem Neulesen; sonst null. */
export function kochstandMeldung() {
  const war = gesaeubert() ? VERLOREN : meldung;
  meldung = null;
  return war;
}

// ---------- Format 1 → 2 ----------
// Format 1: kochen[rezept][liste] = { i, fertig?, jetzt?, … }, `liste` = „jus,teig", Schritte als laufende Nummer im Rezept;
// timer = [{ id: 'rezept:nr', rezept, baustein, nr, liste?, ende, still?, uebrig? }].

const klar = (objekt) => Object.fromEntries(Object.entries(objekt).filter(([, wert]) => wert !== undefined));

/** Ganz alte Stände kennen nur die Stelle `i`: Alles davor ist erledigt, und jeder laufende Warteschritt samt dem davor. */
function fertigAusStelle(nummern, i, tabelle, timer, r) {
  const teil = (nr) => tabelle[nr].split('/')[0];
  const schritt = (nr) => r.bausteine.find((b) => b.id === teil(nr))?.schritte.find((s) => `${teil(nr)}/${s.id}` === tabelle[nr]);
  const warten = nummern.filter((nr) => schritt(nr)?.frei === true && timer.some((t) => t.nr === nr));
  const uebernommen = warten.flatMap((w) => nummern.filter((nr) => nr <= w && teil(nr) === teil(w)));
  return [...new Set([...nummern.slice(0, Math.min(i, nummern.length - 1)), ...uebernommen])];
}

/** Ein Kochstand als Vorgang; wirft, wenn das Rezept fehlt oder die Tabelle es nicht kennt. */
function alsVorgang(id, rid, liste, s, { tabellen, timer, jetzt }) {
  const r = rezept(rid);
  const tabelle = tabellen[rid];
  if (!r || !Array.isArray(tabelle)) throw new Error(`${rid}: Rezept oder Schrittnummern fehlen.`);
  const ids = liste.split(',');
  const nummern = tabelle.map((_, nr) => nr).filter((nr) => ids.includes(tabelle[nr].split('/')[0]));
  if (!nummern.length) throw new Error(`${rid}: keiner der Teile ist bekannt.`);
  const key = (nr) => (nr === PAUSE ? PAUSE : tabelle[nr] && `${rid}/${tabelle[nr]}`);
  const keys = (karten) => karten?.map(key).filter(Boolean);
  const teil = (bid) => (bid == null ? undefined : `${rid}/${bid}`);
  const uebersetze = (x) => klar({
    fertig: keys(Array.isArray(x.fertig) ? x.fertig : x.i > 0 ? fertigAusStelle(nummern, x.i, tabelle, timer, r) : []),
    jetzt: x.jetzt == null ? undefined : key(x.jetzt),
    ansicht: x.ansicht && key(x.ansicht.karte) ? { ...x.ansicht, karte: key(x.ansicht.karte) } : undefined,
    verlauf: keys(x.verlauf),
    vorher: teil(x.vorher),
    unterbrochen: teil(x.unterbrochen),
    ausPause: x.ausPause,
    erschienen: keys(x.erschienen?.map((t) => t.slice(t.lastIndexOf(':') + 1))),
    platz: x.platz && key(x.platz.nr) ? { key: key(x.platz.nr), stelle: x.platz.stelle } : undefined,
    nurTimer: x.nurTimer,
    von: x.von,
    um: x.um
  });
  const kopf = { anlass: { art: 'gericht', rezept: rid }, teile: ids.map(teil), bekannt: nummern.map(key), begonnen: s.um ?? jetzt };
  const neu = { ...kopf, ...uebersetze(s) };
  if (s.ruecknahme && key(s.ruecknahme.nr)) {
    const { nr, stand, timer: beendet } = s.ruecknahme;
    neu.ruecknahme = { key: key(nr), stand: { ...kopf, ...uebersetze(stand) }, timer: alsTimer(beendet, id, tabellen) };
  }
  return neu;
}

/** Ein Timer mit dem Schlüssel seines Schritts; wirft, wenn es Rezept oder Nummer nicht gibt. */
function alsTimer(t, vorgang, tabellen) {
  const tabelle = tabellen[t.rezept];
  const stelle = Array.isArray(tabelle) && tabelle[t.nr];
  if (!stelle || !rezept(t.rezept)) throw new Error(`${t.id}: Rezept oder Schrittnummer fehlt.`);
  const [bid, sid] = stelle.split('/');
  const schritt = rezept(t.rezept).bausteine.find((b) => b.id === bid)?.schritte.find((s) => s.id === sid);
  return klar({ id: `${t.rezept}/${stelle}`, vorgang, ende: t.ende, dauer: schritt?.timer ?? null, still: t.still || undefined });
}

/**
 * Ein ganzer Stand im Format 2: { stand, verloren }. Übernommen werden Kochstände mit einer Handlung in den letzten
 * 24 Stunden oder mit einem Timer, der noch läuft oder abgelaufen und nicht bemerkt ist. `verloren`: Etwas davon ließ sich nicht übersetzen; alles außer dem Kochen bleibt.
 */
export function nachFormat2(alt, jetzt = Date.now(), tabellen = daten.schrittnummern || {}) {
  const neu = { ...alt, kochen: {}, timer: [] };
  const kennungen = new Map(); // „rezept/liste" → Vorgang
  let verloren = false;
  const wartet = (t) => t.ende > jetzt || !t.still;
  // Ganz alte Timer nennen keine Liste und gehören zu jedem Kochen ihres Rezepts.
  const gehoert = (t, rid, liste) => t.rezept === rid && !t.uebrig && (t.liste == null || t.liste === liste);
  const staende = Object.entries(alt.kochen).flatMap(([rid, listen]) => Object.entries(listen).map(([liste, s]) => ({ rid, liste, s })))
    .sort((a, b) => (b.s.um ?? 0) - (a.s.um ?? 0));

  for (const { rid, liste, s } of staende) {
    const timer = alt.timer.filter((t) => gehoert(t, rid, liste));
    if (!(jetzt - (s.um ?? -Infinity) < TAG) && !timer.some(wartet)) continue;
    try {
      const id = neueKennung(rid, jetzt, neu);
      const vorgang = alsVorgang(id, rid, liste, s, { tabellen, timer, jetzt });
      if (!istVorgang(vorgang)) throw new Error(`${rid}: Der Kochstand ist falsch gebaut.`);
      neu.kochen[id] = vorgang;
      kennungen.set(`${rid}/${liste}`, id);
    } catch (fehler) {
      console.warn(fehler);
      verloren = true;
    }
  }
  for (const { rid, liste, s } of staende) {
    const vorgang = neu.kochen[kennungen.get(`${rid}/${liste}`)];
    const merke = s.merke && kennungen.get(`${s.merke.rid}/${s.merke.liste}`);
    if (vorgang && merke) vorgang.merke = merke;
  }
  for (const t of alt.timer) {
    const seiner = staende.find(({ rid, liste }) => gehoert(t, rid, liste) && kennungen.has(`${rid}/${liste}`)
      && (t.liste != null || liste.split(',').includes(t.baustein)));
    // Ohne übernommenes Kochen ist er übrig: Er nennt einen Vorgang, den es nicht gibt.
    const vorgang = seiner ? kennungen.get(`${seiner.rid}/${seiner.liste}`) : neueKennung(t.rezept, jetzt, neu);
    try {
      neu.timer.push(alsTimer(t, vorgang, tabellen));
    } catch (fehler) {
      console.warn(fehler);
      if (wartet(t)) verloren = true;
    }
  }
  return { stand: neu, verloren };
}

/** Wie `nachFormat2`, aber ohne zu scheitern: Schlimmstenfalls beginnt nur das Kochen leer (`verloren`). */
export function inFormat2(alt, jetzt) {
  try {
    const ergebnis = nachFormat2(alt, jetzt);
    if (!gueltig({ ...ergebnis.stand, format: 2 })) throw new Error('Der umgewandelte Kochstand ist falsch gebaut.');
    return ergebnis;
  } catch (fehler) {
    console.error(fehler);
    return { stand: { ...alt, kochen: {}, timer: [] }, verloren: true };
  }
}

/**
 * Nach dem Laden der Rezepte aufrufen. Endet nie im leeren Stand: Schlimmstenfalls beginnt nur das Kochen leer.
 * `jetzt` nur für Tests; sonst zählt der Augenblick der Umwandlung, auch wenn später noch ein alter Stand auftaucht.
 */
export function wandleAltenStand(jetzt) {
  // Ohne Tabelle ginge laufendes Kochen verloren: Dann bleibt der alte Stand, wie er ist, bis zum nächsten Start.
  if (!Object.keys(daten.schrittnummern || {}).length) throw new Error('Die Schrittnummern fehlen, der Stand bleibt unverändert.');
  wandleUm((alt) => {
    const { stand, verloren } = inFormat2(alt, jetzt);
    if (verloren) meldung = VERLOREN;
    return stand;
  }, jetzt);
}

// ---------- geänderte Rezepte ----------

/**
 * Die Schritte, die der Vorgang kennt, in ihrer damaligen Reihenfolge. Vorgänge aus Stufe 2 haben sich das nicht gemerkt; ihre
 * Rezepte hatten die Schritte der eingefrorenen Tabelle. Ausnahme: Stufe 2 hat ein Rezept neu geschrieben (Apfelpüree). Passt
 * die Tabelle nicht zu dem, was schon zu sehen war, gilt das heutige Rezept (`heute`) als bekannt.
 */
function bekannteSchritte(s, heute) {
  const rid = s.anlass.rezept; // ein Menü hat sich die Schritte immer gemerkt
  const gesehen = [...s.fertig, ...(s.verlauf || []), s.jetzt, s.ansicht?.karte, s.ruecknahme?.key]
    .filter((key) => key && key !== PAUSE && !istGangKey(key));
  const tabelle = (daten.schrittnummern?.[rid] || []).map((x) => `${rid}/${x}`);
  const damals = s.bekannt || (gesehen.every((key) => tabelle.includes(key)) ? tabelle : heute);
  return [...new Set([...damals, ...gesehen])];
}

/**
 * Was die Rezeptänderung für einen Teil bedeutet. `keys`: seine Schritte heute, `damals`: die bekannten. Die Regel:
 * - Ein neuer Schritt vor dem letzten erledigten gilt als erledigt (`nachgetragen`): Über diese Stelle ist der Koch hinaus.
 * - Jeder andere Schritt, der neu oder durch Umstellen vor die jetzige Karte oder vor etwas Erledigtes geraten ist, bleibt
 *   offen und kommt als Nächstes dran (`vorgezogen`), statt mit „Weiter" ungesehen abgehakt zu werden.
 * - Ein bekannter offener Schritt, der schon damals davor lag, ist eine gewollte Lücke („Timer beenden", „Diesen jetzt
 *   machen") und bleibt unberührt.
 */
function vergleiche(keys, damals, fertig, jetzt) {
  const letzter = keys.findLastIndex((key) => fertig.includes(key));
  const stelle = Math.max(letzter, keys.indexOf(jetzt));
  const offen = keys.slice(0, stelle + 1).filter((key) => key !== jetzt && !fertig.includes(key));
  const umgestellt = (key) => keys.slice(keys.indexOf(key) + 1, stelle + 1)
    .some((x) => (x === jetzt || fertig.includes(x)) && damals.includes(x) && damals.indexOf(x) < damals.indexOf(key));
  const neu = (key) => !damals.includes(key);
  const nachgetragen = offen.filter((key) => neu(key) && keys.indexOf(key) < letzter);
  return { nachgetragen, vorgezogen: offen.filter((key) => !nachgetragen.includes(key) && (neu(key) || umgestellt(key))) };
}

/** `key` in die Reihenfolge des Erledigens einfügen: vor den nächsten erledigten Schritt seines Teils. */
function trageNach(fertig, key, keys) {
  const danach = keys.slice(keys.indexOf(key) + 1).find((x) => fertig.includes(x));
  fertig.splice(fertig.indexOf(danach), 0, key);
}

/** „huhn/jus/s03" und „huhn/jus" → „huhn/jus" */
const teilAus = (key) => key.split('/').slice(0, 2).join('/');

/**
 * Den Vorgang an das heutige Rezept anpassen (`r` aus `gerichtZu`): { neu, geaendert }. `neu`: derselbe, wenn nichts zu tun ist, null, wenn kein
 * Teil bleibt. `geaendert`: Es betrifft den Koch; sonst merkt sich der Vorgang nur die heutigen Schritte.
 */
function abgeglichen(s, r) {
  const ihre = (r.gerichte ?? [r]).map((x) => x.id);
  // Gang-Karten und, beim Menü, Teile von Gerichten, die dieses Gerät nicht kennt, bleiben, wie sie sind.
  const unberuehrt = (key) => istGangKey(key) || (s.anlass.art === 'menue' && !ihre.includes(ausKey(key).rid));
  const teilDa = (key) => unberuehrt(key) || r.bausteine.some((b) => teilKey(r, b) === teilAus(key));
  const teile = s.teile.filter(teilDa);
  if (!teile.length) return { neu: null, geaendert: true };
  const bausteine = r.bausteine.filter((b) => teile.includes(teilKey(r, b)));
  const heute = [...(s.bekannt ?? []).filter(unberuehrt), ...schrittKeys(r, bausteine)];
  const da = (key) => key === PAUSE || unberuehrt(key) || heute.includes(key);
  const damals = bekannteSchritte(s, heute);
  const fertig = s.fertig.filter(da);
  const jetzt = s.jetzt != null && da(s.jetzt) ? s.jetzt : null;
  const vorgezogen = [];
  let geaendert = teile.length < s.teile.length || fertig.length < s.fertig.length || (s.jetzt != null && jetzt == null);
  for (const b of bausteine) {
    const keys = schrittKeys(r, [b]);
    const x = vergleiche(keys, damals, fertig, jetzt);
    x.nachgetragen.forEach((key) => trageNach(fertig, key, keys));
    vorgezogen.push(...x.vorgezogen);
    geaendert ||= x.nachgetragen.length + x.vorgezogen.length > 0;
  }
  if (!geaendert) {
    if (s.bekannt?.join() === heute.join()) return { neu: s, geaendert };
    const { ruecknahme } = s;
    return { neu: { ...s, bekannt: heute, ...(ruecknahme && { ruecknahme: { ...ruecknahme, stand: { ...ruecknahme.stand, bekannt: heute } } }) }, geaendert };
  }

  const { ansicht, platz, ruecknahme, ausPause, jetzt: _, ...rest } = s;
  const neu = { ...rest, teile, fertig, bekannt: heute };
  if (s.verlauf) neu.verlauf = s.verlauf.filter(da);
  for (const feld of ['vorher', 'unterbrochen']) if (neu[feld] && !teilDa(neu[feld])) delete neu[feld];
  const teilVon = (key) => key.slice(0, key.lastIndexOf('/'));
  if (jetzt === PAUSE ? vorgezogen.length : jetzt && vorgezogen.some((key) => teilVon(key) === teilVon(jetzt))) {
    // Ohne `jetzt` bestimmt die Kochfolge die Karte: den vorgezogenen Schritt, außer etwas läuft noch, worauf er wartet.
    if (jetzt !== PAUSE) neu.vorher = teilVon(jetzt);
  } else if (jetzt) {
    neu.jetzt = jetzt;
    if (ausPause) neu.ausPause = ausPause;
  } else if (s.jetzt != null && teilDa(s.jetzt)) {
    // Der Teil steht an seinem ersten offenen Schritt; ist keiner offen, bestimmt die Kochfolge die nächste Karte.
    const offen = heute.find((key) => teilVon(key) === teilVon(s.jetzt) && !fertig.includes(key));
    if (offen) neu.jetzt = offen;
  }
  return { neu, geaendert };
}

/** Vorgänge an geänderte Rezepte anpassen. Timer bleiben: Sie laufen unter dem Namen ihres Teils oder Gerichts weiter. */
export function gleicheRezepteAb() {
  let zuSpeichern = gesaeubert(); // was beim Lesen herausfiel, soll auch im Speicher weg sein
  if (zuSpeichern) meldung = VERLOREN;
  for (const [id, s] of Object.entries(z.kochen)) {
    const r = gerichtZu(s);
    if (!r) continue; // fehlt das ganze Rezept, bleibt der Vorgang unbeachtet liegen
    const { neu, geaendert } = abgeglichen(s, r);
    if (neu === s) continue;
    zuSpeichern = true;
    if (neu) z.kochen[id] = neu; else delete z.kochen[id];
    if (geaendert && (istBegonnen(s) || s.um)) meldung ??= 'Das Rezept wurde geändert. Bitte die Stelle prüfen.';
  }
  if (zuSpeichern) speichern();
}
