// Was im Blatt „Läuft gerade" steht (konzept-verbesserung.md 3.6 und Nachtrag 5): Timer, Kochvorgänge, liegen Gebliebenes.
import { kurz, isoTag, tagKurz } from '../helfer.js';
import { z } from './stand.js';
import { vorgang } from './vorgang.js';
import { timerVon, wartenderTeil, zuletzt } from './lebenslauf.js';
import { vorgangsZustand } from './laufend.js';
import { kochBild, zustandText, LAENGER } from './kochfolge.js';
import { timerListe, timerTeil, timerOrt, abgelaufen, istLangerTimer } from './timer.js';

/** Führt der Timer in einen Kochvorgang? Sonst gehört er zu einem wartenden Teil oder zu einem, den es nicht mehr gibt. */
export function imKochen(t) {
  const { b } = timerOrt(t);
  return !!b && !!vorgang(t.vorgang)?.bausteine.includes(b);
}

const KNOEPFE = {
  laenger: { text: 'Noch nicht fertig', unter: `${LAENGER} Min. länger` },
  erledigt: { text: 'Erledigt' },
  beenden: { text: 'Timer beenden' },
  zumTeil: { text: 'Zum Teil' }
};
const knoepfe = (...arten) => arten.filter(Boolean).map((art) => ({ art, ...KNOEPFE[art] }));

/**
 * Eine Timerzeile. Aufgeklappt zeigt der wartende Teil sein Fertig-Zeichen und das Gericht (`zeichen`, `gericht`) und lässt
 * sich erledigen; `wecker`: Für ihn bleibt der Bildschirm nicht an. Nach dem Ablauf ist „Erledigt" die Hauptaktion (`haupt`).
 */
function timerEintrag(t, jetzt) {
  const { r, b, schritt } = timerOrt(t);
  const um = abgelaufen(t, jetzt);
  const w = !imKochen(t) && b ? wartenderTeil(r, b) : null;
  const wartet = w?.timer === t;
  const eintrag = {
    id: t.id, b: timerTeil(t), name: timerTeil(t).name, um, zustand: um ? 'abgelaufen' : schritt ? zustandText(schritt) : 'läuft',
    gericht: b && !imKochen(t) ? kurz(r) : '', zeichen: wartet ? schritt?.hinweis || '' : '', wecker: !um && istLangerTimer(t) ? { ende: t.ende } : null
  };
  if (!wartet) return { ...eintrag, knoepfe: knoepfe('beenden', b && 'zumTeil') };
  const ende = w.fertig ? 'erledigt' : 'beenden';
  return um ? { ...eintrag, knoepfe: knoepfe('laenger', ende).map((k) => (k.art === 'erledigt' ? { ...k, haupt: true } : k)) }
    : { ...eintrag, knoepfe: knoepfe(ende, 'zumTeil') };
}

function vorgangsEintrag(id, liegt, jetzt) {
  const { r, bausteine } = vorgang(id);
  const bild = kochBild(r, bausteine, jetzt);
  const teil = bild.karte?.b ?? bild.pause.dann?.b ?? bild.pause.ausserdem[0]?.b;
  const stelle = bild.pause ? 'Pause' : bild.zaehler;
  const n = timerVon(id).length;
  return {
    id, r, titel: kurz(r), stelle: `${stelle} · ${liegt ? `seit ${tagKurz(isoTag(new Date(zuletzt(id))))}` : teil.name}`,
    verwerfen: n ? `beendet ${n} Timer` : 'kein Timer'
  };
}

/** { timer, vorgaenge, liegen }: Timer nach Ende (abgelaufene zuerst), Vorgänge nach letzter Benutzung. */
export function laeuftGerade(jetzt = Date.now()) {
  const alle = Object.entries(z.kochen).filter(([, s]) => !s.nurTimer).sort(([, a], [, b]) => (b.um ?? 0) - (a.um ?? 0))
    .map(([id]) => ({ id, zustand: vorgangsZustand(id, jetzt) }));
  const nur = (...zustaende) => alle.filter((v) => zustaende.includes(v.zustand)).map((v) => vorgangsEintrag(v.id, v.zustand === 'liegt', jetzt));
  return {
    timer: timerListe().sort((a, b) => a.ende - b.ende).map((t) => timerEintrag(t, jetzt)),
    vorgaenge: nur('laeuft', 'ruht'), liegen: nur('liegt')
  };
}
