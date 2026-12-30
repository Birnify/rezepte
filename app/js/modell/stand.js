// Der gespeicherte Stand: Grundwerte und die Umwandlung alter Stände.
// `z` lesen und ändern nur die Module in modell/; alle anderen rufen deren Funktionen.
//
// Format 2 (konzept-verbesserung.md 2.5). Jede Stelle heißt „rezept/teil/schritt"; Schritte tragen feste IDs.
//   kochen  { Vorgang: { anlass, teile, fertig, jetzt, …, von, begonnen, um } }   Felder: kochfolge.js
//           anlass: { art: 'gericht', rezept }; vorgesehen, noch nicht erzeugt: { art: 'menue', datum, zeit }
//   plan    [{ rezept, datum, zeit, tage, ab?, einkauf?, menue?: { gang, abstand, an } }]   menue: selbst gelegter Gang, abstand (Minuten nach dem Gang
//           davor) null: der übliche; gilt nur für den Termin `an` („JJJJ-MM-TT HH:MM"). Fehlt es, sagt die Kategorie den Gang (menue.js)
//           haupt?: { gleich, an }   gewählt, ob mehrere Hauptspeisen gleichzeitig kommen (true) oder nacheinander; steht an jedem Gericht des
//           Termins `an`, damit die Wahl bleibt, wer auch geht. Fehlt es, gilt die Vorauswahl. Ältere Fassungen lassen es stehen
//   timer   [{ id: 'rezept/teil/schritt', vorgang, ende, dauer (Minuten), still?, frueh?, ohne? }]
//           Gibt es den Vorgang nicht mehr, ist der Timer von einem beendeten Kochen übrig und gehört zu keinem.
//   ofen    { grad, art, um, gestellt?: { grad, art, teil, um } }   wie heiß der Ofen war, als er zuletzt leer oder umgestellt
//           wurde, und wer ihn zuletzt wie gestellt hat (ofen.js); alles darf fehlen
//   laeuten { endlos }   die App läutet seit Stufe 6 ohne Zeitgrenze; siehe `stelleAlteStill` in timer.js
//   sicherung { um }   wann dieses Gerät zuletzt eine Sicherung gespeichert hat
//   portionen { Rezept: Zahl }   fehlt, solange die Zahl des Rezepts gilt
//   vonMir  Sterne, Notiz und Kochtage je Rezept (vonmir.js)
//   auslaufend { Rezept: true }   hat den Plan verlassen, während gekocht wurde; siehe `gibPortionenFrei` in lebenslauf.js
//   einkauf { Liste: { zukauf, auswahl, gedeckt?, gekocht?, um? } }   Liste ist '*' (der Plan) oder ein Rezept; Felder: gedeckt.js
//           Ältere Fassungen reichen `ofen`, `laeuten`, `sicherung`, `vonMir` und `auslaufend` durch.
// Format 1 (Schrittnummern, Kochstand je Rezept und Teileliste) wandelt umwandlung.js um, sobald die Rezepte da sind.
import { oeffneSpeicher } from '../kern/zustand.js';
import { menueFeld, hauptFeld } from './pruefung.js';

export const STANDARD_ZEIT = '19:00';

const LEER = { portionen: {}, plan: [], erledigt: {}, einkauf: {}, bereit: {}, kochen: {}, timer: [], sicherung: {}, laeuten: {}, ofen: {}, vonMir: {}, auslaufend: {} };

/** Ein einzelner Termin und die Vorauswahl werden zu Plan-Einträgen. */
function terminZuPlan(stand) {
  const lege = (rid, datum, zeit) => {
    if (rid && !stand.plan.some((e) => e.rezept === rid)) stand.plan.push({ rezept: rid, datum, zeit: zeit || STANDARD_ZEIT, tage: {} });
  };
  lege(stand.termin?.rezept, stand.termin?.datum || null, stand.termin?.zeit);
  lege(stand.planRezept, null);
  delete stand.termin;
  delete stand.planRezept;
}

/** Der gemerkte Einzel-Einkauf entfällt. */
function ohneEinzelEinkauf(stand) {
  delete stand.einkaufRezept;
}

/** Format 1: Der Kochstand hängt an der Liste der Bausteine. */
function kochStandJeListe(stand) {
  for (const [rid, s] of Object.entries(stand.kochen)) {
    if (s?.schluessel != null) stand.kochen[rid] = { [s.schluessel]: { i: s.i } };
  }
}

const istObjekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

const istTextliste = (x) => Array.isArray(x) && x.every((e) => typeof e === 'string');
const istText = (x) => typeof x === 'string';
/** Was fehlen darf; `null` zählt als fehlend. */
const wennDa = (passt) => (x) => x == null || passt(x);
/** Trägt das Objekt in diesen Feldern das Richtige? Felder, die hier nicht stehen, sind frei. */
const hat = (felder) => (x) => istObjekt(x) && Object.entries(felder).every(([feld, passt]) => passt(x[feld]));
const zahl = wennDa(Number.isFinite);
const text = wennDa(istText);
const textliste = wennDa(istTextliste);
const istTimer = hat({ id: istText, ende: Number.isFinite, vorgang: text, dauer: zahl });
/** Die Felder eines Vorgangs beschreibt kochfolge.js. Wahrheitswerte stehen hier nicht: An ihnen kann nichts scheitern. */
const VORGANG = {
  anlass: hat({ rezept: text }), teile: istTextliste, fertig: istTextliste, jetzt: text, ansicht: wennDa(hat({ karte: istText, ab: zahl })),
  verlauf: textliste, vorher: text, unterbrochen: text, erschienen: textliste, platz: wennDa(hat({ key: istText, stelle: zahl })),
  merke: text, von: text, bekannt: textliste, ofen: wennDa(istObjekt), begonnen: zahl, um: zahl
};
const istAnderes = hat({ id: istText, stand: hat(VORGANG), timer: (x) => Array.isArray(x) && x.every(istTimer), fertig: istTextliste });
/** Ist das ein Kochvorgang (Format 2), mit dem Kochfolge und Seiten arbeiten können? */
export const istVorgang = hat({ ...VORGANG, ruecknahme: wennDa(hat({ key: istText, stand: hat(VORGANG), timer: wennDa(istTimer), weitere: wennDa((x) => Array.isArray(x) && x.every(istTimer)), ofen: wennDa(istObjekt), andere: wennDa((x) => Array.isArray(x) && x.every(istAnderes)) })) });
const istFormat2 = (stand) => stand.format >= 2;
/** In Format 2 heißt ein Timer „rezept/teil/schritt"; „huhn:7" hat eine alte Fassung hineingeschrieben. */
const passtTimer = (stand) => (t) => istTimer(t) && (!istFormat2(stand) || t.id.split('/').length === 3);
const passtKochen = (stand) => (x) => (istFormat2(stand) ? istVorgang(x) : istObjekt(x) && Object.values(x).every(istObjekt));

const istEinkauf = hat({ zukauf: istObjekt, auswahl: istObjekt, gedeckt: wennDa(istObjekt), gekocht: wennDa(istObjekt), um: zahl });
const istAngabe = (passt) => wennDa((x) => hat({ um: Number.isFinite })(x) && wennDa(passt)(x.wert));
const VONMIR = { sterne: istAngabe(Number.isFinite), notiz: istAngabe(istText), gekocht: textliste };

/** Nur die Einträge behalten, die passen; liefert, ob welche weggefallen sind. */
function behalte(stand, feld, passt) {
  const alle = Object.entries(stand[feld]);
  const gute = alle.filter(([, x]) => passt(x));
  if (gute.length === alle.length) return false;
  stand[feld] = Object.fromEntries(gute);
  return true;
}

/**
 * Ein falsch gebauter Kochstand oder Timer kostet nur sich selbst, nie den Plan. Das kommt vor, wenn ein Fenster mit einer
 * Fassung ohne Format-Sperre noch schreibt. Haken im Bereitstellen, Einkaufslisten, Sterne und Notizen fallen ebenso weg, aber
 * ohne Meldung; ein Plan-Eintrag ohne Tage gilt, als wäre kein Teil verschoben, einer mit falschem `menue` oder `haupt`, als hätte
 * niemand den Gang gelegt oder gewählt.
 */
function saeubere(stand) {
  if (!istFormat2(stand)) {
    // Format 1: Unter einem Rezept stehen mehrere Kochstände, nur der falsche geht.
    for (const x of Object.values(stand.kochen).filter(istObjekt)) {
      if (Object.values(x).some(istObjekt)) for (const liste of Object.keys(x)) if (!istObjekt(x[liste])) delete x[liste];
    }
  }
  for (const e of stand.plan.filter(istObjekt)) {
    if (!istObjekt(e.tage)) e.tage = {};
    for (const [feld, pruefe] of [['menue', menueFeld], ['haupt', hauptFeld]]) {
      const wert = pruefe(e[feld]);
      if (wert) e[feld] = wert; else delete e[feld];
    }
  }
  behalte(stand, 'einkauf', istEinkauf);
  const vorher = stand.timer.length;
  stand.timer = stand.timer.filter(passtTimer(stand));
  behalte(stand, 'bereit', istObjekt);
  for (const x of Object.values(stand.vonMir).filter(istObjekt)) for (const [feld, passt] of Object.entries(VONMIR)) if (!passt(x[feld])) delete x[feld];
  behalte(stand, 'vonMir', (x) => istObjekt(x) && Object.keys(x).length > 0);
  return behalte(stand, 'kochen', passtKochen(stand)) || stand.timer.length < vorher;
}

/**
 * Trägt der Stand, was die App beim Zeichnen voraussetzt? Nur das wird geprüft: Ein zu strenger Blick legte einen
 * brauchbaren Plan beiseite.
 */
export const gueltig = (stand) => stand.plan.every((e) => istObjekt(e) && typeof e.rezept === 'string')
  && ['erledigt', 'einkauf', 'bereit'].every((feld) => Object.values(stand[feld]).every(istObjekt))
  && stand.timer.every(passtTimer(stand)) && Object.values(stand.kochen).every(passtKochen(stand));

/**
 * Neue Umwandlungen hinten anhängen; jede muss auch auf neue Stände folgenlos anwendbar sein.
 * `format`: zählt hoch, sobald eine ältere Fassung der App den Stand nicht mehr richtig lesen könnte. Sie schreibt dann
 * nichts mehr und bittet um Neuladen. Stände ohne Nummer sind Format 1. Was dafür die Rezepte braucht, gehört nicht hierher,
 * sondern nach umwandlung.js.
 */
export const FORM = { format: 2, leer: LEER, schritte: [terminZuPlan, ohneEinzelEinkauf, kochStandJeListe], gueltig, entbehrlich: ['kochen', 'timer', 'bereit', 'sicherung', 'laeuten', 'ofen', 'vonMir', 'auslaufend'], saeubere };

const speicher = oeffneSpeicher('rezepte.zustand', FORM);
export const { z, ersetze, wandleUm, gesperrt, beschaedigt, gesaeubert } = speicher;

let ordne = () => {};
/**
 * `tun` läuft vor jedem Speichern (was sich aus einer Handlung für den Einkauf ergibt, gehört zu ihr) und nach jedem Lesen, das Neues
 * gebracht hat: `ordneEinkauf` in gedeckt.js. Ein Fehler darin hält das Speichern nicht auf.
 */
export const vorJedemSpeichern = (tun) => { ordne = () => { try { tun(); } catch (fehler) { console.error(fehler); } }; };
/** Siehe `oeffneSpeicher`. */
export function speichern(wie) {
  ordne();
  return speicher.speichern(wie);
}
/** Siehe `oeffneSpeicher`. */
export function neuLesen() {
  const neues = speicher.neuLesen();
  if (neues) ordne();
  return neues;
}
