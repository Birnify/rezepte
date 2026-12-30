// Das Rezeptfoto bildschirmfüllend, hoch und quer. Es liegt als Blatt über der Rezeptseite: Kreuz, Zurück-Wischen und Escape schließen es.
import { esc, kurz } from '../../helfer.js';
import { bogen } from '../../ui/bausteine.js';
import { kreuz } from '../../ui/icons.js';
import { oeffneBlatt, offenesBlatt } from '../../kern/blatt.js';

/** Seitenverhältnis der erzeugten Fotos (1216 × 832), falls das Foto im Kopf noch nicht geladen ist. */
const VERHAELTNIS = 1216 / 832;

const offen = () => (offenesBlatt()?.art === 'foto' ? offenesBlatt() : null);

/** Der Knopf um das Foto im Kopf; ohne Foto bleibt es bei der ruhigen Fläche. */
export const fotoKnopf = (r, foto) => (r.bild
  ? `<button type="button" class="fotoknopf" data-aktion="fotoGross" aria-label="Foto groß zeigen">${foto}</button>`
  : foto);

/** Gefüllt lässt sich das Foto mit dem Finger verschieben; ein Tipp darauf zeigt es ganz, der nächste wieder gefüllt. */
export function fotoBlatt(r) {
  const blatt = offen();
  if (!blatt) return '';
  return bogen(`Foto: ${kurz(r)}`, `<div class="fotobuehne${blatt.ganz ? ' ganzesfoto' : ''}" style="--v:${blatt.verhaeltnis}">`
    + `<button type="button" data-aktion="fotoGanz" aria-label="${blatt.ganz ? 'Foto füllend zeigen' : 'Ganzes Foto zeigen'}"><img src="${esc(r.bild)}" alt="" decoding="sync"></button></div>`
    + `<button type="button" class="rund glas fotozu" data-aktion="blattZu" aria-label="Foto schließen">${kreuz}</button>`, 'fotoblatt');
}

/** Die Mitte des Fotos in die Mitte des Bildschirms: beim Öffnen und nach dem Drehen. */
export function mitteFoto() {
  const buehne = document.querySelector('.fotobuehne');
  if (buehne) buehne.scrollTo((buehne.scrollWidth - buehne.clientWidth) / 2, (buehne.scrollHeight - buehne.clientHeight) / 2);
}

window.addEventListener('resize', mitteFoto);

export const fotoAktionen = {
  fotoGross: (knopf) => {
    const img = knopf.querySelector('img');
    if (!img) return false; // das Foto lädt nicht
    oeffneBlatt({ art: 'foto', ganz: false, verhaeltnis: img.naturalHeight ? img.naturalWidth / img.naturalHeight : VERHAELTNIS });
    return true;
  },
  fotoGanz: () => { const blatt = offen(); if (blatt) blatt.ganz = !blatt.ganz; return !!blatt; }
};
