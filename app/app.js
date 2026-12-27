// Start: Daten laden, Kern mit Routen, unterer Zone, Timern und dem gespeicherten Stand verbinden.
// `appStart` ist das Startskript in index.html: Es wacht über den Start und zeigt die Fehlerseiten.
import { uebernimmDaten } from './js/modell/rezepte.js';
import { neuLesen, gesperrt, beschaedigt } from './js/modell/stand.js';
import { wandleAltenStand, gleicheRezepteAb, kochstandMeldung } from './js/modell/umwandlung.js';
import { ordneKochstand } from './js/modell/lebenslauf.js';
import { richteRoutenEin, finde } from './js/kern/router.js';
import { richteEinstiegEin, schaueNach, sicher } from './js/kern/einstieg.js';
import { verteileEreignisse, starteBuehne, nachDemZeichnen, neuZeichnen, takten } from './js/kern/buehne.js';
import { wechsleBeimStart, sucheUnbekanntesRezept, beobachteFassung } from './js/dienste/fassung.js';
import { beobachteFotos } from './js/dienste/fotos.js';
import { ersetzeFehlendesFoto, merkeGeladenesFoto } from './js/ui/bausteine.js';
import { hinweis } from './js/ui/hinweis.js';
import { unterzone, messeZone, beobachteZone } from './js/ui/unterzone.js';
import { takt, zeichneKapseln } from './js/ansichten/teile/timer.js';
import { weiterkochen } from './js/ansichten/teile/weiterkochen.js';
import { ladeVonDatei } from './js/ansichten/teile/sicherungsblatt.js';
import { tabelle } from './js/routen.js';

const { appStart } = globalThis;
appStart.meldeAn();

richteRoutenEin(tabelle);
richteEinstiegEin({
  neuLesen,
  zeichne: neuZeichnen,
  melde: () => hinweis('In einem anderen Fenster wurde etwas geändert. Bitte noch einmal tippen.', { dauer: 6000 }),
  sperre: () => appStart.zeige('sperre')
});
verteileEreignisse();
nachDemZeichnen(unterzone(weiterkochen));
nachDemZeichnen(zeichneKapseln);
nachDemZeichnen(messeZone);
let statt = ''; // ersetzt beim Start die Meldung der Route
nachDemZeichnen((_, meldung) => {
  if (meldung) hinweis(statt || meldung, { dauer: 6000 });
  statt = '';
});
nachDemZeichnen(() => {
  const wie = beschaedigt();
  if (wie) {
    hinweis(`Der gespeicherte Stand war beschädigt${wie === 'aufgehoben' ? ' und wurde beiseitegelegt' : ''}.`,
      { knopf: 'Sicherung laden', tun: ladeVonDatei, dauer: 20000 });
  }
  const kochstand = kochstandMeldung();
  if (kochstand) hinweis(kochstand, { dauer: 10000 });
});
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
    sicher(() => { if (!gesperrt() && ordneKochstand()) neuZeichnen(); }, { still: true });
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
  if (!gesperrt()) sicher(() => { gleicheRezepteAb(); ordneKochstand(); }, { still: true });
  if (gesperrt()) { appStart.zeige('sperre'); return; }
  const [, , , unbekannt] = finde(location.hash);
  if (unbekannt && await sucheUnbekanntesRezept() === 'spaeter') statt = 'Dieses Rezept ist noch nicht geladen. Bitte später noch einmal öffnen.';
  beobachteZone();
  starteBuehne();
  takt(takten);
  beobachteStand(); // vor der Fassung: Ob ein Timer läuft, sagt der frische Stand
  beobachteFassung();
  appStart.fertig();
  beobachteFotos();
}

starte().catch((fehler) => {
  console.error(fehler);
  appStart.gescheitert(false);
});
