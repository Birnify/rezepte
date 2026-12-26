// Kochmodus: ein Schritt je Bildschirm. Was zu zeigen ist, sagt `kochBild`; jede Handlung ist eine Funktion der Kochfolge.
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../kern/blatt.js';
import { neuZeichnen } from '../kern/buehne.js';
import { ersetze, zurueck, verlasse, nameVon } from '../kern/router.js';
import { adresse } from '../adressen.js';
import { rezept } from '../modell/rezepte.js';
import { kochAuswahl, listenText, schrittText, zurGemerktenStelle } from '../modell/kochen.js';
import * as folge from '../modell/kochfolge.js';
import { stelleStill, raeumeQuittierte } from '../modell/timer.js';
import { fertigGekocht, abschlussText } from '../modell/abschluss.js';
import { tonFreigeben } from '../dienste/ton.js';
import { herkunftName } from '../ui/leisten.js';
import { lage, beiLagewechsel } from '../ui/lage.js';
import { mitRueckgaengig } from '../ui/hinweis.js';
import { merkeRollstand, stelleRollstandHer, vergissRollstand } from '../ui/rollstand.js';
import * as timer from './teile/timer.js';
import { schliessen, zumStart, elternSeite } from './teile/schliessen.js';
import { nichtsZuTun } from './teile/erledigt.js';
import { wachhalten, wachBeenden, passeSchriftAn, balkenZiehen } from './teile/kochanzeige.js';
import { stelle, zeigeRest } from './teile/kochteile.js';
import { kochTelefon } from './teile/kochtelefon.js';
import { kochTafel } from './teile/kochtafel.js';
import { ablageBlatt } from './teile/kochablage.js';
import { kochBlatt } from './teile/kochblatt.js';
import { merkeKennung, vergissKennung, wennFrei } from './teile/tippsperre.js';

let offen = null; // was gerade gekocht wird: { r, bausteine }
let resttakt = null;

const nichtsOffen = (r, naechster) => ({
  html: `<div class="kochkopf">${schliessen(elternSeite(r, []))}</div><div class="seite">${nichtsZuTun(r, naechster)}</div>`
});

/** Abschluss: abhaken, zurück zum Startort, mit „Rückgängig". */
function fertig(r, bausteine, eltern, von) {
  const abschluss = fertigGekocht(r, bausteine);
  const text = abschlussText(abschluss);
  if (text) mitRueckgaengig(text, abschluss.rueckgaengig);
  if (von) verlasse(von); else zurueck(eltern);
}

/** Die Handlung hinter dem rechten Knopf, nach `haupt.art`; „Fertig" verlässt den Kochmodus. */
const HAUPT = { starten: folge.weiter, weiter: folge.weiter, wieder: folge.zurAktuellen, schonWeiter: folge.schonWeiter };
/** Die hellen Nebenaktionen, nach `art`. */
const NEBEN = {
  zuruecknehmen: folge.timerZuruecknehmen,
  laenger: folge.laenger,
  timerBeenden: folge.timerBeenden,
  jetztMachen: folge.jetztMachen
};
const MIT_SCHRITT = ['timerBeenden', 'jetztMachen'];

function aktionen({ r, bausteine, eltern, bild }) {
  // Ein offenes Blatt schließt sich bei jeder Handlung; seinen Verlaufseintrag zuerst abräumen.
  const tue = (handlung, ...werte) => { schliesseBlatt(); handlung(r, bausteine, ...werte); return true; };
  const oeffne = (blatt) => { oeffneBlatt(blatt); return true; };
  return {
    kochZu: () => { schliesseBlatt(() => { if (bild.von) verlasse(bild.von); else zurueck(eltern); }); return false; },
    voriger: wennFrei(() => tue(folge.zurueckBlaettern)),
    kochHaupt: wennFrei(() => {
      tonFreigeben();
      if (bild.haupt.art !== 'fertig') return tue(HAUPT[bild.haupt.art]);
      schliesseBlatt(() => fertig(r, bausteine, eltern, bild.von));
      return false;
    }),
    kochNeben: wennFrei((ziel) => {
      const art = ziel.dataset.key;
      return MIT_SCHRITT.includes(art) ? tue(NEBEN[art], bild.karte.nr) : tue(NEBEN[art]);
    }),
    timerStart: wennFrei(() => { tonFreigeben(); return tue(folge.starteSchrittTimer, bild.karte.nr); }),
    timerEnde: wennFrei(() => tue(folge.timerBeenden, bild.karte.nr)),
    tonAus: wennFrei((ziel) => { stelleStill(ziel.dataset.key); return true; }),
    timerSprung: wennFrei((ziel) => {
      const id = ziel.dataset.key;
      schliesseBlatt(() => timer.springe(id));
      return false;
    }),
    timerBlatt: wennFrei(() => oeffne({ art: 'timer' })),
    alleZutaten: () => oeffne({ art: 'zutaten' }),
    folgeBlatt: (ziel) => {
      const reiter = ziel.dataset.key;
      if (offenesBlatt()?.reiter !== reiter) vergissRollstand('kochblatt');
      return oeffne({ art: 'folge', reiter });
    },
    schrittAnsehen: (ziel) => {
      const nr = ziel.dataset.key;
      return nr === 'pause' ? tue(folge.zurAktuellen) : tue(folge.ansehen, Number(nr));
    },
    zurStelle: wennFrei(() => {
      const ziel = zurGemerktenStelle(r, bausteine);
      const hier = ziel.rid === r.id && ziel.liste === listenText(bausteine);
      schliesseBlatt(() => { if (hier) neuZeichnen(); else ersetze(adresse.kochen(ziel.rid, ziel.liste)); });
      return false;
    })
  };
}

function nachZeichnen(r, bausteine, bild) {
  stelleRollstandHer();
  passeSchriftAn();
  document.fonts?.ready.then(passeSchriftAn);
  balkenZiehen(bild.folge, {
    aktuell: () => stelle(bild),
    text: ({ schritt }) => schrittText(r, schritt),
    beiSprung: (i) => {
      schliesseBlatt();
      folge.ansehen(r, bausteine, bild.folge[i].nr);
      neuZeichnen();
    },
    beiAbbruch: neuZeichnen
  });
}

const amTablet = () => !!document.querySelector('.kochtafel');

// Beim Drehen ändert sich der Aufbau; Schritt und Timer stehen im Modell und bleiben.
beiLagewechsel(() => {
  if (!document.querySelector('.kochmodus, .kochtafel')) return;
  schliesseBlatt();
  neuZeichnen();
});
// Läuft ein Timer ab, darf am Tablet kein Blatt davor liegen.
timer.beiAblauf(() => { if (amTablet()) schliesseBlatt(); });

function frischeRest() {
  const bild = offen && folge.kochBild(offen.r, offen.bausteine);
  if (bild) zeigeRest(bild.rest);
}

export const kochen = {
  vollbild: true,
  takt: true,
  titel: () => 'Kochen',
  betreten(id, liste) {
    const r = rezept(id);
    const { bausteine, genannt } = kochAuswahl(r, liste);
    if (genannt) folge.beginneFolge(r, bausteine);
    clearInterval(resttakt);
    resttakt = setInterval(frischeRest, 30000);
  },
  zeichne(id, liste) {
    merkeRollstand();
    const r = rezept(id);
    const { bausteine, genannt, naechster } = kochAuswahl(r, liste);
    const bild = folge.kochBild(r, bausteine);
    offen = bild && { r, bausteine };
    wachhalten();
    if (!bild) return nichtsOffen(r, naechster);
    // Die Bausteine gehören in die Adresse: Tageswechsel oder Abhaken ändern dann nicht, was gekocht wird.
    if (!genannt) return { html: '', danach: () => ersetze(adresse.kochen(r.id, listenText(bausteine))) };
    merkeKennung(`${r.id}/${listenText(bausteine)}|${bild.kennung}`);
    const eltern = bild.von || elternSeite(r, bausteine);
    const wo = lage();
    const telefon = wo === 'telefon';
    return {
      html: telefon ? kochTelefon(r, bild, bild.von ? zumStart(bild.von) : schliessen(eltern))
        : kochTafel(r, bild, { ziel: bild.von ? nameVon(bild.von) : herkunftName(eltern), quer: wo === 'quer' }),
      blatt: kochBlatt(r, bild, telefon) || (telefon ? '' : ablageBlatt(r, bild)),
      aktionen: aktionen({ r, bausteine, eltern, bild }),
      danach: () => nachZeichnen(r, bausteine, bild)
    };
  },
  verlassen() {
    offen = null;
    raeumeQuittierte();
    clearInterval(resttakt);
    wachBeenden();
    vergissKennung();
  }
};
