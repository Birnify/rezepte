// Blatt „Was kochst du?": Stehen heute mehrere Gerichte an, fragt „Kochen" auf der Planseite, welches. Ein Tipp auf die Zeile genügt.
import { offenesBlatt, oeffneBlatt, schliesseBlatt } from '../../kern/blatt.js';
import { gehe } from '../../kern/router.js';
import { esc, dauer, kurz } from '../../helfer.js';
import { zuSchnell } from '../../modell/plan.js';
import { foto, bogen, blattlage, pfeil } from '../../ui/bausteine.js';
import { kreuz } from '../../ui/icons.js';
import { vergissRollstand } from '../../ui/rollstand.js';
import { umbruch } from './zeitangabe.js';

const TITEL = 'Was kochst du?';
const BILD = 'width="48" height="48"';

const zeile = (bild, name, unter, href) => `<button type="button" class="zeile gross-zeile" data-aktion="kochWahl" data-key="${esc(href)}">
      ${bild}<span class="zeile-text"><b class="mitpunkten">${esc(name)}</b><small>${umbruch(unter)}</small></span>${pfeil}</button>`;

function gerichtZeile({ r, minuten, offen, von, alt, stand, dazu, href, anfang }) {
  const unter = stand === 'laeuft' ? ['läuft', 'weiterkochen']
    : [alt && '<b>überfällig</b>', stand === 'liegt' && 'angefangen', esc(anfang), dauer(minuten), !anfang && offen < von && `${offen} von ${von} Teilen`, dazu && 'dazunehmen'];
  return zeile(foto(r, 'zeilenbild', BILD), kurz(r), unter, href);
}

const zusammenZeile = ({ text, gerichte, minuten, href, anfang }) => zeile(
  `<span class="zeilenbild fotostreifen" aria-hidden="true">${gerichte.slice(0, 3).map((r) => foto(r, '', BILD)).join('')}</span>`,
  text, [esc(anfang), `${dauer(minuten)} Arbeit`], href
);

const gruppe = ({ titel, zusammen, gerichte }) => `<section class="kochwahl"><h3>${esc(titel)}</h3>
    <div class="karte">${zusammen ? zusammenZeile(zusammen) : ''}${gerichte.map(gerichtZeile).join('')}</div></section>`;

export function kochWahlBlatt({ gruppen }) {
  if (offenesBlatt()?.art !== 'kochwahl') return '';
  return bogen(TITEL, `<div class="blattkopf"><h2>${TITEL}</h2><button type="button" class="rund" data-aktion="blattZu" aria-label="Schließen">${kreuz}</button></div>
    ${blattlage}${gruppen.map(gruppe).join('') || '<p>Heute ist nichts mehr zu kochen.</p>'}`);
}

/**
 * „Kochen" auf der Planseite: bei einem Gericht gleich dorthin, sonst über das Blatt. Wird schon etwas davon gekocht, ist „Weiterkochen" in der
 * Zeile darüber die Hauptsache: Der Knopf ist hell und heißt „Noch etwas kochen"; ist es das einzige, entfällt er.
 */
export function kochAktion({ gruppen, laeuft, einzig }) {
  if (!gruppen.length || (einzig && laeuft)) return [];
  return [{ text: laeuft ? 'Noch etwas kochen' : 'Kochen', symbol: 'kochen', haupt: !laeuft, ...(einzig ? { href: einzig.href } : { aktion: 'kochWahlOeffnen' }) }];
}

export const kochWahlAktionen = {
  kochWahlOeffnen: () => { oeffneBlatt({ art: 'kochwahl', um: Date.now() }); vergissRollstand('bogen'); return true; },
  kochWahl: (el) => {
    // Der zweite Tipp eines Doppeltipps auf „Kochen" träfe schon die unterste Zeile.
    if (zuSchnell(offenesBlatt()?.um ?? 0)) return false;
    const ziel = el.dataset.key;
    schliesseBlatt(() => gehe(ziel));
    return false;
  }
};
