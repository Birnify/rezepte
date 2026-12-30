// Das Blatt „Läuft gerade" (Maße: entwurf-vorschau V-B14 bis V-B16, V-B40) und jeder Weg zu einem Timer oder Kochvorgang. Es
// liegt über jeder Seite, auch über Bereitstellen und Kochmodus.
import { registriereAktion, registriereBlatt, nachDemZeichnen, neuZeichnen } from '../../kern/buehne.js';
import { offenesBlatt, oeffneBlatt, schliesseBlatt, loeseBlattAb } from '../../kern/blatt.js';
import { gehe, ersetze } from '../../kern/router.js';
import { adresse, lies, istKochablauf } from '../../adressen.js';
import { esc, fett } from '../../helfer.js';
import { vorgang, gerichtAus } from '../../modell/vorgang.js';
import { findeTimer, timerOrt } from '../../modell/timer.js';
import { zeigeTimer } from '../../modell/kochfolge.js';
import { laeuftGerade, imKochen } from '../../modell/laeuftgerade.js';
import { nimmTimerWeg, verwirf, beendeEinzeln, fertigEinzeln, erledigeWartenden, verlaengereWartenden } from '../../modell/abschluss.js';
import { bogen, blattlage, punkt, foto, pfeil } from '../../ui/bausteine.js';
import { kreuz } from '../../ui/icons.js';
import { hinweis, mitRueckgaengig } from '../../ui/hinweis.js';
import { wischbar } from '../../ui/wischen.js';
import { wegwischbar } from './timerwisch.js';
import { tonhinweis, weckerSatz } from './tonhinweis.js';

const NAME = 'Läuft gerade';

/** Zwei Zeilen im Knopf; „Verwerfen · beendet 2 Timer" steht auf schmalen Geräten in einer. */
const knopf = ({ aktion, key, text, unter, haupt, klasse = '' }) => `<button type="button" class="umriss ${haupt ? 'haupt ' : ''}${klasse}" data-aktion="${aktion}" data-key="${esc(key)}">`
  + `<span>${text}</span>${unter ? ` <span${klasse ? ' class="verwirft"' : ''}>${esc(unter)}</span>` : ''}</button>`;

const AKTION = { laenger: 'laeuftLaenger', erledigt: 'laeuftErledigt', beenden: 'laeuftBeenden', abbrechen: 'laeuftBeenden', schonFertig: 'laeuftFertig', zumTeil: 'laeuftZumTeil' };

function aufgeklappt(t) {
  const text = [...t.zeichen.map((x) => `<span>${fett(x)}</span>`), t.gericht && `<span class="leise">${esc(t.gericht)}</span>`, t.wecker && `<span>${weckerSatz(t.wecker)}</span>`].filter(Boolean);
  return `<div class="warteinhalt">${text.length ? `<p class="spalte">${text.join('')}</p>` : ''}
      <div class="warteknoepfe">${t.knoepfe.map((k) => knopf({ ...k, aktion: AKTION[k.art], key: t.id })).join('')}</div></div>`;
}

const timerZeile = (t, offen) => `<div class="wartezeile">${wegwischbar(t.id, `<button type="button" class="zeile gross-zeile aufklappen laufend wisch-zeile" data-aktion="laeuftAuf" data-key="${esc(t.id)}" aria-expanded="${offen}">
      ${punkt(t.b)}<span class="zeile-text"><b class="kurz">${esc(t.name)}</b><span class="kurz ${t.um ? 'abgelaufenwort' : 'leise'}">${esc(t.zustand)}</span></span>
      <b class="zonenzeit${t.um ? ' abgelaufenwort' : ''}" data-rest="${esc(t.id)}"></b>${pfeil}</button>`)}${offen ? aufgeklappt(t) : ''}</div>`;

const vorgangsZeile = (v) => `<div class="vorgangszeile"><div class="vorgangskopf">${foto(v.r, 'zeilenbild', 'width="48" height="48"')}
      <span class="zeile-text"><b class="kurz">${esc(v.titel)}</b><small${v.weiter ? ' class="kurz"' : ''}>${esc(v.stelle)}</small></span></div>
    <div class="vorgangsknoepfe">${knopf({ aktion: 'verwerfen', key: v.id, text: 'Verwerfen', unter: v.verwerfen, klasse: 'wegwerfen' })}
      ${v.weiter ? knopf({ aktion: 'laeuftWeiter', key: v.id, text: 'Weiterkochen', klasse: 'weiterknopf' }) : ''}</div></div>`;

const gruppe = (titel, zeilen) => (zeilen.length
  ? `<div class="laeufttitel"><h3>${titel}</h3><span>${zeilen.length}</span></div><div class="karte">${zeilen.join('')}</div>` : '');

let rolle = 0;

registriereBlatt('laeuft', () => {
  const { auf } = offenesBlatt();
  rolle = document.querySelector('.laeuftinhalt')?.scrollTop ?? 0;
  const { timer, vorgaenge, liegen } = laeuftGerade();
  const inhalt = (timer.length ? tonhinweis() : '') + gruppe('Timer', timer.map((t) => timerZeile(t, t.id === auf))) + gruppe('Kochvorgänge', vorgaenge.map(vorgangsZeile))
    + gruppe('Liegen geblieben', liegen.map(vorgangsZeile));
  return bogen(NAME, `<div class="sicherkopf"><h2>${NAME}</h2><button type="button" class="rund" data-aktion="blattZu" aria-label="Schließen">${kreuz}</button></div>
    ${blattlage}<div class="sicherinhalt laeuftinhalt">${inhalt || '<p>Gerade läuft nichts.</p>'}</div>`, 'sicherblatt laeuftblatt');
});
nachDemZeichnen(() => {
  const inhalt = document.querySelector('.laeuftinhalt');
  if (inhalt) inhalt.scrollTop = rolle;
});

/** Öffnen; `auf`: Kennung des Timers, dessen Zeile aufgeklappt ist. Danach ist neu zu zeichnen. */
export function oeffneLaeuft(auf = null) {
  oeffneBlatt({ art: 'laeuft', auf });
  return true;
}

// ---------- Wege ----------

/** Der gerade gezeigte Kochvorgang, sonst null. */
function offenerVorgang() {
  const { seite, rid } = lies(location.hash);
  return (seite === 'kochen' && vorgang(rid)?.id) || null;
}

function zumKochen(id) {
  const hin = adresse.kochen(id);
  if (location.hash === hin) neuZeichnen();
  // Aus Kochen oder Bereitstellen ohne neuen Eintrag, damit ein Schritt zurück hinausführt.
  else if (istKochablauf(location.hash)) ersetze(hin);
  else gehe(hin);
}

/**
 * Zum Schritt eines laufenden Timers oder zum Teil eines abgelaufenen, auch in ein anderes Kochen. Ein wartender Teil öffnet
 * nie den Kochmodus, sondern seine Zeile im Blatt „Läuft gerade".
 */
export function springe(id) {
  if (!findeTimer(id)) return;
  const wohin = zeigeTimer(id, offenerVorgang());
  if (wohin?.vorgang) { zumKochen(wohin.vorgang); return; }
  if (wohin) oeffneLaeuft(id);
  neuZeichnen(); // auch ein abgelaufener ohne Teil: Er ist damit beendet
  if (!wohin) hinweis('Den Schritt gibt es nicht mehr.');
}

/** Zeigt die Seite dieses Gericht so, dass es sie nach der Handlung nicht mehr geben kann? Dann geht das Blatt zuerst zu. */
function stehtDahinter(rid) {
  const hier = lies(location.hash);
  return (hier.seite === 'plan' && hier.rid === rid) || (hier.seite === 'kochen' && gerichtAus(hier.rid) === rid);
}

/** Handlung mit „Rückgängig"; `tun` liefert { text, rueckgaengig } oder null. */
function handle(rid, tun) {
  const los = () => {
    const getan = tun();
    if (getan) mitRueckgaengig(getan.text, getan.rueckgaengig);
  };
  if (!offenesBlatt() || !stehtDahinter(rid)) { los(); return true; }
  schliesseBlatt(() => { los(); neuZeichnen(); });
  return false;
}

/** Einen Timer wegwischen, im Kochmodus und in jedem Blatt. */
function wischeWeg(id) {
  const t = findeTimer(id);
  const weg = () => nimmTimerWeg(id);
  // „Alle Timer" am Tablet: Mit dem letzten schließt sich das Blatt.
  if (offenesBlatt()?.art === 'timer' && document.querySelectorAll('.ablageblatt [data-timerweg]').length < 2) {
    schliesseBlatt(() => { handle(null, weg); neuZeichnen(); });
  } else if (handle(t && !imKochen(t) ? timerOrt(t).r?.id ?? null : null, weg)) neuZeichnen();
}
const gebunden = new WeakSet(); // unter einem Blatt bleibt die Seite stehen
nachDemZeichnen(() => {
  for (const huelle of document.querySelectorAll('[data-timerweg]')) {
    if (gebunden.has(huelle)) continue;
    gebunden.add(huelle);
    wischbar(huelle, () => wischeWeg(huelle.dataset.timerweg));
  }
});

registriereAktion('laeuftGerade', () => oeffneLaeuft());
// Die Ablaufzeile, auf der Seite und in jedem Blatt. Bei mehreren steht kein Timer dabei.
registriereAktion('ablaufZiel', (el) => loeseBlattAb(() => {
  const t = findeTimer(el.dataset.key);
  if (!t || !timerOrt(t).b) return oeffneLaeuft(t?.id);
  if (imKochen(t)) schliesseBlatt(() => springe(t.id)); else springe(t.id);
  return false;
}));
registriereAktion('laeuftAuf', (el) => {
  const blatt = offenesBlatt();
  blatt.auf = blatt.auf === el.dataset.key ? null : el.dataset.key;
  return true;
});
registriereAktion('laeuftWeiter', (el) => { schliesseBlatt(() => zumKochen(el.dataset.key)); });
registriereAktion('laeuftZumTeil', (el) => {
  const t = findeTimer(el.dataset.key);
  if (!t) return true;
  const { r, b } = timerOrt(t);
  schliesseBlatt(() => { if (imKochen(t)) springe(t.id); else gehe(adresse.baustein(r.id, b.id)); });
  return false;
});
registriereAktion('laeuftLaenger', (el) => {
  const t = findeTimer(el.dataset.key);
  if (!t) return true;
  const { r, b } = timerOrt(t);
  verlaengereWartenden(r, b);
  offenesBlatt().auf = null;
  return true;
});
registriereAktion('laeuftErledigt', (el) => {
  const t = findeTimer(el.dataset.key);
  if (!t) return true;
  const { r, b } = timerOrt(t);
  return handle(r.id, () => erledigeWartenden(r, b));
});
registriereAktion('laeuftBeenden', (el) => handle(null, () => beendeEinzeln(el.dataset.key)));
registriereAktion('laeuftFertig', (el) => handle(null, () => fertigEinzeln(el.dataset.key)));
/** „Verwerfen" hier und beim Bereitstellen (`data-key`: der Vorgang). */
registriereAktion('verwerfen', (el) => handle(gerichtAus(el.dataset.key), () => verwirf(el.dataset.key)));
