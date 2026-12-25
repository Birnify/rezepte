// Start: Daten laden, Kern mit Routen und Diensten verbinden.
import { daten } from './js/modell/rezepte.js';
import { richteRoutenEin } from './js/kern/router.js';
import { verteileEreignisse, starteBuehne, nachDemZeichnen, takten } from './js/kern/buehne.js';
import { ersetzeFehlendesFoto } from './js/ui/bausteine.js';
import * as timer from './js/dienste/timer.js';
import * as unterzone from './js/dienste/unterzone.js';
import { tabelle } from './js/routen.js';

richteRoutenEin(tabelle);
verteileEreignisse();
nachDemZeichnen(unterzone.zeichnen);
nachDemZeichnen(timer.zeichnen);
// Fehlende Fotos ersetzen
document.addEventListener('error', ersetzeFehlendesFoto, true);

async function ladeDaten() {
  const antwort = await fetch('daten.json', { cache: 'no-cache' });
  if (!antwort.ok) throw new Error(antwort.status);
  const d = await antwort.json();
  Object.assign(daten, { stand: d.stand, rezepte: d.rezepte || [], vorrat: d.vorrat || [] });
}

async function start() {
  try {
    await ladeDaten();
  } catch {
    document.getElementById('ansicht').innerHTML =
      '<p class="leer">Die Rezepte ließen sich nicht laden. Bitte Verbindung prüfen und neu öffnen.</p>';
    return;
  }
  starteBuehne();
  timer.takt(takten);
}

if ('serviceWorker' in navigator) {
  // Übernimmt eine neue Fassung die Seite, einmal neu laden, damit nichts Altes weiterläuft.
  const hatte = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hatte) location.reload(); }, { once: true });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
start();
