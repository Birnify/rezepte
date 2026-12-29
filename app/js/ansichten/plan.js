// Plan-Seite: Wochenleiste, gewählter Tag, Gerichte nach Termin.
import { neuZeichnen } from '../kern/buehne.js';
import { adresse } from '../adressen.js';
import { esc, tagKurz, tagDatum, heute, tageAbHeute, gerichte, kurz, portionenText } from '../helfer.js';
import { rezept, baustein, portionen } from '../modell/rezepte.js';
import { hakeTeilAb } from './teile/teilstand.js';
import { planTeil } from './teile/planteil.js';
import { arbeitText, fertigText, anfangFlaeche } from './teile/zeitangabe.js';
import { posten, postenAmTag, nachGericht, tagOderHeute, tagArt, tagArtText, planGliederung, fortschritt, istUeberfaellig } from '../modell/tagesplan.js';
import { tagesRechnung, esstage, servierZeit } from '../modell/tagesrechnung.js';
import { foto, punkt, pfeil, tagKnopf, tagZeichen, warnFlaechen, LEERER_PLAN } from '../ui/bausteine.js';
import { breit } from '../ui/lage.js';
import { zeilenSymbol } from '../ui/icons.js';
import { merkeRollstand, stelleRollstandHer, vergissRollstand } from '../ui/rollstand.js';
import { wischbar } from '../ui/wischen.js';
import { ziehbar } from '../ui/ziehen.js';
import { mitRueckgaengig } from '../ui/hinweis.js';
import { planEintrag } from '../modell/plan.js';
import { ziehTage, zieheAufTag, ziehTeilTage, zieheTeilAufTag } from '../modell/verteilen.js';
import { bitteUmDauerspeicher } from '../dienste/dauerspeicher.js';
import { ladeGeplanteFotos } from '../dienste/fotos.js';
import { oeffneTermin, terminBlatt, blattAktionen, blattEingaben } from './teile/terminblatt.js';
import { oeffneVerteilen, verteilBlatt, verteilAktionen, verteilEingaben, verteilZiehen } from './teile/verteilblatt.js';
import { entfernen } from './teile/entfernen.js';
import { sicherungsZeile, uebernehmenZeile, sicherungsBlatt, sicherungsAktionen, zeigeGemerktes } from './teile/sicherungsblatt.js';
import { haltLinksFrisch, uebergabeAktionen, uebergabeEingaben } from './teile/uebergabe.js';

let gewaehlterTag = null;
let warnungenOffen = false;

/** Punkt: hier wird gegessen. Ring: hier ist Vorbereitung offen. */
function wochenLeiste(alle, datiert) {
  const tage = tageAbHeute(14).map((iso) => {
    const { essen, vorab } = tagArt(iso, alle, datiert);
    return tagKnopf(iso, iso === tagOderHeute(gewaehlterTag), 'tagAnsehen',
      tagZeichen({ essen, vorab }),
      tagArtText({ essen, vorab }));
  });
  return `<div class="karte"><div class="woche">${tage.join('')}</div></div>`;
}

/** Zwischenzeile je Gericht; darunter seine Teile. */
function gerichtTeile({ e, r, posten: liste }, tag) {
  const wann = e.datum < heute() ? `überfällig, war für ${tagDatum(e.datum)}` : e.datum !== tag ? `für ${tagDatum(e.datum)}` : `Essen ${tag === heute() ? 'heute ' : ''}${servierZeit(e)}`;
  return `<a class="zeile gross-zeile gerichtkopf" href="${esc(adresse.gericht(r.id))}">${foto(r, 'zeilenbild', 'width="48" height="48"')}
      <span class="zeile-text"><b>${esc(kurz(r))}</b><small>${wann} · <span class="ganz">${portionenText(portionen(r))}</span></small></span>${pfeil}</a>`
    + liste.map(({ b, alt, tag: seit, fertig, wartet }) => planTeil(r, b, {
      fertig, wartet, ueberfaelligSeit: alt ? seit : null, aktion: 'teilAbhaken', key: `${r.id}/${b.id}`
    })).join('');
}

/** Was der Tag verlangt: Arbeit und Dauer, wann die Gänge kommen und wann man anfängt (oder das Ende), was danach noch wartet, und die Warnungen. */
function tagesKopf(rechnung, essen) {
  if (!rechnung) return '';
  const { fertig, danach, warnungen } = rechnung;
  const zeiten = essen.filter((x) => x.zeiten);
  const beginn = essen.filter((x) => x.anfang);
  // Mit dem Vorschlag, wann man anfängt, sagt „Jetzt begonnen fertig gegen …“ nichts mehr, außer es gibt noch anderes zu tun.
  const ende = fertig && !(beginn.length && !fertig.begonnen) && fertigText(fertig);
  return `${rechnung.arbeit ? `<p class="tagesarbeit">${arbeitText({ ...rechnung, danach: null }, true)}</p>` : ''}
      ${ende ? `<p class="neben">${fertig.begonnen ? ende[0].toUpperCase() + ende.slice(1) : `Jetzt begonnen ${ende}`}.</p>` : ''}
      ${zeiten.map((x) => `<p class="neben">${esc(x.zeiten)}</p>`).join('')}
      ${beginn.map((x) => anfangFlaeche(x.anfang, essen.length > 1 ? x.name : '')).join('')}
      ${danach ? `<p class="neben">${esc(danach)}</p>` : ''}
      <div role="status">${warnFlaechen(warnungen, { offen: warnungenOffen, aktion: 'planWarnungen' })}</div>`;
}

function tagesKarte(alle, tag, rechnung, essen) {
  const liste = postenAmTag(alle, tag);
  const nichts = `<p>${tag === heute() ? 'Heute' : 'An diesem Tag'} ist nichts zu tun.</p>`;
  return `<div class="karte tageskarte"><div class="tageskopf"><h2>${tag === heute() ? 'Heute' : tagKurz(tag)}</h2>${liste.length ? tagesKopf(rechnung, essen) : nichts}</div>
    ${nachGericht(liste).map((x) => gerichtTeile(x, tag)).join('')}
  </div>`;
}

/** `zeit`: die Uhrzeit aus der Überschrift; isst man dieses Gericht zu einer anderen, steht sie in der Zeile. */
function gerichtZeile(e, zeit) {
  const r = rezept(e.rezept);
  const { fertig, von } = fortschritt(r);
  const unter = [e.datum ? e.zeit !== zeit && esc(e.zeit) : 'ohne Termin', portionenText(portionen(r))].filter(Boolean);
  const stand = e.datum ? `<small>${fertig} von ${von}</small>` : '';
  const angaben = unter.map((x, i) => `<span class="ganz">${x}${i < unter.length - 1 ? ' ·' : ''}</span>`).join(' ');
  return `<div class="wisch" data-wisch="${esc(r.id)}"><span class="wisch-flaeche" aria-hidden="true">Aus dem Plan</span>
    <a class="zeile gross-zeile wisch-zeile" href="${esc(adresse.gericht(r.id))}" draggable="false">
      ${foto(r, 'zeilenbild', 'width="48" height="48" draggable="false"')}
      <span class="zeile-text"><b class="mitpunkten">${esc(kurz(r))}</b><small>${angaben}</small></span>
      ${stand}
      ${pfeil}</a></div>`;
}

const leererPlan = () => `<div class="karte">`
  + `<p class="leer">${LEERER_PLAN}</p>`
  + `<a class="zeile" href="${esc(adresse.rezepte())}">${zeilenSymbol('rezepte')}<span class="zeile-text">Zu den Rezepten</span>${pfeil}</a>`
  + `${uebernehmenZeile('auf dem anderen Gerät „Kopieren“, dann hier tippen')}</div>`;

const terminAbschnitt = ({ datum, zeit, gerichte: amTag }) =>
  `<div class="abschnitt"><h2>${tagKurz(datum)}</h2><span class="neben">${amTag.some(istUeberfaellig) ? 'überfällig' : `Essen um ${esc(zeit)}`}</span></div>
          <div class="karte">${amTag.map((e) => gerichtZeile(e, zeit)).join('')}</div>`;

const knopf = (aktion, text, klasse = '') =>
  `<button type="button" class="${klasse}zeile knopfzeile" data-aktion="${aktion}">${zeilenSymbol('plan')}<b class="zeile-text">${text}</b>${pfeil}</button>`;

/** Steht vor den datierten Abschnitten: Von hier aus bekommen die Gerichte ihren Termin. */
function ohneTermin(offen, hatDatierte) {
  if (!offen.length) return '';
  const erklaerung = '<p class="neben">Ohne Termin bleiben die Gerichte hier liegen, bis du einen Termin setzt oder sie aus dem Plan nimmst.</p>';
  return `<div class="abschnitt"><h2>Noch ohne Termin</h2><span class="neben">${gerichte(offen.length)}</span></div>
          <div class="karte">${offen.map((e) => gerichtZeile(e)).join('')}</div>
          ${offen.length > 1 ? `<div class="karte">${knopf('verteilen', 'Auf Tage verteilen')}${knopf('terminAlle', 'Alle an einem Tag')}</div>` : knopf('terminAlle', 'Termin setzen', 'karte ')}
          ${hatDatierte ? '' : erklaerung}`;
}

function seitenInhalt({ liste, datiert, tage, offen }, alle, ...heutiges) {
  if (!liste.length) return leererPlan() + sicherungsZeile();
  const karte = tagesKarte(alle, ...heutiges);
  const gerichteListe = `<div class="planliste">${ohneTermin(offen, !!datiert.length)}
        ${tage.map(terminAbschnitt).join('')}
        ${sicherungsZeile()}</div>`;
  // Am Tablet steht die Tageskarte rechts neben beidem: erst links zu Ende, dann rechts.
  return wochenLeiste(alle, datiert) + (breit() ? gerichteListe + karte : karte + gerichteListe);
}

/**
 * „Kochen" gilt dem nächsten Essen von heute, beim Menü allen Gerichten. Wird schon daran gekocht, steht „Weiterkochen" in der Zeile
 * darüber; was erst danach zum Termin kam, lässt sich hier dazunehmen: Das Bereitstellen legt es in den laufenden Vorgang.
 */
function kochAktion(tag, essen) {
  const naechstes = tag === heute() && essen.find((x) => x.ziel);
  if (!naechstes) return [];
  const { ziel, kocht, dazu } = naechstes;
  if (!kocht) return [{ text: 'Kochen', symbol: 'kochen', href: adresse.bereit(ziel), haupt: true }];
  if (!dazu.length) return [];
  const [text, wohin] = dazu.length > 1 ? [`${dazu.length} Gerichte dazunehmen`, ziel] : [`${kurz(dazu[0])} dazunehmen`, dazu[0].id];
  return [{ text, symbol: 'kochen', href: adresse.bereit(wohin) }];
}

/**
 * Ein Gericht der Liste halten und auf einen Tag ziehen (Tagesfeld oder Wochenleiste): Es bekommt diesen Termin zu seiner Uhrzeit.
 * Der gewählte Tag der Seite bleibt.
 */
function macheZiehbar(huelle) {
  const rid = huelle.dataset.wisch;
  ziehbar(huelle.querySelector('.wisch-zeile'), {
    ziele: '.woche .tag',
    aufnehmen: () => {
      const r = rezept(rid);
      const e = r && planEintrag(r);
      return e ? { foto: foto(r, 'zeilenbild', 'width="40" height="40" draggable="false"'), name: kurz(r), tage: ziehTage([rid]), eigen: e.datum } : null;
    },
    ablegen: (tag) => {
      const gesetzt = zieheAufTag(rid, tag);
      if (!gesetzt) return;
      bitteUmDauerspeicher();
      ladeGeplanteFotos();
      mitRueckgaengig(gesetzt.text, gesetzt.rueckgaengig);
      neuZeichnen();
    }
  });
}

/** Ein offener Teil der Tageskarte: Er kommt auf einen anderen Tag, der Termin des Gerichts bleibt. Tage, an denen er nicht geht, sind gesperrt. */
function macheTeilZiehbar(zeile) {
  const [rid, bid] = zeile.dataset.teil.split('/');
  ziehbar(zeile.querySelector('.zeile-ziel'), {
    ziele: '.woche .tag',
    aufnehmen: () => {
      const feld = ziehTeilTage(rid, bid);
      const b = feld && baustein(rezept(rid), bid);
      return feld ? { foto: punkt(b), name: b.name, ...feld } : null;
    },
    ablegen: (tag) => {
      const gelegt = zieheTeilAufTag(rid, bid, tag);
      if (!gelegt) return;
      mitRueckgaengig(gelegt.text, gelegt.rueckgaengig);
      neuZeichnen();
    }
  });
}

function nachZeichnen() {
  stelleRollstandHer();
  haltLinksFrisch();
  document.querySelectorAll('.wisch').forEach((huelle) => {
    wischbar(huelle, () => {
      entfernen(huelle.dataset.wisch);
      neuZeichnen();
    });
    macheZiehbar(huelle);
  });
  document.querySelectorAll('.tageskarte .planteil:not(.erledigt)').forEach(macheTeilZiehbar);
  verteilZiehen();
}

export const plan = {
  bereich: 'plan',
  takt: true,
  titel: () => 'Plan',
  betreten: zeigeGemerktes,
  zeichne() {
    merkeRollstand();
    const gliederung = planGliederung();
    const alle = posten();
    const tag = tagOderHeute(gewaehlterTag);
    const rechnung = tagesRechnung(alle, tag);
    const essen = esstage(alle, tag, rechnung?.warnungen ?? []);
    return {
      html: `<div class="seite planseite${gliederung.liste.length ? '' : ' leerseite'}" data-lage>
        <div class="planskopf"><h1>Plan</h1></div>
        ${seitenInhalt(gliederung, alle, tag, rechnung, essen)}
      </div>`,
      leiste: { reiter: true, aktionen: kochAktion(tag, essen) },
      blatt: terminBlatt() || verteilBlatt() || sicherungsBlatt(),
      aktionen: {
        ...blattAktionen(),
        ...verteilAktionen,
        ...sicherungsAktionen,
        ...uebergabeAktionen,
        tagAnsehen: (el) => { gewaehlterTag = el.dataset.key; warnungenOffen = false; return true; },
        planWarnungen: () => { warnungenOffen = !warnungenOffen; return true; },
        terminAlle: () => { oeffneTermin(gliederung.offen.map((e) => e.rezept), true, tagOderHeute(gewaehlterTag)); return true; },
        verteilen: () => { oeffneVerteilen(gliederung.offen.map((e) => e.rezept)); return true; },
        teilAbhaken: (el) => {
          const [rid, bid] = el.dataset.key.split('/');
          hakeTeilAb(rezept(rid), bid, el.checked);
          return true;
        }
      },
      danach: nachZeichnen
    };
  },
  eingaben: { ...blattEingaben, ...verteilEingaben, ...uebergabeEingaben },
  zuruecksetzen() {
    gewaehlterTag = null;
    warnungenOffen = false;
    const woche = document.querySelector('.woche');
    if (woche) woche.scrollLeft = 0;
    vergissRollstand('woche');
  }
};
