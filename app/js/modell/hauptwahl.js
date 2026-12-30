// Termin-Blatt: Stehen an einem Termin mehrere Hauptspeisen, kommen sie gleichzeitig (zusammen oder zur Wahl) oder nacheinander (Gänge)?
// Hier steht, was das Blatt dazu zeigt, und das Setzen. Was gilt, sagen `hauptGleich` und `vorauswahl` (menue.js), die Portionen `hauptPortionen`
// und `haltTische` (portionen.js); im Plan steht die Wahl als `haupt` (stand.js).
//
//   Wunsch  { gleich, zahlen }   was im Blatt gewählt ist: `gleich` true, false oder null (nicht gewählt), `zahlen` { Rezept: Portionen }
import { aufzaehlung, kurz } from '../helfer.js';
import { rezept } from './rezepte.js';
import { speichern } from './stand.js';
import { hauptGleich, istHauptspeise } from './menue.js';
import { planListe, menueMit, setzeTermin } from './plan.js';
import { gleicherTermin } from './lebenslauf.js';
import { entwurf, hauptBegonnen, stelleKochenUm } from './menueplan.js';
import { mitRuecknahme } from './ruecknahme.js';

const ZAHL = { 2: 'Zwei', 3: 'Drei', 4: 'Vier' };
const uhr = (um) => new Date(um).toLocaleTimeString('de-DE', { hour: 'numeric', minute: '2-digit' });

/** Für die Unterzeile, ohne das Beiwerk: „Bifteki mit Feta" → „Bifteki". Hießen dann zwei gleich, bleiben die ganzen Namen. */
function knappeNamen(gerichte) {
  const knapp = gerichte.map((r) => kurz(r).replace(/ (mit|in|im|auf|aus|vom|und) .*$/, ''));
  return new Map(gerichte.map((r, i) => [r, new Set(knapp).size === knapp.length ? knapp[i] : kurz(r)]));
}

/** Ist am Termin schon eine Hauptspeise auf dem Weg zum Teller? Dann bleibt die Folge, wie sie ist. */
const istFest = (termin) => { const e = entwurf(termin); return !!e && hauptBegonnen(e); };

/**
 * Die Karte im Blatt, wenn die Gerichte `ids` diesen Termin bekämen: { gleich, fest, titel, optionen: [{ gleich, name, unter }] }; null bei weniger als
 * zwei Hauptspeisen. `gleich`: was gilt, auch ohne Wahl und bei selbst gelegten Gängen; `fest`: Es lässt sich nicht mehr ändern.
 */
export function hauptWahl(ids, datum, zeit, gleich = null) {
  const fest = istFest({ datum, zeit });
  const menue = ids.length ? menueMit(ids, datum, zeit, fest ? null : gleich) : null;
  const gilt = menue && hauptGleich(menue.gaenge);
  if (gilt == null) return null;
  const haupt = menue.gerichte.filter(istHauptspeise);
  const da = haupt.filter((r) => !ids.includes(r.id)).map(kurz);
  const gaenge = (wie) => (fest ? menue : menueMit(ids, datum, zeit, wie)).gaenge.map((g) => ({ um: uhr(g.um), haupt: g.gerichte.filter(istHauptspeise) })).filter((g) => g.haupt.length);
  const namen = knappeNamen(haupt);
  const optionen = [
    { gleich: true, name: 'Gleichzeitig', unter: `${haupt.length > 2 ? 'alle' : 'beide'} um ${gaenge(true)[0].um}, zusammen oder zur Wahl` },
    { gleich: false, name: 'Nacheinander', unter: gaenge(false).map((g) => `${aufzaehlung(g.haupt.map((r) => namen.get(r)))} um ${g.um}`).join(', ') }
  ];
  return {
    gleich: gilt, fest,
    titel: da.length ? `${aufzaehlung(da)} ${da.length > 1 ? 'stehen' : 'steht'} hier auch schon` : `${ZAHL[haupt.length] ?? haupt.length} Hauptgerichte zur selben Zeit`,
    // Was nicht mehr geht, bekommt keine Uhrzeiten, die nie gelten werden.
    optionen: fest ? optionen.filter((x) => x.gleich === gilt) : optionen
  };
}

/** Kann die Frage im Blatt auftauchen, sobald Tag, Uhrzeit oder Auswahl wechseln? Dann bleibt das Blatt gleich hoch, und nichts rutscht unter dem Finger weg. */
export const kannFragen = (ids) => ids.some((id) => istHauptspeise(rezept(id)))
  && new Set([...ids, ...planListe().filter((e) => e.datum).map((e) => e.rezept)].filter((id) => istHauptspeise(rezept(id)))).size > 1;

/** Eine Wahl im Blatt gilt, solange dort dieselben anderen Gerichte essen: An einem anderen Tag mit anderem Besuch wird neu gefragt. */
export const wahlSchluessel = (ids, datum, zeit) => planListe().filter((e) => gleicherTermin(e, { datum, zeit }) && !ids.includes(e.rezept)).map((e) => e.rezept).sort().join();

/** Wie `setzeTermin` (plan.js), mit der Wahl aus dem Blatt. Wird an dem Termin schon gekocht, geht das Kochen in der neuen Folge weiter. */
export function setzeEssen(ids, datum, zeit, zahl = null, { gleich = null, zahlen = {} } = {}, jetzt = Date.now()) {
  const wunsch = { gleich: hauptWahl(ids, datum, zeit, gleich) && !istFest({ datum, zeit }) ? gleich : null, zahlen };
  const vorher = entwurf({ datum, zeit });
  const { ergebnis, rueckgaengig } = mitRuecknahme(() => {
    const { rueckgaengig: _, ...gesetzt } = setzeTermin(ids, datum, zeit, zahl, wunsch);
    const nachher = entwurf({ datum, zeit });
    const wie = (e) => e && hauptGleich(e.gaenge.map((g) => ({ gerichte: g.ids.map(rezept) })));
    if (vorher && wie(vorher) != null && wie(vorher) !== wie(nachher)) {
      stelleKochenUm(vorher, jetzt);
      speichern();
    }
    return gesetzt;
  });
  return { ...ergebnis, rueckgaengig };
}
