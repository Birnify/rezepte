// Kochmodus: ein Schritt je Bildschirm. Was zu zeigen ist, sagt `kochBild`; jede Handlung ist eine Funktion der Kochfolge.
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../kern/blatt.js';
import { neuZeichnen, sobaldGezeichnetWird } from '../kern/buehne.js';
import { ersetze, zurueck, verlasse, nameVon } from '../kern/router.js';
import { adresse } from '../adressen.js';
import { kurz } from '../helfer.js';
import { rezept, gerichtVon } from '../modell/rezepte.js';
import { kochAuswahl, oeffneVorgang, schrittText, zurGemerktenStelle, zielNachFertig } from '../modell/kochen.js';
import { schrittSache } from '../modell/sache.js';
import { planEintrag } from '../modell/plan.js';
import { vorgang } from '../modell/vorgang.js';
import * as folge from '../modell/kochfolge.js';
import { erstLesen } from '../modell/gesehen.js';
import { stelleStill, stelleAlleStill, raeumeQuittierte } from '../modell/timer.js';
import { fertigGekocht } from '../modell/abschluss.js';
import { tonZeile } from '../modell/unterezeile.js';
import { tonFreigeben, tonGesperrt } from '../dienste/ton.js';
import { herkunftName } from '../ui/leisten.js';
import { lage, beiLagewechsel } from '../ui/lage.js';
import { mitRueckgaengig } from '../ui/hinweis.js';
import { merkeRollstand, stelleRollstandHer, vergissRollstand } from '../ui/rollstand.js';
import * as timer from './teile/timer.js';
import { schliessen, zumStart, elternSeite } from './teile/schliessen.js';
import { passeSchriftAn } from './teile/kochanzeige.js';
import { balkenZiehen } from './teile/kochbalken.js';
import { merkeKarte, vergissKarte, wennGelesen, beobachteKarte, rolleWeiter } from './teile/lesestand.js';
import { stelle, zeigeRest, mitSachen } from './teile/kochteile.js';
import { ladeNaechste } from './teile/fotoband.js';
import { kochTelefon } from './teile/kochtelefon.js';
import { kochTafel } from './teile/kochtafel.js';
import { ablageBlatt } from './teile/kochablage.js';
import { kochBlatt } from './teile/kochblatt.js';
import { springe, oeffneLaeuft } from './teile/laeuftgerade.js';
import { merkeKennung, vergissKennung, wennFrei, zeigeTippsperre } from './teile/tippsperre.js';
import { merkeFokuskarte, merkeTipp, vergissFokus, fokusZiel } from './teile/kochfokus.js';

let offen = null; // was gerade gekocht wird: { r, bausteine }
let resttakt = null;
let ofenlage = ''; // was die gezeigte Karte vom Ofen sagt
let tonDa = false; // steht die Ton-Zeile im Fuß?

/** Abschluss: abhaken, zurück zum Startort, mit „Rückgängig". */
function fertig(r, bausteine, eltern, von) {
  const { text, rueckgaengig } = fertigGekocht(r, bausteine);
  if (text) mitRueckgaengig(text, rueckgaengig);
  const gericht = () => (planEintrag(r) ? adresse.gericht(r.id) : adresse.rezept(r.id));
  if (von) verlasse(zielNachFertig(r, bausteine, von, r.gerichte ? eltern : gericht())); else zurueck(eltern);
}

/** Die Handlung hinter dem rechten Knopf, nach `haupt.art`; „Fertig" und „Für heute beenden" verlassen den Kochmodus. */
const HAUPT = { starten: folge.weiter, weiter: folge.weiter, wieder: folge.zurAktuellen, schonWeiter: folge.schonWeiter, schonFertig: folge.schonFertig };
/** Die Kartenaktionen, nach `art`. */
const NEBEN = {
  timerStarten: folge.starteSchrittTimer,
  ohneTimer: folge.ohneTimer,
  schonWeiter: folge.schonWeiter,
  laenger: folge.laenger,
  schonFertig: folge.schonFertig,
  timerBeenden: folge.timerBeenden,
  jetztMachen: folge.jetztMachen
};
const MIT_SCHRITT = ['schonFertig', 'timerBeenden', 'timerStarten', 'jetztMachen'];

function aktionen({ r, bausteine, eltern, bild }) {
  // Ein offenes Blatt schließt sich bei jeder Handlung; seinen Verlaufseintrag zuerst abräumen.
  const tue = (handlung, ...werte) => { schliesseBlatt(); handlung(r, bausteine, ...werte); return true; };
  const oeffne = (blatt) => { oeffneBlatt(blatt); return true; };
  return {
    kochZu: () => { schliesseBlatt(() => { if (bild.von) verlasse(bild.von); else zurueck(eltern); }); return false; },
    voriger: wennFrei(() => tue(folge.zurueckBlaettern)),
    restLesen: wennFrei(() => { rolleWeiter(); return false; }),
    kochHaupt: wennFrei(wennGelesen(() => {
      tonFreigeben();
      if (bild.haupt.art !== 'fertig') return tue(HAUPT[bild.haupt.art], ...(bild.haupt.key ? [bild.haupt.key] : []));
      schliesseBlatt(() => fertig(r, bausteine, eltern, bild.von));
      return false;
    })),
    kochNeben: wennFrei((ziel) => {
      const art = ziel.dataset.key;
      merkeTipp(ziel);
      if (art === 'timerStarten') tonFreigeben();
      // In der Pause nennt die Aktion ihren Schritt, sonst gilt sie der gezeigten Karte.
      const schritt = () => bild.neben.find((x) => x.art === art)?.key ?? bild.karte.key;
      if (art === 'fertig') return wennGelesen(() => { schliesseBlatt(() => fertig(r, bausteine, eltern, bild.von)); return false; })();
      const handle = () => (MIT_SCHRITT.includes(art) ? tue(NEBEN[art], schritt()) : tue(NEBEN[art]));
      return erstLesen(art) ? wennGelesen(handle)() : handle();
    }),
    zuruecknehmen: (ziel) => { merkeTipp(ziel); return tue(folge.zuruecknehmen); },
    // Am Tablet steht der Timer des Schritts in der Ablage und hat dort eigene Knöpfe.
    timerStart: wennFrei((ziel) => { merkeTipp(ziel); tonFreigeben(); return tue(folge.starteSchrittTimer, bild.karte.key); }),
    timerEnde: wennFrei((ziel) => { merkeTipp(ziel); return tue(folge.timerBeenden, bild.karte.key); }),
    tonAn: (ziel) => { merkeTipp(ziel); tonFreigeben(); return false; },
    // Am Telefon verstummen alle zugleich; am Tablet hat jede Karte ihr eigenes „Ton aus".
    tonAus: wennFrei((ziel) => {
      merkeTipp(ziel);
      if (ziel.dataset.key) stelleStill(ziel.dataset.key); else stelleAlleStill();
      return true;
    }),
    timerSprung: wennFrei((ziel) => {
      const id = ziel.dataset.key;
      schliesseBlatt(() => springe(id));
      return false;
    }),
    // Am Tablet liegt das Blatt mit den laufenden Timern über der Ablage, ohne den Rest zu verdecken.
    timerBlatt: wennFrei(() => (amTablet() ? oeffne({ art: 'timer' }) : oeffneLaeuft())),
    alleZutaten: () => oeffne({ art: 'zutaten' }),
    folgeBlatt: (ziel) => {
      const reiter = ziel.dataset.key;
      if (offenesBlatt()?.reiter !== reiter) vergissRollstand('kochblatt');
      return oeffne({ art: 'folge', reiter });
    },
    schrittAnsehen: (ziel) => {
      const { key } = ziel.dataset;
      return key === 'pause' ? tue(folge.zurAktuellen) : tue(folge.ansehen, key);
    },
    zurStelle: wennFrei(() => {
      const ziel = zurGemerktenStelle(r, bausteine);
      schliesseBlatt(() => { if (ziel) ersetze(adresse.kochen(ziel)); else neuZeichnen(); });
      return false;
    })
  };
}

function nachZeichnen(r, bausteine, bild) {
  stelleRollstandHer();
  passeSchriftAn();
  beobachteKarte();
  zeigeTippsperre();
  ladeNaechste(r, bild, stelle(bild));
  document.fonts?.ready.then(passeSchriftAn);
  balkenZiehen(bild.folge, {
    aktuell: () => stelle(bild),
    text: ({ schritt }) => schrittText(r, schritt),
    gericht: ({ b }) => kurz(gerichtVon(r, b)),
    sache: ({ b, schritt }) => schrittSache(r, b, schritt),
    beiSprung: (i) => {
      schliesseBlatt();
      folge.ansehen(r, bausteine, bild.folge[i].key);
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
// Läuft ein Timer ab, darf am Tablet kein Blatt über der Ablage liegen; ein modales trägt die Ablaufzeile selbst.
timer.beiAblauf(() => sobaldGezeichnetWird(() => { if (document.querySelector('.ablageblatt')) schliesseBlatt(); }));

// Die Ton-Zeile kommt und geht mit dem Ton, aber erst, wenn der Tipp durch ist: Er träfe sonst, was unter ihm nachrückt.
timer.beiTon(() => setTimeout(() => {
  if (offen && !!tonZeile(tonGesperrt()) !== tonDa && !document.querySelector('.schrittvorschau')) neuZeichnen();
}, 400));

function frischeRest() {
  const bild = offen && folge.kochBild(offen.r, offen.bausteine);
  if (!bild) return;
  zeigeRest(bild.rest);
  // Eine Frist am Ofen ist kein Timer: Die Warnung oder die Pause endet auch, ohne dass etwas läutet.
  if (bild.ofenlage !== ofenlage && !document.querySelector('.schrittvorschau')) neuZeichnen();
}

export const kochen = {
  vollbild: true,
  takt: true,
  titel: () => 'Kochen',
  betreten(id) {
    const v = vorgang(id);
    if (v) folge.beginneFolge(v.r, v.bausteine);
    clearInterval(resttakt);
    resttakt = setInterval(frischeRest, 30000);
  },
  /** `id`: der Vorgang. Bei Adressen von früher nennen `rid` und `liste`, was zu kochen ist; dann geht es zum Vorgang dafür. */
  zeichne(id, rid, liste) {
    merkeRollstand();
    const v = vorgang(id);
    const r = v ? v.r : rezept(rid);
    const { bausteine } = v || kochAuswahl(r, liste);
    const roh = folge.kochBild(r, bausteine);
    const bild = roh && mitSachen(r, roh);
    offen = v && bild && { r, bausteine };
    ofenlage = bild?.ofenlage;
    // Nichts zu kochen: Was sich vorkochen lässt, wählt man beim Bereitstellen.
    if (!bild) return { html: '', danach: () => ersetze(adresse.bereit(r.id)) };
    if (!v) return { html: '', danach: () => ersetze(adresse.kochen(oeffneVorgang(r, bausteine))) };
    const wo = lage();
    const telefon = wo === 'telefon';
    bild.ton = tonZeile(tonGesperrt(), { nurTon: !telefon });
    tonDa = !!bild.ton;
    merkeKennung(`${id}|${bild.kennung}|${tonDa}`);
    merkeKarte(bild);
    merkeFokuskarte(id, bild);
    const eltern = bild.von || elternSeite(r, bausteine);
    const seins = gerichtVon(r, (bild.karte ?? bild.pause).b); // im Menü das Gericht der Karte: Portionen und Mengen gelten je Gericht
    return {
      html: telefon ? kochTelefon(seins, bild, bild.von ? zumStart(bild.von) : schliessen(eltern))
        : kochTafel(seins, bild, { ziel: bild.von ? nameVon(bild.von) : herkunftName(eltern), quer: wo === 'quer' }),
      blatt: kochBlatt(seins, bild) || (telefon ? '' : ablageBlatt(seins, bild)),
      aktionen: aktionen({ r, bausteine, eltern, bild }),
      fokus: fokusZiel,
      danach: () => nachZeichnen(r, bausteine, bild)
    };
  },
  verlassen() {
    offen = null;
    raeumeQuittierte();
    clearInterval(resttakt);
    vergissKennung();
    vergissKarte();
    vergissFokus();
  }
};
