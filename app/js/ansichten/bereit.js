// Bereitstellen: die Teile wählen, die jetzt gekocht werden, Geräte und Zutaten abhaken (Maße: entwurf-vorschau V-C26 bis V-C36).
import { woher, ersetze, verlasse } from '../kern/router.js';
import { adresse } from '../adressen.js';
import { esc, fett, kurz, dauer, tagDatum, anzahl, grossAnfang, portionenText, heute } from '../helfer.js';
import { rezept, baustein, portionen } from '../modell/rezepte.js';
import { terminFuer, menues } from '../modell/plan.js';
import { menueZahlText } from '../modell/portionen.js';
import { posten } from '../modell/tagesplan.js';
import { tagesRechnung, anfangenUm, anfangAngabe, gaengeText } from '../modell/tagesrechnung.js';
import { kocheTeile, merkeStartort, wartetAufAngabe } from '../modell/kochen.js';
import { vorgang } from '../modell/vorgang.js';
import { folgeDauer, LAENGER } from '../modell/kochfolge.js';
import { laufAngabe } from '../modell/laufend.js';
import { erledigeWartenden, verlaengereWartenden } from '../modell/abschluss.js';
import { abgelaufen } from '../modell/timer.js';
import { nachsehZeilen } from '../modell/schrittangaben.js';
import {
  bereitAuswahl, kochtagVon, heuteErledigt, bereitHaken, setzeBereit, bereitZutaten, bereitStand, geraeteZeilen, setzeGeraet, teileZurWahl,
  groessereMenge, losText
} from '../modell/bereit.js';
import { punkt, zutatZeile, teilHakenZeile, warteZeile, timerUnter, restHtml, warnFlaechen, pfeil } from '../ui/bausteine.js';
import { warnung } from '../ui/icons.js';
import { mitRueckgaengig } from '../ui/hinweis.js';
import { schliessen, elternSeite } from './teile/schliessen.js';
import { wartetUnter } from './teile/teilstand.js';
import { teilArbeit, fertigText } from './teile/zeitangabe.js';
import { tonhinweis } from './teile/tonhinweis.js';

// Bereitgestellt wird ein Gericht oder das Menü eines Termins. `paare`: je Gericht { r, auswahl, teile, bausteine (die gewählten) }; Haken und
// Mengen gehören immer dem einzelnen Gericht. In `data-key` heißt ein Teil „rezept/teil", eine Zutat „rezept/teil:stelle".
let gewaehlt = null; // die gewählten Teile („rezept/teil"); null: die Vorauswahl gilt
let von = null; // von wo aus Bereitstellen geöffnet wurde
let wahlOffen = false; // die Teilwahl, wo sie zugeklappt beginnt
let warnungenOffen = false;
let geraeteOffen = false; // am Tablet stehen die Geräte immer offen
const aufgeklappt = new Map(); // wartende Teile (`stufe` → offen); ohne Eintrag steht ein abgelaufener offen da

const alsKey = (r, x) => `${r.id}/${x}`;
/** { r, rest } aus „rezept/teil". */
const ausKey = (key) => { const stelle = key.indexOf('/'); return { r: rezept(key.slice(0, stelle)), rest: key.slice(stelle + 1) }; };
/** Begonnenes ist fest gewählt; ein wartender Teil lässt sich nicht wählen. */
const istGewaehlt = (r, teil) => !!teil.laeuft || (!teil.wartet && (gewaehlt ? gewaehlt.has(alsKey(r, teil.b.id)) : teil.vorgewaehlt));

/** `wann`: „1. Tag", wo das Gericht über mehrere Tage geht. */
function unterzeile(r, teil, wann) {
  const { b, erledigt, tag, laeuft } = teil;
  if (laeuft?.timer) {
    const um = abgelaufen(laeuft.timer);
    return timerUnter(um ? 'läuft · Timer abgelaufen' : `läuft · <span class="nur-breit">Timer </span>noch ${restHtml(laeuft.timer.id)}`, um);
  }
  if (laeuft) return '<small>läuft</small>';
  if (erledigt) return `<small>erledigt${b.vorab?.lagerung ? ` · ${esc(b.vorab.lagerung)}` : ''}</small>`;
  if (teil.wartetAuf) return `<small>${esc(wartetAufAngabe(teil.wartetAuf))}</small>`;
  const vorn = wann || (tag && `geplant für ${tagDatum(tag)}`);
  return `<small>${vorn ? `<span class="ganz">${vorn} ·</span> ` : ''}${teilArbeit(r, b)}</small>`;
}

/** Nachsehen: das Fertig-Zeichen und die Lagerzeile, „5 Min. länger" nach dem Ablauf und „Erledigt". */
function nachsehen(r, { b, wartet }) {
  const knopf = (aktion, inhalt) => `<button type="button" class="umriss" data-aktion="${aktion}" data-key="${esc(alsKey(r, b.id))}">${inhalt}</button>`;
  const zeichen = nachsehZeilen(r, b, wartet.schritt);
  return `${zeichen.map((x) => `<p>${fett(x)}</p>`).join('')}<div class="warteknoepfe">`
    + `${abgelaufen(wartet.timer) ? knopf('wartetLaenger', `<span>Noch nicht fertig</span> <span>${LAENGER} Min. länger</span>`) : ''}`
    + `${knopf('wartetErledigt', wartet.fertig ? 'Erledigt' : 'Timer beenden')}</div>`;
}

/** Zugeklappt vor dem Ablauf gilt danach nicht mehr. */
const stufe = (id, um) => `${id}:${um}`;
const istOffen = (r, { b, wartet }) => { const um = abgelaufen(wartet.timer); return aufgeklappt.get(stufe(alsKey(r, b.id), um)) ?? um; };

function teilZeile(r, teil, wann) {
  const { b, wartet, laeuft } = teil;
  if (!wartet) return teilHakenZeile({ aktion: 'teil', key: alsKey(r, b.id), an: istGewaehlt(r, teil), b, unter: unterzeile(r, teil, wann), fest: !!laeuft });
  return warteZeile({
    aktion: 'wartetAuf', key: alsKey(r, b.id), b, unter: wartetUnter(r, b), zeit: abgelaufen(wartet.timer) && !wartet.timer.ohne ? wartet.timer.id : null,
    offen: istOffen(r, teil), inhalt: nachsehen(r, teil)
  });
}

/** Das Gericht wird schon gekocht (oder ist liegen geblieben): wo es steht, und „Verwerfen". */
const laufKarte = ({ id, titel, stelle, verwerfen }) => `<div class="karte laufkarte"><div class="laufort"><b>${esc(titel)}</b><small>${esc(stelle)}</small></div>
        <button type="button" class="umriss" data-aktion="verwerfen" data-key="${esc(id)}"><span>Verwerfen</span>${verwerfen ? ` <span class="verwirft">${esc(verwerfen)}</span>` : ''}</button></div>`;

const abschnitt = (titel, rechts) => `<div class="abschnitt bereitabschnitt"><h2>${titel}</h2><span>${rechts}</span></div>`;

function mengenZeile(paare) {
  const [satz, ...weitere] = groessereMenge(paare).map(esc);
  return satz ? `<div class="tonhinweis">${warnung}<div><p><b>Größere Menge:</b> ${satz}</p>${weitere.map((x) => `<p>${x}</p>`).join('')}</div></div>` : '';
}

/** Läuft es schon, steht das zuerst; dann, ob der Termin noch zu halten ist und was für Timer und größere Mengen gilt. */
function oben(paare, lauf, warnungen) {
  const gewaehlte = paare.filter((p) => p.bausteine.length);
  const bausteine = gewaehlte.length ? gewaehlte.flatMap((p) => p.bausteine) : paare.flatMap((p) => p.r.bausteine);
  const mitTimer = paare.some((p) => p.teile.some((t) => t.wartet)) || bausteine.some((b) => b.schritte.some((s) => s.timer));
  const inhalt = `${lauf ? laufKarte(lauf) : ''}${warnungen.length ? `<div role="status">${warnFlaechen(warnungen, { offen: warnungenOffen, aktion: 'bereitWarnungen' })}</div>` : ''}`
    + `${mitTimer ? tonhinweis() : ''}${gewaehlte.length ? mengenZeile(gewaehlte) : ''}`;
  return inhalt && `<div class="bereitoben">${inhalt}</div>`;
}

/** Was über der Teilwahl steht: warum nichts oder nur ein Teil des Gerichts vorgewählt ist. */
function einleitung(paare) {
  const [{ auswahl: { fall, tage, nummer } }] = paare;
  if (paare.length === 1 && fall === 'ersterTag') {
    return `<div class="tonhinweis tagehinweis"><p><b>Dieses Gericht kocht man über ${tage} Tage.</b> Vorgewählt ist ${nummer === 1 ? 'der erste' : `der ${nummer}.`} Tag.</p></div>`;
  }
  if (paare.some((p) => p.bausteine.length || p.auswahl.fall === 'gewaehlt')) return '';
  const teile = paare.flatMap((p) => p.teile);
  if (teile.every((t) => t.erledigt)) return '<h2 class="bereitfrage">Alles ist erledigt. Was willst du noch einmal kochen?</h2>';
  const satz = teile.some((t) => t.wartet) ? 'Für heute ist sonst nichts zu tun.' : paare.some((p) => heuteErledigt(p.r)) ? 'Für heute ist alles erledigt.' : 'Für heute steht nichts an.';
  return teile.every((t) => t.erledigt || t.wartet) ? `<h2 class="bereitfrage">${satz}</h2>` : `<h2 class="bereitfrage">${satz} <span class="ganz">Was willst du vorkochen?</span></h2>`;
}

/** Steht aus dem Plan fest, was dran ist, ist die Teilwahl eine Zeile; sonst zeigt sie, was es zu entscheiden gibt. */
const stehtFest = ({ teile, auswahl: { fall, bausteine } }) => (['heute', 'gewaehlt'].includes(fall) || !bausteine.length)
  && teile.every((t) => !t.wartet && (t.vorgewaehlt || !bausteine.includes(t.b)));
const kannZu = (paare, lauf) => !lauf && paare.every(stehtFest) && paare.some((p) => p.auswahl.bausteine.length) && paare.flatMap((p) => p.teile).length > 1;

const anzahlTeile = (n) => anzahl(n, 'Teil', 'Teile');
/** Beim Menü die Gerichte mit der Zahl ihrer Teile, sonst die Teile. */
function wahlZeile(paare, offen) {
  const gewaehlte = paare.filter((p) => p.bausteine.length);
  const namen = paare.length > 1 ? gewaehlte.map((p) => `${kurz(p.r)}: ${anzahlTeile(p.bausteine.length)}`).join(' · ') : gewaehlte.flatMap((p) => p.bausteine.map((b) => b.name)).join(', ');
  return `<button type="button" class="zeile gross-zeile aufklappen wahlzeile" data-aktion="wahlOeffnen" aria-expanded="${offen}">
          <span class="zeile-text"><b>${anzahlTeile(gewaehlte.reduce((n, p) => n + p.bausteine.length, 0))} gewählt</b>${namen ? `<small>${esc(namen)}</small>` : ''}</span>
          <span>${offen ? 'einklappen' : 'ändern'}</span>${pfeil}</button>`;
}

const teilZeilen = ({ r, teile, auswahl }) => teile.map((t) => teilZeile(r, t, auswahl.fall === 'ersterTag' ? `${kochtagVon(r, t.b)}. Tag` : ''));

function teileWahl(paare, zu) {
  const n = paare.reduce((summe, p) => summe + p.bausteine.length, 0);
  const offen = !zu || wahlOffen || !n;
  let karten = [];
  if (offen && paare.length > 1) karten = paare.map((p) => `<h3 class="bereitgericht">${esc(kurz(p.r))}</h3><div class="teilkarte">${teilZeilen(p).join('')}</div>`);
  else if (offen) {
    const zeilen = teilZeilen(paare[0]);
    // Am breiten Tablet stehen die Teile zweispaltig, solange daneben noch keine Zutaten stehen.
    const mitte = n ? zeilen.length : Math.ceil(zeilen.length / 2);
    karten = [zeilen.slice(0, mitte), zeilen.slice(mitte)].filter((x) => x.length).map((x) => `<div class="teilkarte">${x.join('')}</div>`);
  }
  return `<div class="bereitteile">${zu ? '' : abschnitt('Teile', `${n} gewählt`)}
        <div class="teilkarten${paare.length > 1 ? ' menue' : ''}">${zu ? wahlZeile(paare, offen) : ''}${karten.join('')}</div></div>`;
}

/** Beim Menü nennt die Karte das Gericht, sonst Arbeit und Dauer. */
function bausteinKarte(r, b, imMenue) {
  const haken = bereitHaken(r);
  const zeilen = bereitZutaten(r, b).map((x) => zutatZeile({ name: x.name, menge: x.menge, unter: x.unter, kasten: { aktion: 'bereit', key: alsKey(r, x.key), an: haken[x.key] } }));
  return `<div class="karte bereitgruppe"><div class="titelzeile karten-titel">${punkt(b)}<div class="gruppentitel"><h3>${esc(b.name)}</h3>`
    + `<small>${imMenue ? esc(kurz(r)) : teilArbeit(r, b)}</small></div></div>
          <div class="gruppenzeilen">${zeilen.join('')}</div></div>`;
}

/** Am Telefon zugeklappt, am Tablet immer offen (app.css). */
function geraeteTeil(paare) {
  const geraete = geraeteZeilen(paare);
  if (!geraete.length) return '';
  const zeilen = geraete.map(({ name, key, an }) => zutatZeile({ name: grossAnfang(name), kasten: { aktion: 'geraet', key, an } }));
  const [fertig, gesamt] = [geraete.filter((x) => x.an).length, geraete.length];
  return `<div class="bereitgeraete"><div class="nur-tablet">${abschnitt('Geschirr und Geräte', `${fertig} von ${gesamt} bereit`)}</div>
        <div class="karte bereitgruppe geraetegruppe${geraeteOffen ? '' : ' zu'}">
          <button type="button" class="zeile gross-zeile aufklappen nur-telefon" data-aktion="geraeteOeffnen" aria-expanded="${geraeteOffen}">
          <span class="zeile-text"><b>Geschirr und Geräte</b><small>${anzahl(gesamt, 'Ding', 'Dinge')}, ${fertig} bereit</small></span>${pfeil}</button>
          <div class="gruppenzeilen">${zeilen.join('')}</div></div></div>`;
}

function zutatenTeil(paare) {
  const staende = paare.map((p) => bereitStand(p.r, p.bausteine));
  const summe = (was) => staende.reduce((n, x) => n + x[was], 0);
  return `<div class="bereitzutaten">${abschnitt('Zutaten', `${summe('fertig')} von ${summe('gesamt')} bereit`)}
        <div class="bereitgruppen">${paare.flatMap((p) => p.bausteine.map((b) => bausteinKarte(p.r, b, paare.length > 1))).join('')}</div></div>`;
}

/**
 * Oben rechts am Tablet, am Telefon unter dem Titel: wann man anfängt und wann serviert wird; ohne Vorschlag, wie lange die Folge der gewählten
 * Teile dauert (bei einem einzigen wechselt nichts), ohne Wahl der Termin.
 */
function kopfDauer(r, bausteine, lauf, zuSpaet) {
  const zeile = (stark, unter) => `<p class="bereitdauer"><b>${stark}</b><span>${unter}</span></p>`;
  const t = terminFuer(r.gerichte?.[0] ?? r);
  const essen = t ? zeile(`Essen ${tagDatum(t.datum)}`, `um ${esc(t.zeit)}`) : '';
  if (!bausteine.length) return essen;
  const plan = !lauf && t?.datum === heute() ? anfangenUm(r.gerichte?.[0] ?? r) : null;
  const anfang = anfangAngabe(plan, heute(), zuSpaet);
  if (anfang) return zeile(esc(anfang.text), esc(plan.gaenge.length > 1 ? gaengeText(plan.gaenge) : `Essen um ${t.zeit}`));
  const rest = lauf ? folgeDauer(r, bausteine, Date.now(), lauf.id) : folgeDauer(r, bausteine);
  if (!rest) return '';
  const wie = lauf ? 'Noch ca.' : bausteine.length > 1 ? 'Im Wechsel ca.' : 'Ca.';
  return zeile(`${wie} ${dauer(rest.minuten)}`, fertigText({ ...rest, um: rest.fertigUm }));
}

/** „Menü heute 19:00 · für 6 Portionen"; sind sich die Gerichte nicht einig, ohne Zahl. */
function unterTitel(r) {
  const zahl = r.gerichte ? menueZahlText(r) : portionenText(portionen(r));
  const name = r.gerichte && r.datum === heute() ? `Menü heute ${r.zeit}` : kurz(r);
  return `${esc(name)}${zahl && ` · <span class="ganz">für ${zahl}</span>`}`;
}

const kopf = (r, eltern, dauerZeile) => `<div class="titelzeile oben bereitkopf">${schliessen(eltern)}
        <div class="bereittitel"><div><h1>Bereitstellen</h1>
          <p class="neben bereitrezept">${unterTitel(r)}</p></div>
          ${dauerZeile}</div></div>`;

/** Die Warnungen des Plans, die diesen Gerichten heute gelten. */
function warnungenFuer(gerichte, lauf) {
  if (lauf || !gerichte.some((r) => terminFuer(r)?.datum === heute())) return [];
  return (tagesRechnung(posten(), heute())?.warnungen ?? []).filter((w) => w.art === 'essen' && gerichte.some((r) => r.id === w.e.rezept));
}

/** Der Kochmodus nimmt den Platz von Bereitstellen ein: beides zusammen ist ein Schritt zurück. */
function losGehts(r, bausteine) {
  const id = kocheTeile(r, bausteine);
  const v = vorgang(id); // im Menü mit den Teilen der anderen Gerichte
  merkeStartort(v.r, v.bausteine, von);
  ersetze(adresse.kochen(id));
  return false;
}

/** „Erledigt" am wartenden Teil. War es der letzte des Gerichts im Plan, gibt es hier nichts mehr zu tun. */
function erledige(r, b, eltern) {
  const getan = erledigeWartenden(r, b);
  if (!getan) return true;
  mitRueckgaengig(getan.text, getan.rueckgaengig);
  if (!getan.ausDemPlan) return true;
  verlasse(von ?? eltern);
  return false;
}

/** Ein Knopf, der mit seinem Tipp verschwindet, gibt den Fokus an die Zeile seines Teils weiter. */
function fokusNachbar(vorher) {
  if (!vorher || document.activeElement !== document.body) return null;
  const { aktion, key } = vorher;
  const zeile = ['wartetErledigt', 'wartetLaenger'].includes(aktion) ? `:is([data-aktion="wartetAuf"], [data-aktion="teil"])[data-key="${CSS.escape(key)}"]` : null;
  return (zeile && document.querySelector(zeile)) || (zeile || aktion === 'verwerfen' ? document.querySelector('[data-aktion="teil"]:not(:disabled), [data-aktion="losGehts"]') : null);
}

/** Das Menü zu „menue-2026-12-27-1900", sonst das Rezept. */
const wasBereit = (id) => rezept(id) ?? menues().find((m) => m.id === id);

const aktionen = ({ r, paare, bausteine, eltern }) => ({
  bereit: (el) => { const { r: x, rest } = ausKey(el.dataset.key); setzeBereit(x, rest, el.checked); return true; },
  geraet: (el) => { setzeGeraet(paare, el.dataset.key, el.checked); return true; },
  teil: (el) => {
    gewaehlt = new Set(paare.flatMap((p) => p.bausteine.map((b) => alsKey(p.r, b.id))));
    if (el.checked) gewaehlt.add(el.dataset.key); else gewaehlt.delete(el.dataset.key);
    return true;
  },
  wahlOeffnen: () => { wahlOffen = !wahlOffen; return true; },
  geraeteOeffnen: () => {
    geraeteOffen = !geraeteOffen;
    // Die Gruppe steht am Ende der Seite: Aufgeklappt läge sie sonst unter „Los geht's“.
    if (geraeteOffen) setTimeout(() => document.querySelector('.geraetegruppe')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 0); // nach dem Zeichnen und seinem Rollstand
    return true;
  },
  bereitWarnungen: () => { warnungenOffen = !warnungenOffen; return true; },
  wartetAuf: (el) => {
    const { r: x, rest } = ausKey(el.dataset.key);
    const teil = paare.find((p) => p.r === x)?.teile.find((t) => t.b.id === rest);
    if (teil?.wartet) aufgeklappt.set(stufe(el.dataset.key, abgelaufen(teil.wartet.timer)), el.getAttribute('aria-expanded') !== 'true');
    return true;
  },
  wartetLaenger: (el) => { const { r: x, rest } = ausKey(el.dataset.key); aufgeklappt.clear(); verlaengereWartenden(x, baustein(x, rest)); return true; },
  wartetErledigt: (el) => { const { r: x, rest } = ausKey(el.dataset.key); return erledige(x, baustein(x, rest), eltern); },
  losGehts: () => losGehts(r, bausteine)
});

export const bereit = {
  titel: () => 'Bereitstellen',
  takt: true,
  betreten() {
    gewaehlt = null;
    wahlOffen = false;
    warnungenOffen = false;
    geraeteOffen = false;
    aufgeklappt.clear();
    von = woher();
  },
  zeichne(id, liste) {
    const r = wasBereit(id);
    const paare = (r.gerichte ?? [r]).map((x) => {
      const auswahl = bereitAuswahl(x, liste);
      const teile = teileZurWahl(x, auswahl);
      return { r: x, auswahl, teile, bausteine: teile.filter((t) => istGewaehlt(x, t)).map((t) => t.b) };
    });
    const bausteine = paare.flatMap((p) => p.bausteine);
    const eltern = elternSeite(r, r.gerichte ? [] : paare[0].auswahl.liste);
    const lauf = laufAngabe(r);
    const warnungen = warnungenFuer(paare.map((p) => p.r), lauf);
    return {
      html: `${kopf(r, eltern, kopfDauer(r, bausteine, lauf, warnungen.length > 0))}
      <div class="seite eng bereitseite${bausteine.length ? ' zweispaltig' : ' ohnewahl'}">${oben(paare, lauf, warnungen)}
        <div class="bereitlinks">${einleitung(paare)}${teileWahl(paare, kannZu(paare, lauf))}</div>
        ${bausteine.length ? zutatenTeil(paare) + geraeteTeil(paare) : ''}</div>`,
      leiste: {
        hinweis: bausteine.length ? '' : 'Erst einen Teil wählen',
        aktionen: [{ text: losText(lauf && lauf.bausteine, bausteine), symbol: 'kochen', aktion: 'losGehts', aus: !bausteine.length, haupt: true }]
      },
      aktionen: aktionen({ r, paare, bausteine, eltern }),
      fokus: fokusNachbar
    };
  }
};
