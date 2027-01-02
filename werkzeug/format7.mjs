// Prüfregeln für das Rezeptformat der Stufe 7 (konzept-verbesserung.md 1.8, 4.2, 4.3, 5.1 bis 5.3, 15).
// Sie gelten bei jedem Lauf von werkzeug/pruefen.mjs und beim Bauen; ein Verstoß ist ein Fehler. Schreibregeln: konzept-rezeptformat.md, Abschnitt 8.
import { unvereinbareEinheiten } from './waren.mjs';
import { ohneKlammern } from './klammern.mjs';
import { mengenzahlen } from './mengenzahlen.mjs';
import { fehlendeKuerzel } from './teilangaben.mjs';

export const { kontrast, schriftAuf } = await import('../app/js/helfer.js');
const { drucktoepfe, istDrucktopf, topfLiter } = await import('../app/js/modell/topf.js');

export const UMRECHNUNG = 'daten/umrechnung.json';
export const LAENGEN = { text: 160, hinweis: 90, fertig: 90, dabei: 40, 'vorab.hinweis': 60 };
export const OFEN_ARTEN = ['Umluft', 'Ober-/Unterhitze', 'Grill'];
/** Der abgeschaltete Ofen, in dem noch etwas auskühlt: { grad: 0, art: 'aus' }. */
const AUS = 'aus';

/** Kurzname → was die Regel verlangt. */
export const REGELN = {
  zahl: 'Mengenzahl ohne Zutat steht in {…} oder {=…}',
  'zahl-vorbereitung': 'Zahl in „vorbereitung" wächst nicht mit: weglassen oder je Stück angeben',
  bruchteil: 'Bruchteil, der nur bei der Grundmenge auf Stück oder Durchgänge aufgeht',
  zahlwort: 'Zahlwort als Zahl, {…} oder {=…}',
  'zahl-nicht-fett': 'Menge einer Zutat ist fett, sonst rechnet die App sie nicht um',
  klammer: '{…} und {=…} richtig gebaut und am richtigen Ort',
  'portionen-zusatz': 'kein „(für n Portionen)" im Text',
  'fertig-form': '„fertig" ist ein Nebensatz: klein beginnen, kein Punkt',
  'fertig-fehlt': 'Ofen-Schritt mit Hände-frei-Timer hat „fertig"',
  'fertig-im-hinweis': 'das Fertig-Zeichen steht in „fertig", nicht im „hinweis"',
  'dabei-form': '„dabei" ist ein kurzer Text ohne Punkt, nur an Schritten mit frei: true',
  'geraet-form': '„geraet" ist { name, grad, art } mit bekannter Art',
  'geraet-grad': '„grad" steht im Satz oder im Vorheiz-Schritt davor',
  'geraet-fehlt': 'Ofen-Schritt hat „geraet" (oder ausdrücklich null)',
  vorheizen: 'vor dem Garen im Ofen liegt eine Vorheiz-Wartezeit',
  laenge: 'Längen: Satz 160, hinweis 90, fertig 90, dabei 40, vorab.hinweis 60',
  abkuehlen: 'heißer Teil fürs Kühlen nennt das Abkühlen im vorab.hinweis',
  'brat-ende': 'Gebratenes steht im Anrichten, nicht am Ende eines Teils davor',
  'eier-teig': 'Eier neben Mehl stehen in Gramm',
  'gezaehlt-bruch': 'gezählte Zutaten: ganze oder halbe Stück',
  ansatz: '„ansatz" ist eine ganze Zahl und nicht kleiner als „portionen"',
  'portionen-bis': '„portionenBis" ist eine Zahl und nicht kleiner als „portionen"',
  'geraete-teil': 'bei mehreren Teilen hat jeder Teil „geraete" ([] = braucht nichts), und beide Listen passen zusammen',
  'topf-liter': 'der Schnellkochtopf unter „geraete" nennt seine Größe („Schnellkochtopf (6 l)"); ohne Angabe gelten 6 l',
  statt: '„statt" nennt die Zutat desselben Teils, die ersetzt wird; „nur statt …" braucht es',
  kuerzel: 'Teil ohne Foto hat ein eigenes Kürzel aus zwei Zeichen',
  farbkontrast: 'Teilfarbe 3:1 zu Karte und Seitengrund, Schrift darauf 4,5:1',
  zeiten: '„zeiten" und „arbeit" passen zu den Teilen und ihren Schritten',
  'wasser-timer': 'der Timer zum Aufkochen passt zur Wassermenge (Warnung); ohne Menge ein Hinweis (wasser.mjs)',
  einheiten: 'gleicher Zutatenname, gleiche Einheit in allen Rezepten',
  umrechnung: `${UMRECHNUNG} ist richtig gebaut`,
};

/** Diese sind nur Hinweise, keine Fehler: Ob etwas zu ändern ist, entscheidet der Blick ins Rezept. */
export const HINWEISE = ['zahl-vorbereitung', 'bruchteil', 'brat-ende', 'eier-teig', 'topf-liter', 'zeiten'];
/** `fertig-im-hinweis` ist beides: ohne das Wort „Fertig" nur ein Verdacht, die Meldung trägt dann `hinweis`. */
export const istHinweis = (m) => HINWEISE.includes(m.regel) || m.hinweis === true;

const istText = (w) => typeof w === 'string' && w.trim() !== '';
const istObjekt = (w) => w !== null && typeof w === 'object' && !Array.isArray(w);
const glatt = (text) => ohneKlammern(text).replaceAll('**', '');
/** Eine Zahl, wie sie im Text steht. */
const alsText = (n) => String(n).replace('.', ',');

// ---- Ofen ----

const OFEN = /(?<!\p{L})(back)?ofens?(?!\p{L})|Unterhitze|Umluft/iu; // nicht „ofenfest", „Ofentür", „Pizzaofen"
const GRILL = /(?<!\p{L})(backofen)?grill(s|funktion)?(?!\p{L})/iu;
const OFENVERB = /(?<!\p{L})(über|weiter|fertig|aus)?backen(?!\p{L})|(?<!\p{L})(rösten|gratinieren)(?!\p{L})/u;
const GRILLVERB = /(?<!\p{L})grillen(?!\p{L})/u;
const GARVERB = /(?<!\p{L})(weiter|fertig)?(garen|braten|schmoren|stocken)(?!\p{L})/u;
// Backen und Rösten auf dem Herd: Pfanne, Stufe, Fett, Rühren.
const HERD = /Stufe\s*\d|pfann|topf|waffel|trocken|(je|pro|jeder) Seite|(?<!\p{L})je (ca\. ?)?\d[^.]*(?<!\p{L})(an)?braten|rütteln|rühr|wendend|schwenk|darin|ins Fett|in der Butter/iu;
const PFANNE = /pfann|waffeleisen/iu;
// Diese Wörter führen aus der Pfanne heraus in den Ofen.
const HINEIN = /blech|(?<!\p{L})(\p{L}*form|rost|schiene)(?!\p{L})|\d\s*°/iu;
// Der Ofen ist auch aus noch belegt: „im abgeschalteten Ofen", „bei geöffneter Ofentür auskühlen".
const OFEN_AUS = /ofentür.*(kühlen|ruhen|stehen)|(kühlen|ruhen|stehen).*ofentür|(abgeschaltete|ausgeschaltete)[nm]? (back)?ofen/iu;
const VORHEIZEN = /vorheiz|vorwärm|aufheiz|ofen\s[^.]*?auf\s[^.]*?(stellen|schalten|heizen)/iu;
// Nur Geschirr wird warm: Dafür wird kein Ofen freigehalten, heißes Wasser tut es auch. Kommt Essen mit hinein, gilt das nicht.
const GESCHIRR = String.raw`((große|tiefe|flache|kleine) )*(teller|schalen?|platten?)`;
const TELLERWAERMEN = new RegExp(String.raw`^(\d+ )?${GESCHIRR}( und ${GESCHIRR})? im (back)?ofen( bei \d+ °C)?( Ober-/Unterhitze| Umluft)? (vor)?wärmen(\.|;[^.]*\.)$`, 'iu');

/** Gasgrill und Pizzaofen stehen draußen und belegen den Backofen nicht: Grillen und Backen zählt dort nicht als Ofen. */
const kochtDraussen = (rezept) => [rezept, ...rezept.bausteine].flatMap((x) => x.geraete || []).some((g) => /(gas|holzkohle|kugel)-?grill|pizzaofen/i.test(g));

/** Zu jedem Schritt des Teils: Belegt er den Ofen? `geraet` entscheidet, `null` heißt ausdrücklich nein, sonst der Satz. */
function ofenSchritte(baustein, draussen) {
  let heiss = false;
  let pfanne = false; // Ein Schritt davor nennt die Pfanne, und seither ging nichts in Form, Blech oder Ofen.
  return baustein.schritte.map((s) => {
    const satz = glatt(s.text);
    const ohneHeraus = satz.replace(/aus dem (back)?ofen/giu, '');
    const kuehltAus = OFEN_AUS.test(satz);
    if (TELLERWAERMEN.test(satz)) return { s, satz, ofen: false, teller: true };
    let ofen = kuehltAus || OFEN.test(ohneHeraus) || (!draussen && (GRILL.test(ohneHeraus) || GRILLVERB.test(satz)));
    if (ofen || s.geraet) heiss = true;
    if (PFANNE.test(satz)) pfanne = true;
    else if (ofen || HINEIN.test(satz)) pfanne = false;
    if (!ofen && !HERD.test(satz)) {
      // Läuft der Ofen schon, ist „backen" trotz Pfanne davor eher der Ofen, „braten" eher nicht.
      ofen = (!draussen && OFENVERB.test(satz) && (heiss || !pfanne)) || (heiss && !pfanne && GARVERB.test(satz) && s.timer >= 5);
    }
    if (s.geraet !== undefined) ofen = s.geraet !== null;
    const vorheizen = ofen && VORHEIZEN.test(satz);
    if (!ofen && /aus dem (back)?ofen|herausnehmen/iu.test(satz)) heiss = false;
    return { s, satz, ofen, vorheizen, kuehltAus };
  });
}

/** Alle Temperaturen eines Satzes als Spannen [von, bis]. */
const temperaturen = (satz) => [...satz.matchAll(/(\d+)(?:\s*[–-]\s*(\d+))?\s*°/g)].map(([, a, b]) => [Number(a), Number(b ?? a)]);

function pruefeOfen(rezept, baustein, alle, melde) {
  let vorheizer = null;
  let ohneGemeldet = false;
  for (const { s, satz, ofen, vorheizen, kuehltAus, teller } of ofenSchritte(baustein, kochtDraussen(rezept))) {
    const m = (regel, feld, text) => melde(regel, s, feld, text);
    if (teller && s.geraet) m('geraet-form', 'geraet', 'Tellerwärmen belegt den Ofen nicht: weglassen und im Satz den Ersatz nennen („ist der Ofen belegt, mit heißem Wasser")');
    if (!ofen) continue;
    const g = s.geraet;
    let gut = false;
    if (g === undefined) m('geraet-fehlt', 'geraet', 'der Satz klingt nach Ofen; { "name": "ofen", "grad": …, "art": … } eintragen, sonst null');
    else if (!istObjekt(g) || g.name !== 'ofen' || !Number.isInteger(g.grad) || (g.art === AUS ? g.grad !== 0 : g.grad < 30 || g.grad > 300)
      || Object.keys(g).some((k) => !['name', 'grad', 'art'].includes(k))) {
      m('geraet-form', 'geraet', 'erwartet { "name": "ofen", "grad": 30 bis 300, "art": … } ohne weitere Felder, abgeschaltet { "name": "ofen", "grad": 0, "art": "aus" }');
    } else if (kuehltAus !== (g.art === AUS)) {
      m('geraet-form', 'geraet', kuehltAus ? 'der Ofen ist abgeschaltet: "grad": 0, "art": "aus"' : 'Art „aus" gilt nur fürs Auskühlen im abgeschalteten Ofen');
    } else if (g.art !== AUS && !OFEN_ARTEN.includes(g.art)) m('geraet-form', 'geraet', `Art „${g.art}" ist unbekannt (erlaubt: ${OFEN_ARTEN.join(', ')})`);
    else gut = true;
    if (gut && g.art !== AUS) {
      const genannt = [satz, vorheizen ? '' : vorheizer ?? ''].flatMap(temperaturen);
      if (!genannt.some(([a, b]) => g.grad >= a && g.grad <= b)) m('geraet-grad', 'geraet', `${g.grad} °C steht weder im Satz noch im Vorheiz-Schritt davor`);
    }
    if (s.timer && s.frei === true && !istText(s.fertig) && !kuehltAus) m('fertig-fehlt', 'fertig', 'Ofen-Schritt mit Hände-frei-Timer braucht ein Fertig-Zeichen');
    if (vorheizen) {
      const wartezeit = s.waehrend ? alle.get(s.waehrend) : null;
      if (!(s.timer && s.frei === true) && !(wartezeit?.frei === true && wartezeit.timer >= 10)) {
        m('vorheizen', 'timer', 'Vorheizen ist eine Wartezeit: Timer 15 mit „frei": true, oder per „waehrend" in einer Wartezeit ab 10 Minuten');
      }
      vorheizer = satz;
    } else if (vorheizer === null && !ohneGemeldet) {
      m('vorheizen', 'text', 'kein Vorheiz-Schritt davor in diesem Teil');
      ohneGemeldet = true;
    }
  }
}

// ---- Texte ----

function pruefeZahlen(text, baustein, melde) {
  for (const z of mengenzahlen(text, baustein)) {
    const stelle = z.roh + (/^\**(\s+[\p{L}-]+){0,2}/u.exec(text.slice(z.bis))?.[0] ?? '').replaceAll('*', '');
    if (z.art === 'offen') melde('zahl', `„${stelle}": wächst sie mit den Portionen, {${z.roh}} schreiben, sonst {=${z.roh}}`);
    if (z.art === 'verteilt') melde('zahl', `„je ${stelle}" verteilt die Menge auf mehrere Zutaten und bliebe stehen: jede Zutat mit ihrer Menge nennen, fett`);
    if (z.art === 'zahlwort') melde('zahlwort', `„${stelle}": wächst sie mit den Portionen, {${z.wert}} schreiben, sonst {=${z.roh}}`);
    if (z.art === 'ungefettet') melde('zahl-nicht-fett', `„${stelle}" ist die Menge von „${z.zutat.name}": samt Einheit fett setzen, sonst {=${z.roh}}`);
    if (z.art === 'klammer') melde('klammer', `„${z.roh}": ${z.grund}`);
  }
  if (/\(für \d+(,\d+)? Portion(en)?\)/.test(text)) melde('portionen-zusatz', 'den Zusatz „(für n Portionen)" streichen');
}

const BRUCH = String.raw`(?:die Hälfte|(?:ein|zwei|drei)\s+(?:Drittel|Viertel|Fünftel|Sechstel|Achtel))`;
// „Je die Hälfte … in die Teller": Der Bruch ist die Zahl der Teller. Ohne Geschirr („Je die Hälfte Hackfleisch darübergeben") sind es Lagen.
const BRUCH_JE = new RegExp(String.raw`(?<!\p{L})je(weils)?\s+${BRUCH}(?!\p{L}).*(?<!\p{L})(tellern?|schalen?|schälchen|förmchen|gläsern?|glas|schüsseln?|portion(en)?)(?!\p{L})`, 'iu');
// „Ein Drittel des Teigs eingießen": Der Bruch ist die Zahl der Pfannkuchen, Fladen oder Durchgänge.
const BRUCH_TEIG = new RegExp(String.raw`(?<!\p{L})${BRUCH}\s+(?:des|der|vom)\s+(?:\p{Ll}+\s+)?\p{L}*(?:teig|masse|füllung)e?s?(?!\p{L}).*?(?<!\p{L})(eingießen|hineingießen|verschwenken|(aus|heraus)?backen|(an|aus)?braten|frittieren|schaben|formen)(?!\p{L})`, 'iu');
function pruefeBruchteil(text, melde) {
  for (const satz of glatt(text).split(/(?<!(?<!\p{L})ca)[.!?;]\s+/u)) {
    const m = BRUCH_JE.exec(satz) ?? BRUCH_TEIG.exec(satz);
    if (m) melde('bruchteil', `„${m[0].length > 60 ? `${m[0].slice(0, 57)}…` : m[0]}": stimmt nur bei der Grundmenge; Menge je Stück oder je Teller nennen`);
  }
}

// Ein Hinweis, der wie ein Fertig-Zeichen klingt. Geprüft wird nur sein erster Satz: „Kern 70 °C", „Goldbraun und knusprig", „Bis sie weich ist".
const ZUSTAND = '(?:gold(?:braun|gelb)|(?:hell|dunkel|nuss)braun|hellgolden|mahagonifarben|gebräunt|knusprig|kross|gar|weich|zart|mürbe|glasig|sämig|cremig|bissfest|al dente|geschmolzen|glatt|straff|glänzend|durchsichtig|trocken|fest|steif)';
const GRAD = String.raw`(?:rundum |außen |innen |beinahe |fast |ganz |schön |deutlich )*`;
const FERTIG_ZEICHEN = [
  /^(der |im )?kern(temperatur)?:?\s+(ca\. )?\d/iu,
  /^(ca\. )?\d+(\s*[–-]\s*\d+)?\s*°C/u,
  /^bis\s.*\s(ist|sind)$/iu,
  new RegExp(String.raw`^${GRAD}${ZUSTAND}(?=,| und |$)`, 'iu'),
  new RegExp(String.raw`^\p{Lu}\p{L}+ ${GRAD}${ZUSTAND}(?=,| und |$)`, 'u'),
  /^(der|die|das|er|sie|es) .*(ist|sind) dann (?!nicht)/iu,
];
const KEIN_ZEICHEN = /(?<!\p{L})(sonst|damit|richtig|gewollt|soll|sollen|darf|dürfen|werden|wird|lassen|zugeben|umluft|unterhitze)(?!\p{L})/iu;
function klingtFertig(hinweis) {
  const satz = glatt(hinweis).split(/(?<!ca)[.!;]\s+/)[0].replace(/[.!]$/, '').trim();
  return !KEIN_ZEICHEN.test(satz) && FERTIG_ZEICHEN.some((x) => x.test(satz));
}

/** Zahlen in `vorbereitung` stehen immer fest, {…} gilt dort nicht: Was mitwachsen müsste, wird genannt. */
function pruefeVorbereitung(z, melde) {
  const text = z.vorbereitung;
  if (!istText(text) || /[{}]/.test(text)) return;
  const stellen = mengenzahlen(text, { zutaten: [] }).filter((m) => m.art === 'offen' || m.art === 'zahlwort').filter((m) => {
    const davor = text.slice(0, m.von);
    const danach = text.slice(m.bis);
    const angabe = (davor.split(/[,;]\s/).at(-1) + m.roh + danach.split(/[,;]\s/)[0]);
    if (/(?<!\p{L})(wiegt|wiegen|ergibt|ergeben|sind ca\.|hat ca\.)(?!\p{L})/u.test(angabe)) return false; // „1 Ei wiegt ca. 50 g" gilt immer
    if (/Größe \d+\/$/.test(davor) || /(?<!\p{L})ab \d+ Portionen/u.test(angabe)) return false; // „Größe 16/20", „ab 4 Portionen 2 Kapseln"
    if (/(?<!\p{L})in (ca\. )?$/u.test(davor) && /^\s*(stücken?|scheiben|spalten|streifen|würfeln?)(?!\p{L})/iu.test(danach)) return false; // Schnitt
    // Ein gezähltes Stück mit Gewicht: „1 Maishähnchen, ca. 1,3 kg".
    return !(z.einheit === null && /^\s*k?g(?!\p{L})/u.test(danach) && !/zus(\.|ammen)/i.test(angabe));
  });
  if (stellen.length) melde('zahl-vorbereitung', `„${z.name}", „${text}": ${stellen.map((m) => m.roh).join(' und ')} wächst nicht mit; weglassen oder je Stück angeben („1 Zwiebel wiegt ca. 80 g")`);
}

/** `dabei`: was man in der Wartezeit zwischendurch tut („alle 15 Min. rühren"). Die Zahl darin ist eine Zeit und wächst nicht mit. */
function pruefeDabei(s, melde) {
  const d = s.dabei;
  if (d === undefined) return;
  if (!istText(d) || !d.trim() || /[{}*]|[.!]\s*$/.test(d)) melde('dabei-form', s, 'dabei', 'kurzer Text ohne Punkt, ** und {…}; ohne Tätigkeit das Feld weglassen');
  else if (d.length > LAENGEN.dabei) melde('laenge', s, 'dabei', `${d.length} Zeichen, höchstens ${LAENGEN.dabei}`);
  if (s.frei !== true) melde('dabei-form', s, 'dabei', 'nur an einem Schritt mit frei: true');
}

function pruefeTexte(baustein, melde) {
  const felder = baustein.schritte.flatMap((s) => ['text', 'hinweis', 'fertig'].map((feld) => [s, feld, s[feld]]));
  felder.push([null, 'vorab.hinweis', baustein.vorab.hinweis]);
  for (const [s, feld, text] of felder) {
    if (!istText(text)) continue;
    pruefeZahlen(text, baustein, (regel, was) => melde(regel, s, feld, was));
    pruefeBruchteil(text, (regel, was) => melde(regel, s, feld, was));
    const laenge = glatt(text).length;
    if (laenge > LAENGEN[feld]) melde('laenge', s, feld, `${laenge} Zeichen, höchstens ${LAENGEN[feld]}`);
  }
  for (const s of baustein.schritte) {
    if (istText(s.hinweis) && (/fertig, wenn/i.test(s.hinweis) || /^fertig(?!\p{L})/iu.test(s.hinweis))) {
      melde('fertig-im-hinweis', s, 'hinweis', 'das Fertig-Zeichen ins Feld „fertig" verschieben, ohne „Fertig, wenn"');
    } else if (istText(s.hinweis) && klingtFertig(s.hinweis)) {
      melde('fertig-im-hinweis', s, 'hinweis', `„${glatt(s.hinweis)}" klingt nach einem Fertig-Zeichen: ins Feld „fertig" verschieben, wenn es eines ist`, true);
    }
    pruefeDabei(s, melde);
    if (s.fertig === undefined) continue;
    const f = s.fertig;
    if (!istText(f)) melde('fertig-form', s, 'fertig', 'muss ein Text sein; ohne Fertig-Zeichen das Feld weglassen');
    else if (/^(\p{Lu}|fertig|wenn(?!\p{L}))/u.test(glatt(f)) || /[.!]\s*$/.test(f)) {
      melde('fertig-form', s, 'fertig', 'Nebensatz nach „Fertig, wenn": klein beginnen (mit Artikel), kein Punkt am Ende');
    }
  }
  for (const z of baustein.zutaten) pruefeVorbereitung(z, (regel, was) => melde(regel, null, 'zutaten.vorbereitung', was));
  const verboten = [['vorab.text', baustein.vorab.text], ['name', baustein.name],
    ...baustein.zutaten.flatMap((z) => [['zutaten.name', z.name], ['zutaten.vorbereitung', z.vorbereitung]])];
  for (const [feld, text] of verboten) {
    if (istText(text) && /[{}]/.test(text)) melde('klammer', null, feld, `„${text}": {…} gilt nur in text, hinweis, fertig und vorab.hinweis`);
  }
}

// ---- Teile ----

const HEISS = /Stufe\s*\d|(?<!\p{L})(auf|ein|an|weiter|fertig|mit)?(kochen|köcheln|braten|backen|rösten|schmoren|garen|dünsten|schwitzen|grillen|bräunen|erhitzen|erwärmen|schmelzen)(?!\p{L})|(?<!\p{L})ofen(?!\p{L})/iu;
const KALT = /kühl|kalt (und \p{L}+ )?(stellen|werden|abschrecken)|eiswasser|eiskalt|abschrecken|einfrieren|marinier|über nacht|(raum|zimmer)temperatur/iu;

/** Ist der Teil am Ende noch heiß? Zählt der letzte Schritt, der etwas dazu sagt: kühlen oder erhitzen. */
function endetHeiss(baustein) {
  for (const s of [...baustein.schritte].reverse()) {
    const satz = glatt(s.text);
    if (KALT.test(satz)) return false;
    if (HEISS.test(satz) || temperaturen(satz).some(([a]) => a >= 60)) return true;
  }
  return false;
}

const BRATEN = /(?<!\p{L})(an|mit|fertig|aus|durch|ein)?(braten|schwenken|rösten|arrosieren|sautieren|frittieren|grillen|glasieren|anschwitzen)(?!\p{L})|butter übergießen|ständig übergießen/iu;
const NACHSATZ = /küchenpapier|abtropfen|salzen|abschmecken|beiseite|(ab|ein)reiben|bestreuen|beträufeln|pfeffern|entfetten/iu;
const ABKUEHLEN = /(ab|aus)kühlen|(?<!\p{L})ruhen/iu;
const WEITER = /(?<!\p{L})(er|auf)wärmen|erhitzen|warm halten|(?<!\p{L})(\p{L}*garen|\p{L}*schmoren|köcheln|simmern|gratinieren|(über)?backen|mitbraten|ziehen|ruhen|(ab|aus)kühlen)(?!\p{L})|(im|in den) (back)?ofen/iu;
// Wörter, die nicht sagen, was gebraten wurde.
const NEBENSACHE = /^(butter\p{L}*|\p{L}*öl|salz|pfeffer|zucker|wasser|mehl|knoblauch\p{L}*|thymian|rosmarin|pfanne|stufe|minuten?|sekunden?|hälfte|küchenpapier|seite|lage|schwenken|rühren|wenden|anrichten|auf|mit|in|im|bei|dann|die|der|das|den)$/iu;


/** Der Schritt, mit dem das Braten endet; Handgriffe danach (Abtropfen, Salzen, Abreiben, Beiseitestellen) zählen nicht. */
function bratEnde(baustein) {
  for (const s of [...baustein.schritte].reverse()) {
    const satz = glatt(s.text);
    if (BRATEN.test(satz)) return s;
    if (!NACHSATZ.test(satz) || ABKUEHLEN.test(satz)) return null;
  }
  return null;
}

/** Kommt das Gebratene in einem Teil, der diesen braucht (oder im letzten), noch einmal auf Hitze, oder ruht es dort? */
function gartWeiter(rezept, baustein, schritt) {
  const woerter = `${baustein.name} ${baustein.zutaten.map(grundname).join(' ')} ${glatt(schritt.text)}`.match(/\p{Lu}\p{L}{3,}/gu) ?? [];
  const staemme = [...new Set(woerter.filter((w) => !NEBENSACHE.test(w)).map((w) => w.toLocaleLowerCase('de').replace(/(en|n|e|s)$/, '')))];
  const genannt = (satz) => (satz.toLocaleLowerCase('de').match(/\p{L}+/gu) ?? []).some((w) => staemme.some((x) => w.startsWith(x) || (x.length > 4 && w.endsWith(x))));
  const braucht = (b, gesehen = new Set()) => (b?.braucht ?? []).some((id) => {
    if (id === baustein.id) return true;
    if (gesehen.has(id)) return false;
    gesehen.add(id);
    return braucht(rezept.bausteine.find((x) => x.id === id), gesehen);
  });
  return rezept.bausteine.slice(rezept.bausteine.indexOf(baustein) + 1).some((b) => {
    if (b !== rezept.bausteine.at(-1) && !braucht(b)) return false;
    const saetze = b.schritte.map((s) => glatt(s.text));
    // „Perlzwiebeln in die Sauce legen." – „Erwärmen.": Die Hitze kommt oft ein paar Schritte nach dem Namen.
    return saetze.some((satz, i) => genannt(satz) && saetze.slice(i, i + 5).some((x) => WEITER.test(x)));
  });
}

const grundname = (z) => z.name.split(',')[0].trim();
const EI = /^(ei|eier|eigelbe?|eiweiße?|vollei)$/i;
const istMehl = (z) => /mehl/i.test(grundname(z)) && !/paniermehl/i.test(grundname(z)) || /^(semola|hartweizengrieß)/i.test(z.name);
const istPanade = (z) => /paniermehl|brösel|panko/i.test(z.name);

// Ganze Eier: pochiert, gekocht, gebraten oder zum Bestreichen. Dann zählt das Stück, nicht das Verhältnis zum Mehl.
const GANZES_EI = /pochier|verloren|wachsweich|hartgekocht|gekochte[ns]? ei|spiegelei|aufschlagen und einzeln|bestreich|bepinsel/i;
function bleibtGanz(z, baustein, titel) {
  if (GANZES_EI.test(`${z.name} ${z.vorbereitung ?? ''}`)) return true;
  const ganzesEi = /^ei(er)?$/i.test(grundname(z));
  if (ganzesEi && /(verlorene|pochierte|gekochte) eier|spiegelei/i.test(titel)) return true;
  const wort = ganzesEi ? /(?<!\p{L})(eiern?|ei|spiegelei\p{L}*)(?!\p{L})/iu : new RegExp(grundname(z).replace(/e$/, ''), 'i');
  return baustein.schritte.some((s) => glatt(s.text).split(/[.;]\s/).some((satz) => wort.test(satz) && GANZES_EI.test(satz)));
}

function pruefeZutaten(baustein, umrechnung, titel, melde) {
  const teig = baustein.zutaten.some(istMehl) && !baustein.zutaten.some(istPanade);
  for (const z of baustein.zutaten) {
    if (z.statt !== undefined && !baustein.zutaten.some((x) => x !== z && x.name === z.statt && !x.statt)) {
      melde('statt', null, 'zutaten', `„${z.name}": „statt" nennt „${z.statt}", keine andere Zutat dieses Teils`);
    } else if (z.statt === undefined && /^nur statt /i.test(z.vorbereitung ?? '')) {
      melde('statt', null, 'zutaten', `„${z.name}", „${z.vorbereitung}": ohne „statt" kauft die Liste beides`);
    }
    if (z.einheit !== null || z.menge === null) continue;
    if (teig && EI.test(grundname(z)) && !bleibtGanz(z, baustein, titel)) {
      const name = /^ei(er)?$/i.test(grundname(z)) ? 'Vollei' : grundname(z);
      const gramm = umrechnung?.[name]?.gramm?.['Stück'];
      melde('eier-teig', null, 'zutaten', `„${z.name}" steht neben Mehl: in Gramm angeben${gramm ? ` (${alsText(z.menge)} Stück ≈ ${alsText(z.menge * gramm)} g ${name})` : ''}`);
    }
    if (!Number.isInteger(z.menge * 2)) melde('gezaehlt-bruch', null, 'zutaten', `„${z.name}" ${alsText(z.menge)}: gezählt wird in ganzen oder halben Stück, sonst Gramm`);
  }
}

function pruefeKuerzel(rezept, melde) {
  const belegt = new Set();
  const vorschlaege = fehlendeKuerzel(rezept);
  for (const b of rezept.bausteine) {
    const m = (text) => melde('kuerzel', b, text);
    if (b.kuerzel === undefined || b.kuerzel === null) {
      if (b.bild) continue;
      const vorschlag = vorschlaege.get(b);
      m(`fehlt, der Teil hat kein Foto${vorschlag ? ` (Vorschlag „${vorschlag}")` : ''}`);
    } else if (typeof b.kuerzel !== 'string' || !/^\p{Lu}\p{Ll}$/u.test(b.kuerzel)) m(`„${b.kuerzel}": genau zwei Buchstaben, der erste groß, der zweite klein`);
    else if (belegt.has(b.kuerzel.toLocaleLowerCase('de'))) m(`„${b.kuerzel}" kommt im Rezept doppelt vor`);
    else belegt.add(b.kuerzel.toLocaleLowerCase('de'));
  }
}

/** Worauf Kreise und Ringe liegen: Karte und Seitengrund (`--grund` in app.css). */
const GRUND = ['#FFFFFF', '#FAFAF7'];
/** Ring gegen beides 3:1, Buchstaben auf der Fläche 4,5:1; ihre Farbe wählt die App selbst (`schriftAuf`). */
function pruefeFarbe(b, melde) {
  const zahl = (n) => n.toFixed(2).replace('.', ',');
  const ring = Math.min(...GRUND.map((grund) => kontrast(b.farbe, grund)));
  if (ring < 3) return melde(`${b.farbe} hat ${zahl(ring)}:1 zum Grund, nötig 3:1 (ersetzen: node werkzeug/pruefen.mjs --farben)`);
  const schrift = schriftAuf(b.farbe);
  const buchstabe = kontrast(b.farbe, schrift);
  if (buchstabe < 4.5) melde(`${b.farbe}: Schrift ${schrift} hat darauf ${zahl(buchstabe)}:1, nötig 4,5:1`);
}

// ---- Rezept und Sammlung ----

/** Kocht das Rezept im Schnellkochtopf, ohne zu sagen, wie viel hineinpasst? Nur erwähnt (Notizen, gekaufter Fond) zählt nicht. */
export function ohneTopfgrenze(rezept) {
  const orte = [...(rezept.geraete ?? []), ...rezept.bausteine.flatMap((b) => [...(b.geraete ?? []), ...b.schritte.map((s) => s.text)])];
  return rezept.portionenBis === undefined && orte.some(istDrucktopf);
}
/** Der Schnellkochtopf, bei dem eine Zahl steht, die sich nicht als Liter lesen lässt, sonst null. */
export const topfOhneLiter = (rezept) => drucktoepfe(rezept).find((name) => /\d/.test(name) && !topfLiter(name)) ?? null;

/** Alle Meldungen zu einem Rezept: [{ regel, rezept, teil, schritt, feld, text }]. */
export function pruefeRezept7(rezept, umrechnung = {}) {
  const meldungen = [];
  const melde = (regel, teil, schritt, feld, text, hinweis) => meldungen.push({ regel, rezept: rezept.id, teil, schritt, feld, text, ...(hinweis && { hinweis }) });
  const alle = new Map(rezept.bausteine.flatMap((b) => b.schritte.map((s) => [`${b.id}/${s.id}`, s])));

  if (rezept.ansatz !== undefined && !(Number.isInteger(rezept.ansatz) && rezept.ansatz >= rezept.portionen)) {
    melde('ansatz', null, null, 'ansatz', `muss eine ganze Zahl ab ${alsText(rezept.portionen)} (portionen) sein`);
  }
  if (rezept.portionenBis !== undefined && !(Number.isFinite(rezept.portionenBis) && rezept.portionenBis >= rezept.portionen)) {
    melde('portionen-bis', null, null, 'portionenBis', `muss eine Zahl ab ${alsText(rezept.portionen)} (portionen) sein`);
  }
  if (drucktoepfe(rezept).length && !drucktoepfe(rezept).some((name) => /\d/.test(name))) melde('topf-liter', null, null, 'geraete', 'der Schnellkochtopf steht ohne Größe da, gerechnet wird mit 6 l');
  if (rezept.bausteine.length > 1) {
    const imRezept = rezept.geraete ?? [];
    const anTeilen = new Set(rezept.bausteine.flatMap((b) => b.geraete ?? []));
    for (const b of rezept.bausteine) {
      if (!Array.isArray(b.geraete)) melde('geraete-teil', b.id, null, 'geraete', 'fehlt; bei mehreren Teilen hat jeder Teil seine Geräte, [] heißt „braucht nichts"');
      for (const name of b.geraete ?? []) if (!imRezept.includes(name)) melde('geraete-teil', b.id, null, 'geraete', `„${name}" fehlt in der Geräteliste des Rezepts`);
    }
    for (const name of imRezept) if (!anTeilen.has(name)) melde('geraete-teil', null, null, 'geraete', `„${name}" steht an keinem Teil und fehlt damit beim Bereitstellen`);
  }
  const arbeit = rezept.bausteine.map((b) => b.arbeit);
  const summe = arbeit.reduce((a, b) => a + b, 0);
  if (Number.isFinite(summe) && Number.isFinite(rezept.zeiten?.arbeit) && summe !== rezept.zeiten.arbeit) {
    melde('zeiten', null, null, 'zeiten.arbeit', `${alsText(rezept.zeiten.arbeit)} Min., die Teile ergeben ${alsText(summe)} (${arbeit.map(alsText).join(' + ')})`);
  }
  for (const b of rezept.bausteine) {
    const imTeil = (regel, s, feld, text, hinweis) => melde(regel, b.id, s?.id ?? null, feld, text, hinweis);
    pruefeTexte(b, imTeil);
    pruefeOfen(rezept, b, alle, imTeil);
    pruefeZutaten(b, umrechnung, rezept.titel ?? '', imTeil);
    if (b.vorab.lagerung === 'Kühlschrank' && endetHeiss(b) && !/(ab|aus)kühl/i.test(b.vorab.hinweis ?? '')) {
      imTeil('abkuehlen', null, 'vorab.hinweis', 'der Teil endet heiß: „abkühlen lassen, binnen 2 Std. kalt stellen" aufnehmen');
    }
    const ende = b.vorab.tage === 0 && b !== rezept.bausteine.at(-1) ? bratEnde(b) : null;
    if (ende && !gartWeiter(rezept, b, ende)) imTeil('brat-ende', ende, 'text', 'Gebratenes wartet nicht: den Schritt ins Anrichten verschieben, per „waehrend" in eine Wartezeit');
    pruefeFarbe(b, (text) => imTeil('farbkontrast', null, 'farbe', text));
  }
  pruefeKuerzel(rezept, (regel, b, text) => melde(regel, b.id, null, 'kuerzel', text));
  return meldungen;
}

/** daten/umrechnung.json: { "Vollei": { "gramm": { "Stück": 50 }, "kauf": "Ei" } }; die Felder beschreibt app/js/modell/posten.js. */
export function pruefeUmrechnung(umrechnung) {
  if (!istObjekt(umrechnung)) return ['die Datei fehlt oder enthält kein Objekt'];
  const einheiten = ['Stück', 'ml', 'Zehe', 'Zweig', 'Blatt', 'Scheibe', 'Dose', 'Bund', 'Glas', 'Päckchen'];
  return Object.entries(umrechnung).flatMap(([name, x]) => {
    const falsch = [];
    if (!/^\p{Lu}/u.test(name)) falsch.push(`„${name}" muss groß beginnen`);
    if (!istObjekt(x) || (x.gramm === undefined ? !(x.kauf || x.teilVon) : !istObjekt(x.gramm) || !Object.keys(x.gramm).length)) return [...falsch, `„${name}" braucht „kauf", „teilVon" oder „gramm" mit mindestens einer Einheit`];
    for (const k of Object.keys(x)) if (!['gramm', 'einheit', 'kauf', 'teilVon', 'ohneMenge'].includes(k)) falsch.push(`„${name}": Feld „${k}" ist unbekannt`);
    for (const [e, g] of Object.entries(x.gramm ?? {})) {
      if (!einheiten.includes(e)) falsch.push(`„${name}": Einheit „${e}" ist unbekannt (erlaubt: ${einheiten.join(', ')})`);
      if (!(typeof g === 'number' && Number.isFinite(g) && g > 0)) falsch.push(`„${name}": Gramm je ${e} muss eine Zahl größer 0 sein`);
    }
    if (x.einheit !== undefined && !(x.einheit === 'g' || x.gramm?.[x.einheit] || (x.gramm?.ml && ['EL', 'TL'].includes(x.einheit)))) falsch.push(`„${name}": für die Einheit „${x.einheit}" fehlt das Gewicht`);
    if (x.kauf !== undefined && x.teilVon !== undefined) falsch.push(`„${name}": entweder „kauf" oder „teilVon"`);
    for (const k of ['kauf', 'teilVon'].filter((f) => x[f] !== undefined)) {
      if (x.einheit !== undefined || umrechnung[x[k]]?.kauf || umrechnung[x[k]]?.teilVon) falsch.push(`„${name}": „${k}" steht ohne „einheit" und nennt die Ware selbst, nicht noch einen Umweg`);
      if (!(istText(x[k]) && /^\p{Lu}/u.test(x[k]))) falsch.push(`„${name}": „${k}" nennt die Ware, die man kauft, groß geschrieben`);
    }
    if (x.ohneMenge !== undefined && !(Array.isArray(x.ohneMenge) && x.ohneMenge.length && x.ohneMenge.every((e) => einheiten.includes(e)))) falsch.push(`„${name}": „ohneMenge" ist eine Liste von Einheiten`);
    return falsch;
  });
}

/** Alle Meldungen. Einheiten lassen sich nur über alle Rezepte vergleichen; `auswahl` lässt die Regel weg. */
export function pruefeFormat7(rezepte, umrechnung, auswahl = false) {
  const meldungen = rezepte.flatMap((r) => pruefeRezept7(r, umrechnung));
  const melde = (regel, feld, text) => meldungen.push({ regel, rezept: null, teil: null, schritt: null, feld, text });
  if (!auswahl) for (const text of unvereinbareEinheiten(rezepte, umrechnung)) melde('einheiten', 'zutaten', `${text}. Angleichen oder in ${UMRECHNUNG} eintragen`);
  for (const text of pruefeUmrechnung(umrechnung)) melde('umrechnung', UMRECHNUNG, text);
  return meldungen;
}

export function zeile({ regel, rezept, teil, schritt, feld, text }) {
  const ort = [rezept ? `${rezept}.json` : 'alle Rezepte', [teil, schritt].filter(Boolean).join('/'), feld].filter(Boolean).join(', ');
  return `[${regel}] ${ort}: ${text}.`;
}

/** Die Übersicht für --zaehlen: Zahl je Regel, Hinweise getrennt, und die Summe je Rezept ohne Hinweise. */
export function zaehlung(meldungen) {
  const summe = (feld, liste = meldungen) => {
    const n = new Map();
    for (const m of liste) n.set(m[feld], (n.get(m[feld]) ?? 0) + 1);
    return n;
  };
  const jeZeile = (regeln, jeRegel) => regeln.map((r) => `${String(jeRegel.get(r) ?? 0).padStart(5)}  ${r.padEnd(18)}${REGELN[r]}`);
  const fest = summe('regel', meldungen.filter((m) => !istHinweis(m)));
  const hinweise = summe('regel', meldungen.filter(istHinweis));
  const zeilen = ['Je Regel:', ...jeZeile(Object.keys(REGELN).filter((r) => !HINWEISE.includes(r)), fest),
    'Hinweise, kein Fehler:', ...jeZeile(Object.keys(REGELN).filter((r) => HINWEISE.includes(r) || hinweise.has(r)), hinweise)];
  zeilen.push('Je Rezept, ohne Hinweise:', ...[...summe('rezept', meldungen.filter((m) => !istHinweis(m)))].sort((a, b) => b[1] - a[1]).map(([r, n]) => `${String(n).padStart(5)}  ${r ?? '(über alle Rezepte)'}`));
  return zeilen;
}
