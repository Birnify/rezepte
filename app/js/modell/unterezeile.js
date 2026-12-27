// Die eine Zeile über der Aktionsreihe (konzept-verbesserung.md 3.5): Ton, Ablauf oder Kochen, nie zwei zugleich.
// In Blättern und beim Bereitstellen stehen nur Ton und Ablauf.
import { kurz } from '../helfer.js';
import { timerListe, timerTeil, abgelaufen, ablageZeit } from './timer.js';
import { laufendesKochen } from './kochen.js';
import { kochBild } from './kochfolge.js';
import { timerZeile, weitereTimer } from './kochfuss.js';
import { imKochen } from './laeuftgerade.js';

const OEFFNEN = 'Läuft gerade öffnen';

const tonAngabe = (um) => ({
  art: 'ton', um, titel: um ? 'Timer abgelaufen' : 'Ton ist aus', dazu: um ? 'tippen für Ton' : 'tippen',
  name: `${um ? 'Timer abgelaufen' : 'Ton ist aus'}, Ton einschalten`
});

/**
 * Die Ton-Zeile, wenn der Ton gesperrt ist und ein Timer läuft oder läutet, sonst null. `nurTon`: Was abgelaufen ist, steht
 * schon daneben (Kochmodus am Tablet).
 */
export function tonZeile(tonGesperrt, { nurTon = false, jetzt = Date.now() } = {}) {
  const offen = tonGesperrt ? timerListe().filter((t) => !abgelaufen(t, jetzt) || !t.still) : [];
  return offen.length ? tonAngabe(!nurTon && offen.some((t) => abgelaufen(t, jetzt))) : null;
}

/** Wie im Kochmodus (`timerZeile`). `ziel`: 'kochen' führt zur Rückkehrkarte, 'blatt' ins Blatt „Läuft gerade". */
function ablaufZeile(alle, jetzt) {
  const angaben = alle.filter((t) => abgelaufen(t, jetzt))
    .map((t) => ({ id: t.id, t, name: timerTeil(t).name, zeit: ablageZeit(t, jetzt), tonAus: !t.still }));
  const zeile = timerZeile(angaben, []);
  const { zahl, timer } = zeile;
  const ziel = zahl === 1 && imKochen(timer.t) ? 'kochen' : 'blatt';
  const wort = zahl > 1 ? '' : ziel === 'kochen' ? 'Weiterkochen' : 'Nachsehen';
  return {
    ...zeile, art: 'ablauf', ziel, laufen: wort && `· ${wort}`,
    name: zahl > 1 ? `${zahl} Timer abgelaufen, zuerst ${timer.name}, ${OEFFNEN}` : `${timer.name} abgelaufen, ${wort}`
  };
}

/** Der dringendste Timer: ein abgelaufener, dessen Ton aus ist, sonst der nächste. */
function timerKapsel(alle, jetzt) {
  if (!alle.length) return null;
  const [t] = alle;
  const weitere = alle.length - 1;
  return {
    id: t.id, teil: timerTeil(t).name, um: abgelaufen(t, jetzt), weitere, dazu: `${weitere ? `${weitereTimer(weitere)}, ` : ''}${OEFFNEN}`
  };
}

function kochKapsel(jetzt) {
  const k = laufendesKochen(jetzt);
  const bild = k && kochBild(k.r, k.bausteine, jetzt);
  if (!bild) return null;
  const stelle = bild.pause ? 'Pause' : bild.karte.nachsehen ? 'Nachsehen' : bild.art === 'gang' ? bild.karte.b.name : bild.zaehler;
  return { id: k.id, titel: kurz(k.r), stelle };
}

/**
 * Was die Zeile zeigt, nach Rang; null: nichts.
 *   art 'ton'     { um, titel, dazu, name }   der Ton ist gesperrt, und ein Timer läuft oder läutet; `um`: läutet
 *   art 'ablauf'  wie `timerZeile` in kochfuss.js, dazu `ziel` und das Wort dazu in `laufen`; steht bis „Ton aus"
 *   art 'kochen'  { vorgang: { id, titel, stelle } | null, timer: { id, teil, um, weitere, dazu } | null }
 * `nurAblauf`: ohne Kochzeile.
 */
export function untereZeile({ tonGesperrt = false, nurAblauf = false } = {}, jetzt = Date.now()) {
  const alle = timerListe().sort((a, b) => a.ende - b.ende);
  const ton = tonZeile(tonGesperrt, { jetzt });
  if (ton) return ton;
  if (alle.some((t) => abgelaufen(t, jetzt) && !t.still)) return ablaufZeile(alle, jetzt);
  if (nurAblauf) return null;
  const zeile = { art: 'kochen', vorgang: kochKapsel(jetzt), timer: timerKapsel(alle, jetzt) };
  return zeile.vorgang || zeile.timer ? zeile : null;
}
