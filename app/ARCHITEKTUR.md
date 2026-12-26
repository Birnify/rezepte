# Aufbau der App

Statische Web-App aus ES-Modulen, ohne Framework und ohne Pakete. `app.js` enthält nur den Start.

## Schichten

```
app.js          Daten laden, Routen, untere Zone und Timer an den Kern hängen, Service Worker
js/routen.js    Adresse → Ansicht und die Liste der Reiter (`bereiche`)
js/adressen.js  alle Adressen bauen und lesen; nur hier steht '#/'
js/helfer.js    Text, Datum, Mengen
js/kern/        zustand (Speicher), router (Verlauf), buehne (zeichnen, Ereignisse), blatt – ohne Fachbegriffe
js/modell/      stand, rezepte, einkauf, plan, tagesplan, einkaufsauftrag, kochen, kochfolge, bereit, abschluss, timer
js/ui/          HTML-Bausteine und Verhalten im Browser ohne Fachlogik; unterzone setzt die Leisten zusammen
js/dienste/     Außenwelt: einkaufsdienste (bring, picnic), teilen, ton
js/ansichten/   je Seite eine Datei: Vorlagen und Aktionen; teile/ für Geteiltes und die Anbindung an die Leisten
test/           node --test app/test/
```

Abhängigkeiten zeigen nur nach unten: `app, routen → ansichten → dienste → ui → modell → kern, adressen, helfer`.

- `modell/` fasst weder Seite noch Fenster noch Browserspeicher an. `ui/` kennt kein Modell, `kern/` nichts darüber.
- Den gespeicherten Stand `z` (`modell/stand.js`) kennt nur `modell/`. Jede Änderung ist eine benannte Funktion dort,
  die selbst speichert. Lesen legt nichts an: `zeichne()` ändert keinen Zustand.
- Fachlogik (auswählen, rechnen, sortieren) steht im Modell und hat einen Test.

## Lebenslauf eines Tipps

1. Ein Element trägt `data-aktion="name"` (oft mit `data-key`).
2. `kern/buehne.js` fängt `click` (bei Kästchen `change`) und sucht: Aktionen für alle Seiten, `ansicht.aktionen`,
   dann die `aktionen` aus dem letzten `zeichne()`. Verdeckt ein Name einen anderen, warnt die Konsole.
3. Die Aktion ruft eine Modellfunktion und liefert `true`, wenn neu gezeichnet werden soll.
4. Beim Zeichnen: `betreten()` (nur bei neuer Seite) → `zeichne()` → `{ html, leiste, blatt, aktionen, danach }`
   → Läufe aus `nachDemZeichnen` (untere Zone, Timer) → Rollstand → `danach()`.

Ein Verweis ändert nur den Hash. Texteingaben (`data-eingabe`, `ansicht.eingaben`) zeichnen nicht neu.
Außerhalb einer Aktion (Wischen, Ziehen, Rückgängig) ruft man `neuZeichnen()`.

## Ansicht

`{ bereich?, vollbild?, takt?, titel(...w), betreten?(...w), zeichne(...w), verlassen?(), aktionen?, eingaben? }`
`bereich` (Text oder Funktion der Werte) wählt den Reiter; ohne bleibt der, aus dem man kommt. `vollbild`: Kochmodus-Layout.
`takt`: neu zeichnen, sobald ein Timer abläuft. Laufende Zeiten zählen ohne Neuzeichnen weiter (siehe Kochfolge). Was beim Betreten festzuhalten ist (Startort des Kochens), steht in `betreten`.

## Untere Zone

Von unten nach oben: **Reiter** (Orte), **Aktionsreihe** (Handlungen), **Kapseln** (Timer, „Weiterkochen").
Die Ansicht beschreibt nur `leiste`: `{ reiter: true, aktionen: [{ text, symbol, href | aktion, haupt }] }`, dazu
`kurz, label, aus, extern, ersetzen, symbolRechts`. Höchstens eine `haupt` (rechts, dunkel),
davor höchstens zwei Nebenaktionen. `ui/unterzone.js` ergänzt Reiter und Kapsel; `app.css` rechnet die Höhe selbst.
Der Kochmodus liefert keine `leiste`: Dort stehen Timer und Knöpfe im Fluss der Seite; dieselben Kapseln baut `aktionsReihe()` aus `ui/leisten.js`.

## Verlauf und Blätter

- Jeder Eintrag trägt Stelle, Vorgänger und Bereich (`router.erfasse`). Zurück-Pfeile und Kreuze sind
  `<a href="Elternseite" data-aktion="herkunft">`: zurück im Verlauf, am Anfang zur Elternseite.
- `<a data-ersetzen>` / `ersetze()` tauscht die Seite ohne neuen Eintrag, `verlasse()` für erledigte Seiten.
- Blätter nur über `kern/blatt.js` und `bogen()`: `oeffneBlatt()` legt einen Eintrag mit gleicher Adresse an,
  Zurück-Wischen schließt; `data-aktion="blattZu"` gilt überall.
- Die Bühne merkt je Eintrag die Rollposition, `ui/rollstand.js` die Wischpositionen innerhalb einer Seite.

## Service Worker

Hülle (HTML, JS, CSS): Ob Netz oder Speicher, wird einmal bei der Navigation entschieden (3 Sekunden) und gilt für alle
Dateien dieser Seite; so mischen sich keine Fassungen. Den Hüllen-Speicher füllt nur die Installation, in einem Zug.
Die Dateiliste und `STAND` (Prüfsumme) schreibt `node werkzeug/sw-liste.mjs`; `bauen.mjs` ruft es auf, ein Test prüft
die Liste. Den Namen `rezepte-huelle-vN` bei Änderungen an `app/` hochzählen. Daten und Bilder: je Anfrage Netz zuerst.

## Rezepte

**Neue Ansicht:** `js/ansichten/name.js`, Eintrag in `routen` (`js/routen.js`: `[ansicht, werte, berichtigt?]` oder
`null`), Adresse in `js/adressen.js`, flüchtigen Zustand in `verlassen` zurücksetzen; dann `sw-liste.mjs`.

**Neuer Reiter:** neue Ansicht (mit `bereich`), in `js/routen.js` Route und Eintrag in `bereiche`
(`{ id, name, symbol, adresse: adresse.seite('name'), zuruecksetzen, marke? }`), Symbol in `js/ui/icons.js`.

**Neue Aktion:** in der Ansicht (oder `ansichten/teile/`) Knopf bzw. Eintrag in `leiste.aktionen` und in `aktionen`;
für alle Seiten `registriereAktion` aus `kern/buehne.js`. Ändert sie Daten: Funktion im Modell mit Test.
Meldung mit Rückgängig: `mitRueckgaengig(text, zuruecknehmen)` aus `ui/hinweis.js`.

**Neuer Einkaufsdienst:** `js/dienste/name.js` (`{ id, name, symbol, art, hinweis?, haupt?, uebergeben }`), Eintrag in
`dienste/einkaufsdienste.js`, Symbol in `ui/icons.js`. Aktionsreihe und Blatt entstehen daraus.

**Neues Feld im Zustand:** Grundwert in `LEER` (`modell/stand.js`); alte Stände bekommen ihn selbst. Ändert sich die
Bedeutung eines alten Felds, einen Schritt an `FORM.schritte` anhängen und in `test/zustand.test.mjs` prüfen.
Lesen und Ändern als Funktionen im passenden Modell.

**Neues Symbol:** Pfad unter einem Namen in `ui/icons.js` (`REITER` oder `AKTIONEN`, nie in beiden); sonst nur den Namen nennen.

## Kochfolge

- `modell/kochfolge.js` legt die Schritte aller gewählten Teile in eine Folge (Konzept `konzept-kochfolge.md`). `kochBild(r, teile, jetzt)`
  beschreibt den ganzen Bildschirm: Karte oder Pause, Hauptknopf, Nebenaktionen, Timer, Balken, Ablauf. Die Ansichten zeigen es nur an;
  Texte und Knopfarten kommen aus dem Modell. Eine neue Knopfart: im Modell `{ art, text }`, in `ansichten/kochen.js` die Funktion dazu.
- Ansehen (Balken, Ablauf, Zurück) ändert nur die Anzeige; erledigt wird allein über den Hauptknopf und „Diesen jetzt machen".
- Regel 5 (nichts beginnen, in das eine Wartezeit hineinliefe) entfällt nur für die Wartezeit, in die das Rezept den Schritt legt (`waehrend`).
- Beginnt ein Teil neu, während aus dem vorigen Kochgang noch ein Timer läuft, bleibt dieser als `uebrig` sichtbar, zählt aber für kein
  Kochen (`loeseUebrige`). Er endet, wenn derselbe Schritt neu startet oder er quittiert und der Kochmodus verlassen ist (`raeumeQuittierte`).
- Wo außerhalb der Karte eine Stelle genannt wird („Weiterkochen", „Wieder zu …"), kommt sie aus `stelleText`, nie aus `i`.
- Ändert sich `kennung`, sperrt `teile/tippsperre.js` Knöpfe 1 s lang, damit kein Doppeltipp die nächste Karte trifft.
- Laufende Zeiten: `[data-rest=Timer-Id]` und `[data-bis=Zeitpunkt]` schreibt `teile/timer.js` alle 500 ms fort.
- `teile/kochtelefon.js` (Telefon), `kochtafel.js` und `kochablage.js` (Tablet), `kochteile.js` (Gemeinsames),
  `kochblatt.js` (Blatt „Zutaten | Ablauf" und „Alle Timer", alle Geräte).
- Bereitstellen: `teileZurWahl` (`modell/bereit.js`) schlägt vor, was heute dran ist und wofür alles Gebrauchte (`braucht`) da ist.
  Ein begonnenes Kochen des Gerichts geht vor (`kochAuswahl`): seine Teile sind vorgewählt, „Los geht's" führt an die Stelle zurück.
  Die Auswahl ist flüchtig; erst „Los geht's" legt den Kochvorgang für diese Teile an.

## Tablet-Modus und Kochmodus

- `ui/lage.js` liest die Lage (`telefon`, `hoch`, `quer`) aus der CSS-Variable `--lage`; die Grenzwerte stehen nur in `app.css`.
- `modell/schrittzutaten.js`: Zutaten eines Schritts aus dem Satz, Mengen im Satz umrechnen. `modell/rangfolge.js`: was bei vollem Bildschirm weicht (`data-weg`: Ablage, `data-eng`: Kopf, Abstände, Knöpfe). Beide rein und getestet.
- `ansichten/teile/kochtafel.js` (Karte mit Satz), `kochablage.js` (Timer, Zutaten des Schritts, „Danach"); `kochen.js` setzt sie je Lage zusammen.
- Teilen: Adresse über `adresse.teilen`, Weitergabe über `dienste/teilen.js`; die Zielseiten `r/<id>/` erzeugt `werkzeug/bauen.mjs`.
