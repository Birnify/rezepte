// Den gespeicherten Kochstand an die geladenen Rezepte anpassen, einmal je Start:
// 1. `wandleAltenStand`: Format 1 (Schrittnummern) wird Format 2 (feste Schritt-IDs). Kann später ganz entfallen.
// 2. `gleicheRezepteAb`: Was es in einem geänderten Rezept nicht mehr gibt, verschwindet aus dem Vorgang.
import { z, speichern, wandleUm, gueltig, gesaeubert } from './stand.js';
import { daten, rezept } from './rezepte.js';
import { ausKey, neueKennung, istBegonnen } from './vorgang.js';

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
  const kopf = { anlass: { art: 'gericht', rezept: rid }, teile: ids.map(teil), begonnen: s.um ?? jetzt };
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
      neu.kochen[id] = alsVorgang(id, rid, liste, s, { tabellen, timer, jetzt });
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

/**
 * Nach dem Laden der Rezepte aufrufen. Endet nie im leeren Stand: Schlimmstenfalls beginnt nur das Kochen leer.
 * `jetzt` nur für Tests; sonst zählt der Augenblick der Umwandlung, auch wenn später noch ein alter Stand auftaucht.
 */
export function wandleAltenStand(jetzt) {
  // Ohne Tabelle ginge laufendes Kochen verloren: Dann bleibt der alte Stand, wie er ist, bis zum nächsten Start.
  if (!Object.keys(daten.schrittnummern || {}).length) throw new Error('Die Schrittnummern fehlen, der Stand bleibt unverändert.');
  wandleUm((alt) => {
    let ergebnis;
    try {
      ergebnis = nachFormat2(alt, jetzt);
      if (!gueltig({ ...ergebnis.stand, format: 2 })) throw new Error('Der umgewandelte Kochstand ist falsch gebaut.');
    } catch (fehler) {
      console.error(fehler);
      ergebnis = { stand: { ...alt, kochen: {}, timer: [] }, verloren: true };
    }
    if (ergebnis.verloren) meldung = VERLOREN;
    return ergebnis.stand;
  }, jetzt);
}

// ---------- geänderte Rezepte ----------

/** Liefert den Vorgang ohne alles, was es nicht mehr gibt; denselben, wenn er noch passt; null, wenn kein Teil bleibt. */
function abgeglichen(s, r) {
  const teilDa = (key) => r.bausteine.some((b) => b.id === ausKey(key).bid);
  const da = (key) => key === PAUSE || !!r.bausteine.find((b) => b.id === ausKey(key).bid)?.schritte.some((x) => x.id === ausKey(key).sid);
  const passt = s.teile.every(teilDa) && s.fertig.every(da) && (s.jetzt == null || da(s.jetzt));
  if (passt) return s;
  const teile = s.teile.filter(teilDa);
  if (!teile.length) return null;
  const { ansicht, platz, ruecknahme, jetzt, ...rest } = s;
  const neu = { ...rest, teile, fertig: s.fertig.filter(da) };
  if (s.verlauf) neu.verlauf = s.verlauf.filter(da);
  for (const feld of ['vorher', 'unterbrochen']) if (neu[feld] && !teilDa(neu[feld])) delete neu[feld];
  if (jetzt == null) return neu;
  if (da(jetzt)) neu.jetzt = jetzt;
  else if (teilDa(jetzt)) {
    // Der Teil steht an seinem ersten offenen Schritt; ist keiner offen, bestimmt die Kochfolge die nächste Karte.
    const { rid, bid } = ausKey(jetzt);
    const offen = r.bausteine.find((b) => b.id === bid).schritte.map((x) => `${rid}/${bid}/${x.id}`).find((key) => !neu.fertig.includes(key));
    if (offen) neu.jetzt = offen;
  }
  return neu;
}

/** Vorgänge an geänderte Rezepte anpassen. Timer bleiben: Sie laufen unter dem Namen ihres Teils oder Gerichts weiter. */
export function gleicheRezepteAb() {
  let geaendert = gesaeubert(); // was beim Lesen herausfiel, soll auch im Speicher weg sein
  if (geaendert) meldung = VERLOREN;
  for (const [id, s] of Object.entries(z.kochen)) {
    const r = rezept(s.anlass.rezept);
    if (!r) continue; // fehlt das ganze Rezept, bleibt der Vorgang unbeachtet liegen
    const neu = abgeglichen(s, r);
    if (neu === s) continue;
    geaendert = true;
    if (neu) z.kochen[id] = neu; else delete z.kochen[id];
    if (istBegonnen(s) || s.um) meldung ??= 'Das Rezept wurde geändert. Bitte die Stelle prüfen.';
  }
  if (geaendert) speichern();
}
