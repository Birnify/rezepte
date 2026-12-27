// „Alle Zutaten" eines Gerichts über alle Teile: am Telefon aufklappbar auf der Rezeptseite (V-C02), am Tablet eine Karte links (V-D24, V-D25).
import { anzahl, mengeText } from '../../helfer.js';
import { alleZutaten, herkunftText } from '../../modell/einkauf.js';
import { zutatZeile } from '../../ui/bausteine.js';

/** { zahl: „18 Zutaten", zeilen: HTML } */
export function zutatenListe(r, art) {
  const alle = alleZutaten(r);
  return {
    zahl: anzahl(alle.length, 'Zutat', 'Zutaten'),
    zeilen: alle.map((x) => zutatZeile({ name: x.name, menge: mengeText(x.menge, x.einheit), vorbereitung: herkunftText(x) || x.vorbereitung, art })).join('')
  };
}

export function zutatenKarte(r) {
  const { zahl, zeilen } = zutatenListe(r, 'li');
  return `<div class="karte"><div class="kartenkopf"><h2>Alle Zutaten</h2><small>${zahl}</small></div><ul role="list" aria-label="Alle Zutaten">${zeilen}</ul></div>`;
}
