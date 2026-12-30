// Zeichnet Ansicht und Blatt und verteilt Ereignisse auf Aktionen, Wahlen und Eingaben.
import { finde, nameVon, erfasse, berichtige, ersetze, zurueck } from './router.js';
import { sicher, loeseAuf } from './einstieg.js';
import { offenesBlatt, verlasseBlatt, verwerfeBlatt, verlaufGeaendert, schliesseMitEscape } from './blatt.js';

const el = (id) => document.getElementById(id);
const globaleAktionen = new Map();
const nachlaeufer = [];
const globaleBlaetter = new Map();
const rollstaende = new Map(); // Stelle im Verlauf → { hash, y }
const lesestellen = new Map(); // Adresse → { y, um }, nur für Ansichten mit `merktStelle`
const LESEPAUSE = 30 * 60000;
let gezeigt = null; // der gezeichnete Verlaufseintrag: { i, hash }
let ansicht = null;
let bild = null;
let ausloeser = null; // der letzte Tipp außerhalb eines Blatts: { aktion, key }
let blattDa = false;
let gesperrteSeite = false;
let ersteSeite = true;
const APP = 'Rezepte'; // steht hinter jedem Seitentitel

const gewarnt = new Set();
function warne(satz) {
  if (gewarnt.has(satz)) return;
  gewarnt.add(satz);
  console.warn(satz);
}

/** Aktion, die in jeder Ansicht gilt. Liefert sie true, wird neu gezeichnet. */
export function registriereAktion(name, tun) {
  if (globaleAktionen.has(name)) warne(`Aktion „${name}" ist zweimal für alle Seiten angemeldet.`);
  globaleAktionen.set(name, tun);
}

/** Ein Blatt (`art` in `oeffneBlatt`), das über jeder Seite liegen kann; `html()` liefert seinen Inhalt. */
export const registriereBlatt = (art, html) => { globaleBlaetter.set(art, html); };
const globalesBlatt = () => globaleBlaetter.get(offenesBlatt()?.art);

/** Gleiche Namen an zwei Orten würden sich still verdecken: es gewinnt global, dann die Ansicht, dann das Gezeichnete. */
function pruefeNamen(eigene = {}, gezeichnete = {}) {
  for (const name of Object.keys({ ...eigene, ...gezeichnete })) {
    if (globaleAktionen.has(name)) warne(`Aktion „${name}" der Seite wird von der gleichnamigen für alle Seiten verdeckt.`);
    else if (eigene[name] && gezeichnete[name]) warne(`Aktion „${name}" gibt es in der Ansicht doppelt.`);
  }
}
/**
 * Läuft nach jedem Zeichnen mit dem, was die Ansicht geliefert hat, und der Meldung der Route, noch vor Rollstand und
 * danach().
 */
export const nachDemZeichnen = (tun) => { nachlaeufer.push(tun); };

/**
 * Neue Seite oben; eine Seite, zu der man zurückkehrt, an der alten Stelle. Eine lange Leseseite (`merktStelle`) geht auch dann dort
 * weiter, wenn man sie binnen einer halben Stunde neu öffnet: Ein Fehltipp auf „Zurück“ kostet so nicht die Lesestelle.
 */
function rollziel(ort, gewechselt, neu) {
  if (!gewechselt) return window.scrollY;
  if (gezeigt && ansicht?.merktStelle) lesestellen.set(gezeigt.hash, { y: window.scrollY, um: Date.now() });
  if (gezeigt) rollstaende.set(gezeigt.i, { hash: gezeigt.hash, y: window.scrollY });
  if (ort.neu) rollstaende.delete(ort.i);
  // Nach einem Neuladen, das die App selbst ausgelöst hat (`merkeRolle`).
  if (!gezeigt && history.state?.rolle != null) {
    const { rolle, ...stand } = history.state;
    history.replaceState(stand, '');
    return rolle;
  }
  const alt = rollstaende.get(ort.i);
  if (alt?.hash === ort.hash) return alt.y;
  const stelle = neu.merktStelle && lesestellen.get(ort.hash);
  return stelle && Date.now() - stelle.um < LESEPAUSE ? stelle.y : 0;
}

/** Damit der Tastaturfokus das Neuzeichnen derselben Seite übersteht. */
function stelleFokusHer({ aktion, key, id }) {
  const schluessel = key ? `[data-key="${CSS.escape(key)}"]` : '';
  const ziel = id ? el(id) : aktion && document.querySelector(`[data-aktion="${aktion}"]${schluessel}`);
  ziel?.focus({ preventScroll: true });
}

/** Unter einem modalen Blatt ist die Seite nicht zu bedienen und wird nicht vorgelesen. */
function sperreSeite(dialog) {
  const modal = dialog?.getAttribute('aria-modal') === 'true';
  if (modal === gesperrteSeite) return; // die Fehlerseite in index.html sperrt für sich
  gesperrteSeite = modal;
  for (const teil of document.querySelectorAll('#ansicht, .unterzone')) teil.inert = modal;
}

/** Nach einem Seitenwechsel liest der Bildschirmleser ab der Überschrift. */
function betiteleSeite() {
  const name = nameVon(location.hash);
  document.title = name === APP ? APP : `${name} – ${APP}`;
  if (ersteSeite) { ersteSeite = false; return; }
  const titel = el('ansicht').querySelector('h1');
  if (!titel) return;
  titel.tabIndex = -1;
  titel.focus({ preventScroll: true });
}

/**
 * Ein neues Blatt bekommt den Fokus; schließt es, geht er an den Auslöser zurück. Eine Ansicht kann ihn mit `fokus(vorher)`
 * woandershin legen: Die Funktion liefert das Element oder null; `vorher`: { aktion, key, id } vor dem Zeichnen.
 */
function fuehreFokus(fokus, gewechselt) {
  const dialog = el('blatt').querySelector('[role="dialog"]');
  sperreSeite(dialog);
  const start = ersteSeite;
  if (gewechselt) betiteleSeite();
  if (fokus && !(dialog && !blattDa)) stelleFokusHer(fokus);
  if (dialog && !dialog.contains(document.activeElement)) dialog.focus({ preventScroll: true });
  if (!dialog && blattDa && !gewechselt && ausloeser) stelleFokusHer(ausloeser);
  if (!dialog && !start) bild.fokus?.(fokus)?.focus({ preventScroll: true });
  blattDa = !!dialog;
}

/** Was den Fokus hat: { aktion, key, id }. */
const fokusVon = (aktiv) => ({ aktion: aktiv.dataset.aktion, key: aktiv.dataset.key, id: aktiv.id });

/**
 * Den Inhalt der Seite erneuern. Ein Textfeld, in dem gerade geschrieben wird, bleibt dasselbe Element: Neu gebaut verlöre es
 * die Schreibmarke und am iPhone die Tastatur. Ersetzt wird dann alles drumherum, Ebene für Ebene bis zum Feld.
 */
function setzeInhalt(ziel, html) {
  const feld = document.activeElement;
  if (!feld?.matches('textarea[id], #suche') || !ziel.contains(feld)) { ziel.innerHTML = html; return; }
  const neu = ziel.cloneNode(false);
  neu.innerHTML = html;
  const nachfolger = neu.querySelector(`#${CSS.escape(feld.id)}`);
  const weg = (von, bis) => { const liste = []; for (let x = von; x !== bis; x = x.parentElement) liste.unshift(x); return liste; };
  const [alte, neue] = nachfolger ? [weg(feld, ziel), weg(nachfolger, neu)] : [[], []];
  if (!nachfolger || alte.length !== neue.length) { ziel.innerHTML = html; return; }
  alte.forEach((alt, i) => {
    const vorher = [];
    const nachher = [];
    for (let x = neue[i].previousSibling; x; x = x.previousSibling) vorher.unshift(x);
    for (let x = neue[i].nextSibling; x; x = x.nextSibling) nachher.push(x);
    while (alt.previousSibling) alt.previousSibling.remove();
    while (alt.nextSibling) alt.nextSibling.remove();
    alt.before(...vorher);
    alt.after(...nachher);
  });
}

function male() {
  const [neu, werte, statt, meldung] = finde(location.hash);
  if (statt) berichtige(statt);
  const ort = erfasse();
  const gewechselt = gezeigt?.i !== ort.i || gezeigt.hash !== ort.hash;
  const rolle = rollziel(ort, gewechselt, neu);
  if (gewechselt && gezeigt) verwerfeBlatt();
  const aktiv = !gewechselt && document.activeElement;
  const fokus = aktiv && fokusVon(aktiv);
  if (ansicht && ansicht !== neu) ansicht.verlassen?.();
  ansicht = neu;
  gezeigt = ort;
  // Was beim Betreten einer Seite festzuhalten ist, geschieht hier; zeichne() ändert keinen Zustand.
  if (gewechselt) neu.betreten?.(...werte);
  bild = neu.zeichne(...werte);
  pruefeNamen(neu.aktionen, bild.aktionen);
  document.body.dataset.ansicht = neu.vollbild ? 'vollbild' : 'seite';
  setzeInhalt(el('ansicht'), bild.html);
  el('blatt').innerHTML = globalesBlatt()?.() ?? (bild.blatt || '');
  // Erst die untere Zone, dann rollen: sie bestimmt, wie weit die Seite reicht.
  nachlaeufer.forEach((tun) => tun(bild, meldung));
  window.scrollTo(0, rolle);
  bild.danach?.();
  fuehreFokus(fokus, gewechselt);
}

/**
 * Solange etwas am Finger hängt (ui/ziehen.js, ui/wischen.js), wird nicht neu gezeichnet: Die Zeile unter dem Finger bliebe sonst nicht
 * dieselbe. `haltZeichnenAn(wer)` schiebt jedes Zeichnen und den Takt auf, `lassZeichnen(wer)` holt es einmal nach, sobald niemand mehr
 * anhält; `sobaldGezeichnetWird` tut etwas gleich oder, solange angehalten ist, unmittelbar davor.
 */
const halter = new Set();
let danach = [];
let aufgeschoben = null; // 'ganz' oder 'takt'
export const haltZeichnenAn = (wer) => { halter.add(wer); };
export const wartetZeichnen = () => aufgeschoben != null || danach.length > 0;
export function sobaldGezeichnetWird(tun) { if (halter.size) danach.push(tun); else tun(); }
export function lassZeichnen(wer) {
  if (!halter.delete(wer) || halter.size) return;
  const was = aufgeschoben;
  aufgeschoben = null;
  const jetzt = danach;
  danach = [];
  jetzt.forEach((tun) => tun());
  if (was === 'ganz') zeichne();
  else if (was === 'takt') takten();
}

/** Auch Betreten und Verlassen speichern: War ein anderes Fenster schneller, dasselbe noch einmal mit dem neuen Stand. */
function zeichne() {
  if (halter.size) { aufgeschoben = 'ganz'; return; }
  const vorher = [gezeigt, ansicht];
  try {
    male();
  } catch (fehler) {
    [gezeigt, ansicht] = vorher;
    if (loeseAuf(fehler)) male();
  }
}

/** Steht eine Seite mit Reitern da, liegt ein Blatt darüber, und will die Seite den Bildschirm an lassen (`wach` aus `zeichne`)? */
export const seitenlage = () => ({ reiter: !!bild?.leiste?.reiter, blatt: !!offenesBlatt(), wach: !!bild?.wach });

/** Vor einem Neuladen, das die App selbst auslöst: Danach steht die Seite an derselben Stelle. */
export const merkeRolle = () => history.replaceState({ ...history.state, rolle: window.scrollY }, '');

/** Nach Änderungen außerhalb einer Ansichts-Aktion (Wischen, Rückgängig). */
export const neuZeichnen = () => window.dispatchEvent(new Event('neuzeichnen'));

/** Nur das Blatt für alle Seiten neu; die Seite darunter bleibt stehen. */
function zeichneBlatt() {
  const fokus = fokusVon(document.activeElement);
  el('blatt').innerHTML = globalesBlatt()();
  nachlaeufer.forEach((tun) => tun(bild));
  fuehreFokus(fokus, false);
}

/**
 * Ein Timer ist abgelaufen: Nur Ansichten mit `takt` zeichnen sich neu, unter einem Blatt nur der Kochmodus (es nähme die
 * Eingabe weg). Ein Blatt für alle Seiten zeichnet sich selbst neu.
 */
export const takten = () => {
  if (halter.size) { aufgeschoben ??= 'takt'; return; }
  if (!ansicht?.vollbild && globalesBlatt()) zeichneBlatt();
  else if (ansicht?.takt && (ansicht.vollbild || !offenesBlatt())) zeichne();
};

// Gelten in jeder Ansicht: Blatt schließen, und Zurück-Knöpfe (Verweise mit der Elternseite als Rückfall).
registriereAktion('blattZu', () => { verlasseBlatt(); return true; });
registriereAktion('herkunft', (ziel, ereignis) => {
  ereignis.preventDefault();
  zurueck(ziel.getAttribute('href'));
});

const ausfuehren = (ziel, ereignis) => sicher(async () => {
  const name = ziel.dataset.aktion;
  if (!el('blatt').contains(ziel)) ausloeser = { aktion: name, key: ziel.dataset.key };
  const tun = globaleAktionen.get(name) || ansicht.aktionen?.[name] || bild.aktionen?.[name];
  if (tun && (await tun(ziel, ereignis)) === true) zeichne();
});

/** In `data-ruht` steht, bis wann ein Bereich keinen Tipp annimmt: Gerade ist dort etwas unter den Finger gerückt. */
const ruht = (ziel) => Date.now() < Number(ziel.closest('[data-ruht]')?.dataset.ruht ?? 0);

function beiKlick(ereignis) {
  if (ruht(ereignis.target)) { ereignis.preventDefault(); return; }
  const tausch = ereignis.target.closest('a[data-ersetzen]');
  if (tausch) {
    ereignis.preventDefault();
    ersetze(tausch.getAttribute('href'));
    return;
  }
  const ziel = ereignis.target.closest('[data-aktion]');
  if (ziel && ziel.type !== 'checkbox') ausfuehren(ziel, ereignis);
}

function beiAenderung(ereignis) {
  const ziel = ereignis.target;
  if (ziel.type === 'checkbox' && ziel.dataset.aktion) ausfuehren(ziel);
  else if (ziel.dataset.wahl && bild.wahlen?.[ziel.dataset.wahl]?.(ziel)) zeichne();
}

export function verteileEreignisse() {
  document.addEventListener('click', beiKlick);
  document.addEventListener('change', (e) => sicher(() => beiAenderung(e)));
  document.addEventListener('input', (e) => sicher(() => ansicht.eingaben?.[e.target.dataset.eingabe]?.(e.target)));
  window.addEventListener('keydown', schliesseMitEscape);
}

/** Erst aufrufen, wenn die Daten geladen sind. */
export function starteBuehne() {
  // Den Rollstand verwaltet die Bühne selbst.
  history.scrollRestoration = 'manual';
  window.addEventListener('popstate', () => sicher(() => { if (verlaufGeaendert()) zeichne(); }));
  verlaufGeaendert(); // neu geladen, während ein Blatt offen war
  window.addEventListener('hashchange', zeichne);
  window.addEventListener('neuzeichnen', zeichne);
  zeichne();
}
