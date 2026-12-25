import { daten, rezept, baustein, planEintrag } from './js/modell.js';
import { z, speichern } from './js/zustand.js';
import { ersatz, hinweis } from './js/ui.js';
import * as timer from './js/timer.js';
import { uebersicht, rezeptSeite, bausteinSeite } from './js/ansichten/rezepte.js';
import { plan, gericht, einkauf } from './js/ansichten/planen.js';
import { bereit, kochen, springeZu, passeSchriftAn } from './js/ansichten/kochen.js';

const el = (id) => document.getElementById(id);
let route = null;
let ansicht = null;
let bild = null;

function finde(hash) {
  const [a, b, c] = hash.replace(/^#\/?/, '').split('/').map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
  if (a === 'plan') return rezept(b) && planEintrag(rezept(b)) ? [gericht, [b]] : [plan, []];
  if (a === 'einkauf') return [einkauf, []];
  if (a === 'rezept' && rezept(b)) {
    return c && baustein(rezept(b), c) ? [bausteinSeite, [b, c]] : [rezeptSeite, [b]];
  }
  if (a === 'bereit' && rezept(b)) return [bereit, [b]];
  if (a === 'kochen' && rezept(b)) return [kochen, [b]];
  return [uebersicht, []];
}

function zeichne() {
  const [neu, werte] = finde(location.hash);
  const gewechselt = route !== location.hash;
  const rolle = gewechselt ? 0 : window.scrollY;
  const fokus = !gewechselt && document.activeElement?.dataset;
  if (ansicht && ansicht !== neu) ansicht.verlassen?.();
  ansicht = neu;
  route = location.hash;
  bild = neu.zeichne(...werte);
  document.body.dataset.ansicht = neu === kochen ? 'kochen' : 'seite';
  el('ansicht').innerHTML = bild.html;
  el('leiste').innerHTML = bild.leiste || '';
  el('blatt').innerHTML = bild.blatt || '';
  window.scrollTo(0, rolle);
  timer.zeichnen();
  bild.danach?.();
  if (fokus?.aktion) {
    document.querySelector(`[data-aktion="${fokus.aktion}"]${fokus.key ? `[data-key="${CSS.escape(fokus.key)}"]` : ''}`)?.focus({ preventScroll: true });
  }
}

async function ausfuehren(ziel) {
  const name = ziel.dataset.aktion;
  if (name === 'kapsel') {
    const t = z.timer.find((x) => x.id === ziel.dataset.key);
    if (!t) return;
    if (t.ende <= Date.now()) timer.beenden(t.id);
    else if (springeZu(t.rezept, t.nr)) {
      const hin = `#/kochen/${t.rezept}`;
      if (location.hash === hin) zeichne(); else location.hash = hin;
    } else hinweis('Der Schritt steht heute nicht mehr an.');
    return;
  }
  if (name === 'einkaufGeplant') { z.einkaufRezept = null; speichern(); return; }
  const fn = ansicht.aktionen?.[name] || bild.aktionen?.[name];
  if (fn && (await fn(ziel)) === true) zeichne();
}

document.addEventListener('click', (e) => {
  const ziel = e.target.closest('[data-aktion]');
  if (ziel && ziel.type !== 'checkbox') ausfuehren(ziel);
});
document.addEventListener('change', (e) => {
  const ziel = e.target;
  if (ziel.type === 'checkbox' && ziel.dataset.aktion) ausfuehren(ziel);
  else if (ziel.dataset.wahl && bild.wahlen?.[ziel.dataset.wahl]?.(ziel)) zeichne();
});
document.addEventListener('input', (e) => ansicht.eingaben?.[e.target.dataset.eingabe]?.(e.target));
// Fehlende Fotos ersetzen
document.addEventListener('error', (e) => {
  const img = e.target;
  if (img.tagName !== 'IMG') return;
  if (img.dataset.buchstabe) img.outerHTML = ersatz(img.className, img.getAttribute('style'), img.dataset.buchstabe);
  else if ('ersatz' in img.dataset) img.outerHTML = `<span class="${img.className} ohne-bild" aria-hidden="true"></span>`;
}, true);
window.addEventListener('resize', passeSchriftAn);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') document.querySelector('.abdeckung')?.click();
});

async function start() {
  try {
    const antwort = await fetch('daten.json', { cache: 'no-cache' });
    if (!antwort.ok) throw new Error(antwort.status);
    const d = await antwort.json();
    Object.assign(daten, { stand: d.stand, rezepte: d.rezepte || [], vorrat: d.vorrat || [] });
  } catch {
    el('ansicht').innerHTML = '<p class="leer">Die Rezepte ließen sich nicht laden. Bitte Verbindung prüfen und neu öffnen.</p>';
    return;
  }
  window.addEventListener('hashchange', zeichne);
  window.addEventListener('neuzeichnen', zeichne);
  zeichne();
  timer.takt(() => { if (ansicht === kochen) zeichne(); });
}

if ('serviceWorker' in navigator) {
  // Übernimmt eine neue Fassung die Seite, einmal neu laden, damit nichts Altes weiterläuft.
  const hatte = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hatte) location.reload(); }, { once: true });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
start();
