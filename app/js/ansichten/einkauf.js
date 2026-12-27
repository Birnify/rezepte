// Einkauf: Gerichte wählen, Zutatenliste, Übergabe an die Einkaufsdienste.
import { offenesBlatt, oeffneBlatt } from '../kern/blatt.js';
import { adresse } from '../adressen.js';
import { esc, tagKurz, tagDatum, mengeText, gerichte, portionenText, kurz } from '../helfer.js';
import { rezept, portionen, andereZahl } from '../modell/rezepte.js';
import { planEintrag, terminFuer, waehleFuerEinkauf } from '../modell/plan.js';
import { einkaufsWahl, erstSpaeter, wirdGekauft, setzeZukauf, zukaufbare, vorratsNamen, herkunftText } from '../modell/einkauf.js';
import { einkaufsBild, istOffen, offeneZeilen, setzeAuswahl } from '../modell/gedeckt.js';
import { einkaufsAuftrag, gebrauchtAb } from '../modell/einkaufsauftrag.js';
import { EINKAUFSDIENSTE } from '../dienste/einkaufsdienste.js';
import { punkt, foto, pfeil, hakenZeile, fotoHakenZeile, bogen, LEERER_PLAN } from '../ui/bausteine.js';
import { zurueckZeile } from '../ui/leisten.js';
import { hinweis } from '../ui/hinweis.js';

let vorratOffen = false;

const gerichtWahl = (el) => { waehleFuerEinkauf(el.dataset.key, el.checked); return true; };

/** Häkchenliste der Gerichte, sobald eines im Plan ist (bei „Kaufen" für ein Rezept: keine). */
function gerichtListe(eintraege) {
  if (!eintraege.length) return '';
  const wahl = einkaufsWahl(eintraege);
  const zeilen = eintraege.map((e) => {
    const r = rezept(e.rezept);
    const unter = erstSpaeter(e) && !wahl.includes(e) ? `erst ${tagDatum(e.datum)} · später einkaufen${andereZahl(r) ? ` · ${portionenText(portionen(r))}` : ''}`
      : `${e.datum ? tagKurz(e.datum) : 'ohne Termin'} · ${portionenText(portionen(r))}`;
    return fotoHakenZeile({ aktion: 'gerichtWahl', key: r.id, an: wahl.includes(e), r, name: kurz(r), unter });
  });
  return `<div class="karte" role="group" aria-label="Gerichte in der Liste">${zeilen.join('')}</div>`;
}

/** Die Aktionsreihe aus den Einkaufsdiensten; ohne gewähltes Gericht ausgegraut. */
const leiste = (aus = false) => ({
  reiter: true,
  aktionen: EINKAUFSDIENSTE.map((d) => ({ text: `An ${d.name}`, symbol: d.symbol, aktion: `an-${d.id}`, haupt: d.haupt, aus }))
});

const nichtsGewaehlt = (eintraege) => ({
  html: `<div class="seite"><div class="kopftext"><h1>Einkauf</h1><p class="neben">Kein Gericht gewählt</p></div>`
    + `${gerichtListe(eintraege)}
          <p class="neben">Vorausgewählt sind Gerichte der nächsten 7 Tage und alle ohne Termin. Hake oben an, wofür du einkaufen willst.</p></div>`,
  leiste: leiste(true),
  aktionen: { gerichtWahl }
});

const nichtsGeplant = () => ({
  html: `<div class="seite"><h1>Einkauf</h1><div class="karte"><p class="leer">${LEERER_PLAN}</p>`
    + `<a class="zeile" href="${esc(adresse.plan())}"><span class="zeile-text">Zum Plan</span>${pfeil}</a></div></div>`,
  leiste: leiste(true)
});

/** „Selbst machen oder Zukaufen" für einen Baustein. */
function zukaufKarte({ r, b }, einzeln) {
  const knoepfe = [[false, 'Selbst machen'], [true, 'Zukaufen']].map(([w, text]) =>
    `<button type="button" data-aktion="zukauf" data-key="${esc(r.id)}/${esc(b.id)}" data-wert="${w}" `
    + `aria-pressed="${wirdGekauft(r, b) === w}">${text}</button>`);
  const herkunft = einzeln ? 'eigenes Grundrezept vorhanden' : esc(kurz(r));
  return `<div class="karte innen"><div class="titelzeile">${punkt(b)}<span class="zeile-text"><b>${esc(b.name)}</b>`
    + `<small>${herkunft}</small></span></div>
          <div class="umschalter" role="group" aria-label="${esc(b.name)}">${knoepfe.join('')}</div></div>`;
}

const mengeVon = ({ menge, einheit }) => mengeText(menge, einheit);
/** Ist ein Teil schon da, zählt der Rest: rechts, was noch fehlt. */
const zutat = (x) => hakenZeile({
  aktion: 'waehlen', key: x.key, an: istOffen(x),
  name: x.name, unter: x.zustand === 'rest' ? `noch ${mengeVon(x.fehlt)}, ${mengeVon(x.hast)} hast du` : herkunftText(x), rechts: mengeVon(x.fehlt ?? x)
});

function kaufKarte(kaufen) {
  const n = kaufen.filter(istOffen).length;
  return `<div class="karte"><div class="kartenkopf"><h2>Zu kaufen</h2><span class="neben">${n} von ${kaufen.length} ausgewählt</span></div>`
    + `${kaufen.map(zutat).join('')}</div>`;
}

function vorratKarte(vorrat) {
  if (!vorrat.length) return '';
  const zeilen = vorratOffen ? vorrat.map(zutat).join('') : '';
  return `<div class="karte"><button type="button" class="zeile aufklappen" data-aktion="vorrat" aria-expanded="${vorratOffen}">`
    + `<span class="zeile-text"><b>Aus dem Vorrat</b><small class="kurz">${esc(vorratsNamen(vorrat))}</small></span>${pfeil}</button>${zeilen}</div>`;
}

/** Zeile unter der Überschrift: für welches Gericht oder wie viele, und ab wann gebraucht. */
function unterTitel({ fest, rezepte, eintraege }) {
  if (fest) {
    const t = terminFuer(fest);
    return `${portionenText(portionen(fest))}${t ? ` · für ${tagKurz(t.datum)}` : ''}`;
  }
  const erster = gebrauchtAb(rezepte);
  return `${rezepte.length} von ${gerichte(eintraege.length, 'Gerichten')}${erster ? ` · gebraucht ab ${tagKurz(erster)}` : ''}`;
}

/** Elternseite, falls die App auf dieser Seite begonnen hat. */
const rueckfall = (fest) => (planEintrag(fest) ? adresse.gericht(fest.id) : adresse.rezept(fest.id));

/** Für Dienste mit je einem Verweis pro Gericht: Der Hinweis steht vor der Übergabe. */
function dienstBlatt(dienst, rezepte) {
  const zeilen = dienst.uebergeben(rezepte).map(({ r, href }) =>
    `<a class="zeile gross-zeile" href="${esc(href)}" target="_blank" rel="noopener">`
    + `${foto(r, 'zeilenbild', 'width="48" height="48"')}<span class="zeile-text"><b>${esc(kurz(r))}</b>`
    + `<small>${portionenText(portionen(r))}</small></span>${pfeil}</a>`);
  const titel = `An ${dienst.name} übergeben`;
  return bogen(titel, `<h2>${titel}</h2><p class="bring-satz">${dienst.hinweis}</p>
        ${rezepte.length > 1 ? `<p class="neben">${dienst.name} übernimmt ein Gericht nach dem anderen.</p>` : ''}
        <div class="karte">${zeilen.join('')}</div>`);
}

function offenesDienstBlatt(rezepte) {
  const blatt = offenesBlatt();
  const dienst = blatt?.art === 'dienst' && EINKAUFSDIENSTE.find((d) => d.id === blatt.dienst);
  return dienst ? dienstBlatt(dienst, rezepte) : '';
}

const dienstAktion = (dienst, rezepte, liste) => async () => {
  if (dienst.art === 'blatt') { oeffneBlatt({ art: 'dienst', dienst: dienst.id }); return true; }
  const zeilen = offeneZeilen(liste);
  if (!zeilen.length) return hinweis('Nichts ausgewählt.');
  await dienst.uebergeben({ rezepte, zeilen });
};

const aktionen = ({ rezepte, stand }, liste) => ({
  gerichtWahl,
  zukauf: (el) => {
    const [rid, bid] = el.dataset.key.split('/');
    setzeZukauf(rid, bid, el.dataset.wert === 'true');
    return true;
  },
  vorrat: () => { vorratOffen = !vorratOffen; return true; },
  waehlen: (el) => { setzeAuswahl(stand, el.dataset.key, el.checked); return true; },
  ...Object.fromEntries(EINKAUFSDIENSTE.map((d) => [`an-${d.id}`, dienstAktion(d, rezepte, liste)]))
});

function listenSeite(auftrag) {
  const { fest, rezepte, eintraege, einzeln, stand } = auftrag;
  const liste = einkaufsBild(stand);
  return {
    // Nur die Liste für ein einzelnes Rezept ist eine Unterseite mit Zurück.
    html: `${fest ? zurueckZeile(rueckfall(fest)) : ''}<div class="seite${fest ? ' eng' : ''}">
        <div class="kopftext"><h1>${fest ? `Einkauf für ${esc(kurz(fest))}` : 'Einkauf'}</h1>`
      + `<p class="neben">${unterTitel(auftrag)}</p></div>
        ${gerichtListe(eintraege)}
        ${zukaufbare(rezepte).map((x) => zukaufKarte(x, einzeln)).join('')}
        ${kaufKarte(liste.kaufen)}
        ${vorratKarte(liste.vorrat)}
      </div>`,
    leiste: leiste(),
    blatt: offenesDienstBlatt(rezepte),
    aktionen: aktionen(auftrag, liste)
  };
}

export const einkauf = {
  // „Kaufen" für ein Rezept ist eine Handlung und wechselt den Bereich nicht.
  bereich: (rid) => (rid ? null : 'einkauf'),
  titel: () => 'Einkauf',
  zeichne(rid) {
    const auftrag = einkaufsAuftrag(rid);
    if (auftrag.rezepte.length) return listenSeite(auftrag);
    return auftrag.eintraege.length ? nichtsGewaehlt(auftrag.eintraege) : nichtsGeplant();
  },
  verlassen: () => { vorratOffen = false; },
  zuruecksetzen: () => { vorratOffen = false; }
};
