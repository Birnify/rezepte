// Was im Blatt „Läuft gerade" steht (konzept-verbesserung.md 3.6 und Nachtrag 5): Timer, Kochvorgänge, liegen Gebliebenes.
import { kurz, isoTag, tagKurz, lesbar } from '../helfer.js';
import { z } from './stand.js';
import { rezept, gerichtVon } from './rezepte.js';
import { vorgang, gerichteIn } from './vorgang.js';
import { timerVon, hatBegonnen, wartenderTeil, zuletzt } from './lebenslauf.js';
import { vorgangsZustand } from './laufend.js';
import { nachsehZeilen } from './schrittangaben.js';
import { kochBild, zustandMitGrad, pausenZustand, LAENGER } from './kochfolge.js';
import { fertigWort } from './kochfuss.js';
import { istFrei } from './kochteil.js';
import { timerListe, timerTeil, timerOrt, abgelaufen, istLangerTimer, istPausenTimer, zaehleTimer } from './timer.js';

/** Führt der Timer in einen Kochvorgang? Sonst gehört er zu einem wartenden Teil oder zu einem, den es nicht mehr gibt. */
export function imKochen(t) {
  const { b } = timerOrt(t);
  return !!b && !!vorgang(t.vorgang)?.bausteine.includes(b);
}

/** Zu einem Gericht aus einer neueren Fassung: Beenden und verwerfen lässt es sich, weiterkochen erst, wenn das Rezept da ist. */
const UNBEKANNT = 'Dieses Gerät kennt das Rezept noch nicht';

const KNOEPFE = {
  laenger: { text: 'Noch nicht fertig', unter: `${LAENGER} Min. länger` },
  erledigt: { text: 'Erledigt' },
  beenden: { text: 'Timer beenden' },
  abbrechen: { text: 'Timer abbrechen' },
  zumTeil: { text: 'Zum Teil' }
};
const knoepfe = (...arten) => arten.filter(Boolean).map((art) => ({ art, ...KNOEPFE[art] }));

/**
 * Eine Timerzeile. Aufgeklappt zeigt der wartende Teil sein Fertig-Zeichen samt Lagerzeile und das Gericht (`zeichen`, `gericht`) und lässt
 * sich erledigen; `wecker`: Für ihn bleibt der Bildschirm nicht an. Nach dem Ablauf ist „Erledigt" die Hauptaktion (`haupt`).
 */
function timerEintrag(t, jetzt) {
  const { r, b, schritt } = timerOrt(t);
  const um = abgelaufen(t, jetzt);
  const w = !imKochen(t) && b ? wartenderTeil(r, b) : null;
  const wartet = w?.timer === t;
  const eintrag = {
    id: t.id, b: timerTeil(t), name: timerTeil(t).name, um, zustand: istPausenTimer(t) ? pausenZustand(um) : um ? 'abgelaufen' : schritt ? zustandMitGrad(schritt) : 'läuft',
    gericht: !r ? UNBEKANNT : b && !imKochen(t) ? kurz(r) : '', zeichen: wartet ? nachsehZeilen(r, b, schritt) : [], wecker: !um && istLangerTimer(t) ? { ende: t.ende } : null
  };
  // Solange die Pause läuft, beendet sie „Jetzt schon weiter“, nicht dieses Blatt: Sonst stellte sie sich gleich wieder.
  if (istPausenTimer(t) && !um) return { ...eintrag, knoepfe: knoepfe('zumTeil') };
  // Eine laufende Wartezeit im Kochen: früher fertig oder aus Versehen gestartet.
  if (!um && imKochen(t) && schritt && istFrei(schritt)) {
    return { ...eintrag, knoepfe: [{ art: 'schonFertig', text: fertigWort(schritt), haupt: true }, ...knoepfe('abbrechen', 'zumTeil')] };
  }
  if (!wartet) return { ...eintrag, knoepfe: knoepfe('beenden', b && 'zumTeil') };
  const ende = w.fertig ? 'erledigt' : 'beenden';
  return um ? { ...eintrag, knoepfe: knoepfe('laenger', ende).map((k) => (k.art === 'erledigt' ? { ...k, haupt: true } : k)) }
    : { ...eintrag, knoepfe: knoepfe(ende, 'zumTeil') };
}

const verwerfenText = (id) => { const n = zaehleTimer(timerVon(id)); return n ? `beendet ${n} Timer` : 'kein Timer'; };

/** `weiter`: Lässt er sich weiterkochen? */
function vorgangsEintrag(id, liegt, jetzt) {
  const { r, bausteine } = vorgang(id);
  const bild = kochBild(r, bausteine, jetzt);
  const { b } = bild.karte ?? bild.pause;
  // Beim Menü sagt das Gericht mehr als der Teil.
  const teil = r.gerichte ? kurz(gerichtVon(r, b)) : b.name;
  const stelle = bild.pause ? 'Pause' : bild.zaehler;
  return {
    id, r, weiter: true, titel: kurz(r), stelle: `${stelle} · ${liegt ? `seit ${tagKurz(isoTag(new Date(zuletzt(id))))}` : teil}`,
    verwerfen: verwerfenText(id)
  };
}

const fremderEintrag = (id, s) => ({
  id, r: {}, weiter: false, titel: lesbar(gerichteIn(s)[0]) || 'Gericht', stelle: UNBEKANNT, verwerfen: verwerfenText(id)
});

/** { timer, vorgaenge, liegen }: Timer nach Ende (abgelaufene zuerst), Vorgänge nach letzter Benutzung. */
export function laeuftGerade(jetzt = Date.now()) {
  const alle = Object.entries(z.kochen).filter(([, s]) => !s.nurTimer).sort(([, a], [, b]) => (b.um ?? 0) - (a.um ?? 0))
    .map(([id]) => ({ id, zustand: vorgangsZustand(id, jetzt) }));
  const nur = (...zustaende) => alle.filter((v) => zustaende.includes(v.zustand)).map((v) => vorgangsEintrag(v.id, v.zustand === 'liegt', jetzt));
  const fremde = Object.entries(z.kochen).filter(([id, s]) => !gerichteIn(s).some(rezept) && !s.nurTimer && hatBegonnen(id));
  return {
    timer: timerListe().sort((a, b) => a.ende - b.ende).map((t) => timerEintrag(t, jetzt)),
    vorgaenge: [...nur('geoeffnet', 'laeuft', 'ruht'), ...fremde.map(([id, s]) => fremderEintrag(id, s))], liegen: nur('liegt')
  };
}
