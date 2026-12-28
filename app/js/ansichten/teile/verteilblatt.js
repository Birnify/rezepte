// Blatt „Auf Tage verteilen": mehrere Gerichte ohne Termin in einem Zug auf verschiedene Tage legen. Was es zeigt, sagt modell/verteilen.js.
// Ein Tipp zeichnet nicht neu, sondern ändert nur, was sich ändert (`zeige`): Tagesreihe und Liste behalten so ihre Rollstelle.
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../../kern/blatt.js';
import { esc, tagKurz, tageAbHeute, alsDatum, wochentag } from '../../helfer.js';
import { zuSchnell } from '../../modell/plan.js';
import { setzeTermine, zuordnungVon, ordneZu, legeAuf, ziehTage, termineText, vergebenAn, verteilBild } from '../../modell/verteilen.js';
import { STANDARD_ZEIT } from '../../modell/stand.js';
import { tagArtOhne, tagArtText } from '../../modell/tagesplan.js';
import { foto, warnFlaechen, bogen, blattlage, tagZeichen, tagLegende } from '../../ui/bausteine.js';
import { kreuz } from '../../ui/icons.js';
import { vergissRollstand } from '../../ui/rollstand.js';
import { ziehbar } from '../../ui/ziehen.js';
import { bitteUmDauerspeicher } from '../../dienste/dauerspeicher.js';
import { ladeGeplanteFotos } from '../../dienste/fotos.js';
import { hinweis, mitRueckgaengig, schliesseMeldung } from '../../ui/hinweis.js';
import { WOCHEN, MONATE, tagWort } from './terminblatt.js';

const TITEL = 'Auf Tage verteilen';

/** `ids`: die Gerichte ohne Termin, in der Reihenfolge der Planseite. Das erste ist aktiv, keines hat einen Tag. */
export function oeffneVerteilen(ids) {
  oeffneBlatt({ art: 'verteilen', ids, tage: {}, aktiv: ids[0], zeit: STANDARD_ZEIT, zuletzt: null });
  vergissRollstand('reihe', 'bogen');
}

const reihenName = (bild) => `Tag für ${bild.aktivName}`;

/** Ein Tag der Reihe: schwarz = Tag des aktiven Gerichts, Rahmen = hier an ein anderes vergeben; `name` für den Bildschirmleser. */
function zelle(blatt, art, iso, i) {
  const andere = vergebenAn(blatt, iso);
  return {
    an: blatt.tage[blatt.aktiv] === iso,
    vergeben: andere.length > 0,
    name: [i ? '' : 'Heute', tagKurz(iso), tagArtText(art(iso)), andere.length && `vergeben an ${andere.join(', ')}`].filter(Boolean).join(', ')
  };
}

/** Punkt und Ring zeigen den Plan ohne die Gerichte dieses Blatts. */
const zeichenArt = (blatt) => tagArtOhne(new Set(blatt.ids));

function tagesReihe(blatt, bild) {
  const art = zeichenArt(blatt);
  const zellen = tageAbHeute(WOCHEN * 7).map((iso, i) => {
    const { an, vergeben, name } = zelle(blatt, art, iso, i);
    return `<div class="terminzelle"><span class="monat">${!i || alsDatum(iso).getDate() === 1 ? MONATE[alsDatum(iso).getMonth()] : ''}</span>`
      + `<button type="button" class="tag${vergeben ? ' vergeben' : ''}" data-aktion="verteilTag" data-key="${iso}" aria-pressed="${an}" aria-label="${esc(name)}">`
      + `<span class="klein">${i ? wochentag(iso) : 'Heute'}</span><b>${tagWort(iso)}</b>${tagZeichen(art(iso))}</button></div>`;
  });
  return `<div class="tagreihe" role="group" aria-label="${esc(reihenName(bild))}">${zellen.join('')}</div>`
    + tagLegende('<span><i class="vergebenzeichen"></i>Hier vergeben</span>');
}

/** Die erste Warnung des Gerichts, weitere nur als Satz. */
const warnHtml = ({ warnung, mehr }) => (warnung ? `${warnFlaechen([warnung], {})}${mehr ? `<p class="neben">${esc(mehr)}</p>` : ''}` : '');

const gerichtZeile = (x) => `<div class="verteilgericht">`
  + `<button type="button" class="karte zeile gross-zeile knopfzeile verteilzeile" data-aktion="verteilGericht" data-key="${esc(x.id)}" aria-pressed="${x.aktiv}" aria-label="${esc(x.ansage)}">`
  + `${foto(x.r, 'zeilenbild', 'width="48" height="48" draggable="false"')}<span class="zeile-text"><b class="mitpunkten">${esc(x.name)}</b><small>${esc(x.unter)}</small></span></button>`
  + `<div class="verteilwarnung">${warnHtml(x)}</div></div>`;

/**
 * Nach einem Tipp nur das Geänderte: Marken der Tage, Zeilen, Warnungen, Hauptaktion. Die Elemente bleiben dieselben, damit weder die
 * Tagesreihe noch das Blatt an den Anfang springt und der Fokus bleibt, wo er ist. `ansage`: der Satz für den Bildschirmleser;
 * `rollen`: die aktive Zeile ins Bild holen.
 */
function zeige({ ansage = '', rollen = true } = {}) {
  const blatt = offenesBlatt();
  const bogenEl = document.querySelector('.verteilblatt');
  if (blatt?.art !== 'verteilen' || !bogenEl) return;
  const bild = verteilBild(blatt);
  const art = zeichenArt(blatt);
  const reihe = bogenEl.querySelector('.tagreihe');
  reihe.setAttribute('aria-label', reihenName(bild));
  reihe.querySelectorAll('button.tag').forEach((el, i) => {
    const { an, vergeben, name } = zelle(blatt, art, el.dataset.key, i);
    el.setAttribute('aria-pressed', an);
    el.classList.toggle('vergeben', vergeben);
    el.setAttribute('aria-label', name);
  });
  const knoepfe = [...bogenEl.querySelectorAll('.verteilzeile')];
  bild.zeilen.forEach((x, i) => {
    const knopf = knoepfe[i];
    knopf.setAttribute('aria-pressed', x.aktiv);
    knopf.setAttribute('aria-label', x.ansage);
    knopf.querySelector('small').textContent = x.unter;
    knopf.nextElementSibling.innerHTML = warnHtml(x);
  });
  bogenEl.querySelector('#verteilhinweis').hidden = !bild.gewarnt;
  bogenEl.querySelector('[data-aktion="verteilSetzen"]').textContent = bild.haupt;
  if (ansage) {
    const status = bogenEl.querySelector('#verteilstatus');
    status.textContent = '';
    status.textContent = ansage;
  }
  if (!rollen) return;
  // Unter dem stehenden Kopf wäre die Zeile verdeckt: Das Blatt rollt bis unter ihn.
  const kopf = bogenEl.querySelector('.verteilkopf');
  bogenEl.style.scrollPaddingTop = getComputedStyle(kopf).position === 'sticky' ? `${kopf.offsetHeight + 8}px` : '';
  knoepfe[bild.zeilen.findIndex((x) => x.aktiv)]?.parentElement.scrollIntoView({ block: 'nearest' });
}

/** Das Blatt, wenn gerade verteilt wird; sonst nichts. */
export function verteilBlatt() {
  const blatt = offenesBlatt();
  if (blatt?.art !== 'verteilen') return '';
  const bild = verteilBild(blatt);
  return bogen(TITEL, `<div class="verteilkopf"><div class="blattkopf"><h2>${TITEL}</h2><button type="button" class="rund" data-aktion="blattZu" aria-label="Schließen">${kreuz}</button></div>
      ${blattlage}
      <p class="neben">Tag antippen oder Gericht halten und ziehen.</p>
      ${tagesReihe(blatt, bild)}</div>
    <p class="nur-vorlesen" role="status" id="verteilstatus"></p>
    <div id="verteilliste">${bild.zeilen.map(gerichtZeile).join('')}</div>
    <p class="neben" id="verteilhinweis"${bild.gewarnt ? '' : ' hidden'}>Setzen geht trotzdem. Der Plan zeigt die Warnungen dann auch.</p>
    <div class="karte"><label class="zeile uhrzeit"><span class="zeile-text">Essen um</span><input type="time" data-eingabe="verteilZeit" value="${esc(blatt.zeit)}"></label></div>
    <button type="button" class="umriss haupt" data-aktion="verteilSetzen">${esc(bild.haupt)}</button>`, 'bogen verteilblatt');
}

/**
 * Nach dem Zeichnen: Jede Gerichtszeile lässt sich halten und auf einen Tag ziehen (Tagesfeld oder Tagesreihe des Blatts). Zugeordnet
 * wird genau das gezogene Gericht; gesetzt wird wie beim Tippen erst mit der Hauptaktion.
 */
export function verteilZiehen() {
  document.querySelectorAll('.verteilblatt .verteilzeile').forEach((zeile) => {
    const rid = zeile.dataset.key;
    const offen = () => { const blatt = offenesBlatt(); return blatt?.art === 'verteilen' && blatt.ids.includes(rid) ? blatt : null; };
    ziehbar(zeile, {
      ziele: '.verteilblatt .tagreihe button.tag',
      aufnehmen: () => {
        const blatt = offen();
        const x = blatt && verteilBild(blatt).zeilen.find((y) => y.id === rid);
        return x ? { foto: foto(x.r, 'zeilenbild', 'width="40" height="40" draggable="false"'), name: x.name, tage: ziehTage(blatt.ids), eigen: x.datum } : null;
      },
      ablegen: (tag) => {
        const blatt = offen();
        const neu = blatt && legeAuf(blatt, rid, tag);
        if (!neu) return;
        Object.assign(blatt, { tage: neu.tage, aktiv: neu.aktiv, zuletzt: null });
        if (blatt.gemahnt) { blatt.gemahnt = false; schliesseMeldung(); }
        zeige({ ansage: neu.ansage });
      }
    });
  });
}

/** Keine dieser Aktionen zeichnet neu, außer dem Setzen: siehe `zeige`. */
export const verteilAktionen = {
  verteilTag: (el) => {
    const blatt = offenesBlatt();
    const datum = el.dataset.key;
    // Der zweite Tipp eines Doppeltipps träfe schon das nächste Gericht.
    if (blatt.zuletzt?.datum === datum && zuSchnell(blatt.zuletzt.um)) return false;
    const { tage, aktiv, ansage } = ordneZu(blatt, datum);
    blatt.zuletzt = tage[blatt.aktiv] === datum ? { datum, um: Date.now() } : null;
    Object.assign(blatt, { tage, aktiv });
    // „Noch kein Tag gewählt.“ stimmt jetzt nicht mehr.
    if (blatt.gemahnt) { blatt.gemahnt = false; schliesseMeldung(); }
    zeige({ ansage });
    return false;
  },
  verteilGericht: (el) => {
    // Der Doppeltipp-Schutz gilt dem Gericht davor, nicht diesem.
    Object.assign(offenesBlatt(), { aktiv: el.dataset.key, zuletzt: null });
    zeige();
    return false;
  },
  verteilSetzen: () => {
    const blatt = offenesBlatt();
    const zuordnung = zuordnungVon(blatt);
    if (!zuordnung.length) { blatt.gemahnt = true; hinweis('Noch kein Tag gewählt.'); return false; }
    const ergebnis = setzeTermine(zuordnung, blatt.zeit);
    bitteUmDauerspeicher();
    ladeGeplanteFotos();
    schliesseBlatt();
    mitRueckgaengig(termineText(zuordnung, ergebnis), ergebnis.rueckgaengig);
    return true;
  }
};

export const verteilEingaben = {
  verteilZeit: (el) => {
    const blatt = offenesBlatt();
    if (blatt?.art !== 'verteilen') return;
    blatt.zeit = el.value;
    zeige({ rollen: false });
  }
};
