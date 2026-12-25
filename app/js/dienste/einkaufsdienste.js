// Wohin die Einkaufsliste gehen kann. Die Einkaufsseite baut Aktionsreihe und Blatt aus dieser Liste.
//
// { id, name, symbol, art, haupt?, hinweis?, uebergeben }
//   art 'blatt':  uebergeben(rezepte) liefert je Gericht { r, href }; die Seite zeigt sie im Blatt, mit `hinweis`.
//   art 'direkt': uebergeben({ rezepte, zeilen }) übergibt die angehakten Zeilen.
import { bring } from './bring.js';
import { picnic } from './picnic.js';

export const EINKAUFSDIENSTE = [bring, picnic];
