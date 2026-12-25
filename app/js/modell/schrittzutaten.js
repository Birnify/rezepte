// Zutaten eines Schritts erkennen und die fetten Mengen im Satz auf andere Portionen umrechnen.
// Grundsatz: Im Zweifel nicht umrechnen und nichts raten.
import { zutatMenge, mengeText, portionenText } from '../helfer.js';

// Wörter, die in der Liste vor dem Komma stehen, im Satz aber anders heißen.
const KURZFORMEN = {
  portwein: ['Port'],
  'parmigiano reggiano': ['Parmigiano', 'Parmesan'],
  lorbeerblatt: ['Lorbeer'],
};
// „Fond" meint den Kalbsfond der Liste, aber nur, wenn genau eine Zutat so endet.
const OBERBEGRIFFE = ['fond', 'öl', 'essig', 'salz', 'zucker', 'mehl', 'wein', 'stärke', 'senf', 'brühe', 'sahne', 'milch'];
// „Knoblauchzehen", „Butterwürfel"
const ANHAENGE = ['zehe', 'zehen', 'zweig', 'zweige', 'zweigen', 'blatter', 'blattern', 'blattchen', 'nadeln', 'wurfel', 'wurfeln', 'flockchen'];

const EINHEITEN = ['g', 'kg', 'ml', 'l', 'el', 'tl', 'stück', 'stücke', 'prise', 'prisen', 'zehe', 'zehen', 'zweig', 'zweige',
  'zweigen', 'blatt', 'blätter', 'scheibe', 'scheiben', 'bund', 'dose', 'dosen', 'päckchen', 'glas', 'würfel'];
const MENGENEINHEITEN = ['g', 'kg', 'ml', 'l', 'el', 'tl'];
const NIE = /^(min\.?|minuten?|std\.?|stunden?|sekunden?|sek\.?|°c?|grad|cm|mm|%|portion(en)?|mal|umdrehungen?|tage?n?)$/i;
const MEHRZAHL = [['Zweig', 'Zweige'], ['Zehe', 'Zehen'], ['Scheibe', 'Scheiben'], ['Blatt', 'Blätter'], ['Prise', 'Prisen'],
  ['Dose', 'Dosen'], ['Ei', 'Eier'], ['Tomate', 'Tomaten'], ['Orange', 'Orangen'], ['Zitrone', 'Zitronen'],
  ['Zwiebel', 'Zwiebeln'], ['Schalotte', 'Schalotten'], ['Karotte', 'Karotten'], ['Gurke', 'Gurken']];

const BRUECKE = ['der', 'die', 'das', 'den', 'dem', 'des', 'vom', 'von'];
const SPERRE = ['und', 'oder', 'mit', 'in', 'im', 'auf', 'zu', 'zum', 'zur', 'bis', 'aus', 'für', 'je', 'pro', 'à', 'bei', 'an', 'nach'];

// „je Roulade", „pro Portion": alles danach im Satz gilt je Stück und wird nicht umgerechnet.
const JE_STUECK = /(?<!\p{L})(je|pro|jede[nmrs]?)\s+(Roulade|Schale|Teller|Portion|Förmchen|Glas|Stück|Person|Teigling|Raviolo|Liter|Scheibe|Kugel|Nocke|Schicht)/iu;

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

/** Die Zutaten, die ab Wort i genannt sind: { zutaten, laenge } oder null. */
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
  if (!gross(woerter[i].w) || !OBERBEGRIFFE.includes(w)) return null;
  const enden = zutaten.filter((z) => namen(z)[0].at(-1).toLocaleLowerCase('de').endsWith(w));
  return enden.length === 1 ? { zutaten: enden, laenge: 1 } : null;
}

const alsZahl = (s) => Number(s.replace(',', '.'));

/** Steht die Stelle in einem Satz, dessen Angaben je Stück gelten? */
function jeStueck(text, von) {
  const satz = text.slice(0, von).split(/[.!?;]\s+/).at(-1);
  if (JE_STUECK.test(satz.replace(/\*\*/g, ''))) return true;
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
    // Schnittangabe: „in 10 Scheiben schneiden"
    if ((letztes === 'in' || letztes === 'zu') && /^(scheiben?|stücke?n?|würfel)$/i.test(erstes)) stelle.nie = true;
    if (stelle.nie) continue;

    // Das Hauptwort hinter der Menge: höchstens vier Beiwörter dazwischen.
    let i = woerter.findIndex((x) => x.pos >= m.index + 2 + m[1].length - rest.length);
    for (let k = 0; i >= 0 && k < 5 && istWort(woerter[i]); k++, i++) {
      const n = nennung(woerter, i, zutaten);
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

/** Von mehreren gleichnamigen Zutaten: Beiwort („kalte"), sonst gleiche Menge, sonst gleiche Einheit, sonst die erste. */
function waehle(kandidaten, beiwoerter, stelle) {
  const mitBeiwort = kandidaten.filter((z) => z.name.split(',').slice(1)
    .some((q) => beiwoerter.some((w) => w.startsWith(norm(q.trim())))));
  const rest = mitBeiwort.length ? mitBeiwort : kandidaten;
  return rest.find((z) => stelle && z.menge === stelle.zahlen[0] && (z.einheit || '') === stelle.einheit)
    || rest.find((z) => stelle && (z.einheit || '') === stelle.einheit)
    || rest[0];
}

/** Einzahl oder Mehrzahl eines Zähl- oder Hauptworts passend zur Zahl. */
function beuge(wort, n) {
  for (const [eins, viele] of MEHRZAHL) {
    if (n > 1 && wort === eins) return viele;
    if (n > 0 && n <= 1 && wort === viele) return eins;
  }
  return wort;
}

/** „2 Zweige", „1,5 kg", „2–3 EL" */
function menge(zahlen, einheit) {
  const hoch = zahlen.at(-1);
  const e = beuge(einheit || '', hoch);
  const texte = zahlen.map((n) => mengeText(n, e));
  if (texte.length === 1) return texte[0];
  const [a, b] = texte.map((t) => t.split(' '));
  return a[1] === b[1] ? `${a[0]}–${texte[1]}` : `${texte[0]}–${texte[1]}`;
}

const umgerechnet = (stelle, faktor) => stelle.zahlen
  .map((n) => zutatMenge({ menge: n, einheit: stelle.einheit, skalierung: stelle.zutat.skalierung }, faktor));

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

/**
 * Die Zutaten des Bausteins, die der Satz nennt, in Satzreihenfolge: [{ name, menge, einheit, text }].
 * `schritt` ist ein Schritt ({ text }) oder sein Text. Bei Teilmengen und Bereichen ist `menge` null.
 */
export function zutatenImSchritt(schritt, baustein, faktor = 1) {
  const text = (typeof schritt === 'string' ? schritt : schritt?.text) || '';
  const zutaten = baustein?.zutaten || [];
  const { woerter, stellen } = mengenStellen(text, zutaten);
  const funde = new Map();
  for (let i = 0; i < woerter.length; i++) {
    const n = nennung(woerter, i, zutaten);
    if (!n) continue;
    const stelle = stellen.find((s) => s.wort === i && s.zutat);
    const beiwoerter = woerter.slice(Math.max(0, i - 2), i).map((x) => norm(x.w));
    const z = stelle?.zutat || waehle(n.zutaten, beiwoerter);
    let eintrag;
    if (stelle) {
      const zahlen = stelle.je ? stelle.zahlen : umgerechnet(stelle, faktor);
      // „die Hälfte der **3 g** Salz": die fette Zahl ist das Ganze, genommen wird nur der Teil.
      const anteil = /(Hälfte|Drittel)\s+(der|des|von)\s*$/.exec(text.slice(0, stelle.von));
      let t = menge(zahlen, stelle.einheit);
      if (stelle.je === 'davor') t = `je ${t}`;
      if (stelle.je === 'dahinter') t = `${t} ${stelle.jeText}`;
      eintrag = { menge: zahlen.length === 1 ? zahlen[0] : null, einheit: stelle.einheit, text: t, fett: true };
      if (anteil) Object.assign(eintrag, { menge: null, text: anteil[1] === 'Hälfte' ? 'die Hälfte' : 'ein Drittel' });
    } else {
      const teil = teilmenge(woerter, i, n.laenge);
      // Zwei gleichnamige Zutaten, und der Satz sagt nicht, welche: keine Menge raten.
      const unklar = n.zutaten.length > 1 && !n.zutaten.some((x) => x.name.split(',').slice(1)
        .some((q) => beiwoerter.some((w) => w.startsWith(norm(q.trim())))));
      const m = teil === null && !unklar ? zutatMenge(z, faktor) : null;
      eintrag = {
        menge: m, einheit: z.einheit || '', fett: false,
        text: teil ?? (unklar ? '' : m === null ? z.einheit || '' : menge([m], z.einheit)),
      };
    }
    const alt = funde.get(z);
    // Eine im Satz genannte Menge geht vor, die Stelle im Satz bleibt die der ersten Nennung.
    if (!alt || (!alt.fett && eintrag.fett)) funde.set(z, eintrag);
    i += n.laenge - 1;
  }
  return [...funde].map(([z, { menge: m, einheit, text: t }]) => ({ name: z.name, menge: m, einheit, text: t }));
}

/**
 * Der Schritttext mit umgerechneten fetten Mengen. Eine fette Gramm- oder Löffelangabe, die zu keiner
 * Zutat gehört, bleibt stehen und bekommt „(für n Portionen)" (n = `grundPortionen`).
 */
export function satzUmgerechnet(text, baustein, faktor, grundPortionen) {
  if (faktor === 1 || !text) return text;
  const { stellen } = mengenStellen(text, baustein?.zutaten || []);
  let neu = '';
  let bis = 0;
  for (const s of stellen) {
    if (s.nie || s.je) continue;
    let ersatz = text.slice(s.von, s.bis);
    if (s.zutat) {
      const zahlen = umgerechnet(s, faktor);
      if (zahlen.some((n, k) => n !== s.zahlen[k])) {
        const rest = s.rest.replace(/[\p{L}-]+$/u, (w) => w.replace(/[^-]+$/, (x) => beuge(x, zahlen.at(-1))));
        ersatz = `**${s.ca}${menge(zahlen, s.einheit)}${rest}**`;
      }
    } else if (grundPortionen && MENGENEINHEITEN.includes(s.einheit.toLocaleLowerCase('de'))) {
      ersatz += ` (für ${portionenText(grundPortionen)})`;
    }
    neu += text.slice(bis, s.von) + ersatz;
    bis = s.bis;
  }
  return neu + text.slice(bis);
}
