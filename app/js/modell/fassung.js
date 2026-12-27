// Wann die App auf eine neue Fassung wechseln darf und wann sie nach einer fragt.
import { z } from './stand.js';
import { daten, rezept } from './rezepte.js';
import { istBegonnen, gerichteIn } from './vorgang.js';
import { liegtGeblieben } from './lebenslauf.js';
import { timerAktiv } from './timer.js';

const STUNDE = 3600000;
/** So lange muss die App verdeckt gewesen sein, damit sie beim Fortsetzen wechselt. */
const VERDECKT = STUNDE / 2;

/** Das Rezept gibt es in dieser Fassung nicht; vor dem Laden der Rezepte ist das nicht zu sagen. */
const istFremd = (s) => daten.rezepte.length > 0 && !gerichteIn(s).some(rezept);

/**
 * Was auf diesem Gerät gerade läuft; gilt schon vor dem Laden der Rezepte. Liegen Gebliebenes hält keine neue Fassung auf, und
 * das Kochen eines Gerichts, das diese nicht kennt, erst recht nicht: Es braucht sie.
 */
export const kochLage = (jetzt = Date.now()) => ({
  kochvorgang: Object.entries(z.kochen).some(([id, s]) => istBegonnen(s) && !liegtGeblieben(id, jetzt) && !istFremd(s)),
  timer: timerAktiv(jetzt)
});

/**
 * anlass: 'start' (nichts ist zu sehen), 'wunsch' („Jetzt wechseln"), 'fortsetzen' (die App kommt nach vorn) oder 'fremd' (ein anderes Fenster hat
 * gewechselt; dieses läuft noch mit altem Code und wechselt, sobald es den Kochablauf verlässt).
 * lage: { imKochablauf, kochvorgang, timer }, beim Fortsetzen dazu { verdeckt (ms), reiter, blatt }.
 */
export function sollWechseln(anlass, { imKochablauf, kochvorgang, timer, verdeckt = 0, reiter, blatt }) {
  if (imKochablauf || timer) return false;
  if (anlass === 'fremd') return true;
  if (kochvorgang) return false;
  return anlass === 'start' || anlass === 'wunsch' || (verdeckt > VERDECKT && !!reiter && !blatt);
}

/**
 * Der Start führt zu einem Rezept, das diese Fassung nicht kennt; ein geteilter Link kann neuer sein als sie.
 * neue: 'keine', 'bereit' (geladen, wartet) oder 'unterwegs' (lädt noch); darf: Erlauben die Wechselregeln den Wechsel?
 * Liefert 'wechseln' (dieselbe Adresse, neue Fassung), 'spaeter' (es gibt eine, nur nicht jetzt) oder 'fehlt'.
 */
export function beiUnbekanntemRezept({ neue, darf }) {
  if (neue === 'keine') return 'fehlt';
  return neue === 'bereit' && darf ? 'wechseln' : 'spaeter';
}

/** Beim Zurückkehren höchstens stündlich nach einer neuen Fassung fragen. */
export const sollPruefen = (zuletzt, jetzt = Date.now()) => jetzt - zuletzt >= STUNDE;
