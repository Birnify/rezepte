// Alles am Kochmodus, was das Gerät und das fertige DOM betrifft: Bildschirm wach, Schriftgröße, Fortschrittsbalken.
import { sicher } from '../../kern/einstieg.js';
import { fett } from '../../helfer.js';
import { punkt } from '../../ui/bausteine.js';
import { waehleRang, waehleQuer, waehleTelefon, schrittAmGriff, ENGSTUFEN } from '../../modell/rangfolge.js';

let sperre = null;
let wach = false;

export async function wachhalten() {
  wach = true;
  try {
    if (navigator.wakeLock && !sperre && document.visibilityState === 'visible') {
      sperre = await navigator.wakeLock.request('screen');
      sperre.addEventListener('release', () => { sperre = null; });
      if (!wach) sperre.release();
    }
  } catch { /* z. B. Stromsparmodus */ }
}
export function wachBeenden() {
  wach = false;
  sperre?.release();
}
document.addEventListener('visibilitychange', () => { if (wach) wachhalten(); });

const passtSatz = (flaeche, satz) => {
  const zuBreit = satz.scrollWidth > satz.clientWidth + 1
    || [...satz.querySelectorAll('strong')].some((s) => s.offsetWidth > satz.clientWidth);
  return !zuBreit && flaeche.scrollHeight <= flaeche.clientHeight + 1;
};

/** Nach jedem Zeichnen und bei neuer Fenstergröße: Schrift und Ablage an den Platz anpassen. */
export function passeSchriftAn() {
  const flaeche = document.getElementById('satzflaeche');
  const satz = document.getElementById('satz');
  if (!flaeche) return;
  flaeche.classList.remove('rollt');
  const tafel = flaeche.closest('.kochtafel');
  if (tafel) { passeTafelAn(tafel, flaeche, satz); return; }
  const zutaten = document.getElementById('satzzutaten');
  const wahl = waehleTelefon((w) => {
    satz.style.fontSize = `${w.satz}px`;
    zutaten?.classList.toggle('zu', w.zu);
    return passtSatz(flaeche, satz);
  });
  if (!wahl.passt) flaeche.classList.add('rollt');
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

/** Balken, Zähler, Foto, Name und Satz auf den Schritt `ziel` stellen, ohne neu zu zeichnen. */
function zeigeSchritt(balken, folge, ziel, text) {
  // Hinweis, Wechselblock, Timerknopf, Restzeit und Ablage gehören zum alten Schritt.
  balken.parentElement.classList.add('schrittvorschau');
  balken.closest('.kochtafel')?.classList.add('schrittvorschau');
  balken.firstElementChild.style.width = `${((ziel + 1) / folge.length) * 100}%`;
  document.getElementById('kochzahl').textContent = `Schritt ${ziel + 1} von ${folge.length}`;
  const name = document.getElementById('kochname');
  const { b } = folge[ziel];
  if (name.textContent !== b.name) name.parentElement.previousElementSibling.outerHTML = punkt(b, 56);
  name.textContent = b.name;
  document.getElementById('satz').innerHTML = fett(text(folge[ziel]));
  passeSchriftAn();
}

/** Halbe Trefferzone des Griffs am Tablet (56 px). */
const GRIFFZONE = 28;

/**
 * Fortschrittsbalken ziehen: zeigt beim Ziehen den Schritt unter dem Finger, beim Loslassen wird er angesehen.
 * Am Tablet zählt nur Ziehen am Griff, damit ein Wischer mit dem Tuch nichts verstellt.
 * Bricht das System die Berührung ab, bleibt man stehen (`beiAbbruch` zeichnet die Seite wieder her).
 * `folge`: die Schritte in der Reihenfolge des Balkens; `text(eintrag)` liefert den Satz mit umgerechneten Mengen.
 */
export function balkenZiehen(folge, { aktuell, text, beiSprung, beiAbbruch }) {
  const balken = document.getElementById('fortschritt');
  if (!balken) return;
  const n = folge.length;
  const nurGriff = !!balken.closest('.kochtafel');
  const begrenzt = (i) => Math.min(n - 1, Math.max(0, i));
  let ziel = null;
  let start = 0;
  const zeige = (e) => {
    const r = balken.getBoundingClientRect();
    const neu = nurGriff ? schrittAmGriff(aktuell(), (e.clientX - start) / r.width, n)
      : begrenzt(Math.floor(((e.clientX - r.left) / r.width) * n));
    if (nurGriff && neu === ziel) return;
    ziel = neu;
    zeigeSchritt(balken, folge, ziel, text);
  };
  const springe = () => {
    if (ziel == null) return;
    const i = ziel;
    ziel = null;
    balken.classList.remove('zieht');
    if (nurGriff && i === aktuell()) beiAbbruch(); else sicher(() => beiSprung(i));
  };
  balken.addEventListener('pointerdown', (e) => {
    if (nurGriff) {
      const r = balken.getBoundingClientRect();
      if (Math.abs(e.clientX - (r.left + (r.width * (aktuell() + 1)) / n)) > GRIFFZONE) return;
      start = e.clientX;
      ziel = aktuell();
    }
    balken.setPointerCapture(e.pointerId);
    balken.classList.add('zieht');
    if (!nurGriff) zeige(e);
  });
  balken.addEventListener('pointermove', (e) => { if (ziel != null) zeige(e); });
  balken.addEventListener('pointerup', springe);
  balken.addEventListener('pointercancel', () => {
    if (ziel == null) return;
    ziel = null;
    beiAbbruch();
  });
  balken.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    ziel = begrenzt(aktuell() + d);
    springe();
  });
}
