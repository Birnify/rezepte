// Der Fuß der Kochkarte (konzept-verbesserung.md 1.1): welche Kartenaktion dort steht, was die eine Timerzeile am Telefon
// zeigt und wie „Rückgängig" heißt. Rein; die Angaben kommen aus kochfolge.js.
import { anzahl } from '../helfer.js';
import { istVorheizen } from './ofen.js';

/** Höchstens eine Aktion steht im Fuß; was sie verdrängt, steht als Knopf in der Karte. */
const RANG = ['laenger', 'schonFertig', 'schonWeiter', 'jetztMachen', 'timerBeenden', 'ohneTimer', 'timerStarten'];
export const nachRang = (aktionen) => [...aktionen].sort((a, b) => RANG.indexOf(a.art) - RANG.indexOf(b.art));
/** `neben` nach Rang → { fuss, karte }: die Kartenaktion oder null und die verdrängten. */
export const kartenAktion = ([fuss = null, ...karte]) => ({ fuss, karte });

const laufWort = (n) => `+${n} ${n === 1 ? 'läuft' : 'laufen'}`;

/**
 * Die Timerzeile, null ohne Timer. `leisten`: abgelaufene, der am längsten abgelaufene zuerst; `kapseln`: laufende, der
 * dringendste zuerst.
 *   art 'laeuft'     { timer, weitere }                       `weitere`: so viele laufen außer dem gezeigten
 *   art 'laeutet'    { timer, zahl, laufen, zusatz, tonName }  rot, mit „Ton aus" für alle
 *   art 'quittiert'  { timer, zahl, zusatz, daneben, weitere } roter Rand; `daneben`: der nächste laufende oder null
 * `name`: der linke Teil zum Vorlesen. Läuten nur einige, steht der am längsten läutende da, sonst sähe man nicht, welcher.
 */
export function timerZeile(leisten, kapseln) {
  const [naechster = null] = kapseln;
  if (!leisten.length) return naechster && { art: 'laeuft', timer: naechster, weitere: kapseln.length - 1 };
  const laeutend = leisten.filter((t) => t.tonAus);
  const timer = laeutend[0] || leisten[0];
  const zahl = leisten.length;
  const zeile = {
    timer, zahl, kopf: zahl > 1 ? `${zahl} abgelaufen` : timer.name, zusatz: zahl > 1 ? timer.name : '',
    name: zahl > 1 ? `${zahl} Timer abgelaufen, zuerst ${timer.name}, Läuft gerade öffnen` : `${timer.name} abgelaufen, Teil vorholen`
  };
  if (!laeutend.length) return { art: 'quittiert', ...zeile, daneben: naechster, weitere: Math.max(0, kapseln.length - 1) };
  return {
    art: 'laeutet', ...zeile, laufen: kapseln.length ? laufWort(kapseln.length) : '',
    tonName: laeutend.length > 1 ? `Ton aus für ${laeutend.length} Timer` : 'Ton aus'
  };
}

export const weitereTimer = (n) => anzahl(n, 'weiterer Timer', 'weitere Timer');

/** Was der Teil nun länger tut: „gart" → „gart 5 Min. länger", „kühlt ab" → „kühlt 5 Min. länger ab". */
export function laengerText(zustand, minuten) {
  const dauer = `${minuten} Min. länger`;
  if (/^(im|unter) /.test(zustand)) return `bleibt ${dauer} ${zustand}`;
  const wort = zustand.lastIndexOf(' ');
  return wort < 0 ? `${zustand} ${dauer}` : `${zustand.slice(0, wort)} ${dauer} ${zustand.slice(wort + 1)}`;
}

/** Es geht weiter, ehe die gedachte Wartezeit ohne Timer um ist: „Vielleicht noch im Kühlschrank.", „Kühlt vielleicht noch ab." */
export function nochText(schritt, zustand) {
  if (fertigWort(schritt) === 'Ofen ist heiß') return 'Der Ofen heizt vielleicht noch.';
  if (fertigWort(schritt) === 'Wasser kocht') return 'Das Wasser kocht vielleicht noch nicht.';
  if (zustand === 'wartet') return 'Vielleicht noch nicht so weit.';
  if (/^(im|unter) /.test(zustand)) return `Vielleicht noch ${zustand}.`;
  const [tut, ...rest] = zustand.split(' ');
  return `${tut[0].toLocaleUpperCase('de')}${tut.slice(1)} vielleicht noch${rest.length ? ` ${rest.join(' ')}` : ''}.`;
}

/** Woran man sieht, dass eine Wartezeit früher um ist; so heißt der Knopf dafür. */
export const fertigWort = (schritt) => (istVorheizen(schritt) && schritt.ofen !== 'kuehlt' ? 'Ofen ist heiß'
  : /^das Wasser (sprudelnd )?kocht$/.test(schritt.fertig ?? '') ? 'Wasser kocht' : 'Schon fertig');

/**
 * „Rückgängig" im Wechselblock: { titel, grund, rueckgaengig }. `rueckgaengig` ist der Name des Knopfs und sagt, was er
 * zurücknimmt; `rest`: was beim Beenden noch auf der Uhr stand (bei der Art 'ohne' auf der des Timers davor), `ohne`: Die Wartezeit lief ohne Timer, `ab`: die Uhrzeit, auf die der Teil im Menü wartet.
 */
export function ruecknahmeText({ art, anzahl: n, name, zustand, minuten, rest, wort, frei, spaeter, ab, ohne }) {
  if (art === 'ohne') {
    return { titel: name, grund: `${name}: ${zustand}, ohne Timer.${rest ? ` Der Timer davor lief noch ${rest}.` : ''}`, rueckgaengig: `Rückgängig: ${name} ohne Timer` };
  }
  if (art === 'laenger') {
    return { titel: ohne ? 'Timer gestartet' : 'Timer verlängert', grund: `${name}: ${laengerText(zustand, minuten)}.`, rueckgaengig: `Rückgängig: ${name} ${minuten} Min. länger` };
  }
  if (art === 'frueh') {
    return { titel: name, grund: `${wort}.${ab ? ` Weiter ab ${ab}.` : spaeter ? ' Kommt noch dran.' : ''}${rest ? ` Der Timer lief noch ${rest}.` : ''}`, rueckgaengig: ohne ? `Rückgängig: ${name} braucht noch` : `Rückgängig: Timer ${name} läuft weiter` };
  }
  if (art === 'sprung') {
    return { titel: name, grund: `${anzahl(n, 'Schritt', 'Schritte')} davor übersprungen.`, rueckgaengig: 'Rückgängig: nichts überspringen' };
  }
  const getan = `Timer ${name} ${frei && rest ? 'abgebrochen' : 'beendet'}`;
  return { titel: getan, grund: rest ? `Er lief noch ${rest}.` : 'Er war abgelaufen.', rueckgaengig: `Rückgängig: ${getan}` };
}
