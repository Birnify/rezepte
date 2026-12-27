// Sicherung als Datei: den ganzen Stand hinausgeben, eine Datei prüfen, vergleichen und übernehmen.
//
// Datei: { art: 'rezepte-stand', format, fassung, zeitpunkt, stand }. `format` wie im Speicher (stand.js), `fassung` der
// Bauzeitpunkt der App, `zeitpunkt` wann gesichert wurde (beide ISO). `stand` ist `z`, ohne Auswahl: Neue Felder gehen von selbst mit.
// Die Datei ist fremde Eingabe. Sie läuft durch dieselbe Prüfung und Umwandlung wie der Stand beim Laden; dazu wird der Plan
// genauer angesehen, denn ein falsches Datum darin ließe die Planseite scheitern.
import { ausText, Veraltet, Gesperrt } from '../kern/zustand.js';
import { isoTag } from '../helfer.js';
import { z, speichern, ersetze, FORM } from './stand.js';
import { daten, rezept } from './rezepte.js';
import { istBegonnen } from './vorgang.js';
import { abgelaufen } from './timer.js';
import { ordneKochstand } from './lebenslauf.js';
import { inFormat2, gleicheRezepteAb } from './umwandlung.js';

const ART = 'rezepte-stand';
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

const istTag = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
const passtTermin = ({ datum, zeit, tage }) => (datum == null || istTag(datum))
  && (zeit == null || /^\d{1,2}:\d{2}$/.test(zeit))
  && (tage == null || (istObjekt(tage) && Object.values(tage).every((x) => x == null || istTag(x))));
const passtPortion = (n) => Number.isFinite(n) && n > 0;

/** Was beim Sichern lief und inzwischen abgelaufen ist, gilt als bemerkt: Sonst läutete beim Laden alles auf einmal. */
function quittiereAbgelaufene(stand, jetzt) {
  const still = (t) => (t && t.ende <= jetzt ? { ...t, still: true } : t);
  stand.timer = stand.timer.map(still);
  for (const s of Object.values(stand.kochen)) if (s.ruecknahme?.timer) s.ruecknahme.timer = still(s.ruecknahme.timer);
}

/**
 * Eine Datei lesen, ohne etwas zu ändern: { art: 'gut', stand, vom, verloren }, { art: 'neuer' } (höheres Format) oder
 * { art: 'unlesbar' }. `verloren`: Ein Teil des Kochens ließ sich nicht übernehmen.
 */
export function liesSicherung(text, jetzt = Date.now()) {
  const unlesbar = { art: 'unlesbar' };
  let datei;
  try { datei = JSON.parse(text); } catch { return unlesbar; }
  if (!istObjekt(datei) || datei.art !== ART || !Number.isInteger(datei.format) || datei.format < 1) return unlesbar;
  if (datei.format > FORM.format) return { art: 'neuer' };
  const vom = Date.parse(datei.zeitpunkt);
  if (!Number.isFinite(vom) || !istObjekt(datei.stand) || !Array.isArray(datei.stand.plan)) return unlesbar;

  let heil = true;
  let verloren = false;
  const { format, nr, ...gelesen } = ausText(JSON.stringify({ ...datei.stand, format: datei.format }), FORM,
    () => { heil = false; }, () => { verloren = true; });
  if (!heil || !gelesen.plan.every(passtTermin) || !Object.values(gelesen.portionen).every(passtPortion)) return unlesbar;
  let stand = gelesen;
  if (format < FORM.format) {
    const neu = inFormat2(gelesen, jetzt);
    stand = neu.stand;
    verloren ||= neu.verloren;
  }
  return { art: 'gut', stand, vom, verloren };
}

/** Für die Gegenüberstellung: { gerichte (Rezepte), unbekannt, vorgaenge, timer, abgelaufen } als Rezepte und Zahlen. */
export function standUebersicht(stand = z, jetzt = Date.now()) {
  const gerichte = stand.plan.map((e) => rezept(e.rezept)).filter(Boolean);
  const timer = stand.timer.filter((t) => rezept(t.id.split('/')[0]));
  return {
    gerichte,
    unbekannt: stand.plan.length - gerichte.length,
    vorgaenge: Object.values(stand.kochen).filter((s) => istBegonnen(s) && rezept(s.anlass.rezept)).length,
    timer: timer.length,
    abgelaufen: timer.filter((t) => abgelaufen(t, jetzt)).length
  };
}

/**
 * Alles, was diese Fassung kennt, kommt aus der Sicherung. Felder, die sie nicht kennt, gehen auf keiner Seite verloren:
 * Was hier steht, bleibt; was nur die Sicherung hat, kommt dazu.
 */
function vereint(neu, vom, jetzt) {
  const hier = structuredClone(z);
  const ergebnis = { ...hier };
  for (const [feld, wert] of Object.entries(neu)) {
    if (feld in FORM.leer || !(feld in hier)) ergebnis[feld] = wert;
    else if (istObjekt(wert) && istObjekt(hier[feld])) ergebnis[feld] = { ...wert, ...hier[feld] };
  }
  ergebnis.sicherung = { ...hier.sicherung, um: Math.max(hier.sicherung.um || 0, Math.min(vom, jetzt)) };
  return ergebnis;
}

/** Vergleichsbild für „Rückgängig". Bemerkte Timer zählen nicht: Sie räumt die App von selbst weg. */
const bildVon = (stand) => JSON.stringify({ ...stand, timer: stand.timer.filter((t) => !t.still) });

/**
 * Den Stand dieses Geräts durch eine gelesene Sicherung (`art: 'gut'`) ersetzen. Liefert { art: 'geladen', rueckgaengig },
 * { art: 'voll' } (kein Platz für die Kopie des alten Stands) oder { art: 'unlesbar' }; bei den letzten beiden ist alles wie zuvor.
 * `rueckgaengig()` liefert 'zurueck', 'geaendert' (seit dem Laden ist etwas geschehen, das verloren ginge) oder 'voll'; bei den
 * letzten beiden bleibt alles, wie es ist, und der alte Stand liegt weiter als Kopie da.
 */
export function ladeSicherung({ stand, vom }, jetzt = Date.now()) {
  const vorher = structuredClone(z);
  const neu = vereint(structuredClone(stand), vom, jetzt);
  quittiereAbgelaufene(neu, jetzt);
  if (!ersetze(neu)) return { art: 'voll' };
  const stelleHer = () => ersetze(structuredClone(vorher), { aufheben: false });
  try {
    gleicheRezepteAb(); // die Sicherung kann älter sein als die Rezepte
    ordneKochstand(jetzt);
  } catch (fehler) {
    if (fehler instanceof Veraltet || fehler instanceof Gesperrt) throw fehler;
    console.error(fehler);
    if (stelleHer()) return { art: 'unlesbar' };
    // Kein Platz für den Rückweg: Dann ist die Sicherung geladen, und genau das wird gesagt.
  }
  const geladen = bildVon(z);
  return {
    art: 'geladen',
    rueckgaengig() {
      if (bildVon(z) !== geladen) return 'geaendert';
      return stelleHer() ? 'zurueck' : 'voll';
    }
  };
}
