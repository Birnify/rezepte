// Zutaten eines Schritts erkennen und die fetten Mengen im Satz auf andere Portionen umrechnen.
// Grundsatz: Im Zweifel nicht umrechnen und nichts raten.
import { zutatMenge, portionenText } from '../helfer.js';
import { beuge, beugeName, mengeSpanne, mengeInListe } from './beugung.js';
import { loeseKlammern, maskiere } from './klammern.js';

// Wörter, die in der Liste vor dem Komma stehen, im Satz aber anders heißen.
const KURZFORMEN = {
  portwein: ['Port'],
  'parmigiano reggiano': ['Parmigiano', 'Parmesan'],
  lorbeerblatt: ['Lorbeer'],
};
// „Fond" meint den Kalbsfond der Liste, aber nur, wenn genau eine Zutat so endet.
const OBERBEGRIFFE = ['fond', 'öl', 'essig', 'salz', 'zucker', 'mehl', 'wein', 'stärke', 'senf', 'brühe', 'sahne', 'milch'];
// Was aus mehreren Zutaten schon verrührt ist und im Satz nur noch als Ganzes steht. Auf der Karte stehen alle davon.
const GEMISCHE = { eimasse: ['ei', 'vollei', 'eigelb', 'eiweiß'] };
// „Knoblauchzehen", „Butterwürfel"
const ANHAENGE = ['zehe', 'zehen', 'zweig', 'zweige', 'zweigen', 'blatter', 'blattern', 'blattchen', 'nadeln', 'wurfel', 'wurfeln', 'flockchen'];

const EINHEITEN = ['g', 'kg', 'ml', 'l', 'el', 'tl', 'stück', 'stücke', 'prise', 'prisen', 'zehe', 'zehen', 'zweig', 'zweige',
  'zweigen', 'blatt', 'blätter', 'scheibe', 'scheiben', 'bund', 'dose', 'dosen', 'päckchen', 'glas', 'würfel'];
const MENGENEINHEITEN = ['g', 'kg', 'ml', 'l', 'el', 'tl'];
const NIE = /^(min\.?|minuten?|std\.?|stunden?|sekunden?|sek\.?|°c?|grad|cm|mm|%|portion(en)?|mal|umdrehungen?|tage?n?)$/i;

const BRUECKE = ['der', 'die', 'das', 'den', 'dem', 'des', 'vom', 'von'];
const SPERRE = ['und', 'oder', 'mit', 'in', 'im', 'auf', 'zu', 'zum', 'zur', 'bis', 'aus', 'für', 'je', 'pro', 'à', 'bei', 'an', 'nach'];

// Die „je"-Regel, auch für die Prüfung (werkzeug/mengenzahlen.mjs). „je Korn", „pro Keule": Jedes Hauptwort hinter „je" oder
// „pro" ist ein Stück, und alles danach im Satz gilt je Stück. Zeiten und Seiten nicht; „je nach …" ist klein.
const JE_HAUPTWORT = /(?<!\p{L})(?:[Jj]e|[Pp]ro)\s+(?!(?:Seite|Sekunde|Minute|Stunde|Tag|Woche)(?!\p{L}))\p{Lu}\p{L}+/u;
const JEDES = /(?<!\p{L})jede[nmrs]?\s+(Roulade|Schale|Teller|Portion|Förmchen|Glas|Stück|Person|Teigling|Raviolo|Liter|Scheibe|Kugel|Nocke|Schicht)/iu;
export const SATZENDE = /(?<!(?<!\p{L})ca)[.!?;:]\s+/u; // „ca. 135 g" endet nicht mit dem Punkt
/** „2 Riegel pro Teller": „je" oder „pro" höchstens vier Wörter hinter der Zahl, im selben Satzteil: 'pro Teller', sonst ''. */
export const jeDahinter = (danach) => /^(?:\s+[\p{L}-]+){1,4}\s+((?:pro|je)\s+\p{Lu}\p{L}*)/u.exec(danach.replaceAll('*', ''))?.[1] ?? '';
/** Steht in diesem Satzanfang „je Schale", „jede Kugel"? */
export const jeHauptwort = (davor) => {
  const satz = davor.replaceAll('*', '').split(SATZENDE).at(-1);
  return JE_HAUPTWORT.test(satz) || JEDES.test(satz);
};

const norm = (s) => s.toLocaleLowerCase('de').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u');
const gross = (s) => s[0] !== s[0].toLocaleLowerCase('de');

/** Passt ein Wort des Satzes zu einem Wort der Zutat, auch gebeugt oder in der Mehrzahl? */
function wortPasst(wort, haupt) {
  const w = norm(wort);
  const n = norm(haupt);
  if (w === n) return true;
  if (!gross(wort)) return false; // „salzen", „ein" sind kein Salz und kein Ei
  if (n === 'ei') return w === 'eier' || w === 'eiern';
  if (n.length <= 3) return false;
  if (['n', 'en', 'e', 's', 'es', 'er', 'ern'].some((e) => w === n + e)) return true;
  if (w.length >= 4 && ['n', 'en', 'e'].some((e) => n === w + e)) return true;
  return w.startsWith(n) && ANHAENGE.includes(w.slice(n.length));
}

/** Die Wortfolgen, unter denen eine Zutat im Satz stehen kann. */
function namen(zutat) {
  const haupt = zutat.name.replace(/\([^)]*\)/g, '').split(',')[0].trim();
  const alle = [haupt];
  const teile = haupt.split(/\s+(?:und|oder)\s+/);
  if (teile.length > 1) alle.push(...teile.filter((t) => !t.startsWith('-')));
  const vorn = haupt.split(/\s+(?:in|aus|von|vom|mit)\s+/)[0];
  alle.push(vorn);
  const w = vorn.split(/\s+/);
  if (w.length > 1) {
    if (/^(Tawny|Ruby|Rote)$/.test(w[0])) alle.push(w.at(-1));
    else if (/^(Tipo|Type|\d.*|Romano|Reggiano|secco|Extra|DOP|al)$/.test(w[1])) alle.push(w[0]);
  }
  for (const n of [...alle]) {
    alle.push(...(KURZFORMEN[n.toLocaleLowerCase('de')] || []));
    const ohne = n.replace(/^(Bio-|San-Marzano-)/, '');
    if (ohne !== n) alle.push(ohne);
  }
  return [...new Set(alle)].map((n) => n.split(/\s+/));
}

/** Satz ohne die ** zerlegt in Wörter und Satzzeichen; `pos` zeigt in den Originaltext. */
function zerlege(text) {
  return [...text.matchAll(/[\p{L}\p{N}°%]+(?:[-'’][\p{L}\p{N}]+)*-?|[^\s*\p{L}\p{N}]/gu)]
    .map((m) => ({ w: m[0], pos: m.index }));
}
const istWort = (t) => !!t && /[\p{L}\p{N}]/u.test(t.w);

/** Die Zutaten, die ab Wort i genannt sind: { zutaten, laenge } oder null; `gemisch`: Gemeint sind alle, nicht eine davon. */
function nennung(woerter, i, zutaten) {
  if (!istWort(woerter[i]) || woerter[i].w.endsWith('-')) return null;
  let laenge = 0;
  let treffer = [];
  for (const z of zutaten) {
    for (const folge of namen(z)) {
      if (folge.length < laenge || !folge.every((n, k) => woerter[i + k] && wortPasst(woerter[i + k].w, n))) continue;
      if (folge.length > laenge) { laenge = folge.length; treffer = []; }
      if (!treffer.includes(z)) treffer.push(z);
    }
  }
  if (treffer.length) return { zutaten: treffer, laenge };
  const w = woerter[i].w.toLocaleLowerCase('de');
  const drin = GEMISCHE[w] ? zutaten.filter((z) => GEMISCHE[w].includes(namen(z)[0].at(-1).toLocaleLowerCase('de'))) : [];
  if (drin.length) return { zutaten: drin, laenge: 1, gemisch: true };
  if (!gross(woerter[i].w) || !OBERBEGRIFFE.includes(w)) return null;
  const enden = zutaten.filter((z) => namen(z)[0].at(-1).toLocaleLowerCase('de').endsWith(w));
  return enden.length === 1 ? { zutaten: enden, laenge: 1 } : null;
}

const alsZahl = (s) => Number(s.replace(',', '.'));

/** Steht die Stelle in einem Satz, dessen Angaben je Stück gelten? */
function jeStueck(text, von) {
  if (jeHauptwort(text.slice(0, von))) return true;
  const satz = text.slice(0, von).split(SATZENDE).at(-1);
  // „Je **40 g** Nussbutter **2 TL** …": ein Verhältnis. Mit „und" oder Komma dazwischen ist es eine Aufzählung.
  const paar = /^Je\s+\*\*[^*]+\*\*([^*]*)\*\*/.exec(text.slice(von - satz.length));
  return !!paar && satz.includes('**') && !/,|\sund\s/.test(paar[1]);
}

/** Die fetten Stellen, die mit einer Zahl beginnen, samt der Zutat, deren Menge sie sind. */
function mengenStellen(text, zutaten) {
  const woerter = zerlege(text);
  const einheiten = new Set([...EINHEITEN, ...zutaten.map((z) => (z.einheit || '').toLocaleLowerCase('de')).filter(Boolean)]);
  const stellen = [];
  for (const m of text.matchAll(/\*\*(.+?)\*\*/g)) {
    const t = /^((?:ca\.\s*)?)(\d+(?:,\d+)?)(?:\s*[–-]\s*(\d+(?:,\d+)?))?(?![\d.,/])(.*)$/.exec(m[1]);
    if (!t) continue;
    const [, ca, a, b, schwanz] = t;
    const erstes = /^\s*([^\s]+)/.exec(schwanz)?.[1] || '';
    const einheit = einheiten.has(erstes.toLocaleLowerCase('de')) ? erstes : '';
    const rest = einheit ? schwanz.slice(schwanz.indexOf(einheit) + einheit.length) : schwanz;
    const stelle = {
      von: m.index, bis: m.index + m[0].length, ca, einheit, rest,
      zahlen: [a, b].filter(Boolean).map(alsZahl),
      nie: NIE.test(erstes) || /^\s*[°%]/.test(schwanz),
      je: null, zutat: null, wort: -1,
    };
    stellen.push(stelle);
    if (jeStueck(text, m.index)) stelle.je = 'satz';

    const davor = woerter.filter((x) => x.pos < m.index).slice(-3).map((x) => x.w.toLocaleLowerCase('de'));
    const letztes = davor.at(-1) === '.' && davor.at(-2) === 'ca' ? davor.at(-3) : davor.at(-1);
    if (letztes === 'stufe' || letztes === 'ring') stelle.nie = true;
    if (letztes === 'je' || letztes === 'à' || letztes === 'pro') stelle.je = 'davor';
    else if (/(^|\s)(je|pro|à)(\s|$)/.test(m[1])) stelle.je ||= 'darin';
    const dahinter = jeDahinter(m[1].slice(m[1].length - schwanz.length) + text.slice(m.index + m[0].length));
    if (dahinter && !stelle.je) Object.assign(stelle, { je: 'dahinter', jeText: dahinter });
    // Schnittangabe: „in 10 Scheiben schneiden"
    if ((letztes === 'in' || letztes === 'zu') && /^(scheiben?|stücke?n?|würfel)$/i.test(erstes)) stelle.nie = true;
    if (stelle.nie) continue;

    // Das Hauptwort hinter der Menge: höchstens vier Beiwörter dazwischen.
    let i = woerter.findIndex((x) => x.pos >= m.index + 2 + m[1].length - rest.length);
    for (let k = 0; i >= 0 && k < 5 && istWort(woerter[i]); k++, i++) {
      const n = nennung(woerter, i, zutaten);
      if (n?.gemisch) break; // „**115 g** Eimasse" ist die Menge von keiner einzelnen
      if (n) {
        const beiwoerter = woerter.filter((x) => x.pos > m.index && x.pos < woerter[i].pos).map((x) => norm(x.w));
        stelle.zutat = waehle(n.zutaten, beiwoerter, stelle);
        stelle.wort = i;
        const dahinter = woerter[i + n.laenge]?.w.toLocaleLowerCase('de');
        if (dahinter === 'je' || dahinter === 'pro') {
          stelle.je ||= 'dahinter';
          stelle.jeText = `${dahinter} ${woerter[i + n.laenge + 1]?.w || ''}`.trim();
        }
        break;
      }
      const w = woerter[i].w;
      const klein = w.toLocaleLowerCase('de');
      if (SPERRE.includes(klein) || (gross(w) && !BRUECKE.includes(klein) && !woerter[i].w.startsWith('TK'))) break;
    }
    // Eine blanke Zahl ist nie die Menge von etwas, das gewogen oder gemessen wird.
    if (stelle.zutat && !einheit && MENGENEINHEITEN.includes((stelle.zutat.einheit || '').toLocaleLowerCase('de'))) stelle.zutat = null;
  }
  return { woerter, stellen };
}

const eigenschaften = (z) => z.name.split(',').slice(1);
/** Die Kandidaten, zu denen ein Beiwort passt („kalte" zu „Butter, kalt"); passt keines, alle. */
function nachBeiwort(kandidaten, beiwoerter) {
  const mit = kandidaten.filter((z) => eigenschaften(z).some((q) => beiwoerter.some((w) => w.startsWith(norm(q.trim())))));
  return mit.length ? mit : kandidaten;
}
const gleicheEinheit = (stelle) => (z) => (z.einheit || '') === stelle.einheit;
const gleicheMenge = (stelle) => (z) => z.menge === stelle.zahlen[0] && gleicheEinheit(stelle)(z);

/** Fürs Umrechnen im Satz: Beiwort, sonst gleiche Menge, sonst gleiche Einheit, sonst die erste. */
function waehle(kandidaten, beiwoerter, stelle) {
  const rest = nachBeiwort(kandidaten, beiwoerter);
  return rest.find(gleicheMenge(stelle)) || rest.find(gleicheEinheit(stelle)) || rest[0];
}

/**
 * Für die Karte: die eine gemeinte von mehreren gleichnamigen Zutaten, sonst null. Es entscheiden das Beiwort, dann die
 * Menge im Satz (`stelle` gehört zum Wort, `lose` steht woanders im Satz), dann, was frühere Schritte übrig lassen.
 */
function bestimme(kandidaten, beiwoerter, stelle, lose, verbraucht) {
  let rest = nachBeiwort(kandidaten, beiwoerter);
  const enger = (passt) => { const x = rest.filter(passt); if (x.length) rest = x; return x.length > 0; };
  const genau = stelle ? enger(gleicheMenge(stelle)) || (enger(gleicheEinheit(stelle)), false)
    : enger((z) => lose.some((s) => gleicheMenge(s)(z)));
  if (rest.length === 1) return rest[0];
  rest = rest.filter((z) => !verbraucht(z));
  // Gleich große Mengen: Ohne Beiwort im Satz ist die schlichte gemeint („Butter", nicht „Butter, kalt").
  if (genau && rest.length > 1) enger((z) => !eigenschaften(z).length);
  return rest.length === 1 ? rest[0] : null;
}

const grundname = (z) => z.name.split(',')[0].trim();
/**
 * Bleibt die Wahl zwischen Einträgen desselben Namens offen („Butter" und „Butter zum Fetten"), steht der gemeinsame Name
 * ohne Menge da; sind es verschiedene Zutaten, null: lieber nichts zeigen als das Falsche.
 */
function gemeinsame(kandidaten) {
  const name = grundname(kandidaten[0]);
  return kandidaten.every((z) => grundname(z) === name) ? { name, offen: true } : null;
}

// Gerundet wie die Zutatenzeile: „**2** Knoblauchzehen" nach der Einheit „Zehen", Gezähltes nach der Menge der Liste.
const umgerechnet = (stelle, faktor) => stelle.zahlen
  .map((n) => zutatMenge({ menge: n, einheit: stelle.einheit || stelle.zutat.einheit, skalierung: stelle.zutat.skalierung, basis: stelle.zutat.menge }, faktor));

/** Teilmenge ohne Zahl vor dem Hauptwort: 'Rest', 'die Hälfte', 'ein Drittel', '' – oder null. */
function teilmenge(woerter, i, laenge) {
  // „Je die Hälfte Hackfleisch und Feta" gilt für beide.
  const satz = woerter.slice(0, i).map((x) => x.w.toLocaleLowerCase('de')).join(' ').split(/ [.!?;](?: |$)/).at(-1);
  if (/(^| )je die hälfte( |$)/.test(satz)) return 'die Hälfte';
  const davor = [];
  for (let k = i - 1; k >= 0 && davor.length < 4; k--) {
    const w = woerter[k].w.toLocaleLowerCase('de');
    if (!istWort(woerter[k]) || w === 'und' || /^\d/.test(w)) break;
    davor.push(w);
  }
  const danach = woerter[i + laenge]?.w.toLocaleLowerCase('de');
  if (danach) davor.push(danach === 'übrig' ? danach : '');
  if (davor.some((w) => /^(rest|restlich.*|übrig.*)$/.test(w))) return 'Rest';
  if (davor.includes('hälfte')) return 'die Hälfte';
  if (davor.includes('drittel')) return davor.includes('zwei') ? 'zwei Drittel' : 'ein Drittel';
  if (davor.includes('etwas') || davor.includes('wenig')) return '';
  return null;
}

const GRUND = { kg: ['g', 1000], l: ['ml', 1000] };
const inGrund = (menge, einheit) => { const [e, f] = GRUND[einheit] || [einheit || '', 1]; return { menge: menge * f, einheit: e }; };

/**
 * Hat ein Schritt vor Schritt `stelle` die Zutat schon ganz genommen? Es zählen nur die fetten Mengen und „den Rest"; eine
 * Zutat ohne Menge (Salz zum Abschmecken) ist nie verbraucht.
 */
function istVerbraucht(z, stelle, fundeVon) {
  if (z.menge == null) return false;
  const ganz = inGrund(z.menge, z.einheit);
  let genommen = 0;
  for (let i = 0; i < stelle; i++) {
    const e = fundeVon(i).get(z);
    if (!e) continue;
    if (e.text === 'Rest') return true;
    const teil = e.fett && !e.je && e.menge != null ? inGrund(e.menge, e.einheit) : null;
    if (teil?.einheit === ganz.einheit) genommen += teil.menge;
  }
  return genommen >= ganz.menge - 1e-9;
}

/** Zutat (oder ein gemeinsamer Name, siehe `gemeinsame`) → { menge, einheit, text, fett, je? } in Satzreihenfolge. `verbraucht(zutat)` sagt, was frühere Schritte genommen haben. */
function findeZutaten(satz, zutaten, faktor, verbraucht) {
  const text = maskiere(satz);
  const { woerter, stellen } = mengenStellen(text, zutaten);
  const lose = stellen.filter((s) => !s.zutat && !s.nie);
  const funde = new Map();
  const offene = new Map(); // Name → derselbe Schlüssel, wenn der Satz ihn zweimal nennt
  for (let i = 0; i < woerter.length; i++) {
    const n = nennung(woerter, i, zutaten);
    if (!n) continue;
    if (n.gemisch) {
      for (const z of n.zutaten.filter((x) => !funde.has(x))) {
        const m = zutatMenge(z, faktor);
        funde.set(z, { menge: m, einheit: z.einheit || '', zaehlt: m, fett: false, text: m === null ? z.einheit || '' : mengeSpanne([m], z.einheit) });
      }
      continue;
    }
    const stelle = stellen.find((s) => s.wort === i && s.zutat);
    const davor = stelle ? woerter.filter((x) => x.pos > stelle.von && x.pos < woerter[i].pos) : woerter.slice(Math.max(0, i - 2), i);
    let z = n.zutaten.length === 1 ? n.zutaten[0] : bestimme(n.zutaten, davor.map((x) => norm(x.w)), stelle, lose, verbraucht);
    const ab = i;
    i += n.laenge - 1;
    if (!z) {
      z = gemeinsame(n.zutaten);
      if (!z) continue;
      if (!offene.has(z.name)) offene.set(z.name, z);
      z = offene.get(z.name);
    }
    let eintrag;
    if (stelle) {
      const zahlen = stelle.je ? stelle.zahlen : umgerechnet(z.offen ? stelle : { ...stelle, zutat: z }, faktor);
      // „die Hälfte der **3 g** Salz": die fette Zahl ist das Ganze, genommen wird nur der Teil.
      const anteil = /(Hälfte|Drittel)\s+(der|des|von)\s*$/.exec(text.slice(0, stelle.von));
      let t = mengeInListe(zahlen, stelle.einheit);
      if (stelle.je === 'davor') t = `je ${t}`;
      if (stelle.je === 'dahinter') t = `${t} ${stelle.jeText}`;
      eintrag = { menge: zahlen.length === 1 ? zahlen[0] : null, einheit: stelle.einheit, text: t, zaehlt: zahlen.at(-1), fett: true, je: !!stelle.je };
      if (anteil) Object.assign(eintrag, { menge: null, zaehlt: null, text: anteil[1] === 'Hälfte' ? 'die Hälfte' : 'ein Drittel' });
    } else {
      const teil = teilmenge(woerter, ab, n.laenge);
      const m = teil === null && !z.offen ? zutatMenge(z, faktor) : null;
      eintrag = { menge: m, einheit: z.einheit || '', zaehlt: m, fett: false, text: teil ?? (m === null ? z.einheit || '' : mengeSpanne([m], z.einheit)) };
    }
    const alt = funde.get(z);
    // Eine im Satz genannte Menge geht vor, die Stelle im Satz bleibt die der ersten Nennung.
    if (!alt || (!alt.fett && eintrag.fett)) funde.set(z, eintrag);
  }
  // Nennt derselbe Satz die Zutat auch eindeutig, meint der offene Name dieselbe.
  for (const [name, z] of offene) {
    if (!funde.get(z).fett && [...funde.keys()].some((x) => !x.offen && grundname(x) === name)) funde.delete(z);
  }
  return funde;
}

const ZWECK = /^(für|zum|zur) /;
/**
 * Die Zutaten des Bausteins, die der Satz nennt, in Satzreihenfolge: [{ name, menge, einheit, text }].
 * `schritt` ist ein Schritt des Bausteins oder sein Text; nur beim Schritt zählt mit, was frühere verbraucht haben. Bei
 * Teilmengen und Bereichen ist `menge` null. Passt ein Wort auf mehrere Zutaten und bleibt offen, welche gemeint ist,
 * steht ihr gemeinsamer Name da; haben sie keinen, fehlt es. `zweck` nur, wo das Rezept einen nennt: „für die Pilze", „zum Braten".
 */
export function zutatenImSchritt(schritt, baustein, faktor = 1) {
  const text = (typeof schritt === 'string' ? schritt : schritt?.text) || '';
  const zutaten = baustein?.zutaten || [];
  const schritte = baustein?.schritte || [];
  const gemerkt = new Map();
  const fundeVon = (i) => {
    if (!gemerkt.has(i)) gemerkt.set(i, findeZutaten(schritte[i].text || '', zutaten, 1, (z) => istVerbraucht(z, i, fundeVon)));
    return gemerkt.get(i);
  };
  const stelle = schritt?.id ? schritte.findIndex((s) => s.id === schritt.id) : schritte.indexOf(schritt);
  const funde = findeZutaten(text, zutaten, faktor, (z) => istVerbraucht(z, stelle, fundeVon));
  // Steht keine Zahl da („Rest", „die Hälfte"), richtet sich der Name nach der Menge der Liste.
  return [...funde].map(([z, { menge: m, einheit, text: t, zaehlt }]) => ({
    name: beugeName(z.name, zaehlt ?? zutatMenge(z, faktor), zaehlt == null ? z.einheit : einheit), menge: m, einheit, text: t, ...(ZWECK.test(z.vorbereitung) && { zweck: z.vorbereitung })
  }));
}

const HERAUS = /(?<!\p{L}|\b(?:vom|von|von de[nrm]|aus de[nrm]) )((?:\p{Lu}[\p{L}-]*(?:, | und )?)+) (?:wieder )?(?:entfernen|herausnehmen|herausfischen|herausheben)/gu;
/** Was für den Schritt bereitzulegen ist: ohne das, was er nur herausnimmt („Lorbeer und Thymian entfernen"). `zutaten`: seine Zutaten. */
export function bereitzulegen({ text }, zutaten) {
  const klein = (x) => x.toLocaleLowerCase('de');
  const heraus = [...text.replaceAll('**', '').matchAll(HERAUS)].flatMap(([, namen]) => namen.split(/, | und /)).map(klein);
  return zutaten.filter(({ name }) => !heraus.some((x) => { const ware = klein(name.split(',')[0]); return ware.startsWith(x) || x.startsWith(ware); }));
}

/**
 * Der Text eines Schritts (Satz, Hinweis, Fertig-Zeichen) für die gewählten Portionen: fette Mengen umgerechnet, Klammern
 * aufgelöst. Eine fette Gramm- oder Löffelangabe, die zu keiner Zutat gehört und nicht als `{…}` oder `{=…}` ausgezeichnet
 * ist, bleibt stehen und bekommt „(für n Portionen)" (n = `grundPortionen`).
 */
export function satzUmgerechnet(text, baustein, faktor, grundPortionen) {
  if (faktor === 1 || !text) return loeseKlammern(text);
  const { stellen } = mengenStellen(maskiere(text), baustein?.zutaten || []);
  let neu = '';
  let bis = 0;
  for (const s of stellen) {
    if (s.nie || s.je) continue;
    let ersatz = text.slice(s.von, s.bis);
    if (s.zutat) {
      const zahlen = umgerechnet(s, faktor);
      if (zahlen.some((n, k) => n !== s.zahlen[k])) {
        const rest = s.rest.replace(/[\p{L}-]+$/u, (w) => w.replace(/[^-]+$/, (x) => beuge(x, zahlen.at(-1))));
        ersatz = `**${s.ca}${mengeSpanne(zahlen, s.einheit)}${rest}**`;
        // „**1** Zwiebel": Das Hauptwort hinter der fetten Zahl richtet sich mit.
        const [ganz, luecke, wort] = (!s.einheit && !rest && /^(\s+)(\p{Lu}\p{L}+)/u.exec(text.slice(s.bis))) || [''];
        if (ganz) { ersatz += luecke + beuge(wort, zahlen.at(-1)); s.bis += ganz.length; }
      }
    } else if (grundPortionen && MENGENEINHEITEN.includes(s.einheit.toLocaleLowerCase('de'))) {
      ersatz += ` (für ${portionenText(grundPortionen)})`;
    }
    neu += text.slice(bis, s.von) + ersatz;
    bis = s.bis;
  }
  return loeseKlammern(neu + text.slice(bis), faktor);
}
