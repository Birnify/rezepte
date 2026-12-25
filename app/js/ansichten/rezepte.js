// Übersicht, Rezept, Baustein
import { esc, fett, dauer, tagKurz, heute } from '../helfer.js';
import { lupe, bandSymbol } from '../icons.js';
import { z, speichern } from '../zustand.js';
import { daten, rezept, baustein, termin, planEintrag, planListe, inDenPlan, erledigt, portionen, faktor, faellig, tagVon, tageText } from '../modell.js';
import { punkt, foto, pfeil, band, reiter, zurueckKnopf, zutatZeile, mengenHinweis, hinweis } from '../ui.js';

const KATEGORIEN = ['Vorspeise', 'Hauptspeise', 'Dessert', 'Backen', 'Beilage', 'Soßen', 'Fonds'];
let suche = '';
let kategorie = null;
let reiterBaustein = 'zutaten';

const passt = (r) => {
  if (kategorie && r.kategorie !== kategorie) return false;
  const q = suche.trim().toLocaleLowerCase('de');
  if (!q) return true;
  return [r.titel, r.kurztitel, r.untertitel, ...r.bausteine.flatMap((b) => [b.name, ...b.zutaten.map((x) => x.name)])]
    .some((t) => (t || '').toLocaleLowerCase('de').includes(q));
};

function heroZeile(r) {
  if (termin()?.rezept !== r.id) return r.untertitel || '';
  const dran = faellig(r).filter((b) => tagVon(termin(), b) <= heute());
  if (!dran.length) return r.untertitel || '';
  return dran.length === 1 ? `Heute dran: ${dran[0].name} vorbereiten` : `Heute dran: ${dran.length} Bausteine`;
}

const zahlen = new Map();
const wuerfel = (id) => zahlen.get(id) ?? (zahlen.set(id, Math.random()), zahlen.get(id));
let takt = null;
// Blättert alle 5 Sekunden weiter; hört auf, sobald man selbst wischt oder tippt.
function karussellStarten() {
  clearInterval(takt);
  const k = document.getElementById('karussell');
  if (!k || k.children.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const halt = () => clearInterval(takt);
  k.addEventListener('pointerdown', halt, { once: true });
  k.addEventListener('wheel', halt, { once: true, passive: true });
  takt = setInterval(() => {
    if (!k.isConnected) return clearInterval(takt);
    const weiter = k.scrollLeft + k.clientWidth >= k.scrollWidth - 4 ? 0 : k.scrollLeft + k.clientWidth + 12;
    k.scrollTo({ left: weiter, behavior: 'smooth' });
  }, 5000);
}

function treffer() {
  const liste = daten.rezepte.filter(passt)
    .sort((a, b) => (a.kurztitel || a.titel).localeCompare(b.kurztitel || b.titel, 'de'));
  if (!liste.length) return '<p class="leer">Nichts gefunden.</p>';
  const t = termin();
  const gross = liste.find((r) => r.id === t?.rezept);
  // Karussell: geplantes Rezept zuerst, dann zufällige (Reihenfolge je Sitzung fest), nicht während der Suche.
  const zufall = suche.trim() ? [] : liste.filter((r) => r !== gross && r.bild)
    .sort((a, b) => wuerfel(a.id) - wuerfel(b.id)).slice(0, 8);
  const dias = [...(gross ? [gross] : []), ...zufall];
  const hero = dias.length ? `<div class="karussell" id="karussell" aria-label="Rezepte zum Durchblättern">${dias.map((r, i) => `<a class="hero" href="#/rezept/${esc(r.id)}">
      ${foto(r, 'hero-bild', i ? 'loading="lazy" decoding="async"' : '')}
      ${r === gross ? `<span class="hero-marke glas">Geplant für ${tagKurz(t.datum)}</span>` : ''}
      <span class="hero-fuss glas"><span class="gross">${esc(r.kurztitel || r.titel)}</span><span class="klein">${esc(heroZeile(r))}</span></span>
    </a>`).join('')}</div>` : '';
  return hero + liste.map((r) => `<div class="karte"><a class="rezeptzeile" href="#/rezept/${esc(r.id)}">
      ${foto(r, 'vorschau', 'width="84" height="84" loading="lazy" decoding="async"')}
      <span class="zeile-text"><b>${esc(r.kurztitel || r.titel)}</b><small class="kurz">${esc((r.untertitel || '').replace(/^mit /, ''))}</small><small>${esc(r.kategorie)} · ${dauer(r.zeiten?.arbeit)} Arbeit</small></span>
      ${pfeil}</a></div>`).join('');
}

export const uebersicht = {
  zeichne: () => ({
    html: `<div class="seite">
      <h1>Rezepte</h1>
      <label class="suchfeld">${lupe}<input type="search" data-eingabe="suche" aria-label="Rezepte durchsuchen" placeholder="Titel oder Zutat" value="${esc(suche)}"></label>
      <div class="chips">${[null, ...KATEGORIEN].map((k) => `<button type="button" class="chip" data-aktion="kategorie" data-key="${k || ''}" aria-pressed="${k === kategorie}">${k || 'Alle'}</button>`).join('')}</div>
      <div id="treffer" class="stapel">${treffer()}</div>
    </div>`,
    leiste: reiter('rezepte'),
    danach: karussellStarten
  }),
  aktionen: {
    kategorie: (el) => { kategorie = el.dataset.key || null; return true; }
  },
  eingaben: {
    suche: (el) => { suche = el.value; document.getElementById('treffer').innerHTML = treffer(); karussellStarten(); }
  }
};

const kochBand = (r) => band([
  { text: 'Einkauf', symbol: 'einkauf', href: '#/einkauf', aktion: 'einkaufFuer' },
  planEintrag(r)
    ? { text: 'Im Plan', symbol: 'plan', href: `#/plan/${r.id}` }
    : { text: 'Planen', symbol: 'plan', aktion: 'planFuer' },
  { text: 'Kochen', symbol: 'kochen', href: `#/bereit/${r.id}`, haupt: true }
]);
const bandAktionen = (r) => ({
  einkaufFuer: () => { z.einkaufRezept = r.id; speichern(); },
  planFuer: () => {
    inDenPlan(r.id);
    speichern();
    const n = planListe().length;
    hinweis(`Im Plan · ${anzahl(n, 'Gericht', 'Gerichte')}`, { knopf: 'Zum Plan', href: '#/plan', dauer: 5000 });
    return true;
  }
});

function vorabGruppen(r) {
  const tage = [...new Set(r.bausteine.map((b) => b.vorab?.tage || 0))].sort((a, b) => b - a);
  return `<div class="gruppen">${tage.map((n) => {
    const liste = r.bausteine.filter((b) => (b.vorab?.tage || 0) === n);
    return `<a class="gruppe" href="#/rezept/${esc(r.id)}/${esc(liste[0].id)}" aria-label="${tageText(n)}: ${esc(liste.map((b) => b.name).join(', '))}">
      <span class="klein">${tageText(n)}</span><span class="haufen">${liste.map((b) => punkt(b, 32, 'weiss')).join('')}</span></a>`;
  }).join('')}</div>`;
}

const anzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const marke = (b) => (b.merkmale?.includes('einfrierbar') ? 'einfrierbar' : b.zukaufen || b.merkmale?.includes('grundrezept') ? 'Grundrezept' : '');

function quelle(text) {
  if (!text) return '';
  if (!/^https?:\/\//i.test(text)) return `<p class="neben">Quelle: ${esc(text)}</p>`;
  let name = text;
  try { name = new URL(text).hostname.replace(/^www\./, ''); } catch { /* ganze Adresse zeigen */ }
  return `<p class="neben">Quelle: <a class="textlink" href="${esc(text)}" target="_blank" rel="noopener">${esc(name)}</a></p>`;
}

const notizen = (r) => (r.notizen?.length
  ? `<details class="karte"><summary class="zeile aufklappen"><b class="zeile-text">Notizen</b>${pfeil}</summary>${r.notizen.map((n) => `<p class="zeile notiz">${esc(n)}</p>`).join('')}</details>`
  : '');

export const rezeptSeite = {
  zeichne(id) {
    const r = rezept(id);
    return {
      html: `<div class="kopfbild">${foto(r, 'kopf')}${zurueckKnopf('#/', 'Zurück zur Übersicht', 'glas schwebt')}</div>
      <div class="blattseite">
        <div class="kopftext"><h1>${esc(r.kurztitel || r.titel)}</h1><p class="neben">${esc(r.untertitel)}</p>${r.merkmale?.length ? `<small>${esc(r.merkmale.join(' · '))}</small>` : ''}</div>
        <div class="zeiten">${[['arbeit', 'Arbeit'], ['gesamt', 'gesamt'], ['amTag', 'am Tag selbst']].map(([k, t]) => `<div><b>${dauer(r.zeiten?.[k])}</b><small>${t}</small></div>`).join('')}</div>
        ${vorabGruppen(r)}
        <div class="karte">${r.bausteine.map((b) => `<a class="zeile bausteinzeile${erledigt(r, b) ? ' erledigt' : ''}" href="#/rezept/${esc(r.id)}/${esc(b.id)}">
          ${punkt(b)}<span class="zeile-text"><b>${esc(b.name)}</b><small>${anzahl(b.zutaten.length, 'Zutat', 'Zutaten')} · ${anzahl(b.schritte.length, 'Schritt', 'Schritte')}${erledigt(r, b) ? ' · fertig' : ''}</small></span>
          <small>${marke(b)}</small>${pfeil}</a>`).join('')}</div>
        ${notizen(r)}
        ${quelle(r.quelle)}
      </div>`,
      leiste: kochBand(r),
      aktionen: bandAktionen(r)
    };
  }
};

export const bausteinSeite = {
  zeichne(rid, bid) {
    const r = rezept(rid);
    const b = baustein(r, bid);
    const f = faktor(r);
    const n = portionen(r);
    const zutaten = reiterBaustein === 'zutaten';
    const unter = [b.vorab?.text, b.vorab?.lagerung, ...(b.merkmale || [])].filter(Boolean).join(' · ');
    return {
      html: `<div class="kopfzeile">${zurueckKnopf(`#/rezept/${esc(r.id)}`)}<b>${esc(r.kurztitel || r.titel)}</b></div>
      <div class="seite eng">
        <div class="titelzeile">${punkt(b, 56)}<div><h1>${esc(b.name)}</h1><span class="neben">${esc(unter)}</span></div></div>
        <div class="umschalter">${[['zutaten', `Zutaten ${b.zutaten.length}`], ['schritte', `Schritte ${b.schritte.length}`]].map(([k, t]) => `<button type="button" data-aktion="reiter" data-key="${k}" aria-pressed="${k === reiterBaustein}">${t}</button>`).join('')}</div>
        <div class="karte">
          <div class="portionen"><b>${n === 1 ? '1 Portion' : `${n} Portionen`}</b>
            <button type="button" class="rund" data-aktion="portion" data-key="-1" aria-label="Eine Portion weniger">−</button>
            <button type="button" class="rund" data-aktion="portion" data-key="1" aria-label="Eine Portion mehr">+</button></div>
          ${zutaten
    ? b.zutaten.map((x) => zutatZeile(x, f)).join('')
    : mengenHinweis(r, f, 'zeile neben') +
      b.schritte.map((s, i) => `<div class="zeile schritt"><span class="nr">${i + 1}</span><span class="zeile-text" lang="de"><span>${fett(s.text)}</span>${s.hinweis ? `<small>${esc(s.hinweis)}</small>` : ''}</span></div>`).join('')}
        </div>
      </div>`,
      leiste: kochBand(r),
      aktionen: {
        ...bandAktionen(r),
        reiter: (el) => { reiterBaustein = el.dataset.key; return true; },
        portion: (el) => {
          const d = Number(el.dataset.key);
          const basis = r.portionen;
          // Backen: nur halbe, einfache, doppelte Menge
          const neu = r.kategorie === 'Backen'
            ? [basis / 2, basis, basis * 2][Math.min(2, Math.max(0, [basis / 2, basis, basis * 2].indexOf(n) + d))]
            : Math.min(48, Math.max(1, n + d));
          z.portionen[r.id] = neu;
          speichern();
          return true;
        }
      }
    };
  }
};
