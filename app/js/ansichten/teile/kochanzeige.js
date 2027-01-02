// Passt den gezeichneten Kochmodus an den Platz an: messen, was die Rangfolge (modell/rangfolge.js) weichen lässt.
import { waehleRang, waehleQuer, waehleTelefon, mussEinpassen, ENGSTUFEN, SATZSTUFEN } from '../../modell/rangfolge.js';
import { istNiedrig } from '../../ui/lage.js';
import { setzeBand, BAND_TELEFON, BAND_TABLET } from './fotoband.js';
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

/**
 * Im Menü weicht zuerst das Gericht im Kopf (`ohnegericht`), ehe sonst etwas kleiner wird (konzept-verbesserung.md 1.2): Die erste
 * Aufteilung wird mit und ohne es versucht, jede weitere ohne. Liefert `passt`, das bei jeder Aufteilung so misst.
 */
function gerichtZuerst(koch, passt) {
  let mit = !!koch.querySelector('.kopfgericht');
  koch.classList.toggle('ohnegericht', !mit);
  return (wahl) => {
    if (passt(wahl)) return true;
    if (!mit) return false;
    mit = false;
    koch.classList.add('ohnegericht');
    return passt(wahl);
  };
}

function passeTelefonAn(koch, satz) {
  const karte = document.getElementById('kochkarte');
  if (koch.classList.contains('schrittvorschau')) { passeVorschauAn(karte, satz); return; }
  // Gemessen wird mit festem Fuß; der Rollstand übersteht das.
  const rolle = karte.scrollTop;
  const seitenrolle = window.scrollY;
  koch.classList.remove('seitig');
  // Zuerst weicht das Foto im Kopf: Das Band steht nur, wenn die volle Fassung der Karte daneben passt.
  const mitBand = !istNiedrig() && setzeBand(koch, BAND_TELEFON, () => {
    koch.dataset.stufe = 0;
    koch.classList.remove('ohnegericht');
    brichLangesFett(satz);
    return passtSatz(karte, satz);
  });
  // Was ohne Foto gilt, gilt auch mit: Bleibt beim einzeiligen Wechselblock noch Platz, kommt es dazu.
  const wahl = mitBand ? { stufe: 0, passt: true, seite: false } : waehleTelefon(gerichtZuerst(koch, (stufe) => {
    koch.dataset.stufe = stufe;
    brichLangesFett(satz);
    return passtSatz(karte, satz);
  }), istNiedrig(), () => karte.clientHeight);
  if (wahl.passt && wahl.stufe === 1) setzeBand(koch, BAND_TELEFON, () => passtSatz(karte, satz));
  koch.classList.toggle('seitig', wahl.seite);
  if (wahl.seite) koch.style.setProperty('--fest', `${koch.querySelector('.timerplatz')?.offsetHeight ?? 0}px`);
  karte.scrollTop = rolle;
  if (wahl.seite && window.scrollY !== seitenrolle) window.scrollTo(0, seitenrolle);
  zeigeLesestand(koch, karte, wahl);
}

/** Nach jedem Zeichnen und bei neuer Fenstergröße: Schrift, Kopf und Ablage an den Platz anpassen. */
export function passeSchriftAn() {
  const satz = document.getElementById('satz');
  if (!satz) return;
  const koch = satz.closest('.kochmodus');
  if (koch) passeTelefonAn(koch, satz);
  else {
    const flaeche = document.getElementById('satzflaeche');
    const rolle = flaeche.scrollTop;
    flaeche.classList.remove('rollt');
    const tafel = flaeche.closest('.kochtafel');
    passeTafelAn(tafel, flaeche, satz);
    flaeche.scrollTop = rolle;
    if (!tafel.classList.contains('schrittvorschau')) zeigeLesestand(tafel, flaeche, { passt: !flaeche.classList.contains('rollt'), seite: false });
  }
  beobachteGroesse(satz);
}

/** Was über das Passen entscheidet: das Fenster und die Höhen von Karte und Inhalt. */
function messeGroesse() {
  const karte = document.querySelector('#kochkarte, #satzflaeche');
  return {
    breite: window.innerWidth, niedrig: istNiedrig(), seite: !!document.querySelector('.kochmodus.seitig'),
    karte: karte.clientHeight, inhalt: karte.scrollHeight
  };
}

// Kopf, Restzeit, Timerzeile und Satz ändern sich auch ohne Zeichnen, im Takt oder mit der Schrift. Dann wird neu eingepasst.
let eingepasst = null;
let beobachtet = null;
const beiGroesse = () => {
  if (!document.getElementById('satz') || document.querySelector('.schrittvorschau')) return;
  if (mussEinpassen(eingepasst, messeGroesse())) passeSchriftAn();
};
// Im nächsten Bild, damit das Einpassen den Beobachter nicht im selben Durchgang noch einmal auslöst.
let waechter = null;

function beobachteGroesse(satz) {
  eingepasst = messeGroesse();
  if (beobachtet === satz) return;
  beobachtet = satz;
  waechter ??= new ResizeObserver(() => requestAnimationFrame(beiGroesse));
  waechter.disconnect();
  const karte = satz.closest('#kochkarte, #satzflaeche');
  [karte, ...karte.children].forEach((el) => waechter.observe(el));
}
// Am Tablet liegt auch ein offenes Blatt nach dem Fenster; dort immer.
window.addEventListener('resize', () => { if (document.querySelector('.kochtafel')) passeSchriftAn(); else beiGroesse(); });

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

/** „Noch nicht fertig · 5 Min. länger" steht über Zurück und Weiter oder, wenn es links eng wird, unten in der Ablage. */
function stelleAktion(tafel, ablage, rechts) {
  const knopf = tafel.querySelector('.verschiebbar');
  const ziel = rechts ? ablage : tafel.querySelector('.tafelfuss');
  if (!knopf || knopf.parentElement === ziel) return;
  if (rechts) ablage.append(knopf); else ziel.querySelector('.tafelpaar').before(knopf);
}

/** Rollt ein Stück der Ablage, läuft es unten aus, bis sein Ende zu sehen ist. */
function zeigeRollende(teil) {
  teil.onscroll = () => teil.classList.toggle('am-ende', teil.scrollTop + teil.clientHeight >= teil.scrollHeight - 2);
  teil.onscroll();
}

/** Rangfolge „Was immer sichtbar bleibt": hoch teilen sich Satz und Ablage den Platz, quer hat jede Spalte ihren. */
function passeTafelAn(tafel, flaeche, satz) {
  const ablage = tafel.querySelector('.ablage');
  const zutaten = tafel.querySelectorAll('.schrittzutat').length;
  const quer = tafel.classList.contains('quer');
  ablage.classList.remove('rollt');
  // Beim Ziehen am Balken bleibt der Aufbau stehen, sonst spränge der Griff.
  const vorschau = tafel.classList.contains('schrittvorschau');
  const stufen = vorschau ? [Number(tafel.dataset.eng) || 0] : ENGSTUFEN;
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
  const mitGericht = (passt) => (vorschau ? passt : gerichtZuerst(tafel, passt));
  const passtQuer = (w) => {
    satz.style.fontSize = `${w.satz}px`;
    tafel.dataset.eng = w.eng;
    if (!vorschau) stelleAktion(tafel, ablage, w.rechts);
    return passtSatz(flaeche, satz);
  };
  // Zuerst weicht das Foto im Kopf, dann erst etwas anderes oder die Größe des Satzes.
  const mitBand = !vorschau && setzeBand(tafel, BAND_TABLET, () => {
    tafel.classList.remove('ohnegericht');
    if (!quer) setze({ satz: SATZSTUFEN[0], weg: 0, zutaten });
    return passtQuer({ satz: SATZSTUFEN[0], eng: 0, rechts: false });
  });
  // Was ohne Foto gilt, gilt auch mit: Lässt es noch Platz, kommt das Foto dazu.
  const fotoDazu = () => { if (!vorschau && tafel.dataset.eng === '0') setzeBand(tafel, BAND_TABLET, () => passtSatz(flaeche, satz)); };
  if (quer) {
    if (!mitBand) {
      if (waehleQuer(mitGericht(passtQuer), stufen, !!tafel.querySelector('.verschiebbar')).passt) fotoDazu();
      else flaeche.classList.add('rollt');
    }
    if (!waehle({ saetze: [null], zutaten }, () => ablage.scrollHeight <= ablage.clientHeight + 1)) {
      ablage.classList.add('rollt');
      ablage.querySelectorAll('.schrittteil').forEach(zeigeRollende);
    }
  } else if (!mitBand) {
    const passt = mitGericht(() => passtSatz(flaeche, satz));
    if (stufen.some((eng) => { tafel.dataset.eng = eng; return waehle({ zutaten }, passt); })) fotoDazu();
    else flaeche.classList.add('rollt');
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
