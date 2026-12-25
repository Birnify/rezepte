// Kochmodus: ein Schritt je Bildschirm.
import { speichern } from '../kern/zustand.js';
import { neuZeichnen } from '../kern/buehne.js';
import { gehe } from '../kern/router.js';
import { esc, fett, minutenText, dauer } from '../helfer.js';
import { rezept, faktor } from '../modell/rezepte.js';
import { kochStand, restzeit } from '../modell/kochen.js';
import * as timer from '../dienste/timer.js';
import { kreuz, liste as listeSymbol, uhr } from '../ui/icons.js';
import { punkt, zutatZeile, mengenHinweis } from '../ui/bausteine.js';
import { band } from '../ui/leisten.js';
import { schliessen } from './teile/schliessen.js';
import { wachhalten, wachBeenden, passeSchriftAn, balkenZiehen } from './teile/kochanzeige.js';

let zutatenOffen = false;

const fertigMitAllem = (r) => ({
  html: `<div class="kochkopf">${schliessen(r)}</div><div class="seite"><p>Für heute ist alles erledigt.</p></div>`,
  leiste: band([{ text: 'Zurück', symbol: 'zurueck', href: `#/rezept/${r.id}` }])
});

function kochKopf(r, b) {
  return `<div class="kochkopf">${schliessen(r)}<button type="button" class="rund" data-aktion="zutaten" `
    + `aria-label="Zutaten für ${esc(b.name)}" aria-expanded="${zutatenOffen}">${listeSymbol}</button></div>`;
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
  if (!zutatenOffen) return '';
  return `<div class="abdeckung" data-aktion="zutaten"></div>
        <div class="zutatenblatt" role="dialog" aria-label="Zutaten für ${esc(b.name)}">
          <div class="kartenkopf"><h2>${esc(b.name)}</h2>`
    + `<button type="button" class="rund" data-aktion="zutaten" aria-label="Zutaten schließen">${kreuz}</button></div>
          ${b.zutaten.map((x) => zutatZeile(x, f)).join('')}
        </div>`;
}

function seite(r, heutige, i) {
  const schritt = heutige[i];
  const b = schritt.b;
  const n = heutige.length;
  return `<div class="kochmodus">
        ${kochKopf(r, b)}
        <div class="kochinhalt">
          <div class="titelzeile">${punkt(b, 56)}<div class="spalte"><b class="kochname" id="kochname">${esc(b.name)}</b>`
    + `<span id="kochzahl">Schritt ${i + 1} von ${n}</span></div></div>
          ${fortschritt(i, n)}
          ${restZeile(heutige, i)}
          ${bezugEtikett(r, schritt, heutige)}
          ${mengenHinweis(r, faktor(r))}
          ${satzFlaeche(schritt)}
          ${timerKnopf(schritt, timer.laeuft(r.id, schritt.nr))}
        </div>
      </div>`;
}

const leiste = (letzter) => band([
  { text: 'Zurück', symbol: 'zurueck', aktion: 'zurueck' },
  { text: letzter ? 'Fertig' : 'Weiter', symbol: letzter ? 'fertig' : 'weiter', aktion: 'weiter', haupt: true }
]);

function aktionen(r, schritt, s, letzter) {
  const laeuft = timer.laeuft(r.id, schritt.nr);
  return {
    zutaten: () => { zutatenOffen = !zutatenOffen; return true; },
    timer: () => { if (laeuft) timer.beenden(`${r.id}:${schritt.nr}`); else timer.starten(r, schritt); return true; },
    zurueck: () => {
      zutatenOffen = false;
      if (s.i === 0) { gehe(`#/bereit/${r.id}`); return false; }
      s.i -= 1; speichern(); return true;
    },
    weiter: () => {
      zutatenOffen = false;
      if (letzter) { s.i = 0; speichern(); gehe(`#/rezept/${r.id}`); return false; }
      s.i += 1; speichern(); return true;
    }
  };
}

function nachZeichnen(heutige, s) {
  passeSchriftAn();
  document.fonts?.ready.then(passeSchriftAn);
  balkenZiehen(heutige, () => s.i, (i) => {
    s.i = i;
    zutatenOffen = false;
    speichern();
    neuZeichnen();
  });
}

export const kochen = {
  vollbild: true,
  takt: true,
  zeichne(id) {
    const r = rezept(id);
    const { heutige, s } = kochStand(r);
    wachhalten();
    if (!heutige.length) return fertigMitAllem(r);
    const schritt = heutige[s.i];
    const letzter = s.i === heutige.length - 1;
    return {
      html: seite(r, heutige, s.i),
      leiste: leiste(letzter),
      blatt: zutatenBlatt(schritt.b, faktor(r)),
      aktionen: aktionen(r, schritt, s, letzter),
      danach: () => nachZeichnen(heutige, s)
    };
  },
  verlassen() {
    zutatenOffen = false;
    wachBeenden();
  }
};
