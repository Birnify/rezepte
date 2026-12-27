// Ein geöffneter Link „Plan vom anderen Gerät" (V-B28): zeigt beide Stände, übernimmt erst auf Wunsch. Das Paket verlässt die
// Adresse, sobald die Seite steht (routen.js), und liegt bis zur Entscheidung am Verlaufseintrag; so übersteht es ein Neuladen.
import { neuZeichnen } from '../kern/buehne.js';
import { ersetze, legeAb, abgelegt } from '../kern/router.js';
import { adresse } from '../adressen.js';
import { nutztSafari } from '../dienste/dauerspeicher.js';
import { kopiere } from '../dienste/teilen.js';
import { ladeNeu } from '../dienste/fassung.js';
import { hinweis } from '../ui/hinweis.js';
import { vomAnderenGeraet, wirdErsetzt, kenntNichtAlles, unbekanntHinweis } from './teile/gegenueber.js';
import { ABGELEHNT, KOPIE, alsUrl, kopierKnopf, liesLink, uebernimmPlan } from './teile/uebergabe.js';

let paket = null;
let gelesen = null;

const zumPlan = () => ersetze(adresse.plan());

function betreten(neues) {
  if (neues) legeAb(neues);
  const dieses = neues ?? abgelegt();
  paket = dieses;
  gelesen = null;
  liesLink(dieses).then((ergebnis) => {
    if (paket !== dieses) return;
    gelesen = ergebnis;
    neuZeichnen();
  });
}

const abgelehnt = ({ titel, text, neuLaden }) => ({
  html: `<div class="seite"><h1>${titel}</h1><p role="alert">${text}</p></div>`,
  leiste: { aktionen: neuLaden
    ? [{ text: 'Abbrechen', aktion: 'uebernahmeZu' }, { text: 'Neu laden', aktion: 'uebernahmeNeu', haupt: true }]
    : [{ text: 'Zum Plan', aktion: 'uebernahmeZu', haupt: true }] }
});

const inApp = (neuLaden) => `<div class="karte innen inapp"><h2>In die App bringen</h2>
    <ol><li>Hier „Kopieren“ tippen.</li><li>Die App vom Home-Bildschirm öffnen.</li><li>Im Plan „Plan übernehmen“ tippen.</li></ol>
    <div class="knopfpaar">${neuLaden ? '<button type="button" class="umriss" data-aktion="uebernahmeNeu">Neu laden</button>' : ''}<button type="button" class="umriss" data-aktion="uebernahmeHier">Hier in Safari übernehmen</button>${kopierKnopf('uebernahmeKopieren', true)}</div></div>`;

/** Fehlt hier ein Gericht, ist „Neu laden" die Hauptaktion. */
const knoepfe = (fremd) => [
  { text: 'Abbrechen', aktion: 'uebernahmeZu' },
  fremd ? { text: 'Trotzdem übernehmen', kurz: 'Trotzdem', label: 'Trotzdem übernehmen', aktion: 'uebernahmeHier' } : { text: 'Übernehmen', aktion: 'uebernahmeHier', haupt: true },
  ...(fremd ? [{ text: 'Neu laden', aktion: 'uebernahmeNeu', haupt: true }] : [])
];

function zeigeStaende() {
  const safari = nutztSafari();
  const fremd = kenntNichtAlles(gelesen);
  const satz = safari
    ? 'Du bist in Safari. Die App auf dem Home-Bildschirm hat einen eigenen Speicher und sieht nicht, was du hier übernimmst.'
    : `Ersetzt wird erst, wenn du „${fremd ? 'Trotzdem' : 'Übernehmen'}“ tippst.`;
  return {
    html: `<div class="seite uebernahme"><div class="kopftext"><h1>Plan vom anderen Gerät</h1><p class="leise">${satz}</p></div>${fremd ? unbekanntHinweis(gelesen) : ''}
      <div class="staende">${vomAnderenGeraet(gelesen)}<div class="stapel">${wirdErsetzt(safari ? 'Hier in Safari' : undefined)}
        <p class="neben">${KOPIE}</p></div></div>
      ${safari ? inApp(fremd) : ''}</div>`,
    leiste: safari ? {} : { aktionen: knoepfe(fremd) }
  };
}

export const uebernahme = {
  bereich: 'plan',
  takt: true,
  titel: () => 'Plan vom anderen Gerät',
  betreten,
  zeichne() {
    if (!gelesen) return { html: '<div class="seite"><h1>Plan vom anderen Gerät</h1><p>Lädt …</p></div>', leiste: {} };
    return gelesen.art === 'gut' ? zeigeStaende() : abgelehnt(ABGELEHNT[gelesen.art]);
  },
  verlassen() { paket = null; gelesen = null; },
  aktionen: {
    uebernahmeZu: () => { zumPlan(); return false; },
    uebernahmeHier: () => {
      const art = uebernimmPlan(gelesen, zumPlan);
      if (art !== 'unlesbar') return false;
      gelesen = { art };
      return true;
    },
    uebernahmeKopieren: async () => {
      if (await kopiere(alsUrl(paket))) hinweis('Kopiert. Jetzt die App vom Home-Bildschirm öffnen.');
      return false;
    },
    uebernahmeNeu: (knopf) => { knopf.disabled = true; return ladeNeu(); }
  }
};
