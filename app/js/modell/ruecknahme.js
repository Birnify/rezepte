// „Rückgängig": nimmt nur zurück, was die Handlung selbst geändert hat. Was danach geschehen ist (ein Haken, ein Timer),
// bleibt stehen. Lässt sich beides nicht vereinbaren, wird nichts zurückgenommen, und die Oberfläche sagt es.
import { z, speichern } from './stand.js';
import { gerichteIn } from './vorgang.js';

const istObjekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

function gleich(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => gleich(x, b[i]));
  if (!istObjekt(a) || !istObjekt(b)) return false;
  const felder = Object.keys({ ...a, ...b });
  return felder.every((f) => gleich(a[f], b[f]));
}

/** Aus vorher, nachher und heute der Wert ohne die eigene Änderung. Wurde er seither geändert, bleibt er, wie er heute ist. */
function ohneEigenes(vor, nach, heute) {
  if (gleich(vor, nach)) return heute;
  if (gleich(heute, nach)) return vor;
  if (!istObjekt(heute) || [vor, nach].some((x) => x !== undefined && !istObjekt(x))) return heute;
  const ergebnis = {};
  for (const feld of Object.keys({ ...vor, ...heute })) {
    const wert = ohneEigenes(vor?.[feld], nach?.[feld], heute[feld]);
    if (wert !== undefined) ergebnis[feld] = wert;
  }
  return vor === undefined && !Object.keys(ergebnis).length ? undefined : ergebnis;
}

/** Eine Liste wie `plan` oder `timer` eintragsweise. Zurückgeholtes kommt an seine alte Stelle. */
function listeOhneEigenes(vor, nach, heute, name, eintrag = ohneEigenes) {
  const finde = (liste, x) => liste.find((y) => y[name] === x[name]);
  const bleibt = heute.map((h) => eintrag(finde(vor, h), finde(nach, h), h)).filter(Boolean);
  vor.forEach((v, stelle) => {
    if (!finde(heute, v) && !finde(nach, v)) bleibt.splice(stelle, 0, v);
  });
  return bleibt;
}

/** Ein inzwischen neu gestarteter Timer bleibt, wie er ist. */
const timerEintrag = (vor, nach, heute) => (vor && !nach ? heute : ohneEigenes(vor, nach, heute));

const termin = (e) => e && { datum: e.datum, zeit: e.zeit, tage: e.tage || {}, menue: e.menue, haupt: e.haupt };
const eintragVon = (stand, rid) => stand.plan.find((e) => e.rezept === rid);

/** Wurde ein Plan-Eintrag, den die Handlung geändert hat, seither noch einmal geändert? Zwei Termine lassen sich nicht mischen. */
function planPasst(vor, nach, heute) {
  const alle = [...new Set([...vor.plan, ...nach.plan].map((e) => e.rezept))];
  return alle.every((rid) => {
    const [v, n, h] = [vor, nach, heute].map((stand) => termin(eintragVon(stand, rid)));
    return gleich(v, n) || gleich(h, n);
  });
}

const begonnen = (stand, id) => stand.kochen[id].fertig?.length > 0 || stand.timer.some((t) => t.vorgang === id);

/**
 * Jedes Gericht hat höchstens einen Kochvorgang. Käme einer zurück, dessen Gericht inzwischen neu gekocht wird, geht der
 * begonnene vor: { entfaellt } nennt die Vorgänge, die weichen, null: Beide sind begonnen, das lässt sich nicht vereinbaren.
 */
function kochenPasst(vor, nach, heute) {
  const entfaellt = new Set();
  for (const alt of Object.keys(vor.kochen).filter((id) => !nach.kochen[id] && !heute.kochen[id])) {
    const seine = gerichteIn(vor.kochen[alt]);
    for (const neu of Object.keys(heute.kochen).filter((id) => !nach.kochen[id] && gerichteIn(heute.kochen[id]).some((rid) => seine.includes(rid)))) {
      if (!begonnen(vor, alt)) entfaellt.add(alt);
      else if (!begonnen(heute, neu)) entfaellt.add(neu);
      else return null;
    }
  }
  return { entfaellt };
}

function nimmZurueck(vor, nach) {
  const heute = structuredClone(z);
  const kochen = kochenPasst(vor, nach, heute);
  if (!kochen || !planPasst(vor, nach, heute)) return false;
  const alt = structuredClone(vor);
  for (const feld of Object.keys(alt)) {
    if (feld === 'plan') z.plan = listeOhneEigenes(alt.plan, nach.plan, heute.plan, 'rezept');
    else if (feld === 'timer') z.timer = listeOhneEigenes(alt.timer, nach.timer, heute.timer, 'id', timerEintrag);
    else if (feld === 'kochen') {
      // Ein Vorgang, an dem weitergekocht wurde, bleibt ganz: Seine Felder gehören zusammen.
      const ids = Object.keys({ ...alt.kochen, ...heute.kochen });
      const einzeln = ids.map((id) => {
        const [v, n, h] = [alt, nach, heute].map((stand) => stand.kochen[id]);
        return [id, !gleich(v, n) && gleich(h, n) ? v : h];
      });
      z.kochen = Object.fromEntries(einzeln.filter(([id, s]) => s && !kochen.entfaellt.has(id)));
    } else z[feld] = ohneEigenes(alt[feld], nach[feld], heute[feld]) ?? {};
  }
  speichern();
  return true;
}

/**
 * Eine Handlung ausführen und merken, was sie ändert: { ergebnis, rueckgaengig }. `rueckgaengig()` liefert, ob es ging;
 * bei `false` ist nichts verändert, weil seither ein neuer Termin oder ein neues Kochen dazwischenkam.
 */
export function mitRuecknahme(tun) {
  const vor = structuredClone(z);
  const ergebnis = tun();
  const nach = structuredClone(z);
  return { ergebnis, rueckgaengig: () => nimmZurueck(vor, nach) };
}
