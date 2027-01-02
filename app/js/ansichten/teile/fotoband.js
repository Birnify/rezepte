// Das Fotoband im Kopf des Kochmodus (konzept-sachen.md 4b): das Foto der Sache bis an den oberen Rand, darauf Name und Zähler.
// Ob und wie hoch es steht, misst kochanzeige.js und schreibt es als `data-band` an `.kochmodus` oder `.kochtafel`; ohne das Attribut
// ist das Foto nicht zu sehen und der Kopf der ohne Bild (app.css).
import { esc, kurz } from '../../helfer.js';
import { schrittSache } from '../../modell/sache.js';
import { bandfoto, ladeFotosVor } from '../../ui/bausteine.js';
import { platzFuerBand } from '../../ui/lage.js';

/** Höhen in px, die größte zuerst; am Telefon einschließlich Statusleiste. Danach weicht das Foto ganz. */
export const BAND_TELEFON = [232, 200, 166, 132];
export const BAND_TABLET = [190, 172, 156];

/** Das höchste Band, für das `passt(hoehe)` wahr ist, sonst null. */
export const waehleBand = (hoehen, passt) => hoehen.find((h) => passt(h)) ?? null;

/** Das Foto der Karte; leer in der Pause und wenn es keines gibt. */
export const bandFoto = ({ karte }) => (karte?.sache.bild ? bandfoto(karte.sache) : '');

/** Im Band vor dem Zähler: das Gericht, wenn es nicht schon als Name darübersteht. Zwischen zwei Gängen keines. */
export function bandGericht(r, { art, karte, gericht }) {
  // Im Menü das Gericht der Karte, nicht der Name des Menüs.
  const name = gericht ?? kurz(r);
  return art === 'schritt' ? `<span class="bandgericht" lang="de"${name === karte.sache.name ? ' hidden' : ''}>${esc(name)}</span>` : '';
}

/**
 * Das Band weicht vor allem anderen: Es steht nur da, wenn daneben alles Platz hat, was ohne Foto auch dastünde. `passt()` misst die
 * Karte. Liefert, ob das Band steht.
 */
export function setzeBand(koch, hoehen, passt) {
  const hoehe = koch.querySelector('.bandfoto') && platzFuerBand() ? waehleBand(hoehen, (h) => {
    koch.dataset.band = h;
    koch.style.setProperty('--band', `${h}px`);
    return passt();
  }) : null;
  if (hoehe == null) delete koch.dataset.band;
  return hoehe != null;
}

/** Die Fotos der nächsten zwei anderen Sachen laden, damit sie beim Kartenwechsel dastehen. `ab`: die Stelle der Karte in `bild.folge`. */
export function ladeNaechste(r, bild, ab) {
  const kommt = [bild.danach, bild.pause?.dann, ...bild.folge.slice(ab + 1)].filter(Boolean);
  const fotos = kommt.map(({ b, schritt }) => schrittSache(r, b, schritt).bild).filter((x) => x && x !== bild.karte?.sache.bild);
  ladeFotosVor([...new Set(fotos)].slice(0, 2));
}
