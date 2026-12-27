import { esc } from '../../helfer.js';
import { adresse } from '../../adressen.js';
import { kreuz } from '../../ui/icons.js';
import { herkunftName } from '../../ui/leisten.js';
import { registriereAktion } from '../../kern/buehne.js';
import { nameVon, verlasse } from '../../kern/router.js';

/** Elternseite von Bereitstellen und Kochen: der eine gekochte Baustein, sonst das Rezept, beim Menü der Plan. */
export const elternSeite = (r, bausteine) => (r.gerichte ? adresse.plan() : bausteine.length === 1 ? adresse.baustein(r.id, bausteine[0].id) : adresse.rezept(r.id));

const kreuzVerweis = (href, aktion, name) => `<a class="rund" href="${esc(href)}" data-aktion="${aktion}" `
  + `aria-label="Schließen, zurück: ${esc(name)}">${kreuz}</a>`;

/** Kreuz zum gemerkten Startort, auch wenn man auf anderem Weg hereinkam. */
export const zumStart = (ziel) => kreuzVerweis(ziel, 'zumStart', nameVon(ziel));

registriereAktion('zumStart', (ziel, ereignis) => {
  ereignis.preventDefault();
  verlasse(ziel.getAttribute('href'));
});

/** Kreuz oben in Bereitstellen und Kochmodus: dorthin, wo das Kochen gestartet wurde. */
export const schliessen = (rueckfall) => kreuzVerweis(rueckfall, 'herkunft', herkunftName(rueckfall));
