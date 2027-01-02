# Aufbau der App

Statische Web-App aus ES-Modulen, ohne Framework und ohne Pakete. `app.js` enthält nur den Start.

## Schichten

```
index.html      Seite und Startskript (wacht über den Start, Fehlerseiten)
app.js          Fassung wechseln, Daten laden, Routen, untere Zone, Timer und Stand an den Kern hängen
js/routen.js    Adresse → Ansicht und die Liste der Reiter (`bereiche`)
js/adressen.js  alle Adressen bauen und lesen; nur hier steht '#/'
js/helfer.js    Text, Datum, Mengen
js/kern/        zustand (Speicher), einstieg (Abbrüche fangen), meldung (wie lange eine gilt), router (Verlauf), buehne (zeichnen, Ereignisse), blatt – ohne Fachbegriffe
js/modell/      stand, rezepte, finden, suche (mit oberbegriffe), posten, einkauf, zukaufwahl, gedeckt, laden, bringliste, einkaufsblick, plan, tagesplan, tagesrechnung, verteilen, einkaufsauftrag, menue, menueplan, hauptwahl, endspurt, vorgang, lebenslauf, laufend, laeuftgerade, unterezeile, kochen, schrittzutaten, schrittangaben, sache, klammern, beugung, kochteil, ofen, kochfolge, kochfuss, bereit, abschluss, ganzesrezept, topf, ruecknahme, timer, fassung, umwandlung, sicherung, uebergabe, scannen, pruefung, fotos
js/ui/          HTML-Bausteine und Verhalten im Browser ohne Fachlogik; unterzone setzt die Leisten zusammen
js/dienste/     Außenwelt: einkaufsdienste (bring, picnic), teilen, ton, wach, geraet, fassung, dauerspeicher, datei, packen, qr, kamera, fotos
js/ansichten/   je Seite eine Datei: Vorlagen und Aktionen; teile/ für Geteiltes und die Anbindung an die Leisten
js/fremd/       fremder Code, unverändert, mit Lizenz daneben: jsQR (liest QR-Codes). Kein Modul; nur dienste/kamera.js lädt ihn, und erst bei Bedarf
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
   → Läufe aus `nachDemZeichnen` (untere Zone, Meldung, Zeile und Zeiten) → Rollstand → `danach()`
   → Fokus: nach einem Seitenwechsel auf die `h1` (dazu `document.title`), bei einem neuen Blatt ins Blatt. Unter einem Blatt mit
   `aria-modal` sind `#ansicht` und `.unterzone` `inert`.

Ein Verweis ändert nur den Hash. Texteingaben (`data-eingabe`, `ansicht.eingaben`) zeichnen nicht neu.
Außerhalb einer Aktion (Wischen, Ziehen, Rückgängig) ruft man `neuZeichnen()`.

## Ansicht

`{ bereich?, vollbild?, takt?, titel(...w), betreten?(...w), zeichne(...w), verlassen?(), aktionen?, eingaben? }`
`bereich` (Text oder Funktion der Werte) wählt den Reiter; ohne bleibt der, aus dem man kommt. `vollbild`: Kochmodus-Layout.
`takt`: neu zeichnen, sobald ein Timer abläuft. Laufende Zeiten zählen ohne Neuzeichnen weiter (siehe Kochfolge). Was beim Betreten festzuhalten ist (Startort des Kochens), steht in `betreten`.

## Untere Zone

Von unten nach oben: **Reiter** (Orte), **Aktionsreihe** (Handlungen), **eine Zeile** (Ton, Ablauf oder Kochen).
Die Ansicht beschreibt nur `leiste`: `{ reiter: true, aktionen: [{ text, symbol, href | aktion, haupt }] }`, dazu
`kurz, label, aus, extern, ersetzen, symbolRechts`. Höchstens eine `haupt` (rechts, dunkel),
davor höchstens zwei Nebenaktionen. `ui/unterzone.js` ergänzt die Reiter; `messeZone()` misst die Höhe
nach jedem Zeichnen und schreibt sie als `--zone-h`; `app.css` leitet daraus alle Abstände nach unten ab.
Der Kochmodus liefert keine `leiste`: Dort stehen Timer und Knöpfe im Fluss der Seite; das Telefon baut sie in `teile/kochtelefon.js`, das Tablet in `teile/kochtafel.js`.

- **Die Zeile** (`#zeile`): `untereZeile` (`modell/unterezeile.js`) sagt, welche steht: Ton gesperrt, Timer läutet, sonst „Weiterkochen" und der
  dringendste Timer. `teile/unterezeile.js` zeichnet sie nach jedem Zeichnen und im Takt, auf allen Seiten mit Reitern; ohne Reiter (Bereitstellen)
  und in jedem modalen Blatt nur Ton und Ablauf. Der Kochmodus hat seine eigene im Fuß; die Ton-Zeile
  (`tonZeile`) steht dort an der Stelle der Timerzeile, am Tablet über den abgelaufenen Karten. Rückt eine andere Zeile nach, ruht nur sie 1 s
  (`data-ruht`), nie der Rest von Seite oder Blatt.
- **Kein läutender Timer ohne „Ton aus":** `bogen()` setzt in jedes Blatt `blattlage` mit Plätzen für Ablaufzeile und Meldung.
- **Unbekanntes Rezept** (übernommen von einem Gerät mit neuerer Fassung): Seine Timer und Vorgänge bleiben im Stand und verfallen nie. Der Timer läutet, heißt
  nach der lesbaren Kennung (`timerTeil`) und endet im Blatt „Läuft gerade"; dort lässt sich auch der Vorgang verwerfen. `timerOrt(t).r` kann also fehlen.
- **Blatt „Läuft gerade"** (`teile/laeuftgerade.js`, Inhalt `modell/laeuftgerade.js`) liegt über jeder Seite: `registriereBlatt(art, html)` in der Bühne.
  Ein Timer ohne Kochvorgang führt immer hierher (`springe`).
- **Ton** (`dienste/ton.js`): `tonGesperrt` liest den wirklichen Zustand des Browsers. Nach einem Tipp weicht die Ton-Zeile in jedem Fall, auch wenn der
  Browser den Ton nicht freigibt: „Ton aus" bleibt erreichbar. Als Wiedergabe (`audioSession`) gilt er nur, während es läutet.
- **Läuten** (`teile/timer.js`): ohne Zeitgrenze, in der ersten Minute alle 2 s, danach alle 10 s (`laeutAbstand`); bei der Rückkehr in die App sofort.
  Der Merker `laeuten.endlos` im Stand sagt, dass vor der Umstellung Verstummtes schon still gesetzt ist (`stelleAlteStill`).
- **Wachhalten** (`dienste/wach.js`): `schreibeZeiten` ruft `halteWach(sollWachBleiben(…))` nach jedem Zeichnen und im Takt. Eine Ansicht, bei
  der der Bildschirm an bleiben soll, liefert aus `zeichne()` nur `wach: true` („Im Laden"). Für Timer über 6 Stunden nennt die Karte die Weckzeit (`karte.wecker`, `weckzeit`).
- **Feste Hinweise** (`teile/tonhinweis.js`): graue Zeile beim Bereitstellen und im Blatt „Läuft gerade", „App offen lassen" in der Pause, Weckzeit.
- Unter 500 px Höhe steht die Zone am Seitenende; fest bleibt nur, was läutet. Unter 300 px Breite (200 % Zoom) gibt es eine einzige Kapsel.

## Meldungen

`hinweis(text, { knopf, tun | href, nurHier })` aus `ui/hinweis.js`: eine zur Zeit, am oberen Rand, im modalen Blatt unter dessen Kopf. Keine Zeitgrenze:
Sie geht mit ×, ihrem Knopf, Escape, einem Seitenwechsel oder der nächsten Änderung am Stand (`gilt` in `kern/meldung.js`). Was binnen 1,5 s
folgt, gehört zur selben Handlung, außer es wurde inzwischen etwas angetippt (`beiTipp`). Einen Timer zu quittieren zählt nicht als Änderung:
`speichern({ nebenbei: true })`.
Im Blatt steht die Meldung im Fluss (`.blattlage [data-meldung]`) und schiebt den Titel nach unten.

## Vorlesen

Feste Regionen außerhalb von `#ansicht`: `#hinweis` (`status`, unsichtbar; die Karte steht in `#meldung`) für Meldungen, `#ablaufansage` (`alert`) nur für „<Teil> abgelaufen".
Laufende Zeiten haben kein `aria-live`; `[data-name=Timer-Id]` bekommt im Takt den Namen mit Restzeit in Minuten (`kapselName`).

## Verlauf und Blätter

- Jeder Eintrag trägt Stelle, Vorgänger und Bereich (`router.erfasse`). Zurück-Pfeile und Kreuze sind
  `<a href="Elternseite" data-aktion="herkunft">`: zurück im Verlauf, am Anfang zur Elternseite.
- `<a data-ersetzen>` / `ersetze()` tauscht die Seite ohne neuen Eintrag, `verlasse()` für erledigte Seiten.
- Blätter nur über `kern/blatt.js` und `bogen()`: `oeffneBlatt()` legt einen Eintrag mit gleicher Adresse an,
  Zurück-Wischen schließt; `data-aktion="blattZu"` gilt überall. Ein Blatt mit mehreren Ansichten bringt `zurueck()` mit (erst eine Ansicht zurück), eines mit
  Ungespeichertem `verlassen({ weiter })`; beide gelten für Kreuz, Abdeckung, Escape und Wischen (`verlasseBlatt`). Führt ein Tipp im Blatt woandershin
  (Ablaufzeile), geht das über `loeseBlattAb`: Dann läuft nur `verlassen`, mit `weiter: true`.
- Die Bühne merkt je Eintrag die Rollposition, `ui/rollstand.js` die Wischpositionen innerhalb einer Seite.

## Gespeicherter Stand

Nebensachen, die nur dieses Gerät angehen, stehen nicht im Stand, sondern auf einem eigenen Zettel (`oeffneZettel`): bisher Ansicht und
Rollstand des Einkaufs (`modell/einkaufsblick.js`). Sie gehen weder in die Sicherung noch in die Übergabe.

`kern/zustand.js` ist die einzige Stelle, die `localStorage` anfasst (Ausnahme: „Stand zurücksetzen" im Startskript von `index.html`),
und `speichern()` der einzige Weg hinein. Jeder Stand trägt `format` und die laufende Nummer `nr`; beide stehen nicht in `z`.

- **Zwei Fenster:** Hat ein anderes Fenster gespeichert, wirft `speichern()` `Veraltet`, bevor etwas geschrieben ist, und die ganze
  Handlung bricht ab. Gefangen wird das nur in `kern/einstieg.js`: Jeder Weg von außen läuft durch `sicher()` (Aktionen, Eingaben,
  Wischen, Balken, „Rückgängig", Timer-Takt). Dort wird neu gelesen, neu gezeichnet und gemeldet. **Ein neuer Einstieg**
  (`addEventListener`, `setTimeout`, `setInterval`), der etwas ändern kann, braucht `sicher()`. `betreten`/`verlassen` wiederholt die Bühne still.
  Wer sich etwas für später merkt (auch einen Stapel), vergleicht `lesung()`. `schaueNach()` liest bei `storage`, `visibilitychange` und `pageshow` neu.
- **Voller Speicher:** Schlägt das Schreiben fehl, ruft `speichern()` das, was `beiVollemSpeicher` bekommen hat (`sageVoll` in `ui/hinweis.js`): „Nicht gespeichert: …"
  ersetzt die Erfolgsmeldung derselben Handlung. Kein Aufrufer prüft das selbst. Der Stand bleibt im Fenster, gekocht wird weiter. `ersetze()` (Laden einer Sicherung) meldet eigens.
- **Format-Sperre:** Steht im Speicher ein höheres `format` als `FORM.format`, schreibt der Code nichts und zeigt „Die App wurde aktualisiert". Der Timer-Takt hält dann an.
- **Kaputter Stand:** Passt die Form nicht (`FORM.gueltig`), wird der Text unter `rezepte.zustand.defekt` (`.defekt.2` …) aufgehoben, und die App startet leer.
  Unpassende Einträge in `kochen`, `timer`, `bereit` und `einkauf` kosten nur sich selbst (`FORM.saeubere`); beim Kochen sagt die App es.
  Ein neues Feld am Vorgang, an dem Lesen scheitern kann, gehört auch in `VORGANG` (`modell/stand.js`).
  Fehlt dafür der Platz, sagt `beschaedigt()` das (`'verloren'`), und die Meldung behauptet nichts anderes.
- **Älteres Format:** Ein Stand mit niedrigerem `format` steht nach dem Lesen unverändert in `z`, und `speichern()` wirft. Erst nach dem Laden
  von `daten.json` ruft `app.js` `wandleAltenStand()` (`modell/umwandlung.js`) auf. Vor dem Überschreiben legt `kern/zustand.js` den alten Text
  unter `rezepte.zustand.v1` ab (30 Tage); gelingt das nicht, bleibt der alte Stand stehen. Lässt sich das Kochen nicht übersetzen, beginnt nur
  dieses leer, und die App sagt es. Fehlt in `daten.json` die Tabelle `schrittnummern`, gilt das als Ladefehler, und nichts wird geschrieben.
- **Geändertes Rezept:** `gleicheRezepteAb()` gleicht beim Start jeden Vorgang mit dem Rezept ab und meldet, wenn es den Koch betrifft.
  Entfallenes verschwindet; ein neuer Schritt vor dem letzten erledigten seines Teils gilt als erledigt; was sonst vor die jetzige
  Karte geraten ist, kommt als Nächstes dran. Verglichen wird mit `bekannt`, den Schritten, mit denen der Vorgang zuletzt lief.
- **Sicherung als Datei** (`modell/sicherung.js`, Aufbau der Datei steht dort im Kopf; Blatt: `teile/sicherungsblatt.js`): `alsSicherung` gibt `z` ganz
  hinaus, `liesSicherung` prüft eine Datei mit `ausText` und `inFormat2`, also wie den Stand beim Laden, dazu Größe und Art jedes Felds (`pruefung.js`), und ändert nichts. `ladeSicherung` tauscht mit
  `ersetze()` alles auf einmal aus; der alte Text liegt danach 30 Tage unter `rezepte.zustand.ersetzt`. Ohne Platz dafür wird nicht geladen. Oberste Felder, die diese
  Fassung nicht kennt, bleiben auf beiden Seiten erhalten. „Rückgängig“ nimmt nur zurück, solange seit dem Laden nichts geändert wurde. Neue Felder in `LEER` werden ersetzt; soll eines zusammengeführt werden, gehört das in `vereint`.
- **Fremde Eingabe** (`modell/pruefung.js`, für Link und Datei): `zuGross` lehnt vor allem anderen ab, was über den `GRENZEN` liegt; `bereinigt` lässt an
  Einträgen nur Felder durch, die dort mit ihrer Art stehen. Ein neues Feld an Plan, Timer, Vorgang oder `vonMir` gehört deshalb auch dorthin.
- **Übergabe per Link und QR-Code** (`modell/uebergabe.js`, Aufbau des Pakets steht dort im Kopf): Der Stand steckt im Link hinter `#/uebernahme/`, kein Server
  ist beteiligt. Jedes neue oberste Feld des Stands, das mit soll, gehört dort hinein. Ändert sich der Aufbau unverträglich, zählt `FASSUNG` hoch. `macheLinks` lässt Haken weg, bis der Link passt, und nennt sie dem Absender und im Paket (`o`) dem Empfänger;
  dort bleiben die eigenen stehen (`vereint`). Solange das Blatt offen ist, packt `haltLinksFrisch` alle 30 s neu: Kopieren und Teilen gehen am iPhone nur sofort im Tipp.
  Gelesen wird mit `pruefeStand`, übernommen mit `tauscheAus`, beides aus `sicherung.js`. Seiten im Blatt und Aktionen: `teile/uebergabe.js`, die Gegenüberstellung `teile/gegenueber.js`,
  der geöffnete Link `ansichten/uebernahme.js`. Die Route nimmt das Paket sofort aus der Adresse; bis zur Entscheidung liegt es am Verlaufseintrag
  (`legeAb`, `kern/router.js`). `dienste/qr.js` erzeugt den Code selbst; `qr.test.mjs` vergleicht mit festen Mustern aus python-qrcode.
- **QR-Code in der App scannen** (Seite `scannen` im Blatt, `teile/scannen.js`): Die Kamera-App des iPhones öffnet Safari, nicht die App auf dem Home-Bildschirm;
  deshalb liest die App den Code selbst. `dienste/kamera.js` öffnet die Kamera, lädt `js/fremd/jsQR.js` erst jetzt als klassisches Skript (es steht in der
  Dateiliste der Fassung, kommt also aus dem Speicher) und liest gut sechsmal je Sekunde das Quadrat in der Mitte des Bilds (`ausschnitt`, `modell/scannen.js`:
  nie unter 1080 px Kante verkleinert, solange die Kamera so viel liefert). Ein Code mit Plan geht durch `pruefe` wie ein eingefügter Link; jeder andere wird
  einmal genannt, und es wird weitergelesen. Fehler (`kameraFehler`) führen mit ihrem Satz zurück zum Einfügen.
  **Die Kamera bleibt nie an:** `pflegeScanner` läuft nach jedem Zeichnen jeder Seite und beendet sie, sobald die Scan-Seite nicht mehr dasteht; sonst hängt es
  dasselbe `<video>` wieder ein (es wird nie neu gebaut). Der Dienst beendet sie selbst, wenn die Seite verdeckt wird oder das Bild nicht mehr im Dokument steht.
  Kein Bild wird gespeichert oder verschickt. `scannen.test.mjs` liest einen echten Link mit rund 1200 Zeichen aus dem eigenen Code zurück.
- **Dauerhaft:** Nach dem Einplanen bittet `dienste/dauerspeicher.js` den Browser einmal je Start um dauerhaften Speicher.

## Portionen und „Von mir"

- **Portionen:** eine Zahl je Gericht in `z.portionen` (fehlt: die des Rezepts). Gestellt wird sie nur auf der Rezeptseite und im Termin-Blatt, beide über
  `portionenWahl` (`modell/portionen.js`) und `teile/portionswahl.js`; überall sonst steht sie nur da, wenn `andereZahl(r)`. Während gekocht wird, ist sie gesperrt.
  Verlässt ein Gericht den Plan, gilt wieder die Zahl des Rezepts (`gibPortionenFrei`, `lebenslauf.js`); wird noch daran gekocht, erst am Ende (`z.auslaufend`).
  Eine neue Handlung, die einen Vorgang oder Timer beendet, ruft deshalb `raeumePortionen()` auf.
- **Von mir** (`modell/vonmir.js`, Aufbau im Kopf; Anzeige `teile/vonmir.js`): Sterne, Notiz und Kochtage je Rezept in `z.vonMir`, jeder Eintrag mit `um`.
  Entferntes bleibt als `wert: null` stehen, damit es sich gegen eine ältere Sicherung durchsetzt. Eine Sicherung wird zusammengeführt (`fuehreZusammen`), eine Übergabe
  nimmt nichts davon mit und lässt es auf dem Ziel stehen. Mit `bewertung`, `gekocht` und `notizen` aus der Rezeptdatei hat das nichts zu tun.
  „Fertig" trägt den Tag ein, wenn der letzte Teil des Rezepts fertig ist oder das Gericht damit den Plan verlässt (`merkeGekocht`).

## Rezepte finden

`modell/finden.js` kennt die Auswahl { suche, kategorie, filter } und liefert Treffer, Reihenfolge und Trefferzeile; `modell/suche.js` nur, ob und wie gut ein
Rezept zum Suchwort passt. Die Übersicht hält die Auswahl flüchtig, der Reiter setzt sie zurück. Sie zeichnet bei Suche und Kapseln nicht neu, sondern
tauscht nur den Inhalt (`zeige`): Die Zeile mit `role="status"` muss dasselbe Element bleiben, sonst wird sie nicht vorgelesen.
**Suchzustand** (`sucht` in `ansichten/uebersicht.js`): vom Antippen des Felds bis „Abbrechen". Titel und Karussell weichen, das Feld haftet oben (`.suchkopf`), jede Eingabe rollt an den Anfang. `ui/suchfeld.js` setzt
`body.tippt`, solange geschrieben wird: Die untere Zone ist dann unsichtbar (nicht `display: none`, sonst springt die Seite), Läutendes steht unter dem Feld. Senkrechtes Ziehen und Enter schließen die Tastatur.
Reihenfolge der Treffer: zuerst, was im Namen steht (`trefferImNamen`), dann nach Rang, dann nach Namen.
Tippfehler: Nur Wörter, die in keinem Rezept so stehen (`unbekannteWorte`), dürfen um einen Buchstaben abweichen, ab 4 Zeichen und mit gleichem Anfang; die Trefferzeile sagt dann „ähnlich wie".
Die Zeit ist `zeiten.gesamt` (von jetzt bis zum Servieren); Zeitfilter zeigen ohne gewählte Kategorie nur Vorspeise, Hauptspeise, Dessert und Beilage (`ZEIT_KATEGORIEN`). Merkmale filtern über `r.merkmale`; Regeln und Wortliste für „vegetarisch" stehen in `werkzeug/merkmale.mjs`.

## Einkauf

- **Kaufeinheit** (`modell/posten.js`, rein): Aus einer Zutat wird ein Posten `name|einheit` in der Einheit, in der man die Ware kauft
  („36 g Eigelb" → 2 Eier). Regeln und Gewichte stehen in `daten/umrechnung.json`. Gerechnet wird genau; was man kauft, rundet `ganze`
  (Gezähltes ganz, g und ml glatt nach oben). Mengen einer Ware nur mit `addiere` zusammenzählen: Eigelb und Eiweiß (`teilVon`) stecken im
  selben Ei, es zählt das Größere von beiden. Geht ein Haken zurück, verteilt `gleicheEierAus` (`gedeckt.js`) die Eier zwischen offenen und gemachten Teilen neu.
- **Bedarf** (`modell/einkauf.js`): `bedarfVon(rezepte)` zählt genau, ohne Zutaten mit `statt` (`gekaufteZutaten`, auch für Bring und `r/<Rezept>/`); `einkaufsListe` macht daraus Zeilen ohne Stand.
- **Selbst machen oder zukaufen?** (`modell/zukaufwahl.js`, rein; `plan/zukauf.md`): `zukaufWahlen(rezepte, einzeln)` liefert je offenem Teil beide Antworten mit Titel und Folgezeilen
  („200 g Nudelteig, frisch, auf die Liste“, „Alles aus dem Vorrat: …“, „Auf die Liste: …“, „Aus dem Vorrat: …“, gekürzt mit „und N weitere“). Es fragt `teilPosten(r, b, kaufen)`, als wäre so entschieden.
  Die Ansicht zeichnet daraus eine Karte mit je einer Radiogruppe (echte Radiofelder, `data-wahl="zukauf"`, Aktion in `wahlen`); gesetzt wird mit `setzeZukauf`. Jedes Feld hat eine `id`, damit der Fokus das Neuzeichnen übersteht.
- **Was schon da ist** (`modell/gedeckt.js`): „habe ich" und „im Wagen" als Mengen je Posten; offen ist der Rest. Alle Gerichte im Plan
  teilen sich die Liste `*`, auch „Kaufen <Gericht>" zeigt sie. Nur ein Rezept außerhalb des Plans hat eine eigene, sie verfällt nach 7 Tagen.
  Kommt es in den Plan, geht ihr Stand für seine Menge in `*` über (`uebernimm`).
  Die Ansicht liest `einkaufsBild(liste)`, geändert wird mit `setzeAuswahl` und `setzeImWagen`; `offeneZeilen` geht an die Dienste.
- **Zwei Ansichten** (`ansichten/einkauf.js`): „Bestellen" und „Im Laden" (`teile/ladenliste.js`, Regeln in `modell/laden.js`). Ein Tipp im Laden
  ändert den Stand sofort; die Zeile rückt 1 s nach dem letzten Tipp. Bis dahin merkt sich `halt` ihren Platz (flüchtig). Nach dem Rücken ruhen
  Liste und Wagen kurz (`data-ruht`).
- **Bring** bekommt immer das ganze Rezept, so wie es auf `r/<Rezept>/` steht (`werkzeug/bauen.mjs`). `modell/bringliste.js` sagt, was dort von
  Hand zu tun ist; ändert sich, was die Seite nennt, gehört es auch dort geändert. **Picnic** bekommt `offeneZeilen` als Text.
- **Eine Zutatenzeile** (`zutatZeile` in `ui/bausteine.js`) auf Rezept- und Teilseite, beim Bereitstellen, im Einkauf und in den Zutaten-Blättern
  des Kochens. Zutaten haben eckige Kästchen, Teile und Gerichte runde Haken, beides rechts.
- **Ordnen:** `ordneEinkauf()` läuft vor jedem `speichern()` (`vorJedemSpeichern` in `stand.js`). Wer den Bedarf ändert (Plan, Portionen,
  Haken, Zukauf), muss deshalb nichts übertragen. Lesen rechnet dasselbe aus und ändert nichts.
- **Alte Haken:** `auswahl` ist nur noch der Eingang für Haken einer Fassung vor Stufe 11. `daten/zutatennamen-v1.json` nennt, wie damals
  umbenannte Zutaten hießen; die Datei ist eingefroren.
- **Daten:** `werkzeug/waren.mjs` prüft: Einheiten umrechenbar (Fehler); gleiches Hauptwort, Abteilung, Vorrat (Warnung). Eine neue Zutat
  braucht eine Abteilung in `daten/abteilungen.json`; deren Reihenfolge ist die des Ladens.

## Fassung und Service Worker

Eine Fassung sind HTML, JS, CSS und `daten.json` zusammen. `werkzeug/bauen.mjs` schreibt ihre Kennung (Hash über alle Dateien, ohne
`stand` in `daten.json`) und die Dateiliste nach `dist/sw.js` (`werkzeug/fassung.mjs`); `app/sw.js` trägt beides nicht. Nach Änderungen
an `app/` ist nichts nachzuziehen.

- **Speicher zuerst:** Jede Fassung hat einen eigenen Speicher; Seite und Dateien kommen immer daraus. Der Service Worker lädt eine neue
  ganz, rechnet die Kennung nach und verwirft sie, wenn etwas fehlt oder nicht zusammengehört. Bilder: siehe Fotos.
  Fehlt etwas im Speicher, kommt die ganze Seite aus dem Netz; ohne Netz gilt der Rest, und Fehlendes kommt nur über das geprüfte Nachfüllen.
- **Wechseln:** Die neue Fassung wartet. `dienste/fassung.js` fragt nach und übernimmt, `sollWechseln` (`modell/fassung.js`) entscheidet:
  beim Start, beim Fortsetzen nach über 30 Minuten auf einer Reiterseite ohne Blatt, nie beim Kochen oder mit Timer. „Jetzt wechseln“ im Blatt „Sichern und übertragen“ (`wechsleJetzt`) fragt dieselbe Regel.
  Führt der Start zu einem unbekannten Rezept, fragt `sucheUnbekanntesRezept()` erst nach einer neuen Fassung (höchstens 5 s) und
  wechselt an derselben Adresse; `beiUnbekanntemRezept` entscheidet.
- **Startskript** in `index.html` (`appStart`): zeigt die Fehlerseiten, wenn der Start scheitert oder 10 s nichts vorangeht. Es braucht
  weder Module noch Service Worker. Vorher versucht es
  einmal je Sitzung selbst, eine neue Fassung zu übernehmen (Merker in `sessionStorage`). „Neu laden" holt dort zuerst eine neue Fassung, damit eine kaputte sich ersetzen lässt.
- **Entwickeln:** `python app/test/server.py` liefert `app/` ohne Bau aus; der Service Worker hält dann keine Dateien der App fest.
- Mit angeschlossenen Entwicklerwerkzeugen (auch Playwright) kann Chrome die Übernahme beim Start aufhalten; den Wechsel ohne sie prüfen.

## Fotos

- `python grafik/vorschaubilder.py` (Pillow) erzeugt zu jedem Foto `bilder/klein/<derselbe Pfad>` (kürzere Kante 252 px) und `bilder/klein/farben.json`.
  Nach jedem neuen oder ausgetauschten Foto laufen lassen; `pruefen` warnt, wenn etwas fehlt.
- `bauen.mjs` schreibt die mittlere Farbe als `bildfarbe` an Rezept und Teil. Sie ist der Grund des Bildplatzes, sagt, dass es ein Vorschaubild gibt
  (sonst nimmt die App das große), und steht als Fassung in dessen Adresse (`kleinesFoto` in `helfer.js`): Ein ausgetauschtes Foto wird so neu geladen.
- `foto()` und `punkt()` zeigen das Vorschaubild, nur `titelfoto()` und `bandfoto()` (Kochmodus) das große. Im Karussell blendet das große über dem kleinen ein: beim ersten Dia sofort geladen, sonst, wenn es ins Bild kommt. Was schon geladen war, erscheint beim Neuzeichnen sofort; was nicht lud, bleibt 30 s lang Platzhalter.
- Der Bildspeicher (`rezepte-inhalt`) gehört zu keiner Fassung und überlebt jeden Wechsel. Vorschaubilder: Speicher zuerst; große: Netz zuerst, nach 3 s der Speicher.
  `dienste/fotos.js` lässt vorladen: beim Einplanen und bei jedem Start die Fotos der geplanten Gerichte, danach alle Vorschaubilder (nicht bei Datensparmodus). Welche das sind, sagt `modell/fotos.js`.

## Rezepte

**Neue Ansicht:** `js/ansichten/name.js`, Eintrag in `routen` (`js/routen.js`: `[ansicht, werte, berichtigt?, meldung?]` oder
`null`), Adresse in `js/adressen.js`, flüchtigen Zustand in `verlassen` zurücksetzen.

**Neuer Reiter:** neue Ansicht (mit `bereich`), in `js/routen.js` Route und Eintrag in `bereiche`
(`{ id, name, symbol, adresse: adresse.seite('name'), zuruecksetzen, marke? }`), Symbol in `js/ui/icons.js`.

**Neue Aktion:** in der Ansicht (oder `ansichten/teile/`) Knopf bzw. Eintrag in `leiste.aktionen` und in `aktionen`;
für alle Seiten `registriereAktion` aus `kern/buehne.js`. Ändert sie Daten: Funktion im Modell mit Test.
Meldung mit Rückgängig: `mitRueckgaengig(text, zuruecknehmen)` aus `ui/hinweis.js`. Den Rückweg liefert im Modell
`mitRuecknahme(tun)` (`modell/ruecknahme.js`): Er nimmt nur zurück, was die Handlung selbst geändert hat; später Gesetztes bleibt. Ganz oder gar nicht: Blättern und Schritte an anderen Teilen hindern nie; ist der betroffene Teil weitergekocht oder der Ofen neu gestellt, liefert `rueckgaengig()` false und ändert nichts. `app/test/rueckgaengig.test.mjs` prüft das im Zufallslauf über alle Nutzer.
Geht beides nicht zusammen (neuer Termin, neu begonnenes Kochen), ändert er nichts, liefert `false`, und die Meldung sagt es.

**Neuer Einkaufsdienst:** `js/dienste/name.js` (`{ id, name, symbol, art, hinweis?, haupt?, uebergeben }`), Eintrag in
`dienste/einkaufsdienste.js`, Symbol in `ui/icons.js`. Aktionsreihe und Blatt entstehen daraus.

**Neuer Schritt im Rezept:** ohne `id` anlegen, dann `node werkzeug/pruefen.mjs --ids`. IDs nie ändern und nie wiederverwenden: Der Kochstand nennt sie.
`daten/schrittnummern-v1.json` ist eingefroren (Schrittnummern des alten Formats) und wird nie von Hand oder neu geschrieben.
`daten/schritt-ids.json` zählt die höchste je vergebene Nummer je Teil; nur `--ids` schreibt sie, `pruefen` gleicht sie ab.

**Neues Feld im Zustand:** Grundwert in `LEER` (`modell/stand.js`); alte Stände bekommen ihn selbst. Ändert sich die
Bedeutung eines alten Felds, einen Schritt an `FORM.schritte` anhängen, `FORM.format` hochzählen und in `test/zustand.test.mjs` prüfen.
Braucht die Umwandlung die Rezepte, gehört sie in `modell/umwandlung.js`.
Lesen und Ändern als Funktionen im passenden Modell.

**Neues Symbol:** Pfad unter einem Namen in `ui/icons.js` (`REITER` oder `AKTIONEN`, nie in beiden); sonst nur den Namen nennen.

## Kochfolge

- **Kochvorgang** (`modell/vorgang.js`): ein Eintrag in `z.kochen` unter einer einmaligen Kennung (`huhn~mjk3x1`), Adresse `kochen/<Kennung>`.
  Er nennt `anlass`, `teile`, `fertig`, `jetzt`, `begonnen`, `um`; alle Felder beschreibt der Kopf von `kochfolge.js`. Schritte heißen überall
  `rezept/teil/schritt` (`key` aus `kochSchritte`), Teile `rezept/teil`; `nr` ist nur die Reihenfolge und wird nie gespeichert.
  Jedes Gericht hat höchstens einen: `oeffneVorgang(r, teile)` findet oder beginnt ihn oder nimmt die Teile dazu, `kocheTeile` (Bereitstellen)
  nimmt auch nicht Begonnenes heraus. Adressen von früher (`kochen/<rezept>/<teile>`) führen über `routen.js` dorthin; die Adresse eines
  beendeten Vorgangs führt zum Bereitstellen und beginnt nichts.
- **Lebenslauf** (`modell/lebenslauf.js`): gestartet ab „Los geht's" (`gestarteterVorgang`: Kochzeile, „Weiterkochen" und „… dazunehmen" im Plan), begonnen ab dem ersten Schritt oder Timer (`aktiverVorgang`: Rechnung, Bereitstellen), nach 24 Stunden ohne Handlung und laufenden Timer liegen geblieben (nicht mehr in der
  Kochzeile, im Blatt „Läuft gerade" und beim Bereitstellen fortsetzbar), nach 7 Tagen verworfen. Ein wartender Teil verfällt nie von selbst. `ordneKochstand` räumt beim Start und beim Zurückkehren auf und bringt
  Stände früherer Fassungen in diese Form. Den Zustand samt „läuft" und „ruht" nennt `vorgangsZustand` (`laufend.js`).
- **Wartender Teil:** „Fertig" hakt nur getane Teile ab. Läuft am Ende eines Teils noch eine Wartezeit, bleibt er offen und sein Timer läuft mit
  `vorgang: null` weiter (`wartenderTeil`). Er ist nie vorgewählt oder überfällig und öffnet nie den Kochmodus; „Erledigt" beendet ihn
  (`abschluss.js`, dort auch „Verwerfen" und der Haken im Plan). Format 2 bleibt: Fassung 8dd1794 liest `null`, `lebenslauf.test.mjs` prüft es.
- **Menü** (`modell/menue.js`, rein): Gerichte mit demselben Datum und derselben Uhrzeit (`menues`, `menueVon` in `plan.js`). Sie werden in einem
  gemeinsamen Vorgang gekocht: `anlass` ist der Termin (`art: 'menue'`), `gerichte` nennt alle, `teile` ihre Teile. Ein laufender Einzelvorgang wird
  übernommen und behält Kennung, Karte und Timer (`menueVorgang`, `lebenslauf.js`); deshalb gilt immer `anlass`, nie die Kennung. `vorgang(id).r` ist
  dann ein zusammengesetztes Gericht (`alsGericht`): Schlüssel, Mengen, Haken und Portionen holt man über `gerichtVon(r, b)` (`rezepte.js`), die Gerichte
  eines Vorgangs über `gerichteIn(s)`, nie über `anlass.rezept`. Wer mit einem Vorgang rechnet, nimmt `vorgang(id)` ganz.
- **Gleichzeitig oder nacheinander** (`modell/hauptwahl.js`, Konzept `konzept-menueplan.md`): `haupt` am Plan-Eintrag, ohne Wahl gilt `vorauswahl` (`menue.js`). Wer Gänge rechnet,
  nimmt `legungAus` (Gänge und Wahl), nie `ordnungAus` allein. Eine Handlung, die Termine, Gänge oder Portionen ändert, läuft durch `haltTische` (`portionen.js`): Die Zahlen am Tisch
  folgen dann der Summe der Hauptspeisen. `halteHaupt` (`lebenslauf.js`) hält die Folge fest, sobald gekocht wird.
- **Gänge selbst legen** (`modell/menueplan.js`, Konzept `konzept-menueplan.md`): Ohne eigene Angabe sagt die Kategorie den Gang. Sonst steht am Plan-Eintrag
  `menue: { gang, abstand, an }`; es gilt nur, solange `an` der Termin des Eintrags ist (`ordnungAus`, `menue.js`), und geht als `ordnung` durch `servierzeiten`,
  `gaengeVon` und `gaengePlan`. Wer Gänge oder Servierzeiten rechnet, muss sie mitgeben, aus den Einträgen, mit denen er rechnet (Proben!). Dazugekommene ohne
  Angabe ordnen sich nach Kategorie ein; was beim Verlegen bleibt, sagt `mitgenommen` (`plan.js`) für Plan, Probe und Termin-Blatt gleich. Das Blatt rechnet auf
  einem Entwurf (`entwurf`, `ziele`, `lege`, `stelleAbstand`, `allesZusammen`, `vorschlag`, `folgen`), erst `uebernimm` schreibt; entspricht er dem Vorschlag, bleibt
  kein Feld zurück. Gesperrt ist alles bis zum letzten Gang, der serviert ist oder dessen Anrichten begonnen hat. `folgen` fragt `plane`, was wie lange steht (`steht`).
  Gänge heißen „1. Gang“, „2. Gang“; ein einziger hat keinen Namen (`name` leer): Texte brauchen dann ein eigenes Wort („das Essen“).
- **Endspurt** (`modell/endspurt.js`, rein): Am Esstag sind das Anrichten, jeder Teil mit `haelt` (so viele Minuten darf er fertig stehen) und alles, was darauf
  aufbaut, geplant. `schnitteVon` sagt, wo ein Teil warten darf (vor dem Warmwerden, vor dem Ofen, nach langem Ruhen), `verteilungen` schiebt die Stücke
  rückwärts von der Servierzeit ineinander: Hände und Ofen nur einmal, das Empfindlichste zuletzt. `plane` (`menue.js`) rechnet die besten mit der Kochfolge nach
  und nimmt die mit den wenigsten Mängeln (zu spät, zu lange gestanden, verkocht, Zusammengehöriges getrennt). Heraus kommen `ab` und `halte` je Teil. Beides
  sind Uhrzeiten: Wer in Verzug ist, wird nie aufgehalten.
  Wo ein Teil vor einem Schritt warten darf, sagt `wartet` am Schritt (Minuten, etwa das Fleisch warm in der Sauce vor dem Teller).
- **Gänge**: Jedes Anrichten beginnt frühestens zu seiner rückwärts geplanten Zeit (`ab`), das Schlussstück eines späteren Gangs erst nach der Gang-Karte
  davor (`nach`), und der Ofen-Plan des früheren Gangs geht vor (`ofenplan`). Diese Angaben hängt `mitGaengen` an die Teile; ohne sie rechnet die
  Kochfolge wie bei einem einzelnen Gericht. Die Gang-Karte ist ein Teil mit einem Schritt (`gang/<rezept>/s01`, `art: 'gang'` im Bild) und zählt nicht mit.
- `modell/kochfolge.js` legt die Schritte aller gewählten Teile in eine Folge (Konzept `konzept-kochfolge.md`). `kochBild(r, teile, jetzt)`
  beschreibt den ganzen Bildschirm: Karte oder Pause, Hauptknopf, Nebenaktionen, Timer, Balken, Ablauf. Die Ansichten zeigen es nur an;
  Texte und Knopfarten kommen aus dem Modell. Eine neue Knopfart: im Modell `{ art, text }`, in `ansichten/kochen.js` die Funktion dazu.
- **Pause:** `pause.laeuft` nennt je laufender Wartezeit den ganzen Satz samt Hinweis, immer und nie nach Wortsuche: Er kann etwas verlangen
  („alle 15 Minuten rühren"). Jeder Teil steht nur dort, mit seiner Restzeit (`mitZeit`); läuft nur einer und zählt der Pausensatz ihn schon herunter, ohne. Er gehört zum gelesenen Text (`leseText`); die Maßprobe misst ihn in den Fällen „Pause".
- Ansehen (Balken, Ablauf, Zurück) ändert nur die Anzeige; erledigt wird allein über den Hauptknopf und „Diesen jetzt machen".
- **Ofen** (`modell/ofen.js`, rein; Konzept 5.2): `belegungVon` sagt, ob ein Teil den Ofen belegt (vom ersten Schritt mit `geraet`, bis der erste Schritt
  nach der Ofenzeit getan ist; der abgelaufene Timer allein gibt ihn nicht frei). Regel 8, 9 und die Blockade stehen in `jetztDran`
  (`kochfolge.js`), `fremdeBelegungen` holt andere Vorgänge und wartende Teile dazu. Auf einen laufenden Ofen-Timer nebenan wird gewartet, auf
  einen abgelaufenen nicht: Dann kommt die Karte mit `karte.warnung`. Wurde der Ofen nebenan eben gestellt und soll dort noch etwas hinein, gilt 30 Minuten Vorrang (`inArbeit`). Den Grund einer Pause trägt `pause.ofen`, die Ofen-Zeile `ablauf.ofen`.
- **Vergessenes** (`alsFremde`): Eine Belegung nebenan zählt bis 2 Stunden nach dem Ablauf ihres Ofen-Timers, ohne Timer bis 2 Stunden nach der letzten
  Handlung dort. „Läuft schon" und „Tür offen lassen" sagt die App wegen eines anderen Kochens nur bis 15 Minuten nach dem Ablauf.
  Solche Fristen läuten nicht: `kochen.js` vergleicht alle 30 s `ofenlage` und zeichnet dann neu.
- **Wer zuletzt gestellt hat**, steht in `z.ofen.gestellt`. Stellt ein Teil den Ofen um, macht `oeffneVorheizen` in allen Kochvorgängen das Vorheizen wieder
  offen, auf das sich ein anderer verlassen hat (`neuZuHeizen`), und beendet dessen Timer. Wer den Ofen teilt, stellt ihn nicht um, solange der andere ihn braucht.
- **Andere Vorheiz-Karte:** `passeAn` ersetzt den Schritt durch eine Abschrift mit gleichem `key` („Tür offen lassen …", „Der Ofen läuft schon …").
  Schritte deshalb immer über `key` vergleichen, nie als Objekt. Wie die Karte eines erledigten lautete, steht in `ofen` am Vorgang; wie heiß
  der Ofen zuletzt war, in `z.ofen`. Jede Handlung, die einen Ofen leeren kann, läuft in `mitOfen`. Beide Felder dürfen fehlen.
- Vorausberechnung, Restzeit und Ende rechnen mit den Timern (unterer Wert einer Spanne). `spaetestesEnde` rechnet mit `timerBis` (oberer Wert) und wird
  noch nirgends gezeigt.
- Regel 5 (nichts beginnen, in das eine Wartezeit hineinliefe) entfällt nur für die Wartezeit, in die das Rezept den Schritt legt (`waehrend`).
  Folgen Schritte mit `direkt`, zählen deren gebundene Timer mit.
- **Zusammengehöriges** (Regel 10, `gehoertDazu`): Der Start einer Wartezeit folgt sofort auf den Schritt davor, ebenso ein Schritt mit `direkt: true`.
  Dazwischen darf nur ein Handgriff an Garendem, dessen Timer abgelaufen ist (`brennt`). `schrittfolge.test.mjs` spielt das für alle Rezepte durch.
- **Was Abgelaufenes darf** (Regel 4, `eilt`): Garendes, aufgehender Teig, ruhendes Fleisch und „Schon fertig" kommen sofort. Was nur zieht, kühlt oder
  heißes Wasser ist, wartet, solange ein angefangener Teil weitergehen kann, höchstens `AUFSCHUB`. Im Menü (`rang`) gilt kein Aufschub.
  Käme sonst ein Schritt mit Timer, bei dem man dabeibleibt, gehen ein kurzer Handgriff und kochendes Wasser vor (`lange`).
- **Vorheizen in einer Wartezeit** (Regel 9, `zuFrueh`): Legt `waehrend` das Vorheizen in die Wartezeit eines **anderen** Teils, beginnt es erst dort. So wird
  Gebackenes nicht lange vor dem Rest fertig (Rote Bete: Bete in der Kühlzeit des Siphons). Geht sonst nichts, gilt das nicht.
- **Rechtzeitig vorheizen** (`heiztAb`): Wartet das, was nach dem Vorheizen kommt, auf dieselbe Wartezeit, beginnt das Vorheizen bei deren Ende minus
  Vorheizdauer. `heizPause` erkennt die Pause bis dahin, `stellePause` stellt ihr den Pausen-Timer.
- **Zurück nach einer Unterbrechung** (Regel 3): `merk.reihe` nennt die Teile in der Reihenfolge des Erledigens (aus `s.fertig`, nichts Neues im Stand).
- Ein loser Timer (`istLose`) zählt für kein Kochen. Er endet mit „Erledigt", wenn derselbe Schritt neu startet oder, gehört er zu keinem
  wartenden Teil, wenn er quittiert und der Kochmodus verlassen ist (`raeumeQuittierte`).
- Wo außerhalb der Karte eine Stelle genannt wird („Weiterkochen", „Wieder zu …"), kommt sie aus `stelleText`, nie aus der Zahl der erledigten Schritte.
- Ändert sich `kennung`, sperrt `teile/tippsperre.js` Knöpfe 1 s lang, damit kein Doppeltipp die nächste Karte trifft (`tippsperre` am Kochmodus,
  `aria-disabled`). Nach „Rest lesen" gilt die Sperre nur für „Weiter" und Knöpfe mit `data-erst-lesen` (`neueSperre` in `modell/gesehen.js`).
- **„Rückgängig"** (`zuruecknehmen`) nimmt „Timer beenden", „5 Min. länger", „Schon fertig" und einen Sprung mit „Diesen jetzt machen" (die Karte nennt die übersprungenen Schritte) zurück, bis zum nächsten Kartenwechsel. Stand und Timer davor liegen
  in `ruecknahme` am Vorgang; den Wortlaut im Wechselblock liefert `ruecknahmeText`. Fassungen vor Stufe 5 lesen das Feld, `ruecknahme.test.mjs` prüft es.
- **Früher fertig** (`schonFertig`): Jede laufende Wartezeit lässt sich vorzeitig als vorbei melden („Ofen ist heiß · weiter", „Wasser kocht · weiter",
  sonst „Schon fertig · weiter"; Wortlaut in `fertigWort`). Der Warteschritt bleibt getan, und der Teil geht sofort weiter, auch wenn gerade ein anderer
  dran ist; nur was gesperrt ist (Ofen belegt, zweite Wartezeit, `braucht`), wird nicht vorgezogen (`kannWeiter`), und eine Karte, die nach Regel 10 zum eben Getanen gehört, bleibt stehen. Der Timer bleibt abgelaufen, stumm und
  mit `frueh` stehen, damit „5 Min. länger" geht; gemeldet wird er nicht mehr. „Timer abbrechen" (`timerBeenden` an einer Wartezeit) ist dagegen der
  Fehlstart: Der Schritt ist wieder offen. Orte: Karte des Warteschritts, Pause (bei genau einer Wartezeit), Blatt „Läuft gerade" (`fertigEinzeln`).
- **Ohne Timer weiter** (`ohneTimer`): Die Wartezeit steht als gewöhnlicher Eintrag mit `ohne: true` (und `still: true` für ältere Fassungen) in `z.timer`,
  damit die Folge mit ihr plant. Für Anzeige, Läuten, Bildschirm und Zählungen gibt es sie nicht: `timerListe`, `hatTimer`, `zaehleTimer`, `sollWachBleiben`
  (`timer.js`) lassen sie aus. Wer `z.timer` selbst liest, muss das ebenso entscheiden. `app/test/ohneueberall.test.mjs` spielt alle Rezepte so durch. „Für heute beenden" (`pause.aufhoeren`) gibt es nur, wenn `liegtSicher` für jede Wartezeit gilt und nichts mehr heiß ist (`nochHeiss`); im Zweifel nicht. „Rückgängig" auf der Karte holt auch zurück, was die Handlung über den Ofen in anderen Kochvorgängen geöffnet hat (`ruecknahme.andere`), außer dort wurde seither etwas getan. Während eines Wischs wird nicht gezeichnet (`haltZeichnenAn` in `kern/buehne.js`).
- **Fokus** (`teile/kochfokus.js`): Jeder Kartenwechsel führt ihn auf die Karte, die „Schritt n von m" heißt; verschwindet ein Knopf, auf den Nachbarn.
  Eine Ansicht liefert dafür `fokus(vorher)` neben `html`.
- Laufende Zeiten: `[data-rest=Timer-Id]` und `[data-bis=Zeitpunkt]` schreibt `teile/timer.js` alle 500 ms fort.
- `teile/kochtelefon.js` (Telefon), `kochtafel.js` und `kochablage.js` (Tablet), `kochteile.js` (Gemeinsames),
  `kochblatt.js` (Blatt „Zutaten | Ablauf", alle Geräte).
- Bereitstellen: `bereitAuswahl` (`modell/bereit.js`) sagt, was vorgewählt ist und warum (`fall`: heute, spaeter, alles, ersterTag, gewaehlt). `teileZurWahl` nimmt davon,
  wofür alles Gebrauchte (`braucht`) erledigt oder mitgewählt ist; wartet es noch, nennt die Zeile den Grund (`wartetAuf`). Was abzuhaken ist, auch ein zugekaufter Teil,
  liefert `bereitZutaten`: Der Haken einer Zutat hängt an ihrer Stelle, der eines Zukaufs am Teil (`raviolo:zukauf-nudelteig`).
  Ein begonnenes Kochen des Gerichts geht vor (`kochAuswahl`): seine begonnenen Teile sind fest gewählt, und der Knopf
  heißt „Weiterkochen" oder „Dazunehmen und weiterkochen" (`losText`).
  Die Auswahl ist flüchtig; erst „Los geht's" legt den Kochvorgang für diese Teile an.

## Arbeit und Dauer, Warnungen im Plan

- Einzelnes Gericht mit Termin heute: Es kocht nach demselben Plan wie ein Menü mit einem Gang (`fuerSich`, `menue.js`), also mit „Anfangen um" und der Pause „Alles vorbereitet"; ohne Gang-Karte. Ohne Termin gibt es beides nicht.
- Pause vor dem Anrichten: Solange sie gezeigt wird, steht ein Timer `<rezept>/<teil>/pause` in `z.timer` (`stellePausenTimer`), der zur Anrichtezeit läutet. `ordnePausen` stellt ihn nach jedem Zeichnen nach, aber nur, wenn `jetzt` am Vorgang „pause“ ist; wer die Gänge umstellt, bestimmt die Karte deshalb mit `bestimmeKarteNeu` neu. Ist noch nichts getan und nichts vorzubereiten, liegt die Anrichtezeit um den Puffer früher (`mitPuffer`), damit „Anfangen um" nicht in eine Pause führt.
- Ansichten des Menüs: `esstage` (`tagesrechnung.js`) sagt dem Plan je Termin den Vorschlag „Anfangen um" (die Servierzeit steht je Gericht: `servierZeit`); `bereit/menue-<Tag>-<Uhr>` öffnet das Bereitstellen aller Gerichte, Haken und Mengen bleiben je Gericht; `menueMit` und `zahlFuerTermin` (`plan.js`) nennen dem Termin-Blatt das Menü, bevor es gesetzt ist. Im Kochkopf weicht das Gericht zuerst (`gerichtZuerst`, `kochanzeige.js`).
- „Anfangen um" und Servierzeiten: `anfangenUm` (`tagesrechnung.js`); die Warnung im Menü misst jeden Gang an seiner Servierzeit und nennt denselben Beginn.
- `modell/tagesrechnung.js` rechnet überall mit `vorausberechnung` der Kochfolge: `teilZeit` (je Teil), `tagesRechnung` (je Tag, mit Warnungen), `rezeptZeiten` (Rezeptkopf).
  „insgesamt" reicht bis zum letzten Handgriff und bis nichts mehr gart (`gartNoch`, `kochfolge.js`: Ofen, Wasserbad, Herd, Grill); was danach nur noch
  kühlt oder ruht, steht als `danach` dahinter, mit dem Wort aus `ruhewort`. Ein Tag über 24 Stunden nennt statt der Dauer `laeuftBis`.
- `arbeit` ist die ganze Zeit, in der man an einem Teil steht, Dabeibleib-Timer (`frei: false`) eingeschlossen (`dabeiVon`, `rezepte.js`). `schrittMinuten` (`kochfolge.js`)
  verteilt nur den Rest auf die Schritte ohne Timer, je 1 bis 10 Minuten; auch die offene Arbeit im Plan rechnet damit. `pruefen.mjs` warnt, wenn `arbeit` kleiner ist als das Dabeibleiben.
- Jede geschätzte Uhrzeit läuft durch `rundeUhr` (`kochen.js`, auch in `gegenText`): 5 Minuten, überall gleich. Genau bleibt nur `weckzeit` für den Wecker.
- Je verspätetes Gericht eine Warnung; später Gegessenes, noch nicht Begonnenes hält es nicht auf. Den Ofen nennt sie nur, wenn er dieses Gericht aufhält.
  Zwei stehen da, der Rest als „und n weitere" (`warnFlaechen`). `reihenfolgeWarnungen`: Ein Teil liegt von Hand später als einer, der ihn braucht.
- Wird schon gekocht, gilt das Ende aus dem Vorgang (`folgeDauer`), und die Rechnung beginnt an dessen Karte (`kochstelle`).
- `zeiten` in `daten.json` errechnet der Bau (`rezeptZeiten`). `zeiten.gesamt` und `zeiten.amTag` in den Rezepten liest nur noch `pruefen.mjs`, zum Vergleich.
- `tagesWahl` liefert die Tage für „… machen am": Was mit dieser Wahl nicht rechtzeitig fertig würde, ist `zuSpaet` und nicht wählbar, nach derselben Rechnung wie die Warnung. Ist der Termin vorbei, stehen dort heute und die nächsten 6 Tage.
- `anfangAngabe` nennt keinen Beginn neben einer Warnung.
- **Planseite** (`ansichten/plan.js`, Inhalt `tagesListe` in `modell/tagesplan.js`): jeder Tag einmal, mit allem, was an ihm zu tun ist, in den Gruppen Essen und Vorbereiten (`.vorab`: grauer Grund, kleines
  Foto, Name nicht halbfett). Je Gericht eine aufklappbare Zeile; was offen steht, liegt flüchtig in `aufgeklappt` („Tag|Rezept"). „Anfangen um" gilt nur dem Essen und steht deshalb in dessen Gruppe.
  Wischen und Ziehen eines Gerichts gibt es nur unter Essen, unter Vorbereiten lassen sich die aufgeklappten Teile ziehen. Die Wochenleiste springt zum Tag (`springe`); ein angetippter leerer Tag kommt in die Liste.
- **„Kochen“ auf der Planseite** (`teile/kochwahlblatt.js`, Art `kochwahl`; Inhalt `kochWahl` in `modell/kochwahl.js`): alles, was heute offen ist, je Termin eine Gruppe. Ein Gericht: Der Knopf führt gleich zum Bereitstellen; mehrere: Blatt „Was kochst du?“. Jede Zeile trägt ihre Adresse (Bereitstellen, oder den Kochmodus, wenn es schon läuft).
- **Foto groß** (`teile/fotoblatt.js`, Art `foto`): ein Tipp auf das Foto der Rezeptseite. Es steht zuerst ganz und mittig auf Schwarz, hoch wie quer; zwei Finger oder ein Doppeltipp vergrößern (bis 5-fach), ein Finger verschiebt. Die Lage (`z`, `x`, `y`) liegt flüchtig am Blatt; `begrenzt` und `gezoomt` rechnen, `richteFoto` bringt nach jedem Zeichnen die Griffe an.
- **Blatt „Auf Tage verteilen“** (`teile/verteilblatt.js`, Art `verteilen`; Inhalt `modell/verteilen.js`): legt die Gerichte ohne Termin von der Planseite aus in einem Zug auf verschiedene Tage.
  Der Stand ist flüchtig am Blatt (`ids`, `tage`, `aktiv`, `zeit`); `verteilBild` liefert Zeilen, Warnungen (je Gericht einzeln mit `terminProbe`) und Texte, `ordneZu` den Tipp auf einen Tag.
  `setzeTermine` ruft je Tag `setzeTermin` in **einem** `mitRuecknahme`: ein „Rückgängig“ für alles. Ein Tipp zeichnet nicht neu (`zeige` ändert nur Marken und Texte), so bleiben Rollstellen und Fokus.
- **Blatt „Menü“** (`teile/menueblatt.js`, Art `menue`; Rechnung `modell/menueplan.js`): Die Zeile „Menü“ beim Essen (`menueZeilen`, je Uhrzeit mit mindestens zwei Gerichten in Gängen eine) öffnet es. Zwei Ansichten: die Gänge und, mit `umlegen`,
  wann ein Gericht auf den Tisch kommt. Entwurf und Folgen liegen flüchtig am Blatt. − und + zeichnen nicht neu (`zeigeAbstaende`), alles andere schon. `folgen` rechnet 250 ms nach dem letzten Tipp; `setze` wirft das alte Ergebnis sofort weg.
  Das Blatt ist immer gleich hoch und der Platz der Folgen wird nicht kleiner, damit kein Knopf unter dem Finger wegrückt. Nach jedem Wechsel nimmt es 500 ms keinen Tipp an (`ruhe`, `data-ruht`).
  Geschlossen mit Änderung: Meldung „Menü nicht geändert“ mit „Doch übernehmen“, auch wenn der Tipp auf einen läutenden Timer hinausführt (sie geht dann in den Kochmodus mit). Solange sie steht, öffnet
  dieselbe Zeile den verworfenen Entwurf wieder (`nochmal`), außer der Plan ist inzwischen anders. Die Warnzeile (`zeigeWarnung`) liegt über dem Rollbereich, solange die Hinweise nicht im Bild sind. Angesagt werden nur neue Hinweise (`ansage`).
- **Gericht auf einen Tag ziehen** (`ui/ziehen.js`, `ziehbar(zeile, { aufnehmen, ablegen, ziele })`): Gerichtszeilen der Planseite, offene Teile der Tageskarte und die Zeilen des Blatts „Auf Tage verteilen“
  lassen sich 300 ms halten und auf einen Tag ziehen; Tippen, Rollen und Wischen bleiben. Das Modul kennt kein Modell: Kapsel und Tagesfeld (`.ziehkapsel`, `.ziehfeld`, am `body`,
  nur während des Ziehens; eigene Klassen, damit `rollstand.js` sie nicht für eine Tagesreihe hält) bekommt es von `aufnehmen()`, das Feld aus `ziehTage` (`modell/verteilen.js`).
  Ziele sind die Zellen des Felds und die sichtbaren der Wochenleiste oder Tagesreihe, ab 24 px Bewegung; der eigene Tag ist keines. Planseite: `zieheAufTag` setzt den Termin
  zur bisherigen Uhrzeit und liefert Meldung (`ziehText`, mit der ersten Warnung aus `terminProbe`) und Rücknahme. Teil: `ziehTeilTage` sperrt Tage, an denen er nicht geht (`tagesWahl`), `zieheTeilAufTag` legt nur ihn um. Blatt: `legeAuf` ordnet genau das gezogene Gericht zu und nimmt nie einen Tag weg.
  Solange etwas am Finger hängt, zeichnet die Bühne nicht (`haltZeichnenAn`, `lassZeichnen` in `kern/buehne.js`: Zeichnen und Takt werden einmal nachgeholt). Abbruch: daneben loslassen,
  Escape, zweiter Finger, `pointercancel`, verdeckte Seite, Seitenwechsel. Dem Loslassen folgt nie ein Klick. Der Wisch erfährt von der Bewegung nach dem Aufnehmen nichts (`stopPropagation` an der Zeile).
- `terminProbe` zeigt im Termin-Blatt, was der Termin auslöst, ohne ihn zu setzen: nur Warnungen, die ohne ihn nicht oder deutlich kleiner da wären; sie legt die Tage mit derselben Funktion wie `setzeTermin` (`probeEintrag`).
- Feste Annahmen: Ein künftiger Kochtag beginnt um 8:00 (nie vor jetzt), ein Vorbereitungstag endet um 22:00, unter 10 Minuten Verspätung wird nicht gewarnt.
- Ein Teil sieht im Plan und auf der Gerichtseite gleich aus (`ansichten/teile/planteil.js`); die Worte dazu stehen in `teile/zeitangabe.js`.

## Kochkarte am Telefon

- Timer wegwischen, ob laufend, läutend oder stumm: Hülle `wegwischbar` (`teile/timerwisch.js`; Fuß, Ablage, Pause, Blätter), Geste `ui/wischen.js`, an einer Stelle gebunden in `teile/laeuftgerade.js`, Handlung `nimmTimerWeg` (`modell/abschluss.js`). Anders als
  „Timer beenden" öffnet sie keinen Warteschritt wieder: Die Wartezeit gilt als vorbei, die Karte bleibt. „Rückgängig" stellt Timer und Vorgang genau her; wurde der Teil seither weitergekocht, geht es nicht mehr.
- `teile/kochtelefon.js` baut Kopf, Balken, Restzeit, Karte (`#kochkarte`) und Fuß einmal, mit Mengen als Zeilen **und** als Fließzeile. Was zu sehen ist,
  entscheidet `app.css` nach `data-stufe` an `.kochmodus`: 1 Wechselblock einzeilig, 2 Kopf in einer Zeile, 3 Fließzeile, 4 Satz 30 px, 5 engere Abstände.
  Die Reihenfolge steht in `waehleTelefon` (`modell/rangfolge.js`), gemessen wird in `teile/kochanzeige.js`.
- **Fotoband** (`teile/fotoband.js`, Telefon und Tablet; `konzept-sachen.md` 4b): Das Foto der Sache füllt den Kopf, solange `data-band` an `.kochmodus` oder `.kochtafel` steht (Höhe in px, zugleich `--band`).
  Es weicht vor allem anderen und nimmt nie etwas weg: `kochanzeige.js` versucht zuerst die volle Karte mit dem Band in fallender Höhe, dann die Rangfolge ohne Foto wie bisher; lässt deren Ergebnis
  Platz (Telefon bis Stufe 1, Tablet ohne Engstufe), kommt das Band dazu. Ohne `data-band` oder `.bandfoto` (Pause, kein Foto, Laden gescheitert) gilt der Kopf ohne Bild. Wo nie ein Foto steht, sagt `--bandplatz` in `app.css`.
  `ladeNaechste` holt nach jedem Zeichnen die Fotos der nächsten zwei Sachen.
- **„Rest lesen":** Passt auch Stufe 5 nicht, rollt die Karte. Bis ihr Ende im Bild war, trägt `.kochmodus` die Klasse `ungelesen`: Rechts steht
  „Rest lesen", und Knöpfe mit `data-erst-lesen` sind gesperrt. `modell/gesehen.js` weiß, welche Karte gelesen ist und welche Kartenaktion warten muss;
  `teile/lesestand.js` setzt es um, am Tablet für `#satzflaeche`; was dort oder in der Ablage rollt, läuft unten aus (`zeigeRollende`). In `kochen.js` stehen solche Aktionen in `wennGelesen(…)`. Der Lesestand wird nicht gespeichert.
- **Niedrige Fenster** (`--niedrig` in `app.css`, gelesen in `ui/lage.js`): gleich Stufe 4; passt es nicht, rollt die ganze Seite (`seitig`).
- **Einpassen ohne Zeichnen:** Ein `ResizeObserver` an Karte und Inhalt passt neu ein, wenn sich Höhen im Takt ändern (`mussEinpassen`). Die Restzeit
  bricht nie um. Bliebe der Karte weniger als `MINDESTHOEHE`, rollt die ganze Seite (`seitig`), wie im niedrigen Fenster.
- **Fuß:** `modell/kochfuss.js` sagt, was dort steht: `timerZeile` die eine Zeile (läuft, läutet, quittiert; gebaut in `teile/fusstimer.js`),
  `kartenAktion` höchstens eine Aktion nach Rang; verdrängte stehen in der Karte. „Ton aus" stellt am Telefon alle Timer stumm, am Tablet je Karte einen.
- `teile/kochbalken.js`: Gezogen wird nur am Griff, auf allen Geräten; „Schritt n von m" öffnet am Telefon den Ablauf.
- Knopftexte: `haupt.text`, am Telefon `haupt.kurz`, wo das Modell eine Kurzform nennt. Knöpfe schneiden Text nie ab.
- **Maßprobe:** Nach Änderungen an Kochkarte, Rezepttexten oder Schriftgrößen `node werkzeug/kartenprobe.mjs --dist <gebaute App>`. Sie zeichnet jeden Schritt
  aller Rezepte mit der echten Ansicht in sieben Fenstern und nennt die Schritte mit „Rest lesen". Braucht Python mit Playwright und Chrome, läuft nur lokal.

## Rezeptfelder in der Anzeige

- **Texte nie roh zeigen:** `text`, `hinweis` und `fertig` können `{…}` (wächst mit) und `{=…}` (bleibt) enthalten. Ansichten holen sie über
  `schrittSatz`, `hinweisZeile`, `fertigZeile` (`modell/schrittangaben.js`); aufgelöst wird in `modell/klammern.js`. Dieselbe Funktion und dieselbe
  „je"-Regel (`jeDahinter`) nutzen `pruefen.mjs` und `bauen.mjs`, damit App und Prüfung nie auseinanderlaufen.
- „Aufbewahren: …" (`lagerZeile`) steht am letzten Schritt eines Teils, nur mit `vorab.lagerung`; `wirdGelagert` (`kochfolge.js`) lässt sie weg,
  wenn der Teil binnen 2 Stunden gebraucht wird. `nachsehZeilen` gilt für Nachsehen, Bereitstellen und „Läuft gerade".
- **Einzahl und Mehrzahl** gezählter Zutaten beugt `modell/beugung.js`; jede Liste zeigt `zutatAngabe`. Ein neues Wort kommt dort in `MEHRZAHL` oder `GLEICH`.
- **Höchstens ein Fertig-Zeichen** je Karte: beim Zurückkommen das der Wartezeit als „Vorher: fertig, wenn …" (`vorherZeile`), sonst das eigene als „Fertig, wenn …" (`hinweiseVon`).
- **`dabei`** an einer laufenden Wartezeit macht die Pause zu „Nebenbei: …"; „Gerade ist nichts zu tun" steht nur da, wenn nichts zu tun ist (`pausenBild`).
- **Runden** steht allein in `skaliere` und `mengeText` (`helfer.js`), nach Einheit und Größe; nie 0. Der Satz rundet wie die Zutatenliste.
- **`ansatz`:** `faktor(r)` liefert ganze Ansätze, `ansatzHinweis(r)` den Satz am Regler. Wer Mengen braucht, nimmt `faktor`, nie Portionen durch Portionen.
- **`portionenBis`** begrenzt nichts, es sagt, bis wohin der Schnellkochtopf des Rezepts reicht. `modell/topf.js` rechnet daraus: `topfBedarf` (nötige Größe, Durchgänge),
  `topfHinweis` (Satz am Regler, im Termin-Blatt, beim Bereitstellen über `groessereMenge`), `topfName` (Gerätelisten). Der Haken am Gerät hängt am Namen im Rezept, nicht an der gezeigten Größe.
- **Krumme Grundmenge** (Fond: 1,9 steht als „2" da): `passendeZahl` setzt die Zahl des Rezepts ein, sobald eine Zahl genauso dasteht.
- `timerBis` schreibt der Bau in `daten.json` (oberes Ende der Spanne); der Timer steht auf der unteren Grenze. `geraet` kann fehlen oder `null` sein.
- `test/alle-portionen.test.mjs` prüft alle Texte aller Rezepte bei 1 bis 12 Portionen.

## Tablet-Modus und Kochmodus

- `ui/lage.js` liest die Lage (`telefon`, `hoch`, `quer`) aus der CSS-Variable `--lage`; die Grenzwerte stehen nur in `app.css`.
- **Seiten am Tablet:** Übersicht, Plan und Einkauf ordnet allein `app.css` um. Rezept, Gericht und Teil haben je einen Aufbau für eine und für zwei Spalten (`breit()` aus `ui/lage.js`) und tragen `data-lage`: Wechselt beim Drehen die Lage, zeichnet `app.js` sie neu.
  Die Reihenfolge im Dokument ist die Lesereihenfolge (Überschrift, links, rechts), auch wenn `app.css` sie anders platziert: Nach dem Seitenwechsel hat die h1 den Fokus.
- **Übersicht:** `ui/kartenhoehe.js` hält jede Rezeptkarte bei 100 px (Untertitel eine Zeile, zur Not keine), `ui/kapselreihe.js` lässt die Kapselreihe rechts auslaufen, solange dort noch Kapseln kommen, und rollt eine Kapsel mit Tastaturfokus ins Bild.
- **Ganzes Rezept** (`ansichten/ganz.js`, `#/rezept/<rezept>/ganz`; Konzept `konzept-ganzes-rezept.md`): nur zum Lesen, keine Haken und Timer. Ablauf, längstes
  Ruhen, „währenddessen" und Geräte kommen aus `modell/ganzesrezept.js`. Der Sprung zum Teil ist eine Aktion, kein Anker. `ui/haftend.js` merkt,
  welcher Teilkopf haftet. Das Schrittfeld `dabei` ergänzt die Marke „Hände frei" um das, was man zwischendurch tut (`freiMarke`). `teile/schrittzeile.js` ist die eine Schrittzeile für diese Seite und die Teilseite. „ganz" ist als Kennung eines Teils gesperrt.
- **Teilfarben:** Ob Schwarz oder Weiß darauf steht, entscheidet `schriftAuf` (`helfer.js`) nach dem Kontrast; `werkzeug/format7.mjs` prüft mit derselben Funktion.
- **Sache** (`modell/sache.js`, rein; `konzept-sachen.md`): worum es in einem Schritt geht („Jus"). `schrittSache(r, b, schritt)` löst das Schrittfeld `sache` im Rezept des Teils auf, als Teil oder
  Eintrag in `sachen` am Rezept; ohne Angabe ist es der Teil. Auf der Karte steht sie als `karte.sache`, und der Wechselblock kommt auch, wenn sie im selben Teil wechselt. `timerName` benennt Timer
  (`timername`, sonst Sache). `timerTeil(t).name` ist dieser Name; wer den Teil selbst meint, nimmt `timerOrt(t).b`.
- `modell/schrittzutaten.js`: Zutaten eines Schritts aus dem Satz, Mengen im Satz umrechnen. `modell/rangfolge.js`: was bei vollem Bildschirm weicht (`data-weg`: Ablage, `data-eng`: Kopf, Abstände, Knöpfe). Beide rein und getestet.
- `ansichten/teile/kochtafel.js` (Karte mit Satz), `kochablage.js` (Timer, Zutaten des Schritts, „Danach"); `kochen.js` setzt sie je Lage zusammen.
- Teilen: Adresse über `adresse.teilen`, Weitergabe über `dienste/teilen.js`; die Zielseiten `r/<id>/` erzeugt `werkzeug/bauen.mjs`.
