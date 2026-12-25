// Plan, Gericht im Plan und Einkauf
import { esc, tagKurz, tagMinus, uhrMinus, mengeText, heute, alsDatum, wochentag } from '../helfer.js';
import { z, speichern, einkaufStand } from '../zustand.js';
import {
  rezept, baustein, planListe, planEintrag, terminFuer, setzeTermin, setzeTag, ausDemPlan, zurueckInDenPlan, hakeAb,
  erledigt, geplant, portionen, tagVon, vorschlagTag, einkaufsListe, gewaehlt, zukaufGewaehlt, arbeitVon } from '../modell.js';
import { punkt, foto, pfeil, band, reiter, zurueckKnopf, hakenZeile, hakenKnopf, hinweis, neuZeichnen } from '../ui.js';
import { haken } from '../icons.js';

const kurz = (r) => r.kurztitel || r.titel;
const gerichte = (n) => (n === 1 ? '1 Gericht' : `${n} Gerichte`);
const tagPlus = (iso, n) => tagMinus(iso, -n);
const vierzehnTage = () => Array.from({ length: 14 }, (_, i) => tagPlus(heute(), i));

/** Alle geplanten Bausteine aller Gerichte mit Termin, je mit ihrem Tag. */
const posten = () => planListe().filter((e) => e.datum).flatMap((e) => {
  const r = rezept(e.rezept);
  return geplant(r).map((b) => ({ e, r, b, tag: tagVon(e, b), fertig: erledigt(r, b) }));
});
const arbeit = (liste) => liste.reduce((n, p) => n + arbeitVon(p.b), 0);

// ---------- Blatt von unten: „Essen am" und „… machen am" ----------

let blatt = null;
const rollstand = { woche: 0, reihe: 0, bogen: 0 };

/** Vor dem Neuzeichnen die Wischpositionen merken (das alte DOM steht noch). */
function merkeRollstand() {
  const woche = document.querySelector('.woche');
  const reihe = document.querySelector('.tagreihe');
  const bogen = document.querySelector('.bogen');
  if (woche) rollstand.woche = woche.scrollLeft;
  if (reihe) rollstand.reihe = reihe.scrollLeft;
  if (bogen) rollstand.bogen = bogen.scrollTop;
}
function stelleRollstandHer() {
  for (const [name, klasse, seite] of [['woche', '.woche', 'scrollLeft'], ['reihe', '.tagreihe', 'scrollLeft'], ['bogen', '.bogen', 'scrollTop']]) {
    const el = document.querySelector(klasse);
    if (el) el[seite] = rollstand[name];
  }
}

function oeffneTermin(ids, mitListe, vorgabe) {
  const e = mitListe ? null : planEintrag(rezept(ids[0]));
  blatt = {
    art: 'termin', ids, mitListe, an: new Set(ids),
    datum: e?.datum >= heute() ? e.datum : vorgabe,
    zeit: e?.zeit || '19:00',
    entfernbar: !!e?.datum
  };
  rollstand.reihe = 0;
  rollstand.bogen = 0;
}

const tagKnopf = (iso, an, aktion, inhalt = '') => `<button type="button" class="tag" data-aktion="${aktion}" data-key="${iso}" aria-pressed="${an}" aria-label="${tagKurz(iso)}">
  <span class="klein">${wochentag(iso)}</span><b>${alsDatum(iso).getDate()}</b>${inhalt}</button>`;

const bogen = (name, inhalt) => `<div class="abdeckung" data-aktion="blattZu"></div>
  <div class="bogen" role="dialog" aria-modal="true" aria-label="${esc(name)}"><span class="griff" aria-hidden="true"></span>${inhalt}</div>`;

function vorbereitungsSatz() {
  const tage = new Set();
  for (const id of blatt.an) {
    for (const b of geplant(rezept(id))) {
      const tag = tagMinus(blatt.datum, b.vorab?.tage || 0);
      if (tag !== blatt.datum && tag >= heute()) tage.add(tag);
    }
  }
  if (!tage.size) return '';
  const namen = [...tage].sort().map(tagKurz);
  const text = namen.length === 1 ? namen[0] : `${namen.slice(0, -1).join(', ')} und ${namen.at(-1)}`;
  return `<p class="neben">Die Vorbereitung verteilt sich als Vorschlag auf ${text} Jeden Teil kannst du danach verschieben.</p>`;
}

function terminBlatt() {
  return bogen('Essen am', `<h2>Essen am</h2>
    <div class="tagreihe">${vierzehnTage().map((iso) => tagKnopf(iso, iso === blatt.datum, 'blattDatum')).join('')}</div>
    <label class="karte zeile uhrzeit"><span class="zeile-text">Uhrzeit</span><input type="time" data-eingabe="zeit" value="${esc(blatt.zeit)}"></label>
    ${blatt.mitListe ? `<div class="karte">${blatt.ids.map((id) => hakenZeile({ aktion: 'blattGericht', key: id, an: blatt.an.has(id), name: kurz(rezept(id)) })).join('')}</div>` : ''}
    ${vorbereitungsSatz()}
    <button type="button" class="gross-knopf" data-aktion="einplanen">Einplanen</button>
    ${blatt.entfernbar ? '<button type="button" class="text-knopf" data-aktion="terminWeg">Termin entfernen</button>' : ''}`);
}

const lagerort = (l) => (l === 'Kühlschrank' || l === 'Tiefkühler' ? ` im ${l}` : l ? ` · ${l}` : '');
const haelt = (n) => `hält ${n === 1 ? '1 Tag' : `${n} Tage`}`;

function tagBlatt(r, b) {
  const t = terminFuer(r);
  const n = b.vorab?.tage || 0;
  const frueh = tagMinus(t.datum, n);
  const tage = [];
  // Liegt das Essen schon zurück, bleibt nur der Esstag wählbar.
  const ab = frueh > heute() ? frueh : heute();
  for (let iso = ab < t.datum ? ab : t.datum; iso <= t.datum; iso = tagPlus(iso, 1)) tage.push(iso);
  const davor = tagMinus(frueh, 1);
  const andere = posten().filter((p) => !p.fertig && !(p.r.id === r.id && p.b.id === b.id));
  const unter = (iso) => {
    const min = arbeit(andere.filter((p) => p.tag === iso));
    const amTag = r.zeiten?.amTag ? `, vor ${uhrMinus(t.zeit, r.zeiten.amTag)}` : '';
    return [
      iso === vorschlagTag(t, b) ? 'Vorschlag' : '',
      iso === t.datum ? `am Esstag${amTag}` : min ? `dort schon ${min} Min. geplant` : ''
    ].filter(Boolean).join(' · ');
  };
  const titel = `${b.name} machen am`;
  return bogen(titel, `<div class="titelzeile">${punkt(b)}<div class="spalte"><h2>${esc(titel)}</h2><small>${n ? `${haelt(n)}${esc(lagerort(b.vorab?.lagerung))}` : 'frisch'}</small></div></div>
    <div class="karte">
      ${davor >= heute() && davor < t.datum ? `<button type="button" class="zeile gross-zeile tagzeile" disabled><span class="zeile-text"><span>${tagKurz(davor)}</span><small>zu früh, ${n ? `hält nur ${n === 1 ? '1 Tag' : `${n} Tage`}` : 'muss frisch sein'}</small></span></button>` : ''}
      ${tage.map((iso) => {
    const an = iso === tagVon(t, b);
    return `<button type="button" class="zeile gross-zeile tagzeile" data-aktion="tagWahl" data-key="${iso}" aria-pressed="${an}">
        <span class="zeile-text"><span>${tagKurz(iso)}</span>${unter(iso) ? `<small>${esc(unter(iso))}</small>` : ''}</span>
        ${an ? `<span class="box an" aria-hidden="true">${haken}</span>` : ''}</button>`;
  }).join('')}
    </div>`);
}

const blattAktionen = {
  blattZu: () => { blatt = null; return true; },
  blattDatum: (el) => { blatt.datum = el.dataset.key; return true; },
  blattGericht: (el) => { if (el.checked) blatt.an.add(el.dataset.key); else blatt.an.delete(el.dataset.key); return true; },
  einplanen: () => {
    if (!blatt.an.size) { hinweis('Nichts ausgewählt.'); return false; }
    setzeTermin([...blatt.an], blatt.datum, blatt.zeit || '19:00');
    blatt = null;
    speichern();
    return true;
  },
  terminWeg: () => {
    setzeTermin(blatt.ids, null);
    blatt = null;
    speichern();
    return true;
  }
};
const blattEingaben = { zeit: (el) => { if (blatt) blatt.zeit = el.value; } };

// ---------- Aus dem Plan nehmen ----------

function entfernen(rid) {
  const weg = ausDemPlan(rid);
  if (!weg) return;
  speichern();
  hinweis('Aus dem Plan genommen', {
    knopf: 'Rückgängig',
    dauer: 5000,
    tun: () => { zurueckInDenPlan(weg); speichern(); neuZeichnen(); }
  });
}

/** Zeile nach links wegwischen; senkrechtes Scrollen bleibt beim Browser (touch-action: pan-y). */
function wischbar(huelle) {
  const zeile = huelle.querySelector('.wisch-zeile');
  let start = null;
  let quer = false;
  let gewischt = false;
  const zurueck = () => {
    start = null;
    quer = false;
    zeile.classList.remove('zieht');
    zeile.style.transform = '';
    // Die rote Fläche bleibt, bis die Zeile wieder an ihrem Platz ist.
    setTimeout(() => { if (!quer) huelle.classList.remove('offen'); }, 200);
  };
  huelle.addEventListener('pointerdown', (e) => {
    gewischt = false;
    start = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
  });
  huelle.addEventListener('pointermove', (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    if (!quer) {
      const dy = e.clientY - start.y;
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      gewischt = true;
      if (Math.abs(dy) >= Math.abs(dx)) { start = null; return; }
      quer = true;
      huelle.setPointerCapture(e.pointerId);
      huelle.classList.add('offen');
      zeile.classList.add('zieht');
    }
    zeile.style.transform = `translateX(${Math.min(0, dx)}px)`;
  });
  huelle.addEventListener('pointerup', (e) => {
    if (!quer || start.x - e.clientX <= huelle.offsetWidth / 3) return zurueck();
    start = null;
    zeile.classList.remove('zieht');
    zeile.style.transform = 'translateX(-100%)';
    const fertig = () => { entfernen(huelle.dataset.wisch); neuZeichnen(); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) fertig();
    else setTimeout(fertig, 200);
  });
  huelle.addEventListener('pointercancel', zurueck);
  // Nach einem Wisch darf der Klick nicht zur Seite des Gerichts führen.
  huelle.addEventListener('click', (e) => {
    if (gewischt) e.preventDefault();
    gewischt = false;
  });
}

// ---------- Plan-Seite ----------

let gewaehlterTag = null;
const tagGewaehlt = () => (gewaehlterTag > heute() ? gewaehlterTag : heute());

function wochenLeiste(alle, datiert) {
  return `<div class="karte"><div class="woche">${vierzehnTage().map((iso) => {
    // Schwarzer Punkt: hier wird gegessen. Grauer Punkt: hier ist Vorbereitung offen.
    const zeichen = datiert.some((e) => e.datum === iso)
      ? '<i class="esstag"></i>'
      : alle.some((p) => p.tag === iso && !p.fertig) ? '<i class="esstag vorab"></i>' : '';
    return tagKnopf(iso, iso === tagGewaehlt(), 'tagAnsehen', `<span class="zeichen">${zeichen}</span>`);
  }).join('')}</div></div>`;
}

function tagesKarte(alle) {
  const tag = tagGewaehlt();
  const istHeute = tag === heute();
  const liste = [
    ...(istHeute ? alle.filter((p) => p.tag < tag && !p.fertig).sort((a, b) => a.tag.localeCompare(b.tag)).map((p) => ({ ...p, alt: true })) : []),
    ...alle.filter((p) => p.tag === tag)
  ];
  const min = arbeit(liste.filter((p) => !p.fertig));
  return `<div class="karte"><div class="kartenkopf"><h2>${istHeute ? 'Heute' : tagKurz(tag)}</h2>${min ? `<span class="neben">gesamt ca. ${min} Min.</span>` : ''}</div>
    ${liste.length ? liste.map(({ r, b, alt, fertig }) => `<div class="zeile gross-zeile">
      <a class="zeile-ziel" href="#/rezept/${esc(r.id)}/${esc(b.id)}">${punkt(b)}<span class="zeile-text"><b>${esc(b.name)}</b><small>${alt ? 'überfällig · ' : ''}${esc(kurz(r))}</small></span><span class="neben minuten">${arbeitVon(b)} Min.</span></a>
      ${hakenKnopf({ aktion: 'fertig', key: `${r.id}/${b.id}`, an: fertig, label: `${b.name} fertig` })}</div>`).join('') : '<div class="zeile neben">Nichts zu tun.</div>'}
  </div>`;
}

/** Was bei einem Gericht als Nächstes dran ist. */
function naechstes(e, r) {
  const alle = geplant(r);
  const offen = alle.filter((b) => !erledigt(r, b));
  if (!offen.length) return 'alles erledigt';
  if (alle.every((b) => tagVon(e, b) === e.datum)) return 'alles am Tag';
  const tag = offen.map((b) => tagVon(e, b)).sort()[0];
  const wann = tag < heute() ? 'überfällig' : tag === heute() ? 'heute' : tag === tagPlus(heute(), 1) ? 'morgen' : tagKurz(tag);
  return `${wann}: ${offen.filter((b) => tagVon(e, b) === tag).map((b) => b.name).join(', ')}`;
}

function gerichtZeile(e) {
  const r = rezept(e.rezept);
  const alle = geplant(r);
  return `<div class="wisch" data-wisch="${esc(r.id)}"><span class="wisch-flaeche" aria-hidden="true">Entfernen</span>
    <a class="zeile gross-zeile wisch-zeile" href="#/plan/${esc(r.id)}" draggable="false">
      ${foto(r, 'zeilenbild', 'width="48" height="48" draggable="false"')}
      <span class="zeile-text"><b class="kurz">${esc(kurz(r))}</b><small class="kurz">${e.datum ? esc(naechstes(e, r)) : 'Termin setzen'}</small></span>
      ${e.datum ? `<small>${alle.filter((b) => erledigt(r, b)).length} von ${alle.length}</small>` : ''}
      ${pfeil}</a></div>`;
}

export const plan = {
  zeichne() {
    merkeRollstand();
    const liste = planListe();
    const datiert = liste.filter((e) => e.datum).sort((a, b) => `${a.datum} ${a.zeit}`.localeCompare(`${b.datum} ${b.zeit}`));
    const offen = liste.filter((e) => !e.datum);
    const alle = posten();
    const inhalt = !liste.length
      ? `<div class="karte"><p class="leer">Noch nichts geplant. Öffne ein Rezept und tippe auf „Planen".</p><a class="zeile" href="#/"><span class="zeile-text">Zu den Rezepten</span>${pfeil}</a></div>`
      : `${wochenLeiste(alle, datiert)}
        ${tagesKarte(alle)}
        <a class="karte zeile einkauf-alles" href="#/einkauf" data-aktion="einkaufGeplant"><span class="zeile-text"><b>Einkauf für alles</b><small>${gerichte(liste.length)}</small></span>${pfeil}</a>
        ${[...new Set(datiert.map((e) => e.datum))].map((datum) => {
    const amTag = datiert.filter((e) => e.datum === datum);
    return `<div class="abschnitt"><h2>${tagKurz(datum)}</h2><span class="neben">Essen um ${esc(amTag[0].zeit)}</span></div>
          <div class="karte">${amTag.map(gerichtZeile).join('')}</div>`;
  }).join('')}
        ${offen.length ? `<div class="abschnitt"><h2>Noch ohne Termin</h2><span class="neben">${gerichte(offen.length)}</span></div>
          <div class="karte">${offen.map(gerichtZeile).join('')}</div>
          <button type="button" class="gross-knopf" data-aktion="terminAlle">Termin setzen</button>
          ${datiert.length ? '' : '<p class="neben">Ohne Termin bleiben die Gerichte hier liegen, bis du sie einplanst oder herausnimmst.</p>'}` : ''}`;

    return {
      html: `<div class="seite">
        <div class="planskopf"><h1>Plan</h1><a class="pille" href="#/">+ Rezept</a></div>
        ${inhalt}
      </div>`,
      leiste: reiter('plan'),
      blatt: blatt?.art === 'termin' ? terminBlatt() : '',
      aktionen: {
        ...blattAktionen,
        tagAnsehen: (el) => { gewaehlterTag = el.dataset.key; return true; },
        terminAlle: () => { oeffneTermin(offen.map((e) => e.rezept), true, tagGewaehlt()); return true; },
        fertig: (el) => {
          const [rid, bid] = el.dataset.key.split('/');
          hakeAb(rezept(rid), bid, el.checked);
          speichern();
          return true;
        }
      },
      danach: () => {
        stelleRollstandHer();
        document.querySelectorAll('.wisch').forEach(wischbar);
      }
    };
  },
  eingaben: blattEingaben,
  verlassen: () => { blatt = null; }
};

// ---------- Ein Gericht im Plan ----------

export const gericht = {
  zeichne(id) {
    merkeRollstand();
    const r = rezept(id);
    const t = terminFuer(r);
    const n = portionen(r);
    const liste = [...geplant(r)].sort(t
      ? (a, b) => tagVon(t, a).localeCompare(tagVon(t, b))
      : (a, b) => (b.vorab?.tage || 0) - (a.vorab?.tage || 0));
    const offenerBaustein = blatt?.art === 'tag' && t ? baustein(r, blatt.baustein) : null;

    return {
      html: `<div class="kopfzeile">${zurueckKnopf('#/plan', 'Zurück zum Plan')}<b>Plan</b></div>
      <div class="seite eng">
        <a class="karte zeile gross-zeile" href="#/rezept/${esc(r.id)}">
          ${foto(r, 'zeilenbild', 'width="48" height="48"')}
          <span class="zeile-text"><b>${esc(kurz(r))}</b><small>${t ? `${tagKurz(t.datum)} · ${esc(t.zeit)} · ${n === 1 ? '1 Portion' : `${n} Portionen`}` : 'Noch ohne Termin'}</small></span>
          ${pfeil}</a>
        <div class="karte">${liste.map((b) => {
    const tage = b.vorab?.tage || 0;
    return `<div class="zeile gross-zeile">
          <a class="zeile-ziel" href="#/rezept/${esc(r.id)}/${esc(b.id)}">${punkt(b)}<span class="zeile-text"><b>${esc(b.name)}</b><small>${tage ? haelt(tage) : 'frisch'} · ${arbeitVon(b)} Min.</small></span></a>
          ${t ? `<button type="button" class="rund klein" data-aktion="tagBlatt" data-key="${esc(b.id)}" aria-label="${esc(b.name)}: Tag ändern, jetzt ${tagKurz(tagVon(t, b))}">${wochentag(tagVon(t, b))}</button>` : ''}
          ${hakenKnopf({ aktion: 'fertig', key: b.id, an: erledigt(r, b), label: `${b.name} fertig` })}</div>`;
  }).join('')}</div>
        <button type="button" class="text-knopf" data-aktion="herausnehmen">Aus dem Plan nehmen</button>
      </div>`,
      leiste: band([
        { text: 'Einkauf', symbol: 'einkauf', href: '#/einkauf', aktion: 'einkaufFuer' },
        { text: 'Termin', symbol: 'plan', aktion: 'terminBlatt' },
        { text: 'Kochen', symbol: 'kochen', href: `#/bereit/${r.id}`, haupt: true }
      ]),
      blatt: offenerBaustein ? tagBlatt(r, offenerBaustein) : blatt?.art === 'termin' ? terminBlatt() : '',
      aktionen: {
        ...blattAktionen,
        einkaufFuer: () => { z.einkaufRezept = r.id; speichern(); },
        terminBlatt: () => { oeffneTermin([r.id], false, heute()); return true; },
        tagBlatt: (el) => { blatt = { art: 'tag', baustein: el.dataset.key }; rollstand.bogen = 0; return true; },
        tagWahl: (el) => { setzeTag(r, baustein(r, blatt.baustein), el.dataset.key); blatt = null; speichern(); return true; },
        fertig: (el) => { hakeAb(r, el.dataset.key, el.checked); speichern(); return true; },
        herausnehmen: () => { entfernen(r.id); location.hash = '#/plan'; }
      },
      danach: stelleRollstandHer
    };
  },
  eingaben: blattEingaben,
  verlassen: () => { blatt = null; }
};

// ---------- Einkauf ----------

let vorratOffen = false;

/** Im Einkauf vorausgewählt: Gerichte, die in den nächsten 7 Tagen gegessen werden; ein Antippen gilt, bis das Gericht den Plan verlässt. */
const imEinkauf = (e) => e.einkauf ?? (!!e.datum && e.datum >= heute() && e.datum <= tagMinus(heute(), -7));
const nachDatum = (a, b) => `${a.datum || '9'} ${a.zeit}`.localeCompare(`${b.datum || '9'} ${b.zeit}`);

const herkunft = (zeile) => (zeile.teile.length < 2 ? '' : zeile.teile
  .map((x) => `${x.menge != null ? `${mengeText(x.menge, x.einheit)} ` : ''}${x.woher}`).join(', '));

function picnicText(rs, zeilen) {
  const kopf = rs.map((r) => { const n = portionen(r); return `${kurz(r)} (${n === 1 ? '1 Portion' : `${n} Portionen`})`; }).join(', ');
  return [`Picnic-Warenkorb für ${kopf}:`,
    ...zeilen.map((x) => `- ${[x.menge != null ? mengeText(x.menge, x.einheit) : '', x.name].filter(Boolean).join(' ')}`)].join('\n');
}

function bringLink(r) {
  const bring = new URL('https://api.getbring.com/rest/bringrecipes/deeplink');
  bring.searchParams.set('url', new URL(`r/${r.id}/`, location.href.split('#')[0]).href);
  bring.searchParams.set('source', 'web');
  bring.searchParams.set('baseQuantity', r.portionen);
  bring.searchParams.set('requestedQuantity', portionen(r));
  return bring.href;
}

let bringOffen = false;

export const einkauf = {
  zeichne() {
    // Ein einzelnes Rezept (aus Rezept oder Gericht geöffnet) oder die gewählten Gerichte aus dem Plan (Reiter „Einkauf").
    const fest = rezept(z.einkaufRezept);
    const eintraege = fest ? [] : [...planListe()].sort(nachDatum);
    const rs = fest ? [fest] : eintraege.filter(imEinkauf).map((e) => rezept(e.rezept));
    const wahl = eintraege.length > 1 ? `<div class="karte" role="group" aria-label="Gerichte in der Liste">${eintraege.map((e) => {
      const r = rezept(e.rezept);
      return `<label class="zeile gross-zeile">${foto(r, 'zeilenbild', 'width="48" height="48"')}
        <span class="zeile-text"><b>${esc(kurz(r))}</b><small>${e.datum ? `${tagKurz(e.datum)} · ` : 'ohne Termin · '}${portionen(r)} Portionen</small></span>
        <input type="checkbox" class="cb" data-aktion="gerichtWahl" data-key="${esc(r.id)}"${imEinkauf(e) ? ' checked' : ''}>
        <span class="box" aria-hidden="true">${haken}</span></label>`;
    }).join('')}</div>` : '';
    const gerichtWahl = (el) => { z.plan.find((x) => x.rezept === el.dataset.key).einkauf = el.checked; speichern(); return true; };
    if (!rs.length && eintraege.length) {
      return {
        html: `<div class="seite"><div class="titelzeile">${zurueckKnopf('#/plan')}<div class="kopftext"><h1>Einkauf</h1><p class="neben">Kein Gericht gewählt</p></div></div>${wahl}
          <p class="neben">Vorausgewählt sind Gerichte der nächsten 7 Tage. Hake oben an, wofür du einkaufen willst.</p></div>`,
        leiste: reiter('einkauf'),
        aktionen: { gerichtWahl }
      };
    }
    if (!rs.length) {
      return {
        html: `<div class="seite"><h1>Einkauf</h1><p>Noch nichts geplant.</p><p><a class="textlink" href="#/">Rezept öffnen und „Planen" tippen</a></p></div>`,
        leiste: reiter('einkauf')
      };
    }
    const einzeln = fest || (eintraege.length === 1 ? rs[0] : null);
    // Die Auswahl gilt je Liste: für ein Rezept allein oder für den ganzen Plan.
    const stand = einzeln ? einzeln.id : '*';
    const { kaufen, vorrat } = einkaufsListe(rs);
    const anzahl = kaufen.filter((x) => gewaehlt(stand, x.key, false)).length;
    const zeile = (x, ausVorrat) => hakenZeile({
      aktion: 'waehlen', key: `${ausVorrat ? 'v' : 'k'}:${x.key}`, an: gewaehlt(stand, x.key, ausVorrat),
      name: x.name, unter: herkunft(x), rechts: mengeText(x.menge, x.einheit)
    });
    const zukaufbar = rs.flatMap((r) => r.bausteine.filter((b) => b.zukaufen && !erledigt(r, b)).map((b) => ({ r, b })));
    const ausgewaehlt = () => [...kaufen.filter((x) => gewaehlt(stand, x.key, false)), ...vorrat.filter((x) => gewaehlt(stand, x.key, true))];
    // Eingekauft sein muss vor dem ersten Tag, an dem etwas vorbereitet wird.
    const erster = rs.flatMap((r) => { const t = terminFuer(r); return t ? geplant(r).filter((b) => !erledigt(r, b)).map((b) => tagVon(t, b)) : []; }).sort()[0];
    const t = einzeln && terminFuer(einzeln);
    const unter = einzeln
      ? `${esc(kurz(einzeln))} · ${portionen(einzeln)} Portionen${t ? ` · für ${tagKurz(t.datum)}` : ''}`
      : `${rs.length} von ${gerichte(eintraege.length)}${erster ? ` · gebraucht ab ${tagKurz(erster)}` : ''}`;
    const zurueck = z.einkaufRezept ? (planEintrag(einzeln) ? `#/plan/${esc(einzeln.id)}` : `#/rezept/${esc(einzeln.id)}`) : '#/plan';

    return {
      html: `<div class="seite">
        <div class="titelzeile">${zurueckKnopf(zurueck)}<div class="kopftext"><h1>Einkauf</h1><p class="neben">${unter}</p></div></div>
        ${wahl}
        ${zukaufbar.map(({ r, b }) => `<div class="karte innen"><div class="titelzeile">${punkt(b)}<span class="zeile-text"><b>${esc(b.name)}</b><small>${einzeln ? 'eigenes Grundrezept vorhanden' : esc(kurz(r))}</small></span></div>
          <div class="umschalter">${[[false, 'Selbst machen'], [true, 'Zukaufen']].map(([w, text]) => `<button type="button" data-aktion="zukauf" data-key="${esc(r.id)}/${esc(b.id)}" data-wert="${w}" aria-pressed="${zukaufGewaehlt(r, b) === w}">${text}</button>`).join('')}</div></div>`).join('')}
        <div class="karte"><div class="kartenkopf"><h2>Zu kaufen</h2><span class="neben">${anzahl} von ${kaufen.length} ausgewählt</span></div>${kaufen.map((x) => zeile(x, false)).join('')}</div>
        ${vorrat.length ? `<div class="karte"><button type="button" class="zeile aufklappen" data-aktion="vorrat" aria-expanded="${vorratOffen}"><span class="zeile-text"><b>Aus dem Vorrat</b><small class="kurz">${esc([...new Set(vorrat.map((x) => x.name.split(',')[0]))].join(', '))}</small></span>${pfeil}</button>${vorratOffen ? vorrat.map((x) => zeile(x, true)).join('') : ''}</div>` : ''}
      </div>`,
      leiste: band([
        einzeln
          ? { text: 'An Bring', symbol: 'bring', href: bringLink(einzeln), extern: true }
          : { text: 'An Bring', symbol: 'bring', aktion: 'bringWahl' },
        { text: 'An Picnic', symbol: 'picnic', aktion: 'picnic', haupt: true }
      ]),
      // Bring übernimmt je Aufruf genau ein Rezept, deshalb bei mehreren Gerichten eine kurze Auswahl.
      blatt: bringOffen && !einzeln ? bogen('An Bring übergeben', `<h2>An Bring übergeben</h2><p class="neben">Bring übernimmt ein Gericht nach dem anderen.</p>
        <div class="karte">${rs.map((r) => `<a class="zeile gross-zeile" href="${esc(bringLink(r))}" target="_blank" rel="noopener">${foto(r, 'zeilenbild', 'width="48" height="48"')}<span class="zeile-text"><b>${esc(kurz(r))}</b><small>${portionen(r)} Portionen</small></span>${pfeil}</a>`).join('')}</div>`) : '',
      aktionen: {
        gerichtWahl,
        zukauf: (el) => { const [rid, bid] = el.dataset.key.split('/'); einkaufStand(rid).zukauf[bid] = el.dataset.wert === 'true'; speichern(); return true; },
        vorrat: () => { vorratOffen = !vorratOffen; return true; },
        waehlen: (el) => { einkaufStand(stand).auswahl[el.dataset.key.slice(2)] = el.checked; speichern(); return true; },
        bringWahl: () => { bringOffen = true; return true; },
        blattZu: () => { bringOffen = false; return true; },
        picnic: async () => {
          const zeilen = ausgewaehlt();
          if (!zeilen.length) return hinweis('Nichts ausgewählt.');
          await teilen(picnicText(rs, zeilen));
        }
      }
    };
  },
  verlassen: () => { vorratOffen = false; bringOffen = false; }
};

async function teilen(text) {
  if (navigator.share) {
    try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(text);
    hinweis('Liste kopiert. Jetzt Claude geben.');
  } catch {
    window.prompt('Liste zum Kopieren:', text);
  }
}
