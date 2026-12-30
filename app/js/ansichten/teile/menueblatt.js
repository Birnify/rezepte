// Blatt „Menü": die Gänge eines Termins selbst legen (konzept-menueplan.md, Entwurf M1 bis M6). Was es zeigt, rechnet modell/menueplan.js.
// Zwei Ansichten (`umlegen`): die Gänge und, mit einem Gericht, wann es auf den Tisch kommt. Der Stand liegt flüchtig am Blatt.
// − und + zeichnen nicht neu, sondern ändern nur, was sich ändert (`zeigeAbstaende`): Rollstelle und Fokus bleiben, der Knopf bleibt unter dem Finger.
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../../kern/blatt.js';
import { neuZeichnen } from '../../kern/buehne.js';
import { sicher } from '../../kern/einstieg.js';
import { lies } from '../../adressen.js';
import { esc, kurz, tagDatum } from '../../helfer.js';
import { rezept } from '../../modell/rezepte.js';
import { entwurf, geaendert, gehtMit, ziele, lege, stelleAbstand, allesZusammen, hauptAndersherum, vorschlag, umordnungen, folgen, uebernimm, nochmal, ABSTAND_VON, ABSTAND_BIS } from '../../modell/menueplan.js';
import { foto, bogen, blattlage, pfeil, warnFlaechen } from '../../ui/bausteine.js';
import { aktionsSymbol, kreuz, pfeilLinks, haken, liste, warnung } from '../../ui/icons.js';
import { vergissRollstand } from '../../ui/rollstand.js';
import { hinweis, mitRueckgaengig, istGezeigt, schliesseMeldung, sage } from '../../ui/hinweis.js';

const SCHRITT = 5;
const NACH_DEM_TIPP = 250; // so lange nach dem letzten Tipp wird gerechnet
const RUHE = 500; // so lange nimmt, was eben unter den Finger gerückt ist, keinen Tipp an
const ZEILE = 60; // so viel verdeckt die Warnzeile unten vom Rollbereich
const AUFGEHEN = 'Das geht nicht ganz auf';
const BILD = 'width="48" height="48"';

/** „3 Gänge, 19:00 bis 20:30", bei einem Gang „Alles zusammen um 19:00". */
export const menueAngabe = ({ gaenge }) => (gaenge.length > 1 ? `${gaenge.length} Gänge, ${gaenge[0].zeit} bis ${gaenge.at(-1).zeit}` : `Alles zusammen um ${gaenge[0].zeit}`);

/** Die Zeile beim Essen auf der Planseite, je Uhrzeit eine; ohne zwei Gerichte in Gängen keine. */
export const menueZeilen = (datum, zeiten) => [...new Set(zeiten)].sort().map((zeit) => {
  const e = entwurf({ datum, zeit });
  return e ? `<button type="button" class="zeile knopfzeile menuezeile" data-aktion="menueOeffnen" data-key="${datum} ${esc(zeit)}">
      ${liste}<span class="zeile-text"><b>Menü</b><small>${menueAngabe(e)}</small></span>${pfeil}</button>` : '';
}).join('');

// ---------- Die Gänge ----------

function gerichtZeile(e, g, rid) {
  const r = rezept(rid);
  const inhalt = `${foto(r, 'zeilenbild', BILD)}<span class="zeile-text"><b>${esc(kurz(r))}</b></span>`;
  if (g.gesperrt) return `<div class="zeile gross-zeile">${inhalt}<small class="begonnen">Schon begonnen</small></div>`;
  if (!ziele(e, rid).length) return `<div class="zeile gross-zeile">${inhalt}</div>`;
  return `<button type="button" class="zeile gross-zeile knopfzeile" data-aktion="menueUmlegen" data-key="${esc(rid)}">${inhalt}<b class="klein">Umlegen</b></button>`;
}

const amRand = (abstand, richtung) => (richtung < 0 ? abstand <= ABSTAND_VON : abstand >= ABSTAND_BIS);
const minuten = (g) => `${g.abstand} Min.`;

/** Am Rand bleibt der Knopf erreichbar (`aria-disabled`): So verliert er den Fokus nicht. */
const abstandKnopf = (g, n, richtung) => `<button type="button" class="rund" data-aktion="menueAbstand" data-key="${n} ${richtung}"`
  + ` aria-label="Abstand vor dem ${esc(g.name)}, ${SCHRITT} Minuten ${richtung < 0 ? 'weniger' : 'mehr'}" aria-disabled="${amRand(g.abstand, richtung)}">${richtung < 0 ? '−' : '+'}</button>`;

function abstandZeile(g, n) {
  const zahl = `<b data-abstand="${n}">${minuten(g)}</b>`;
  return `<div class="gangabstand" role="group" aria-label="Abstand vor dem ${esc(g.name)}"><span class="neben">dazwischen</span>`
    + `${g.gesperrt ? zahl : abstandKnopf(g, n, -1) + zahl + abstandKnopf(g, n, 1)}</div>`;
}

const gang = (e, g, i) => `${i ? abstandZeile(g, i + 1) : ''}<section class="menuegang">
    <h3><span>${esc(g.name || 'Alles zusammen')}</span><span data-gangzeit="${i + 1}">${g.zeit}</span></h3>
    <div class="karte">${g.ids.map((rid) => gerichtZeile(e, g, rid)).join('')}</div></section>`;

/** Wann man anfängt und was nicht aufgeht. Solange nicht gerechnet ist, steht hier nie das Ergebnis eines früheren Stands. */
export function folgenHtml(f) {
  if (!f) return '<p class="neben" aria-hidden="true">Beginn wird berechnet …</p>';
  const { anfang, hinweise } = f;
  return `${anfang ? `<p><b>${esc(anfang.text)}</b>${anfang.unter ? ` <small>${esc(anfang.unter)}</small>` : ''}</p>` : ''}`
    + `${hinweise.length ? warnFlaechen([{ text: AUFGEHEN, grund: hinweise.map((x) => x.satz) }], {}) : ''}`;
}

/** Was nach dem Rechnen vorgelesen wird: nur Hinweise, die vorher nicht dastanden, ohne Grund; '' ohne Änderung. */
export function ansage(vorher, hinweise) {
  const neu = hinweise.filter((x) => !vorher.some((y) => y.text === x.text)).map((x) => x.text);
  if (neu.length) return `${AUFGEHEN}. ${neu.join(' ')}`;
  return vorher.length && !hinweise.length ? 'Jetzt geht alles auf.' : '';
}

/** Die Warnzeile über dem Hauptknopf, solange der Block mit den Hinweisen nicht im Bild ist (`zeigeWarnung`). */
const warnzeile = `<button type="button" id="menuewarnung" class="menuewarnung" data-aktion="menueHinweise" hidden>${warnung}<b>${AUFGEHEN}</b>${aktionsSymbol('runter', true)}</button>`;

const UMORDNEN = {
  gleichzeitig: ['menueHaupt', 'Hauptgerichte gleichzeitig'], nacheinander: ['menueHaupt', 'Hauptgerichte nacheinander'],
  zusammen: ['menueZusammen', 'Alles zusammen'], vorschlag: ['menueVorschlag', 'Vorschlag wiederherstellen']
};
/** Was alles auf einmal ändert, nur Knöpfe, die etwas ändern. */
function nebenHtml(e) {
  return umordnungen(e).map(({ art }) => UMORDNEN[art]).map(([aktion, text]) => `<button type="button" class="umriss" data-aktion="${aktion}">${text}</button>`).join('');
}
/** Im wieder geöffneten Blatt: Was dasteht, ist noch nicht übernommen; so kommt man zum Stand des Plans. */
const wiederdaZeile = `<div class="wiederda"><span>Noch nicht übernommen</span><button type="button" class="umriss" data-aktion="menueVerwerfen">Verwerfen</button></div>`;
const hauptText = (e) => (geaendert(e) ? 'Änderungen übernehmen' : 'Fertig');

const gaengeSeite = ({ entwurf: e, folgen: f, wiederda }) => bogen('Menü', `<div class="sicherkopf"><div class="spalte"><h2>Menü</h2><small>${tagDatum(e.datum)} · Essen um ${esc(e.zeit)}</small></div>
      <button type="button" class="rund" data-aktion="blattZu" aria-label="Schließen">${kreuz}</button></div>
    ${blattlage}<div class="sicherinhalt">${wiederda && geaendert(e) ? wiederdaZeile : ''}${e.gaenge.map((g, i) => gang(e, g, i)).join('')}
      <div id="menuefolgen" tabindex="-1">${folgenHtml(f)}</div>
      <div id="menueneben" class="terminneben">${nebenHtml(e)}</div></div>
    <div class="sicherfuss stapel">${warnzeile}<button type="button" class="umriss haupt" data-aktion="menueFertig">${hauptText(e)}</button></div>`, 'sicherblatt menueblatt');

// ---------- Ein Gericht umlegen ----------

const zielZeile = ({ art, gang: n, jetzt, ids, text }) => `<button type="button" class="zeile knopfzeile${art === 'mit' ? ' gross-zeile' : ''}" data-aktion="menueZiel" data-key="${art} ${n}"${jetzt ? ' aria-current="true"' : ''}>
      ${art === 'mit' ? `<span class="zeilenbild fotostreifen" aria-hidden="true">${ids.slice(0, 3).map((rid) => foto(rezept(rid), '', BILD)).join('')}</span>` : ''}
      <span class="zeile-text">${esc(text)}${jetzt ? '<small>so ist es jetzt</small>' : ''}</span>${jetzt ? `<span class="box an" aria-hidden="true">${haken}</span>` : ''}</button>`;

const zielGruppe = (titel, alle) => (alle.length ? `<section class="menuegang"><h3>${titel}</h3><div class="karte">${alle.map(zielZeile).join('')}</div></section>` : '');

function umlegenSeite({ entwurf: e, umlegen: rid }) {
  const name = kurz(rezept(rid));
  const alle = ziele(e, rid);
  const { satz } = gehtMit(e, rid);
  return bogen(name, `<div class="sicherkopf"><button type="button" class="rund" data-aktion="menueZurueck" aria-label="Zurück: Menü">${pfeilLinks}</button>
      <div class="spalte"><h2>${esc(name)}</h2><small>Wann kommt es auf den Tisch?</small></div></div>
    ${blattlage}<div class="sicherinhalt">${satz ? `<p>${esc(satz)}</p>` : ''}
      ${zielGruppe('Zusammen mit', alle.filter((x) => x.art === 'mit'))}
      ${zielGruppe('Als eigener Gang', alle.filter((x) => x.art !== 'mit'))}</div>`, 'sicherblatt menueblatt');
}

/** Das Blatt, wenn es gerade offen ist; sonst nichts. */
export function menueBlatt() {
  const blatt = offenesBlatt();
  if (blatt?.art !== 'menue') return '';
  return blatt.umlegen ? umlegenSeite(blatt) : gaengeSeite(blatt);
}

// ---------- Handeln ----------

/** Nach einem Wechsel träfe der zweite Tipp eines Doppeltipps, was jetzt an derselben Stelle steht. */
function ruhe(...orte) {
  for (const el of orte.map((ort) => document.querySelector(ort))) if (el) el.dataset.ruht = Date.now() + RUHE;
}

let uhr = null;
/** Nach dem letzten Tipp rechnen und nur diesen Bereich zeichnen. Ein neuer Entwurf (`setze`) wirft das alte Ergebnis weg. */
function rechne(blatt) {
  clearTimeout(uhr);
  uhr = setTimeout(() => sicher(() => {
    if (offenesBlatt() !== blatt) return;
    blatt.folgen = folgen(blatt.entwurf);
    zeigeFolgen(blatt);
  }, { still: true }), NACH_DEM_TIPP);
}
function setze(blatt, neu) {
  if (neu === blatt.entwurf) return;
  Object.assign(blatt, { entwurf: neu, folgen: null });
  rechne(blatt);
}

/** Der Platz wird in dieser Ansicht nie kleiner: Sonst rutschte, wenn ganz unten gerollt ist, beim Rechnen alles unter dem Finger weg. */
function zeigeFolgen(blatt) {
  const el = document.getElementById('menuefolgen');
  if (!el) return;
  el.style.minHeight = `${el.offsetHeight}px`;
  el.innerHTML = folgenHtml(blatt.folgen);
  zeigeWarnung();
  sageHinweise(blatt);
}

/** Ist gerechnet: sagen, was sich an den Hinweisen geändert hat. */
function sageHinweise(blatt) {
  if (!blatt.folgen) return;
  const text = ansage(blatt.gesagt, blatt.folgen.hinweise);
  blatt.gesagt = blatt.folgen.hinweise;
  if (text) sage(text);
}

/** Der Block liegt unter dem Rand oder unter der Warnzeile. Sie liegt über dem Rollbereich und schiebt nichts; was sie eben verdeckt hat, trifft kein Tipp. */
function zeigeWarnung() {
  const zeile = document.getElementById('menuewarnung');
  if (!zeile) return;
  const block = document.querySelector('#menuefolgen .planwarnung');
  const verborgen = !!block && block.getBoundingClientRect().top > document.querySelector('.menueblatt .sicherinhalt').getBoundingClientRect().bottom - ZEILE;
  if (zeile.hidden === !verborgen) return;
  if (verborgen) zeile.dataset.ruht = Date.now() + RUHE;
  zeile.hidden = !verborgen;
}
window.addEventListener('resize', zeigeWarnung);

/** Nach − und +: Zahl, Uhrzeiten, Sperren am Rand, Knöpfe. */
function zeigeAbstaende(blatt) {
  const e = blatt.entwurf;
  const blattEl = document.querySelector('.menueblatt');
  e.gaenge.forEach((g, i) => {
    blattEl.querySelector(`[data-gangzeit="${i + 1}"]`).textContent = g.zeit;
    if (!i) return;
    blattEl.querySelector(`[data-abstand="${i + 1}"]`).textContent = minuten(g);
    for (const richtung of [-1, 1]) blattEl.querySelector(`[data-key="${i + 1} ${richtung}"]`)?.setAttribute('aria-disabled', amRand(g.abstand, richtung));
  });
  const neben = document.getElementById('menueneben');
  const html = nebenHtml(e);
  neben.style.minHeight = `${neben.offsetHeight}px`;
  if (neben.innerHTML !== html) neben.innerHTML = html;
  blattEl.querySelector('[data-aktion="menueFertig"]').textContent = hauptText(e);
  zeigeFolgen(blatt);
}

let verworfen = null; // { um, entwurf }: die Meldung „Menü nicht geändert" und was sie anbietet
/** Der verworfene Entwurf, solange die Meldung ihn anbietet. */
const angebot = () => (verworfen && istGezeigt(verworfen.um) ? verworfen.entwurf : null);

/**
 * `rolle`, `ziel`, `zumKnopf`: wohin das nächste Zeichnen rollt (null: bleiben), wessen Zeile den Fokus bekommt und ob ihn der andere Knopf unter den
 * Gängen bekommt (siehe `menueZeichnen`); `gesagt`: die Hinweise, die schon vorgelesen sind; `wiederda`: ein verworfener Entwurf, wieder geöffnet.
 */
function oeffne(e, wiederda = false) {
  // Das Angebot gehört zum vorigen Öffnen.
  if (angebot()) schliesseMeldung();
  verworfen = null;
  const blatt = {
    art: 'menue', entwurf: e, wiederda, folgen: null, umlegen: null, menueRolle: 0, rolle: null, ziel: null, zumKnopf: false, gesagt: [],
    zurueck: () => (blatt.umlegen ? zumMenue(blatt) : false),
    // `weiter`: Ein Tipp auf den läutenden Timer führt vielleicht in den Kochmodus; das Angebot geht dorthin mit.
    verlassen: ({ weiter }) => {
      if (!geaendert(blatt.entwurf)) return;
      const um = hinweis('Menü nicht geändert', { knopf: 'Doch übernehmen', nurHier: !weiter, tun: () => { uebernehmen(blatt.entwurf); neuZeichnen(); } });
      verworfen = um == null ? null : { um, entwurf: blatt.entwurf };
    }
  };
  oeffneBlatt(blatt);
  vergissRollstand('menueblatt');
  rechne(blatt);
}

function zumMenue(blatt) {
  Object.assign(blatt, { ziel: blatt.umlegen, umlegen: null, rolle: blatt.menueRolle });
  ruhe('#blatt');
  return true;
}

function uebernehmen(e) {
  const ergebnis = uebernimm(e);
  if (ergebnis) {
    schliesseBlatt();
    mitRueckgaengig(['Menü geändert', ergebnis.mengen].filter(Boolean).join(' · '), ergebnis.rueckgaengig);
    return;
  }
  // Noch einmal öffnen legt keinen zweiten Verlaufseintrag an. Nur die Planseite zeigt das Blatt.
  const frisch = lies(location.hash).seite === 'plan' && entwurf(e);
  if (frisch) oeffne(frisch); else schliesseBlatt();
  hinweis('Der Termin hat sich inzwischen geändert.');
}

/** Alles auf einmal ändern; liefert true zum Neuzeichnen. */
function ordne(wie) {
  const blatt = offenesBlatt();
  setze(blatt, wie(blatt.entwurf));
  blatt.zumKnopf = true;
  ruhe('#blatt');
  sage(menueAngabe(blatt.entwurf));
  return true;
}

const werMit = (mit) => (mit.length ? `, mit ${mit.map((rid) => kurz(rezept(rid))).join(', ')}` : '');

export const menueAktionen = {
  menueOeffnen: (el) => {
    const [datum, zeit] = el.dataset.key.split(' ');
    const e = entwurf({ datum, zeit });
    if (!e) return true;
    // Aus Versehen geschlossen: Solange die Meldung das Verworfene anbietet, steht es wieder da.
    const alt = angebot();
    const wieder = alt?.datum === datum && alt.zeit === zeit && nochmal(alt);
    oeffne(wieder || e, !!wieder);
    ruhe('#blatt');
    return true;
  },
  menueUmlegen: (el) => {
    const blatt = offenesBlatt();
    Object.assign(blatt, { umlegen: el.dataset.key, menueRolle: document.querySelector('.menueblatt .sicherinhalt').scrollTop, rolle: 0 });
    ruhe('#blatt');
    return true;
  },
  menueZurueck: () => zumMenue(offenesBlatt()),
  menueZiel: (el) => {
    const blatt = offenesBlatt();
    const rid = blatt.umlegen;
    if (el.getAttribute('aria-current')) return zumMenue(blatt);
    const [art, n] = el.dataset.key.split(' ');
    const { entwurf: neu, mit, gang: jetzt } = lege(blatt.entwurf, rid, { art, gang: Number(n) });
    setze(blatt, neu);
    sage(`${kurz(rezept(rid))}, ${neu.gaenge.length > 1 ? `jetzt im ${jetzt}. Gang` : 'jetzt alles zusammen'}${werMit(mit)}`);
    return zumMenue(blatt);
  },
  menueAbstand: (el) => {
    const blatt = offenesBlatt();
    const [n, richtung] = el.dataset.key.split(' ').map(Number);
    if (el.getAttribute('aria-disabled') === 'true') return false;
    setze(blatt, stelleAbstand(blatt.entwurf, n, richtung * SCHRITT));
    zeigeAbstaende(blatt);
    const g = blatt.entwurf.gaenge[n - 1];
    sage(`${g.abstand} Minuten, ${g.name} um ${g.zeit}`);
    return false;
  },
  menueHinweise: () => {
    const block = document.getElementById('menuefolgen');
    block.focus({ preventScroll: true });
    block.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    return false;
  },
  menueVerwerfen: () => ordne((e) => entwurf(e) ?? e),
  menueHaupt: () => ordne(hauptAndersherum),
  menueZusammen: () => ordne(allesZusammen),
  menueVorschlag: () => ordne(vorschlag),
  menueFertig: () => {
    const { entwurf: e } = offenesBlatt();
    if (geaendert(e)) uebernehmen(e); else schliesseBlatt();
    // Unter dem Knopf liegen jetzt „Kochen" und die Reiter.
    if (!offenesBlatt()) ruhe('#ansicht', '.unterzone');
    return true;
  }
};

/** Nach dem Zeichnen: rollen, wohin es soll, der umgelegten Zeile oder dem anderen Knopf den Fokus geben, die Warnzeile zeigen. */
export function menueZeichnen() {
  const blatt = offenesBlatt();
  const inhalt = blatt?.art === 'menue' && document.querySelector('.menueblatt .sicherinhalt');
  if (!inhalt) return;
  if (blatt.rolle != null) inhalt.scrollTop = blatt.rolle;
  const zeile = blatt.ziel ? inhalt.querySelector(`[data-key="${CSS.escape(blatt.ziel)}"]`)
    : blatt.zumKnopf && (inhalt.querySelector('#menueneben button') ?? inhalt.querySelector('[data-aktion="menueUmlegen"]'));
  Object.assign(blatt, { rolle: null, ziel: null, zumKnopf: false });
  if (zeile) {
    zeile.focus({ preventScroll: true });
    zeile.scrollIntoView({ block: 'nearest' });
  }
  if (blatt.umlegen) return;
  inhalt.addEventListener('scroll', zeigeWarnung, { passive: true });
  zeigeWarnung();
  sageHinweise(blatt);
}
