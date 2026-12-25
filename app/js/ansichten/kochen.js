// Bereitstellen und Kochmodus
import { esc, fett, mengeText, zutatMenge, minutenText } from '../helfer.js';
import { kreuz, liste as listeSymbol, uhr } from '../icons.js';
import { z, speichern } from '../zustand.js';
import { rezept, faellig, faktor, erledigt, geplant, terminFuer, tagVon, tageText, kochSchritte, restzeit } from '../modell.js';
import { punkt, band, hakenZeile, zutatZeile, mengenHinweis, neuZeichnen } from '../ui.js';
import * as timer from '../timer.js';

// Eine Größe für alle Schritte; nur wenn der Text nicht passt, eine Stufe kleiner.
const STUFEN = [34, 30];
const schliessen = (r) => `<a class="rund" href="#/rezept/${esc(r.id)}" aria-label="Schließen">${kreuz}</a>`;

export const bereit = {
  zeichne(id) {
    const r = rezept(id);
    const bausteine = faellig(r);
    const haken = (z.bereit[r.id] ||= {});
    const f = faktor(r);
    const zeilen = bausteine.flatMap((b) => b.zutaten.map((x, i) => `${b.id}:${i}`));
    const fertig = zeilen.filter((k) => haken[k]).length;
    const tage = [...new Set(bausteine.map((b) => b.vorab?.tage || 0))];
    const wann = tage.length === 1 ? tageText(tage[0]) : `${bausteine.length} Bausteine`;
    // Geräte nur für die heutigen Bausteine; ohne Angaben an den Bausteinen die des Rezepts.
    const geraete = r.bausteine.some((b) => b.geraete?.length)
      ? [...new Set(bausteine.flatMap((b) => b.geraete || []))]
      : r.geraete || [];
    const vorhanden = r.bausteine.filter((b) => erledigt(r, b))
      .map((b) => (b.vorab?.lagerung ? `${b.name} (${b.vorab.lagerung})` : b.name));
    return {
      html: `<div class="titelzeile oben">${schliessen(r)}<h1>Bereitstellen</h1></div>
      <div class="seite eng">
        ${bausteine.length ? `<p class="neben">Heute: ${wann} · ${fertig} von ${zeilen.length} bereit</p>` : '<p>Alles erledigt.</p>'}
        ${vorhanden.length ? `<p>Fertig: ${esc(vorhanden.join(', '))}</p>` : ''}
        ${bausteine.map((b) => `<div class="karte"><div class="titelzeile karten-titel">${punkt(b)}<h2>${esc(b.name)}</h2></div>
          ${b.zutaten.map((x, i) => hakenZeile({ aktion: 'bereit', key: `${b.id}:${i}`, an: haken[`${b.id}:${i}`], name: x.name, unter: x.vorbereitung, rechts: mengeText(zutatMenge(x, f), x.einheit) })).join('')}</div>`).join('')}
        ${geraete.length ? `<p><b>Geräte:</b> ${esc(geraete.join(', '))}</p>` : ''}
      </div>`,
      leiste: band([
        { text: 'Zurück', symbol: 'zurueck', href: `#/rezept/${r.id}` },
        { text: 'Kochen', symbol: 'kochen', href: `#/kochen/${r.id}`, haupt: true }
      ]),
      aktionen: {
        bereit: (el) => { haken[el.dataset.key] = el.checked; speichern(); return true; }
      }
    };
  }
};

/** Ein Schritt je Bildschirm; Stand bleibt erhalten, solange dieselben Bausteine fällig sind. */
function stand(r) {
  const bausteine = faellig(r);
  const { alle, heutige } = kochSchritte(r, bausteine);
  const schluessel = bausteine.map((b) => b.id).join(',');
  let s = z.kochen[r.id];
  if (!s || s.schluessel !== schluessel) s = z.kochen[r.id] = { schluessel, i: 0 };
  s.i = Math.min(s.i, Math.max(0, heutige.length - 1));
  return { alle, heutige, s };
}

let zutatenOffen = false;
let sperre = null;
let wach = false;

async function wachhalten() {
  wach = true;
  try {
    if (navigator.wakeLock && !sperre && document.visibilityState === 'visible') {
      sperre = await navigator.wakeLock.request('screen');
      sperre.addEventListener('release', () => { sperre = null; });
      if (!wach) sperre.release();
    }
  } catch { /* z. B. Stromsparmodus */ }
}
document.addEventListener('visibilitychange', () => { if (wach) wachhalten(); });

/** Erste Stufe, bei der der Satz ohne Überlauf passt. */
export function passeSchriftAn() {
  const flaeche = document.getElementById('satzflaeche');
  const satz = document.getElementById('satz');
  if (!flaeche) return;
  flaeche.classList.remove('rollt');
  for (const px of STUFEN) {
    satz.style.fontSize = `${px}px`;
    const zuBreit = satz.scrollWidth > satz.clientWidth + 1
      || [...satz.querySelectorAll('strong')].some((s) => s.offsetWidth > satz.clientWidth);
    if (!zuBreit && flaeche.scrollHeight <= flaeche.clientHeight + 1) return;
  }
  flaeche.classList.add('rollt');
}

/** Fortschrittsbalken ziehen: zeigt beim Ziehen den Schritt unter dem Finger, beim Loslassen wird dorthin gesprungen. */
function balkenZiehen(heutige, s) {
  const balken = document.getElementById('fortschritt');
  if (!balken) return;
  const n = heutige.length;
  let ziel = null;
  const zeige = (e) => {
    const r = balken.getBoundingClientRect();
    ziel = Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * n)));
    balken.firstElementChild.style.width = `${((ziel + 1) / n) * 100}%`;
    document.getElementById('kochzahl').textContent = `Schritt ${ziel + 1} von ${n}`;
    document.getElementById('kochname').textContent = heutige[ziel].b.name;
    document.getElementById('satz').innerHTML = fett(heutige[ziel].text);
    passeSchriftAn();
  };
  const springe = () => {
    if (ziel == null) return;
    s.i = ziel; ziel = null; zutatenOffen = false;
    speichern(); neuZeichnen();
  };
  balken.addEventListener('pointerdown', (e) => { balken.setPointerCapture(e.pointerId); balken.classList.add('zieht'); zeige(e); });
  balken.addEventListener('pointermove', (e) => { if (ziel != null) zeige(e); });
  balken.addEventListener('pointerup', springe);
  balken.addEventListener('pointercancel', springe);
  balken.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    ziel = Math.min(n - 1, Math.max(0, s.i + d));
    springe();
  });
}

export const kochen = {
  zeichne(id) {
    const r = rezept(id);
    const { alle, heutige, s } = stand(r);
    wachhalten();
    if (!heutige.length) {
      return {
        html: `<div class="kochkopf">${schliessen(r)}</div><div class="seite"><p>Für heute ist alles erledigt.</p></div>`,
        leiste: band([{ text: 'Zurück', symbol: 'zurueck', href: `#/rezept/${r.id}` }])
      };
    }
    const schritt = heutige[s.i];
    const b = schritt.b;
    const f = faktor(r);
    const n = heutige.length;
    // Nur ein früherer Schritt desselben Durchgangs, dessen Timer noch läuft.
    const bezug = schritt.waehrend != null && schritt.waehrend < schritt.nr
      ? heutige.find((x) => x.nr === schritt.waehrend && timer.laeuftNoch(r.id, x.nr))
      : null;
    const laeuft = timer.laeuft(r.id, schritt.nr);
    const letzter = s.i === n - 1;
    // Richtwert: auf 5 Minuten gerundet, dazu die Uhrzeit, zu der alles fertig wäre.
    const rest = Math.max(5, Math.round(restzeit(heutige, s.i) / 5) * 5);
    const restText = rest < 60 ? `${rest} Min.` : `${Math.floor(rest / 60)} Std.${rest % 60 ? ` ${rest % 60} Min.` : ''}`;
    const fertigUm = new Date(Date.now() + rest * 60000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    return {
      html: `<div class="kochmodus">
        <div class="kochkopf">${schliessen(r)}<button type="button" class="rund" data-aktion="zutaten" aria-label="Zutaten für ${esc(b.name)}" aria-expanded="${zutatenOffen}">${listeSymbol}</button></div>
        <div class="kochinhalt">
          <div class="titelzeile">${punkt(b, 56)}<div class="spalte"><b class="kochname" id="kochname">${esc(b.name)}</b><span id="kochzahl">Schritt ${s.i + 1} von ${n}</span></div></div>
          <div class="fortschritt" id="fortschritt" role="slider" tabindex="0" aria-label="Schritt" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${s.i + 1}"><div style="width:${Math.round(((s.i + 1) / n) * 100)}%"></div></div>
          <p class="restzeit"><span>noch ca. ${restText}</span><span>fertig gegen ${fertigUm}</span></p>
          ${bezug ? `<p class="etikett">solange: ${esc(bezug.b.name)}</p>` : ''}
          ${mengenHinweis(r, f)}
          <div id="satzflaeche" class="satzflaeche"><p id="satz" lang="de">${fett(schritt.text)}</p>${schritt.hinweis ? `<p class="kochhinweis" lang="de">${esc(schritt.hinweis)}</p>` : ''}</div>
          ${schritt.timer ? `<button type="button" class="timerknopf" data-aktion="timer">${uhr}${laeuft ? 'Timer beenden' : `Timer ${minutenText(schritt.timer)} Min.`}</button>` : ''}
        </div>
      </div>`,
      leiste: band([
        { text: 'Zurück', symbol: 'zurueck', aktion: 'zurueck' },
        { text: letzter ? 'Fertig' : 'Weiter', symbol: letzter ? 'fertig' : 'weiter', aktion: 'weiter', haupt: true }
      ]),
      blatt: zutatenOffen ? `<div class="abdeckung" data-aktion="zutaten"></div>
        <div class="zutatenblatt" role="dialog" aria-label="Zutaten für ${esc(b.name)}">
          <div class="kartenkopf"><h2>${esc(b.name)}</h2><button type="button" class="rund" data-aktion="zutaten" aria-label="Zutaten schließen">${kreuz}</button></div>
          ${b.zutaten.map((x) => zutatZeile(x, f)).join('')}
        </div>` : '',
      aktionen: {
        zutaten: () => { zutatenOffen = !zutatenOffen; return true; },
        timer: () => { if (laeuft) timer.beenden(`${r.id}:${schritt.nr}`); else timer.starten(r, schritt); return true; },
        zurueck: () => {
          zutatenOffen = false;
          if (s.i === 0) { location.hash = `#/bereit/${r.id}`; return false; }
          s.i -= 1; speichern(); return true;
        },
        weiter: () => {
          zutatenOffen = false;
          if (letzter) { s.i = 0; speichern(); location.hash = `#/rezept/${r.id}`; return false; }
          s.i += 1; speichern(); return true;
        }
      },
      danach: () => { passeSchriftAn(); document.fonts?.ready.then(passeSchriftAn); balkenZiehen(heutige, s); }
    };
  },
  verlassen() {
    zutatenOffen = false;
    wach = false;
    sperre?.release();
  }
};

/** Beim Antippen einer Timer-Kapsel zum Schritt springen. */
export function springeZu(rid, nr) {
  const r = rezept(rid);
  if (!r) return false;
  const i = stand(r).heutige.findIndex((x) => x.nr === nr);
  if (i < 0) return false;
  z.kochen[rid].i = i;
  speichern();
  return true;
}
