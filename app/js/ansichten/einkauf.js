// Einkauf: Gerichte wählen, Zutatenliste, Übergabe an Bring oder Picnic.
import { z, speichern, einkaufStand } from '../kern/zustand.js';
import { offenesBlatt, oeffneBlatt } from '../kern/blatt.js';
import { esc, tagKurz, mengeText, anzahl as mitZahl, portionenText, kurz } from '../helfer.js';
import { rezept, erledigt, portionen } from '../modell/rezepte.js';
import { planListe, planEintrag, terminFuer, nachDatum, geplant, tagVon } from '../modell/plan.js';
import { einkaufsListe, gewaehlt, ausgewaehlt, imEinkauf, zukaufGewaehlt } from '../modell/einkauf.js';
import { bringLink } from '../dienste/bring.js';
import { picnicText, teilen } from '../dienste/picnic.js';
import { punkt, foto, pfeil, hakenZeile, fotoHakenZeile, bogen } from '../ui/bausteine.js';
import { zurueckZeile } from '../ui/leisten.js';
import { hinweis } from '../ui/hinweis.js';

let vorratOffen = false;

const gerichte = (n) => mitZahl(n, 'Gericht', 'Gerichte');
const gerichtWahl = (el) => {
  z.plan.find((x) => x.rezept === el.dataset.key).einkauf = el.checked;
  speichern();
  return true;
};

/** Häkchenliste der Gerichte; erst ab zwei Gerichten im Plan. */
function gerichtListe(eintraege) {
  if (eintraege.length <= 1) return '';
  const zeilen = eintraege.map((e) => {
    const r = rezept(e.rezept);
    const unter = `${e.datum ? `${tagKurz(e.datum)} · ` : 'ohne Termin · '}${portionenText(portionen(r))}`;
    return fotoHakenZeile({ aktion: 'gerichtWahl', key: r.id, an: imEinkauf(e), r, name: kurz(r), unter });
  });
  return `<div class="karte" role="group" aria-label="Gerichte in der Liste">${zeilen.join('')}</div>`;
}

const nichtsGewaehlt = (eintraege) => ({
  html: `<div class="seite"><div class="kopftext"><h1>Einkauf</h1><p class="neben">Kein Gericht gewählt</p></div>`
    + `${gerichtListe(eintraege)}
          <p class="neben">Vorausgewählt sind Gerichte der nächsten 7 Tage. Hake oben an, wofür du einkaufen willst.</p></div>`,
  leiste: leiste(null, true),
  aktionen: { gerichtWahl }
});

const nichtsGeplant = () => ({
  html: `<div class="seite"><h1>Einkauf</h1><p>Noch nichts geplant.</p>`
    + `<p><a class="textlink" href="#/">Rezept öffnen und „Einplanen" tippen</a></p></div>`,
  leiste: leiste(null, true)
});

/** „Selbst machen oder Zukaufen" für einen Baustein. */
function zukaufKarte(r, b, einzeln) {
  const knoepfe = [[false, 'Selbst machen'], [true, 'Zukaufen']].map(([w, text]) =>
    `<button type="button" data-aktion="zukauf" data-key="${esc(r.id)}/${esc(b.id)}" data-wert="${w}" `
    + `aria-pressed="${zukaufGewaehlt(r, b) === w}">${text}</button>`);
  const herkunft = einzeln ? 'eigenes Grundrezept vorhanden' : esc(kurz(r));
  return `<div class="karte innen"><div class="titelzeile">${punkt(b)}<span class="zeile-text"><b>${esc(b.name)}</b>`
    + `<small>${herkunft}</small></span></div>
          <div class="umschalter">${knoepfe.join('')}</div></div>`;
}

const zukaufKarten = (rs, einzeln) => rs
  .flatMap((r) => r.bausteine.filter((b) => b.zukaufen && !erledigt(r, b)).map((b) => zukaufKarte(r, b, einzeln)))
  .join('');

/** Bei mehreren Herkünften: wie viel woher. */
const herkunft = (zeile) => (zeile.teile.length < 2 ? '' : zeile.teile
  .map((x) => `${x.menge != null ? `${mengeText(x.menge, x.einheit)} ` : ''}${x.woher}`).join(', '));

const zutat = (stand, x, ausVorrat) => hakenZeile({
  aktion: 'waehlen', key: `${ausVorrat ? 'v' : 'k'}:${x.key}`, an: gewaehlt(stand, x.key, ausVorrat),
  name: x.name, unter: herkunft(x), rechts: mengeText(x.menge, x.einheit)
});

function kaufKarte(stand, kaufen) {
  const n = kaufen.filter((x) => gewaehlt(stand, x.key, false)).length;
  return `<div class="karte"><div class="kartenkopf"><h2>Zu kaufen</h2><span class="neben">${n} von ${kaufen.length} ausgewählt</span></div>`
    + `${kaufen.map((x) => zutat(stand, x, false)).join('')}</div>`;
}

function vorratKarte(stand, vorrat) {
  if (!vorrat.length) return '';
  const namen = esc([...new Set(vorrat.map((x) => x.name.split(',')[0]))].join(', '));
  const zeilen = vorratOffen ? vorrat.map((x) => zutat(stand, x, true)).join('') : '';
  return `<div class="karte"><button type="button" class="zeile aufklappen" data-aktion="vorrat" aria-expanded="${vorratOffen}">`
    + `<span class="zeile-text"><b>Aus dem Vorrat</b><small class="kurz">${namen}</small></span>${pfeil}</button>${zeilen}</div>`;
}

/** Zeile unter der Überschrift: für welches Gericht oder wie viele, und ab wann gebraucht. */
function unterTitel(einzeln, rs, eintraege) {
  if (einzeln) {
    const t = terminFuer(einzeln);
    return `${portionenText(portionen(einzeln))}${t ? ` · für ${tagKurz(t.datum)}` : ''}`;
  }
  // Eingekauft sein muss vor dem ersten Tag, an dem etwas vorbereitet wird.
  const erster = rs.flatMap((r) => {
    const t = terminFuer(r);
    return t ? geplant(r).filter((b) => !erledigt(r, b)).map((b) => tagVon(t, b)) : [];
  }).sort()[0];
  const name = eintraege.length === 1 ? ` · ${esc(kurz(rs[0]))}` : '';
  return `${rs.length} von ${mitZahl(eintraege.length, 'Gericht', 'Gerichten')}${name}${erster ? ` · gebraucht ab ${tagKurz(erster)}` : ''}`;
}

/** Elternseite, falls die App auf dieser Seite begonnen hat. */
const rueckfall = (fest) => {
  if (!fest) return '#/plan';
  return planEintrag(fest) ? `#/plan/${fest.id}` : `#/rezept/${fest.id}`;
};

const BRING_SATZ = 'Bring übernimmt das ganze Rezept, nicht deine Auswahl.';

/** Immer dieselben zwei Aktionen; ohne gewähltes Gericht ausgegraut. */
function leiste(einzeln, aus = false) {
  const bring = einzeln ? { href: bringLink(einzeln), extern: true } : { aktion: 'bringWahl' };
  return {
    reiter: true,
    aktionen: [
      { text: 'An Bring', symbol: 'bring', ...bring, aus },
      { text: 'An Picnic', symbol: 'picnic', aktion: 'picnic', haupt: true, aus }
    ]
  };
}

/** Bring übernimmt je Aufruf genau ein Rezept, deshalb bei mehreren Gerichten eine kurze Auswahl. */
function bringBlatt(rs) {
  const zeilen = rs.map((r) => `<a class="zeile gross-zeile" href="${esc(bringLink(r))}" target="_blank" rel="noopener">`
    + `${foto(r, 'zeilenbild', 'width="48" height="48"')}<span class="zeile-text"><b>${esc(kurz(r))}</b>`
    + `<small>${portionenText(portionen(r))}</small></span>${pfeil}</a>`);
  return bogen('An Bring übergeben', `<h2>An Bring übergeben</h2><p class="bring-satz">${BRING_SATZ}</p>
        <p class="neben">Bring übernimmt ein Gericht nach dem anderen.</p>
        <div class="karte">${zeilen.join('')}</div>`);
}

const aktionen = (rs, stand, liste) => ({
  gerichtWahl,
  zukauf: (el) => {
    const [rid, bid] = el.dataset.key.split('/');
    einkaufStand(rid).zukauf[bid] = el.dataset.wert === 'true';
    speichern();
    return true;
  },
  vorrat: () => { vorratOffen = !vorratOffen; return true; },
  waehlen: (el) => { einkaufStand(stand).auswahl[el.dataset.key.slice(2)] = el.checked; speichern(); return true; },
  bringWahl: () => { oeffneBlatt({ art: 'bring' }); return true; },
  picnic: async () => {
    const zeilen = ausgewaehlt(stand, liste);
    if (!zeilen.length) return hinweis('Nichts ausgewählt.');
    await teilen(picnicText(rs, zeilen));
  }
});

function listenSeite(fest, rs, eintraege) {
  const einzeln = fest || (eintraege.length === 1 ? rs[0] : null);
  // Führt „An Bring" direkt hinaus, steht der Satz vorher auf der Seite; sonst im Blatt.
  const bringSatz = einzeln ? `<p class="bring-satz">${BRING_SATZ}</p>` : '';
  // Die Auswahl gilt je Liste: für ein Rezept allein oder für den ganzen Plan.
  const stand = einzeln ? einzeln.id : '*';
  const liste = einkaufsListe(rs);
  return {
    // Nur die Liste für ein einzelnes Rezept ist eine Unterseite mit Zurück.
    html: `${fest ? zurueckZeile(rueckfall(fest)) : ''}<div class="seite${fest ? ' eng' : ''}">
        <div class="kopftext"><h1>${fest ? `Einkauf für ${esc(kurz(fest))}` : 'Einkauf'}</h1>`
      + `<p class="neben">${unterTitel(fest, rs, eintraege)}</p></div>
        ${bringSatz}
        ${gerichtListe(eintraege)}
        ${zukaufKarten(rs, einzeln)}
        ${kaufKarte(stand, liste.kaufen)}
        ${vorratKarte(stand, liste.vorrat)}
      </div>`,
    leiste: leiste(einzeln),
    blatt: offenesBlatt()?.art === 'bring' && !einzeln ? bringBlatt(rs) : '',
    aktionen: aktionen(rs, stand, liste)
  };
}

export const einkauf = {
  titel: () => 'Einkauf',
  zeichne(rid) {
    // #/einkauf/<id>: nur dieses Rezept. #/einkauf: die gewählten Gerichte aus dem Plan.
    const fest = rezept(rid);
    const eintraege = fest ? [] : [...planListe()].sort(nachDatum);
    const rs = fest ? [fest] : eintraege.filter(imEinkauf).map((e) => rezept(e.rezept));
    if (rs.length) return listenSeite(fest, rs, eintraege);
    return eintraege.length ? nichtsGewaehlt(eintraege) : nichtsGeplant();
  },
  verlassen: () => { vorratOffen = false; }
};
