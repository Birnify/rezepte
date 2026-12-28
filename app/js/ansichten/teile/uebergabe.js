// Den Plan auf ein anderes Gerät bringen und von dort holen: die Seiten dazu im Blatt „Sichern und übertragen" (V-B23 bis V-B27).
// Rahmen und Öffnen des Blatts stehen in sicherungsblatt.js. Den geöffneten Link zeigt ansichten/uebernahme.js.
import { offenesBlatt, schliesseBlatt } from '../../kern/blatt.js';
import { neuZeichnen } from '../../kern/buehne.js';
import { aenderungen } from '../../kern/zustand.js';
import { lesung, schaueNach } from '../../kern/einstieg.js';
import { gehe } from '../../kern/router.js';
import { adresse, paketAus } from '../../adressen.js';
import { esc, anzahl, gerichte } from '../../helfer.js';
import { standUebersicht } from '../../modell/sicherung.js';
import { macheLinks, mussNeuPacken, codeVeraltet, liesPaket, uebernimm } from '../../modell/uebergabe.js';
import { beendeAlles } from '../../modell/abschluss.js';
import { kochstandMeldung } from '../../modell/umwandlung.js';
import { packe, entpacke } from '../../dienste/packen.js';
import { qrCode } from '../../dienste/qr.js';
import { teileLink, kopiere, ausZwischenablage } from '../../dienste/teilen.js';
import { bitteUmDauerspeicher } from '../../dienste/dauerspeicher.js';
import { ladeGeplanteFotos } from '../../dienste/fotos.js';
import { ladeNeu } from '../../dienste/fassung.js';
import { qrBild } from '../../ui/qrbild.js';
import { aktionsSymbol } from '../../ui/icons.js';
import { hinweis, mitRueckgaengig, sage } from '../../ui/hinweis.js';
import { oeffneScan, schliesseScan } from './scannen.js';

/** Der ganze Link zu einem Paket. */
export const alsUrl = (paket) => new URL(adresse.uebernahme(paket), document.baseURI).href;

// ---------- Die Links zum Stand ----------
// Das iPhone erlaubt Kopieren und Teilen nur unmittelbar im Tipp, dort ist zum Packen keine Zeit. Deshalb liegt, solange das
// Blatt offen ist, immer ein Paket bereit, das höchstens eine halbe Minute alt ist (`mussNeuPacken`).

const standNr = () => `${aenderungen()}|${lesung()}`;

const NACHSEHEN = 5000;
let wecker = 0;

/**
 * Nach jedem Zeichnen der Planseite und danach alle paar Sekunden: Zeigt das offene Blatt etwas zum Übertragen, gehören die Links
 * zum heutigen Stand und sind frisch gepackt. `code` ist, was die Seite mit dem QR-Code zeigt; er wechselt seltener.
 */
export function haltLinksFrisch() {
  clearTimeout(wecker);
  const blatt = offenesBlatt();
  if (blatt?.art !== 'sicherung' || !['start', 'qr'].includes(blatt.seite)) return;
  wecker = setTimeout(haltLinksFrisch, NACHSEHEN);
  const von = standNr();
  if (blatt.packt && blatt.linksVon === von && !(blatt.links && mussNeuPacken(blatt.links, von, von))) return;
  if (blatt.linksVon !== von) blatt.links = null;
  blatt.linksVon = von;
  const packt = macheLinks({ packe, alsUrl }).then((links) => {
    if (blatt.packt !== packt) return blatt.packt; // inzwischen wird Neueres gepackt
    blatt.links = links;
    if (codeVeraltet(blatt.code, blatt.codeVon, von)) {
      Object.assign(blatt, { code: links, codeVon: von });
      if (offenesBlatt() === blatt && blatt.seite === 'qr') neuZeichnen();
    }
    return links;
  });
  blatt.packt = packt;
}

// ---------- Seiten ----------

const umriss = (aktion, text, symbol = '') => `<button type="button" class="umriss" data-aktion="${aktion}">`
  + `${symbol ? aktionsSymbol(symbol) : ''}<span>${text}</span></button>`;
export const kopierKnopf = (aktion, haupt) => `<button type="button" class="umriss${haupt ? ' haupt' : ''}" data-aktion="${aktion}">${aktionsSymbol('kopieren', haupt)}<span>Kopieren</span></button>`;

function wasDrinIst(da) {
  return [da.geplant ? gerichte(da.geplant) : '', da.vorgaenge && anzahl(da.vorgaenge, 'Kochvorgang', 'Kochvorgänge'), da.timer && `${da.timer} Timer`]
    .filter(Boolean).join(' · ');
}
const laeuftHier = (da) => da.vorgaenge + da.timer > 0;
const BEENDEN = 'Dort übernommen? Dann hier beenden, sonst läuten beide.';
const beendenKnopf = umriss('hierBeenden', 'Hier Kochen und Timer beenden');

const WAS = { bereit: 'Haken beim Bereitstellen', auswahl: 'Haken im Einkauf' };
const nichtDabei = (wo, ohne) => (ohne.length ? `Nicht im ${wo}: ${ohne.map((x) => WAS[x]).join(' und ')} (zu lang).` : '');

/** Karte „Plan aufs andere Gerät" auf der ersten Seite des Blatts. `heraus`: Kopiert oder geteilt ist er schon. */
export function sendeKarte({ heraus, ohne = [] }) {
  const da = standUebersicht();
  if (!da.geplant && !laeuftHier(da)) {
    return '<div class="karte sendekarte"><div><h3>Plan aufs andere Gerät</h3><small>Noch nichts geplant</small></div></div>';
  }
  const danach = heraus ? `<div class="heraus"><p><b>${heraus}.</b> ${laeuftHier(da) ? BEENDEN : 'Jetzt auf dem anderen Gerät übernehmen.'}</p>
      ${ohne.length ? `<p class="neben">${nichtDabei('Link', ohne)}</p>` : ''}${laeuftHier(da) ? beendenKnopf : ''}</div>` : '';
  return `<div class="karte sendekarte"><div><h3>Plan aufs andere Gerät</h3><small>${wasDrinIst(da)}</small></div>
    ${kopierKnopf('planKopieren', true)}
    <p class="neben">Dann auf dem anderen Gerät in der App „Plan übernehmen“ tippen.</p>
    <div class="knopfpaar">${umriss('planCode', 'QR-Code', 'qrcode')}${umriss('planTeilen', 'Link teilen', 'teilen')}</div>${danach}</div>`;
}

const ZU_GROSS = 'Der Plan ist zu groß für einen Link. Nimm „Sicherung speichern“ und lade die Datei auf dem anderen Gerät.';

/** Inhalt und Fuß der Seite mit dem QR-Code; `code`: die Links, deren Code gezeigt wird. */
export function qrSeite({ code: links }) {
  const da = standUebersicht();
  const beenden = laeuftHier(da) ? `<p>${BEENDEN}</p>` : '';
  const code = links?.code;
  let inhalt;
  if (code) {
    inhalt = `<div class="karte qrkarte">${qrBild(qrCode(code.url), 'QR-Code mit deinem Plan. Ohne Kamera geht es mit „Link teilen“.')}</div>
      <p>Auf dem anderen Gerät in der App „Plan übernehmen“ tippen, dann „QR-Code scannen“.</p>
      <p class="neben">Mit der Kamera-App geht es auch: Dann öffnet sich der Browser und zeigt, wie der Plan in die App kommt.</p>
      <p class="neben">${wasDrinIst(da)}. ${nichtDabei('Code', code.ohne)}</p>${beenden}`;
  } else if (links) {
    inhalt = `<p role="alert">${links.link ? 'Der Plan ist zu groß für einen gut lesbaren QR-Code. Nimm „Kopieren“ oder „Link teilen“.' : ZU_GROSS}</p>${links.link ? beenden : ''}`;
  } else inhalt = '<div class="karte qrkarte"><div class="qrbild"></div></div>';
  return { titel: code || !links ? 'Mit dem anderen Gerät scannen' : 'Zu groß für einen QR-Code', inhalt,
    fuss: `${laeuftHier(da) && (!links || links.link) ? beendenKnopf : ''}<div class="knopfpaar">${kopierKnopf('planKopieren')}${umriss('planTeilen', 'Link teilen', 'teilen')}</div>` };
}

/** `fehler`: warum das Einfügen eben nicht ging; `kamera`: warum das Scannen nicht ging; `text`: was im Feld steht. */
export const einfuegenSeite = ({ fehler, kamera, text = '' }) => `<p>Auf dem anderen Gerät „Kopieren“ tippen, dann hier:</p>
    <button type="button" class="umriss haupt" data-aktion="planEinfuegen">Aus der Zwischenablage einfügen</button>
    ${fehler ? `<p role="alert">${fehler}</p>` : ''}
    <p>Oder dort „QR-Code“ tippen und ihn hier scannen:</p>
    ${umriss('planScannen', 'QR-Code scannen', 'qrcode')}
    ${kamera ? `<p role="alert">${kamera}</p>` : ''}
    <label class="linkfeld"><b>Oder den Link hier einsetzen</b>
      <textarea rows="3" data-eingabe="planLink" placeholder="${esc(document.baseURI.split('#')[0])}…" autocomplete="off" autocapitalize="off" spellcheck="false">${esc(text)}</textarea></label>
    ${umriss('planPruefen', 'Prüfen')}
    <p class="neben">Ersetzt wird noch nichts: Zuerst siehst du beide Stände untereinander.</p>`;

/** Warum ein Link nicht geht: { titel, text, neuLaden }. */
export const ABGELEHNT = {
  unlesbar: { titel: 'Link nicht lesbar', text: 'Dieser Link ist nicht lesbar. Es wurde nichts geändert.' },
  neuer: { titel: 'Der Plan ist neuer als die App', text: 'Das andere Gerät hat eine neuere Fassung der App. Erst hier neu laden. Es wurde nichts geändert.', neuLaden: true },
  zuAlt: { titel: 'Link nicht lesbar', text: 'Dieses Gerät kann den Link nicht öffnen, dafür ist sein System zu alt. Nimm dort „Sicherung speichern“ und lade hier die Datei. Es wurde nichts geändert.' }
};

export const KOPIE = 'Der bisherige Stand bleibt als Kopie liegen; danach geht auch „Rückgängig“.';

// ---------- Handeln ----------

/** Link lesen; ändert nichts. */
export const liesLink = (paket) => liesPaket(paket, entpacke);

const ABSAGE = {
  geaendert: 'Seit dem Übernehmen wurde etwas geändert. Rückgängig geht nicht mehr.',
  voll: 'Der Speicher dieses Geräts ist voll. Rückgängig ging nicht, der übernommene Plan bleibt.'
};

/**
 * Den gelesenen Plan übernehmen. `verlasse` schließt Blatt oder Seite, bevor die Meldung mit „Rückgängig" erscheint. Liefert
 * 'geladen', 'voll' (nichts geändert, ist gesagt) oder 'unlesbar'.
 */
export function uebernimmPlan(gelesen, verlasse) {
  schaueNach(); // „wird ersetzt" gilt dem Stand, den ein anderes Fenster zuletzt gespeichert hat
  const { art, rueckgaengig } = uebernimm(gelesen);
  if (art === 'voll') hinweis('Der Speicher dieses Geräts ist voll. Es wurde nichts geändert.');
  if (art !== 'geladen') return art;
  bitteUmDauerspeicher();
  ladeGeplanteFotos();
  // Beides in einer Meldung: Eine zweite nähme „Rückgängig" weg. Vor dem Zeichnen fragen, sonst steht sie schon da.
  const text = ['Plan übernommen.', kochstandMeldung()].filter(Boolean).join(' ');
  verlasse();
  mitRueckgaengig(text, () => {
    const absage = ABSAGE[rueckgaengig()];
    if (absage) hinweis(absage);
  });
  return art;
}

async function gib(weg) {
  const blatt = offenesBlatt();
  if (mussNeuPacken(blatt.links, blatt.linksVon, standNr())) haltLinksFrisch(); // etwa nach einer Pause der App
  const da = !mussNeuPacken(blatt.links, blatt.linksVon, standNr());
  const { link } = da ? blatt.links : await blatt.packt;
  if (!link) { hinweis(ZU_GROSS); return false; }
  const wort = await weg(link.url);
  if (!wort || offenesBlatt() !== blatt) return false;
  Object.assign(blatt, { heraus: wort, ohne: link.ohne });
  if (blatt.seite === 'qr') hinweis(`${wort}.`); else sage(`${wort}.`);
  return true;
}
const TEILEN = { geteilt: 'Geteilt', kopiert: 'Kopiert' };

/** Einen eingefügten Text prüfen und zeigen, was darin ist oder warum es nicht geht. */
async function pruefe(text, leer) {
  const blatt = offenesBlatt();
  const paket = paketAus(text);
  blatt.kamera = '';
  if (!paket) { blatt.fehler = leer; return true; }
  const gelesen = await liesLink(paket);
  if (offenesBlatt() !== blatt) return false;
  Object.assign(blatt, { gelesen, paket, fehler: '', seite: gelesen.art === 'gut' ? 'uebernehmen' : 'abgelehnt' });
  return true;
}

export const uebergabeAktionen = {
  planKopieren: () => gib(async (url) => (await kopiere(url) ? 'Kopiert' : null)),
  planTeilen: () => gib(async (url) => TEILEN[await teileLink('Mein Plan', url, { still: true })]),
  planCode: () => { Object.assign(offenesBlatt(), { seite: 'qr', code: null, packt: null }); return true; }, // frisch packen
  hierBeenden: () => {
    const { text, rueckgaengig } = beendeAlles();
    offenesBlatt().heraus = null;
    mitRueckgaengig(text, rueckgaengig);
    return true;
  },
  planEinfuegen: async () => {
    const text = await ausZwischenablage();
    return pruefe(text, text == null ? 'Das Einfügen ging hier nicht. Setze den Link unten ein.' : 'In der Zwischenablage ist kein Link mit einem Plan.');
  },
  planPruefen: () => pruefe(offenesBlatt().text, 'Das ist kein Link mit einem Plan.'),
  /** Der gelesene Code geht denselben Weg wie ein eingefügter Link; gelesen wird außerhalb einer Aktion, deshalb selbst zeichnen. */
  planScannen: () => {
    oeffneScan(offenesBlatt(), async (text) => { if (await pruefe(text, 'Das ist kein Code mit einem Plan.')) neuZeichnen(); });
    return true;
  },
  scanZurueck: () => { schliesseScan(offenesBlatt()); return true; },
  /** Auf der Seite des Links bleibt das Paket über das Neuladen erhalten, im Blatt nicht. */
  planNeuLaden: () => {
    const { paket } = offenesBlatt();
    schliesseBlatt(() => { gehe(adresse.uebernahme(paket)); ladeNeu(); });
    return false;
  },
  planUebernehmen: () => {
    const blatt = offenesBlatt();
    const art = uebernimmPlan(blatt.gelesen, schliesseBlatt);
    if (art === 'unlesbar') Object.assign(blatt, { seite: 'abgelehnt', gelesen: { art } });
    return true;
  }
};
export const uebergabeEingaben = { planLink: (feld) => { const blatt = offenesBlatt(); if (blatt) blatt.text = feld.value; } };
