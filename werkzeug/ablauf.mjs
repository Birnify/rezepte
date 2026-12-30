// Spielt ein Rezept in der Kochfolge der App durch und schreibt den Ablauf mit Uhrzeiten: nach Plan und mit Störungen.
// node werkzeug/ablauf.mjs <rezept> [--kurz]     --kurz: nur der Plan und „Selbst ansehen"
import { readFileSync } from 'node:fs';

const wurzel = new URL('../', import.meta.url);
await import(new URL('app/test/umgebung.mjs', wurzel));
globalThis.document ??= { addEventListener() {}, querySelector: () => null, getElementById: () => null };
const { daten } = await import(new URL('app/js/modell/rezepte.js', wurzel));
const { z } = await import(new URL('app/js/modell/stand.js', wurzel));
const f = await import(new URL('app/js/modell/kochfolge.js', wurzel));

const [id, schalter] = process.argv.slice(2);
if (!id) {
  console.error('Aufruf: node werkzeug/ablauf.mjs <rezept> [--kurz]');
  process.exit(1);
}
const r = JSON.parse(readFileSync(new URL(`rezepte/${id}.json`, wurzel), 'utf8'));
daten.rezepte = [r];
const teile = r.bausteine;
const START = 1e12;
const MIN = 60000;
/** Ab so vielen Minuten steht eine Pause unter „Selbst ansehen". */
const LEERLAUF = 5;
/** So viele Minuten darf Garendes nach Ablauf seines Timers auf die nächste Karte warten. */
const ZU_SPAET = 3;

const kurz = (key) => key.split('/').slice(1).join('/');
const uhr = (um) => {
  const min = Math.round((um - START) / MIN);
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
};

/**
 * Einmal kochen. `tempo`: so lange brauchen Handgriffe gegenüber der Schätzung; `frueh`: Warteschritt → nach so vielen Minuten schon fertig;
 * `spaet`: Schritt → so oft vorher „5 Min. länger"; `stoerung`: Schritt → Minuten Unterbrechung danach.
 */
function koche({ tempo = 1, frueh = {}, spaet = {}, stoerung = {}, knapp = false } = {}) {
  const offen = { ...spaet };
  z.kochen = {};
  z.timer = [];
  z.erledigt = {};
  delete z.ofen;
  const zeilen = [];
  const folge = [];
  const pausen = [];
  const beginn = {};
  const beendet = new Set();
  const um = {};
  let jetzt = START;
  const vorzeitig = (t) => {
    const s = kurz(t.id);
    return frueh[s] && beginn[s] != null && !beendet.has(s) && t.ende > jetzt ? beginn[s] + frueh[s] * MIN : Infinity;
  };
  const fertig = () => ({ zeilen: [...zeilen, `${uhr(jetzt)}  FERTIG`], folge, pausen, um, ende: jetzt });
  f.beginneFolge(r, teile, jetzt);
  for (let i = 0; i < 1000; i++) {
    const frueher = z.timer.find((t) => vorzeitig(t) <= jetzt);
    if (frueher) {
      beendet.add(kurz(frueher.id));
      zeilen.push(`${uhr(jetzt)}  >> „Schon fertig" bei ${kurz(frueher.id)}, ${Math.round((frueher.ende - jetzt) / MIN)} Min. zu früh`);
      f.schonFertig(r, teile, frueher.id, jetzt);
      continue;
    }
    const bild = f.kochBild(r, teile, jetzt);
    if (bild.pause) {
      if (f.weiter(r, teile, jetzt)) continue;
      const bis = Math.min(bild.pause.weiterUm, ...z.timer.map((t) => Math.max(jetzt + 1, vorzeitig(t))));
      zeilen.push(`${uhr(jetzt)}  -- Pause bis ${uhr(bis)}`);
      pausen.push({ von: jetzt, min: Math.round((bis - jetzt) / MIN) });
      jetzt = bis;
      continue;
    }
    const { schritt } = bild.karte;
    const s = kurz(schritt.key);
    if (bild.karte.nachsehen) {
      // Endet das Rezept mit einer Wartezeit, ist nach ihr Schluss.
      if (bild.haupt.art === 'fertig') return fertig();
      jetzt += MIN / 2;
      if (!f.weiter(r, teile, jetzt)) break;
      continue;
    }
    if (offen[s] > 0 && bild.neben.some((n) => n.art === 'laenger')) {
      offen[s] -= 1;
      zeilen.push(`${uhr(jetzt)}  >> „5 Min. länger" vor ${s}`);
      f.laenger(r, teile, jetzt);
      continue;
    }
    folge.push(s);
    um[s] = jetzt;
    const wartet = schritt.frei ? ` [${schritt.timer} Min., Hände frei]` : schritt.timer ? ` [${schritt.timer} Min. dabei]` : '';
    zeilen.push(`${uhr(jetzt)}  ${s}${knapp ? '' : ` ${bild.karte.satz.replaceAll('**', '')}`}${wartet}`);
    if (!schritt.frei) jetzt += MIN * f.schrittMinuten(schritt) * tempo;
    if (bild.haupt.art === 'fertig') return fertig();
    jetzt += (stoerung[s] ?? 0) * MIN;
    f.weiter(r, teile, jetzt);
    if (schritt.frei) beginn[s] = jetzt;
  }
  throw new Error(`${id}: Der Ablauf kommt nicht zum Ende.\n${zeilen.slice(-5).join('\n')}`);
}

const schritte = teile.flatMap((b) => b.schritte.map((s, i) => ({ b, s, id: `${b.id}/${s.id}`, danach: b.schritte.slice(i + 1) })));
const zeige = (titel, x) => console.log(`\n## ${titel}\n${x.zeilen.join('\n')}`);

console.log(`# ${r.titel} (${r.id}), ${r.portionen} Portionen`);
for (const b of teile) {
  console.log(`Teil ${b.id} „${b.name}"${b.braucht?.length ? `, braucht ${b.braucht.join(', ')}` : ''}, ${b.vorab.text}${b.vorab.lagerung ? `, Aufbewahren (steht auf der letzten Karte): ${b.vorab.lagerung}, ${b.vorab.hinweis ?? ''}` : ''}`);
  for (const s of b.schritte) {
    const zusatz = [s.waehrend && `während ${s.waehrend}`, s.direkt != null && `direkt: ${s.direkt}`, s.hinweis && `Hinweis: ${s.hinweis}`, s.fertig && `Fertig, wenn ${s.fertig}`, s.dabei && `Dabei: ${s.dabei}`];
    if (zusatz.some(Boolean)) console.log(`   ${s.id} ${zusatz.filter(Boolean).join(' | ')}`);
  }
}

const plan = koche();
zeige('Alles nach Plan', plan);

// Kein Urteil, nur Stellen zum Nachdenken: Ob es ein Mangel ist, sieht man am Ablauf.
const pausen = plan.pausen.filter((p) => p.min >= LEERLAUF).map((p) => `${uhr(p.von)} (${p.min} Min.)`);
const ansehen = pausen.length ? [`Pausen: ${pausen.join(', ')}. Kommt danach etwas, das schon hier ginge (schneiden, vorheizen, Wasser aufkochen)?`] : [];
for (const { b, s, id: key, danach } of schritte) {
  const naechster = danach.find((x) => x.waehrend !== key);
  if (!s.frei || !naechster || !(s.geraet || /\*\*Stufe/.test(s.text)) || /vorheizen|aufkochen/i.test(s.text)) continue;
  const spaet = Math.round((plan.um[`${b.id}/${naechster.id}`] - plan.um[key]) / MIN - s.timer);
  if (spaet >= ZU_SPAET) ansehen.push(`${key}: ist nach ${s.timer} Min. fertig, die nächste Karte (${naechster.id}) kommt erst ${spaet} Min. später. Gart es weiter?`);
}
const HITZE = /\*\*Stufe|Pfanne|Topf|Grill|Ofen|Backofen/;
const AUS = /ausschalten|ausgeschaltet|(Platte|Herd|Ofen|Brenner|Gas)[^.]* aus\b|vom (Herd|Feld|Kochfeld)|abdrehen/i;
for (const b of teile) {
  const text = (s) => `${s.text} ${s.hinweis ?? ''}`;
  const heiss = b.schritte.findLastIndex((s) => HITZE.test(s.text));
  if (heiss >= 0 && !b.schritte.slice(heiss).some((s) => AUS.test(text(s)))) ansehen.push(`Teil ${b.id}: Nach ${b.schritte[heiss].id} sagt keine Karte, dass Platte oder Ofen aus soll.`);
}
for (const { s, id: key } of schritte) {
  if (s.timer) {
    if (s.frei && /(lassen|ruhen|kühlen|quellen|ziehen|garen|kochen|backen),? (und |dann )/.test(s.text.replaceAll('**', ''))) ansehen.push(`${key}: Warten und Handgriff auf einer Karte? „${s.text.replaceAll('**', '')}"`);
  } else if (/langsam|auslassen|aufkochen|köcheln|einkochen|abkühlen|auskühlen|kochende[mns]? Wasser/.test(s.text)) ansehen.push(`${key}: Dauert das, ohne dass ein Timer läuft? „${s.text.replaceAll('**', '')}"`);
}
console.log(`\n## Selbst ansehen\n${ansehen.map((x) => `- ${x}`).join('\n') || '- nichts'}`);
if (schalter === '--kurz') process.exit(0);

const warten = schritte.filter(({ s }) => s.frei);
const faelle = [['Koch braucht doppelt so lange', { tempo: 2 }], ['Koch ist schnell', { tempo: 0.5 }]];
if (warten.length) faelle.push(['Alle Wartezeiten nach 60 % fertig', { frueh: Object.fromEntries(warten.map((x) => [x.id, x.s.timer * 0.6])) }]);
for (const x of warten.filter(({ s }) => s.geraet || s.timer <= 30).slice(0, 2)) faelle.push([`Nur ${x.id} schon nach der Hälfte fertig`, { frueh: { [x.id]: x.s.timer / 2 } }]);
// „Noch nicht fertig" steht auf der Karte nach der Wartezeit: der erste Schritt, der nicht in ihr liegt.
const lang = warten.map((x) => ({ ...x, nach: x.danach.find((s) => s.waehrend !== x.id) })).filter((x) => x.nach).sort((a, b) => b.s.timer - a.s.timer)[0];
if (lang) faelle.push([`${lang.id} braucht 15 Min. länger`, { spaet: { [`${lang.b.id}/${lang.nach.id}`]: 3 } }]);
const mitte = plan.folge[Math.floor(plan.folge.length / 3)];
faelle.push([`20 Min. Störung nach ${mitte}`, { stoerung: { [mitte]: 20 } }]);
for (const [titel, fall] of faelle) {
  const x = koche({ ...fall, knapp: true });
  if (x.folge.join() === plan.folge.join()) console.log(`\n## ${titel}: gleiche Reihenfolge, fertig ${uhr(x.ende)}`);
  else zeige(titel, x);
}
