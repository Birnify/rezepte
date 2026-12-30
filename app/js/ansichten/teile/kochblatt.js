// Blätter über dem Kochmodus: Zutaten und Ablauf (Telefon und Tablet).
import { offenesBlatt } from '../../kern/blatt.js';
import { esc, anzahl } from '../../helfer.js';
import { faktor } from '../../modell/rezepte.js';
import { zutatAngabe } from '../../modell/beugung.js';
import { punkt, zutatZeile, bogen, pfeil } from '../../ui/bausteine.js';
import { kreuz, uhr } from '../../ui/icons.js';
import { mitUhr, zeit, ofenFlaeche } from './kochteile.js';

const REITER = [['zutaten', 'Zutaten'], ['ablauf', 'Ablauf']];
const schliesser = '<button type="button" class="rund" data-aktion="blattZu" aria-label="Schließen">' + `${kreuz}</button>`;

/** Ein Schritt der Folge; ein Tipp zeigt ihn nur an. `text` ersetzt den Satz. */
function ablaufZeile(e, { text = e.satz, rechts = '', fest = false } = {}) {
  const inhalt = `${punkt(e.b, 36)}<span class="ablaufworte"><small>${esc(e.b.name)}${e.gericht ? ` · ${esc(e.gericht)}` : ''}${e.amOfen ? ' · wartet auf den Ofen' : ''}</small><span class="zweizeilig" lang="de">${esc(text)}</span></span>${rechts}`;
  return fest ? `<div class="ablaufzeile">${inhalt}</div>`
    : `<button type="button" class="ablaufzeile" data-aktion="schrittAnsehen" data-key="${esc(e.key)}">${inhalt}${pfeil}</button>`;
}

const gruppe = (titel, rechts, zeilen, klasse = '') => (zeilen.length ? `<div class="ablaufkopf"><h2>${titel}</h2><span>${rechts}</span></div>
    <div class="karte ${klasse}">${zeilen.join('')}</div>` : '');

function jetztGruppe({ aktuell, gesamt, ablauf, pause }) {
  if (ablauf.jetzt) return gruppe(`Jetzt · Schritt ${ablauf.jetzt.nummer} von ${gesamt}`, '', [ablaufZeile(ablauf.jetzt, { fest: aktuell })]);
  if (ablauf.gang) return gruppe('Jetzt', '', [ablaufZeile(ablauf.gang, { fest: aktuell })]);
  const text = pause ? mitUhr(esc(pause.satz.replaceAll('**', '')), pause.uhrBis) : 'Pause';
  const inhalt = `<span class="pausenpunkt">${uhr}</span><span class="ablaufworte"><span>${text}</span></span>`;
  return gruppe('Jetzt · Pause', '', [aktuell ? `<div class="ablaufzeile">${inhalt}</div>`
    : `<button type="button" class="ablaufzeile" data-aktion="schrittAnsehen" data-key="pause">${inhalt}${pfeil}</button>`]);
}

function ablaufListe(bild) {
  const { wartet, kommt, erledigt } = bild.ablauf;
  const schritte = (liste) => anzahl(liste.length, 'Schritt', 'Schritte');
  return jetztGruppe(bild)
    + gruppe('Wartet', '', wartet.map((e) => ablaufZeile(e, {
      text: `${e.timer.zustand}${e.timer.ohneUm ? ' · dürfte um sein' : e.timer.ohne ? ' · ohne Timer' : e.timer.abgelaufen ? ' · abgelaufen' : ''}`, rechts: e.timer.ohne ? '' : zeit(e.timer, 'ablaufzeit')
    })))
    + gruppe('Kommt noch', schritte(kommt), kommt.map((e) => ablaufZeile(e)))
    + gruppe('Erledigt', schritte(erledigt), erledigt.map((e) => ablaufZeile(e)), 'getan');
}

function zutatenListe(r, b) {
  return `<div class="karte"><div class="titelzeile karten-titel">${punkt(b)}<h2>${esc(b.name)}</h2></div>`
    + `${b.zutaten.map((x) => zutatZeile(zutatAngabe(x, faktor(r)))).join('')}</div>`;
}

/** Zutaten und Ablauf mit Umschalter. In der Pause gelten die Zutaten des Teils, der als Nächstes kommt. */
function folgeBlatt(r, bild, reiter) {
  const { b } = bild.karte ?? bild.pause;
  // Zum Servieren gehören keine Zutaten.
  const ohneZutaten = bild.art === 'gang';
  const offen = ohneZutaten ? 'ablauf' : reiter;
  const knoepfe = REITER.map(([art, name]) => `<button type="button" data-aktion="folgeBlatt" data-key="${art}" aria-pressed="${art === offen}">${name}</button>`);
  return bogen(offen === 'ablauf' ? 'Ablauf' : 'Zutaten', `<div class="kochblattkopf">${ohneZutaten ? '<h2>Ablauf</h2>' : `<div class="umschalter">${knoepfe.join('')}</div>`}${schliesser}</div>${offen === 'ablauf' ? ofenFlaeche(bild.ablauf.ofen) : ''}
    <div class="kochblattliste">${offen === 'ablauf' ? ablaufListe(bild) : zutatenListe(r, b)}</div>`, 'kochblatt');
}

/** Das gerade offene Blatt. */
export function kochBlatt(r, bild) {
  const { art, reiter } = offenesBlatt() || {};
  return art === 'folge' ? folgeBlatt(r, bild, reiter) : '';
}
