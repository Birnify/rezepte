// Welche Fotos die App für die Zeit ohne Netz bereithält.
import { kleinesFoto } from '../helfer.js';
import { daten, rezept } from './rezepte.js';
import { planListe } from './plan.js';

const mitFoto = (rezepte) => rezepte.flatMap((r) => [r, ...r.bausteine, ...(r.sachen ?? [])]).filter((x) => x.bild);
const ohneDoppelte = (liste) => [...new Set(liste)];

/** Fotos der geplanten Gerichte, ihrer Teile und ihrer Sachen (Fotoband im Kochmodus): { klein, gross }. */
export function geplanteFotos() {
  const fotos = mitFoto(planListe().map((e) => rezept(e.rezept)));
  const klein = ohneDoppelte(fotos.map(kleinesFoto));
  return { klein, gross: ohneDoppelte(fotos.map((x) => x.bild)).filter((bild) => !klein.includes(bild)) };
}

/** Alle Vorschaubilder. Fotos ohne Vorschaubild bleiben weg: Die großen auf Vorrat wären zu viel. */
export const alleKleinenFotos = () => ohneDoppelte(mitFoto(daten.rezepte).filter((x) => x.bildfarbe).map(kleinesFoto));
