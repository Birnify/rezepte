// Kochmodus: ein Schritt je Bildschirm.
import { speichern } from '../kern/zustand.js';
import { offenesBlatt, oeffneBlatt } from '../kern/blatt.js';
import { neuZeichnen } from '../kern/buehne.js';
import { ersetze, zurueck, verlasse } from '../kern/router.js';
import { esc, fett, minutenText, dauer, anzahl, kurz } from '../helfer.js';
import { rezept, faktor } from '../modell/rezepte.js';
import { kochAuswahl, kochStand, listenText, blaettere, zurGemerktenStelle, fertigGekocht, restzeit } from '../modell/kochen.js';
import * as timer from '../dienste/timer.js';
import { kreuz, liste as listeSymbol, uhr } from '../ui/icons.js';
import { punkt, zutatZeile, mengenHinweis, bogen } from '../ui/bausteine.js';
import { schliessen, zumStart, elternSeite } from './teile/schliessen.js';
import { nichtsZuTun } from './teile/erledigt.js';
import { hinweis } from '../ui/hinweis.js';
import { wachhalten, wachBeenden, passeSchriftAn, balkenZiehen } from './teile/kochanzeige.js';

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
  if (!merke) return '';
  const fremd = merke.rid !== rid && rezept(merke.rid);
  const wohin = `${fremd ? `${esc(kurz(fremd))}, ` : ''}Schritt ${merke.i + 1}`;
  return `<button type="button" class="rueckzeile" data-aktion="zurStelle">Wieder zu ${wohin}</button>`;
}

function fortschritt(i, n) {
  const balken = `<div style="width:${Math.round(((i + 1) / n) * 100)}%"></div>`;
  return `<div class="fortschritt" id="fortschritt" role="slider" tabindex="0" aria-label="Schritt" `
    + `aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${i + 1}">${balken}</div>`;
}

/** Richtwert: auf 5 Minuten gerundet, dazu die Uhrzeit, zu der alles fertig wäre. */
function restZeile(heutige, i) {
  const rest = Math.max(5, Math.round(restzeit(heutige, i) / 5) * 5);
  const fertigUm = new Date(Date.now() + rest * 60000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return `<p class="restzeit"><span>noch ca. ${dauer(rest)}</span><span>fertig gegen ${fertigUm}</span></p>`;
}

/** „solange: …" nur für einen früheren Schritt desselben Durchgangs, dessen Timer noch läuft. */
function bezugEtikett(r, schritt, heutige) {
  if (schritt.waehrend == null || schritt.waehrend >= schritt.nr) return '';
  const bezug = heutige.find((x) => x.nr === schritt.waehrend && timer.laeuftNoch(r.id, x.nr));
  return bezug ? `<p class="etikett">solange: ${esc(bezug.b.name)}</p>` : '';
}

function satzFlaeche(schritt) {
  const zusatz = schritt.hinweis ? `<p class="kochhinweis" lang="de">${esc(schritt.hinweis)}</p>` : '';
  return `<div id="satzflaeche" class="satzflaeche"><p id="satz" lang="de">${fett(schritt.text)}</p>${zusatz}</div>`;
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
          ${mengenHinweis(r, faktor(r))}
          ${satzFlaeche(schritt)}
          ${timerKnopf(schritt, timer.laeuft(r.id, schritt.nr))}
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
  speichern();
  if (abschluss.anzahl || abschluss.ausDemPlan) {
    const text = abschluss.ausDemPlan ? 'Gekocht · aus dem Plan genommen' : `${anzahl(abschluss.anzahl, 'Teil', 'Teile')} erledigt`;
    hinweis(text, {
      knopf: 'Rückgängig',
      dauer: 5000,
      tun: () => { abschluss.rueckgaengig(); speichern(); neuZeichnen(); }
    });
  }
  if (von) verlasse(von); else zurueck(eltern);
}

function aktionen({ r, bausteine, eltern, heutige, s }) {
  const schritt = heutige[s.i];
  const laeuft = timer.laeuft(r.id, schritt.nr);
  return {
    zutaten: () => { oeffneBlatt({ art: 'zutaten' }); return true; },
    timer: () => {
      if (laeuft) timer.beenden(`${r.id}:${schritt.nr}`); else timer.starten(r, schritt, listenText(bausteine));
      return true;
    },
    voriger: () => { blaettere(s, Math.max(0, s.i - 1)); return true; },
    weiter: () => {
      if (s.i === heutige.length - 1) { fertig(r, bausteine, eltern, s.von); return false; }
      blaettere(s, s.i + 1);
      return true;
    },
    zurStelle: () => {
      const ziel = zurGemerktenStelle(s);
      if (ziel.rid === r.id && ziel.liste === listenText(bausteine)) return true;
      ersetze(`#/kochen/${ziel.rid}/${ziel.liste}`);
      return false;
    }
  };
}

function nachZeichnen(heutige, s) {
  passeSchriftAn();
  document.fonts?.ready.then(passeSchriftAn);
  balkenZiehen(heutige, () => s.i, (i) => {
    blaettere(s, i);
    neuZeichnen();
  }, neuZeichnen);
}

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
    if (!genannt) return { html: '', danach: () => ersetze(`#/kochen/${r.id}/${listenText(bausteine)}`) };
    const eltern = s.von || elternSeite(r, bausteine);
    return {
      html: seite(r, s.von ? zumStart(s.von) : schliessen(eltern), heutige, s),
      leiste: leiste(s.i === 0, s.i === heutige.length - 1),
      blatt: zutatenBlatt(heutige[s.i].b, faktor(r)),
      aktionen: aktionen({ r, bausteine, eltern, heutige, s }),
      danach: () => nachZeichnen(heutige, s)
    };
  },
  verlassen: wachBeenden
};
