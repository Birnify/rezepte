// Ein Gericht halten und auf einen Tag ziehen: 300 ms halten nimmt die Zeile auf, eine Kapsel hängt über dem Finger, unten schwebt das
// Tagesfeld. Loslassen auf einem Tag legt ab, daneben bricht ab. Tippen, Rollen und Wischen bleiben, wie sie sind: Wer sich in den
// 300 ms mehr als 8 px bewegt, hat nichts aufgenommen. Was ein Tag bedeutet, weiß nur der Aufrufer (`aufnehmen`, `ablegen`).
// Verfolgt wird mit Pointer Events; `touchmove` hält am iPhone nur das Rollen der Seite an. Kein HTML5-Drag-and-Drop.
import { haltZeichnenAn, lassZeichnen, nachDemZeichnen } from '../kern/buehne.js';
import { sicher } from '../kern/einstieg.js';
import { esc, tagDatum } from '../helfer.js';
import { tagZeichen } from './bausteine.js';

const HALTEN = 300; // ms bis zum Aufnehmen
const RUHE = 8; // px, die der Finger dabei höchstens wandert
const WEG = 24; // px seit dem Aufnehmen, ab denen ein Ziel zählt: Das Feld erscheint sonst unter dem ruhenden Finger
const UEBER = 56; // px zwischen Finger und Kapsel
const RAND = 8;
const GLEITEN = 200;
const KLICKSPERRE = 400;

/** Was gerade gehalten oder gezogen wird: { zeile, opts, id, x, y, x0, y0, uhr, aktiv, kapsel, feld, weit, ziel, zelle, eigen }. */
let zug = null;
/** Abgebrochen, der Finger liegt noch auf: { zeile, id }. Die Seite rollt bis zum Loslassen nicht, und es folgt kein Klick. */
let rest = null;
let klickBis = 0;
let eingerichtet = false;
const bekannt = new WeakSet();

const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function baue(klasse, html) {
  const el = document.createElement('div');
  el.className = klasse;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = html;
  document.body.append(el);
  return el;
}

/** Zwei Wochen als 2 × 7 Zellen; der Tag, an dem das Gericht schon liegt, trägt einen Rahmen und ist kein Ziel. `gesperrt`: geht dort nicht. */
const feldHtml = ({ tage, eigen, satz }) => `<p>${esc(satz || 'Daneben loslassen bricht ab')}</p><div class="ziehtage">${tage.map((t) =>
  `<div class="ziehtag${t.iso === eigen ? ' eigen' : ''}${t.gesperrt ? ' gesperrt' : ''}" data-ziehtag="${esc(t.iso)}"><span class="klein">${esc(t.oben)}</span><b>${esc(t.zahl)}</b>${tagZeichen(t)}</div>`).join('')}</div>`;

const kapselHtml = ({ foto, name }) => `${foto}<span><b>${esc(name)}</b><small></small></span>`;

/** Die Kapsel über dem Finger, nie über den Fensterrand hinaus. Ist der Finger im Tagesfeld, steht sie darüber: Sonst verdeckte sie Tage. */
function rueckt() {
  const { kapsel, feld, x, y } = zug;
  const [b, h] = [kapsel.offsetWidth, kapsel.offsetHeight];
  const links = Math.max(RAND, Math.min(x - b / 2, window.innerWidth - b - RAND));
  const kante = feld?.getBoundingClientRect().top ?? Infinity;
  const oben = Math.max(RAND, Math.min(y >= kante ? kante - h - RAND : y - UEBER - h, window.innerHeight - h - RAND));
  kapsel.style.transform = `translate(${Math.round(links)}px, ${Math.round(oben)}px)`;
}

/** Der Tag unter dem Finger: eine Zelle des Tagesfelds oder eine sichtbare der Reihe auf der Seite (`opts.ziele`). */
function verfolge() {
  const { x, y, opts } = zug;
  zug.weit ||= Math.hypot(x - zug.x0, y - zug.y0) >= WEG;
  const unten = zug.weit ? document.elementFromPoint(x, y) : null;
  const zelle = unten?.closest('[data-ziehtag]') || (opts.ziele && unten?.closest(opts.ziele)) || null;
  const iso = zelle ? zelle.dataset.ziehtag ?? zelle.dataset.key : null;
  const ziel = iso && iso !== zug.eigen && !zug.gesperrt.has(iso) ? iso : null;
  if (ziel !== zug.ziel) {
    zug.zelle?.classList.remove('ziehziel');
    zug.zelle = ziel ? zelle : null;
    zug.zelle?.classList.add('ziehziel');
    zug.ziel = ziel;
    zug.kapsel.querySelector('small').textContent = ziel ? tagDatum(ziel) : '';
  }
  rueckt();
}

/** Noch nichts aufgenommen: Es war ein Tipp, ein Rollen oder ein Wisch. */
function verwirf() {
  clearTimeout(zug.uhr);
  zug = null;
}

function nimmAuf() {
  const { zeile, opts } = zug;
  const bild = zeile.isConnected ? opts.aufnehmen() : null; // { foto, name, tage, eigen, satz }
  if (!bild) { verwirf(); return; }
  Object.assign(zug, { aktiv: true, x0: zug.x, y0: zug.y, eigen: bild.eigen ?? null, gesperrt: new Set(bild.tage.filter((t) => t.gesperrt).map((t) => t.iso)), weit: false, ziel: null, zelle: null });
  haltZeichnenAn('ziehen');
  // Erst jetzt: Vorher gehört die Berührung dem Tipp, dem Rollen und dem Wischen.
  try { zeile.setPointerCapture(zug.id); } catch { /* der Zeiger ist schon fort */ }
  zeile.classList.add('gezogen');
  document.documentElement.classList.add('zieht');
  zug.feld = baue('ziehfeld', feldHtml(bild));
  zug.kapsel = baue('ziehkapsel', kapselHtml(bild));
  rueckt();
}

/** Kapsel, Feld und Marken weg; `gleiten`: Die Kapsel gleitet an ihren Platz zurück. Das Zeichnen bleibt angehalten (siehe Aufrufer). */
function raeume(gleiten) {
  const { zeile, kapsel, feld, zelle, id } = zug;
  clearTimeout(zug.uhr);
  zug = null;
  zelle?.classList.remove('ziehziel');
  zeile.classList.remove('gezogen');
  document.documentElement.classList.remove('zieht');
  try { zeile.releasePointerCapture(id); } catch { /* war nicht mehr gehalten */ }
  feld?.remove();
  if (!kapsel) return;
  if (!gleiten || !zeile.isConnected || ruhig()) { kapsel.remove(); return; }
  const platz = zeile.getBoundingClientRect();
  kapsel.classList.add('zurueck');
  kapsel.style.transform = `translate(${Math.round(platz.left + RAND)}px, ${Math.round(platz.top + (platz.height - kapsel.offsetHeight) / 2)}px)`;
  setTimeout(() => kapsel.remove(), GLEITEN);
}

/** Nichts ändert sich. `liegtAuf`: Der Finger ist noch auf dem Glas (Escape, zweiter Finger, Seitenwechsel). */
function brichAb(liegtAuf, gleiten = true) {
  if (!zug) return;
  if (!zug.aktiv) { verwirf(); return; }
  if (liegtAuf) rest = { zeile: zug.zeile, id: zug.id };
  raeume(gleiten);
  lassZeichnen('ziehen');
}

/** Was das Ablegen neu zeichnen will, wartet, bis hier aufgeräumt ist: ein Zeichnen für beides. */
function legeAb() {
  const { opts, ziel } = zug;
  raeume(false);
  try { sicher(() => opts.ablegen(ziel)); } finally { lassZeichnen('ziehen'); }
}

/** Dem Loslassen folgt ein Klick auf die Zeile, auch ohne Bewegung: Er darf weder das Rezept öffnen noch etwas auswählen. */
const sperreKlick = () => { klickBis = Date.now() + KLICKSPERRE; };

function richteEin() {
  if (eingerichtet) return;
  eingerichtet = true;
  document.addEventListener('pointerdown', (e) => {
    klickBis = 0;
    // Zweiter Finger. Oder ein neuer Tipp, während noch gezogen wird: Dann ging das Loslassen verloren.
    if (zug && (e.pointerId !== zug.id || zug.aktiv)) brichAb(true);
  }, true);
  window.addEventListener('click', (e) => {
    if (Date.now() >= klickBis) return;
    klickBis = 0;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  // Vor allen anderen: Escape bricht nur das Ziehen ab und schließt weder Blatt noch Meldung.
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !zug?.aktiv) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    brichAb(true);
  }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) brichAb(true, false); });
  for (const art of ['hashchange', 'popstate', 'pagehide']) window.addEventListener(art, () => brichAb(true, false));
  // Wurde doch neu gezeichnet, gibt es die Zeile nicht mehr: nichts bleibt hängen.
  nachDemZeichnen(() => { if (zug && !zug.zeile.isConnected) brichAb(true, false); });
}

/**
 * Macht eine Zeile ziehbar. `aufnehmen()` liefert beim Aufnehmen { foto (HTML, 40 px), name, tage: [{ iso, oben, zahl, essen, vorab }],
 * eigen (der Tag, an dem das Gericht schon liegt, oder null), satz (statt „Daneben loslassen bricht ab“) } oder null, wenn es nichts zu
 * ziehen gibt; ein Tag mit `gesperrt` ist blass und kein Ziel, auch nicht in der Reihe der Seite; `ablegen(iso)` läuft, wenn auf
 * einem anderen Tag losgelassen wurde; `ziele`: Selektor für Tageszellen der Seite (`data-key` = Datum), die neben dem Tagesfeld gelten.
 */
export function ziehbar(zeile, opts) {
  if (bekannt.has(zeile)) return;
  bekannt.add(zeile);
  richteEin();
  const meins = (e) => zug?.zeile === zeile && zug.id === e.pointerId;

  zeile.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || zug) return;
    rest = null;
    zug = { zeile, opts, id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, aktiv: false, uhr: setTimeout(() => sicher(nimmAuf), HALTEN) };
  });
  zeile.addEventListener('pointermove', (e) => {
    // Nach einem Abbruch mit aufliegendem Finger darf aus dem Rest der Bewegung kein Wisch werden.
    if (rest?.zeile === zeile && rest.id === e.pointerId) { e.stopPropagation(); return; }
    if (!meins(e)) return;
    Object.assign(zug, { x: e.clientX, y: e.clientY });
    if (!zug.aktiv) {
      if (Math.hypot(zug.x - zug.x0, zug.y - zug.y0) > RUHE) verwirf();
      return;
    }
    // Der Wisch (ui/wischen.js, an der Hülle um die Zeile) erfährt von dieser Bewegung nichts: Sein Start ist damit verworfen.
    e.stopPropagation();
    verfolge();
  });
  zeile.addEventListener('pointerup', (e) => {
    if (rest?.id === e.pointerId) { rest = null; sperreKlick(); return; }
    if (!meins(e)) return;
    if (!zug.aktiv) { verwirf(); return; }
    Object.assign(zug, { x: e.clientX, y: e.clientY });
    verfolge();
    sperreKlick();
    if (zug.ziel) legeAb(); else brichAb(false);
  });
  const fort = (e) => {
    if (rest?.zeile === zeile) rest = null;
    if (zug?.zeile === zeile && (e.pointerId == null || e.pointerId === zug.id)) brichAb(false);
  };
  zeile.addEventListener('pointercancel', fort);
  zeile.addEventListener('touchcancel', fort);
  // Mit der Maus aus der Zeile gefahren, bevor etwas aufgenommen ist.
  zeile.addEventListener('pointerleave', (e) => { if (meins(e) && !zug.aktiv) verwirf(); });
  // Schon beim Aufbau angemeldet und nicht passiv: Nur so lässt iOS das Rollen mitten in der Berührung anhalten.
  zeile.addEventListener('touchmove', (e) => {
    if ((zug?.aktiv && zug.zeile === zeile) || rest?.zeile === zeile) e.preventDefault();
  }, { passive: false });
  zeile.addEventListener('contextmenu', (e) => {
    if (zug?.zeile === zeile || rest?.zeile === zeile || Date.now() < klickBis) e.preventDefault();
  });
  zeile.addEventListener('dragstart', (e) => e.preventDefault());
}
