// Kochmodus: ein Schritt je Bildschirm.
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../kern/blatt.js';
import { neuZeichnen } from '../kern/buehne.js';
import { ersetze, zurueck, verlasse, nameVon } from '../kern/router.js';
import { adresse } from '../adressen.js';
import { esc, fett, minutenText, anzahl } from '../helfer.js';
import { rezept, faktor } from '../modell/rezepte.js';
import { kochAuswahl, kochStand, listenText, blaettere, zurGemerktenStelle, schrittText } from '../modell/kochen.js';
import { zutatenImSchritt } from '../modell/schrittzutaten.js';
import { fertigGekocht, abschlussText } from '../modell/abschluss.js';
import { laeuft as timerLaeuft, bezugSchritt, timerId } from '../modell/timer.js';
import * as timer from './teile/timer.js';
import { kreuz, liste as listeSymbol, uhr } from '../ui/icons.js';
import { punkt, zutatZeile, bogen, pfeil } from '../ui/bausteine.js';
import { herkunftName } from '../ui/leisten.js';
import { lage, beiLagewechsel } from '../ui/lage.js';
import { schliessen, zumStart, elternSeite } from './teile/schliessen.js';
import { nichtsZuTun } from './teile/erledigt.js';
import { mitRueckgaengig } from '../ui/hinweis.js';
import { wachhalten, wachBeenden, passeSchriftAn, balkenZiehen } from './teile/kochanzeige.js';
import { fortschritt, restAngabe, rueckText, umgerechnetZeile } from './teile/kochteile.js';
import { kochTafel } from './teile/kochtafel.js';
import { ablageBlatt, ablageAktionen, ablageBlattOffen, vergissOrdnung } from './teile/kochablage.js';

const zutatenOffen = () => offenesBlatt()?.art === 'zutaten';

const nichtsOffen = (r, naechster) => ({
  html: `<div class="kochkopf">${schliessen(elternSeite(r, []))}</div><div class="seite">${nichtsZuTun(r, naechster)}</div>`
});

function kochKopf(kreuzKnopf, b) {
  return `<div class="kochkopf">${kreuzKnopf}<button type="button" class="rund" data-aktion="zutaten" `
    + `aria-label="Zutaten für ${esc(b.name)}" aria-expanded="${zutatenOffen()}">${listeSymbol}</button></div>`;
}

/** Nach dem Sprung zu einem Timer: ein Tipp führt an die verlassene Stelle. */
function rueckZeile(rid, merke) {
  return merke ? `<button type="button" class="rueckzeile" data-aktion="zurStelle">${rueckText(rid, merke)}</button>` : '';
}

function restZeile(heutige, i) {
  const { noch, fertig: ende } = restAngabe(heutige, i);
  return `<p class="restzeit"><span>${noch}</span><span>${ende}</span></p>`;
}

/** „solange: …" nur für einen früheren Schritt desselben Durchgangs, dessen Timer noch läuft. */
function bezugEtikett(r, schritt, heutige) {
  const bezug = bezugSchritt(r, schritt, heutige);
  return bezug ? `<p class="etikett">solange: ${esc(bezug.b.name)}</p>` : '';
}

function satzFlaeche(r, schritt) {
  const zusatz = schritt.hinweis ? `<p class="kochhinweis" lang="de">${esc(schritt.hinweis)}</p>` : '';
  return `<div id="satzflaeche" class="satzflaeche"><p id="satz" lang="de">${fett(schrittText(r, schritt))}</p>${zusatz}</div>`;
}

/** Die Zutaten des Schritts mit Mengen; wird es eng, klappt `passeSchriftAn` sie zu einer Zeile ein (Klasse `zu`). */
function satzZutaten(r, schritt) {
  const zutaten = zutatenImSchritt(schritt, schritt.b, faktor(r));
  if (!zutaten.length) return '';
  const zeilen = zutaten.map((x) => `<p><b>${esc(x.text)}</b><span>${esc(x.name)}</span></p>`).join('');
  return `<div class="satzzutaten" id="satzzutaten">${zeilen}`
    + `<button type="button" data-aktion="zutaten"><span>${anzahl(zutaten.length, 'Zutat', 'Zutaten')}</span>${pfeil}</button></div>`;
}

function timerKnopf(schritt, laeuft) {
  if (!schritt.timer) return '';
  const text = laeuft ? 'Timer beenden' : `Timer ${minutenText(schritt.timer)} Min.`;
  return `<button type="button" class="timerknopf" data-aktion="timer">${uhr}${text}</button>`;
}

function zutatenBlatt(b, f) {
  if (!zutatenOffen()) return '';
  return bogen(`Zutaten für ${b.name}`, `<div class="kartenkopf"><h2>${esc(b.name)}</h2>`
    + `<button type="button" class="rund" data-aktion="blattZu" aria-label="Zutaten schließen">${kreuz}</button></div>
          ${b.zutaten.map((x) => zutatZeile(x, f)).join('')}`, 'zutatenblatt');
}

function seite(r, kreuzKnopf, heutige, s) {
  const { i } = s;
  const schritt = heutige[i];
  const b = schritt.b;
  const n = heutige.length;
  return `<div class="kochmodus">
        ${kochKopf(kreuzKnopf, b)}
        <div class="kochinhalt">
          <div class="titelzeile">${punkt(b, 56)}<div class="spalte"><b class="kochname" id="kochname">${esc(b.name)}</b>`
    + `<span id="kochzahl">Schritt ${i + 1} von ${n}</span></div></div>
          ${rueckZeile(r.id, s.merke)}
          ${fortschritt(i, n)}
          ${restZeile(heutige, i)}
          ${bezugEtikett(r, schritt, heutige)}
          ${umgerechnetZeile(r, 'neben')}
          ${satzFlaeche(r, schritt)}
          ${satzZutaten(r, schritt)}
          ${timerKnopf(schritt, timerLaeuft(r.id, schritt.nr))}
        </div>
      </div>`;
}

const leiste = (erster, letzter) => ({
  art: 'schritte',
  aktionen: [
    { text: 'Zurück', symbol: 'zurueck', aktion: 'voriger', aus: erster },
    { text: letzter ? 'Fertig' : 'Weiter', symbol: letzter ? 'fertig' : 'weiter', aktion: 'weiter', haupt: true }
  ]
});

/** Abschluss: abhaken, zurück zum Startort, mit „Rückgängig". */
function fertig(r, bausteine, eltern, von) {
  const abschluss = fertigGekocht(r, bausteine);
  const text = abschlussText(abschluss);
  if (text) mitRueckgaengig(text, abschluss.rueckgaengig);
  if (von) verlasse(von); else zurueck(eltern);
}

function aktionen({ r, bausteine, eltern, heutige, s }) {
  const schritt = heutige[s.i];
  const laeuft = timerLaeuft(r.id, schritt.nr);
  // Ein Blatt der Ablage lässt das Blättern zu und schließt sich dabei; seinen Verlaufseintrag zuerst abräumen.
  const blaettern = (i) => { schliesseBlatt(); blaettere(r, bausteine, i); return true; };
  return {
    ...ablageAktionen(r, schritt, bausteine),
    kochZu: () => { schliesseBlatt(() => { if (s.von) verlasse(s.von); else zurueck(eltern); }); return false; },
    zutaten: () => { oeffneBlatt({ art: 'zutaten' }); return true; },
    timer: () => {
      if (laeuft) timer.beenden(timerId(r.id, schritt.nr)); else timer.starten(r, schritt, listenText(bausteine));
      return true;
    },
    voriger: () => blaettern(Math.max(0, s.i - 1)),
    weiter: () => {
      if (s.i === heutige.length - 1) { schliesseBlatt(() => fertig(r, bausteine, eltern, s.von)); return false; }
      return blaettern(s.i + 1);
    },
    zurStelle: () => {
      const ziel = zurGemerktenStelle(r, bausteine);
      const hier = ziel.rid === r.id && ziel.liste === listenText(bausteine);
      schliesseBlatt(() => { if (hier) neuZeichnen(); else ersetze(adresse.kochen(ziel.rid, ziel.liste)); });
      return false;
    }
  };
}

function nachZeichnen(r, bausteine, heutige, s) {
  passeSchriftAn();
  document.fonts?.ready.then(passeSchriftAn);
  balkenZiehen(heutige, {
    aktuell: () => s.i,
    text: (schritt) => schrittText(r, schritt),
    beiSprung: (i) => {
      schliesseBlatt();
      blaettere(r, bausteine, i);
      neuZeichnen();
    },
    beiAbbruch: neuZeichnen
  });
}

// Beim Drehen ändert sich der Aufbau; Schritt und Timer stehen im Modell und bleiben.
beiLagewechsel(() => {
  if (!document.querySelector('.kochmodus, .kochtafel')) return;
  if (ablageBlattOffen()) schliesseBlatt();
  neuZeichnen();
});

export const kochen = {
  vollbild: true,
  takt: true,
  titel: () => 'Kochen',
  zeichne(id, liste) {
    const r = rezept(id);
    const { bausteine, genannt, naechster } = kochAuswahl(r, liste);
    const { heutige, s } = kochStand(r, bausteine);
    wachhalten();
    if (!heutige.length) return nichtsOffen(r, naechster);
    // Die Bausteine gehören in die Adresse: Tageswechsel oder Abhaken ändern dann nicht, was gekocht wird.
    if (!genannt) return { html: '', danach: () => ersetze(adresse.kochen(r.id, listenText(bausteine))) };
    const eltern = s.von || elternSeite(r, bausteine);
    const wo = lage();
    const aufbau = wo === 'telefon' ? {
      html: seite(r, s.von ? zumStart(s.von) : schliessen(eltern), heutige, s),
      leiste: leiste(s.i === 0, s.i === heutige.length - 1),
      blatt: zutatenBlatt(heutige[s.i].b, faktor(r))
    } : {
      html: kochTafel({ r, heutige, s, ziel: s.von ? nameVon(s.von) : herkunftName(eltern), quer: wo === 'quer' }),
      blatt: ablageBlatt(r, heutige[s.i])
    };
    return {
      ...aufbau,
      aktionen: aktionen({ r, bausteine, eltern, heutige, s }),
      danach: () => nachZeichnen(r, bausteine, heutige, s)
    };
  },
  verlassen() {
    wachBeenden();
    vergissOrdnung();
  }
};
