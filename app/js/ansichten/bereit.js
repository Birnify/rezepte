// Bereitstellen: die Teile wählen, die jetzt gekocht werden, Geräte und Zutaten abhaken (Maße: entwurf-vorschau V-C26 bis V-C36).
import { woher, ersetze, verlasse } from '../kern/router.js';
import { adresse } from '../adressen.js';
import { esc, fett, kurz, dauer, tagDatum, anzahl, grossAnfang, portionenText } from '../helfer.js';
import { rezept, baustein, portionen } from '../modell/rezepte.js';
import { terminFuer } from '../modell/plan.js';
import { kocheTeile, merkeStartort, wartetAufAngabe } from '../modell/kochen.js';
import { vorgang } from '../modell/vorgang.js';
import { folgeDauer, LAENGER } from '../modell/kochfolge.js';
import { laufAngabe } from '../modell/laufend.js';
import { erledigeWartenden, verlaengereWartenden } from '../modell/abschluss.js';
import { abgelaufen } from '../modell/timer.js';
import { nachsehZeilen } from '../modell/schrittangaben.js';
import {
  bereitAuswahl, kochtagVon, heuteErledigt, bereitHaken, setzeBereit, bereitZutaten, bereitStand, geraeteStand, teileZurWahl, geraeteFuer, geraetSchluessel,
  groessereMenge, losText
} from '../modell/bereit.js';
import { punkt, hakenZeile, teilHakenZeile, warteZeile, timerUnter, restHtml, pfeil } from '../ui/bausteine.js';
import { warnung } from '../ui/icons.js';
import { mitRueckgaengig } from '../ui/hinweis.js';
import { schliessen, elternSeite } from './teile/schliessen.js';
import { wartetUnter } from './teile/teilstand.js';
import { teilArbeit, fertigText } from './teile/zeitangabe.js';
import { tonhinweis } from './teile/tonhinweis.js';

let gewaehlt = null; // IDs der gewählten Teile; null: die Vorauswahl gilt
let von = null; // von wo aus Bereitstellen geöffnet wurde
let wahlOffen = false; // die Teilwahl, wo sie zugeklappt beginnt
let geraeteOffen = false; // am Tablet stehen die Geräte immer offen
const aufgeklappt = new Map(); // wartende Teile (`stufe` → offen); ohne Eintrag steht ein abgelaufener offen da

/** Begonnenes ist fest gewählt; ein wartender Teil lässt sich nicht wählen. */
const istGewaehlt = (teil) => !!teil.laeuft || (!teil.wartet && (gewaehlt ? gewaehlt.has(teil.b.id) : teil.vorgewaehlt));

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
  const knopf = (aktion, inhalt) => `<button type="button" class="umriss" data-aktion="${aktion}" data-key="${esc(b.id)}">${inhalt}</button>`;
  const zeichen = nachsehZeilen(r, b, wartet.schritt);
  return `${zeichen.map((x) => `<p>${fett(x)}</p>`).join('')}<div class="warteknoepfe">`
    + `${abgelaufen(wartet.timer) ? knopf('wartetLaenger', `<span>Noch nicht fertig</span> <span>${LAENGER} Min. länger</span>`) : ''}`
    + `${knopf('wartetErledigt', wartet.fertig ? 'Erledigt' : 'Timer beenden')}</div>`;
}

/** Zugeklappt vor dem Ablauf gilt danach nicht mehr. */
const stufe = (id, um) => `${id}:${um}`;
const istOffen = ({ b, wartet }) => { const um = abgelaufen(wartet.timer); return aufgeklappt.get(stufe(b.id, um)) ?? um; };

function teilZeile(r, teil, wann) {
  const { b, wartet, laeuft } = teil;
  if (!wartet) return teilHakenZeile({ aktion: 'teil', key: b.id, an: istGewaehlt(teil), b, unter: unterzeile(r, teil, wann), fest: !!laeuft });
  return warteZeile({
    aktion: 'wartetAuf', key: b.id, b, unter: wartetUnter(r, b), zeit: abgelaufen(wartet.timer) ? wartet.timer.id : null,
    offen: istOffen(teil), inhalt: nachsehen(r, teil)
  });
}

/** Das Gericht wird schon gekocht (oder ist liegen geblieben): wo es steht, und „Verwerfen". */
const laufKarte = ({ id, titel, stelle, verwerfen }) => `<div class="karte laufkarte"><div class="laufort"><b>${esc(titel)}</b><small>${esc(stelle)}</small></div>
        <button type="button" class="umriss" data-aktion="verwerfen" data-key="${esc(id)}"><span>Verwerfen</span>${verwerfen ? ` <span class="verwirft">${esc(verwerfen)}</span>` : ''}</button></div>`;

const abschnitt = (titel, rechts) => `<div class="abschnitt bereitabschnitt"><h2>${titel}</h2><span>${rechts}</span></div>`;

function mengenZeile(r) {
  const [satz, ...weitere] = groessereMenge(r);
  return satz ? `<div class="tonhinweis">${warnung}<div><p><b>Größere Menge:</b> ${satz}</p>${weitere.map((x) => `<p>${x}</p>`).join('')}</div></div>` : '';
}

/** Läuft es schon, steht das zuerst; dann, was für die Timer der gewählten und wartenden Teile und für größere Mengen gilt. */
function oben(r, teile, bausteine, lauf) {
  const mitTimer = teile.some((t) => t.wartet) || (bausteine.length ? bausteine : r.bausteine).some((b) => b.schritte.some((s) => s.timer));
  const inhalt = `${lauf ? laufKarte(lauf) : ''}${mitTimer ? tonhinweis() : ''}${bausteine.length ? mengenZeile(r) : ''}`;
  return inhalt && `<div class="bereitoben">${inhalt}</div>`;
}

/** Was über der Teilwahl steht: warum nichts oder nur ein Teil des Gerichts vorgewählt ist. */
function einleitung(r, teile, { fall, bausteine, tage, nummer }) {
  if (fall === 'ersterTag') {
    return `<div class="tonhinweis tagehinweis"><p><b>Dieses Gericht kocht man über ${tage} Tage.</b> Vorgewählt ist ${nummer === 1 ? 'der erste' : `der ${nummer}.`} Tag.</p></div>`;
  }
  if (bausteine.length || fall === 'gewaehlt') return '';
  if (teile.every((t) => t.erledigt)) return '<h2 class="bereitfrage">Alles ist erledigt. Was willst du noch einmal kochen?</h2>';
  const satz = teile.some((t) => t.wartet) ? 'Für heute ist sonst nichts zu tun.' : heuteErledigt(r) ? 'Für heute ist alles erledigt.' : 'Für heute steht nichts an.';
  return teile.every((t) => t.erledigt || t.wartet) ? `<h2 class="bereitfrage">${satz}</h2>` : `<h2 class="bereitfrage">${satz} <span class="ganz">Was willst du vorkochen?</span></h2>`;
}

/** Steht aus dem Plan fest, was dran ist, ist die Teilwahl eine Zeile; sonst zeigt sie, was es zu entscheiden gibt. */
const kannZu = (teile, { fall, bausteine }, lauf) => ['heute', 'gewaehlt'].includes(fall) && !lauf && teile.length > 1 && bausteine.length > 0
  && teile.every((t) => !t.wartet && (t.vorgewaehlt || !bausteine.includes(t.b)));

function wahlZeile(bausteine, offen) {
  return `<button type="button" class="zeile gross-zeile aufklappen wahlzeile" data-aktion="wahlOeffnen" aria-expanded="${offen}">
          <span class="zeile-text"><b>${anzahl(bausteine.length, 'Teil', 'Teile')} gewählt</b>${bausteine.length ? `<small>${esc(bausteine.map((b) => b.name).join(', '))}</small>` : ''}</span>
          <span>${offen ? 'einklappen' : 'ändern'}</span>${pfeil}</button>`;
}

function teileWahl(r, teile, bausteine, auswahl, zu) {
  const offen = !zu || wahlOffen || !bausteine.length;
  const zeilen = offen ? teile.map((t) => teilZeile(r, t, auswahl.fall === 'ersterTag' ? `${kochtagVon(r, t.b)}. Tag` : '')) : [];
  // Am breiten Tablet stehen die Teile zweispaltig, solange daneben noch keine Zutaten stehen.
  const mitte = bausteine.length ? zeilen.length : Math.ceil(zeilen.length / 2);
  const karten = [zeilen.slice(0, mitte), zeilen.slice(mitte)].filter((x) => x.length);
  return `<div class="bereitteile">${zu ? '' : abschnitt('Teile', `${bausteine.length} gewählt`)}
        <div class="teilkarten">${zu ? wahlZeile(bausteine, offen) : ''}${karten.map((x) => `<div class="teilkarte">${x.join('')}</div>`).join('')}</div></div>`;
}

function bausteinKarte(r, b, haken) {
  const zeilen = bereitZutaten(r, b).map((x) => hakenZeile({ aktion: 'bereit', key: x.key, an: haken[x.key], name: x.name, unter: x.unter, rechts: x.menge || ' ' }));
  return `<div class="karte bereitgruppe"><div class="titelzeile karten-titel">${punkt(b)}<div class="gruppentitel"><h3>${esc(b.name)}</h3>`
    + `<small>${teilArbeit(r, b)}</small></div></div>
          <div class="gruppenzeilen">${zeilen.join('')}</div></div>`;
}

/** Am Telefon zugeklappt, am Tablet immer offen (app.css). */
function geraeteTeil(r, bausteine, haken) {
  const geraete = geraeteFuer(r, bausteine);
  if (!geraete.length) return '';
  const zeilen = geraete.map((name) => hakenZeile({
    aktion: 'bereit', key: geraetSchluessel(name), an: haken[geraetSchluessel(name)], name: grossAnfang(name)
  }));
  const { fertig, gesamt } = geraeteStand(r, bausteine);
  return `<div class="bereitgeraete"><div class="nur-tablet">${abschnitt('Geschirr und Geräte', `${fertig} von ${gesamt} bereit`)}</div>
        <div class="karte bereitgruppe geraetegruppe${geraeteOffen ? '' : ' zu'}">
          <button type="button" class="zeile gross-zeile aufklappen nur-telefon" data-aktion="geraeteOeffnen" aria-expanded="${geraeteOffen}">
          <span class="zeile-text"><b>Geschirr und Geräte</b><small>${anzahl(gesamt, 'Ding', 'Dinge')}, ${fertig} bereit</small></span>${pfeil}</button>
          <div class="gruppenzeilen">${zeilen.join('')}</div></div></div>`;
}

function zutatenTeil(r, bausteine, haken) {
  const { fertig, gesamt } = bereitStand(r, bausteine);
  return `<div class="bereitzutaten">${abschnitt('Zutaten', `${fertig} von ${gesamt} bereit`)}
        <div class="bereitgruppen">${bausteine.map((b) => bausteinKarte(r, b, haken)).join('')}</div></div>`;
}

/** Wie lange die Folge der gewählten Teile dauert (bei einem einzigen wechselt nichts); ohne Wahl der Termin. */
function kopfDauer(r, bausteine, lauf) {
  const zeile = (stark, unter) => `<p class="bereitdauer"><b>${stark}</b><span>${unter}</span></p>`;
  if (!bausteine.length) {
    const t = terminFuer(r);
    return t ? zeile(`Essen ${tagDatum(t.datum)}`, `um ${esc(t.zeit)}`) : '';
  }
  const rest = lauf ? folgeDauer(r, bausteine, Date.now(), lauf.id) : folgeDauer(r, bausteine);
  if (!rest) return '';
  const wie = lauf ? 'Noch ca.' : bausteine.length > 1 ? 'Im Wechsel ca.' : 'Ca.';
  return zeile(`${wie} ${dauer(rest.minuten)}`, fertigText({ ...rest, um: rest.fertigUm }));
}

const kopf = (r, bausteine, eltern, lauf) => `<div class="titelzeile oben bereitkopf">${schliessen(eltern)}
        <div class="bereittitel"><div><h1>Bereitstellen</h1>
          <p class="neben bereitrezept">${esc(kurz(r))} · <span class="ganz">für ${portionenText(portionen(r))}</span></p></div>
          ${kopfDauer(r, bausteine, lauf)}</div></div>`;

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

export const bereit = {
  titel: () => 'Bereitstellen',
  takt: true,
  betreten() {
    gewaehlt = null;
    wahlOffen = false;
    geraeteOffen = false;
    aufgeklappt.clear();
    von = woher();
  },
  zeichne(id, liste) {
    const r = rezept(id);
    const auswahl = bereitAuswahl(r, liste);
    const eltern = elternSeite(r, auswahl.liste);
    const teile = teileZurWahl(r, auswahl);
    const lauf = laufAngabe(r);
    const bausteine = teile.filter(istGewaehlt).map((t) => t.b);
    const haken = bereitHaken(r);
    return {
      html: `${kopf(r, bausteine, eltern, lauf)}
      <div class="seite eng bereitseite${bausteine.length ? ' zweispaltig' : ' ohnewahl'}">${oben(r, teile, bausteine, lauf)}
        <div class="bereitlinks">${einleitung(r, teile, auswahl)}${teileWahl(r, teile, bausteine, auswahl, kannZu(teile, auswahl, lauf))}${bausteine.length ? geraeteTeil(r, bausteine, haken) : ''}</div>
        ${bausteine.length ? zutatenTeil(r, bausteine, haken) : ''}</div>`,
      leiste: {
        hinweis: bausteine.length ? '' : 'Erst einen Teil wählen',
        aktionen: [{ text: losText(lauf && lauf.bausteine, bausteine), symbol: 'kochen', aktion: 'losGehts', aus: !bausteine.length, haupt: true }]
      },
      aktionen: {
        bereit: (el) => { setzeBereit(r, el.dataset.key, el.checked); return true; },
        teil: (el) => {
          gewaehlt = new Set(bausteine.map((b) => b.id));
          if (el.checked) gewaehlt.add(el.dataset.key); else gewaehlt.delete(el.dataset.key);
          return true;
        },
        wahlOeffnen: () => { wahlOffen = !wahlOffen; return true; },
        geraeteOeffnen: () => { geraeteOffen = !geraeteOffen; return true; },
        wartetAuf: (el) => {
          const teil = teile.find((t) => t.b.id === el.dataset.key);
          if (teil?.wartet) aufgeklappt.set(stufe(teil.b.id, abgelaufen(teil.wartet.timer)), el.getAttribute('aria-expanded') !== 'true');
          return true;
        },
        wartetLaenger: (el) => { aufgeklappt.clear(); verlaengereWartenden(r, baustein(r, el.dataset.key)); return true; },
        wartetErledigt: (el) => erledige(r, baustein(r, el.dataset.key), eltern),
        losGehts: () => losGehts(r, bausteine)
      },
      fokus: fokusNachbar
    };
  }
};
