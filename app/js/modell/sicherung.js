// Sicherung als Datei: den ganzen Stand hinausgeben, eine Datei prüfen, vergleichen und übernehmen. Prüfen, Vergleichen und
// Austauschen gelten auch für die Übergabe per Link (uebergabe.js).
//
// Datei: { art: 'rezepte-stand', format, fassung, zeitpunkt, stand }. `format` wie im Speicher (stand.js), `fassung` der
// Bauzeitpunkt der App, `zeitpunkt` wann gesichert wurde (beide ISO). `stand` ist `z`, ohne Auswahl: Neue Felder gehen von selbst mit.
// Die Datei ist fremde Eingabe. Sie läuft durch dieselbe Prüfung und Umwandlung wie der Stand beim Laden; davor und danach sieht
// pruefung.js nach Größe und Art jedes Felds.
import { ausText, Veraltet, Gesperrt } from '../kern/zustand.js';
import { isoTag, kurz, lesbar } from '../helfer.js';
import { z, speichern, ersetze, FORM } from './stand.js';
import { daten, rezept } from './rezepte.js';
import { abgelaufen, zaehleTimer } from './timer.js';
import { teilKey, ausKey, gerichteIn, gerichtZu } from './vorgang.js';
import { istGangKey } from './menue.js';
import { ordneKochstand, bleibtBeimOrdnen } from './lebenslauf.js';
import { ordneEinkauf } from './gedeckt.js';
import { fuehreZusammen } from './vonmir.js';
import { inFormat2, gleicheRezepteAb } from './umwandlung.js';
import { zuGross, bereinigt } from './pruefung.js';

const ART = 'rezepte-stand';
/** Zeichen. Ein Stand hat einige Zehntausend; mehr als das Zwanzigfache ist nichts von uns. */
export const DATEI_HOECHSTENS = 1_000_000;
const istObjekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

export const sicherungsName = (jetzt = Date.now()) => `${ART}-${isoTag(new Date(jetzt))}.json`;

/** { name, text } der Datei; ändert nichts. */
export const alsSicherung = (jetzt = Date.now()) => ({
  name: sicherungsName(jetzt),
  text: JSON.stringify({ art: ART, format: FORM.format, fassung: daten.stand, zeitpunkt: new Date(jetzt).toISOString(), stand: z })
});

/** Erst aufrufen, wenn die Datei wirklich draußen ist. */
export function merkeSicherung(jetzt = Date.now()) {
  z.sicherung = { ...z.sicherung, um: jetzt };
  speichern();
}
/** Zeitpunkt der letzten Sicherung oder null. */
export const letzteSicherung = () => (Number.isFinite(z.sicherung.um) ? z.sicherung.um : null);

/** Was beim Sichern lief und inzwischen abgelaufen ist, gilt als bemerkt: Sonst läutete beim Laden alles auf einmal. */
export function quittiereAbgelaufene(stand, jetzt) {
  const still = (t) => (t && t.ende <= jetzt ? { ...t, still: true } : t);
  stand.timer = stand.timer.map(still);
  for (const { ruecknahme } of Object.values(stand.kochen)) {
    if (ruecknahme?.timer) ruecknahme.timer = still(ruecknahme.timer);
    if (ruecknahme?.weitere) ruecknahme.weitere = ruecknahme.weitere.map(still);
    for (const x of ruecknahme?.andere ?? []) x.timer = x.timer.map(still);
  }
  stand.laeuten = { endlos: true };
}

/**
 * Einen fremden Stand im Format `format` prüfen und auf das heutige bringen: { stand, verloren }; null, wenn er nicht zu brauchen
 * ist. Wirft nie.
 */
export function pruefeStand(fremd, format, jetzt = Date.now()) {
  if (!istObjekt(fremd) || !Array.isArray(fremd.plan) || zuGross(fremd)) return null;
  let heil = true;
  let verloren = false;
  const { format: _, nr, ...gelesen } = ausText(JSON.stringify({ ...fremd, format }), FORM,
    () => { heil = false; }, () => { verloren = true; });
  if (!heil) return null;
  const heutig = format >= FORM.format ? { stand: gelesen, verloren: false } : inFormat2(gelesen, jetzt);
  const rein = bereinigt(heutig.stand);
  return rein && { stand: rein.stand, verloren: verloren || heutig.verloren || rein.verloren };
}

/**
 * Eine Datei lesen, ohne etwas zu ändern: { art: 'gut', stand, vom, verloren }, { art: 'neuer' } (höheres Format) oder
 * { art: 'unlesbar' }. `verloren`: Ein Teil des Kochens ließ sich nicht übernehmen.
 */
export function liesSicherung(text, jetzt = Date.now()) {
  const unlesbar = { art: 'unlesbar' };
  let datei;
  if (text.length > DATEI_HOECHSTENS) return unlesbar;
  try { datei = JSON.parse(text); } catch { return unlesbar; }
  if (!istObjekt(datei) || datei.art !== ART || !Number.isInteger(datei.format) || datei.format < 1) return unlesbar;
  if (datei.format > FORM.format) return { art: 'neuer' };
  const vom = Date.parse(datei.zeitpunkt);
  const geprueft = Number.isFinite(vom) && pruefeStand(datei.stand, datei.format, jetzt);
  return geprueft ? { art: 'gut', ...geprueft, vom } : unlesbar;
}

/** Die Stelle in einem Kochvorgang, wie sie im Kochmodus heißt; aus dem Stand allein, denn er gehört noch nicht diesem Gerät. */
function stelleIn(s, r) {
  if (s.jetzt === 'pause') return 'Pause';
  const getan = s.fertig.filter((key) => !istGangKey(key)).length;
  if (!r) return `Schritt ${getan + 1}`;
  const gesamt = r.bausteine.filter((b) => s.teile.includes(teilKey(r, b))).reduce((n, b) => n + b.schritte.length, 0);
  return getan < gesamt ? `Schritt ${getan + 1} von ${gesamt}` : `${gesamt} von ${gesamt} erledigt`;
}

/**
 * Für die Gegenüberstellung: { gerichte (Rezepte), geplant, unbekannt, vorgaenge, timer, abgelaufen, kochen } als Rezepte und
 * Zahlen; `geplant`: Gerichte im Plan, auch die, die dieses Gerät nicht kennt; `unbekannt`: wie viele Gerichte in Plan, Kochen und
 * Timern es nicht kennt; `kochen`: [{ name, stelle, liegt }]. Gezählt wird nur, was nach dem Laden bleibt.
 */
export function standUebersicht(stand = z, jetzt = Date.now()) {
  const gerichte = stand.plan.map((e) => rezept(e.rezept)).filter(Boolean);
  const bleibt = bleibtBeimOrdnen(stand, jetzt);
  const { timer } = bleibt;
  const genannt = new Set([
    ...stand.plan.map((e) => e.rezept), ...bleibt.vorgaenge.flatMap(({ id }) => gerichteIn(stand.kochen[id])), ...timer.map((t) => ausKey(t.id).rid)
  ]);
  return {
    gerichte,
    geplant: stand.plan.length,
    unbekannt: [...genannt].filter((rid) => !rezept(rid)).length,
    vorgaenge: bleibt.vorgaenge.length,
    kochen: bleibt.vorgaenge.map(({ id, liegt }) => {
      const s = stand.kochen[id];
      const r = gerichtZu(s);
      return { name: r ? kurz(r) : lesbar(gerichteIn(s)[0]) || 'Gericht', stelle: stelleIn(s, r), liegt };
    }),
    timer: zaehleTimer(timer),
    abgelaufen: zaehleTimer(timer.filter((t) => abgelaufen(t, jetzt)))
  };
}

/**
 * Alles, was diese Fassung kennt, kommt aus der Sicherung. Felder, die sie nicht kennt, gehen auf keiner Seite verloren:
 * Was hier steht, bleibt; was nur die Sicherung hat, kommt dazu. Sterne, Notizen und Kochtage werden je Rezept zusammengeführt.
 */
function vereint(neu, vom, jetzt) {
  const hier = structuredClone(z);
  const ergebnis = { ...hier };
  for (const [feld, wert] of Object.entries(neu)) {
    if (feld in FORM.leer || !(feld in hier)) ergebnis[feld] = wert;
    else if (istObjekt(wert) && istObjekt(hier[feld])) ergebnis[feld] = { ...wert, ...hier[feld] };
  }
  ergebnis.vonMir = fuehreZusammen(hier.vonMir, neu.vonMir ?? {}, jetzt);
  ergebnis.sicherung = { ...hier.sicherung, um: Math.max(hier.sicherung.um || 0, Math.min(vom, jetzt)) };
  return ergebnis;
}

/** Ist seit `damals` nichts geschehen? Bemerkte Timer zählen nicht: „Ton aus" ist keine Änderung, und später räumt die App sie weg. */
function unveraendert(damals) {
  const bemerkt = new Set([...damals.timer, ...z.timer].filter((t) => t.still).map((t) => t.id));
  const bild = (stand) => JSON.stringify({ ...stand, timer: stand.timer.filter((t) => !bemerkt.has(t.id)) });
  return bild(damals) === bild(z);
}

/**
 * Den Stand dieses Geräts durch `neu` ersetzen und an die heutigen Rezepte anpassen. Liefert { art: 'geladen', rueckgaengig },
 * { art: 'voll' } (kein Platz für die Kopie des alten Stands) oder { art: 'unlesbar' }; bei den letzten beiden ist alles wie zuvor.
 * `rueckgaengig()` liefert 'zurueck', 'geaendert' (seit dem Laden ist etwas geschehen, das verloren ginge) oder 'voll'; bei den
 * letzten beiden bleibt alles, wie es ist, und der alte Stand liegt weiter als Kopie da.
 */
export function tauscheAus(neu, jetzt = Date.now()) {
  const vorher = structuredClone(z);
  if (!ersetze(neu)) return { art: 'voll' };
  const stelleHer = () => ersetze(structuredClone(vorher), { aufheben: false });
  try {
    ordneEinkauf(jetzt);
    speichern();
    gleicheRezepteAb(); // der Stand kann älter sein als die Rezepte
    ordneKochstand(jetzt);
  } catch (fehler) {
    if (fehler instanceof Veraltet || fehler instanceof Gesperrt) throw fehler;
    console.error(fehler);
    if (stelleHer()) return { art: 'unlesbar' };
    // Kein Platz für den Rückweg: Dann gilt der neue Stand, und genau das wird gesagt.
  }
  const geladen = structuredClone(z);
  return {
    art: 'geladen',
    rueckgaengig() {
      if (!unveraendert(geladen)) return 'geaendert';
      // Was inzwischen quittiert ist, läutet auch im alten Stand nicht wieder.
      for (const t of vorher.timer) if (z.timer.some((x) => x.still && x.id === t.id && x.ende === t.ende)) t.still = true;
      return stelleHer() ? 'zurueck' : 'voll';
    }
  };
}

/** Eine gelesene Sicherung (`art: 'gut'`) übernehmen; Ergebnis wie `tauscheAus`. */
export function ladeSicherung({ stand, vom }, jetzt = Date.now()) {
  const neu = vereint(structuredClone(stand), vom, jetzt);
  quittiereAbgelaufene(neu, jetzt);
  return tauscheAus(neu, jetzt);
}
