// Die Blätter des Einkaufs: Übergabe an Bring (V-D09, V-D10) und „Zu Hause prüfen" (V-D19).
import { oeffneBlatt, offenesBlatt } from '../../kern/blatt.js';
import { esc, mengeText, portionenText, kurz } from '../../helfer.js';
import { portionen } from '../../modell/rezepte.js';
import { bringHinweis } from '../../modell/bringliste.js';
import { EINKAUFSDIENSTE } from '../../dienste/einkaufsdienste.js';
import { foto, bogen, blattlage } from '../../ui/bausteine.js';
import { kreuz, hinaus } from '../../ui/icons.js';
import { vergissRollstand } from '../../ui/rollstand.js';

const geoeffnet = new Set(); // Rezepte, deren Verweis in diesem Blatt schon angetippt ist

const rahmen = (name, inhalt) => bogen(name, `<div class="sicherkopf"><h2>${name}</h2><button type="button" class="rund" data-aktion="blattZu" aria-label="Schließen">${kreuz}</button></div>
    ${blattlage}<div class="sicherinhalt">${inhalt}</div>`, 'sicherblatt einkaufsblatt');

const satz = (vorn, namen) => (namen.length ? `<small>${vorn}: ${esc(namen.join(', '))}.</small>` : '');

/** Für Dienste mit je einem Verweis pro Gericht: Was dort danach von Hand zu tun ist, steht vor der Übergabe da. */
function dienstBlatt(dienst, rezepte, bild) {
  const hinweise = new Map(rezepte.map((r) => [r.id, bringHinweis(r, bild)]));
  const zeilen = dienst.uebergeben(rezepte).map(({ r, href }) => {
    const { loeschen, vorrat, fehlt } = hinweise.get(r.id);
    return `<a class="zeile dienstzeile" href="${esc(href)}" target="_blank" rel="noopener" data-aktion="uebergeben" data-key="${esc(r.id)}">`
      + `${foto(r, 'zeilenbild', 'width="48" height="48"')}<span class="zeile-text"><b>Ganzes Rezept: ${esc(kurz(r))}</b>`
      + `${geoeffnet.has(r.id) ? `<b class="klein">in ${dienst.name} geöffnet</b>` : ''}<small>${portionenText(portionen(r))}</small>`
      + `${satz(`In ${dienst.name} wieder löschen`, loeschen)}${satz('Aus dem Vorrat, nur bei Bedarf', vorrat)}`
      + `${satz(`Fehlt in ${dienst.name}, dort selbst eintragen`, fehlt)}</span>${hinaus}</a>`;
  });
  const weniger = new Map([...hinweise.values()].flatMap((x) => x.weniger).map((x) => [x.key, `${mengeText(x.menge, x.einheit)} ${x.name}`]));
  return rahmen(`An ${dienst.name}`, `<p>${dienst.hinweis}${rezepte.length > 1 ? ' Tippe die Gerichte nacheinander an.' : ''}</p>
        <div class="karte">${zeilen.join('')}</div>
        ${weniger.size ? `<p class="neben">In ${dienst.name} steht die volle Menge. Nötig ist nur noch: ${esc([...weniger.values()].join(', '))}.</p>` : ''}`);
}

/** `zeile` zeichnet eine Vorratszeile mit Kästchen, wie unter „Bestellen". */
const vorratBlatt = (vorrat, zeile) => rahmen('Zu Hause prüfen', `<p>Haken setzen, was fehlt. Es kommt dann auf die Liste.</p>
        <div class="karte">${vorrat.map(zeile).join('')}</div>`);

export function einkaufsBlatt({ rezepte, bild, zeile }) {
  const blatt = offenesBlatt();
  if (blatt?.art === 'vorrat') return vorratBlatt(bild.vorrat, zeile);
  const dienst = blatt?.art === 'dienst' && EINKAUFSDIENSTE.find((d) => d.id === blatt.dienst);
  return dienst ? dienstBlatt(dienst, rezepte, bild) : '';
}

export function oeffneDienst(dienst) {
  geoeffnet.clear();
  vergissRollstand('einkaufsblatt');
  oeffneBlatt({ art: 'dienst', dienst: dienst.id });
}

export const blattAktionen = {
  zuHause: () => { vergissRollstand('einkaufsblatt'); oeffneBlatt({ art: 'vorrat' }); return true; },
  uebergeben: (el) => { geoeffnet.add(el.dataset.key); return true; } // der Verweis selbst öffnet sich im Browser
};
