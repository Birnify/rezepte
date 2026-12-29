// Plan-Seite: Wochenleiste, gewählter Tag, Gerichte nach Termin.
import { neuZeichnen } from '../kern/buehne.js';
import { adresse } from '../adressen.js';
import { esc, dauer, grossAnfang, tagKurz, tagDatum, heute, tageAbHeute, gerichte, kurz, portionenText } from '../helfer.js';
import { rezept, baustein, portionen } from '../modell/rezepte.js';
import { hakeTeilAb } from './teile/teilstand.js';
import { planTeil } from './teile/planteil.js';
import { umbruch, fertigText, anfangFlaeche } from './teile/zeitangabe.js';
import { posten, tagesListe, zuTun, arbeitDer, tagOderHeute, tagArt, tagArtText, planGliederung, fortschritt, istUeberfaellig } from '../modell/tagesplan.js';
import { tagesRechnung, esstage, servierZeit } from '../modell/tagesrechnung.js';
import { foto, punkt, pfeil, tagKnopf, tagZeichen, warnFlaechen, LEERER_PLAN } from '../ui/bausteine.js';
import { breit } from '../ui/lage.js';
import { zeilenSymbol } from '../ui/icons.js';
import { merkeRollstand, stelleRollstandHer, vergissRollstand } from '../ui/rollstand.js';
import { wischbar } from '../ui/wischen.js';
import { ziehbar } from '../ui/ziehen.js';
import { mitRueckgaengig } from '../ui/hinweis.js';
import { planEintrag, geplant } from '../modell/plan.js';
import { ziehTage, zieheAufTag, ziehTeilTage, zieheTeilAufTag } from '../modell/verteilen.js';
import { bitteUmDauerspeicher } from '../dienste/dauerspeicher.js';
import { ladeGeplanteFotos } from '../dienste/fotos.js';
import { oeffneTermin, terminBlatt, blattAktionen, blattEingaben } from './teile/terminblatt.js';
import { oeffneVerteilen, verteilBlatt, verteilAktionen, verteilEingaben, verteilZiehen } from './teile/verteilblatt.js';
import { entfernen } from './teile/entfernen.js';
import { sicherungsZeile, uebernehmenZeile, sicherungsBlatt, sicherungsAktionen, zeigeGemerktes } from './teile/sicherungsblatt.js';
import { haltLinksFrisch, uebergabeAktionen, uebergabeEingaben } from './teile/uebergabe.js';

let gewaehlterTag = null;
let springZu = null;
let warnungenOffen = null; // der Tag, dessen übrige Warnungen offen stehen
const aufgeklappt = new Map(); // „Tag|Rezept" → offen; ohne Eintrag gilt die Vorgabe

/** Punkt: hier wird gegessen. Ring: hier ist Vorbereitung offen. Ein Tipp springt zum Tag. */
function wochenLeiste(alle, datiert) {
  const tage = tageAbHeute(14).map((iso) => {
    const { essen, vorab } = tagArt(iso, alle, datiert);
    return tagKnopf(iso, iso === tagOderHeute(gewaehlterTag), 'tagAnsehen',
      tagZeichen({ essen, vorab }),
      tagArtText({ essen, vorab }));
  });
  return `<div class="karte"><div class="woche">${tage.join('')}</div></div>`;
}

const nochOffen = (liste) => liste.filter(zuTun);

/** Was am Esstag steht, wenn an ihm selbst kein Teil zu kochen ist. */
function ohneArbeit(r) {
  const { fertig, von } = fortschritt(r);
  if (!von) return 'alles gekauft';
  return fertig === von ? 'alles vorbereitet' : 'Vorbereitung noch offen';
}

/** Was unter dem Namen steht: wofür oder wann, wie lange die offenen Teile dieses Tages dauern, beim Essen die Portionen. */
function gerichtUnter({ e, r, posten: liste }, tag, isst, zeit) {
  const offen = nochOffen(liste);
  const vorbei = e.datum < tag;
  const stand = offen.length ? dauer(arbeitDer(offen)) : liste.some((p) => p.wartet) ? 'wartet noch' : liste.length ? 'erledigt' : ohneArbeit(r);
  const wann = vorbei ? `war für ${tagKurz(e.datum)}` : !isst ? `für ${tagKurz(e.datum)}` : servierZeit(e) !== zeit && `um ${servierZeit(e)}`;
  return umbruch([(offen.some((p) => p.alt) || istUeberfaellig(e)) && '<b class="ueberfaellig">überfällig</b>', wann, stand, isst && portionenText(portionen(r))]);
}

/** Zugeklappt nennt die Zeile die Teile, die an diesem Tag noch dran sind: „2 von 6 Teilen: Füllung, Selleriepüree“; ist es das ganze Gericht, nur „alle 5 Teile“. */
function teileNamen({ r, posten: liste }) {
  const namen = nochOffen(liste).map((p) => p.b.name);
  const von = geplant(r).length;
  if (!namen.length || von < 2) return '';
  return `<small>${namen.length === von ? `alle ${von} Teile` : `${namen.length} von ${von} Teilen: ${esc(namen.join(', '))}`}</small>`;
}

/** Ein Gericht an einem Tag: zugeklappt eine Zeile, aufgeklappt die Teile dieses Tages. Nur unter „Essen" lässt es sich wischen und ziehen. */
function gerichtGruppe(x, { tag, isst, zeit, vorgabe }) {
  const { r, posten: liste } = x;
  const key = `${tag}|${r.id}`;
  const offen = aufgeklappt.get(key) ?? vorgabe;
  const getan = liste.length > 0 && liste.every((p) => p.fertig);
  const zeile = `<button type="button" class="zeile gross-zeile aufklappen${isst ? ' wisch-zeile' : ''}${getan ? ' erledigt' : ''}" data-aktion="gerichtAuf" data-key="${esc(key)}" aria-expanded="${offen}">
      ${foto(r, 'zeilenbild', 'width="48" height="48" draggable="false"')}<span class="zeile-text"><b class="mitpunkten">${esc(kurz(r))}</b><small>${gerichtUnter(x, tag, isst, zeit)}</small>${offen ? '' : teileNamen(x)}</span>${pfeil}</button>`;
  const kopf = isst ? `<div class="wisch" data-wisch="${esc(r.id)}"><span class="wisch-flaeche" aria-hidden="true">Aus dem Plan</span>${zeile}</div>` : zeile;
  const { fertig, von } = fortschritt(r);
  const angaben = [!isst && portionenText(portionen(r)), von > 1 && `${fertig} von ${von} Teilen erledigt`];
  const teile = offen ? `<div class="gruppenteile">${liste.map(({ b, alt, tag: seit, fertig: an, wartet }) => planTeil(r, b, {
    fertig: an, wartet, ueberfaelligSeit: alt ? seit : null, aktion: 'teilAbhaken', key: `${r.id}/${b.id}`
  })).join('')}<a class="zeile gross-zeile" href="${esc(adresse.gericht(r.id))}"><span class="zeile-text">Ganzes Gericht${angaben.some(Boolean) ? `<small>${umbruch(angaben)}</small>` : ''}</span>${pfeil}</a></div>` : '';
  return `<div class="gerichtgruppe">${kopf}${teile}</div>`;
}

/** `dazu`: HTML zwischen Überschrift und Gerichten, beim Essen der Beginn. */
const gruppe = (titel, vorab, liste, angaben, dazu = '') => (liste.length
  ? `<section class="tagesgruppe${vorab ? ' vorab' : ''}"><h3><i class="esstag${vorab ? ' vorab' : ''}"></i>${titel}</h3>${dazu}${liste.map((x) => gerichtGruppe(x, { ...angaben, isst: !vorab })).join('')}</section>` : '');

/** Wann man für das Essen anfängt; es steht beim Essen, weil die Vorbereitungen für später nicht eingerechnet sind. Heute als Fläche, sonst als Zeile. */
const beginn = (termine, heutig) => termine.filter((x) => x.anfang).map(({ anfang, name }) => {
  const wovon = termine.length > 1 ? name : '';
  return heutig ? anfangFlaeche(anfang, wovon) : `<p class="neben gruppenzeile">${wovon ? `${esc(wovon)}: ` : ''}${esc(anfang.text)}</p>`;
}).join('');

/** Arbeit und Dauer des Tages; stehen Essen und Vorbereitung an, wie viel davon Vorbereitung ist. */
function tagesArbeit(rechnung, essen, vorab) {
  if (!rechnung?.arbeit) return '';
  const spaeter = essen.length ? arbeitDer(vorab.flatMap((x) => nochOffen(x.posten))) : 0;
  const { insgesamt, laeuftBis, arbeit } = rechnung;
  return umbruch([`${dauer(arbeit)} Arbeit`, spaeter > 0 && spaeter < arbeit && `davon ${dauer(spaeter)} Vorbereiten`,
    laeuftBis ? `läuft bis ${laeuftBis}` : insgesamt != null && `${dauer(insgesamt)} insgesamt`]);
}

/** Rechts neben dem Datum: Essenszeit oder dass nur vorbereitet wird. */
function tagesStand(tag, essen, vorab, zeit) {
  if (zeit) return `Essen um ${zeit}`;
  if (essen.length) return '';
  const liste = vorab.flatMap((x) => x.posten);
  if (nochOffen(liste).length) return 'nur Vorbereitung';
  return liste.length && liste.every((p) => p.fertig) ? 'alles erledigt' : '';
}

/** „Danach kühlt noch: Schokoladencreme 4 Std."; Zahl und Einheit bleiben in einer Zeile. */
const danachText = (danach) => esc(danach.replace(/(\d) (?=Std|Min)/g, '$1\u00a0'));

/** Was über den Gerichten steht: das Ende (nur heute) und die Warnungen. */
function tagesHinweise(tag, rechnung, mitBeginn) {
  if (!rechnung) return '';
  const { fertig, warnungen } = rechnung;
  // Mit dem Vorschlag, wann man anfängt, sagt „Jetzt begonnen fertig gegen …“ nichts mehr, außer es wird schon gekocht.
  const ende = fertig && !(mitBeginn && !fertig.begonnen) && fertigText(fertig);
  const inhalt = [
    ende && `<p class="neben">${fertig.begonnen ? grossAnfang(ende) : `Jetzt begonnen ${ende}`}.</p>`,
    warnungen.length && `<div role="status">${warnFlaechen(warnungen, { offen: warnungenOffen === tag, aktion: 'planWarnungen', key: tag })}</div>`
  ].filter(Boolean).join('');
  return inhalt && `<div class="tageskopf">${inhalt}</div>`;
}

/** Ein Tag: Überschrift mit Essenszeit und Arbeit, darunter Essen und Vorbereiten. */
function tagesAbschnitt({ tag, essen, vorab }, alle) {
  const heutig = tag === heute();
  const rechnung = tagesRechnung(alle, tag);
  const termine = esstage(alle, tag, rechnung?.warnungen ?? []);
  const zeit = essen.filter((x) => x.e.datum === tag).map((x) => x.e.zeit).sort()[0];
  const nachGang = [...essen].sort((a, b) => servierZeit(a.e).localeCompare(servierZeit(b.e)));
  const alles = [...essen, ...vorab];
  const anfang = beginn(termine, heutig);
  const danach = rechnung?.danach ? `<p class="neben gruppenzeile">${danachText(rechnung.danach)}</p>` : '';
  const arbeit = tagesArbeit(rechnung, essen, vorab);
  const leer = alles.length ? '' : `<p class="leer">${heutig ? 'Heute ist nichts zu tun.' : 'Nichts geplant.'}</p>`;
  // Ein einziges Gericht heute steht offen da, solange etwas zu tun ist.
  const angaben = { tag, zeit, vorgabe: heutig && alles.length === 1 && nochOffen(alles[0].posten).length > 0 };
  return `<section class="plantag" id="tag-${tag}"><div class="tagestitel"><h2 tabindex="-1">${heutig ? 'Heute' : tagKurz(tag)}</h2><span class="neben">${esc(tagesStand(tag, essen, vorab, zeit))}</span>${arbeit ? `<p class="neben">${arbeit}</p>` : ''}</div>
      <div class="karte tageskarte">${tagesHinweise(tag, rechnung, !!anfang)}${leer}
      ${gruppe('Essen', false, nachGang, angaben, anfang + (vorab.length ? '' : danach))}${gruppe(essen.length ? 'Vorbereiten für später' : 'Vorbereiten', true, vorab, angaben, danach)}</div></section>`;
}

/** Ein Gericht ohne Termin; der Tipp führt zur Gerichtseite. */
function gerichtZeile(e) {
  const r = rezept(e.rezept);
  return `<div class="wisch" data-wisch="${esc(r.id)}"><span class="wisch-flaeche" aria-hidden="true">Aus dem Plan</span>
    <a class="zeile gross-zeile wisch-zeile" href="${esc(adresse.gericht(r.id))}" draggable="false">
      ${foto(r, 'zeilenbild', 'width="48" height="48" draggable="false"')}
      <span class="zeile-text"><b class="mitpunkten">${esc(kurz(r))}</b><small>${portionenText(portionen(r))}</small></span>
      ${pfeil}</a></div>`;
}

const leererPlan = () => `<div class="karte">`
  + `<p class="leer">${LEERER_PLAN}</p>`
  + `<a class="zeile" href="${esc(adresse.rezepte())}">${zeilenSymbol('rezepte')}<span class="zeile-text">Zu den Rezepten</span>${pfeil}</a>`
  + `${uebernehmenZeile('auf dem anderen Gerät „Kopieren“, dann hier tippen')}</div>`;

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

function seitenInhalt({ liste, datiert, offen }, alle) {
  if (!liste.length) return leererPlan() + sicherungsZeile();
  const [erster, ...weitere] = tagesListe(alle, datiert, gewaehlterTag).map((x) => tagesAbschnitt(x, alle));
  const ohne = ohneTermin(offen, !!datiert.length);
  // Am Tablet stehen die Tage rechts; links zu Ende, dann rechts.
  return wochenLeiste(alle, datiert) + (breit()
    ? `<div class="planliste">${ohne}${sicherungsZeile()}</div><div class="tagesliste">${erster}${weitere.join('')}</div>`
    : `${erster}${ohne}${weitere.join('')}${sicherungsZeile()}`);
}

/**
 * „Kochen" gilt dem nächsten Essen von heute, beim Menü allen Gerichten. Wird schon daran gekocht, steht „Weiterkochen" in der Zeile
 * darüber; was erst danach zum Termin kam, lässt sich hier dazunehmen: Das Bereitstellen legt es in den laufenden Vorgang.
 */
function kochAktion(essen) {
  const naechstes = essen.find((x) => x.ziel);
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

/** Nach einem Tipp in der Wochenleiste rollt die Seite zum Tag; der Bildschirmleser liest dort ab der Überschrift weiter. */
function springe() {
  const abschnitt = springZu && document.getElementById(`tag-${springZu}`);
  springZu = null;
  if (!abschnitt) return null;
  abschnitt.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  return abschnitt.querySelector('h2');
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
    const essen = esstage(alle, heute(), tagesRechnung(alle, heute())?.warnungen ?? []);
    return {
      html: `<div class="seite planseite${gliederung.liste.length ? '' : ' leerseite'}" data-lage>
        <div class="planskopf"><h1>Plan</h1></div>
        ${seitenInhalt(gliederung, alle)}
      </div>`,
      leiste: { reiter: true, aktionen: kochAktion(essen) },
      blatt: terminBlatt() || verteilBlatt() || sicherungsBlatt(),
      aktionen: {
        ...blattAktionen(),
        ...verteilAktionen,
        ...sicherungsAktionen,
        ...uebergabeAktionen,
        tagAnsehen: (el) => { gewaehlterTag = el.dataset.key; springZu = gewaehlterTag; return true; },
        gerichtAuf: (el) => { aufgeklappt.set(el.dataset.key, el.getAttribute('aria-expanded') !== 'true'); return true; },
        planWarnungen: (el) => { warnungenOffen = warnungenOffen === el.dataset.key ? null : el.dataset.key; return true; },
        terminAlle: () => { oeffneTermin(gliederung.offen.map((e) => e.rezept), true, tagOderHeute(gewaehlterTag)); return true; },
        verteilen: () => { oeffneVerteilen(gliederung.offen.map((e) => e.rezept)); return true; },
        teilAbhaken: (el) => {
          const [rid, bid] = el.dataset.key.split('/');
          hakeTeilAb(rezept(rid), bid, el.checked);
          return true;
        }
      },
      danach: nachZeichnen,
      fokus: springe
    };
  },
  eingaben: { ...blattEingaben, ...verteilEingaben, ...uebergabeEingaben },
  zuruecksetzen() {
    gewaehlterTag = null;
    warnungenOffen = null;
    aufgeklappt.clear();
    const woche = document.querySelector('.woche');
    if (woche) woche.scrollLeft = 0;
    vergissRollstand('woche');
  }
};
