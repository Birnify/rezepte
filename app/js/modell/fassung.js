// Wann die App auf eine neue Fassung wechseln darf und wann sie nach einer fragt.
import { z } from './stand.js';
import { istBegonnen } from './vorgang.js';
import { abgelaufen, klingelt } from './timer.js';

const STUNDE = 3600000;
/** So lange muss die App verdeckt gewesen sein, damit sie beim Fortsetzen wechselt. */
const VERDECKT = STUNDE / 2;
/** Danach gilt ein Kochvorgang ohne Timer als liegen geblieben und hält keine neue Fassung mehr auf. */
const LIEGEN_GEBLIEBEN = 24 * STUNDE;

/** Was auf diesem Gerät gerade läuft; braucht keine Rezeptdaten und gilt deshalb schon vor dem Laden. */
export const kochLage = (jetzt = Date.now()) => ({
  kochvorgang: Object.values(z.kochen).some((s) => istBegonnen(s) && jetzt - (s.um ?? -Infinity) < LIEGEN_GEBLIEBEN),
  timer: z.timer.some((t) => !abgelaufen(t, jetzt)) || klingelt(jetzt)
});

/**
 * anlass: 'start' (nichts ist zu sehen), 'fortsetzen' (die App kommt nach vorn) oder 'fremd' (ein anderes Fenster hat
 * gewechselt; dieses läuft noch mit altem Code und wechselt, sobald es den Kochablauf verlässt).
 * lage: { imKochablauf, kochvorgang, timer }, beim Fortsetzen dazu { verdeckt (ms), reiter, blatt }.
 */
export function sollWechseln(anlass, { imKochablauf, kochvorgang, timer, verdeckt = 0, reiter, blatt }) {
  if (imKochablauf || timer) return false;
  if (anlass === 'fremd') return true;
  if (kochvorgang) return false;
  return anlass === 'start' || (verdeckt > VERDECKT && !!reiter && !blatt);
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
