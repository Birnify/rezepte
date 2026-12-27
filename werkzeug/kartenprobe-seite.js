// Läuft in der gebauten App (aufgerufen von kartenprobe.py): zeichnet jeden Schritt aller Rezepte in jedem Fall mit der
// echten Telefon-Ansicht und misst sie. Die Module der App werden dafür geladen; in der App selbst gibt es keinen Schalter.
async ({ faelle, nur }) => {
  const lade = (pfad) => import(new URL(pfad, document.baseURI).href);
  const [{ daten }, { z }, { leererVorgang }, { kochSchritte }, { kochBild }, { timerZeile, ruecknahmeText }, { tonZeile }, { kochTelefon }, { zeigeRest }, { passeSchriftAn }, { vergissKarte }, { fertigZeile, lagerZeile }, { angepasst, belegtWarnung }] = await Promise.all([
    'js/modell/rezepte.js', 'js/modell/stand.js', 'js/modell/vorgang.js', 'js/modell/kochen.js', 'js/modell/kochfolge.js', 'js/modell/kochfuss.js', 'js/modell/unterezeile.js',
    'js/ansichten/teile/kochtelefon.js', 'js/ansichten/teile/kochteile.js', 'js/ansichten/teile/kochanzeige.js', 'js/ansichten/teile/lesestand.js',
    'js/modell/schrittangaben.js', 'js/modell/ofen.js'
  ].map(lade));
  // Die App hängt sich erst an die Seite, wenn die Rezepte da sind; vorher gäbe es nichts zu messen.
  while (!daten.rezepte?.length || !document.querySelector('#ansicht h1')) await new Promise((r) => { setTimeout(r, 50); });
  const ansicht = document.getElementById('ansicht');
  document.body.dataset.ansicht = 'vollbild';
  const kreuz = '<a class="rund" href="#/" aria-label="Schließen"></a>';
  const fremd = { name: 'Geschmorte Bäckchen', farbe: '#E07B2E' };
  const timer = (n, zeit, abgelaufen) => ({ id: `probe/${n}/s01`, b: fremd, name: fremd.name, zeit, zustand: 'gart', abgelaufen, tonAus: abgelaufen });

  /** Alle Schritte als `kochBild`, so wie sie beim Kochen aller Teile in der Reihenfolge des Rezepts dastehen. */
  function* schritte() {
    for (const roh of daten.rezepte) {
      if (nur && !roh.id.includes(nur)) continue;
      // Ohne Fotos: Der Kreis mit Buchstaben ist gleich groß und muss nicht laden.
      const r = { ...roh, bausteine: roh.bausteine.map((b) => ({ ...b, bild: null })) };
      const bausteine = r.bausteine.filter((b) => b.schritte.length);
      const alle = kochSchritte(r, bausteine);
      z.timer = [];
      for (const [i, s] of alle.entries()) {
        const id = `${r.id}~probe`;
        z.kochen = { [id]: { ...leererVorgang(r, bausteine), fertig: alle.slice(0, i).map((x) => x.key), jetzt: s.key, vorher: s.teil } };
        const davor = alle[i - 1]?.teil === s.teil ? alle[i - 1] : null;
        const letzter = alle[i + 1]?.teil !== s.teil;
        yield { r, s, davor, letzter, bild: kochBild(r, bausteine) };
      }
    }
  }

  // Der echte Wortlaut der Ton-Zeile, einmal mit laufendem und einmal mit abgelaufenem Timer.
  const tonFuer = (r, ende) => {
    z.timer = [{ id: `${r.id}/${r.bausteine[0].id}/s01`, vorgang: null, ende, dauer: 1 }];
    const zeile = tonZeile(true);
    z.timer = [];
    return zeile;
  };
  const tonzeilen = { aus: tonFuer(daten.rezepte[0], Date.now() + 3600000), um: tonFuer(daten.rezepte[0], 1) };

  /** Wie die Karte eines Ofen-Schritts aussieht, wenn etwas viel Heißeres im Ofen ist oder war; andere Schritte bleiben. */
  function amOfen(r, s, karte) {
    if (!s.geraet) return {};
    const neu = angepasst(s, 'kuehlt');
    return {
      satz: neu.text === s.text ? karte.satz : neu.text, warnung: belegtWarnung(s, { b: fremd, grad: 220, art: 'Grill' }),
      hinweise: neu === s ? karte.hinweise : [karte.schritt.hinweis, neu.lage, fertigZeile(r, s.b, neu)].filter(Boolean)
    };
  }

  /** Die echte Pause, während die Wartezeit dieses Schritts läuft; null, wenn er keine hat. Gekocht wird nur sein Teil. */
  function pauseNach({ r, s }) {
    if (!s.timer || s.frei !== true) return null;
    const id = `${r.id}~probe`;
    const davor = kochSchritte(r, [s.b]);
    const fertig = davor.slice(0, davor.findIndex((x) => x.key === s.key) + 1).map((x) => x.key);
    z.kochen = { [id]: { ...leererVorgang(r, [s.b]), fertig, jetzt: 'pause', vorher: s.teil } };
    z.timer = [{ id: s.key, vorgang: id, ende: Date.now() + s.timer * 60000, dauer: s.timer }];
    const bild = kochBild(r, [s.b]);
    z.timer = [];
    if (!bild.pause?.laeuft.length) throw new Error(`Keine Pause: ${s.key}`);
    return bild;
  }

  /** `fall`: { zeile, viele, ton, aktion, voll, rueckgaengig, knopf, nachher, ofen, portionen, gericht, gang, pause }; siehe kartenprobe.mjs. */
  function stelle({ r, s, davor, letzter, bild }, fall) {
    const { karte } = bild;
    // Die Lagerzeile steht auch da, wo sie beim Kochen aller Teile entfiele oder erst beim Nachsehen käme.
    const lager = letzter ? [lagerZeile(s.b)].filter((x) => x && !karte.hinweise.includes(x)) : [];
    const zeichen = davor?.timer && davor.frei ? [fertigZeile(r, s.b, davor)].filter(Boolean) : [];
    const leisten = Array.from({ length: fall.viele || 0 }, (_, n) => timer(n, '+12:49', true));
    const kapseln = fall.zeile ? [timer(8, '1:12 Std.', false), timer(9, '1:20 Std.', false)] : [];
    const titel = `Wieder ${s.b.name}`;
    if (fall.pause) {
      const p = pauseNach({ r, s });
      return p && { ...p, ton: null, leisten, kapseln, timerZeile: timerZeile(leisten, kapseln) };
    }
    // „Rückgängig" steht im Wechselblock und sagt, was es zurücknimmt.
    const zurueck = fall.rueckgaengig && ruecknahmeText({ art: 'laenger', name: fremd.name, zustand: 'gart', minuten: 5 });
    // Die Karte zwischen zwei Gängen, mit jedem Gericht einmal als nächstem.
    if (fall.gang) {
      return {
        ...bild, art: 'gang', ton: null, leisten, kapseln, timerZeile: timerZeile(leisten, kapseln), neben: [],
        karte: {
          ...karte, b: { ...s.b, name: 'Vorspeise' }, satz: 'Vorspeise servieren.', warnung: null, wecker: null, zutaten: [], hinweise: [],
          wechsel: { art: 'gang', b: s.b, titel: `Danach ${r.kurztitel || r.titel}`, grund: 'Hauptgang gegen 19:30' }
        }
      };
    }
    return {
      ...bild,
      gericht: fall.gericht ? r.kurztitel || r.titel : null,
      ton: tonzeilen[fall.ton] ?? null,
      leisten, kapseln, timerZeile: timerZeile(leisten, kapseln),
      neben: [...(fall.aktion ? [{ art: 'laenger', text: 'Noch nicht fertig · 5 Min. länger' }] : []), ...(fall.knopf ? bild.neben : [])],
      karte: {
        ...karte,
        wechsel: fall.voll ? { art: 'rueckkehr', grund: 'Der Timer ist abgelaufen.', ...zurueck, titel } : null,
        hinweise: fall.voll ? [...zeichen, ...karte.hinweise, ...lager] : karte.hinweise,
        ...(fall.ofen && amOfen(r, s, karte))
      }
    };
  }

  /** Was an der gezeichneten Karte nicht stimmt; die Regeln gelten in jedem Fenster. */
  function maengel(koch, karte, fuss, seite, gesehen) {
    const satz = document.getElementById('satz');
    const raus = [];
    const ueber = karte.scrollHeight - karte.clientHeight;
    if (ueber > 1 && !seite && !(karte.classList.contains('rollt') && (gesehen || koch.classList.contains('ungelesen')))) raus.push(`${ueber} px abgeschnitten`);
    if (karte.clientHeight < 60 && koch.classList.contains('ungelesen')) raus.push('„Rest lesen" ohne lesbaren Text');
    const rest = koch.querySelector('.restzeit');
    const gericht = koch.querySelector('.kopfgericht');
    if (gericht?.offsetHeight > 24) raus.push('Gericht im Kopf bricht um');
    if (gericht?.offsetHeight && koch.dataset.stufe !== '0') raus.push('Gericht im Kopf weicht nicht zuerst');
    if (innerWidth >= 300 && rest.offsetHeight > 30) raus.push('Restzeit bricht um');
    const [zahl, titel] = ['.kochportionen', '.schritttitel'].map((x) => koch.querySelector(x));
    if (zahl && !zahl.offsetHeight && !titel?.offsetHeight) raus.push('Portionszahl fehlt');
    const kopfzahl = koch.querySelector('.kochzahl');
    if (kopfzahl.offsetHeight > 56 || kopfzahl.getBoundingClientRect().right > innerWidth) raus.push('Zähler im Kopf zu groß');
    if (satz.scrollWidth > satz.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth) raus.push('zu breit');
    if (fuss.getBoundingClientRect().top < karte.getBoundingClientRect().bottom - 1) raus.push('Fuß über der Karte');
    const zeile = fuss.querySelector('.timerplatz');
    if (zeile && innerWidth >= 300 && !seite && zeile.offsetHeight !== 64) raus.push(`Timerzeile ${zeile.offsetHeight} px hoch`);
    if ([...fuss.querySelectorAll('.fusszeit, .fusswort, .breitknopf, .schrittknopf, .tonzeile')].some((x) => x.scrollWidth > x.clientWidth + 1 && x.clientWidth)) raus.push('Text im Fuß zu breit');
    if (!seite && Math.round(fuss.getBoundingClientRect().bottom) > innerHeight) raus.push('Fuß außerhalb');
    return raus;
  }

  const aus = faelle.map(() => ({ gemessen: 0, stufen: [0, 0, 0, 0, 0, 0], seite: 0, rest: [], maengel: [] }));
  let n = 0;
  const naechstesBild = () => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))); });
  for (const x of schritte()) {
    n += 1;
    for (const [f, fall] of faelle.entries()) {
      vergissKarte(); // jede Karte ist noch ungelesen
      z.portionen = fall.portionen ? { [x.r.id]: fall.portionen } : {};
      const bild = stelle(x, fall);
      if (!bild) continue;
      aus[f].gemessen += 1;
      ansicht.innerHTML = kochTelefon(x.r, bild, kreuz);
      passeSchriftAn();
      // Eine Karte, die schon ganz im Bild war, rollt danach höchstens; „Rest lesen" sperrt sie nicht noch einmal.
      const gesehen = fall.nachher && !ansicht.querySelector('.ungelesen');
      if (fall.nachher) {
        // Wie im Takt: Text und Höhe ändern sich, ohne dass gezeichnet wird; einpassen muss sich die Karte selbst.
        zeigeRest({ minuten: 215, gegen: 'morgen gegen 0:00' });
        document.querySelector('.restzeit').style.marginBottom = '26px';
        await naechstesBild();
      }
      const koch = ansicht.querySelector('.kochmodus');
      const karte = document.getElementById('kochkarte');
      const e = aus[f];
      const wo = `${x.r.id} / ${x.s.b.name} / ${x.s.b.schritte.findIndex((y) => y.id === x.s.id) + 1}`;
      const seite = koch.classList.contains('seitig');
      if (seite) e.seite += 1;
      else if (karte.classList.contains('rollt')) e.rest.push({ wo, ueber: karte.scrollHeight - karte.clientHeight });
      else e.stufen[koch.dataset.stufe] += 1;
      const schlecht = maengel(koch, karte, koch.querySelector('.kochfuss'), seite, gesehen);
      if (schlecht.length) e.maengel.push(`${wo}: ${schlecht.join(', ')}`);
    }
  }
  if (!n) throw new Error('Kein Schritt gemessen.');
  return { schritte: n, faelle: aus };
}
