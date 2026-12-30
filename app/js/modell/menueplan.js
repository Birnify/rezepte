// Blatt „Menü": die Gänge eines Termins selbst legen (konzept-menueplan.md). Gerechnet wird auf einem Entwurf; den Plan ändert erst `uebernimm`.
//
//   Entwurf { datum, zeit, ids, gaenge, gesperrt, stand, wahl }   `ids`: die Gerichte in der Reihenfolge des Plans, ohne Backen und Fonds; `gesperrt`: so viele
//           Gänge vorn sind schon begonnen; `stand`: die Gänge beim Öffnen, für `geaendert`; `wahl`: Hauptspeisen gleichzeitig
//           (true) oder nacheinander (false), null: nicht gewählt. Nur Werte; jede Funktion liefert einen neuen.
//   Gang    { name, ids, abstand, selbst, um, zeit, gesperrt }   `abstand`: Minuten nach dem Gang davor (beim ersten ohne Bedeutung), `selbst`: von Hand
//           gestellt, `um`: Servierzeit in ms, `zeit`: „19:30"
//   Ziel    { art: 'mit' | 'vor' | 'nach', gang }   „zusammen mit Gang n" oder „eigener Gang vor oder nach Gang n"
//
// Gänge heißen hier überall nach ihrer Nummer, ab 1.
import { dauer, kurz } from '../helfer.js';
import { z, speichern } from './stand.js';
import { rezept, erledigt } from './rezepte.js';
import { planListe, schreibeGaenge, setzeLegung } from './plan.js';
import { gleicherTermin, begonneneTeile, halteHaupt } from './lebenslauf.js';
import { vorgaengeVon, ausKey } from './vorgang.js';
import { anrichtenVon, gaengeVon, hatGang, hauptGleich, istDazu, istGangKey, istHauptspeise, legungAus, mitHaupt, ordnungFuer, servierzeiten, ueblicherAbstand } from './menue.js';
import { istFrei, gelegtIn } from './kochteil.js';
import { neueTeile, ruhtNur, bestimmeKarteNeu } from './kochfolge.js';
import { vertraegt, AUS } from './ofen.js';
import { posten } from './tagesplan.js';
import { anfangenUm, anfangAngabe, anfangText, esstagPlan } from './tagesrechnung.js';
import { mitRuecknahme } from './ruecknahme.js';
import { haltTische, mengenSatz } from './portionen.js';
import { GRENZEN } from './pruefung.js';

const MINUTE = 60000;
/** Zwischen zwei Gängen liegen so viele Minuten. */
export const [ABSTAND_VON, ABSTAND_BIS] = GRENZEN.abstand;
/** So viele Minuten zu spät oder zu lange fertig sagt das Blatt noch nicht. */
const SPIEL = 10;
/** So viel besser muss es ohne den Ofen gehen, damit er der Grund ist. */
const DEUTLICH = 30;
/** Ruht ein Anrichten so lange (die Creme im Kühlschrank), ist alles bis dahin Vorbereitung. */
const RUHT_LANGE = 60;
const HINWEISE = 2;

const uhr = (um) => new Date(um).toLocaleTimeString('de-DE', { hour: 'numeric', minute: '2-digit' });
const runde5 = (min) => Math.max(5, Math.round(min / 5) * 5);

// ---------- Der Entwurf ----------

const amTermin = (termin) => planListe().filter((e) => gleicherTermin(e, termin));
const roh = ({ ids, abstand, selbst }) => ({ ids, abstand: selbst ? abstand : null });
/** Die Ordnung aus Gängen { ids, abstand (null: der übliche) }, wie sie `servierzeiten` liest. */
const ordnungVon = (gaenge) => Object.fromEntries(gaenge.flatMap(({ ids, abstand }, i) => ids.map((rid) => [rid, { gang: i + 1, abstand }])));

/** Der Entwurf mit diesen Gängen; leere entfallen. */
function mitGaengen({ datum, zeit, ids, gesperrt, stand, wahl = null }, gaenge) {
  const ordnung = ordnungVon(gaenge.filter((g) => g.ids.length));
  const fertig = servierzeiten({ datum, zeit, gerichte: ids.map(rezept), ordnung }).map((g, i) => ({
    name: g.name, ids: g.gerichte.map((r) => r.id), abstand: g.abstand, selbst: g.selbst, um: g.um, zeit: uhr(g.um), gesperrt: i < gesperrt
  }));
  return { datum, zeit, ids, gaenge: fertig, gesperrt, stand: stand ?? bildVon(fertig), wahl };
}
/** Woran sich zwei Fassungen unterscheiden: wer in welchem Gang steht und die Abstände dazwischen. */
const bildVon = (gaenge) => JSON.stringify(gaenge.map((g, i) => [[...g.ids].sort(), i ? g.abstand : 0]));
/** Kommen die Hauptspeisen in diesem Entwurf gleichzeitig? null bei weniger als zwei. */
const gleichIn = (e) => hauptGleich(e.gaenge.map((g) => ({ gerichte: g.ids.map(rezept) })));
/** Von Hand umgelegt: Stehen die Hauptspeisen danach anders zueinander, ist auch das eine Wahl. */
const mitWahl = (vorher, e) => (gleichIn(e) == null || gleichIn(e) === gleichIn(vorher) ? e : { ...e, wahl: gleichIn(e) });
const ausGaengen = (gaenge) => gaenge.map((g) => ({ ids: g.gerichte.map((r) => r.id), abstand: g.selbst ? g.abstand : null }));

/**
 * Hat das Anrichten dieses Gerichts begonnen? Was am Vortag gemacht wird und was vor einem langen Ruhen kommt, ist Vorbereitung, auch wenn
 * das Gericht nur einen Teil hat.
 */
function angerichtet(r) {
  const b = anrichtenVon(r);
  const [t] = b.vorab?.tage ? [] : neueTeile(r, [b]);
  if (!t) return false;
  const getan = new Set([...vorgaengeVon(r).flatMap(({ s }) => s.fertig), ...z.timer.map((x) => x.id)]);
  const ruhe = t.schritte.findLast((s) => istFrei(s) && s.timer >= RUHT_LANGE && ruhtNur(s));
  return t.schritte.some((s) => (erledigt(r, b) || getan.has(s.key)) && (!ruhe || (s.nr > ruhe.nr && !gelegtIn(s, [t]).includes(ruhe.key))));
}
/** So viele Gänge sind fest: alle bis einschließlich des letzten, der serviert ist oder dessen Anrichten begonnen hat. */
function festeGaenge(gaenge, termin) {
  const serviert = Object.values(z.kochen).filter((s) => s.anlass.art === 'menue' && gleicherTermin(s.anlass, termin))
    .flatMap((s) => s.fertig.filter(istGangKey)).map((key) => key.split('/')[1]);
  return gaenge.findLastIndex((g) => g.gerichte.some((r) => serviert.includes(r.id) || angerichtet(r))) + 1;
}

/** Die Gänge an diesem Termin ({ datum, zeit }), wie sie im Plan stehen; null, wenn dort keine zwei Gerichte in Gängen gegessen werden. */
export function entwurf({ datum, zeit }) {
  const eintraege = amTermin({ datum, zeit }).filter((e) => hatGang(rezept(e.rezept)));
  if (!datum || eintraege.length < 2) return null;
  const gerichte = eintraege.map((e) => rezept(e.rezept));
  const { ordnung = null, gleich = null } = legungAus(eintraege, { datum, zeit });
  const gaenge = gaengeVon(gerichte, ordnung, gleich);
  return mitGaengen({ datum, zeit, ids: gerichte.map((r) => r.id), gesperrt: festeGaenge(gaenge, { datum, zeit }), wahl: gleich }, ausGaengen(gaenge));
}

/** Ist etwas anders als beim Öffnen? */
export const geaendert = (e) => bildVon(e.gaenge) !== e.stand;

// ---------- Umlegen ----------

const gangMit = (e, rid) => e.gaenge.findIndex((g) => g.ids.includes(rid));
const namen = (ids) => ids.map((rid) => kurz(rezept(rid)));

/** Wer mit dem Gericht geht: Verlässt die einzige Hauptspeise ihren Gang, ihre Beilagen und Soßen. { ids, satz }, „Geht mit: Rotkohl, Jus." oder ''. */
export function gehtMit(e, rid) {
  const gang = e.gaenge[gangMit(e, rid)];
  const allein = istHauptspeise(rezept(rid)) && !!gang && gang.ids.filter((x) => istHauptspeise(rezept(x))).length === 1;
  const ids = allein ? gang.ids.filter((x) => istDazu(rezept(x))) : [];
  return { ids, satz: ids.length ? `Geht mit: ${namen(ids).join(', ')}.` : '' };
}

/**
 * Das Gericht umlegen: { entwurf, mit, gang }. `mit`: die Gerichte, die mitgegangen sind, `gang`: die Nummer seines Gangs danach. Leere Gänge
 * verschwinden. Ein Ziel, das es nicht gibt oder das gesperrt ist, ändert nichts.
 */
export function lege(e, rid, { art, gang }) {
  const von = gangMit(e, rid);
  const nichts = { entwurf: e, mit: [], gang: von + 1 };
  const stelle = art === 'nach' ? gang : gang - 1; // beim eigenen Gang: vor welchem er steht
  if (von < e.gesperrt || !e.gaenge[gang - 1] || stelle < e.gesperrt || (art === 'mit' && stelle === von)) return nichts;
  const { ids: mit } = gehtMit(e, rid);
  const gruppe = [rid, ...mit];
  const gaenge = e.gaenge.map(roh).map((g) => ({ ...g, ids: g.ids.filter((x) => !gruppe.includes(x)) }));
  if (art === 'mit') gaenge[stelle].ids.push(...gruppe);
  // Zieht der ganze Gang um, behält er seinen Abstand.
  else gaenge.splice(stelle, 0, { ids: gruppe, abstand: gaenge[von].ids.length ? null : gaenge[von].abstand });
  const neu = mitWahl(e, mitGaengen(e, gaenge));
  return { entwurf: neu, mit, gang: gangMit(neu, rid) + 1 };
}

/**
 * Wohin sich das Gericht legen lässt, erst „zusammen mit", dann als eigener Gang, jede Wirkung einmal: [{ art, gang, jetzt, ids, text }]. So geht ein
 * Eintrag an `lege`. `jetzt`: So ist es gerade, `ids`: die Gerichte, bei denen, vor oder nach denen es stünde, `text`: „1. Gang: Rote Bete", „Vor Rote Bete",
 * „Nach Rote Bete". Leer, wenn das Gericht schon begonnen ist oder es nur einen Ort gibt.
 */
export function ziele(e, rid) {
  const von = gangMit(e, rid);
  if (von < e.gesperrt) return [];
  const gruppe = [rid, ...gehtMit(e, rid).ids];
  // Die übrigen Gänge ohne die Gerichte, die umziehen.
  const andere = e.gaenge.map((g, i) => ({ nr: i + 1, name: g.name, ids: g.ids.filter((x) => !gruppe.includes(x)) })).filter((g) => g.ids.length);
  if (!andere.length) return [];
  const mit = andere.filter((g) => g.nr > e.gesperrt).map(({ nr, name, ids }) => (
    { art: 'mit', gang: nr, jetzt: nr === von + 1, ids, text: [name, namen(ids).join(', ')].filter(Boolean).join(': ') }));
  const allein = !andere.some((g) => g.nr === von + 1);
  const eigen = [null, ...andere].map((davor, i) => ({ davor, danach: andere[i] })).filter(({ davor }) => (davor?.nr ?? 0) >= e.gesperrt).map(({ davor, danach }) => {
    const { nr, ids } = davor ?? danach;
    const jetzt = allein && (davor?.nr ?? 0) < von + 1 && von + 1 < (danach?.nr ?? Infinity);
    return { art: davor ? 'nach' : 'vor', gang: nr, jetzt, ids, text: `${davor ? 'Nach' : 'Vor'} ${namen(ids).join(', ')}` };
  });
  return [...mit, ...eigen];
}

/** Den Abstand vor dem Gang `n` (ab 2) um `minuten` ändern, 10 bis 120. Der übliche Abstand gilt nicht als gestellt. */
export function stelleAbstand(e, n, minuten) {
  if (n < 2 || n <= e.gesperrt || !e.gaenge[n - 1]) return e;
  const abstand = Math.min(ABSTAND_BIS, Math.max(ABSTAND_VON, e.gaenge[n - 1].abstand + minuten));
  const ueblich = ueblicherAbstand(e.gaenge[n - 1].ids.map(rezept));
  return mitGaengen(e, e.gaenge.map((g, i) => (i === n - 1 ? { ids: g.ids, abstand: abstand === ueblich ? null : abstand } : roh(g))));
}

const feste = (e) => e.gaenge.slice(0, e.gesperrt).map(roh);
const freie = (e) => e.gaenge.slice(e.gesperrt).flatMap((g) => g.ids);

/** Alle Gerichte in einem Gang; hat das Kochen schon Gänge erreicht, alle übrigen. Ändert es nichts, kommt derselbe Entwurf zurück. */
export function allesZusammen(e) {
  if (e.gaenge.length - e.gesperrt < 2) return e;
  return mitWahl(e, mitGaengen(e, [...feste(e), { ids: freie(e), abstand: roh(e.gaenge[e.gesperrt]).abstand }]));
}

/** Steht eine Hauptspeise in einem Gang, der schon begonnen ist? Dann bleibt ihre Folge. */
export const hauptBegonnen = (e) => e.gaenge.some((g) => g.gesperrt && g.ids.some((rid) => istHauptspeise(rezept(rid))));
/** Die Hauptspeisen gleichzeitig, sind sie es schon, nacheinander; alles andere bleibt, wo es ist. Geht das nicht, kommt derselbe Entwurf zurück. */
export function hauptAndersherum(e) {
  const gleich = gleichIn(e);
  if (gleich == null || hauptBegonnen(e)) return e;
  const gaenge = mitHaupt(e.gaenge.map((g) => ({ gerichte: g.ids.map(rezept), abstand: roh(g).abstand })), !gleich, e.ids.map(rezept));
  return { ...mitGaengen(e, gaenge.map((g) => ({ ids: g.gerichte.map((r) => r.id), abstand: g.abstand }))), wahl: !gleich };
}

/** Zurück zu dem, was die Kategorien sagen; Begonnenes bleibt. Ändert es nichts, kommt derselbe Entwurf zurück. */
export function vorschlag(e) {
  const frei = freie(e);
  const neu = mitGaengen({ ...e, wahl: null }, [...feste(e), ...ausGaengen(gaengeVon(e.ids.filter((rid) => frei.includes(rid)).map(rezept)))]);
  return bildVon(neu.gaenge) === bildVon(e.gaenge) ? e : neu;
}
/** Gilt schon der Vorschlag? */
export const istVorschlag = (e) => vorschlag(e) === e;

/** Die Knöpfe unter den Gängen, die etwas ändern, jede Wirkung einmal: [{ art: 'gleichzeitig' | 'nacheinander' | 'zusammen' | 'vorschlag', entwurf }]. */
export function umordnungen(e) {
  const alle = [
    { art: gleichIn(e) ? 'nacheinander' : 'gleichzeitig', entwurf: hauptAndersherum(e) }, { art: 'zusammen', entwurf: allesZusammen(e) }, { art: 'vorschlag', entwurf: vorschlag(e) }
  ].filter((x) => x.entwurf !== e);
  return alle.filter((x, i) => alle.findIndex((y) => bildVon(y.entwurf.gaenge) === bildVon(x.entwurf.gaenge)) === i);
}

// ---------- Folgen ----------

const menueFelder = (e) => new Map(e.gaenge.flatMap((g, i) => g.ids.map((rid) => [rid, { menue: { gang: i + 1, abstand: i && g.selbst ? g.abstand : null, an: ordnungFuer(e.datum, e.zeit) } }])));

/** Was in diesem Plan nicht aufgeht: [{ art: 'spaet' | 'steht', teil, minuten, mehr }], das Schwerste zuerst; `mehr`: Minuten über dem, was in Ordnung wäre. */
function maengel({ plan, teile }) {
  const spaet = plan.gaenge.filter((g) => g.wird != null).map((g) => ({ art: 'spaet', teil: g.letzter, minuten: (g.wird - g.um) / MINUTE, mehr: (g.wird - g.um) / MINUTE }));
  const steht = [...plan.steht].map(([teil, minuten]) => ({ art: 'steht', teil, minuten, mehr: minuten - teile.find((t) => t.id === teil).b.haelt }));
  return [...spaet, ...steht].filter((x) => x.mehr > SPIEL).sort((a, b) => b.mehr - a.mehr);
}

/**
 * Welches andere Gericht diesem im Ofen im Weg ist: „Gans bei 80 °C, Quetschkartoffeln bei 200 °C", die Art nur, wenn sie verschieden ist. '', wenn
 * dieses Gericht selbst nicht im Ofen steht. Es zählt das Paar, das am dichtesten beieinander liegt, zuerst mit dem Teil selbst.
 */
function ofenGrund(plan, teil) {
  const gericht = (o) => ausKey(o.teil).rid;
  const zeiten = [...plan.teile].flatMap(([id, t]) => (t.ofenplan ?? []).map((o) => ({ ...o, teil: id }))).filter((o) => o.art !== AUS);
  const eigene = zeiten.filter((o) => gericht(o) === ausKey(teil).rid);
  const paare = (liste) => liste.flatMap((x) => zeiten.filter((y) => gericht(y) !== gericht(x) && !vertraegt(x, y)).map((y) => ({ x, y, abstand: Math.max(x.von, y.von) - Math.min(x.bis, y.bis) })))
    .sort((a, b) => a.abstand - b.abstand);
  const [paar] = [...paare(eigene.filter((o) => o.teil === teil)), ...paare(eigene)];
  if (!paar) return '';
  const { x, y } = paar;
  const wie = (o) => `${kurz(rezept(gericht(o)))} bei ${o.grad} °C${x.art === y.art ? '' : ` ${o.art}`}`;
  return `Im Ofen geht nicht beides zugleich: ${wie(x)}, ${wie(y)}.`;
}

function satzVon({ art, teil, minuten }, r) {
  const b = r.bausteine.find((x) => x.id === ausKey(teil).bid);
  const wie = `etwa ${dauer(runde5(minuten))}`;
  if (art === 'spaet') return `${kurz(r)}: ${wie} zu spät fertig.`;
  return b === anrichtenVon(r) ? `${kurz(r)}: ${wie} vor dem Servieren fertig.` : `${kurz(r)}, ${b.name}: ${wie} früher fertig als gebraucht.`;
}

/**
 * Was dieser Entwurf für das Kochen heißt, ohne den Plan zu ändern: { anfang, hinweise }.
 *   anfang    { um, text, unter }: „Anfangen um 16:20", ist es dafür zu spät, „Du müsstest um 16:20 anfangen, jetzt ist es 17:00."; null, wenn schon gekocht
 *             wird oder nichts offen ist
 *   hinweise  höchstens zwei, der schwerste zuerst, je Gericht einer: [{ art: 'spaet' | 'steht', rezept, teil, minuten, text, grund, satz }]. Gesagt wird, was
 *             mehr als 10 Minuten zu spät kommt oder länger fertig steht, als es hält; `satz`: `text` und dahinter der `grund`, sofern es einen gibt
 * Rechnet mit der Kochfolge und braucht einen Moment: nicht bei jedem Zeichnen fragen.
 */
export function folgen(e, jetzt = Date.now()) {
  const felder = menueFelder(e);
  const alle = posten(amTermin(e).map((x) => (felder.has(x.rezept) ? setzeLegung({ ...x }, felder.get(x.rezept)) : x)));
  const offen = alle.find((p) => e.ids.includes(p.r.id));
  const am = offen && esstagPlan(offen.r, alle);
  if (!am) return { anfang: null, hinweise: [] };
  const an = anfangenUm(offen.r, alle);
  const zuSpaet = !!an && an.um + an.puffer * MINUTE < jetzt;
  const anfang = an && (zuSpaet ? { um: an.um, text: anfangText(an.um, jetzt), unter: '' } : { um: an.um, ...anfangAngabe(an, e.datum, false, jetzt) });
  // An Begonnenem ändert der Entwurf nichts mehr.
  const begonnen = new Set(Object.keys(z.kochen).flatMap((id) => [...begonneneTeile(id)]));
  const fest = new Set(feste(e).flatMap((g) => g.ids));
  const schwerste = maengel(am).filter((x) => !fest.has(ausKey(x.teil).rid) && !begonnen.has(x.teil))
    .filter((x, i, liste) => liste.findIndex((y) => ausKey(y.teil).rid === ausKey(x.teil).rid) === i).slice(0, HINWEISE);
  const ohneOfen = schwerste.length ? maengel(esstagPlan(offen.r, alle, { ohneOfen: true })) : [];
  return {
    anfang,
    hinweise: schwerste.map((x) => {
      const r = rezept(ausKey(x.teil).rid);
      const sonst = ohneOfen.find((y) => y.art === x.art && y.teil === x.teil)?.mehr ?? 0;
      const grund = !sonst || sonst <= x.mehr - DEUTLICH ? ofenGrund(am.plan, x.teil) : '';
      const text = satzVon(x, r);
      return { art: x.art, rezept: r.id, teil: x.teil, minuten: runde5(x.minuten), text, grund, satz: [text, grund].filter(Boolean).join(' ') };
    })
  };
}

// ---------- Übernehmen ----------

/** Hat der Termin noch dieselben Gerichte, und liegt alles Begonnene so, wie der Entwurf es annimmt? `heute`: der Entwurf aus dem Plan. */
const passt = (heute, e) => !!heute && [...heute.ids].sort().join() === [...e.ids].sort().join()
  && bildVon(heute.gaenge.slice(0, heute.gesperrt)) === bildVon(e.gaenge.slice(0, heute.gesperrt));

/** Ein verworfener Entwurf, noch einmal geöffnet; null, wenn der Plan inzwischen anders aussieht als damals. */
export function nochmal(e) {
  const heute = entwurf(e);
  return passt(heute, e) && bildVon(heute.gaenge) === e.stand ? mitGaengen({ ...e, gesperrt: heute.gesperrt }, e.gaenge.map(roh)) : null;
}

/**
 * Ein laufendes Kochen dieses Termins auf die neuen Gänge einstellen: Angesehenes, Pause und „Rückgängig" gehören zur alten Folge. Eine offene Karte
 * bleibt, außer sie beginnt ein Anrichten, das jetzt vielleicht später dran ist; dann bestimmt die Kochfolge die nächste. Erst aufrufen, wenn der
 * Plan die neuen Gänge hat.
 */
export function stelleKochenUm(e, jetzt) {
  const fest = feste(e).flatMap((g) => g.ids);
  const wartet = (key) => {
    const { rid, bid } = ausKey(key);
    const r = rezept(rid);
    return !!r && !fest.includes(rid) && anrichtenVon(r).id === bid && !z.timer.some((t) => t.id === key);
  };
  for (const [id, s] of Object.entries(z.kochen).filter(([, x]) => x.anlass.art === 'menue' && gleicherTermin(x.anlass, e))) {
    for (const feld of ['ansicht', 'platz', 'ruecknahme', 'ausPause']) delete s[feld];
    if (s.jetzt == null ? s.um != null : (s.jetzt === 'pause' || (!istGangKey(s.jetzt) && !s.fertig.includes(s.jetzt) && wartet(s.jetzt)))) bestimmeKarteNeu(id, jetzt);
  }
}

/**
 * Die Gänge in den Plan schreiben: { mengen (wessen Portionen sich dadurch ändern, siehe `mengenSatz`), rueckgaengig } (siehe `mitRuecknahme`). Sagen die Kategorien dasselbe, bleibt keine eigene Angabe zurück. null, und
 * nichts ist geändert, wenn der Termin inzwischen andere Gerichte hat oder ein Gang begonnen wurde, den der Entwurf verlegt.
 */
export function uebernimm(e, jetzt = Date.now()) {
  const heute = entwurf(e);
  if (!passt(heute, e)) return null;
  const { ergebnis, rueckgaengig } = mitRuecknahme(() => haltTische(() => {
    schreibeGaenge(amTermin(e).filter((x) => heute.ids.includes(x.rezept)), e, e.gaenge.map((g) => ({ gerichte: g.ids.map(rezept), abstand: roh(g).abstand })), e.wahl);
    if (Object.values(z.kochen).some((s) => s.anlass.art === 'menue' && gleicherTermin(s.anlass, e))) halteHaupt(e);
    if (bildVon(heute.gaenge) !== bildVon(e.gaenge)) stelleKochenUm(heute, jetzt);
    speichern();
  }));
  return { mengen: mengenSatz(ergebnis.geaendert), rueckgaengig };
}
