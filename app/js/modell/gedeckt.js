// Was vom Einkauf schon da ist (konzept-verbesserung.md 7.2). Offen ist der Bedarf minus „habe ich" minus „im Wagen".
//
// z.einkauf[Liste] = { zukauf, auswahl, gedeckt?, gekocht?, um? }. Liste ist '*' für alle Gerichte im Plan, sonst ein Rezept:
//   zukauf   { Teil: true | false }   immer unter dem Rezept (einkauf.js)
//   gedeckt  { Posten: { habe?, wagen?, will? } }   Mengen in der Kaufeinheit des Postens („zwiebel|g"); true bei Zutaten ohne Menge.
//            `will`: eine Zutat aus dem Vorrat, die auf die Liste soll
//            Was zuletzt geändert wurde, steht hinten: So ordnet „Im Laden" den Wagen.
//   gekocht  { 'rezept/teil': { Posten: { habe?, wagen?, will? } } }   gemachte Teile und was sie vom Gedeckten verbraucht haben
//   um       letzte Änderung; die Liste eines Rezepts, das nicht im Plan ist, verfällt nach 7 Tagen
//   auswahl  { Schlüssel: true | false }   Eingang: Haken einer Fassung vor Stufe 11, auch aus einer Sicherung, einem Link oder einem
//            alten Fenster. `ordneEinkauf` macht daraus Gedecktes und leert ihn. Das Feld muss bleiben, alte Fassungen verlangen es.
// Ein Gericht im Plan hat keine eigene Liste: „Kaufen <Gericht>" zeigt den Stand des Plans, beschränkt auf seine Zutaten; braucht ein
// anderes Gericht dieselbe Ware, steht die Menge für beide da. So heißt ein Haken dort dasselbe wie in der ganzen Liste. Kommt ein
// Rezept in den Plan, geht der Stand seiner eigenen Liste in den des Plans über, auch Haken einer alten Fassung, aber nur für seine Menge.
//
// Geändert wird Gedecktes nur von `setzeAuswahl`, `setzeImWagen` und `ordneEinkauf`; das läuft vor jedem Speichern, also in der
// Handlung, die den Bedarf ändert. Lesen rechnet dasselbe aus, ohne etwas zu ändern.
import { z, speichern, vorJedemSpeichern } from './stand.js';
import { daten, rezept } from './rezepte.js';
import { beugeName } from './beugung.js';
import { addiere, alsPosten, angabe, fehlt, ganze, grundMenge, heutigerPosten, postenVon, runde } from './posten.js';
import { alsZeile, bedarfVon, eintragFuer, einkaufsWahl, schonGemacht, teilPosten, wirdEingekauft } from './einkauf.js';

export const PLAN_LISTE = '*';
const VERFALL = 7 * 24 * 3600000;
const FELDER = ['habe', 'wagen']; // gekürzt wird in dieser Reihenfolge

const leer = (x) => !x || !Object.keys(x).length;
const zahl = (x) => (typeof x === 'number' ? x : 0);
const summe = (s) => zahl(s?.habe) + zahl(s?.wagen);
const eintraege = () => z.plan.filter((e) => rezept(e.rezept));
const imPlan = (rid) => z.plan.some((e) => e.rezept === rid);
/** Wo der Stand einer Liste steht. */
const ortVon = (liste) => (liste === PLAN_LISTE || imPlan(liste) ? PLAN_LISTE : liste);
/** Alle Rezepte, deren Bedarf der Stand unter `ort` deckt, auch die, für die gerade nicht eingekauft wird. */
const rezepteVon = (ort) => (ort === PLAN_LISTE ? eintraege().map((e) => rezept(e.rezept)) : [rezept(ort)].filter(Boolean));

// ---------- Ordnen: den gespeicherten Stand an den heutigen Bedarf anpassen ----------

/**
 * Der Teil ist gemacht: Das Gedeckte sinkt um so viel, wie der Bedarf ohne ihn sinkt (`vorher`, `nachher`). Das ist seine Menge, nur bei
 * Eigelb und Eiweiß weniger, wenn ein anderer Teil den Rest des Eis noch braucht. Liefert, was er genommen hat.
 */
function verbrauche(gedeckt, keys, vorher, nachher) {
  const genommen = {};
  for (const key of keys) {
    const s = gedeckt[key];
    if (!s) continue;
    const nahm = {};
    if (s.will) nahm.will = true;
    let rest = runde(zahl(vorher.get(key)?.menge) - zahl(nachher.get(key)?.menge), 6);
    for (const feld of FELDER) {
      // Ohne Menge heißt es nur ja oder nein; ob die Zeile noch gebraucht wird, entscheidet der Bedarf.
      if (s[feld] === true) { nahm[feld] = true; continue; }
      const n = Math.min(zahl(s[feld]), rest);
      if (!n) continue;
      s[feld] = runde(s[feld] - n, 3);
      nahm[feld] = runde(n, 3);
      rest -= n;
    }
    if (!leer(nahm)) genommen[key] = nahm;
  }
  return genommen;
}
/** Der Haken am Teil ist wieder weg: Er gibt zurück, was er genommen hat. */
function gibZurueck(gedeckt, genommen) {
  for (const [key, nahm] of Object.entries(genommen)) {
    const s = gedeckt[key] ?? {};
    for (const feld of FELDER) if (typeof nahm[feld] === 'number' && s[feld] !== true) s[feld] = runde(zahl(s[feld]) + nahm[feld], 3);
    gedeckt[key] = gedeckt[key] ? s : { ...nahm };
  }
}

/** `n` von einem Gedeckten zum anderen, zuerst „habe ich"; liefert, wie viel es war. */
function verschiebe(von, nach, key, n) {
  let rest = n;
  for (const feld of FELDER) {
    const menge = runde(Math.min(rest, zahl(von[key]?.[feld])), 3);
    if (!(menge > 0)) continue;
    const s = (nach[key] ??= {});
    s[feld] = runde(zahl(s[feld]) + menge, 3);
    von[key][feld] = runde(von[key][feld] - menge, 3);
    if (!von[key][feld]) delete von[key][feld];
    rest -= menge;
  }
  if (von[key] && leer(von[key])) delete von[key];
  return n - rest;
}
/**
 * Eigelb und Eiweiß stammen aus demselben Ei; verbucht hat es, wer als Letzter gemacht war. Ist ein Haken wieder weg, stimmt das nicht
 * mehr: Was den offenen Teilen jetzt fehlt, geben die gemachten zurück, wenn sie mehr verbucht haben, als sie zusammen brauchen, und
 * umgekehrt. `konto`: { gemachter Teil: was er genommen hat }; `offen` und `alles`: der Bedarf ohne und mit den gemachten Teilen.
 * An allen anderen Waren ändert sich nichts, denn da braucht jeder Teil seine eigene Menge.
 */
function gleicheEierAus(gedeckt, konto, keys, offen, alles) {
  for (const key of keys) {
    if (Object.keys(alles.get(key)?.geteilt ?? {}).length < 2) continue;
    const jetzt = zahl(offen.get(key)?.menge);
    const fehlend = jetzt - summe(gedeckt[key]);
    const verbucht = Object.values(konto).reduce((n, x) => n + summe(x[key]), 0);
    const zuViel = verbucht - (alles.get(key).menge - jetzt);
    let rest = fehlend > 0 ? Math.min(fehlend, zuViel) : Math.min(-fehlend, -zuViel);
    for (const x of Object.values(konto)) {
      if (rest < 0.001) break;
      rest -= fehlend > 0 ? verschiebe(x, gedeckt, key, rest) : verschiebe(gedeckt, x, key, rest);
    }
  }
}

/** Haken unter ihrem heutigen Schlüssel. */
function nachPosten(haken) {
  const alt = {};
  for (const [key, an] of Object.entries(haken ?? {})) if (alsPosten(key) === key || !Object.hasOwn(haken, alsPosten(key))) alt[alsPosten(key)] = an;
  return alt;
}
/**
 * Haken einer alten Fassung: Ein Schlüssel nannte den Namen im Rezept und dessen Einheit. `eigene`: { Rezept: Haken } aus „Kaufen
 * <Gericht>"; sie gelten nur für die Mengen dieses Rezepts, und nur, wo sie von der Voreinstellung abweichen. Steht die Zeile in der
 * Liste des Plans ausdrücklich auf „brauche ich", gilt das: Im Zweifel bleibt sie offen.
 */
function ausHaken(gedeckt, haken, eigene, rezepte, zaehlt) {
  const alt = nachPosten(haken);
  const seine = Object.fromEntries(Object.entries(eigene).map(([rid, x]) => [rid, nachPosten(x)]));
  const zeilen = new Map(); // Posten → was die alten Zeilen dazu sagten
  for (const r of rezepte) for (const b of r.bausteine) {
    if (schonGemacht(r, b)) continue;
    for (const posten of teilPosten(r, b)) {
      const { key, menge, zutat, vorrat } = posten;
      if (!zeilen.has(key)) zeilen.set(key, { vorrat: true, ja: false, nein: false, daOhneZahl: false, alle: { menge: 0 }, ohneDa: { menge: 0 }, nurJa: { menge: 0 } });
      const zeile = zeilen.get(key);
      const name = daten.alteNamen[`${r.id}/${b.id}`]?.[zutat.name] ?? zutat.name;
      const alterKey = postenVon(name, grundMenge(zutat, 1).einheit);
      const eigen = seine[r.id]?.[alterKey] === vorrat && alt[alterKey] !== true;
      const an = eigen ? vorrat : alt[alterKey];
      zeile.vorrat &&= vorrat;
      if (an === true) zeile.ja = true;
      if (an === false) zeile.nein = true;
      if (!zaehlt(r) && !eigen) continue;
      addiere(zeile.alle, posten);
      if (an !== false) addiere(zeile.ohneDa, posten);
      else if (menge == null) zeile.daOhneZahl = true;
      if (an === true) addiere(zeile.nurJa, posten);
    }
  }
  for (const [key, { vorrat, ja, nein, daOhneZahl, alle, ohneDa, nurJa }] of zeilen) {
    if (!ja && !nein) continue;
    const s = gedeckt[key] ?? {};
    const da = runde(alle.menge - ohneDa.menge, 3);
    // Eine Zeile aus dem Vorrat bleibt nur so weit auf der Liste, wie sie es war: Der Rest gilt als vorhanden.
    if (vorrat) gedeckt[key] = ja ? { ...s, will: true, habe: runde(alle.menge - nurJa.menge, 3) } : {};
    else if (nein) gedeckt[key] = { ...s, habe: Math.max(zahl(s.habe), da) || daOhneZahl };
    else delete s.habe;
  }
}

/** Nicht mehr gedeckt, als gebraucht wird; was kein Gericht mehr braucht, wird vergessen. */
function begrenze(gedeckt, bedarf) {
  for (const [key, s] of Object.entries(gedeckt)) {
    const zeile = bedarf.get(key);
    if (!zeile || (zeile.vorrat && !s.will && !s.wagen)) { delete gedeckt[key]; continue; }
    if (zeile.menge == null) for (const feld of FELDER) s[feld] = !!s[feld];
    else {
      let zuViel = summe(s) - ganze(zeile.menge, zeile.einheit);
      for (const feld of FELDER) {
        const n = Math.min(zahl(s[feld]), Math.max(0, zuViel));
        s[feld] = runde(zahl(s[feld]) - n, 3);
        zuViel -= n;
      }
    }
    for (const feld of FELDER) if (!s[feld]) delete s[feld];
    if (!zeile.vorrat) delete s.will;
    if (leer(s)) delete gedeckt[key];
  }
}

/**
 * Das Rezept ist in den Plan gekommen: Was in seiner eigenen Liste da war, ist es auch dort, höchstens so viel, wie es selbst braucht.
 * `bedarf`: der Gerichte, die schon übernommen sind, mit diesem.
 */
function uebernimm(gedeckt, bedarf, r, eigene) {
  const seiner = bedarfVon([r]);
  const seine = inHeutigenPosten(eigene, seiner);
  begrenze(seine, seiner);
  for (const [key, neu] of Object.entries(seine)) {
    const zeile = bedarf.get(key);
    const s = (gedeckt[key] ??= {});
    // Nur dieses Gericht wollte es aus dem Vorrat auf der Liste: Was die anderen davon brauchen, ist daheim.
    if (zeile.vorrat && !s.will && !s.wagen) s.habe = runde(zahl(zeile.menge) - zahl(seiner.get(key).menge), 3);
    if (neu.will) s.will = true;
    for (const feld of FELDER.filter((f) => neu[f])) {
      if (neu[feld] !== true) s[feld] = runde(zahl(s[feld]) + neu[feld], 3);
      else if (!s[feld]) s[feld] = true;
    }
  }
}

/** Ein gespeicherter Posten, der seither anders heißt oder in einer anderen Einheit gekauft wird, zieht um. */
function inHeutigenPosten(gedeckt, bedarf) {
  const neu = {};
  for (const [key, s] of Object.entries(gedeckt ?? {})) {
    if (!s || typeof s !== 'object') continue;
    const ziel = bedarf.has(key) ? key : heutigerPosten(key, 1).key;
    const da = (neu[ziel] ??= {});
    if (s.will) da.will = true;
    for (const feld of FELDER.filter((f) => s[f])) {
      const menge = s[feld] === true || ziel === key ? s[feld] : heutigerPosten(key, s[feld]).menge;
      da[feld] = menge === true || menge == null ? da[feld] ?? true : zahl(da[feld]) + menge;
    }
  }
  return neu;
}

/** Der Stand unter `ort`, wie er heute gilt: { gedeckt, gekocht } oder null, wenn nichts gemerkt ist. Ändert nichts. */
function geordnet(ort, jetzt) {
  const e = z.einkauf[ort];
  const rezepte = rezepteVon(ort);
  // Eine alte Fassung führt den Plan bei einem einzigen Gericht unter dessen Namen.
  const haken = (ort === PLAN_LISTE && rezepte.length === 1 ? z.einkauf[rezepte[0].id] : e)?.auswahl;
  const verfallen = (x) => jetzt - (x?.um ?? jetzt) > VERFALL;
  const eigene = ort === PLAN_LISTE ? rezepte.filter((r) => z.einkauf[r.id]) : [];
  const eigeneHaken = rezepte.length > 1 ? Object.fromEntries(eigene.map((r) => [r.id, z.einkauf[r.id].auswahl]).filter(([, x]) => !leer(x))) : {};
  const mitgebracht = eigene.filter((r) => !leer(z.einkauf[r.id].gedeckt) && !verfallen(z.einkauf[r.id]));
  if (leer(e?.gedeckt) && leer(e?.gekocht) && leer(haken) && leer(eigeneHaken) && !mitgebracht.length) return null;
  if (ort !== PLAN_LISTE && leer(haken) && verfallen(e)) return null;

  const bedarf = bedarfVon(rezepte);
  const gedeckt = inHeutigenPosten(e?.gedeckt, bedarf);
  const gekocht = {};
  const vorher = structuredClone(e?.gekocht);
  const eben = new Set();
  const zurueck = new Map(); // Teile, deren Haken wieder weg ist
  for (const r of rezepte) for (const b of r.bausteine) {
    const teil = `${r.id}/${b.id}`;
    // Ohne `gekocht` beginnt die Liste erst: Was schon gemacht ist, stand nie darauf.
    if (schonGemacht(r, b)) {
      gekocht[teil] = vorher?.[teil] ?? {};
      if (vorher && !vorher[teil]) eben.add(teil);
    } else if (vorher?.[teil]) zurueck.set(teil, new Set(teilPosten(r, b).map((x) => x.key)));
  }
  for (const [teil, keys] of zurueck) {
    gibZurueck(gedeckt, vorher[teil]);
    delete vorher[teil];
    zurueck.delete(teil);
    // Was gerade erst abgehakt wurde, verbraucht erst danach; was noch zurückkommt, gilt bis dahin als gemacht.
    gleicheEierAus(gedeckt, vorher, keys, bedarfVon(rezepte, eben, zurueck), bedarfVon(rezepte, new Set([...eben, ...Object.keys(vorher)])));
  }
  if (eben.size) {
    let mit = bedarfVon(rezepte, eben);
    for (const r of rezepte) for (const b of r.bausteine) {
      const teil = `${r.id}/${b.id}`;
      if (!eben.delete(teil)) continue;
      const ohne = bedarfVon(rezepte, eben);
      gekocht[teil] = verbrauche(gedeckt, new Set(teilPosten(r, b).map((x) => x.key)), mit, ohne);
      mit = ohne;
    }
  }
  const drin = rezepte.filter((r) => !mitgebracht.includes(r));
  for (const r of mitgebracht) {
    drin.push(r);
    uebernimm(gedeckt, bedarfVon(drin), r, z.einkauf[r.id].gedeckt);
  }
  if (!leer(haken) || !leer(eigeneHaken)) ausHaken(gedeckt, haken, eigeneHaken, rezepte, (r) => ort !== PLAN_LISTE || eintraege().some((x) => x.rezept === r.id && (wirdEingekauft(x) || x.einkauf !== undefined)));
  begrenze(gedeckt, bedarf);
  return leer(gedeckt) && Object.values(gekocht).every(leer) ? null : { gedeckt, gekocht };
}

/** `z.einkauf`, wie es nach `ordneEinkauf` wäre; ändert nichts. */
export function geordneterEinkauf(jetzt = Date.now()) {
  if (!daten.rezepte.length) return z.einkauf;
  const neu = {};
  for (const liste of new Set([PLAN_LISTE, ...Object.keys(z.einkauf)])) {
    const e = z.einkauf[liste];
    if (liste !== PLAN_LISTE && !rezept(liste)) { neu[liste] = e; continue; } // kennt dieses Gerät nicht: bleibt, wie es ist
    const stand = liste !== PLAN_LISTE && imPlan(liste) ? null : geordnet(liste, jetzt);
    if (!e && !stand) continue;
    const { gedeckt, gekocht, um, ...rest } = e ?? { zukauf: {} };
    neu[liste] = { ...rest, auswahl: {}, ...stand, ...(stand && liste !== PLAN_LISTE && { um: um ?? jetzt }) };
  }
  return neu;
}
/** Vor jedem Speichern und nach jedem Lesen eines Stands, den ein anderes Fenster oder Gerät geschrieben hat. Speichert nicht. */
export function ordneEinkauf(jetzt = Date.now()) {
  const neu = geordneterEinkauf(jetzt);
  for (const liste of Object.keys(neu)) if (JSON.stringify(neu[liste]) !== JSON.stringify(z.einkauf[liste])) z.einkauf[liste] = neu[liste];
}
vorJedemSpeichern(ordneEinkauf);

// ---------- Die Liste lesen ----------

/** Wie viel von der Bedarfszeile fehlt, genau; bei einer Zeile ohne Menge 1 oder 0. */
function fehltVon(zeile, s) {
  if (zeile.vorrat && !s?.will && !s?.wagen) return 0;
  if (zeile.menge == null) return s?.habe || s?.wagen ? 0 : 1;
  const rest = zeile.menge - summe(s);
  // Ein Spritzer Zitrone ist kein Rest, den man nachkauft; ohne jede Zitrone steht sie auf der Liste.
  return (summe(s) ? fehlt(rest, zeile.einheit) : rest > 0) ? rest : 0;
}

/** Bedarfszeilen einer Liste mit ihrem Stand: [{ zeile, s, offen, stelle }]; `stelle`: größer heißt später geändert. */
function rechne(liste, jetzt = Date.now()) {
  const ort = ortVon(liste);
  const gedeckt = geordnet(ort, jetzt)?.gedeckt ?? {};
  const gewaehlt = einkaufsWahl(eintraege()).map((e) => rezept(e.rezept));
  const eigene = liste === PLAN_LISTE ? gewaehlt : [rezept(liste)].filter(Boolean);
  const alle = liste !== ort ? bedarfVon([...new Set([...gewaehlt, ...eigene])]) : null;
  const reihe = Object.keys(gedeckt);
  return [...bedarfVon(eigene).values()].map((seine) => {
    const zeile = alle?.get(seine.key) ?? seine;
    return { zeile, s: gedeckt[zeile.key], offen: fehltVon(zeile, gedeckt[zeile.key]), stelle: reihe.indexOf(zeile.key) };
  });
}

/**
 * Die Einkaufsliste mit ihrem Stand: { kaufen, vorrat }, Zeilen wie aus `einkaufsListe`, dazu
 *   zustand  'offen'; 'rest' (ein Teil ist da: „noch …"); 'wagen' oder 'habe' (nichts fehlt mehr); 'vorrat' (nicht auf der Liste)
 *   fehlt    { menge, einheit } was noch zu kaufen ist, sonst null
 *   hast     { menge, einheit } was davon schon da ist, daheim oder im Wagen, sonst null; `habe` und `wagen` dasselbe je für sich
 *   stelle   wann die Zeile zuletzt geändert wurde: größer heißt später
 * `liste`: '*' für die gewählten Gerichte im Plan oder ein Rezept.
 */
export function einkaufsBild(liste) {
  const zeilen = rechne(liste).map(({ zeile, s, offen, stelle }) => {
    const da = zeile.menge != null && summe(s);
    const zustand = offen ? (da ? 'rest' : 'offen') : s?.wagen ? 'wagen' : zeile.vorrat && !s?.will ? 'vorrat' : 'habe';
    const { menge, einheit, anders } = zeile;
    const teil = (n) => (n ? angabe(menge == null ? null : Math.min(zahl(n), ganze(menge, einheit)), einheit, { genau: true, anders }) : null);
    return {
      ...alsZeile(zeile), ausVorrat: zeile.vorrat, zustand, stelle, habe: teil(s?.habe), wagen: teil(s?.wagen),
      fehlt: offen ? angabe(menge == null ? null : offen, einheit, { anders }) : null,
      hast: da ? angabe(Math.min(da, ganze(menge, einheit)), einheit, { genau: true, anders }) : null
    };
  });
  return { kaufen: zeilen.filter((x) => !x.ausVorrat), vorrat: zeilen.filter((x) => x.ausVorrat) };
}

/** Die Zeile mit einer anderen Menge; der Name passt dann zu ihr: „1 Ei" von 3 Eiern. */
export const mitMenge = (zeile, menge) => ({ ...zeile, ...menge, name: beugeName(zeile.name, menge.menge, menge.einheit) });
export const istOffen = (zeile) => !!zeile.fehlt;
/** Was an Bring oder Picnic geht: alles Offene mit der Menge, die fehlt; zuerst „Zu kaufen", dann Vorrat. */
export const offeneZeilen = ({ kaufen, vorrat }) => [...kaufen, ...vorrat].filter(istOffen).map((x) => mitMenge(x, x.fehlt));

/** Steht die Zeile offen auf der Liste? Zu kaufen ist es vorab, Vorrat nicht. */
export function gewaehlt(liste, key, ausVorrat) {
  const zeile = rechne(liste).find((x) => x.zeile.key === alsPosten(key));
  return zeile ? !!zeile.offen : !ausVorrat;
}

// ---------- Ändern ----------

function aendere(liste, key, tun) {
  ordneEinkauf();
  const treffer = rechne(liste).find((x) => x.zeile.key === alsPosten(key));
  if (!treffer) return;
  const ort = ortVon(liste);
  const eintrag = eintragFuer(ort);
  const s = { ...eintrag.gedeckt?.[treffer.zeile.key] };
  const ergebnis = tun(s, treffer);
  const { [treffer.zeile.key]: _, ...andere } = eintrag.gedeckt ?? {};
  eintrag.gedeckt = { ...andere, [treffer.zeile.key]: s };
  if (ort !== PLAN_LISTE) eintrag.um = Date.now();
  speichern();
  return ergebnis;
}
/** Was fehlt, kommt zu `feld` dazu. */
function decke(s, feld, { zeile, offen }) {
  if (zeile.menge == null) s[feld] = true;
  else if (offen) s[feld] = zahl(s[feld]) + ganze(offen, zeile.einheit);
}

/** Das Kästchen in „Bestellen": an heißt „brauche ich", aus „habe ich". */
export function setzeAuswahl(liste, key, an) {
  aendere(liste, key, (s, x) => {
    if (an) delete s.habe; else if (!x.zeile.vorrat) decke(s, 'habe', x);
    if (x.zeile.vorrat) { delete s.habe; if (an) s.will = true; else delete s.will; }
  });
}
/**
 * „Im Laden": Was fehlt, liegt im Wagen, oder es kommt wieder heraus. Liefert, was vorher im Wagen lag; als `bis` übergeben, geht es
 * beim Herausnehmen nur bis dahin zurück (der zweite Tipp auf eine Rest-Zeile).
 */
export function setzeImWagen(liste, key, an, bis) {
  return aendere(liste, key, (s, x) => {
    const vorher = s.wagen;
    if (an) decke(s, 'wagen', x);
    else {
      if (bis) s.wagen = bis; else delete s.wagen;
      if (x.zeile.vorrat) s.will = true; // zurück auf die Liste, nicht zurück in den Vorrat
    }
    return vorher;
  });
}

/** Die eigene Liste eines Rezepts vergessen; „selbst machen oder zukaufen" bleibt. Der Plan ist nicht berührt. */
export function leereAuswahl(rid) {
  if (!z.einkauf[rid]) return;
  z.einkauf[rid] = { zukauf: z.einkauf[rid].zukauf, auswahl: {} };
  speichern();
}

/** Zeilen nach Abteilung, in der Reihenfolge des Ladens: [{ name, zeilen }]; was keine hat, steht unter der letzten. */
export function nachAbteilung(zeilen) {
  const alle = Object.entries(daten.abteilungen).map(([name, waren]) => ({ name, waren: new Set(waren.map((x) => postenVon(x, ''))), zeilen: [] }));
  if (!alle.length) alle.push({ name: 'Sonstiges', waren: new Set(), zeilen: [] });
  for (const zeile of zeilen) {
    const ware = postenVon(zeile.key.slice(0, zeile.key.lastIndexOf('|')), '');
    (alle.find((a) => a.waren.has(ware)) ?? alle.at(-1)).zeilen.push(zeile);
  }
  return alle.filter((a) => a.zeilen.length).map(({ name, zeilen: seine }) => ({ name, zeilen: seine }));
}
