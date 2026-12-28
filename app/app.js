// Start: Daten laden, Kern mit Routen, unterer Zone, Timern und dem gespeicherten Stand verbinden.
// `appStart` ist das Startskript in index.html: Es wacht über den Start und zeigt die Fehlerseiten.
import { uebernimmDaten } from './js/modell/rezepte.js';
import { neuLesen, gesperrt, beschaedigt } from './js/modell/stand.js';
import { wandleAltenStand, gleicheRezepteAb, kochstandMeldung } from './js/modell/umwandlung.js';
import { ordneEinkauf } from './js/modell/gedeckt.js';
import { ordneKochstand } from './js/modell/lebenslauf.js';
import { ordnePausen } from './js/modell/kochfolge.js';
import { stelleAlteStill } from './js/modell/timer.js';
import { richteRoutenEin, finde } from './js/kern/router.js';
import { beiVollemSpeicher } from './js/kern/zustand.js';
import { richteEinstiegEin, schaueNach, sicher } from './js/kern/einstieg.js';
import { verteileEreignisse, starteBuehne, nachDemZeichnen, neuZeichnen, takten } from './js/kern/buehne.js';
import { wechsleBeimStart, sucheUnbekanntesRezept, beobachteFassung } from './js/dienste/fassung.js';
import { beobachteFotos } from './js/dienste/fotos.js';
import { ersetzeFehlendesFoto, merkeGeladenesFoto } from './js/ui/bausteine.js';
import { hinweis, sageVoll, pruefeMeldung, geradeGemeldet, schliesseMeldungMitEscape, beiTipp } from './js/ui/hinweis.js';
import { beiLagewechsel } from './js/ui/lage.js';
import { unterzone, messeZone, beobachteZone } from './js/ui/unterzone.js';
import { takt, schreibeZeiten } from './js/ansichten/teile/timer.js';
import { ladeVonDatei } from './js/ansichten/teile/sicherungsblatt.js';
import { tabelle } from './js/routen.js';

const { appStart } = globalThis;
appStart.meldeAn();

richteRoutenEin(tabelle);
beiVollemSpeicher(sageVoll);
richteEinstiegEin({
  neuLesen,
  zeichne: neuZeichnen,
  melde: () => hinweis('In einem anderen Fenster wurde etwas geändert. Bitte noch einmal tippen.'),
  sperre: () => appStart.zeige('sperre')
});
verteileEreignisse();
nachDemZeichnen(unterzone);
nachDemZeichnen(pruefeMeldung);
nachDemZeichnen(schreibeZeiten);
nachDemZeichnen(messeZone);
// Was zum Zeichnen geführt hat (ein verlegter Termin, ein beendetes Kochen), kann eine Pause ändern; danach stimmt sie, und es bleibt bei einem Mal.
nachDemZeichnen(() => sicher(() => { if (!gesperrt() && ordnePausen()) queueMicrotask(neuZeichnen); }, { still: true }));
let statt = ''; // ersetzt beim Start die Meldung der Route
nachDemZeichnen((_, meldung) => {
  const wie = beschaedigt();
  const kochstand = kochstandMeldung();
  // Eine zur Zeit: Ein kaputter Stand geht vor, dann das geänderte Rezept, dann die Route.
  if (wie) {
    hinweis(`Der gespeicherte Stand war beschädigt${wie === 'aufgehoben' ? ' und wurde beiseitegelegt' : ''}.`,
      { knopf: 'Sicherung laden', tun: ladeVonDatei });
  } else if (kochstand) hinweis(kochstand);
  else if (meldung && !geradeGemeldet()) hinweis(statt || meldung);
  statt = '';
});
// Seiten, die am Tablet anders aufgebaut sind (`data-lage`); der Kochmodus sorgt für sich selbst.
beiLagewechsel(() => { if (document.querySelector('[data-lage]')) neuZeichnen(); });
window.addEventListener('keydown', schliesseMeldungMitEscape);
window.addEventListener('click', beiTipp, true);
// Fehlende Fotos ersetzen
document.addEventListener('error', ersetzeFehlendesFoto, true);
document.addEventListener('load', merkeGeladenesFoto, true);

async function ladeDaten() {
  const antwort = await fetch('daten.json', { cache: 'no-cache' });
  if (!antwort.ok) throw new Error(antwort.status);
  uebernimmDaten(await antwort.json());
}

function beobachteStand() {
  window.addEventListener('storage', schaueNach);
  window.addEventListener('pageshow', schaueNach);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    schaueNach();
    sicher(() => { if (!gesperrt() && [ordneKochstand(), ordnePausen()].some(Boolean)) neuZeichnen(); }, { still: true });
  });
}

async function starte() {
  await wechsleBeimStart();
  if (gesperrt()) { appStart.zeige('sperre'); return; }
  try {
    await ladeDaten();
  } catch (fehler) {
    console.error(fehler);
    appStart.gescheitert(true);
    return;
  }
  // Erst jetzt: Ein Stand im alten Format braucht die Rezepte. Bis hierher hat ihn nichts angefasst.
  wandleAltenStand();
  if (!gesperrt()) sicher(() => { ordneEinkauf(); gleicheRezepteAb(); ordneKochstand(); stelleAlteStill(); ordnePausen(); }, { still: true });
  if (gesperrt()) { appStart.zeige('sperre'); return; }
  const [, , , unbekannt] = finde(location.hash);
  if (unbekannt && await sucheUnbekanntesRezept() === 'spaeter') statt = 'Dieses Rezept ist noch nicht geladen. Bitte später noch einmal öffnen.';
  beobachteZone();
  starteBuehne();
  beobachteStand(); // vor Takt und Fassung: Ob ein Timer läuft oder läutet, sagt der frische Stand
  takt(takten);
  beobachteFassung();
  appStart.fertig();
  beobachteFotos();
}

starte().catch((fehler) => {
  console.error(fehler);
  appStart.gescheitert(false);
});
