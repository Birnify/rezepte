// Die untere Zone jeder Seite: Die Ansicht sagt in `leiste`, was sie braucht ({ reiter, aktionen }),
// hier kommen die Reiter, der aktive Bereich und die Kapsel „Weiterkochen" dazu.
import { registriereAktion, neuZeichnen } from '../kern/buehne.js';
import { bereiche, aktiverBereich } from '../kern/router.js';
import { adressTeile } from '../adressen.js';
import { untereLeiste, weiterKapsel } from './leisten.js';

const orte = () => bereiche().map((b) => ({ ...b, marke: b.marke?.() }));

/**
 * Liefert den Lauf nach jedem Zeichnen. `weiter()` gibt die Angaben zur Kapsel „Weiterkochen" oder null;
 * sie steht nur dort, wo auch die Reiter stehen.
 */
export const unterzone = (weiter) => ({ leiste }) => {
  document.getElementById('leiste').innerHTML = leiste
    ? untereLeiste({ ...leiste, reiter: leiste.reiter && { aktiv: aktiverBereich(), orte: orte() } })
    : '';
  const kapsel = leiste?.reiter ? weiter() : null;
  document.getElementById('weiterkochen').innerHTML = kapsel ? weiterKapsel(kapsel) : '';
};

const zone = () => document.querySelector('.unterzone');

/** Die Höhe der unteren Zone samt Abstand für app.css: Umgebrochene Aktionen und Kapseln machen sie höher. */
export function messeZone() {
  const hoehe = zone().offsetHeight;
  document.documentElement.style.setProperty('--zone-h', `${hoehe ? hoehe + 8 : 0}px`);
}
/** Auch ohne Neuzeichnen: neue Fensterbreite, ein Timer kommt oder geht. */
export const beobachteZone = () => new ResizeObserver(messeZone).observe(zone());

const gleicheSeite = (a, b) => adressTeile(a).join('/') === adressTeile(b).join('/');

// Ein Reiter führt zur Hauptansicht. Der aktive setzt sie zurück; steht man schon dort, ohne neuen Verlaufseintrag.
registriereAktion('bereich', (ziel, ereignis) => {
  const href = ziel.getAttribute('href');
  const aktiv = ziel.getAttribute('aria-current') === 'page';
  if (aktiv) bereiche().find((b) => b.adresse === href)?.zuruecksetzen?.();
  if (!gleicheSeite(location.hash, href)) return;
  ereignis.preventDefault();
  if (aktiv) neuZeichnen();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
