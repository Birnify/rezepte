// Wie es um ein Kochen steht, in Worten: für das Bereitstellen und überall, wo ein Vorgang außerhalb des Kochmodus steht.
import { isoTag, tagKurz } from '../helfer.js';
import { erledigt } from './rezepte.js';
import { vorgang } from './vorgang.js';
import { aktiverVorgang, hatBegonnen, liegtGeblieben, timerVon, zuletzt } from './lebenslauf.js';
import { kochBild, wartetAlles } from './kochfolge.js';

/**
 * Der Zustand eines Vorgangs: 'geoeffnet' (noch nichts getan), 'laeuft' (ein Schritt ist dran), 'ruht' (alles Offene hängt an
 * einer Wartezeit), 'liegt' (liegen geblieben), 'erledigt' (alle Teile abgehakt); null, wenn er fertig oder verworfen ist.
 */
export function vorgangsZustand(id, jetzt = Date.now()) {
  const v = vorgang(id);
  if (!v) return null;
  if (v.bausteine.every((b) => erledigt(v.r, b))) return 'erledigt';
  if (!hatBegonnen(id)) return 'geoeffnet';
  if (liegtGeblieben(id, jetzt)) return 'liegt';
  return wartetAlles(v.r, v.bausteine, jetzt) ? 'ruht' : 'laeuft';
}

/** Das begonnene Kochen eines Gerichts: { id, titel, stelle, verwerfen }, sonst null. `verwerfen`: was damit noch endet. */
export function laufAngabe(r, jetzt = Date.now()) {
  const aktiv = aktiverVorgang(r);
  const bild = aktiv && kochBild(r, aktiv.bausteine, jetzt);
  if (!bild) return null;
  const { id } = aktiv;
  const liegt = vorgangsZustand(id, jetzt) === 'liegt';
  const teil = bild.karte?.b ?? bild.pause.dann?.b ?? bild.pause.ausserdem[0]?.b;
  const n = timerVon(id).length;
  return {
    id,
    titel: `${liegt ? 'Liegen geblieben' : 'Läuft'}: ${teil.name}`,
    stelle: [bild.pause ? `Pause · ${bild.zaehler}` : bild.zaehler, liegt && `seit ${tagKurz(isoTag(new Date(zuletzt(id))))}`].filter(Boolean).join(' · '),
    verwerfen: n ? `beendet ${n} Timer` : null
  };
}
