// Passt den gezeichneten Kochmodus an den Platz an: messen, was die Rangfolge (modell/rangfolge.js) weichen lässt.
import { waehleRang, waehleQuer, waehleTelefon, ENGSTUFEN } from '../../modell/rangfolge.js';
import { istNiedrig } from '../../ui/lage.js';
import { zeigeLesestand } from './lesestand.js';

/** Kein Wort und keine Menge ragt seitlich hinaus, und alles passt in die Höhe. */
const passtSatz = (flaeche, satz) => {
  const zuBreit = satz.scrollWidth > satz.clientWidth + 1
    || [...satz.querySelectorAll('strong')].some((s) => s.offsetWidth > satz.clientWidth);
  return !zuBreit && flaeche.scrollHeight <= flaeche.clientHeight + 1;
};

/** „200 g" bleibt beisammen; nur Fettes, das breiter ist als die Karte, darf in sich umbrechen. */
function brichLangesFett(satz) {
  for (const s of satz.querySelectorAll('strong')) {
    s.classList.remove('bricht');
    s.classList.toggle('bricht', s.offsetWidth > satz.clientWidth);
  }
}

/** Beim Ziehen am Balken steht nur der Satz auf der Karte; Kopf und Fuß bleiben, sonst spränge der Griff. */
function passeVorschauAn(karte, satz) {
  satz.style.fontSize = '';
  brichLangesFett(satz);
  if (!passtSatz(karte, satz)) satz.style.fontSize = '30px';
}

function passeTelefonAn(koch, satz) {
  const karte = document.getElementById('kochkarte');
  if (koch.classList.contains('schrittvorschau')) { passeVorschauAn(karte, satz); return; }
  // Gemessen wird mit festem Fuß; der Rollstand übersteht das.
  const rolle = karte.scrollTop;
  koch.classList.remove('seitig');
  const wahl = waehleTelefon((stufe) => {
    koch.dataset.stufe = stufe;
    brichLangesFett(satz);
    return passtSatz(karte, satz);
  }, istNiedrig());
  koch.classList.toggle('seitig', wahl.seite);
  if (wahl.seite) koch.style.setProperty('--fest', `${koch.querySelector('.ablaufleisten')?.offsetHeight ?? 0}px`);
  karte.scrollTop = rolle;
  zeigeLesestand(koch, karte, wahl);
}

/** Nach jedem Zeichnen und bei neuer Fenstergröße: Schrift, Kopf und Ablage an den Platz anpassen. */
export function passeSchriftAn() {
  const satz = document.getElementById('satz');
  if (!satz) return;
  const koch = satz.closest('.kochmodus');
  if (koch) { passeTelefonAn(koch, satz); return; }
  const flaeche = document.getElementById('satzflaeche');
  flaeche.classList.remove('rollt');
  passeTafelAn(flaeche.closest('.kochtafel'), flaeche, satz);
}
window.addEventListener('resize', passeSchriftAn);

/** Nur die ersten `n` Zutaten des Schritts zeigen, den Rest in der letzten Zeile nennen. */
function zeigeZutaten(tafel, n) {
  const zeilen = [...tafel.querySelectorAll('.schrittzutat')];
  const weitere = document.getElementById('weitere');
  // In der Pause gibt es keine Zeile, die Ausgelassenes nennen könnte.
  const sichtbar = weitere ? n : zeilen.length;
  zeilen.forEach((z, k) => {
    z.hidden = k >= sichtbar;
    z.classList.toggle('allein', k === sichtbar - 1 && sichtbar % 2 === 1);
  });
  if (!weitere) return;
  weitere.hidden = n >= zeilen.length;
  weitere.textContent = `+${zeilen.length - n} weitere`;
  weitere.closest('.schrittzutaten').style.setProperty('--reihen', Math.max(1, Math.ceil(n / 2)));
}

/** Rangfolge „Was immer sichtbar bleibt": hoch teilen sich Satz und Ablage den Platz, quer hat jede Spalte ihren. */
function passeTafelAn(tafel, flaeche, satz) {
  const ablage = tafel.querySelector('.ablage');
  const zutaten = tafel.querySelectorAll('.schrittzutat').length;
  const quer = tafel.classList.contains('quer');
  ablage.classList.remove('rollt');
  // Beim Ziehen am Balken bleibt der Aufbau stehen, sonst spränge der Griff.
  const stufen = tafel.classList.contains('schrittvorschau') ? [Number(tafel.dataset.eng) || 0] : ENGSTUFEN;
  const setze = (wahl) => {
    if (wahl.satz) satz.style.fontSize = `${wahl.satz}px`;
    tafel.dataset.weg = wahl.weg;
    zeigeZutaten(tafel, wahl.zutaten);
  };
  const waehle = (vorgabe, passt) => {
    const wahl = waehleRang(vorgabe, (w) => { setze(w); return passt(); });
    setze(wahl);
    return wahl.passt;
  };
  if (quer) {
    if (!waehle({ saetze: [null], zutaten }, () => ablage.scrollHeight <= ablage.clientHeight + 1)) ablage.classList.add('rollt');
    const wahl = waehleQuer((w) => {
      satz.style.fontSize = `${w.satz}px`;
      tafel.dataset.eng = w.eng;
      return passtSatz(flaeche, satz);
    }, stufen);
    if (!wahl.passt) flaeche.classList.add('rollt');
  } else if (!stufen.some((eng) => { tafel.dataset.eng = eng; return waehle({ zutaten }, () => passtSatz(flaeche, satz)); })) {
    flaeche.classList.add('rollt');
  }
  legeBlatt(tafel, ablage);
}

/** Ein Blatt der Ablage beginnt unter dem Timer-Block, das Timer-Blatt unter den abgelaufenen Timern. */
function legeBlatt(tafel, ablage) {
  const blatt = document.querySelector('.ablageblatt');
  if (!blatt) return;
  const block = tafel.querySelector('.timerblock')?.getBoundingClientRect();
  const abgelaufene = tafel.querySelector('.abgelaufene')?.getBoundingClientRect();
  const rand = ablage.getBoundingClientRect();
  const quer = tafel.classList.contains('quer');
  const oben = blatt.classList.contains('timerliste') ? (abgelaufene ? abgelaufene.bottom + 12 : block?.top) : block && block.bottom + 12;
  // Ohne Timer gibt es nichts freizuhalten: quer die ganze Spalte, hoch so hoch wie nötig.
  blatt.style.top = oben != null ? `${oben}px` : quer ? `${rand.top + 12}px` : 'auto';
  blatt.style.left = `${rand.left}px`;
  blatt.style.width = `${rand.width}px`;
}
