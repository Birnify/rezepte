// Was „Kochen" auf der Planseite zur Wahl stellt: alles, was heute zu kochen ist, das Essen von heute und die Vorbereitungen für später.
// Das Blatt dazu steht in ansichten/teile/kochwahlblatt.js.
import { heute, tagKurz } from '../helfer.js';
import { adresse } from '../adressen.js';
import { menues, geplant } from './plan.js';
import { postenAmTag, nachGericht, zuTun, arbeitDer } from './tagesplan.js';
import { gestarteterVorgang, liegtGeblieben, gleicherTermin } from './lebenslauf.js';

/** Der Kochvorgang, in dem heute fällige Teile dieses Gerichts stecken: { id, liegt }; sonst null. */
function vorgangDazu(r, posten, jetzt) {
  const v = gestarteterVorgang(r);
  return v && posten.some((p) => v.bausteine.includes(p.b)) ? { id: v.id, liegt: liegtGeblieben(v.id, jetzt) } : null;
}

const ZAHL = { 2: 'Beide', 3: 'Alle drei' };

function gruppenTitel({ datum, zeit }, mehrfach) {
  if (datum === heute()) return `Essen heute um ${zeit}`;
  const wann = `${tagKurz(datum)}${mehrfach ? ` um ${zeit}` : ''}`;
  return datum < heute() ? `Überfällig, war für ${wann}` : `Vorbereiten für ${wann}`;
}

/**
 * Die Wahl: { gruppen, laeuft, einzig }. Eine Gruppe je Termin, in der Reihenfolge der Planseite: { titel, zusammen, gerichte }.
 *   gerichte  [{ r, minuten, offen, von, alt, stand, dazu, href, anfang }]  `offen` von `von` Teilen sind heute dran; `alt`: davon ist etwas überfällig
 *             `stand` 'laeuft' (führt ins Kochen), 'liegt' (liegen geblieben) oder null; `dazu`: Es kommt in das laufende Kochen seines Menüs
 *   zusammen  { text, gerichte, minuten, href, anfang }: die Gerichte, die noch nicht laufen, in einem Kochen; null bei weniger als zwei
 * `anfang`: „Anfangen um 16:20", nur am ganzen Essen von heute. `laeuft`: An etwas davon wird schon gekocht. `einzig`: Es gibt nur ein Gericht,
 * das Blatt entfällt. `alle`: `posten()`; `essen`: `esstage()` von heute.
 */
export function kochWahl(alle, essen = [], jetzt = Date.now()) {
  const offene = nachGericht(postenAmTag(alle, heute()).filter(zuTun));
  const termine = offene.filter((x, i) => offene.findIndex((y) => gleicherTermin(x.e, y.e)) === i).map((x) => x.e);
  const gemeinsam = menues();
  const gruppen = termine.map((t) => {
    const seine = offene.filter((x) => gleicherTermin(x.e, t)).map((x) => ({ ...x, vorgang: vorgangDazu(x.r, x.posten, jetzt) }));
    const kocht = seine.some((x) => x.vorgang && !x.vorgang.liegt);
    const frei = seine.filter((x) => !x.vorgang);
    const menue = gemeinsam.find((m) => gleicherTermin(m, t));
    const anfang = t.datum === heute() ? essen.find((x) => x.zeit === t.zeit)?.anfang?.text ?? '' : '';
    const gerichte = seine.map(({ r, posten, vorgang }) => {
      const laeuft = vorgang && !vorgang.liegt;
      return {
        r, minuten: arbeitDer(posten), offen: posten.length, von: geplant(r).length, alt: t.datum >= heute() && posten.some((p) => p.alt),
        stand: laeuft ? 'laeuft' : vorgang ? 'liegt' : null, dazu: !vorgang && kocht,
        // Das letzte offene Gericht eines Menüs öffnet weiter das Menü: Dort lassen sich die übrigen Teile dazuwählen.
        href: laeuft ? adresse.kochen(vorgang.id) : adresse.bereit(seine.length === 1 && menue ? menue.id : r.id),
        anfang: seine.length === 1 && !vorgang ? anfang : ''
      };
    });
    const zusammen = menue && frei.length > 1 ? {
      text: kocht ? `${frei.length} Gerichte dazunehmen` : frei.length === seine.length ? `${ZAHL[frei.length] ?? `Alle ${frei.length}`} zusammen` : `${frei.length} Gerichte zusammen`,
      gerichte: frei.map((x) => x.r), minuten: arbeitDer(frei.flatMap((x) => x.posten)), href: adresse.bereit(menue.id), anfang: kocht ? '' : anfang
    } : null;
    return { titel: gruppenTitel(t, termine.filter((x) => x.datum === t.datum).length > 1), zusammen, gerichte };
  });
  const zeilen = gruppen.flatMap((g) => g.gerichte);
  return { gruppen, laeuft: zeilen.some((x) => x.stand === 'laeuft'), einzig: zeilen.length === 1 ? zeilen[0] : null };
}
