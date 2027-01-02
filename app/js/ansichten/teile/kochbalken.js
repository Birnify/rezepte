// Der Fortschrittsbalken im Kochmodus: am Griff ziehen, um einen anderen Schritt anzusehen.
import { sicher } from '../../kern/einstieg.js';
import { fett } from '../../helfer.js';
import { schrittAmGriff } from '../../modell/rangfolge.js';
import { balkenAnteil, sachPunkt } from './kochteile.js';
import { passeSchriftAn } from './kochanzeige.js';

/** Balken, Zähler, Foto, Name und Satz auf den Schritt `ziel` stellen, ohne neu zu zeichnen. */
function zeigeSchritt(balken, folge, ziel, { text, gericht, sache }) {
  // Hinweis, Wechselblock, Timerknopf, Restzeit und Ablage gehören zum alten Schritt.
  balken.closest('.kochmodus, .kochtafel').classList.add('schrittvorschau');
  balken.firstElementChild.style.setProperty('--p', balkenAnteil(ziel + 1, folge.length));
  const kurz = `${ziel + 1} von ${folge.length}`;
  const zahl = document.getElementById('kochzahl');
  const [lang, knapp] = zahl.children; // am Telefon zwei Fassungen, am Tablet nur Text
  (lang || zahl).textContent = `Schritt ${kurz}`;
  if (knapp) knapp.textContent = kurz;
  const name = document.getElementById('kochname');
  const kopf = name.closest('.kochkopf, .tafelkopf');
  const seine = sache(folge[ziel]);
  if (name.textContent !== seine.name) kopf.querySelector('.punkt, .pausenpunkt').outerHTML = sachPunkt(seine, folge[ziel].b, 56);
  name.textContent = seine.name;
  const band = kopf.querySelector('.bandfoto');
  if (band && !seine.bild) band.remove();
  else if (band && band.getAttribute('src') !== seine.bild) {
    band.style.setProperty('--foto', seine.bildfarbe ?? '');
    band.src = seine.bild;
  }
  const seins = gericht(folge[ziel]);
  for (const el of kopf.querySelectorAll('.kopfgericht, .bandgericht')) el.textContent = seins;
  kopf.querySelector('.bandgericht')?.toggleAttribute('hidden', seins === seine.name);
  document.getElementById('satz').innerHTML = fett(text(folge[ziel]));
  passeSchriftAn();
}

/** Mitte des Griffs und die Strecke, die er zurücklegen kann. Am Telefon bleibt er ganz innerhalb der Schiene. */
function griff(balken) {
  const schiene = balken.getBoundingClientRect();
  const { right } = balken.firstElementChild.getBoundingClientRect();
  return balken.closest('.kochtafel') ? { mitte: right, weg: schiene.width, zone: 28 } : { mitte: right - 16, weg: schiene.width - 32, zone: 24 };
}

/**
 * Zeigt beim Ziehen den Schritt unter dem Finger, beim Loslassen wird er angesehen. Es zählt nur Ziehen am Griff: Ein Tipp
 * auf die Schiene oder ein Wischer mit dem Tuch verstellt nichts.
 * Bricht das System die Berührung ab, bleibt man stehen (`beiAbbruch` zeichnet die Seite wieder her).
 * `folge`: die Schritte in der Reihenfolge des Balkens; `text(eintrag)` liefert den Satz mit umgerechneten Mengen, `gericht(eintrag)` im
 * Menü den Namen seines Gerichts, `sache(eintrag)`, worum es geht (modell/sache.js).
 */
export function balkenZiehen(folge, { aktuell, beiSprung, beiAbbruch, ...angaben }) {
  const balken = document.getElementById('fortschritt');
  if (!balken) return;
  const n = folge.length;
  let ziel = null;
  let start = 0;
  let weg = 1;
  const springe = () => {
    if (ziel == null) return;
    const i = ziel;
    ziel = null;
    balken.classList.remove('zieht');
    if (i === aktuell()) beiAbbruch(); else sicher(() => beiSprung(i));
  };
  balken.addEventListener('pointerdown', (e) => {
    const g = griff(balken);
    if (Math.abs(e.clientX - g.mitte) > g.zone) return;
    ({ weg } = g);
    start = e.clientX;
    ziel = aktuell();
    balken.setPointerCapture(e.pointerId);
    balken.classList.add('zieht');
  });
  balken.addEventListener('pointermove', (e) => {
    if (ziel == null) return;
    const neu = schrittAmGriff(aktuell(), (e.clientX - start) / weg, n);
    if (neu === ziel) return;
    ziel = neu;
    zeigeSchritt(balken, folge, ziel, angaben);
  });
  balken.addEventListener('pointerup', springe);
  balken.addEventListener('pointercancel', () => {
    if (ziel == null) return;
    ziel = null;
    beiAbbruch();
  });
  balken.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    ziel = Math.min(n - 1, Math.max(0, aktuell() + d));
    springe();
  });
}
