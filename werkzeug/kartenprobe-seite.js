// Läuft in der gebauten App (aufgerufen von kartenprobe.py): zeichnet jeden Schritt aller Rezepte in jedem Fall mit der
// echten Telefon-Ansicht und misst sie. Die Module der App werden dafür geladen; in der App selbst gibt es keinen Schalter.
async ({ faelle, nur }) => {
  const lade = (pfad) => import(new URL(pfad, document.baseURI).href);
  const [{ daten }, { z }, { leererVorgang }, { kochSchritte }, { kochBild }, { kochTelefon }, { passeSchriftAn }, { vergissKarte }] = await Promise.all([
    'js/modell/rezepte.js', 'js/modell/stand.js', 'js/modell/vorgang.js', 'js/modell/kochen.js', 'js/modell/kochfolge.js',
    'js/ansichten/teile/kochtelefon.js', 'js/ansichten/teile/kochanzeige.js', 'js/ansichten/teile/lesestand.js'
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

  /** `fall`: { zeile, viele, aktion, voll, rueckgaengig, knopf }; siehe kartenprobe.mjs. */
  function stelle({ s, davor, letzter, bild }, fall) {
    const { karte } = bild;
    const { lagerung, hinweis } = s.b.vorab || {};
    const lager = letzter && (lagerung || hinweis) ? [`Aufbewahren: ${[lagerung, hinweis].filter(Boolean).join(' · ')}`] : [];
    const zeichen = davor?.timer && davor.frei && davor.hinweis ? [`Vorher prüfen: ${davor.hinweis}`] : [];
    return {
      ...bild,
      leisten: Array.from({ length: fall.viele || 0 }, (_, n) => timer(n, '+12:49', true)),
      kapseln: fall.zeile ? [timer(8, '1:12:00', false), timer(9, '1:20:00', false)] : [],
      neben: fall.aktion ? [{ art: 'laenger', text: 'Noch nicht fertig · 5 Min. länger' }] : [],
      karte: {
        ...karte,
        timer: fall.knopf ? karte.timer : null,
        wechsel: fall.voll ? { art: 'rueckkehr', titel: `Wieder ${s.b.name}`, grund: 'Der Timer ist abgelaufen.' } : null,
        hinweise: fall.voll ? [...zeichen, ...karte.hinweise, ...lager] : karte.hinweise
      }
    };
  }

  /** Was an der gezeichneten Karte nicht stimmt; die Regeln gelten in jedem Fenster. */
  function maengel(koch, karte, fuss, seite) {
    const satz = document.getElementById('satz');
    const raus = [];
    const ueber = karte.scrollHeight - karte.clientHeight;
    if (ueber > 1 && !seite && !koch.classList.contains('ungelesen')) raus.push(`${ueber} px abgeschnitten`);
    if (satz.scrollWidth > satz.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth) raus.push('zu breit');
    if (fuss.getBoundingClientRect().top < karte.getBoundingClientRect().bottom - 1) raus.push('Fuß über der Karte');
    if (!seite && Math.round(fuss.getBoundingClientRect().bottom) > innerHeight) raus.push('Fuß außerhalb');
    return raus;
  }

  const aus = faelle.map(() => ({ stufen: [0, 0, 0, 0, 0, 0], seite: 0, rest: [], maengel: [] }));
  let n = 0;
  for (const x of schritte()) {
    n += 1;
    faelle.forEach((fall, f) => {
      // „Rückgängig" steht im Wechselblock (Nachtrag 24.1) und hält ihn 48 px hoch; gebaut wird es mit Paket 5b.
      ansicht.classList.toggle('probe-rueckgaengig', !!fall.rueckgaengig);
      vergissKarte(); // jede Karte ist noch ungelesen
      ansicht.innerHTML = kochTelefon(x.r, stelle(x, fall), kreuz);
      passeSchriftAn();
      const koch = ansicht.querySelector('.kochmodus');
      const karte = document.getElementById('kochkarte');
      const e = aus[f];
      const wo = `${x.r.id} / ${x.s.b.name} / ${x.s.b.schritte.findIndex((y) => y.id === x.s.id) + 1}`;
      const seite = koch.classList.contains('seitig');
      if (seite) e.seite += 1;
      else if (koch.classList.contains('ungelesen')) e.rest.push({ wo, ueber: karte.scrollHeight - karte.clientHeight });
      else e.stufen[koch.dataset.stufe] += 1;
      const schlecht = maengel(koch, karte, koch.querySelector('.kochfuss'), seite);
      if (schlecht.length) e.maengel.push(`${wo}: ${schlecht.join(', ')}`);
    });
  }
  if (!n) throw new Error('Kein Schritt gemessen.');
  return { schritte: n, faelle: aus };
}
