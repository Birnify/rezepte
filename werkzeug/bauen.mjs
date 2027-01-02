// Erzeugt dist/ aus app/, bilder/, rezepte/ und daten/. Ohne Pakete.
// Aufruf: node werkzeug/bauen.mjs   (Basis-URL über SEITE_URL änderbar)
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { WURZEL, pruefeAlles, melde } from './pruefen.mjs';
import { ohneKlammern } from './klammern.mjs';
import { schreibeFassung } from './fassung.mjs';

const SEITE_URL = (process.env.SEITE_URL || 'https://birnify.github.io/rezepte/').replace(/\/*$/, '/');

const html = (text) => String(text)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const { rezeptZeiten } = await import('../app/js/modell/tagesrechnung.js');
const { dauer, portionenText: portionenWort } = await import('../app/js/helfer.js');
const { timerBis } = await import('../app/js/modell/schrittangaben.js');
const { gekaufteZutaten } = await import('../app/js/modell/einkauf.js');
const { beuge, beugeName } = await import('../app/js/modell/beugung.js');

const ohneMarken = (text) => ohneKlammern(text).replaceAll('**', '');
const zahl = (n) => String(n).replace('.', ',');
/** Was Bring als Zutat liest; gebeugt wie in der App. */
const zutatZeile = (z) => [z.menge === null ? null : zahl(z.menge), z.menge === null ? null : beuge(z.einheit || '', z.menge), beugeName(z.name, z.menge, z.einheit)]
  .filter(Boolean).join(' ');

/** Zeile unter dem Namen in der Vorschaukarte eines Chats. */
const vorschauText = (r) => [r.untertitel, portionenWort(r.portionen), r.zeiten?.arbeit ? `${dauer(r.zeiten.arbeit)} Arbeit` : null]
  .filter(Boolean).join(' · ');

/** Für Bring genau, denn danach rechnet es um (js/dienste/bring.js). */
const portionenText = (r) => `${r.portionen} ${r.portionen === 1 ? 'Portion' : 'Portionen'}`;

function rezeptSeite(r) {
  const zutaten = r.bausteine.flatMap((b) => gekaufteZutaten(b).map(zutatZeile));
  const schritte = r.bausteine.flatMap((b) => b.schritte.map((s) => ohneMarken(s.text)));
  const bild = r.bild ? new URL(r.bild, SEITE_URL).href : null;
  const name = r.kurztitel || r.titel;
  const seite = new URL(`r/${encodeURIComponent(r.id)}/`, SEITE_URL).href;
  const vorschau = [
    ['og:type', 'article'], ['og:site_name', 'Rezepte'], ['og:locale', 'de_DE'],
    ['og:title', name], ['og:description', vorschauText(r)], ['og:url', seite],
    ...(bild ? [['og:image', bild], ['og:image:alt', name]] : []),
  ].map(([k, v]) => `<meta property="${k}" content="${html(v)}">`).join('\n');
  // Wer den Link öffnet, landet in der App; Vorschaudienste führen kein Skript aus und lesen die Angaben oben.
  const weiter = `(function(){var t=new URLSearchParams(location.search).get('teil');`
    + `location.replace('../../#/rezept/${encodeURIComponent(r.id)}'+(t?'/'+encodeURIComponent(t):''));})();`;
  const daten = {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: r.titel,
    ...(bild && { image: [bild] }),
    recipeCategory: r.kategorie,
    recipeYield: portionenText(r),
    recipeIngredient: zutaten,
    recipeInstructions: schritte.map((text) => ({ '@type': 'HowToStep', text })),
  };
  // „<" maskieren, damit kein Text das script-Element schließen kann.
  const jsonLd = JSON.stringify(daten, null, 2).replaceAll('<', '\\u003c');

  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${html(name)}</title>
<meta name="description" content="${html(vorschauText(r))}">
${vorschau}
<meta name="twitter:card" content="${bild ? 'summary_large_image' : 'summary'}">
<script>${weiter}</script>
<style>body{font-family:system-ui,Inter,sans-serif;max-width:40rem;margin:0 auto;padding:20px;line-height:1.5;color:#111}img{max-width:100%;border-radius:20px}</style>
<script type="application/ld+json">
${jsonLd}
</script>
</head>
<body>
<p><a href="../../#/rezept/${r.id}">In der App öffnen</a></p>
<h1>${html(r.titel)}</h1>
${r.bild ? `<img src="../../${html(r.bild)}" alt="">\n` : ''}<p>${portionenWort(r.portionen)}</p>
<h2>Zutaten</h2>
<ul>
${zutaten.map((z) => `<li>${html(z)}</li>`).join('\n')}
</ul>
<h2>Zubereitung</h2>
<ol>
${schritte.map((s) => `<li>${html(s)}</li>`).join('\n')}
</ol>
</body>
</html>
`;
}

const ergebnis = pruefeAlles();
melde(ergebnis);
if (ergebnis.fehler.length) {
  console.error('Bau abgebrochen.');
  process.exit(1);
}

const dist = join(WURZEL, 'dist');
// maxRetries: OneDrive sperrt frisch geschriebene Dateien manchmal kurz.
rmSync(dist, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
mkdirSync(dist, { recursive: true });

for (const ordner of ['app', 'bilder']) {
  const quelle = join(WURZEL, ordner);
  if (existsSync(quelle)) cpSync(quelle, ordner === 'app' ? dist : join(dist, ordner), { recursive: true, filter: (q) => !/[\\/]app[\\/](test([\\/]|$)|ARCHITEKTUR\.md$)|[\\/]klein[\\/]farben\.json$/.test(q) });
  else console.warn(`Hinweis: ${ordner}/ fehlt, wird übersprungen.`);
}

const aktive = ergebnis.rezepte.filter((r) => r.status === 'aktiv');
/** Zu jedem Foto seine mittlere Farbe; sie sagt der App auch, dass es ein Vorschaubild gibt. */
const mitFarbe = (x) => (ergebnis.bildfarben[x.bild] ? { ...x, bildfarbe: ergebnis.bildfarben[x.bild] } : x);
/** `timerBis`: das obere Ende einer Zeitspanne im Satz, auf deren unteres der Timer gestellt ist. */
const mitSpanne = (s) => { const bis = timerBis(s); return bis ? { ...s, timerBis: bis } : s; };
writeFileSync(join(dist, 'daten.json'), JSON.stringify({
  stand: new Date().toISOString(),
  rezepte: aktive.map((r) => ({ ...mitFarbe(r), zeiten: rezeptZeiten(r), ...(r.sachen && { sachen: r.sachen.map(mitFarbe) }), bausteine: r.bausteine.map((b) => ({ ...mitFarbe(b), schritte: b.schritte.map(mitSpanne) })) })),
  vorrat: ergebnis.vorrat,
  schrittnummern: ergebnis.schrittnummern,
  umrechnung: ergebnis.umrechnung,
  abteilungen: ergebnis.abteilungen,
  alteNamen: ergebnis.alteNamen,
}));

for (const r of aktive) {
  mkdirSync(join(dist, 'r', r.id), { recursive: true });
  writeFileSync(join(dist, 'r', r.id, 'index.html'), rezeptSeite(r));
}

// Die 404-Seite erscheint unter beliebigen Adressen und braucht den Ort der App.
const seite404 = join(dist, '404.html');
writeFileSync(seite404, readFileSync(seite404, 'utf8').replace(/<base href="[^"]*">/, `<base href="${html(new URL(SEITE_URL).pathname)}">`));

// Zuletzt: Die Kennung rechnet mit den fertigen Dateien.
const fassung = schreibeFassung(dist);

console.log(`Gebaut: dist/ mit ${aktive.length} Rezepten (Basis ${SEITE_URL}), Fassung ${fassung}.`);
