// Plan und Einkauf
import { esc, dauer, tagKurz, tagMinus, uhrMinus, mengeText, heute, TAGE_LANG, alsDatum } from '../helfer.js';
import { pfeilRechts } from '../icons.js';
import { z, speichern, einkaufStand } from '../zustand.js';
import { daten, rezept, baustein, termin, setzeTermin, erledigt, geplant, portionen, tagVon, einkaufsListe, gewaehlt, zukaufGewaehlt } from '../modell.js';
import { punkt, band, reiter, zurueckKnopf, hakenZeile, hinweis, pfeil } from '../ui.js';

let terminOffen = false;
let vorratOffen = false;

export const plan = {
  zeichne() {
    const t = termin();
    const r = t && rezept(t.rezept);
    // Das Rezept kommt von der Rezeptseite („Planen"), nicht aus einer Auswahlliste.
    const wahl = rezept(z.planRezept) || r;
    const offen = terminOffen || !t || (wahl && wahl !== r);
    const formular = !wahl ? `<div class="karte termin-formular"><p class="leer">Öffne ein Rezept und tippe unten auf „Planen".</p><a class="zeile" href="#/">Zu den Rezepten</a></div>` : `<div class="karte termin-formular">
      <label><span>Rezept</span><b>${esc(wahl.kurztitel || wahl.titel)}</b><input type="hidden" name="rezept" value="${esc(wahl.id)}"></label>
      <label><span>Datum</span><input type="date" data-wahl="termin" name="datum" value="${wahl === r ? t?.datum || '' : ''}" min="${heute()}"></label>
      <label><span>Uhrzeit</span><input type="time" data-wahl="termin" name="zeit" value="${t?.zeit || '19:00'}"></label>
    </div>`;

    let tage = '';
    if (r) {
      const gruppen = new Map();
      for (const b of geplant(r)) {
        const tag = tagVon(t, b);
        if (!gruppen.has(tag)) gruppen.set(tag, []);
        gruppen.get(tag).push(b);
      }
      tage = [...gruppen.keys()].sort().map((tag) => {
        const arbeit = gruppen.get(tag).reduce((n, b) => n + (b.arbeit || 0), 0);
        // Am Essenstag zählt die Startzeit (wie im Entwurf), sonst die Arbeitsminuten.
        const rechts = tag === t.datum && r.zeiten?.amTag ? `um ${uhrMinus(t.zeit, r.zeiten.amTag)} anfangen` : arbeit ? `ca. ${arbeit} Min. Arbeit` : '';
        return `<div class="karte"><div class="kartenkopf"><h2>${tagKurz(tag)}</h2><span class="neben">${rechts}</span></div>
          ${gruppen.get(tag).map((b) => hakenZeile({
    aktion: 'fertig', key: b.id, an: erledigt(r, b), name: b.name,
    unter: b.vorab?.hinweis || b.vorab?.lagerung || b.vorab?.text, vor: punkt(b), klasse: 'haken-rechts gross-zeile', label: `${b.name} fertig`
  })).join('')}</div>`;
      }).join('');
    }

    return {
      html: `<div class="seite">
        <div class="kopftext"><h1>Plan</h1><p class="neben">${r ? `${esc(r.kurztitel || r.titel)} · ${portionen(r)} Portionen` : 'Wann wird gegessen?'}</p></div>
        <button type="button" class="termin-knopf" data-aktion="terminAuf" aria-expanded="${offen}"><span>Essen am</span><b>${t ? `${tagKurz(t.datum)} · ${t.zeit}` : 'wählen'}</b><span class="pfeil">${pfeilRechts}</span></button>
        ${offen ? formular : ''}
        ${tage}
      </div>`,
      leiste: reiter('plan'),
      aktionen: {
        terminAuf: () => { terminOffen = !offen; return true; },
        fertig: (el) => { (z.erledigt[r.id] ||= {})[el.dataset.key] = el.checked; speichern(); return true; }
      },
      wahlen: {
        termin: () => {
          const wert = (n) => document.querySelector(`.termin-formular [name="${n}"]`).value;
          const datum = wert('datum');
          // Formular offen halten, damit Rezept und Uhrzeit noch geändert werden können
          terminOffen = true;
          setzeTermin(datum ? { rezept: wert('rezept'), datum, zeit: wert('zeit') || '19:00' } : null);
          if (datum) z.planRezept = null;
          speichern();
          return true;
        }
      }
    };
  },
  verlassen: () => { terminOffen = false; }
};

const einkaufRezept = () => rezept(z.einkaufRezept) || (termin() && rezept(termin().rezept));

const herkunft = (zeile) => (zeile.teile.length < 2 ? '' : zeile.teile
  .map((x) => `${x.menge != null ? `${mengeText(x.menge, x.einheit)} ` : ''}${x.woher}`).join(', '));

function picnicText(r, zeilen) {
  const n = portionen(r);
  return [`Picnic-Warenkorb für ${r.kurztitel || r.titel}, ${n === 1 ? '1 Portion' : `${n} Portionen`}:`,
    ...zeilen.map((x) => `- ${[x.menge != null ? mengeText(x.menge, x.einheit) : '', x.name].filter(Boolean).join(' ')}`)].join('\n');
}

export const einkauf = {
  zeichne() {
    const r = einkaufRezept();
    if (!r) {
      return {
        html: `<div class="seite"><h1>Einkauf</h1><p>Noch nichts geplant.</p><p><a class="textlink" href="#/plan">Im Plan Essenstermin wählen</a></p></div>`,
        leiste: reiter('einkauf')
      };
    }
    const t = termin()?.rezept === r.id ? termin() : null;
    const { kaufen, vorrat } = einkaufsListe(r);
    const anzahl = kaufen.filter((x) => gewaehlt(r.id, x.key, false)).length;
    const zeile = (x, ausVorrat) => hakenZeile({
      aktion: 'waehlen', key: `${ausVorrat ? 'v' : 'k'}:${x.key}`, an: gewaehlt(r.id, x.key, ausVorrat),
      name: x.name, unter: herkunft(x), rechts: mengeText(x.menge, x.einheit)
    });
    const zukaufbar = r.bausteine.filter((b) => b.zukaufen && !erledigt(r, b));
    const ausgewaehlt = () => [...kaufen.filter((x) => gewaehlt(r.id, x.key, false)), ...vorrat.filter((x) => gewaehlt(r.id, x.key, true))];
    const bring = new URL('https://api.getbring.com/rest/bringrecipes/deeplink');
    bring.searchParams.set('url', new URL(`r/${r.id}/`, location.href.split('#')[0]).href);
    bring.searchParams.set('source', 'web');
    bring.searchParams.set('baseQuantity', r.portionen);
    bring.searchParams.set('requestedQuantity', portionen(r));
    const zurueck = z.einkaufRezept ? `#/rezept/${esc(r.id)}` : '#/';

    return {
      html: `<div class="seite">
        <div class="titelzeile">${zurueckKnopf(zurueck)}<div class="kopftext"><h1>Einkauf</h1><p class="neben">${esc(r.kurztitel || r.titel)} · ${portionen(r)} Portionen${t ? ` · für ${tagKurz(t.datum)}` : ''}</p></div></div>
        ${zukaufbar.map((b) => `<div class="karte innen"><div class="titelzeile">${punkt(b)}<span class="zeile-text"><b>${esc(b.name)}</b><small>eigenes Grundrezept vorhanden</small></span></div>
          <div class="umschalter">${[[false, 'Selbst machen'], [true, 'Zukaufen']].map(([w, text]) => `<button type="button" data-aktion="zukauf" data-key="${esc(b.id)}" data-wert="${w}" aria-pressed="${zukaufGewaehlt(r, b) === w}">${text}</button>`).join('')}</div></div>`).join('')}
        <div class="karte"><div class="kartenkopf"><h2>Zu kaufen</h2><span class="neben">${anzahl} von ${kaufen.length} ausgewählt</span></div>${kaufen.map((x) => zeile(x, false)).join('')}</div>
        ${vorrat.length ? `<div class="karte"><button type="button" class="zeile aufklappen" data-aktion="vorrat" aria-expanded="${vorratOffen}"><span class="zeile-text"><b>Aus dem Vorrat</b><small class="kurz">${esc([...new Set(vorrat.map((x) => x.name.split(',')[0]))].join(', '))}</small></span>${pfeil}</button>${vorratOffen ? vorrat.map((x) => zeile(x, true)).join('') : ''}</div>` : ''}
      </div>`,
      leiste: band([
        { text: 'An Bring', symbol: 'bring', href: bring.href, extern: true },
        { text: 'An Picnic', symbol: 'picnic', aktion: 'picnic', haupt: true }
      ]),
      aktionen: {
        zukauf: (el) => { einkaufStand(r.id).zukauf[el.dataset.key] = el.dataset.wert === 'true'; speichern(); return true; },
        vorrat: () => { vorratOffen = !vorratOffen; return true; },
        waehlen: (el) => { einkaufStand(r.id).auswahl[el.dataset.key.slice(2)] = el.checked; speichern(); return true; },
        picnic: async () => {
          const zeilen = ausgewaehlt();
          if (!zeilen.length) return hinweis('Nichts ausgewählt.');
          await teilen(picnicText(r, zeilen));
        }
      }
    };
  },
  verlassen: () => { vorratOffen = false; }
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
