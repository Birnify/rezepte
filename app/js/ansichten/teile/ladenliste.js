// „Im Laden" (V-D12 bis V-D18, V-D29): abstreichen, eine Sekunde stehen lassen, dann in den Wagen rücken. Die Regeln stehen in modell/laden.js.
import { esc, anzahl } from '../../helfer.js';
import { neuZeichnen } from '../../kern/buehne.js';
import { sicher } from '../../kern/einstieg.js';
import { ladenBild, nachbarVon, tippeAn, wirdRuecken, zaehlText } from '../../modell/laden.js';
import { zutatZeile, pfeil } from '../../ui/bausteine.js';
import { zuHause } from '../../ui/icons.js';
import { sage } from '../../ui/hinweis.js';
import { wachhinweis } from './tonhinweis.js';

const BLEIBT = 1000; // so lange steht eine angetippte Zeile noch an ihrem Platz
const BEWEGUNG = 250;
const SPERRE = 500; // nach der Bewegung

let halt = null; // siehe modell/laden.js
let uhr = null;
let gezeichnet = null; // was zuletzt zu sehen war
let ruhtBis = 0;
let ansage = '';
let bewegung = null; // für das nächste Zeichnen: { lagen: Map(Kennung → oberer Rand), bleibt: Set der Schlüssel, fokus }
let gerueckt = null; // dasselbe, wenn eben gerückt wurde

const zeile = (x) => zutatZeile({ ...x, knopf: { aktion: 'imWagen', key: x.key, an: x.drin } });
const karte = (zeilen) => `<div class="karte">${zeilen.map(zeile).join('')}</div>`;

/** { kopf (Zeile unter dem Titel), html } */
export function ladenListe(bild) {
  gezeichnet = ladenBild(bild, halt);
  const { abteilungen, wagen, gesamt, vorrat } = gezeichnet;
  const leer = !gesamt ? 'Nichts zu kaufen.' : abteilungen.length ? '' : 'Alles im Wagen.';
  const pruefen = vorrat ? `<div class="karte"><button type="button" class="zeile gross-zeile knopfzeile" data-aktion="zuHause">${zuHause}`
    + `<span class="zeile-text"><b>Zu Hause prüfen</b><small>${anzahl(vorrat, 'Zutat', 'Zutaten')} aus dem Vorrat</small></span>${pfeil}</button></div>` : '';
  return {
    kopf: `${zaehlText(gezeichnet)} im Wagen`,
    html: `<div class="laden">
        <div class="ladenoben">${leer ? `<div class="karte"><p class="leer"><b>${leer}</b></p></div>` : ''}${pruefen}
          ${gesamt && !wagen.length ? `<div class="ladenhinweis"><p>Antippen streicht durch.</p>${wachhinweis()}</div>` : ''}</div>
        <div class="ladenliste" data-ruht="${ruhtBis}">${abteilungen.map((a) => `<section><h2 data-abteilung="${esc(a.name)}">${esc(a.name)}</h2>${karte(a.zeilen)}</section>`).join('')}</div>
        ${wagen.length ? `<section class="ladenwagen" data-ruht="${ruhtBis}"><div class="abschnitt"><h2>Im Wagen</h2><small>Antippen holt zurück</small></div>${karte(wagen)}</section>` : ''}
      </div>`
  };
}

const zeilenElemente = () => [...document.querySelectorAll('.laden [data-aktion="imWagen"]')];
const kennung = (el) => el.dataset.key ?? `h2:${el.dataset.abteilung}`;
const oben = (el) => el.getBoundingClientRect().top;

/** Die Sekunde ist um: Alles Angetippte rückt auf einmal. Weiter oben fällt etwas weg, also wird die Stelle im Bild gehalten. */
function ruecke() {
  uhr = null;
  if (!halt) return;
  if (wirdRuecken(gezeichnet)) {
    const alle = [...zeilenElemente(), ...document.querySelectorAll('.laden [data-abteilung]')];
    const { key } = document.activeElement?.dataset ?? {};
    bewegung = {
      lagen: new Map(alle.map((el) => [kennung(el), oben(el)])),
      bleibt: new Set(zeilenElemente().filter((el) => nachbarVon(gezeichnet, el.dataset.key) === el.dataset.key).map((el) => el.dataset.key)),
      fokus: key ? nachbarVon(gezeichnet, key) : null
    };
    ruhtBis = Date.now() + BEWEGUNG + SPERRE;
  }
  halt = null;
  neuZeichnen();
}

/** Was bleibt, gleitet an seinen neuen Platz; was die Gruppe wechselt, erscheint dort. */
function bewege({ lagen, bleibt }) {
  const zeilen = zeilenElemente();
  const anker = zeilen.find((el) => bleibt.has(el.dataset.key) && lagen.get(el.dataset.key) >= 0);
  if (!gezeichnet.abteilungen.length) window.scrollTo(0, 0); // fertig: „Alles im Wagen." steht oben
  else if (anker) window.scrollBy(0, oben(anker) - lagen.get(anker.dataset.key));
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const liste = document.querySelector('.laden');
  liste.classList.add('rueckt');
  setTimeout(() => liste.classList.remove('rueckt'), BEWEGUNG);
  for (const el of [...zeilen, ...liste.querySelectorAll('[data-abteilung]')]) {
    const weg = lagen.get(kennung(el)) - oben(el);
    const fest = el.dataset.key ? bleibt.has(el.dataset.key) : lagen.has(kennung(el));
    if (!fest) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: BEWEGUNG });
    else if (Math.abs(weg) > 0.5) el.animate([{ transform: `translateY(${weg}px)` }, { transform: 'none' }], { duration: BEWEGUNG, easing: 'ease-out' });
  }
}

/** Ein Tipp auf eine Zeile von `liste`. Solange weiter getippt wird, rückt nichts. */
export function streiche(liste, key) {
  const getan = tippeAn(liste, key, halt);
  if (!getan) return true;
  ({ halt, ansage } = getan);
  clearTimeout(uhr);
  uhr = setTimeout(() => sicher(ruecke, { still: true }), BLEIBT);
  return true;
}

/** Nach dem Zeichnen: erst bewegen, dann ansagen. */
export function nachDemLaden() {
  gerueckt = bewegung;
  bewegung = null;
  if (gerueckt) bewege(gerueckt);
  if (ansage) sage(ansage);
  ansage = '';
}

/** Rückt die Zeile mit dem Fokus weg, bekommt ihn die an ihrer Stelle, in einer leeren Gruppe „Zu Hause prüfen" oder die Überschrift. */
export function ladenFokus(vorher) {
  if (!gerueckt || vorher?.aktion !== 'imWagen') return null;
  const ziel = gerueckt.fokus && document.querySelector(`[data-aktion="imWagen"][data-key="${CSS.escape(gerueckt.fokus)}"]`);
  const titel = document.querySelector('#ansicht h1');
  titel.tabIndex = -1;
  return ziel || document.querySelector('[data-aktion="zuHause"]') || titel;
}

/** Seite oder Ansicht gewechselt: Beim nächsten Mal steht jede Zeile, wo sie hingehört. */
export function beendeLaden() {
  clearTimeout(uhr);
  halt = null;
  bewegung = null;
  ruhtBis = 0;
}
