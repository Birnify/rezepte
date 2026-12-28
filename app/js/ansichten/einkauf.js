// Einkauf: eine Liste, zwei Ansichten (konzept-verbesserung.md 7.1). „Bestellen": Gerichte wählen, entscheiden, an die Einkaufsdienste geben;
// „Im Laden": abstreichen (teile/ladenliste.js). Maße: entwurf-vorschau V-D01 bis V-D36.
import { adresse } from '../adressen.js';
import { esc, tagKurz, tagDatum, mengeText, gerichte, portionenText, kurz, anzahl } from '../helfer.js';
import { rezept, portionen, andereZahl } from '../modell/rezepte.js';
import { planEintrag, terminFuer, waehleFuerEinkauf } from '../modell/plan.js';
import { einkaufsWahl, erstSpaeter, setzeZukauf, herkunftText } from '../modell/einkauf.js';
import { zukaufWahlen } from '../modell/zukaufwahl.js';
import { einkaufsBild, istOffen, offeneZeilen, setzeAuswahl } from '../modell/gedeckt.js';
import { ladenZeile } from '../modell/laden.js';
import { einkaufsAuftrag, gebrauchtAb } from '../modell/einkaufsauftrag.js';
import { einkaufsAnsicht, waehleAnsicht, einkaufsRolle, merkeEinkaufsRolle } from '../modell/einkaufsblick.js';
import { EINKAUFSDIENSTE } from '../dienste/einkaufsdienste.js';
import { punkt, pfeil, zutatZeile, fotoHakenZeile } from '../ui/bausteine.js';
import { zurueckZeile } from '../ui/leisten.js';
import { hinweis } from '../ui/hinweis.js';
import { merkeRollstand, stelleRollstandHer } from '../ui/rollstand.js';
import { einkaufsBlatt, oeffneDienst, blattAktionen } from './teile/einkaufsblatt.js';
import { ladenListe, streiche, nachDemLaden, ladenFokus, beendeLaden } from './teile/ladenliste.js';

let vorratOffen = false;
let rolltHin = false; // beim Betreten: an die Stelle, an der die Liste zuletzt stand
let rollUhr = null; // läuft nach dem Rollen; dann wird die Stelle gemerkt

// ---------- Rollstand ----------

const merkeStelle = () => merkeEinkaufsRolle(window.scrollY);
const gerollt = () => { clearTimeout(rollUhr); rollUhr = setTimeout(merkeStelle, 200); };
/** Nur die Liste des Plans hat eine gemerkte Stelle; „Kaufen" für ein Rezept beginnt immer oben. */
function verfolgeRolle() {
  rolltHin = true;
  window.addEventListener('scroll', gerollt, { passive: true });
}
function beendeRolle() {
  window.removeEventListener('scroll', gerollt);
  clearTimeout(rollUhr);
  rollUhr = null;
  rolltHin = false;
}

// ---------- Kopf ----------

function umschalter() {
  const knoepfe = [['bestellen', 'Bestellen'], ['laden', 'Im Laden']].map(([k, text]) =>
    `<button type="button" data-aktion="ansicht" data-key="${k}" aria-pressed="${k === einkaufsAnsicht()}">${text}</button>`);
  return `<div class="umschalter ansichtswahl" role="group" aria-label="Ansicht">${knoepfe.join('')}</div>`;
}

/** Unter der Überschrift in „Bestellen": für welches Gericht oder wie viele, und ab wann gebraucht. */
function unterTitel({ fest, rezepte, eintraege }) {
  if (fest) {
    const t = terminFuer(fest);
    return `${portionenText(portionen(fest))} · ${t ? `für ${tagKurz(t.datum)}` : planEintrag(fest) ? 'ohne Termin' : 'nicht im Plan'}`;
  }
  const erster = gebrauchtAb(rezepte);
  return `${rezepte.length} von ${gerichte(eintraege.length, 'Gerichten')}${erster ? ` · gebraucht ab ${tagKurz(erster)}` : ''}`;
}

const kopf = (fest, unter) => `<div class="einkaufskopf"><div class="kopftext"><h1>${fest ? `Einkauf für ${esc(kurz(fest))}` : 'Einkauf'}</h1>`
  + `<p class="neben">${unter}</p></div>${umschalter()}</div>`;

// ---------- Bestellen ----------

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

/** Eine der beiden Antworten: die ganze Zeile ist das Feld, rechts der Ring. Der Titel hält den Platz der fetten Schrift frei, damit nichts springt. */
function kaufWahl({ r, b }, wert, { titel, folgen }, an) {
  const key = `${r.id}/${b.id}`;
  return `<label class="zeile kaufwahl"><input type="radio" class="cb" name="zukauf-${esc(key)}" id="zukauf-${esc(key)}-${wert}" value="${wert}" `
    + `data-wahl="zukauf" data-key="${esc(key)}"${an ? ' checked' : ''}><span class="zeile-text"><span class="wahltitel" data-fett="${esc(titel)}"><span>${esc(titel)}</span></span>`
    + `${folgen.map((x) => `<small>${esc(x)}</small>`).join('')}</span><span class="wahlring" aria-hidden="true"></span></label>`;
}

/** „Selbst machen oder zukaufen?": eine Karte für alle Teile, je Teil eine Radiogruppe; „Zukaufen" steht oben (plan/zukauf.md). */
function zukaufKarte(wahlen) {
  if (!wahlen.length) return '';
  const teile = wahlen.map((x) => {
    const name = [x.b.name, x.fuer].filter(Boolean).join(' ');
    return `<div class="zukaufteil" role="radiogroup" aria-label="${esc(name)}"><div class="zeile gross-zeile">${punkt(x.b)}`
      + `<span class="zeile-text"><b>${esc(x.b.name)}</b>${x.fuer ? `<small>${esc(x.fuer)}</small>` : ''}</span></div>`
      + `${kaufWahl(x, 'kaufen', x.zukaufen, x.kaufen)}${kaufWahl(x, 'selbst', x.selbst, !x.kaufen)}</div>`;
  });
  return `<div class="karte zukaufkarte"><div class="kartenkopf"><h2>Selbst machen oder zukaufen?</h2></div>${teile.join('')}</div>`;
}

/** Der Haken heißt „brauche ich", im Vorrat „fehlt". Was im Wagen liegt, hat keinen. Steht ein Rest da, ist es die Menge, die noch fehlt. */
function zutat(x) {
  const zeile = ladenZeile(x);
  if (x.zustand === 'wagen') return zutatZeile({ ...zeile, stand: 'im Wagen' });
  // `zeile.unter` trägt Rest und Ersatz („oder …"); ohne Rest steht davor, woher der Bedarf kommt.
  const woher = x.zustand === 'rest' ? '' : (x.ausVorrat ? (istOffen(x) ? 'steht auf der Liste' : '') : herkunftText(x));
  const unter = [woher, zeile.unter].filter(Boolean).join(' · ');
  return zutatZeile({ ...zeile, unter, kasten: { aktion: 'waehlen', key: x.key, an: istOffen(x) } });
}

function kaufKarte(kaufen) {
  const n = kaufen.filter(istOffen).length;
  const imWagen = kaufen.filter((x) => x.zustand === 'wagen').length;
  return `<div class="karte einkaufsliste"><div class="kartenkopf"><h2>Zu kaufen</h2><span class="neben">${imWagen ? `${n} offen, ${imWagen} im Wagen` : `${n} von ${kaufen.length} ausgewählt`}</span></div>`
    + `${kaufen.map(zutat).join('')}</div>`;
}

function vorratKarte(vorrat) {
  if (!vorrat.length) return '';
  return `<div class="karte einkaufsvorrat"><button type="button" class="zeile aufklappen" data-aktion="vorrat" aria-expanded="${vorratOffen}">`
    + `<span class="zeile-text"><b>Aus dem Vorrat</b><small>${anzahl(vorrat.length, 'Zutat', 'Zutaten')}, Haken setzen, was fehlt</small></span>${pfeil}</button>`
    + `${vorratOffen ? vorrat.map(zutat).join('') : ''}</div>`;
}

const bestellen = ({ rezepte, eintraege, einzeln }, bild) => `<div class="bestellen">
        <div class="einkaufswahl">${gerichtListe(eintraege)}${zukaufKarte(zukaufWahlen(rezepte, einzeln))}</div>
        ${kaufKarte(bild.kaufen)}
        ${vorratKarte(bild.vorrat)}</div>`;

// ---------- Aktionen ----------

/** Die Radiofelder der Zukauf-Karte (`data-wahl`): Die Liste rechnet sofort mit. */
const wahlen = {
  zukauf: (el) => {
    const [rid, bid] = el.dataset.key.split('/');
    setzeZukauf(rid, bid, el.value === 'kaufen');
    return true;
  }
};

const gerichtWahl = (el) => { waehleFuerEinkauf(el.dataset.key, el.checked); return true; };
/** Die Ansicht zu wechseln führt nirgendwohin: Man bleibt auf der Seite. */
const ansicht = (el) => { beendeLaden(); waehleAnsicht(el.dataset.key); return true; };

const dienstAktion = (dienst, rezepte, bild) => async () => {
  if (dienst.art === 'blatt') { oeffneDienst(dienst); return true; }
  const zeilen = offeneZeilen(bild);
  if (!zeilen.length) return hinweis('Auf der Liste ist nichts mehr offen.');
  await dienst.uebergeben({ rezepte, zeilen });
};

const aktionen = ({ rezepte, stand }, bild) => ({
  ansicht,
  gerichtWahl,
  vorrat: () => { vorratOffen = !vorratOffen; return true; },
  waehlen: (el) => { setzeAuswahl(stand, el.dataset.key, el.checked); return true; },
  imWagen: (el) => streiche(stand, el.dataset.key),
  ...blattAktionen,
  ...Object.fromEntries(EINKAUFSDIENSTE.map((d) => [`an-${d.id}`, dienstAktion(d, rezepte, bild)]))
});

// ---------- Seiten ----------

const nichtsGeplant = () => ({
  html: `<div class="seite einkaufseite leerseite"><h1>Einkauf</h1><div class="karte"><p class="leer">Noch nichts einzukaufen. Die Liste entsteht aus den Gerichten im Plan.</p>`
    + `<a class="zeile" href="${esc(adresse.plan())}"><span class="zeile-text">Zum Plan</span>${pfeil}</a></div></div>`,
  leiste: { reiter: true }
});

function nichtsGewaehlt(auftrag) {
  const imLaden = einkaufsAnsicht() === 'laden';
  const satz = imLaden ? 'Kein Gericht gewählt. Unter „Bestellen" hakst du an, wofür du einkaufen willst.' : 'Kein Gericht gewählt. Hake oben an, wofür du einkaufen willst.';
  return {
    html: `<div class="seite einkaufseite">${kopf(null, unterTitel(auftrag))}<div class="bestellen"><div class="einkaufswahl">${imLaden ? '' : gerichtListe(auftrag.eintraege)}</div>
        <div class="karte einkaufsliste"><p class="leer">${satz}</p></div></div></div>`,
    leiste: imLaden ? { reiter: true } : leiste(true),
    aktionen: { ansicht, gerichtWahl }
  };
}

function listenSeite(auftrag) {
  const { fest, rezepte, stand } = auftrag;
  const bild = einkaufsBild(stand);
  const imLaden = einkaufsAnsicht() === 'laden';
  const laden = imLaden && ladenListe(bild);
  return {
    // Nur die Liste für ein einzelnes Rezept ist eine Unterseite mit Zurück; sonst führt sie zur Elternseite.
    html: `${fest ? zurueckZeile(planEintrag(fest) ? adresse.gericht(fest.id) : adresse.rezept(fest.id)) : ''}<div class="seite einkaufseite${fest ? ' eng' : ''}">
        ${kopf(fest, imLaden ? laden.kopf : unterTitel(auftrag))}
        ${imLaden ? laden.html : bestellen(auftrag, bild)}
      </div>`,
    leiste: imLaden ? { reiter: true } : leiste(),
    wach: imLaden,
    blatt: einkaufsBlatt({ rezepte, bild, zeile: zutat }),
    aktionen: aktionen(auftrag, bild),
    wahlen,
    fokus: ladenFokus
  };
}

export const einkauf = {
  // „Kaufen" für ein Rezept ist eine Handlung und wechselt den Bereich nicht.
  bereich: (rid) => (rid ? null : 'einkauf'),
  titel: () => 'Einkauf',
  betreten(rid) {
    beendeRolle();
    beendeLaden();
    if (!rid) verfolgeRolle();
  },
  zeichne(rid) {
    merkeRollstand();
    const auftrag = einkaufsAuftrag(rid);
    const seite = auftrag.rezepte.length ? listenSeite(auftrag) : auftrag.eintraege.length ? nichtsGewaehlt(auftrag) : nichtsGeplant();
    return {
      ...seite,
      danach() {
        stelleRollstandHer();
        if (rolltHin) window.scrollTo(0, einkaufsRolle());
        rolltHin = false;
        nachDemLaden();
      }
    };
  },
  verlassen() {
    if (rollUhr) merkeStelle();
    beendeRolle();
    beendeLaden();
    vorratOffen = false;
  },
  zuruecksetzen: () => { vorratOffen = false; }
};
