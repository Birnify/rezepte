# Konzept: Verbesserung nach dem Runden Tisch

Stand 26.12.2026, **Fassung 5**, in Runde 5 von allen sieben Rollen mit „passt" beurteilt (UX, Ergonomie, Nutzer, Küche, Gestaltung, Barrierefreiheit, Technik). Nach der Schlussrunde nur zwei Kleinigkeiten nachgetragen: Minuten der Gans in Stufe 3a (286 statt 472, laut Technik) und „Ab {=3}" im Schnitzel-Hinweis (Küche, Nutzer). Sören hat die Fragen 1 bis 6 und 8 aus Abschnitt 17 am 26.12.2026 jeweils wie empfohlen beantwortet (Wortlaut in `plan/runder-tisch-entscheidungen.md`, Nr. 10–16); bei Frage 8 gilt damit die Reihenfolge 4a Sicherung als Datei, dann Stufe 5 und 6, dann 4b Übergabe. **Abgenommen von Sören am 26.12.2026**, samt Regeltexten (Frage 7, Abschnitt 18; in `CLAUDE.md` nachgetragen). Als Nächstes: Stufe 0, Entwürfe E1. Grundlage: `plan/runder-tisch-befunde.md` (B1–B10, S1–S64, K1–K31) und `plan/runder-tisch-entscheidungen.md` (neun Entscheidungen von Sören, bindend). Noch nichts gebaut, noch nichts entworfen.

**Leseweise.** Jede Lösung nennt in Klammern die Befunde, die sie erledigt; Abschnitt 19 listet jede Kennung mit ihrem Abschnitt. Abschnitt 17 enthält die Fragen an Sören: nur, was eine frühere Festlegung ändern würde. Bis er antwortet, gilt die alte Festlegung. Abschnitt 23 listet, was sich gegenüber Fassung 4, 3 und 2 geändert hat, und beantwortet jeden Muss-Punkt der Runden.

**Was sich gegenüber Fassung 1 grundlegend geändert hat:** Kochvorgänge bleiben je Gericht getrennt, gemeinsam ist nur das Menü eines Termins (2). Mengen und Restzeit bleiben auf der Kochkarte; die Rangfolge ist an allen 2256 Schritten nachgerechnet (1.2). Über den Reitern gibt es höchstens zwei Ebenen (3.5). Meldungen folgen einer Regel und stehen oben (3.7). Die Felder `frisch`, `grenzen`, `reichtFuer`, die Herd-Belegung, der Kalender-Knopf und die Systemschrift sind gestrichen (22). Die Baustufen sind neu geschnitten (20).

## 0. Leitregeln

1. **Auf der Kochkarte ist nie etwas unbemerkt abgeschnitten.** Passt eine Karte nicht, steht an der Stelle des rechten Knopfs („Weiter", „45 Min. starten", „Fertig") der Knopf „Rest lesen"; weiter geht es erst, wenn alles gesehen ist (1.3).
2. **Ein Timer läutet, bis er quittiert ist,** und „Ton aus" ist überall erreichbar, wo es läutet (3.1, 3.5).
3. **Jede Mengenzahl auf einer Kochkarte ist umgerechnet oder ausdrücklich „je"** – im Satz, im Hinweis und im Fertig-Zeichen (4.2).
4. **Je Gericht ein Kochvorgang; das Menü eines Termins ist ein gemeinsamer.** Mehrere Vorgänge bestehen nebeneinander, keiner blockiert einen anderen (2).
5. **Der Stand gehört dem Gerät, lässt sich aber mitnehmen und sichern** (10.1).
6. **Eine Meldung bleibt, bis man handelt.** Es steht nie mehr als eine da, fest am oberen Rand des Fensters (3.7).
7. **Rot heißt „Timer abgelaufen" und sonst nichts. Unter den Handlungsknöpfen ist nur die Hauptaktion schwarz gefüllt** (3.8).

Was am Runden Tisch als gut gelöst genannt wurde (Abschnitt 4 der Befunde), bleibt unverändert, soweit hier nichts anderes steht.

---

## 1. Kochmodus

### 1.1 Aufbau der Kochkarte am Telefon (B1, S10, S12)

- **Kopf:** Kreuz, Foto mit Farbring und Name des Teils, „Schritt n von m", Blatt-Knopf, Balken, Restzeile („noch ca. 1 Std. 10 · fertig gegen 18:40"). Die Restzeile bleibt immer (Regel vom 25.12.).
- **Karte,** in dieser Reihenfolge: Wechselblock · Satz · Hinweisblock · Zutaten des Schritts mit Menge. Die Mengen bleiben immer sichtbar (Regel „Mengen im Kochmodus").
- **Hinweisblock:** ein Block mit einer Trennlinie darüber, 20 px, 8 px Abstand zwischen den Zeilen, in fester Reihenfolge: auf der Rückkehrkarte zuerst das Fertig-Zeichen der Wartezeit, dann Warnung oder „dabei …" (`hinweis`), „Fertig, wenn …" (`fertig`), „Aufbewahren: …" (1.8). Warnung und Fertig-Zeichen stehen immer vor den Zutaten.
- **Fuß,** höchstens drei Zeilen, von unten: Zurück und Weiter (64 px) · Kartenaktion (52 px, höchstens eine) · Timerzeile (64 px, höchstens eine).

**Timerzeile (S10).** Es gibt genau eine. Ist kein Timer abgelaufen, zeigt sie den dringendsten laufenden Timer (Name 17 px, Zeit 28 px) und „+n" (öffnet das Blatt „Läuft gerade", 3.6); ein Tipp auf die Zeile zeigt, wie abgenommen, die Karte des Warteschritts mit „Timer beenden". Ist einer abgelaufen, wird sie zur **Ablaufzeile**; laufende Timer stehen dann als „+2 laufen" darin und bekommen keine eigene Zeile.
- Ein abgelaufener Timer: links Name und „abgelaufen" (17 px), „+1:49" (28 px halbfett); rechts mit 12 px Abstand „Ton aus" (64 px hoch, mindestens 104 px breit). Ein Tipp links holt den Teil vor (Rückkehrkarte).
- Mehrere: „3 abgelaufen" und der am längsten abgelaufene mit Zeit. „Ton aus" stellt alle ab (Name für VoiceOver: „Ton aus für 3 Timer"). Ein Tipp links öffnet „Läuft gerade".
- **Aussehen** (Frage 1): läutend ganze Zeile Rot #B3261E, Schrift weiß, „Ton aus" weiß gefüllt mit roter Schrift, Fokusrahmen weiß. Quittiert: weiße Fläche, 2 px Rand #B3261E, „abgelaufen +1:49" in #B3261E, kein Knopf; sie bleibt, bis der Teil dran war. Am Tablet gilt dasselbe für die Ablaufkarte der Ablage.

**Kartenaktion (S4).** Höchstens eine, mit dieser Rangfolge: „Noch nicht fertig · 5 Min. länger" · „Diesen jetzt machen" · „Timer beenden" · „Timer n Min.". Verdrängt werden kann nur „Timer n Min." (Rückkehrkarte auf einem Schritt mit Dabeibleib-Timer); er steht dann wie heute als Knopf in der Karte unter den Zutaten. Eine Rückkehr- oder Nachsehen-Karte behält also immer „Noch nicht fertig · 5 Min. länger".
- **„Rückgängig" ist ein Knopf in der Karte** (hell, 52 px, unter den Zutaten), nie die Kartenaktion. Er steht nach „Timer beenden" und nach „5 Min. länger" bis zum nächsten Kartenwechsel und nennt, was er zurücknimmt: „Rückgängig: Jus 5 Min. länger", „Rückgängig: Timer Jus beendet". Nach „5 Min. länger" wechselt die App wie bisher den Teil; der Knopf steht dann auf der neuen Karte, stellt den Timer wieder auf abgelaufen und zeigt die Rückkehrkarte.
- Nach jeder Änderung im Fuß gilt 1 s Tippsperre; gesperrte Knöpfe sind abgeblendet und tragen `aria-disabled="true"` (K10).

**Meldungen** kommen im Kochmodus nur selten vor (3.7) und liegen fest am oberen Fensterrand über dem Kopf. Satz und Fuß verschieben sich nie.

### 1.2 Was weicht, mit Zahlen (B1, Widerspruch 1 und 2)

Satz 34 px, Hinweisblock, Mengen und Restzeile bleiben. Bis alles passt, weicht in dieser Reihenfolge (Rechnung in `modell/rangfolge.js`, wie am Tablet):

1. Der Wechselblock wird einzeilig („Jetzt Nudelteig"), der Grund entfällt.
2. Der Kopf wird eine Zeile: Kreuz, Foto mit Farbring in 28 px, Name, „n von m", Blatt-Knopf; darunter Balken und Restzeile. Die Zeile ist 64 px hoch (56-px-Knöpfe, oben 8 px Rand; so ist gemessen). Spart rund 100 px.
3. Die Zutaten werden eine Fließzeile mit allen Mengen: „**200 ml** Portwein · **150 ml** Rotwein" (17 px, so viele Zeilen wie nötig; Menge und Name brechen nie auseinander). Nichts wird hinter „+n" versteckt.
4. Der Satz wird 30 px (Regel: 30 px nur, wenn der Text sonst nicht passt).
5. Reicht auch das nicht: „Rest lesen" (1.3).

**Nachgerechnet** mit allen 2256 Schritten der 111 Rezepte, echten Texten und Mengen, `app.css`, 5 % Reserve für die Schriftbreite (Messung in Windows-Ersatzschrift, nicht SF Pro). Gezählt sind die Schritte, die „Rest lesen" brauchen:

| Fenster (Breite × nutzbare Höhe, unterer Rand) | nur Knöpfe | + Timerzeile | + Timerzeile und Kartenaktion | vollster Fall¹ |
|---|---|---|---|---|
| iPhone, installierte App 390 × 797, 40 px | 0 | 0 | 0 | 0 |
| iPhone, Safari 390 × 664, 22 px | 0 | 1 | 42 | 148 |
| kleines iPhone, installiert 375 × 647, 22 px | 1 | 10 | 76 | 240 |
| kleines iPhone, Safari 375 × 553, 22 px | 20 | 178 | 622 | 1127 |

¹ Wechselblock, Fertig-Zeichen der Rückkehr, eigener Hinweis, Lagerzeile, Timerzeile und Kartenaktion zugleich, für jeden Schritt angenommen; in Wirklichkeit trifft das nur Rückkehrkarten.

Im vollsten Fall brauchen bei 390 × 797 1557 Schritte keine Stufe, 288 Stufe 1, 345 Stufe 2, 46 Stufe 3 und 20 Stufe 4. In der installierten App auf Sörens iPhone rollt also keine Karte. In Safari und auf dem kleinen iPhone ist „Rest lesen" ein erlaubter, sicherer Zustand und kein Fehler; durch Kürzen der Rezepte ließe er sich dort nicht vermeiden.

**Fünfter Fall (neu in Fassung 3):** Steht im vollsten Fall zusätzlich der Knopf „Rückgängig" in der Karte (1.1; nur bis zum nächsten Kartenwechsel), brauchen in den vier Fenstern 31, 577, 906 und 2080 Schritte „Rest lesen" (gerechnet mit 52 px plus Abstand). Das ist erlaubt. E1 zeigt die zwei Orte, an denen der Knopf keine oder kaum Höhe kostet (Timerzeile am Platz von „Ton aus", Wechselblock), und entscheidet dann (20).

**Maßprobe als Abnahme.** `werkzeug/kartenprobe.mjs` (neu, läuft lokal mit Headless-Chrome, nicht in der GitHub-Action) rechnet jeden Schritt in den vier Fenstern und den fünf Fällen, dazu mit vier abgelaufenen Timern (weiterhin eine Zeile) und mit 5 % Schriftreserve. Abnahme:
- 390 × 797: Kein Schritt braucht „Rest lesen", in keinem der vier Fälle der Tabelle (der fünfte wird gezählt, nicht abgenommen).
- 390 × 664 und 375 × 647: Im Fall „nur Knöpfe" braucht kein Schritt „Rest lesen". Heute ist das ein Schritt (Gemüsefond, Schritt 10, sieben Zutaten); er wird im Rezept geteilt.
- Nach dem Rezeptdurchgang (neue `fertig`-Texte) läuft die Probe erneut. Einmal werden Probe und echtes iPhone gegeneinandergehalten (21).
- Längengrenzen in `pruefen.mjs`: Satz 160, `hinweis` 90, `fertig` 90, Lagerzeile 60 Zeichen.

### 1.3 „Rest lesen" statt Abschneiden (B1; Widerspruch 2)

Passt die Karte auch nach Stufe 4 nicht, rollt sie in sich (benannter, fokussierbarer Rollbereich; am unteren Rand ein Verlauf von 24 px). Solange das Ende der Karte nicht im Bild war, steht **an der Stelle des rechten Knopfs** hell und mit Pfeil nach unten der Knopf „Rest lesen". Das gilt für jeden rechten Knopf, der die Karte verlässt oder einen Timer startet: „Weiter", „45 Min. starten", „Wieder zu Schritt n", „Fertig" und, falls eine Pause rollt, „Jetzt schon weiter". Sein zugänglicher Name ist die sichtbare Beschriftung; ein Zusatz steht höchstens dahinter („Rest lesen, Rest des Schritts zeigen"). Er rollt um eine Kartenhöhe. Ist das Ende erreicht, auch durch Rollen mit dem Finger, wird daraus der eigentliche Knopf (mit 1 s Tippsperre). „Zurück" bleibt. „Gesehen" gilt je Karte und beginnt neu, wenn sich Satz oder Hinweisblock ändern, nicht, wenn nur die Timerzeile dazukommt.

Dasselbe gilt für die Kartenaktion: „Timer n Min.", „Diesen jetzt machen" und „Noch nicht fertig · 5 Min. länger" sind gesperrt, bis die Karte gesehen ist (abgeblendet, `aria-disabled="true"`, wie in der Tippsperre). Nie gesperrt sind „Ton aus", „Timer beenden", „Zurück" und „Rest lesen" selbst.

Damit gibt es keinen Zustand, in dem man weitergehen oder einen Timer starten kann, während Satz, Warnung oder Fertig-Zeichen nicht ganz gesehen wurden; das Rollen ist die einzige nächste Handlung, und der Rollknopf heißt nicht „weiter". Dass der rechte Knopf sein Wort wechselt, kennt der Kochmodus schon („45 Min. starten", „Wieder zu Schritt n", „Fertig").

### 1.4 Niedrige Fenster: quer und Zoom (B2)

Unter 500 px Fensterhöhe (iPhone quer, 200 % Zoom) gilt: Stufen 1 bis 4 sofort, Zurück und Weiter 56 px hoch. **Passen Satz und Hinweisblock nicht vollständig über den Fuß, wird der Fuß nicht festgehalten und die ganze Seite rollt** (`overflow: hidden` am `body` entfällt dann); „Weiter" liegt unter dem Text. Eine Mindesthöhe ist nicht das Kriterium. Fest am unteren Rand bleibt allein eine läutende Ablaufzeile mit „Ton aus". Links und rechts gilt `safe-area-inset`. Die Maßprobe prüft das bei 844 × 390, 667 × 375 und 195 × 422 (200 % Zoom): Nichts ist abgeschnitten, „Weiter" ist nie über unsichtbarem Text tippbar.

### 1.5 Fortschrittsbalken (S3, Widerspruch 3)

Entschieden, alle Rollen einig, keine Regel berührt: Gesprungen wird nur durch Ziehen am Griff (Griff 32 px, Trefferzone 48 px), wie am Tablet. Ein Tipp auf die Schiene tut nichts. „Schritt n von m" ist ein eigener Knopf (48 px hoch, „Schritt 5 von 24, Ablauf öffnen") und öffnet das Ablauf-Blatt; dort zeigt ein Tipp auf eine Zeile den Schritt. Pfeiltasten bleiben; der Balken trägt `aria-valuetext="Schritt 5 von 24"`.

### 1.6 Knöpfe (S5, S6)

- Kreuz und Blatt-Knopf: Trefferfläche 56 × 56 px, sie bleiben oben.
- Zurück und Weiter: 24 px Abstand, gleich breit (je 171 px bei 390 px Fensterbreite), 64 px hoch.
- Zutaten- und Ablauf-Blatt bleiben offen, wenn ein Timer abläuft; „Ton aus" steht dann als erste Zeile darin (12.2). Niemand wird ungefragt aus dem Lesen geworfen.

### 1.7 Nachsehen (S19, K14)

Die Nachsehen-Karte im Kochmodus bleibt, wie abgenommen: Fertig-Zeichen, „Noch nicht fertig · 5 Min. länger", rechts „Weiter". „Fertig" heißt allein der Knopf am Ende des Kochens.

### 1.8 Lagerzeile (S7)

Der letzte Schritt eines Teils zeigt im Hinweisblock „Aufbewahren: Kühlschrank · Folie direkt auf die Creme" aus `vorab.lagerung` und `vorab.hinweis`. Endet der Teil mit einer Wartezeit, steht die Zeile auf der Nachsehen-Karte. Sie entfällt nur, wenn ein Teil, der diesen braucht, im selben Kochvorgang gewählt ist **und** laut Vorausberechnung binnen 2 Stunden beginnt. Für heiße Teile nennt `vorab.hinweis` das Abkühlen („abkühlen lassen, binnen 2 Std. kalt stellen"); `pruefen.mjs` warnt, wenn ein Teil mit Lagerung „Kühlschrank" auf Herd oder Ofen endet und das Wort „abkühlen" fehlt. Kein neues Feld.

---

## 2. Kochvorgang: Lebenslauf und Stand

### 2.1 Was ein Kochvorgang ist (S1, S24; Entscheidung 4)

- **Je Gericht ein Kochvorgang**, wie heute. Mehrere bestehen nebeneinander. Es gibt kein „höchstens ein Kochvorgang überhaupt".
- **Ausnahme Menü:** Alle Gerichte desselben Termins (Datum und Uhrzeit) haben **einen gemeinsamen** Kochvorgang. Das gilt an jedem Tag, an dem für das Menü gekocht wird: Bereitstellen zeigt dann die heute fälligen Teile aller Gerichte des Termins, nach Gericht gruppiert. „Kochen" auf Rezept und Gericht wählt sie alle vor. „Teil kochen" auf der Teilseite wählt nur diesen Teil vor; die übrigen stehen ohne Haken darunter (derselbe gemeinsame Vorgang). Das Menü zerfällt nicht. Wer nur ein Gericht will, nimmt die Haken der anderen heraus.
- **Jedes Gericht ist in höchstens einem Kochvorgang.** „Kochen" bei einem Gericht, das schon in einem steckt, führt zu diesem (2.4).
- Teile anderer Termine oder Gerichte kommen nie von selbst dazu. Die Zeile „Heute außerdem fällig" und die Hauptaktion „Kochen" auf der Planseite aus Fassung 1 sind gestrichen; der Plan hat weiter keine Aktionsreihe.

### 2.2 Lebenslauf

| Zustand | Wie er entsteht | Was man sieht |
|---|---|---|
| **entsteht** | „Los geht's" beim Bereitstellen | Kochmodus, Schritt 1 |
| **läuft** | eine Karte ist offen oder ein Schritt ist dran | Kochmodus; außerhalb die Kochzeile „Weiterkochen" (3.5) |
| **ruht** | Kreuz, App geschlossen, oder alle offenen Schritte hängen hinter einer Wartezeit | Kochzeile; Timer laufen und läuten |
| **wird fortgesetzt** | „Weiterkochen" in der Kochzeile, im Blatt „Läuft gerade" oder beim Bereitstellen des Gerichts | dieselbe Karte wie beim Verlassen |
| **endet** | „Fertig" | Fertige Teile werden abgehakt; ist alles erledigt, verlässt das Gericht den Plan (mit „Rückgängig") |
| **wird verworfen** | „Verwerfen" im Blatt „Läuft gerade" oder beim Bereitstellen des Gerichts (2.4) | Stand und alle Timer des Vorgangs enden, beim Menü die aller Gerichte; laufen Timer, sagt es der Knopf („Verwerfen · beendet 2 Timer"); „Rückgängig" stellt beides wieder her |

Dazu vier Regeln:

1. **Wartende Teile verlassen den Vorgang (S2).** „Fertig" in der Schlusspause („Jetzt läuft nur noch …") hakt nur Teile ab, deren Schritte erledigt sind und die nicht mehr warten. Meldung: „Espuma erledigt · Dillöl wartet noch 29 Min." Der Vorgang endet. Ein Teil, dessen letzte Wartezeit noch läuft, wird ein **wartender Teil**: Er bleibt im Plan offen mit der Unterzeile „wartet · fertig gegen 18:40", sein Timer läuft und läutet (2.3). So blockiert die Gans mit 24 bis 48 Stunden Pökeln nichts: Am Freitag endet ihr Vorgang mit „Fertig", am Samstag beginnt für Jus und Confit ein neuer.
2. **Ein ruhender Vorgang stört keinen anderen.** Läuft die Gänsejus drei Stunden, lässt sich das Schnitzel als eigener Vorgang kochen. „Weiterkochen" meint immer den zuletzt benutzten Vorgang; die anderen stehen im Blatt „Läuft gerade".
3. **Liegen gebliebenes verfällt.** Ein Vorgang ohne laufenden Timer, an dem 24 Stunden nichts getan wurde, steht nicht mehr in der Kochzeile, nur noch im Blatt unter „Liegen geblieben" (mit „Weiterkochen" und „Verwerfen") und beim Bereitstellen seines Gerichts. Dort lässt er sich immer fortsetzen oder verwerfen (2.4), auch wenn es keine Kochzeile und damit keinen Weg ins Blatt gibt. Nach 7 Tagen wird er verworfen.
4. **Plan ändert sich.** Wird ein Gericht aus dem Plan genommen oder auf einen anderen Termin gelegt, verlassen seine noch nicht begonnenen Teile den Vorgang; begonnene bleiben, bis sie fertig sind oder der Vorgang verworfen wird. Wird der Termin des ganzen Menüs verschoben, wandert der Vorgang mit. Ein Haken im Plan an einem Teil mit laufendem Timer beendet den Timer mit der Meldung „Timer Jus beendet · Rückgängig".

Eine Kochfolge wird „Fertig" nur am Ende genannt. Führt „Fertig" zur Herkunft und war das die Seite eines Teils, der nicht gekocht wurde, führt es zum Gericht.

### 2.3 Timer ohne Kochvorgang: wartende Teile (S13, S14)

- **Ein Timer endet, wenn sein Teil erledigt ist** – durch „Weiter", durch „Fertig" oder durch den Haken im Plan. Abgelaufene Timer von gestern gibt es nicht mehr.
- Ein Timer, der zu keinem Kochvorgang gehört, öffnet **nie den Kochmodus**, sondern das Blatt „Läuft gerade". Dort klappt ein Tipp auf den abgelaufenen Timer die Zeile auf: Fertig-Zeichen des Schritts (aus dem Rezept gelesen, der Timer kennt Rezept, Teil und Schritt), „Noch nicht fertig · 5 Min. länger" und rechts **„Erledigt"**; „Erledigt" hakt den Teil ab und zeigt, wenn vorhanden, die Lagerzeile. Kein Seitenwechsel, kein Kochstand nötig.
- **Ein wartender Teil wird nie zum Kochen vorgewählt** und beginnt nie wieder bei Schritt 1, auch wenn sein Plantag zurückliegt; er gilt nicht als „überfällig". Beim Bereitstellen steht er als Zeile „wartet · fertig gegen 18:40" bzw. „abgelaufen" mit demselben Aufklappen. Wird ein Teil gewählt, der ihn braucht, ändert das seinen Zustand nicht.

### 2.4 „Kochen", während schon gekocht wird (S1)

„Kochen" führt immer zum Bereitstellen; der Knopf ändert sein Ziel nicht.
- Steckt das Gericht (oder sein Menü) schon in einem Kochvorgang, zeigt Bereitstellen oben „Läuft: Schritt 14 von 34 · Gänsejus". Begonnene Teile tragen einen festen Haken mit dem Wort „läuft"; Haken an Zutaten bleiben („12 von 21 bereit"). In der Zeile „Läuft: …" steht hell „Verwerfen" (mit „Rückgängig", 2.2); danach sind die Haken wieder frei, und der Hauptknopf heißt „Los geht's".
- Ist nichts Neues gewählt, heißt der Hauptknopf „Weiterkochen". Ist etwas dazugewählt, heißt er „Dazunehmen und weiterkochen". Noch nicht begonnene Teile lassen sich hier auch wieder herausnehmen.
- Läuft ein Kochvorgang eines **anderen** Gerichts, ändert das hier nichts: Es beginnt ein eigener Vorgang, der Knopf heißt „Los geht's".

### 2.5 Schema des Kochstands (S44)

Format 2, eingeführt zusammen mit den Schritt-IDs (5.4), vor jeder Rezeptänderung:

```
z.format  = 2                      // Formatnummer des ganzen Stands (11.2)
z.nr      = 4711                   // laufende Schreibnummer (10.2)
z.kochen  = { "<vorgang>": {
    anlass:  { art: "gericht", rezept } | { art: "menue", datum, zeit },
    teile:   ["<rezept>/<teil>", …],             // gewählte Teile
    fertig:  ["<rezept>/<teil>/<schritt>", …],   // erledigte Schritte
    jetzt:   "<rezept>/<teil>/<schritt>" | "pause",
    ansicht, verlauf, vorher, unterbrochen, ausPause,   // wie heute, mit Schlüsseln statt Nummern
    von, begonnen, um                            // Startort, Beginn, letzte Handlung
} }
z.timer   = [ { id: "<rezept>/<teil>/<schritt>", vorgang: "<vorgang>" | null, ende, dauer, still? } ]
```

- Jede Stelle heißt `rezept/teil/schritt`. Laufende Nummern, die Teileliste als Schlüssel und die Timer-ID `rezept:nr` entfallen. Weil der Schlüssel das Rezept nennt, stören gleiche Teil-IDs in verschiedenen Rezepten (`anrichten`, `jus`) nicht; das Menü braucht später kein neues Format.
- `vorgang: null` am Timer heißt „wartender Teil" (2.3).
- Adresse des Kochmodus: `kochen/<vorgang>`.
- **Umwandlung alter Stände:** nach dem Laden der Rezeptdaten, nicht beim Modulimport. Vorher wird der alte Stand unverändert unter `rezepte.zustand.v1` abgelegt (bleibt 30 Tage). Die alten Nummern übersetzt die eingefrorene Tabelle `daten/schrittnummern-v1.json` (alte Nummer → `teil/schritt`, je Rezept, einmal erzeugt beim Vergeben der IDs). Übernommen werden nur Kochstände, an denen in den letzten 24 Stunden etwas getan wurde oder die einen laufenden Timer haben. Schlägt die Umwandlung fehl, bleiben Plan, Portionen und Einkauf erhalten, der Kochstand beginnt leer und die App sagt es; sie endet nie im leeren Stand. Mit Test.
- **Rezept geändert, Stand passt nicht mehr:** Fehlt ein Schritt, steht der Teil am ersten offenen Schritt, sein Timer läuft unter dem Namen des Teils weiter. Fehlt ein Teil, fällt er aus dem Vorgang, sein Timer wird ein wartender. Meldung: „Das Rezept wurde geändert. Bitte die Stelle prüfen."

---

## 3. Timer, Ton, untere Zone, Meldungen

### 3.1 Läuten (B6; Entscheidung 3)

- Ein abgelaufener, nicht quittierter Timer läutet ohne Zeitgrenze: in der ersten Minute alle 2 s ein Dreiklang, danach alle 10 s. Die 60-s-Grenze in `modell/timer.js` entfällt.
- Das Läuten endet durch „Ton aus", durch die Rückkehrkarte des Teils oder durch das Ende des Timers (2.3).
- **„Ton aus" ist überall erreichbar, wo geläutet wird:** im Kochmodus in der Ablaufzeile, auf Reiterseiten in der Kochzeile (3.5), beim Bereitstellen als dieselbe Zeile über „Los geht's", in jedem modalen Blatt als erste Zeile des Blatts. Das Läuten ohne Zeitgrenze geht erst mit diesen Orten in Betrieb (dieselbe Baustufe).
- Bei jedem Sichtbarwerden (`visibilitychange`, `pageshow`, `focus`) prüft die App die Timer und meldet Abgelaufenes sofort, auf jeder Seite.
- Beim ersten Start der Fassung, die endlos läutet, werden alte abgelaufene Timer still gesetzt.

### 3.2 Ton hängt am tatsächlichen Zustand (S15)

`dienste/ton.js` kennt den Zustand des Ton-Kontexts. Ist er nicht `running` (nach Neuladen, Sperre, App-Wechsel, Anruf: `suspended` oder `interrupted`) und läuft oder läutet ein Timer, zeigt die App eine **feste Zeile**, die selbst ein Knopf ist (64 px, Name „Ton einschalten"): „Ton ist aus · tippen" bzw. „Timer abgelaufen · tippen für Ton". Entsperrt wird bei `click` und `touchend` (nicht `pointerdown`) irgendwo auf der Seite; danach verschwindet die Zeile. `navigator.audioSession.type = 'playback'` wird, wo vorhanden, nur während des Läutens gesetzt, damit laufende Musik nicht stoppt (am Gerät zu prüfen). „Läutet bei Rückkehr sofort" heißt also ehrlich: Die App zeigt den Ablauf sofort und läutet, sobald der Ton läuft; sonst steht die Zeile da.

### 3.3 Wachhalten (S38; Frage 2)

Der Bildschirm bleibt wach: im Kochmodus und beim Bereitstellen immer, in der Einkaufsansicht „Im Laden" und auf allen anderen Seiten, solange ein Timer läuft oder läutet (Entscheidung 3). Die Sperre wird bei jedem Sichtbarwerden neu angefordert. Für sehr lange Timer siehe Frage 2; bis zur Antwort gilt die Entscheidung ohne Grenze.

### 3.4 Was die App über ihre Grenzen sagt: feste Zeilen, keine Meldungen (B6)

Nichts davon ist eine Meldung, nichts verschwindet von selbst, nichts erscheint mitten im Kochen:

- **Beim Bereitstellen** steht unter dem Kopf, wenn die gewählten Teile einen Timer haben: „Timer läuten nur, solange die App offen und das iPhone entsperrt ist." Kann das Gerät nicht wachhalten (kein `navigator.wakeLock` oder abgelehnt), zusätzlich: „Dieses Gerät hält den Bildschirm nicht selbst wach: Einstellungen › Anzeige › Automatische Sperre › Nie."
- **In der Pause** steht unter dem Satz: „App offen lassen – sonst kein Ton."
- **Im Blatt „Läuft gerade"** stehen dieselben Sätze als erste Zeile.
- **Lange Wartezeit** (über der Wachgrenze aus Frage 2): Die Karte des Warteschritts trägt im Hinweisblock „Die App läutet dafür nur, wenn sie gerade offen ist. Wecker stellen: morgen 9:13."; dieselbe Angabe steht an der Timer-Zeile im Blatt.

Grenzen, die bleiben: Bei gesperrtem iPhone oder App im Hintergrund gibt es keinen Ton und keine Mitteilung. iOS kennt kein `navigator.vibrate`.

### 3.5 Untere Zone: höchstens zwei Ebenen über den Reitern (B3, S8, S9, Widerspruch 9)

Über den Reitern (74 px) liegen höchstens die Aktionsreihe (60 px) und darüber **eine** Zeile von 64 px. Höchsthöhe 206 px plus unterer Rand; in Fassung 1 waren es bis zu 380 px. Die eine Zeile zeigt genau eines, nach Rang:

1. **Ton gesperrt** (3.2): ein Knopf über die volle Breite. Er verschwindet mit dem ersten Tipp.
2. **Ablaufzeile** (läutend): links „Gänsejus abgelaufen" (17 px, der Name wird gekürzt, „abgelaufen" nie), darunter „+1:49" (28 px) und, wo Platz ist, „· Weiterkochen"; rechts „Ton aus" (mindestens 104 px). Ein Tipp links führt in den Kochvorgang zur Rückkehrkarte, bei einem wartenden Teil ins Blatt „Läuft gerade". Sie ersetzt die Kochzeile nur, bis „Ton aus" getippt ist.
3. **Kochzeile:** links die Kapsel „Weiterkochen" (17 px halbfett, nie gekürzt, nie ausgeblendet), darunter Gericht und Stelle (14 px, wird gekürzt); rechts die Timer-Kapsel, fest 132 px, zweizeilig: Name des Teils (17 px, gekürzt) mit „+2", darunter die Zeit (28 px). Ein quittiert abgelaufener Timer steht dort mit rotem Rand und „+1:49". Beide Kapseln sind hell. Ohne Timer steht rechts ein runder Knopf (56 px, „Läuft gerade"). Ohne Kochvorgang, aber mit Timer, nimmt die Timer-Kapsel die volle Breite.

Ein Tipp links führt an die Stelle des zuletzt benutzten Kochvorgangs. Ein Tipp rechts öffnet das Blatt „Läuft gerade" (3.6); dort sind alle weiteren Vorgänge. Das heutige × an der Kapsel („Weiterkochen verwerfen") wandert als „Verwerfen" in dieses Blatt. So bläht kein zweiter oder dritter Vorgang die Zone auf.

**Breiten nachgerechnet** (Zone = Fensterbreite − 24 px):

| Fenster | Kochzeile: links / Abstand / Timer | Ablaufzeile: links / Abstand / „Ton aus" |
|---|---|---|
| 390 px (366) | 226 / 8 / 132 | 250 / 12 / 104 |
| 320 px (296) | 156 / 8 / 132 | 180 / 12 / 104 |

„Weiterkochen" in 17 px halbfett braucht rund 112 px plus 32 px Rand, passt also auch bei 320 px. In die Timer-Kapsel (108 px innen) passt die Zeit in 28 px so: unter 1 Stunde „12:04", von 1 bis 10 Stunden „2:15 Std.", darüber „18 Std.". Bei 320 px zeigt die Ablaufzeile unten nur „+1:49". Ein Test prüft 320, 390 und 1180 px mit 0 bis 4 Timern und 0 bis 3 Kochvorgängen: Nichts bricht um, nichts ragt hinaus.

**Vergrößerung und Querformat (S53):** Unter 320 px Breite (200 % Zoom) wird die Kochzeile eine einzige Kapsel „Weiterkochen · 12:04", die das Blatt öffnet, und die Ablaufzeile wird zweizeilig mit „Ton aus" in voller Breite darunter; passt die Aktionsreihe nicht, steht die Hauptaktion in voller Breite und die Nebenaktionen darüber. Unter 500 px Höhe ist die untere Zone nicht festgehalten, sondern steht am Ende der Seite; fest bleibt nur eine läutende Ablaufzeile. Prüfgrößen zusätzlich 195 × 422 und 844 × 390.

**Am Telefon stehen an einem Timer keine Angaben unter 17 px, die Zeit in 28 px.** Am Tablet gilt die Tablet-Skala (Zeit 44 px, nichts unter 20 px).

### 3.6 Blatt „Läuft gerade"

Ersetzt „Alle Timer". Es ist über die Timer-Kapsel bzw. den runden Knopf der Kochzeile und im Kochmodus über „+n" erreichbar. Inhalt:
1. die festen Zeilen aus 3.4;
2. je Kochvorgang eine Zeile: Gericht oder „Menü Sa 19:00", Stelle („Schritt 14 von 34"), „Weiterkochen", „Verwerfen" (beendet auch die Timer des Vorgangs, 2.2);
3. alle Timer, abgelaufene zuerst: Name, Zustand, Zeit; „Ton aus", „Timer beenden" (mit „Rückgängig"), „Zum Teil"; bei wartenden Teilen das Aufklappen aus 2.3;
4. „Liegen geblieben" (2.2).

### 3.7 Meldungen: eine Regel (S12, S55, K3, Widerspruch 5)

- **Ort:** fest am oberen Rand des Fensters (unter dem sicheren Bereich), als helle Karte (weiß, Rand, 17 px, Aktion halbfett), die über dem Inhalt liegt: Sie verschiebt nichts und bleibt beim Rollen stehen. Im Kochmodus liegt sie über dem Kopf; entsteht sie in einem modalen Blatt, steht sie in diesem Blatt (12.2). Nie in der unteren Zone, nie über Satz, Fuß oder Timern.
- **Menge:** nie mehr als eine. Eine neue ersetzt die alte.
- **Dauer:** keine Zeitgrenze. Eine Meldung bleibt, bis man ihre Aktion tippt, sie mit × (44 px) schließt, die Seite wechselt oder etwas ändert. Rollen und Lesen entfernen sie nicht.
- **Inhalt:** ein Satz, höchstens eine Aktion („Rückgängig", „Zum Plan"). Anleitungen („Liste kopiert. In Claude einfügen …") sind Meldungen dieser Art und bleiben deshalb stehen.
- **Keine Meldungen sind:** Dauerhinweise zu Ton und Wachhalten (feste Zeilen, 3.4), „Rückgängig" im Kochmodus (Knopf in der Karte, 1.1) und Warnungen im Plan (feste Zeilen, 6.2). Beim Start eines Timers erscheint keine Meldung; mehrere Starthinweise können deshalb nicht zusammenfallen.
- „Im Plan · n Gerichte – Zum Plan" erscheint nur nach „Einplanen" und nie auf Plan und Einkauf (K3).
- Angesagt wird eine Meldung über `#hinweis` (12.1).

### 3.8 Farbe und Wörter (S11)

Ein Wort: „abgelaufen". Eine Farbe: Rot #B3261E heißt „Timer abgelaufen" und kommt sonst nirgends vor. Warnungen (Termin nicht zu halten, Ofen belegt) stehen mit Warnsymbol halbfett in #111. Unter den Handlungsknöpfen ist allein die Hauptaktion schwarz gefüllt; Auswahlzustände (gewählte Kapsel, gewählter Tag, Haken) bleiben dunkel. Laufende Timer und Meldungen sind hell. „fertig" steht an keinem Timer.

---

## 4. Portionen und Mengen

### 4.1 Eine Portionszahl je Gericht (S16; Entscheidung 7)

- **Rezeptseite:** unter dem Kopf die Zeile „Portionen − 4 +" (52 px), darunter „Alle Zutaten" als aufklappbare Gesamtliste über alle Teile.
- **Termin-Blatt:** „Für wie viele? − 4 +". Für ein Menü setzt sie die Zahl für alle Gerichte des Termins. Stehen dort verschiedene Zahlen, zeigt die Zeile „6 · 6 · 2"; der erste Tipp auf − oder + gleicht alle an die größte an.
- **Plan, Esstag:** „Essen 19:00 · 6 Portionen", bei Abweichung „Portionen: 6 · 6 · 2" (tippbar, öffnet das Termin-Blatt). Ein Gericht, das zu einem bestehenden Termin kommt, übernimmt dessen Zahl mit Meldung.
- **Sonst wird die Zahl gezeigt, nicht gestellt:** Teilseite, Gerichtzeile im Einkauf, Bereitstellen, Kochmodus („Dieser Schritt · 6 Portionen"), sobald sie von der Basis abweicht. Der Regler auf der Teilseite entfällt.
- Verlässt ein Gericht den Plan, gilt wieder die Basisportion.

### 4.2 Keine Basismenge mehr auf der Karte (B7)

Jede Mengenzahl in `text`, `hinweis`, `fertig` und `vorab.hinweis` gehört zu genau einer Art. Der Zusatz „(für 2 Portionen)" entfällt.

| Art | Beispiel | Verhalten |
|---|---|---|
| Menge einer Zutat des Teils | „**3,2 g** Blattgelatine" | wird umgerechnet und gerundet wie die Zutatenzeile |
| Zeit, Stufe, Temperatur, Länge, „-mal", „Portionen", Gerätegröße | „**45 Minuten**", „**92 °C**", „**1 cm**", „0,5-l-Siphon" | bleibt |
| Angabe mit „je" oder „pro" | „je Portion **2** Quadrate" | bleibt |
| Mitwachsende Zahl `{…}` | „auf ca. **{120} ml** einkochen" | rechnet mit dem Portionsfaktor; ohne Einheit aufgerundet, mit Einheit gerundet wie Zutaten |

- `pruefen.mjs` meldet jede andere Mengenzahl, fett oder nicht, auch Zahlwörter („zwei davon"). Zunächst als Warnung; nach dem Rezeptdurchgang als Fehler. Was absichtlich stehen bleibt, wird als `{=2}` geschrieben.
- Schreibregeln: Stückzahlen je Portion („je Portion **2** Quadrate", „jedes zweite Quadrat"). Wiederholtes als ein Schritt mit „je" („je Seite **1,5–2 Minuten**"); ein Dabeibleib-Timer lässt sich auf derselben Karte beliebig oft neu starten.
- Eine Hilfsfunktion löst `{…}` überall auf, auch in `bauen.mjs` (Teilen-Seite), im Ablauf-Blatt und in der Suche.
- Beim Bereitstellen steht ab 1,5-facher Menge: „Größere Menge: Aufkochen und Einkochen dauern länger. Es gilt das Fertig-Zeichen, nicht die Zeit."

### 4.3 Unteilbares (S17, K18)

- **Gezählte Zutaten** (Einheit `null`) runden auf ganze Stück, mit einer Hälfte in der Basismenge auf halbe. Der Satz rundet wie die Liste.
- **Eier in Teigen und gebundenen Massen stehen in Gramm:** „50 g Vollei" mit `vorbereitung` „1 Ei Größe M wiegt ca. 50 g", „18 g Eigelb". Sonst zerstört das Runden das Verhältnis (120 g Mehl auf 1 Ei und 1 Eigelb). Der Einkauf rechnet über `daten/umrechnung.json` in Stück zurück. `pruefen.mjs` warnt bei gezählten Eiern neben Mehl im selben Teil.
- **Rezepte mit unteilbarer Hauptzutat rechnen in ganzen Ansätzen:** neues Rezeptfeld `ansatz` (Portionen, für die ein Ansatz reicht). Gans: `"portionen": 4, "ansatz": 6`. Bis 6 Portionen bleibt **alles** beim einfachen Rezept, ab 7 wird alles verdoppelt. So wachsen Pökelsalz, Gewürze, Fond und Schmalz mit der Zahl der Gänse und nie mit den Portionen. Direkt am Regler, auch im Termin-Blatt: „1 Gans reicht bis 6 Portionen. Ab 7 wird das ganze Rezept verdoppelt."
- **Gerätegrößen** stehen als Hinweis auf der Karte, wo sie zählen, nicht in einem eigenen Feld. Espuma: „Ein 0,5-l-Siphon fasst 3 Portionen. Für mehr in zwei Durchgängen, je eine Kapsel." Der zweite Durchgang kühlt wieder 2 Stunden (Hinweis am Kühlschritt), oder man nimmt einen zweiten Siphon. „Topf- und Pfannengröße prüfen" bleibt ab doppelter Menge beim Bereitstellen.

### 4.4 Falsche Zutat auf der Karte (S18)

Passt ein Wort auf mehrere Zutaten des Teils („Butter"): Nennt der Satz eine Menge, gilt diese Zutat. Sonst entfällt eine Zutat, die ein früherer Schritt schon ganz verbraucht hat. Bleibt es mehrdeutig, zeigt die Karte zu diesem Wort nichts. Test in `schrittzutaten`.

---

## 5. Rezeptinhalte

Fehlende Zeiten und Fertig-Zeichen werden fachkundig abgeleitet, nicht zurückgefragt. Alle neuen Felder: Abschnitt 15.

### 5.1 Fertig-Zeichen als eigenes Feld (S19, K14)

Schrittfeld `fertig`: der Nebensatz nach „Fertig, wenn" (`"fertig": "die Brust im Kern 56 °C hat"`). Die Karte des Schritts und die Rückkehr- und Nachsehen-Karte zeigen „Fertig, wenn …", ohne „Vorher prüfen:". `hinweis` trägt nur noch Warnung, „dabei …" und „nicht wegwerfen" und erscheint auf der Rückkehrkarte nicht mehr. Reine Ruhe-, Kühl- und Ziehzeiten haben kein `fertig`.

### 5.2 Der Ofen als belegtes Gerät (B4, K16; Entscheidung 1; Frage 3)

Schrittfeld `geraet`: `{ "name": "ofen", "grad": 220, "art": "Ober-/Unterhitze" }` (`art`: „Umluft", „Ober-/Unterhitze", „Grill"). Angenommen ist ein Ofen. Die Belegung des Herds wird vorerst nicht geprüft (Frage 3).

**Vorheizen ist eine Wartezeit.** „Ofen auf **220 °C** Ober-/Unterhitze vorheizen." hat einen Timer von 15 Minuten, `frei: true` und `fertig` „der Ofen die Temperatur erreicht hat". Der Garschritt kann deshalb nie vor dem Ende des Vorheizens kommen. Was in der Zeit zu tun ist (einpacken, Bräter füllen), liegt per `waehrend` darin. Der Grill darf ohne eigenen Timer per `waehrend` in einer Ruhezeit von mindestens 10 Minuten liegen.

**Wie lange ein Teil den Ofen belegt.** Von seinem ersten Ofen-Schritt (dem Vorheizen) bis das Gargut heraus ist. „Heraus" heißt: Der Teil ist mit dem ersten Schritt weitergegangen, der nach seiner letzten Ofen-Wartezeit dieser Temperatur kommt und nicht in ihr liegt; endet der Teil im Ofen, mit „Weiter" auf der Nachsehen-Karte bzw. „Erledigt". Der abgelaufene Timer allein gibt den Ofen nicht frei. Herd-Schritte desselben Teils, die per `waehrend` in der Ofenzeit liegen (Gänsejus: Gemüse anrösten, ablöschen), ändern nichts.

**Regel 8 der Kochfolge: Ein Ofen-Schritt beginnt nicht, solange ein anderer Teil den Ofen mit anderer Temperatur (über 10 °C Abstand) oder anderer Art belegt.** Bei gleicher Temperatur und Art teilen sich beide den Ofen. Der Schritt wird zurückgestellt wie nach Regel 5; kommt deshalb die Pause, nennt sie den Grund: „Das Confit braucht den Ofen bei 90 °C. Er ist bis ca. 16:10 bei 220 °C belegt (Gänsejus)." Regel 1 (längste restliche Wartezeit) entscheidet, wer zuerst darf: bei der Gans die Knochen vor dem Confit. **Gezählt wird der Ofen über alle Kochvorgänge,** die laufen oder ruhen, und über wartende Teile (nicht über Liegengebliebenes): Belegt ihn ein Teil eines anderen Vorgangs (Gänsejus bei 220 °C, während das Confit eines anderen Gerichts 90 °C verlangt), wird der Schritt genauso zurückgestellt, und Pause und Warnung nennen Gericht und Teil.

**Regel 9: Vorheizen zuerst.** Ist der Ofen frei und der nächste Schritt eines Teils ein Vorheizen, kommt er vor allen Schritten ohne Timer: Er kostet einen Handgriff und spart 15 Minuten. In einem Anrichten mit Termin gilt Regel 9 erst ab dessen geplantem Beginn (6.1): Vorher wird dort weder vorgeheizt, noch gilt der Ofen als belegt, und der Ofen-Plan eines früheren Gangs hat Vorrang. Test: Gans und Schokofondant (200 °C) – die Gans kommt bei 80 °C hinein, der Fondant heizt erst danach vor.

**Abkühlen.** War der Ofen in den letzten 30 Minuten mehr als 50 °C heißer als jetzt verlangt, lautet die Vorheiz-Karte: „Ofen auf **90 °C** stellen und die Tür offen lassen, ca. **15 Minuten**." mit `fertig` „das Ofenthermometer höchstens 100 °C zeigt" (Ziel plus 10 °C). Derselbe Timer, dieselbe Schrittzahl; die Zeit zählt in der Vorausberechnung mit. „Noch nicht fertig · 5 Min. länger" gilt auch hier. Steht der Ofen schon auf der Temperatur, sagt die Karte „Der Ofen läuft schon bei 180 °C." und hat „Weiter".

**Blockade.** Ist nichts zu tun, läuft kein Timer und ist noch etwas offen, gibt die Folge den Ofen-Schritt mit der längsten restlichen Wartezeit frei; seine Karte trägt die Warnung „Der Ofen ist noch belegt (Gänsejus, 220 °C). Erst umstellen, wenn er leer ist." Der heutige Notausgang in `kochfolge.js` läuft über diese Regel. Tests: Freigabe erst nach dem Herausnehmen; Blockade.

**Sichtbar:** Im Ablauf-Blatt steht oben „Ofen: 220 °C Ober-/Unterhitze · Gänsejus · noch 24 Min. · danach 90 °C (Confit)". Die Timer-Zeile nennt „im Ofen · 220 °C". Ob zwei Bleche hineinpassen, weiß die App nicht; teilen sich zwei Teile den Ofen, steht das im Ablauf-Blatt.

Die Vorausberechnung rechnet mit denselben Regeln. Bei Spannen („60–90 Minuten", „3–4 Stunden") rechnet sie mit dem oberen Wert; `bauen.mjs` liest ihn aus dem Satz (`timerBis`), kein Feld von Hand.

### 5.3 Erst kurz vor dem Servieren (B5, S21, S22)

Ein Mittel, vorhandene Felder: Was nicht warten kann, steht im Anrichten und liegt per `waehrend` in einer Wartezeit des Anrichtens (Wasser aufkochen, Fett erhitzen, Ofen vorheizen). Ein Kennzeichen „frisch" am Teil gibt es nicht. `pruefen.mjs` warnt, wenn ein Teil mit `tage: 0`, der nicht das Anrichten ist, mit einem Brat- oder Schwenkschritt endet.

### 5.4 Feste Schritt-IDs (S44)

Jeder Schritt bekommt `id`, eindeutig im Teil („s07"), nie geändert, nie wiederverwendet. Verwiesen wird immer mit Teil: `waehrend: "jus/s08"`; im Stand `rezept/teil/schritt` (2.5). `pruefen.mjs --ids` vergibt fehlende IDs einmalig und schreibt dabei die eingefrorene Nummerntabelle. `waehrend` zeigt weiter nur auf einen früheren Schritt mit Frei-Timer. Die IDs kommen vor jeder Rezeptänderung, die Schritte einfügt (20).

### 5.5 Einzelne Rezepte

Alle sechs Rezepte wurden Schritt für Schritt gelesen. Die Texte halten die Kartenregel ein (Schritt höchstens 160, Hinweis 90 Zeichen).

**Gans** (B4, B8, S20, K17)
- *Gans pökeln:* Neuer erster Schritt: „Hals und Innereien aus der Gans nehmen. Hals, Herz und Magen abgedeckt kalt stellen, die Leber getrennt." Hinweis: „Leber nicht in die Jus (bitter): binnen 1 Tag braten oder einfrieren." Nach dem Abziehen des Bauchfetts: „Rückgrat, Flügel und Bauchfett abgedeckt kalt stellen." Hinweis: „Kommen morgen in Jus und Confit." Vor dem Kaltstellen der Krone: „Hände, Brett und Schere heiß waschen."
- *Gänsejus:* Neuer erster Schritt „Ofen auf **220 °C** Ober-/Unterhitze vorheizen." (Timer 15, frei). Dann: „Rückgrat, Flügel, Hals, Herz und Magen **45 Minuten** bei **220 °C** rösten." mit `fertig` „die Knochen tiefbraun sind". Herz und Magen haben damit ihren Schritt. Auslassen, Anrösten und Ablöschen bleiben per `waehrend` in der Röstzeit; der Ofen ist erst frei, wenn „Knochen und Fond dazugeben" getan ist. Schluss: „Jus auf ca. **{250} ml** einkochen, ca. **30 Minuten**." (Timer 30, dabeibleiben), `fertig` „die Jus den Löffelrücken überzieht". `vorab.hinweis`: „abkühlen lassen, binnen 2 Std. kalt stellen; vorm Servieren aufkochen".
- *Confierte Keulen:* „Mit **500 g** Gänseschmalz bedecken." Dann die Vorheiz-Karte 90 °C (erst ab Stufe 8; sie wird nach dem Rösten von selbst zur Abkühl-Karte; bis dahin gilt Stufe 3a: Der Teil hat dort `braucht: ["poekeln", "jus"]`, und seine Schritte liegen per `waehrend` im Ziehen der Jus). Dann neu: „Das ausgelassene Gänsefett dazugießen (oder mehr Schmalz), bis die Keulen bedeckt sind." (das Fett entsteht erst während des Röstens). Garen 3–4 Stunden mit `fertig` „sich das Fleisch leicht vom Knochen löst".
- *Brust und Anrichten,* neu geordnet. Die 45 Minuten Raumtemperatur aus Fassung 1 entfallen: Keulen stecken kalt in festem Schmalz und würden unter dem Grill innen nicht heiß.
  1. „Ofen auf **80 °C** Ober-/Unterhitze vorheizen und den Bräter mit den Keulen hineinstellen." Timer 40, frei, `fertig` „das Schmalz weich ist" (in 15 Minuten wird Schmalz aus dem Kühlschrank im kalten Ofen nicht weich).
  2. bis 4. (per `waehrend` darin) Würzung abtupfen · Krone in die kalte Pfanne · **10 Minuten** auf **Stufe 5** Fett auslassen.
  5. „Keulen aus dem weichen Schmalz heben, abtropfen lassen und mit der Haut nach oben auf ein Blech setzen."
  6. „Krone und Keulen bei **80 °C** garen, bis die Brust **56 °C** im Kern hat, ca. **60–90 Minuten**." Timer 60, frei, `fertig` „die Brust im Kern 56 °C hat", Hinweis „Fühler in die dickste Stelle der Brust, nicht an den Knochen."
  7. „Krone und Keulen herausnehmen und **15 Minuten** ruhen lassen." Timer 15, frei.
  8. (per `waehrend` in der Ruhezeit) „Den Ofen auf **250 °C** Grill stellen."
  9. „Krone und Keulen (Haut oben) **6–10 Minuten** unter dem Grill knusprig grillen." Timer 6, dabeibleiben, `fertig` „die Haut knusprig und die Keule am Knochen heiß ist (mind. 70 °C)", Hinweis „Brust im Kern 58–60 °C".
  10. bis 12. Jus aufkochen · Butter einschwenken · tranchieren, wie heute.
- `"ansatz": 6` (4.3).

**Eigelb-Raviolo** (B5, B7, S18, S21, S40, K17, K18)
- *Kräuterseitlinge:* Der Teil behält nur Putzen, Schneiden, Einritzen. Braten und Arrosieren wandern mit Öl, Butter und Thymian ins Anrichten.
- *Ravioli und Anrichten:* „Teig ca. **1 mm** dünn ausrollen und je Portion **2** Quadrate à **13 cm** schneiden, abdecken." · „Auf jedes zweite Quadrat einen Ring Füllung spritzen, innen ca. **4 cm** frei." · „Auf bemehltem Tuch kalt stellen, höchstens **2 Stunden**, sonst weicht der Teig durch." (Höchstangabe, kein Timer). Danach neu:
  1. „Im größten Topf reichlich Wasser mit **10 g** Salz je Liter auf **Stufe 9** aufkochen." Timer 15, frei, `fertig` „das Wasser sprudelnd kocht".
  2. In dieser Wartezeit per `waehrend`, in dieser Reihenfolge: Pilze je Seite **4 Minuten** braten und arrosieren (zusammen 10–12 Minuten) · Püree auf **Stufe 2** erwärmen · zuletzt Jus aufkochen, binden, **30 g** kalte Butter einschwenken, mit Balsamico abschmecken („Nicht mehr kochen.").
  3. „Das Wasser auf **Stufe 3–4** stellen, es soll nur sieden." Hinweis: „In sprudelndem Wasser platzen die Ravioli."
  4. Ravioli einlegen und weiter wie heute; „**{2} EL** Nudelwasser"; „mit den **20 g** aufgeschäumter Butter überglänzen".
  Die montierte Jus steht so nur die wenigen Minuten bis zum Anrichten, die Pilze sind nicht mehr zwei Stunden alt.
- *Pilz-Portwein-Jus:* „auf ca. **{120} ml** einkochen". Hinweis am Füllschritt: „Ab 4 Portionen in zwei Durchgängen: Der Topf darf nur zu zwei Dritteln voll sein."
- *Nudelteig:* „50 g Vollei" und „18 g Eigelb" statt gezählter Eier (4.3).
- *Marinierter Sellerie:* Zitronensaft (1 TL) und Salz (1 Prise) in die Zutaten.
- Zugekaufter Nudelteig erscheint beim Bereitstellen (8).

**Rote Bete** (S23, S40, K15, K16)
- *Bete in Salzkruste:* Vorheizen 180 °C als Wartezeit (Timer 15, frei); Waschen und Einpacken per `waehrend` darin. Backen mit `fertig` „der Kern 92–95 °C hat (Fühler durch die Kruste)".
- *Espuma:* Zutat „Sahnekapsel" (1, gezählt und nicht `fest`: zwei Durchgänge brauchen zwei), Gerät „Sahnesiphon 0,5 l", am Füllschritt der Siphon-Hinweis aus 4.3.
- *Dillöl:* neuer erster Schritt „Topf mit Wasser aufkochen, Schüssel mit Eiswasser richten." (Timer 5, frei, `fertig` „das Wasser kocht"); Dillspitzen beiseitelegen per `waehrend` darin.
- *Lack:* „auf ca. **{40} ml** sirupartig einkochen".
- *Anrichten:* „Den Apfel fein würfeln." wird erster Schritt, vor dem Glasieren. Vor dem Aufspritzen: „Siphon kopfüber **3–5-mal** kräftig schütteln und eine Probe ins Glas spritzen."
- K15: Regel 2 wird genauer: Können mehrere Teile weitergehen, kommt der mit der längsten restlichen Wartezeit. Test: Der Siphon steht kalt, bevor 50 Minuten Arbeit vergangen sind.

**Wiener Schnitzel** (B7, S22). Den Teil „Petersilienkartoffeln" gibt es nicht; die Teile sind Salzkartoffeln, Schnitzel klopfen, Backen und Anrichten. Das Klopfen liegt schon ganz in der Kochzeit der Kartoffeln. Das Anrichten wird:
1. „Butterschmalz in der Pfanne auf **Stufe 6** schmelzen, **1 cm** hoch, und auf **170 °C** erhitzen, ca. **8 Minuten**." Timer 8, frei, `fertig` „das Thermometer 170 °C zeigt". Der Satz bekommt den Zusatz „Die Pfanne darf höchstens halb voll sein." (zusammen unter 160 Zeichen). Hinweis: „Fett nie allein lassen. Ab {=3} Schnitzeln jetzt den Ofen auf 80 °C stellen." (77 Zeichen).
2. Per `waehrend` darin: Butter aufschäumen · Kartoffeln **2 Minuten** schwenken · Petersilie unterheben, salzen, zugedeckt auf **Stufe 2** warm halten. Die Kartoffeln stehen so nur während des Backens. Der Ofen zum Warmhalten ist kein eigener Schritt, hat kein `geraet` und keinen Timer: Er hält das Panieren nie auf und zählt nicht zur Ofen-Belegung.
3. „Schnitzel nacheinander: je eines beidseitig leicht salzen, in Mehl wenden, abklopfen, durch das Ei ziehen und in den Bröseln wenden." Hinweis: „Brösel nicht andrücken. Das nächste erst panieren, wenn das vorige aus der Pfanne ist."
4. „Sofort ins Fett gleiten lassen und je Seite **1,5–2 Minuten** unter Rütteln goldbraun backen, dann auf Küchenpapier legen." Timer 1,5, dabeibleiben, neu startbar. Hinweis: „Nächstes: 170 °C abwarten, dann wie eben panieren. Ab {=3}: Fertige bei 80 °C warm halten."
5. Servieren wie heute.
Butterschmalz bekommt `skalierung: "fest"`. Die Rezeptnotiz „Nicht im Ofen warm halten und nicht abdecken" wird in 3a angeglichen: „Bis zwei Schnitzel wartet das erste ca. 5 Minuten auf dem Gitter. Ab drei bei 80 °C im Ofen warm halten, nie abdecken."

**Panna cotta** (B7)
- „**3,2 g** Blattgelatine auf der Feinwaage nachwiegen." Mit dem vollen Namen der Zutat wird die Menge umgerechnet und die Zutat steht auf der Karte. Hinweis: „Ein Blatt wiegt je nach Marke {=1,7–2} g." (bleibt bei jeder Portionszahl stehen).
- „Je Portion **1** Förmchen (**150–180 ml**) hauchdünn mit Öl auspinseln." Geräte: „Förmchen (150–180 ml), je Portion eines".
- Vanilleschote ohne `skalierung: "fest"`; sie rundet auf halbe.
- Himbeersauce: „Es sollen ca. **{110} ml** sein."

**Glasiertes Huhn mit Hoisinsauce** (K19; in Fassung 1 fälschlich dem Raviolo zugeordnet). Neuer erster Schritt der Marinade: „**250 g** Hähnchenfleisch in **1 cm** große Würfel schneiden." Hinweis: „Danach Brett und Messer heiß spülen." Eiweiß: `vorbereitung` „etwa ¼ Eiweiß".

**Durchgang durch alle 111 Rezepte** (20, Stufe 7b): setzt `fertig`, `geraet`, `{…}`, `kuerzel` und sucht dieselben Fehlerarten: Rohes ohne Kühlschritt, Zutaten, die verschwinden, Erhitzen ohne Vorheizen, Wasser und Fett zu spät, Warmhalten über 15 Minuten, Zutaten im Satz, die in der Liste fehlen, gezählte Eier in Teigen, heiße Teile ohne Abkühlhinweis.

---

## 6. Plan und Menü

### 6.1 Das Menü kochen (S24; Entscheidung 4)

Der gemeinsame Kochvorgang eines Termins (2.1) ordnet so:

- **Gänge.** (Seit 30.12.2026 lässt sich das im Blatt „Menü“ ändern, siehe `konzept-menueplan.md`; ohne eigene Angabe gilt:) Die Kategorie bestimmt den Gang: Vorspeise, Hauptspeise, Dessert. Beilagen und Soßen gehören immer zum Gang der Hauptspeise und werden mit ihr serviert (bei zwei Hauptspeisen zu der, die im Plan vor ihnen steht; ohne Hauptspeise bilden sie zusammen einen Gang). Nur zwei Vorspeisen, zwei Hauptspeisen (Raviolo und Gans) oder zwei Desserts sind zwei Gänge nacheinander, in der Reihenfolge des Plans. Innerhalb eines Gangs füllen die Anrichten einander die Wartezeiten. Backen und Fonds haben keinen Gang.
- **Servierzeit.** Der erste Gang hat die Essenszeit des Termins, jeder weitere 30 Minuten später, das Dessert 45 Minuten nach dem Gang davor. Plan (Esstag) und Bereitstellen zeigen die Zeiten schon vor dem Kochen: „Vorspeise 19:00 · Gans 19:30 · Dessert 20:15".
- **Anrichten und Vorbereitung.** Das Anrichten eines Gerichts ist sein Teil mit `tage: 0`, der andere braucht (gibt es mehrere, der letzte; hat das Gericht nur einen Teil, dieser). Alles andere ist Vorbereitung, auch Teile mit `braucht` wie Gänsejus und Confit.
- **Folge.** Zuerst läuft die Vorbereitung aller Gerichte im Wechsel. Jedes Anrichten wird **rückwärts von seiner Servierzeit** geplant: Es beginnt zur Servierzeit minus seiner Dauer (Arbeit und Wartezeiten, bei Spannen der obere Wert). Die Ofenzeit der Gans (bis 90 Minuten) beginnt also vor und während der Vorspeise.
- **À la minute.** Das Schlussstück eines Anrichtens ist alles nach dem Ende seiner letzten Frei-Wartezeit von mindestens 10 Minuten; Schritte, die per `waehrend` in ihr liegen, gehören nicht dazu. Gesperrt ist nur das Schlussstück eines **späteren** Gangs: Es beginnt erst, wenn der vorige Gang serviert ist. Das Schlussstück eines früheren Gangs darf und soll in den Wartezeiten späterer Gänge liegen: Die Rote Bete wird angerichtet, während die Gans im Ofen ist. Dass kein Gang zu früh fertig ist, leistet die Rückwärtsplanung. Test: Rote Bete und Gans.
- **Gang-Karte.** Zwischen zwei Gängen steht eine Karte ohne Timer: „Vorspeise servieren. Die Gans ist gegen 19:35 fertig." mit „Weiter"; die Zeit kommt aus der Vorausberechnung. Laufende Timer läuten auch beim Essen.
- **Kopf.** Kommen Teile aus mehreren Gerichten vor, steht hinter dem Teil das Gericht („Pilz-Portwein-Jus · Eigelb-Raviolo").

**„Anfangen um".** Gerechnet wird nur, was am Esstag offen ist. „Anfangen um" = Beginn des ersten Anrichtens minus Dauer der Vorbereitung im Wechsel minus Puffer (10 %, mindestens 10 Minuten). Schritte ohne Timer sind geschätzt; es ist ein Vorschlag und heißt so.
- Plan, Esstag: „Anfangen um 15:25 · Essen 19:00". Termin-Blatt: „Anfangen gegen 15:25"; liegt das schon in der Vergangenheit, steht dort die Warnung aus 6.2. Bereitstellen: „Anfangen um 15:25" oder die Warnung.
- Wer früher anfängt, bekommt die Pause „Alles vorbereitet. Anrichten ab 18:35." mit hell „Jetzt schon weiter".
- Das gilt auch für ein einzelnes Gericht mit Termin heute.

### 6.2 Arbeit und Dauer (S25, K5; Entscheidung 6; Frage 5)

- **Je Teil:** „25 Min. Arbeit · 2 Std. 30 Min. insgesamt"; sind beide gleich, nur „25 Min.".
- **Je Tag:** „50 Min. Arbeit · 3 Std. 20 Min. insgesamt". „Insgesamt" reicht bis zum **letzten Handgriff** des Tages. Eine Wartezeit am Ende eines Teils, die nur bis zum nächsten Plantag fertig sein muss (kühlen, pökeln), zählt nicht mit, sondern steht dahinter: „danach kühlt die Panna cotta bis morgen 7:30".
- **Heute:** zusätzlich „jetzt begonnen fertig gegen 21:40".
- **Warnung** (Warnsymbol, halbfett #111, feste Zeile mit `role="status"`): am Esstag „So wird es ca. 20:10 statt 19:00." (ist der belegte Ofen der Grund, nennt sie ihn); an einem Vorbereitungstag nur, wenn ein Teil nicht rechtzeitig fertig würde für den Teil, der ihn braucht: „Die Panna cotta wird erst Sa 14:00 fest, gebraucht wird sie Sa 13:00." Ein Freitag, an dem alles nach Plan über Nacht kühlt, warnt nicht.
- Überall das Format aus `dauer()`: „3 Std. 20 Min.", nie „285 Min." (K5).
- Dieselbe Rechnung gilt für die 6-Stunden-Grenze in 6.7, die Filter in 9.2 und, falls Frage 5 bejaht wird, für `zeiten.gesamt` (erster bis letzter Handgriff über alle Tage) und `zeiten.amTag` (letzter Tag bis zum Servieren).

### 6.3 Termin verschieben (S26)

Von Hand gelegte Tage behalten ihren Abstand zum Termin. Geht das nicht, fällt der Teil auf den Vorschlag zurück. Immer erscheint die Meldung „Termin Mo 28.12. · Jus neu gelegt auf Sa · Rückgängig".

### 6.4 Termin-Blatt und Planseite (S27, S28, K1, K2)

- Tagesreihe: 8 Wochen, rollt zum gewählten Tag, er ist dunkel gefüllt. Am Monatswechsel steht der Monat über dem Tag; Tage außerhalb der laufenden Woche tragen Datum und Monat („Sa 2.1."). Letzter Eintrag „Anderes Datum" (Datumsauswahl des Systems). Ist die vorgewählte Uhrzeit heute vorbei, ist morgen vorgewählt.
- Knöpfe wie in der Aktionsreihe: rechts dunkel „Termin setzen" („Termin ändern"), links hell „Aus dem Plan nehmen" und „Ohne Termin". Keine unterstrichenen Textlinks.
- Darüber „Für wie viele?" (4.1) und „Anfangen gegen …" (6.1).
- **Planseite, „Noch ohne Termin":** Die Gerichte tragen den Text „ohne Termin". Darunter steht eine helle, klar tippbare Zeile mit Kalendersymbol „Gemeinsamen Termin setzen" (weiß, 52 px); sie öffnet das Termin-Blatt für alle Gerichte ohne Termin. Die blassgraue Schaltfläche entfällt.
- **Planseite, Ende:** Listenzeile „Sichern und übertragen" (10.1). „Rezept hinzufügen" bleibt oben rechts.

### 6.5 Teilseite und Gerichtseite (S29, S30, K9; Frage 4)

- Kommt man aus dem Plan, steht unter dem Namen „Heute dran" oder „geplant für Sa 26.12." (der Tag des Teils) mit dem Erledigt-Haken.
- Aktionsreihe der Teilseite: siehe Frage 4.
- Gerichtseite: je Teil eine Zeile wie im Plan (6.6); am Ende die Listenzeile „Aus dem Plan nehmen" (mit „Rückgängig").

### 6.6 Plan „Heute" (S31)

Gegliedert nach Gericht: eine Zwischenzeile je Gericht (Foto, 64 px, Name, „Essen heute 19:00 · 6 Portionen" oder „für Mi 30.12."; ist etwas überfällig, steht dort „überfällig"). Darunter die Teile **zweizeilig mit Foto oder Kreis, 64 px:** Name, darunter „25 Min. Arbeit · 2 Std. 30 Min. insgesamt" bzw. „wartet · fertig gegen 18:40". Der Gerichtsname wird nicht wiederholt. Der Haken rechts hat eine eigene Trefferfläche (64 × 64 px, 24 px Abstand zum Zeilenlink, wie K6). Erledigte Teile rücken ans Ende des Gerichts. Dasselbe Zeilenformat gilt auf der Gerichtseite und beim Bereitstellen.

### 6.7 „Kochen" bei einem künftigen Gericht (S39, S41, Widerspruch 6)

Die Sackseite „Für heute steht nichts an" entfällt. Bereitstellen öffnet mit der Teilwahl. Vorauswahl:
1. Ist laut Plan heute etwas fällig oder überfällig: genau das (beim Menü für alle Gerichte des Termins; bei „Teil kochen" nur dieser Teil, 2.1). Wartende Teile sind nie vorgewählt (2.3).
2. Sonst, mit Termin in der Zukunft: nichts. Überschrift „Für heute steht nichts an. Was willst du vorkochen?"; jeder Teil nennt seinen Plantag; „Los geht's" ist gesperrt, bis etwas gewählt ist.
3. Ohne Termin: alle Teile, wenn die Folge bis zum letzten Handgriff höchstens 6 Stunden dauert. Sonst nur die Teile mit dem größten Vorlauf, darüber „Dieses Gericht kocht man über 3 Tage. Vorgewählt ist der erste Tag."

---

## 7. Einkauf

### 7.1 Eine Liste, zwei Ansichten (S33, S36; Entscheidung 5)

Im Seitenkopf steht der Umschalter „Bestellen · Im Laden" (`role="group"`, `aria-pressed`); er sieht anders aus als „Selbst machen / Zukaufen". Die gewählte Ansicht und der Rollstand werden auf dem Gerät gemerkt: Neustart und Reiter „Einkauf" zeigen die zuletzt benutzte.

**Bestellen** (wie heute): Gerichte als Zeilen mit Foto und Haken – sie bleiben, eingeklappt wird nichts (Festlegung vom 25.12.) –, Entscheidungen „Selbst machen / Zukaufen", Liste mit eckigen Kästchen. Haken heißt „brauche ich". Was schon im Wagen liegt, steht ohne Kästchen mit „im Wagen". Picnic und Bring bekommen nur Offenes.

**Im Laden:**
- nur offene Zeilen, nach Abteilung in der Reihenfolge des Ladens; keine Gerichte, keine Entscheidungen, keine Aktionsreihe (Widerspruch 9). Abteilungen und „Im Wagen" sind `h2`.
- Zeile 52 px (Gestaltungsregel), Menge links, Name; sie ist ein `button` mit `aria-pressed` „im Wagen".
- Ein Tipp streicht durch. **Die Zeile bleibt 1 Sekunde an ihrem Platz und rückt dann** in die Gruppe „Im Wagen"; während der Bewegung und 0,5 s danach nimmt die Liste keinen Tipp an. Der Fokus bleibt an der Stelle. `status` sagt „Portwein im Wagen, 14 von 31". Ein Tipp in „Im Wagen" holt zurück.
- Durchgestrichen, grau (#5C5C5C) und nach unten gerückt: drei Merkmale.
- Oben „Zu Hause prüfen: 12 Zutaten aus dem Vorrat ›" (Vorratsliste mit Mengen; ein Tipp setzt die Zutat offen auf die Liste).
- Kopf: „14 von 31 im Wagen". Der Bildschirm bleibt wach.

**Abteilungen:** `daten/abteilungen.json` (Reihenfolge und Zuordnung je Zutatenname; Start: Obst und Gemüse · Brot · Fleisch und Fisch · Kühlregal · Tiefkühl · Trockenwaren · Konserven und Saucen · Gewürze und Öl · Getränke · Sonstiges). Die Reihenfolge ändert Sören in der Datei.

### 7.2 Zustände rechnen mit Mengen (S32)

Je Zeile (Name und Kaufeinheit) merkt sich die App, **welche Menge gedeckt ist**, als zwei Zahlen: „habe ich" (in Bestellen abgewählt) und „im Wagen". Offen ist der Bedarf minus beides.
- Kommt ein Gericht dazu und wächst der Bedarf, erscheint der Rest als offene Zeile, in beiden Ansichten: „noch 250 g Zwiebeln (150 g hast du)". Nichts Nachgekommenes geht verloren.
- Gedecktes ändert sich nur durch eine echte Planänderung, in der Aktion selbst und nie beim Zeichnen. Ist ein Teil gekocht, sinkt es um genau dessen Menge: 400 g Zwiebeln im Wagen, Gericht A mit 150 g gekocht, für B bleiben 250 g gedeckt. Verlässt ein Gericht den Plan, sinken die Portionen oder wird auf Zukaufen umgestellt, wird es nur auf den neuen Bedarf begrenzt. Gekürzt wird zuerst „habe ich".
- **Der Haken eines Gerichts im Einkauf ändert nur die Anzeige:** Haken weg und wieder hin verliert weder „habe ich" noch „im Wagen". Braucht kein Gericht im Plan die Zeile mehr, wird ihr Zustand vergessen; „habe ich" gilt also nicht für nächste Woche.
- Zutaten ohne Menge (Salz) haben nur ja oder nein, bis die Zeile verschwindet.
- Rechnet `umrechnung.json` eine Zeile in eine andere Einheit um, wird das Gedeckte mit umgerechnet.
- Die Liste für ein einzelnes Rezept („Kaufen" ohne Plan) hat denselben Aufbau und einen eigenen Zustand je Rezept; er verfällt 7 Tage nach der letzten Änderung.

### 7.3 Vorauswahl der Gerichte (S37; Entscheidung 9)

Vorgewählt sind Gerichte mit Termin in den nächsten 7 Tagen und alle ohne Termin. Spätere haben keinen Haken und die Unterzeile „erst Sa 9.1. · später einkaufen". Eine eigene Wahl gilt, bis das Gericht den Plan verlässt. Kopf: „3 von 4 Gerichten".

### 7.4 Doppelte Posten und Vorrat (S35)

- Gleicher Name mit verschiedener Einheit ist ein Fehler in `pruefen.mjs`, außer `daten/umrechnung.json` kennt die Umrechnung („Zwiebeln": 1 Stück = 80 g; „Vollei": 50 g = 1 Ei). Der Einkauf zeigt dann eine Zeile in der Kaufeinheit.
- Gleiches Hauptwort („Rotwein" und „Rotwein, trocken") ist eine Warnung; im Durchgang wird angeglichen.
- „Aus dem Vorrat" zeigt Mengen. „Eigelb, sehr frisch" kommt aus `daten/vorrat.json` heraus. Kaufgewicht steht im Namen: „Gans, 4,5–5 kg".

### 7.5 Bring und Picnic (S34, K7; Frage 6)

Bring: Frage 6. Picnic: Der Knopf bleibt „An Picnic"; danach die Meldung „Liste kopiert. In Claude einfügen – Claude füllt den Picnic-Warenkorb." (bleibt nach 3.7 stehen).

---

## 8. Bereitstellen (S38, S39, S40)

- Reihenfolge: Kopf (Titel, „für 6 Portionen", „Im Wechsel ca. … · fertig gegen …" oder „Anfangen um …") · feste Zeilen zu Ton und Wachhalten (3.4) · Teile als Zeilen mit rundem Haken (6.6) · „Geschirr und Geräte" · Zutaten je Teil. Kommt man mit Vorauswahl aus dem Plan, ist die Teilwahl eine Zeile „3 Teile gewählt · ändern".
- Der Bildschirm bleibt wach. Läutet ein Timer, steht die Ablaufzeile über „Los geht's".
- Ein zugekaufter Teil steht als Zutat beim Teil, der ihn braucht: „Nudelteig, frisch · 200 g", abhakbar.
- Vorauswahl: 6.7. Laufendes Kochen: 2.4.

---

## 9. Rezepte finden

### 9.1 Suche (S43, K26)

- Suchwort und Text werden vereinheitlicht (Kleinschreibung; ä/ae/a, ö/oe/o, ü/ue/u, ß/ss).
- Mehrere Wörter werden einzeln gesucht, alle müssen vorkommen.
- Gesucht wird in Titel, Untertitel, Kategorie, Merkmalen, **Teilnamen** und Zutatennamen, ab 3 Zeichen auch **im Wortinneren** („Suppe" findet „Kürbissuppe", „Lachs" findet „Räucherlachs"). Treffer am Wortanfang stehen weiter oben. Geräte und Schritttexte zählen nicht („schnell" findet nicht mehr „Schnellkochtopf").
- Oberbegriffe: `app/js/modell/oberbegriffe.js` („Fisch": Lachs, Garnelen …).
- Trefferzahl und „Nichts gefunden" in einer Zeile mit `role="status"`.

### 9.2 Schnell etwas für heute Abend (S42)

- **Eine** rollbare Kapselreihe unter dem Suchfeld: die vorhandenen Kategorien, ein Trennstrich, dann höchstens vier Filter („bis 30 Min.", „bis 60 Min.", „vegetarisch", „vorbereitbar"). Eine Auswahlform für alle: gewählt ist dunkel gefüllt wie heute; `aria-pressed`, die Reihe ist eine benannte Gruppe.
- Die Zeit ist die Gesamtzeit von jetzt bis zum Servieren (Sören, 29.12.2026; vorher die Dauer am Tag). Die Listenzeile zeigt sie: „45 Min." oder, mit Vorbereitung an einem früheren Tag, „18 Std. · am Tag 10 Min.". Zeitfilter zeigen nur Vorspeise, Hauptspeise, Dessert und Beilage, solange keine andere Kategorie gewählt ist.
- Mit Zeitfilter ist die Liste nach Dauer sortiert, sonst alphabetisch.
- „vegetarisch" wird im Durchgang als Merkmal gesetzt; es bleibt bei höchstens drei Merkmalen je Rezept.

### 9.3 Eigenes Wissen (S45)

Rezeptseite, unter den Notizen: fünf Sterne (`role="radiogroup"` „Bewertung", je Stern „3 von 5 Sternen", gefüllt oder Umriss, 44 px, ein Weg zurück auf „keine Bewertung"), „Zuletzt gekocht: 24.12.2026 (3-mal)", Feld „Meine Notiz" (höchstens 280 Zeichen). „Fertig" trägt das Datum ein. Jeder Eintrag merkt sich, wann er geändert wurde (10.1).

---

## 10. Daten und Geräte

### 10.1 Sichern und übertragen (B9; Entscheidung 2)

**Einstieg:** Listenzeile „Sichern und übertragen" am Ende der Planseite. Das Blatt hat vier Zeilen und einen Statusblock.

1. **Plan aufs andere Gerät.** Zuerst der kurze Weg: „Kopieren" – auf dem anderen Gerät in der App „Plan übernehmen" (iPhone und iPad teilen die Zwischenablage; am Gerät zu prüfen). Darunter QR-Code und „Link teilen".
2. **Plan übernehmen.** Liest einen kopierten Link aus der Zwischenablage oder aus einem Textfeld mit sichtbarer Beschriftung.
3. **Sicherung speichern.** Datei `rezepte-stand-2026-12-26.json` über das Teilen-Menü.
4. **Sicherung laden.** Dateiauswahl.

**Was übertragen wird.** Der Link trägt Plan, Portionen, Erledigtes, Kochvorgänge, Timer mit Endzeit und Einkaufszustände. Er trägt **nie** Sterne, Kochdaten und Notizen, und das Übernehmen fasst sie auf dem Zielgerät **nicht an**: Was die Übergabe nicht mitbringt, löscht sie nicht. Die Sicherungsdatei enthält alles; beim Laden werden Plan, Portionen, Einkauf und Kochstand ersetzt, Sterne, Kochdaten und Notizen je Rezept zusammengeführt (der neuere Eintrag gewinnt).

**Übernehmen.** Vor dem Ersetzen zeigt das Gerät beide Seiten: „Vom anderen Gerät: 3 Gerichte, Kochen läuft (Schritt 14 von 34), 2 Timer. Dieses Gerät: 1 Gericht – wird ersetzt. Deine Notizen und Sterne bleiben." Knöpfe: dunkel „Übernehmen", hell „Abbrechen". Der alte Stand bleibt als Kopie liegen; die Meldung danach hat „Rückgängig". Auf dem sendenden Gerät bietet das Blatt danach an: „Hier Kochen und Timer beenden", sonst läuten beide.

**Prüfung des Eingefügten.** Ein Link und eine Datei sind fremde Eingabe. Sie tragen die Formatnummer (11.2) und laufen durch dieselbe Formprüfung und dieselbe Umwandlung wie der Stand beim Laden. Ein neueres Format wird abgelehnt: „Das andere Gerät hat eine neuere Fassung der App. Erst hier neu laden." Unlesbares ändert nichts.

**Technik:** kurze Schlüssel, gepackt mit `CompressionStream` (wo es fehlt: ungepackt oder nur Datei), als Text hinter `#/uebernahme/`; was hinter `#` steht, geht an keinen Server. Den QR-Code erzeugt `js/dienste/qr.js` (kein Paket), getestet gegen feste Referenzmuster; das Bild hat einen Alternativtext, der auf „Link teilen" verweist.

**Grenzen, ehrlich gesagt:**
- **Kein Abgleich.** Nach der Übergabe laufen beide Geräte getrennt weiter; das Blatt sagt das in einem Satz.
- **Länge.** QR-Code bis 1200 Zeichen. Ist der Stand länger, fallen zuerst die Bereitstellen-Haken weg, dann die Einkaufszustände; das Blatt nennt, was fehlt. Darüber nur „Kopieren" und „Link teilen", über 8000 Zeichen nur die Datei. Weil Sterne und Kochdaten nie im Link sind, wächst er nicht mit den Monaten.
- **Safari und Home-Bildschirm haben getrennte Speicher.** Ein gescannter QR-Code öffnet Safari. Die Übernahme-Seite sagt das und bietet „Hier übernehmen" und „Kopieren", danach in der App „Plan übernehmen".
- **Safari kann löschen.** Wer die App nur in Safari nutzt, sieht im Blatt: „Du nutzt die App in Safari. Zum Home-Bildschirm hinzufügen und nur dort nutzen, sonst kann Safari die Daten nach 7 Tagen löschen."

**Statusblock:** „Letzte Sicherung: 12.12.2026", „Speicher dauerhaft: ja / nein" (`navigator.storage.persist()` wird beim ersten Einplanen angefragt), Fassung der App mit Datum, bei wartender Fassung „Neue Fassung liegt bereit · Jetzt wechseln" (11.1).

### 10.2 Zwei Fenster (B10)

- Jeder gespeicherte Stand trägt die laufende Nummer `z.nr`. **Geprüft wird beim Schreiben, in `kern/zustand.js`:** Steht im Speicher eine höhere Nummer als die eigene, schreibt `speichern()` nicht, sondern **bricht die ganze Handlung ab**: Es wirft eine Ausnahme, die erst an den Einstiegen gefangen wird (`buehne` für Aktionen, dazu Wischen, Balken, „Rückgängig" und Timer-Takt). Dort wird `z` aus dem Speicher gefüllt und neu gezeichnet. So läuft kein weiterer Schritt derselben Handlung, auch wenn sie mehrmals speichert (`schliesseAb` mit `beendeTimer` und `starteTimer`, `fertigGekocht` je Teil); ein alter Tipp landet nie auf dem neuen Stand. Die Meldung sagt: „In einem anderen Fenster wurde etwas geändert. Bitte noch einmal tippen."
- Das gilt für jeden Weg, weil jeder über `speichern()` läuft: Aktionen, Wischen, Balken, „Rückgängig", Betreten und Verlassen, Timer-Takt.
- Bei `storage`-Ereignis, `visibilitychange` und `pageshow` liest die App den Stand neu und zeichnet neu.
- Tests: abwechselnd „Einplanen" in zwei Zuständen (beide Gerichte bleiben); „Weiter" in A, dann in B ein „Weiter", das einen Timer startet (nichts davon wird geschrieben, kein Schritt ungesehen abgehakt); „Rückgängig" und Timer-Takt auf veraltetem Stand.

### 10.3 Kaputter Stand (K30)

Der Stand wird beim Laden auf seine Form geprüft. Passt er nicht, wird er beiseitegelegt (`.defekt`), die App startet leer und sagt: „Der gespeicherte Stand war beschädigt und wurde beiseitegelegt." mit „Sicherung laden" (ab Stufe 4). Jeder Fehler beim Start endet auf einer Fehlerseite mit „Neu laden" und „Stand zurücksetzen", nie in „Lädt …". Dafür sorgt ein kleines Inline-Skript in `index.html`, das auch ohne Service Worker und bei hängendem Modul greift (10 s ohne Fortschritt).

---

## 11. Technik und Offline

### 11.1 Speicher zuerst (S47, S48; Entscheidung 8)

**Eine Fassung = Hülle und Rezeptdaten zusammen.** `bauen.mjs` schreibt die Fassungskennung in `dist/sw.js` (nicht in die Quelle): ein Hash über alle App-Dateien **und** `daten.json` (ohne dessen Feld `stand`). Eine reine Rezeptänderung ändert damit `sw.js`, und der Browser bemerkt sie. Test: Nur ein Rezept ändern ergibt eine neue Kennung.

**Laden.** Die Seite kommt immer sofort aus dem Speicher ihrer Fassung (HTML, JS, CSS und `daten.json` in einem Speicher je Fassung). Fehlerantworten (503) werden nie durchgereicht. Erster Besuch ohne Speicher: Netz, nach 10 s ohne Fortschritt die Fehlerseite mit „Erneut versuchen".

**Holen.** Bei jedem Start und höchstens stündlich beim Zurückkehren fragt die App nach einer neuen Fassung. Der neue Service Worker lädt alles in einen neuen Speicher, **ohne `skipWaiting`**; nur wenn alle Antworten in Ordnung sind, ist die Fassung vollständig, sonst wird sie verworfen. Er wartet.

**Wechseln.** Gewechselt wird nur, wenn in diesem Fenster kein Kochvorgang läuft und kein Timer läuft oder läutet:

| Lage | Was geschieht |
|---|---|
| Start der App, eine Fassung wartet | Nachricht an den wartenden Service Worker, er übernimmt, die Seite lädt einmal neu, bevor etwas zu sehen ist |
| Home-Bildschirm-App wird fortgesetzt statt gestartet | war sie über 30 Minuten verdeckt und zeigt eine Reiterseite ohne Blatt: wie beim Start; Adresse und Rollstand bleiben |
| Mitten im Kochen oder mit Timer | nichts; gewechselt wird beim nächsten Start danach |
| Zweites Fenster B wechselt, Fenster A ist offen | A lädt neu, sobald es nicht kocht. Kocht A, arbeitet es mit seinem geladenen Code und seinen geladenen Daten weiter (alles liegt schon im Speicher des Fensters) und lädt beim Verlassen des Kochmodus neu |
| Der Stand hat ein neueres Format, als der laufende Code kennt | Format-Sperre (11.2) |
| Sören will sofort wechseln | „Sichern und übertragen › Jetzt wechseln"; bis dieses Blatt gebaut ist, reicht der Wechsel beim Start und beim Fortsetzen |

Alt und neu mischen sich nie, auch nicht Rezeptdaten und App. Folge für Sören: Eine Änderung ist nach dem Veröffentlichen beim zweiten Start zu sehen.

### 11.2 Formatnummer und Format-Sperre

Der Stand trägt `z.format`. Liest ein Code ein Format, das höher ist als das, das er kennt (ein anderes Fenster oder eine Übergabe hat schon umgewandelt), **schreibt er nichts** und zeigt eine Seite: „Die App wurde aktualisiert. Neu laden." Weil der Kochstand im Speicher liegt, landet man nach dem Neuladen auf derselben Karte. Die Sperre ist das erste, was gebaut wird (20, Stufe 1), vor jeder Umwandlung.

### 11.3 Fotos (S46, S49)

- **Vorschaubilder:** `bilder/klein/<name>.jpg` (252 px Kante, 10–15 KB) im Repo, einmalig erzeugt mit einem Skript in `grafik/`; `pruefen.mjs` meldet fehlende. Listen, Karussell, Kreise und Planzeilen laden nur die kleinen.
- **Platzhalter:** `bauen.mjs` schreibt je Foto die mittlere Farbe in `daten.json`; jeder Bildplatz hat feste Maße und diese Farbe als Grund.
- Das Titelfoto der Rezeptseite lädt mit Vorrang, Listenfotos erst, wenn sie ins Bild kommen.
- **Ohne Netz:** Beim Einplanen und bei jedem Start lädt die App die Fotos der geplanten Gerichte samt Teilfotos; alle Vorschaubilder (etwa 1,5 MB) nach dem ersten Start im Hintergrund.

### 11.4 Fehlende Rezepte (K28, K29)

Unbekanntes Rezept: Die Übersicht öffnet mit der Meldung „Dieses Rezept gibt es nicht mehr." Eigene `404.html` auf Deutsch mit „Zur Rezept-App".

---

## 12. Barrierefreiheit

### 12.1 Ansagen und Fokus (S50, S51, S57, K26, K27)

- **Zwei feste Regionen** außerhalb von `#ansicht`, immer im Baum, nie versteckt, nur der Inhalt wechselt: `role="alert"` allein für „<Teil> abgelaufen", einmal je Timer; `#hinweis` (`role="status"`) für Meldungen. Keine Region wechselt ihre Rolle.
- **Kartenwechsel ohne zweite Ansage:** Nach „Weiter", „Los geht's" und jedem Wechsel geht der Fokus auf den Kartenbehälter (`tabindex="-1"`, `role="group"`, benannt per `aria-labelledby`), dessen Name „Schritt 5 von 24" ist (bei Pause, Gang-Karte und Nachsehen entsprechend) und dessen Inhalt in dieser Reihenfolge steht: Wechselblock, Satz, Warnung, „Fertig, wenn", „Aufbewahren", Zutaten. VoiceOver liest damit auch die Warnung. Eine zusätzliche Schritt-Ansage gibt es nicht.
- Laufende Zeiten haben kein `aria-live`. Die Restzeit steht im Namen der Kapsel („Jus, noch 12 Minuten"), höchstens einmal je Minute erneuert; die Kapsel „Weiterkochen" beginnt ihren Namen mit dem sichtbaren Wort.
- Nach jedem Seitenwechsel: `document.title` = Titel der Ansicht + „ – Rezepte", Fokus auf die `h1`; im Kochmodus ist das der Name des Teils. Überschriften: Seitentitel `h1`, Abschnitte `h2`, Teile `h3`.
- Verschwindet ein Knopf („Ton aus", „5 Min. länger", „Rückgängig"), geht der Fokus auf den Nachbarn, nie auf `body`.
- Namen: „+n" heißt „3 weitere Timer", Aufklapper tragen `aria-expanded`.

### 12.2 Blätter (S52, S56)

- **Modale Blätter** (`aria-modal`: Termin, Tag, Bring, „Läuft gerade", „Sichern und übertragen", Zutaten und Ablauf am Telefon): `#ansicht` und die untere Zone sind `inert`, der Fokus geht ins Blatt und beim Schließen zurück zum Auslöser. Läutet ein Timer, bleibt das Blatt offen, und die Ablaufzeile mit „Ton aus" steht als erste Zeile darin. Auch eine Meldung, die im Blatt entsteht („Timer Jus beendet · Rückgängig", „Verworfen · Rückgängig"), steht im Blatt und nicht dahinter.
- **Die Ablage-Blätter am Tablet** bleiben, wie abgenommen, ohne Abdeckung: Abgelaufene Timer daneben bleiben bedienbar; für sie gilt `inert` nicht.
- `scroll-padding-bottom` auf `html` kommt aus der gemessenen Höhe der unteren Zone plus 24 px, samt Zeile über der Aktionsreihe.

### 12.3 Weitere (S58, S59, S60, S61)

- **Wochenleiste (S58):** Esstag = gefüllter Punkt, offene Vorbereitung = Ring (2 px), auf dem dunkel gewählten Tag beide in Weiß. Name: „Sa., 26.12., Essen, Vorbereitung offen".
- **Selbst machen / Zukaufen (S59):** `role="group"` mit dem Namen des Teils.
- **Erledigte Teile (S60):** keine Deckkraft; Name und Unterzeile in #5C5C5C, dahinter „erledigt"; der Haken steht rechts wie überall.
- **Karussell (S61):** Es blättert nicht mehr selbst (entschieden, alle Rollen einig; „wischbar" bleibt).
- Jede Stufe mit neuer Ansicht hat „VoiceOver-Namen, Rollen, Zustände" als Abnahmepunkt.

---

## 13. Gestaltung und iPad

- **iPad-Seiten (S62):** Rezepte, Rezept, Gericht, Teil, Plan und Einkauf bekommen ab der Tablet-Grenze den Aufbau aus `konzept-tablet.md`, „Die übrigen Seiten". Schrift wie am Telefon. Entwurf nötig.
- **Kreise (S63, K23, K24):** Ohne Foto zeigt der Kreis das Kürzel aus dem neuen Feld `kuerzel` am Teil (zwei Zeichen, Pflicht bei Teilen ohne Foto, eindeutig im Rezept; `pruefen.mjs --kuerzel` schlägt es aus den Anfangsbuchstaben vor und meldet Zusammenstöße). Buchstaben 17 px halbfett, am Tablet 20 px; sonst skalieren sie nicht. Gelb und Orange werden abgedunkelt (Vorschlag #A87900 und #C2570C; im Entwurf neben dem Alarmrot prüfen). Die Schriftfarbe im Kreis wird nach echtem Kontrast gewählt, nicht nach Helligkeit; `pruefen.mjs` prüft Teilfarben (Ring mindestens 3:1, Buchstaben 4,5:1). Teilfotos für alle Teile bleiben das Ziel.
- **Zutatenzeile (S64, K13):** eine Bauform überall: Menge links in fester Spalte (halbfett), Name, Kästchen rechts. Zutaten haben eckige Kästchen, Teile und Gerichte runde Haken, immer rechts. Eine Zutat ohne Menge beginnt in der Mengenspalte.
- **Deaktivierte Knöpfe (K25):** Fläche #E6E6E6, Schrift #5C5C5C.
- **Schriftgrößen:** Telefon 28/20/17/14, Gewichte 400 und 600; Kochsatz 34, ersatzweise 30 px. Tablet: Skala aus `konzept-tablet.md` (Kochen und Bereitstellen 56/48/40, 44, 34, 28, 24, 20). Dieses Konzept führt keine neue Größe ein.

---

## 14. Kleinigkeiten

| Nr. | Lösung |
|---|---|
| K1 | „ohne Termin" als Text; darunter die Zeile „Gemeinsamen Termin setzen" (6.4). |
| K2 | Außerhalb der laufenden Woche mit Datum und Monat („Sa 2.1."); Tagesknöpfe im Gericht „Fr 1.1.". |
| K3 | Siehe 3.7. |
| K4 | Die Wochenleiste zeigt rechts einen halben achten Tag angeschnitten. |
| K5 | Überall `dauer()` (6.2). |
| K6 | Erledigt-Kästchen im Gericht: Trefferfläche 64 × 64 px, 24 px Abstand zum Link. |
| K7 | Meldung nach „An Picnic" (7.5). |
| K8 | Leerer Einkauf wie leerer Plan: eine Karte mit einem Satz und der Zeile „Zum Plan". |
| K9 | „Aus dem Plan nehmen" am Ende der Gerichtseite (6.5). |
| K10 | Gesperrte Knöpfe abgeblendet und `aria-disabled` (1.1). |
| K11 | Ablauf-Blatt: Teilnamen und Überschriften 17 px am Telefon, 20 px am Tablet. |
| K12 | iPad quer: Der Name des Teils bricht erst um, wenn die Zeile voll ist. |
| K13 | Zutat ohne Menge linksbündig (13). |
| K14 | Kein „Vorher prüfen:" (5.1). |
| K15, K16, K17, K19 | Siehe 5.5. |
| K18 | Runden auf ganze; Eier in Teigen in Gramm (4.3). |
| K20 | Zeiten im Rezeptkopf brechen nicht um. |
| K21 | „vorbereitbar" als Marke in der Zeitenzeile. |
| K22 | Unterzeilen der Übersicht beginnen groß und dürfen zwei Zeilen haben. |
| K23, K24, K25 | Siehe 13. |
| K26, K27 | Siehe 9.1 und 12.1. |
| K28, K29 | Siehe 11.4. |
| K30 | Siehe 10.3. |
| K31 | Nichts zu tun. |

---

## 15. Neue Rezeptfelder und Dateien

Fünf Felder und eine Schreibweise. Alles andere nutzt Vorhandenes (`vorab`, `waehrend`, `braucht`, `skalierung`, `hinweis`).

| Feld | Wo | Bedeutung | Beispiel | `pruefen.mjs` |
|---|---|---|---|---|
| `id` | Schritt | feste Kennung, eindeutig im Teil | `"s07"` | Fehler: fehlt, doppelt, falsches Format. `waehrend` nennt `teil/schritt` eines früheren Schritts mit Frei-Timer. |
| `fertig` | Schritt | Fertig-Zeichen, Nebensatz nach „Fertig, wenn", höchstens 90 Zeichen | `"die Brust im Kern 56 °C hat"` | Fehler: Ofen-Schritt mit Frei-Timer ohne `fertig`; `hinweis` beginnt mit „Fertig, wenn". Warnung: beginnt groß oder endet mit Punkt. |
| `geraet` | Schritt | belegter Ofen mit `grad` und `art` | `{ "name": "ofen", "grad": 220, "art": "Umluft" }` | Fehler: unbekannte `art`; `grad` steht weder im Satz noch im Vorheiz-Schritt desselben Ofen-Abschnitts; Garschritt ohne Vorheizen davor (eigener Frei-Timer oder per `waehrend` in einer Wartezeit ab 10 Min.). Warnung: Satz nennt „Ofen", „Grill", „backen", „rösten" ohne `geraet`. |
| `{…}` | Texte | Zahl, die mit den Portionen wächst und keine Zutat ist; `{=…}` bleibt absichtlich | `"auf ca. **{120} ml** einkochen"` | siehe 4.2: erst Warnung, nach dem Durchgang Fehler; gilt für `text`, `hinweis`, `fertig`, `vorab.hinweis`. |
| `ansatz` | Rezept | Portionen, für die ein ganzer Ansatz reicht; gerechnet wird in ganzen Ansätzen | `"ansatz": 6` | Fehler: kleiner als `portionen`. |
| `kuerzel` | Teil | zwei Zeichen für den Kreis ohne Foto | `"Gj"` | Fehler: fehlt bei Teil ohne Foto; doppelt im Rezept. |

Beim Bauen errechnet, nicht von Hand: `timerBis` (oberer Wert einer Zeitspanne), mittlere Fotofarbe, bei Ja zu Frage 5 `zeiten.gesamt` und `zeiten.amTag`.

Neue Dateien in `daten/`: `abteilungen.json` (Fehler: Zutatenname ohne Abteilung), `umrechnung.json`, einmalig `schrittnummern-v1.json` (2.5). Die Oberbegriffe der Suche stehen im Code: `app/js/modell/oberbegriffe.js`.

Geänderte Prüfung: Längen (1.2); gezählte Zutaten runden auf ganze; gezählte Eier neben Mehl (Warnung); gleiche Namen mit verschiedener Einheit über alle Rezepte (Fehler); Teilfarben-Kontrast; zu jedem `bild` gibt es `bilder/klein/`; heißer Teil ohne „abkühlen" (Warnung).

---

## 16. Widersprüche zwischen den Rollen, aufgelöst

Aus den Befunden:
1. **Kochkarte lesbar?** Gemessen statt geschätzt (1.2): In der installierten App passt alles, sonst greift „Rest lesen".
2. **Abhilfe bei Überlänge.** Erst weichen (Ergo, Gestaltung), dann sicheres Rollen mit eigenem Knopf (Gestaltung, BF), in niedrigen Fenstern rollt die ganze Seite (BF).
3. **Fortschrittsbalken.** Ziehen springt (Ergo); der Weg ohne Ziehen ist der Knopf „Schritt n von m" (BF).
4. **„5 Min. länger".** Bleibt (Küche) und behält seinen Platz; „Rückgängig" steht als benannter Knopf in der Karte (Ergo).
5. **Rückgängig-Meldungen.** Bleiben (UX, Nutzer), ohne Zeitgrenze (BF), oben (Gestaltung).
6. **Vorauswahl beim Bereitstellen.** Eine Regel mit der Grenze 6 Stunden (6.7).
7. **Einkauf ohne Termin.** Von Sören entschieden (7.3).
8. **Einkauf außerhalb von Picnic.** Laden-Ansicht entschieden; Bring: Frage 6.
9. **Untere Zone.** Bleibt; in „Im Laden" ohne Aktionsreihe.
10. **Regeltexte.** Abschnitt 18.

Aus Runde 1:
11. **Ein Vorgang oder viele?** UX, Nutzer und Technik zeigten die Sackgasse des einen Vorgangs; Entscheidung 4 verlangt nur das Menü. Lösung: getrennt je Gericht, gemeinsam je Termin (2).
12. **Stufe 7 der alten Rangfolge.** Ergo und Nutzer: Mengen dürfen nicht verschwinden. Lösung: Mengen bleiben als Fließzeile; was nicht passt, wird gerollt, nicht versteckt.
13. **„Rest lesen" und „nur Zutaten dürfen rollen" (BF) gegen „SE darf Stufe 8 haben" (Ergo).** Die Messung zeigt, dass sich das Rollen von Satz oder Hinweis auf kleinen Fenstern nicht ausschließen lässt (240 Schritte im vollsten Fall bei 375 × 647). Beide tragen: Warnung und Fertig-Zeichen stehen vor den Zutaten (BF), und „Weiter" gibt es erst nach dem Lesen (Ergo, BF).
14. **Ablaufzeile ersetzt die Kochzeile (Gestaltung) oder nicht (UX).** Sie ersetzt sie nur, solange es läutet; ihr linker Teil führt in den Kochvorgang und nennt, wo Platz ist, „Weiterkochen". Nach „Ton aus" steht „Weiterkochen" wieder da. Höchstens zwei Ebenen (Gestaltung), und der Weg zurück ins Kochen fehlt nie (UX).
15. **Starthinweise: Karte mit „Verstanden" (Ergo, BF) oder feste Zeile (UX).** Feste Zeilen beim Bereitstellen, in der Pause und im Blatt (3.4): Sie verschwinden nie (Ergo, BF) und stören nicht beim Kochen (UX, Gestaltung).
16. **Meldung: „mindestens 20 s" (BF) gegen „bis zur nächsten Handlung" (UX, Ergo).** Keine Zeitgrenze; sie endet durch eine Handlung, die etwas ändert, nicht durch Rollen oder Lesen (3.7).
17. **Übergabe: zusammenführen (Nutzer) gegen Sterne weglassen (Technik).** Der Link trägt Eigenes nie und fasst es nie an; zusammengeführt wird nur beim Laden einer Sicherung (10.1).
18. **Laden-Zeile 56 px (Ergo) gegen 52 px (Gestaltungsregel).** 52 px bleiben; den Fehltipp verhindern 1 s Stillstand und die Tippsperre (7.1).

Aus Runde 2:
19. **Blätter beim Timer-Ablauf: schließen (Ergo) oder offen lassen (BF).** Sie bleiben offen, „Ton aus" steht als erste Zeile darin: Niemand wird ungefragt aus dem Lesen geworfen, und der Ton ist trotzdem sofort abzustellen (1.6, 12.2).
20. **„Verwerfen" neben „Weiterkochen" (UX) oder deutlich getrennt (Nutzer).** Beide stehen in derselben Zeile; Abstand und Aussehen klärt E1.
21. **Reihenfolge der Stufen 4 bis 6.** Ergo und Nutzer wollen Kochkarte und Timer vor der Übergabe, die Übergabe ist aber ein Blocker: Frage 8.

---

## 17. Fragen an Sören

Nur, was eine frühere Festlegung von dir ändern würde. Bis zur Antwort gilt die alte.

1. **Abgelaufene Timer: eine rote Zeile statt mehrerer schwarzer.** In den abgenommenen Entwürfen ist ein abgelaufener Timer eine schwarze Fläche, so schwarz wie „Weiter", und bei zwei abgelaufenen stehen zwei Flächen übereinander. Bei vier Timern ist das nicht mehr lesbar. Vorschlag: eine einzige Zeile in Rot mit dem Wort „abgelaufen"; ein Tipp auf „Ton aus" stellt alle stumm, die Einzelheiten stehen im Blatt „Läuft gerade". Rot bedeutet dann in der ganzen App nur das. Am Tablet bleiben einzelne Karten, ebenfalls rot. *Empfehlung: ja. Keine Rolle widerspricht; UX, Ergonomie, Nutzer, Küche, Gestaltung und Barrierefreiheit sind ausdrücklich dafür.*
2. **Wie lange bleibt der Bildschirm für einen Timer an?** Du hast entschieden: wach, solange ein Timer läuft. Bei „24 Stunden pökeln" bliebe das iPhone einen Tag lang an. Vorschlag: Für Timer bis 6 Stunden bleibt es durchgehend wach. Für längere bleibt es nicht wach; dann läutet auch nach dem Ablauf nichts, solange das iPhone gesperrt ist. Die App sagt das auf der Karte: „Die App läutet dafür nur, wenn sie gerade offen ist. Wecker stellen: morgen 9:13." Einen Kalender-Knopf gibt es nicht (unzuverlässig). *Empfehlung: ja. Ergonomie und Technik: Eine Grenze nach der Zeit bis zum Ablauf funktioniert nicht, nur eine nach der Dauer beim Start. Nutzer und Küche: Der Satz muss klar sagen, dass auf das Läuten dann kein Verlass ist.*
3. **Herdplatten vorerst nicht mitzählen.** Du hast entschieden, dass die App Ofen und Herd prüft. Beim Ofen ist das klar (eine Temperatur). Beim Herd müsste jedes Rezept sagen, wie viele Töpfe wann gleichzeitig stehen; das wäre viel Pflege für wenig Nutzen, und die App läge oft falsch. Vorschlag: zuerst nur der Ofen. *Empfehlung: ja. Wenn nein: Jeder Herd-Schritt bekommt die Zahl seiner Töpfe, angenommen werden 4 Kochfelder.*
4. **Teilseite nur mit „Teil kochen".** Abgenommen sind dort drei Knöpfe: „Kaufen", „Einplanen", „Diesen Teil kochen". Die ersten beiden wirken aber auf das ganze Gericht und stehen eine Seite höher schon. *Empfehlung: entfernen. Keine Rolle widerspricht. Alternative: umbenennen in „Gericht kaufen", „Gericht einplanen".*
5. **Zeiten im Rezeptkopf ausrechnen statt eintragen.** Heute stehen „gesamt" und „am Tag" von Hand im Rezept und weichen von dem ab, was beim Kochen wirklich herauskommt (135 Minuten gegen 3 Std. 20 Min.). Vorschlag: Die App rechnet beide Zeiten selbst aus den Schritten aus; von Hand bleibt nur die Arbeitszeit je Teil. *Empfehlung: ja. Keine Rolle widerspricht; Küche und Technik: bei Zeitspannen mit dem oberen Wert rechnen.*
6. **Bring bleibt, aber ehrlich beschriftet.** Bring übernimmt je Aufruf ein ganzes Rezept; das lässt Bring nicht anders zu. Vorschlag: Die Zeile heißt „Ganzes Rezept: <Gericht>", darunter steht, was du in der App abgewählt oder schon gekauft hast („In Bring wieder löschen: Zwiebeln, Salz"). *Empfehlung: ja. Alternative: Bring herausnehmen; der Nutzer rät ab, weil Bring nützt, wenn jemand anderes einkauft.*
7. **Regeln nachtragen.** Mit der Abnahme dieses Konzepts ändern sich einige Sätze in `CLAUDE.md`. Die Sätze zur Bedienung stehen in Abschnitt 18; die technischen Angaben in den Rezepten sind dort eine Zeile. *Empfehlung: zusammen mit dem Konzept abnehmen.*
8. **Was zuerst: die Übergabe aufs iPad oder Kochkarte und Timer?** Geplant ist: erst „Sichern und übertragen" (Stufe 4), dann die Kochkarte, auf der nichts mehr abgeschnitten ist (5), dann Timer, die läuten, bis du „Ton aus" tippst (6). Dafür spricht: Die fehlende Übergabe war am Runden Tisch ein Blocker, und eine Sicherung schützt deinen Plan vor den folgenden Umbauten. Ergonom und Nutzer raten zur anderen Reihenfolge: Abgeschnittene Karten und der verstummende Timer treffen dich bei jedem Kochen, die Übergabe nur, wenn du das Gerät wechselst. *Empfehlung: „Sichern und übertragen" aufteilen. Zuerst nur die Sicherung als Datei (klein, schützt die Daten), dann Kochkarte und Timer, danach die Übergabe per Kopieren, Link und QR-Code. Bis zu deiner Antwort bleibt die geplante Reihenfolge.*

Als Entscheidung übernommen, weil alle Rollen einig sind und keine Festlegung berührt ist: Der Balken springt nur beim Ziehen (1.5). Das Karussell blättert nicht mehr selbst (12.3). Der Daten-Zugang ist eine Listenzeile am Ende der Planseite (6.4). Angenommen ist ein Ofen.

---

## 18. Regeln, die sich mit der Abnahme ändern (Vorschlag für `CLAUDE.md`)

Schon entschieden und nachzutragen: Tagessumme mit Arbeit und Dauer (Entscheidung 6); Speicher zuerst statt Netz zuerst (8); Einkauf-Vorauswahl (9); eine Portionszahl je Gericht (7); Geräte-Belegung (1).

Neu, mit diesem Konzept:
- „Der Kochsatz wird nie unbemerkt abgeschnitten. Was weicht, steht in `konzept-verbesserung.md` 1.2; passt es trotzdem nicht, steht statt des rechten Knopfs (‚Weiter', ‚45 Min. starten', ‚Fertig') der Knopf ‚Rest lesen'."
- „Über den Reitern liegen höchstens zwei Ebenen: Aktionsreihe und eine Zeile (Kochzeile, Ablaufzeile oder Ton)."
- „Unter den Handlungsknöpfen ist nur die Hauptaktion schwarz gefüllt; Auswahlzustände bleiben dunkel. Rot heißt nur ‚Timer abgelaufen'."
- „Läuft ein Kochvorgang, zeigt jede andere Seite die Kochzeile mit ‚Weiterkochen'. Läutet ein Timer, steht dort die Ablaufzeile mit ‚Ton aus', bei gesperrtem Ton die Ton-Zeile. Nach 24 Stunden ohne Handlung und ohne Timer entfällt die Kochzeile." (ersetzt den Satz zur Kapsel „Weiterkochen")
- „Am Telefon steht an Timern die Zeit in 28 px, nichts unter 17 px; am Tablet gilt die Tablet-Skala."
- „Meldungen stehen fest am oberen Fensterrand, eine zur Zeit, ohne Zeitgrenze."
- „Je Gericht ein Kochvorgang; das Menü eines Termins hat einen gemeinsamen."
- „Übersichtskarte: 100 px hoch mit 84-px-Foto" (eigener Typ neben den Listenzeilen, Widerspruch 10).
- Eine Zeile „technische Angaben in den Rezepten": `id`, `fertig`, `geraet`, `{…}`, `ansatz`, `kuerzel`; Eier in Teigen in Gramm.
- Nach den Antworten: Fragen 1 bis 6 und 8.

---

## 19. Verzeichnis: Befund → Abschnitt

B1 1.1–1.3 · B2 1.4 · B3 3.5 · B4 5.2 und 5.5 · B5 5.3 und 5.5 · B6 3.1–3.4 · B7 4.2 und 5.5 · B8 5.5 · B9 10.1 · B10 10.2

S1 2.4 · S2 2.2 · S3 1.5 · S4 1.1 · S5 1.6 · S6 1.6 · S7 1.8 · S8 3.5 · S9 3.5 · S10 1.1 · S11 3.8 · S12 3.7 · S13 2.3 · S14 2.3 · S15 3.2 · S16 4.1 · S17 4.3 · S18 4.4 · S19 5.1 · S20 5.5 · S21 5.5 · S22 5.5 · S23 5.5 · S24 2.1 und 6.1 · S25 6.2 · S26 6.3 · S27 6.4 · S28 6.4 · S29 6.5 · S30 6.5 · S31 6.6 · S32 7.2 · S33 7.1 · S34 7.5 · S35 7.4 · S36 7.1 · S37 7.3 · S38 3.3 und 8 · S39 6.7 und 8 · S40 8 und 5.5 · S41 6.7 · S42 9.2 · S43 9.1 · S44 2.5 und 5.4 · S45 9.3 · S46 11.3 · S47 11.1 · S48 11.1 · S49 11.3 · S50 12.1 · S51 12.1 · S52 12.2 · S53 3.5 · S54 22 · S55 3.7 · S56 12.2 · S57 12.1 · S58 12.3 · S59 12.3 · S60 12.3 · S61 12.3 · S62 13 · S63 13 · S64 13

K1–K31: Abschnitt 14.

---

## 20. Baustufen

**Grundsätze.** Keine Stufe baut eine Ansicht vor ihrem Entwurf: Stufe 0 liefert die Entwürfe in drei Lieferungen, jede von Sören abgenommen; jede Stufe nennt die Lieferung, die sie braucht. Fassung und Format-Sperre kommen vor allem anderen, die Schritt-IDs vor allem, was Schrittnummern verschiebt. Jede Stufe ist ein Paket für einen Umsetzer; Prüfung und Abschluss macht die Hauptsitzung.

**Stufe 0 – Entwürfe** (Zeichenfläche, neue Seite „Verbesserung"; läuft neben Stufe 1 und 2).
- **E1 Kochen und untere Zone:** Kochkarte Telefon in den Stufen 0 bis 4 und mit „Rest lesen", Hinweisblock mit Lagerzeile, Timerzeile laufend, rot läutend und quittiert, mit einem und vier Timern, Kartenaktionen, niedriges Fenster; dasselbe am Tablet (rote Ablaufkarte, Meldung, Lagerzeile); untere Zone in allen drei Zuständen bei 320 und 390 px; Ton-Zeile; Meldungskarte; Blatt „Läuft gerade" mit Nachsehen-Aufklappen; Bereitstellen mit festen Zeilen und laufendem Vorgang; Planseite als Ganzes (Zeile „Gemeinsamen Termin setzen", Zeile „Sichern und übertragen"); Blatt „Sichern und übertragen", QR-Ansicht, Übernahme-Seite; eine Ansicht für Fehlerseite, „Die App wurde aktualisiert" und `404.html`. Dazu die Antwort auf Frage 1.
- **E2 Plan, Portionen, Menü:** Rezeptseite mit Portionen, „Alle Zutaten", Sternen und Notiz; Termin-Blatt; Plan „Heute" mit zweizeiligen Teilen, Tageskopf, Warnung, Wochenleiste mit Ring; Gerichtseite und Teilseite; Bereitstellen mit Menü und eingeklappter Teilwahl; Kochmodus im Menü (Gericht im Kopf, Gang-Karte, Pause „Anrichten ab", Pause mit Ofen-Grund, Ofen-Zeile im Ablauf), Telefon und Tablet; Übersicht mit der einen Kapselreihe und neuer Zeile.
- **E3 Einkauf und iPad:** Umschalter im Kopf, Laden-Ansicht, „im Wagen" in Bestellen, Rest-Zeile, Bring-Blatt; eine Zutatenzeile; Kreise mit Kürzel und neuen Ringfarben; iPad-Seiten Rezepte, Rezept, Gericht, Teil, Plan, Einkauf.

**Stufe 1 – Fassung und Stand sicher** (braucht aus E1 nur die Fehlerseite; „Sicherung laden" steht dort erst ab Stufe 4). Fassungskennung mit `daten.json`, Speicher zuerst, Ablauf des Wechsels, Formatnummer und Format-Sperre, Inline-Start-Skript und Fehlerseite, kaputter Stand, Schreibnummer gegen zwei Fenster, `persist()` (S47, S48, B10, K30).
*Sören merkt:* Die App startet sofort, auch bei schlechtem Netz; ein zweites Fenster überschreibt nichts mehr.

**Stufe 2 – Schritt-IDs und Kochstand Format 2** (keine Ansicht; braucht 1). IDs in allen Rezepten, eingefrorene Nummerntabelle, `waehrend` mit `teil/schritt`, Schema aus 2.5, Umwandlung mit Kopie, Timer an IDs, Verhalten bei geändertem Rezept (S44). Das sichtbare Verhalten bleibt bis Stufe 6 gleich; Timer mit `vorgang: null` entstehen erst mit 6a.
*Sören merkt:* nichts; eine Rezeptänderung verschiebt keinen laufenden Kochstand mehr.

**Stufe 3 – Rezeptkorrekturen und Fehler ohne neue Ansicht** (braucht 2; zwei Pakete).
- **3a Rezepte von Hand:** Panna cotta, Raviolo (Anrichte-Folge, Quadrate, Sellerie), Gans (Kühlschritte, Herz und Magen, Keulen, Vorheizen als Wartezeit), Schnitzel, Rote Bete, Huhn – alles aus 5.5, was heutige Felder trägt (ohne `{…}`, `fertig`, `geraet`). Solange die Ofen-Belegung fehlt (bis Stufe 8), bekommen die Keulen **keine** eigene 90-°C-Vorheiz-Karte; sonst stünde der Ofen auf 90 °C, wenn die Knochen hinein sollen. Ihre Garkarte lautet: „Wenn die Knochen aus dem Ofen sind: Ofen auf **90 °C** stellen; ist er noch heiß, die Tür **15 Minuten** offen lassen. Dann die Keulen **3–4 Stunden** garen." **Der Satz allein reicht nicht:** Mit der heutigen Kochfolge käme diese Karte schon während des Vorheizens für die Jus, vor dem Rösten der Knochen. Deshalb bekommt der Teil „Confierte Keulen" in 3a zweierlei, beides mit heutigen Feldern: `braucht: ["poekeln", "jus"]` und an jedem seiner Schritte `waehrend` auf den Jus-Schritt „3 Stunden ziehen lassen". Die Keulen kommen damit direkt nach „Knochen und Fond dazugeben" und garen, während die Jus zieht: Die Knochen sind heraus, das Gänsefett ist ausgelassen, und der Tag wird nicht länger (nachgerechnet mit `vorausberechnung`, Jus mit Vorheiz-Schritt, 30-Minuten-Timer am letzten Jus-Schritt und Keulen: 286 Minuten, ohne die Änderung 282; mit `braucht` allein wären es 472). Abnahme von 3a: Ein Test mit `vorausberechnung` zeigt jeden Keulen-Schritt nach „Knochen und Fond dazugeben", bei Jus und Keulen und bei allen vier Teilen; Keulen allein gewählt laufen weiter durch. Weil die Keulen die Jus „brauchen", entfiele zwischen Stufe 7a und 8 deren Lagerzeile (1.8); in dieser Zeit steht das Abkühlen und Kaltstellen im Hinweis des letzten Jus-Schritts. Den Garschritt stattdessen in den Teil Gänsejus zu legen, ist verworfen: Er hinge dann an einem Teil, zu dem er nicht gehört, und müsste in Stufe 8 samt seiner ID wieder umziehen. (B5, B7 teilweise, B8, S20–S23, S40).
- **3b Fehler im Code:** falsche Zutat (S18), Abwahl bleibt und Vorauswahl (S32, S37; Mengenrechnung folgt in Stufe 11), Suche (S43), Termin verschieben (S26), fehlendes Rezept (K28, K29), Wachhalten beim Bereitstellen (S38), Fokus und Titel, Blätter, Gruppen, plappernder Timer, Karussell, Umbruch der Aktionsreihe bei Zoom (S51–S53, S56, S57, S59, S61), Kleinigkeiten ohne neues Aussehen.
*Sören merkt:* Die Gans sagt, wohin mit Knochen und Leber; die Pilze kommen zum Schluss; die Gelatine stimmt bei 6 Portionen.

**Stufe 4 – Sichern und übertragen** (braucht E1 und 2; zwei Pakete, Reihenfolge nach Sörens Antwort auf Frage 8). **4a** kommt vor Stufe 5 und kann neben 3 laufen: Blatt, Sicherung als Datei speichern und laden, Prüfung des Geladenen, Status. **4b** kommt nach Stufe 6: Übergabe per Kopieren, Link und QR-Code, Übernahme-Seite, „Jetzt wechseln" (B9). Weil das Format 2 seit Stufe 2 steht, wird nichts doppelt umgewandelt.
*Sören merkt:* nach 4a hat er eine Sicherung; nach 4b kocht er am iPad dort weiter, wo das iPhone stand.

**Stufe 5 – Kochkarte** (braucht E1 und die Antwort auf Frage 1). Rangfolge, „Rest lesen", niedrige Fenster, Hinweisblock, eine Timerzeile, Ablaufzeile, Kartenaktionen, „Rückgängig" in der Karte, Knöpfe und Balken, Ansagen und Fokus im Kochmodus, `kartenprobe.mjs`. „+n" öffnet bis Stufe 6b das heutige Blatt „Alle Timer" (B1, B2, S3–S6, S10, S12, S50, K10).
*Sören merkt:* Keine Karte ist mehr abgeschnitten.

**Stufe 6 – Lebenslauf, untere Zone, Timer** (braucht E1; nach 5; drei Pakete). **6a** Lebenslauf im Modell: wartende Teile, „Fertig", Verwerfen, Liegengebliebenes, „Kochen" bei laufendem Vorgang (S1, S2, S13, S14). **6b** Kochzeile, Ablaufzeile und Ton-Zeile auf Reiterseiten, beim Bereitstellen und in Blättern; Blatt „Läuft gerade"; Meldungen oben (B3, S8, S9, S11, S55, K3). **6c** Läuten ohne Zeitgrenze, Ton-Zustand, Wachhalten, feste Hinweise; geht erst nach 6b in Betrieb, weil „Ton aus" dann an allen Orten steht (B6, S15).
*Sören merkt:* „Weiterkochen" ist immer da; der Timer läutet, bis er „Ton aus" tippt.

**Stufe 7 – Rezeptformat** (braucht 2; zwei Pakete). **7a** Felder `fertig`, `geraet`, `{…}`, `ansatz`, `kuerzel` mit Prüfung (zunächst Warnungen), `timerBis`, Runden, Anzeige von Fertig-Zeichen und Lagerzeile (braucht E1). **7b** Durchgang durch alle 111 Rezepte in Blöcken; danach werden die Warnungen zu Fehlern und die Maßprobe läuft erneut (B7, S7, S17, S19).
*Sören merkt:* Bei 6 Portionen stimmt jede Zahl auf jeder Karte.

**Stufe 8 – Ofen in der Kochfolge** (braucht 7 und E2). Belegung, Vorheizen zuerst, Abkühlen, Blockade, Ofen-Zeile und Pausen-Grund, Tests an der Gans (B4, K15, K16). Löst die Notlösung aus 3a ab: `jus` verschwindet wieder aus dem `braucht` der Keulen und das `waehrend` von ihren Schritten, sie bekommen ihre Vorheiz-Karte, die Garkarte verliert den Vorsatz „Wenn die Knochen aus dem Ofen sind", und der Kaltstell-Hinweis am letzten Jus-Schritt weicht wieder der Lagerzeile. Test: Die Keulen garen weiterhin nach „Knochen und Fond dazugeben" und vor dem Ende der Jus.
*Sören merkt:* Das Confit kommt nicht mehr in den heißen Ofen.

**Stufe 9 – Portionen, Zeiten, Plan** (braucht E2; drei Pakete). **9a** Portionen je Gericht, Rezeptseite, Sterne und Notiz (S16, S45). **9b** Arbeit und Dauer mit Warnung, Termin-Blatt, Plan „Heute", Gericht- und Teilseite, Bereitstellen-Aufbau und Vorauswahl, Wochenleiste, erledigte Teile (S25, S27–S31, S39, S41, S58, S60; Teilseite nach Frage 4, Zeiten nach Frage 5). **9c** Filter und Sortierung (S42).
*Sören merkt:* Einmal „für 6" gilt überall; der Plan sagt, wie lange ein Tag wirklich dauert; montags findet er schnell etwas.

**Stufe 10 – Menü kochen** (braucht 8, 9 und E2). Gemeinsamer Vorgang je Termin, Gänge, Servierzeiten, Gang-Karte, „Anfangen um" (S24).
*Sören merkt:* Für den Abend mit Vorspeise und Hauptgang tippt er einmal „Kochen" und erfährt, wann er anfangen muss.

**Stufe 11 – Einkauf** (braucht E3). Zuerst die eine Zutatenzeile (S64), dann Laden-Ansicht, Mengen-Zustände, Abteilungen, Umrechnung, Bring nach Frage 6 (S33–S36).
*Sören merkt:* Im Laden streicht er durch, was im Wagen liegt, in der Reihenfolge des Markts.

**Stufe 12 – Fotos** (keine neue Ansicht; jederzeit nach 1). Vorschaubilder, Platzhalterfarbe, Vorladen (S46, S49).

**Stufe 13 – iPad-Seiten und Kreise** (braucht E3). iPad-Aufbau der übrigen Seiten, Kürzel und Ringfarben (S62, S63, K23, K24).

**In Entwurf und Bauplan mitzunehmen** (aus Runde 2; ändert das Konzept nicht):
- *E1:* „Rest lesen" sieht klar anders aus als „Weiter" und hat sichtbar Vorrang vor „45 Min. starten" und „Fertig"; Ort von „Rückgängig" (siehe unten, Runde 3); Meldungskarte im Kochmodus (stört Kreuz und Blatt-Knopf nicht, × sofort zu finden und in der Lesefolge vor dem Verdeckten, bei 200 % nicht über die halbe Seite) und auf gerollten Reiterseiten (der Daumen erreicht „Rückgängig"); Sprung der Karte, wenn die Timerzeile dazukommt; Trefferzonen von Griff und „Schritt n von m" ohne Überlappung; Kopf in einer Zeile (für den Namen bleiben gut 110 px); Timer-Kapsel mit „2:15 Std." (Innenabstand 8 px oder kürzeres Format); quittierte Ablaufzeile neben laufendem Timer; runder Knopf „Läuft gerade" mit Zahl oder Wort; Blatt „Läuft gerade" mit zwei Vorgängen und vier Timern; feste Zeilen beim Bereitstellen als ein Hinweisblock; Ablaufzeile und Kochzeile bei 195 × 422 und 844 × 390; „Plan übernehmen" am iPad mit leerem Plan sofort zu finden.
- *E2:* Teilzeile „25 Min. Arbeit · 2 Std. 30 Min. insgesamt" bei 390 px (kürzen oder umbrechen); `ansatz`-Satz am Regler; Kreis in 28 und 32 px mit „Mm"; „Für heute steht nichts an"; Bereitstellen am Tablet. Für Planseite und Bereitstellen ist E2 der Endstand, E1 zeigt dort nur die neuen Zeilen.
- *E3:* Vorratsliste „Zu Hause prüfen", leerer Einkauf.
- *Am Gerät (21, Punkt 12):* Liest VoiceOver beim Fokus auf den Kartenbehälter Inhalt und Warnung (sonst `aria-describedby`)? Hört man den Wechsel von „Rest lesen" zu „Weiter"? Werden `alert` und `#hinweis` bei offenem Blatt angesagt?
- *Bauplan:* Stufe 1: „Kein Kochvorgang läuft in diesem Fenster" heißt offene Kochseite, nicht ruhender Stand; Übergang vom heutigen `sw.js` testen; geladene Dateien gegen die Kennung prüfen. Stufe 2: Vor der Umwandlung überschreibt nichts den alten Stand, auch wenn `daten.json` nicht lädt; `merke`, `platz`, `erschienen`, `ruecknahme`, `nurTimer` im neuen Schema. Stufe 3a: Die eingefrorene Tabelle bleibt unverändert, auch wenn Schritte entfallen; „Vollei" und „Eigelb" in Gramm bis Stufe 11 als Vorrat führen. Stufe 5: „Gesehen" und Rollstand überstehen das Neuzeichnen der Bühne. Stufe 7a: `ansatz` ersetzt `faktor(r)` an einer Stelle, auch für Einkauf und Backen-Stufen. Stufe 10: Wird ein Termin zum Menü, geht der Gericht-Vorgang in den Menü-Vorgang über, und umgekehrt; Test am Raviolo-Gans-Menü.

**Dazu aus Runde 3** (je Rolle eine Zeile; ändert das Konzept nicht):
- *Alle, E1 – Ort von „Rückgängig":* E1 zeigt beide Orte und entscheidet dann. **Timerzeile** (Ergonomie): am Platz von „Ton aus", links „Jus +5 Min." oder „Timer Jus beendet"; nur wenn ein anderer Timer läutet, rückt der Knopf in die Karte; kostet keine Höhe. **Wechselblock** (UX, Gestaltung, Barrierefreiheit): immer oben im Bild, zählt zum „Gesehen", liegt nie unter der Kante; kostet einzeilig rund 24 px. Bis zur Entscheidung gilt 1.1 (Knopf in der Karte).
- *Ergonomie, E1 und Bauplan:* Erscheint „Rückgängig" unter dem sichtbaren Teil, muss das erkennbar sein, auch wenn die Karte schon als gesehen zählt. Schiebt sich die Ablaufzeile in ein offenes Blatt, gilt dort 1 s Tippsperre, vor allem im Blatt „Läuft gerade" mit „Verwerfen" und „Timer beenden". Läuft der in die Karte verdrängte Timer, bleibt „Timer beenden" dort; „Noch nicht fertig" wird nie ersetzt. „In der installierten App rollt keine Karte" gilt ohne den „Rückgängig"-Knopf.
- *UX, E1 und E2:* „Rückgängig" macht allein nie aus „Weiter" ein „Rest lesen" und ist nach „5 Min. länger" ohne Rollen zu sehen. Die Meldung oben liegt ohne Zeitgrenze über Kreuz, Umschalter „Bestellen · Im Laden" oder Suchfeld; × muss sofort zu finden sein. „Verwerfen · beendet 2 Timer" bei 390 und 320 px mit Abstand zu oft Getipptem. Die Pause wegen des Ofens eines anderen Vorgangs braucht „Jetzt schon weiter" und einen Weg zu diesem Vorgang.
- *Gestaltung, E1 und Bauplan:* „Rückgängig" in der Karte hat die Form des gewichenen „Timer n Min."-Knopfs; zeigen, wenn beide dort stehen. Kopf einzeilig 64 px: Platz für den Namen zeigen. „Verwerfen" zweizeilig und leiser als „Weiterkochen". Meldungskarte flach, × groß und rechts. „Ton aus" in voller Breite zusammen mit 500 px Höhe prüfen. Stufe 3b braucht für `404.html` die Fehlerseiten-Ansicht aus E1.
- *Barrierefreiheit:* Die Meldung oben verdeckt kein Fokusziel ganz (`scroll-padding-top` in ihrer Höhe, Escape schließt sie) und wird im Blatt genau einmal angesagt. Beim Betreten des Kochmodus gilt die Kartenregel vor der `h1`-Regel. `aria-labelledby` zeigt nicht auf den Knopf „…, Ablauf öffnen". Timerzeile und „+n" sind zwei Knöpfe nebeneinander. Kartenaktion vor dem Lesen: in 1.3 entschieden (gesperrt mit `aria-disabled`); E1 zeigt, wie die Sperre aussieht und dass „Rest lesen" als Weg erkennbar bleibt. Tippsperre im Laden mit VoiceOver und Schaltersteuerung prüfen.
- *Technik, Bauplan:* Stufe 8: „Läuft kein Timer" meint für die Blockade nur Timer des eigenen Vorgangs; Tests mit fremdem Ofen-Timer (laufend; abgelaufen und nie herausgenommen) und 24-Stunden-Timer daneben. Stufe 6: Bei wartenden Teilen nur „Erledigt", oder „Timer beenden" hakt mit „Rückgängig" ab; 6a nicht allein veröffentlichen; der Ton-Zustand kommt schon in 6b. 10.2: Die Ausnahme auch um `zeichne()` mit `betreten` und `verlassen`, um asynchrone Aktionen und `raeumeTimer` fangen; ein Test je Einstiegsweg. 7.2: „Rückgängig" nach „Fertig" stellt auch Gedecktes wieder her. 1.3: Die Sperre der Kartenaktion steht jetzt dort. Die Fehlerseite aus E1 zuerst liefern. Stufe 4 bei Ja zu Frage 8 als 4a (Datei, Status, „Jetzt wechseln") und 4b (Kopieren, Link, QR); ältere Dateien ohne Sterne löschen vorhandene nicht.
- *Küche:* Sahnekapsel: Die Karte sagt „je Füllung **1** Kapsel", nie zwei. Eine Beilage, die im Plan vor beiden Hauptspeisen steht, gehört zur ersten. Dessert mit Backen (Fondant): Ein abgelaufener Ofen-Timer geht immer vor, das Herausnehmen ist nie gesperrt (Test). Hält ein abgelaufener wartender Teil den Ofen, nennt ihn die Pause und führt zu „Erledigt".
- *Nutzer:* Rote Bete beim Durchgang angleichen (3 Kapseln in der Liste gegen 2 Durchgänge bei 6 Portionen).

---

## 21. Nur am echten Gerät zu prüfen

Die 22 Punkte aus Abschnitt 6 der Befunde gelten weiter. Dieses Konzept hängt an folgenden; sie werden vor dem jeweiligen Bau geprüft, die Punkte 2 und 3 während Stufe 6 mit einer Probefassung:

1. **Nutzbare Höhe** in der installierten App und in Safari samt sicheren Bereichen, auf Sörens iPhone und iPad; einmal Maßprobe gegen Gerät (vor Stufe 5).
2. **Sperre und App-Wechsel (Befunde 1, 2, 4):** Läutet es bei der Rückkehr ohne Tipp, auch nach einem Anruf? Sonst erscheint die Ton-Zeile.
3. **Stummschalter (3):** Läutet es mit `audioSession.type = 'playback'`? Wenn nein, sagt die feste Zeile zusätzlich „Stummschalter aus".
4. **Wachhalten (6, 7):** installierte App, Kochmodus, Bereitstellen, „Rezepte" mit Timer, „Im Laden"; auch nach App-Wechsel.
5. **iOS-Version beider Geräte** (Wake Lock, `CompressionStream`).
6. **Fassungswechsel:** beim Start und beim Fortsetzen der Home-Bildschirm-App; zwei Safari-Tabs.
7. **Home-Bildschirm-Speicher und Links (13, 14):** Öffnet ein QR-Code Safari oder die App? Geht „Kopieren" am iPhone und „Plan übernehmen" am iPad über die gemeinsame Zwischenablage?
8. **QR-Code:** Liest die iPad-Kamera 1200 Zeichen vom iPhone-Bildschirm auf 30 cm?
9. **Sicherung:** „In Dateien sichern" und „Sicherung laden" in der installierten App.
10. **Speicher nach 7 Tagen (15)** und `persist()`.
11. **Notch quer, nasse Finger, Randwisch, Tastatur (8–12):** nach Stufe 5.
12. **VoiceOver und Schaltersteuerung (19, 20):** Kartenwechsel, Alarm, modale Blätter.
13. **Fotos im Mobilfunk (22):** nach Stufe 12.

---

## 22. Was bewusst nicht gemacht wird

- **Kein Konto, kein Server, kein laufender Abgleich, keine Push-Mitteilungen.** Entschieden.
- **Kein „höchstens ein Kochvorgang".** Er hätte kein Ende und zöge Fremdes in eine Folge. Deshalb auch kein „Kochen" auf der Planseite und kein „Heute außerdem fällig".
- **Kein Feld `frisch`.** `waehrend` im Anrichten löst dieselben Fälle; am Schnitzel hätte es nichts bewirkt.
- **Kein Feld `grenzen`, kein `reichtFuer`.** Gerätegrößen stehen als Hinweis auf der Karte; Unteilbares regelt `ansatz` für das ganze Rezept.
- **Keine Herd-Belegung** (vorerst, Frage 3) und keine Prüfung, ob zwei Bleche in den Ofen passen.
- **Kein Kalender-Knopf.** Die geteilte `.ics`-Datei ist am iPhone unsicher; der Satz „Wecker stellen: morgen 9:13" genügt.
- **Keine Systemschriftgröße (S54).** Für sich kein AA-Verstoß. Die Kochkarte trägt 135 % rechnerisch nicht (in Safari brauchen schon heute bis zu 148 Schritte „Rest lesen"), und die festen Größen sind Regel. Seitenzoom bis 200 % bleibt bedienbar (1.4, 3.5).
- **Keine eingeklappten Gerichte im Einkauf.** Die Zeilen mit Foto und Haken sind festgelegt; den Platz schafft die Laden-Ansicht.
- **Keine versteckten Mengen und keine entfallende Restzeile** auf der Kochkarte.
- **Kein „Weiter ohne Timer", kein stiller Timer.** Entscheidung vom 26.12.
- **Keine eigene Queransicht fürs iPhone.**
- **Kreuz und Blatt-Knopf bleiben oben.**
- **Keine dritte Schriftgröße für den Kochsatz** (34 und 30 px).
- **Kein Zeitplan mit festen Uhrzeiten je Schritt.** Die Folge rechnet bei jedem „Weiter" neu.
- **Gänge und ihre Abstände (30 Minuten, vor dem Dessert 45) lassen sich nicht von Hand ändern.** Reicht das nicht, kommt es später.
- **Kein Mischen von Plan und Kochstand beim Übernehmen.** Sie werden ersetzt, mit „Rückgängig".
- **Sterne und Notizen gehen nicht ins Repo** und nicht in den Link.
- **Kein gebündeltes JavaScript, kein neuer Reiter, keine Einstellungsseite.**
- **K31:** harmlos, nichts zu tun.

---

## 23. Antworten auf die Runden

### Geändert gegenüber Fassung 4

Alles andere ist wörtlich gleich.

| Abschnitt | Änderung |
|---|---|
| Kopf | Fassung 5; Leseweise nennt die Fassungen 4, 3 und 2. |
| 1.2 | Fünfter Messfall: E1 zeigt für „Rückgängig" zwei Orte (Timerzeile, Wechselblock) und entscheidet, statt nur den Wechselblock zu prüfen. |
| 1.3 | Neu: Die Kartenaktionen „Timer n Min.", „Diesen jetzt machen" und „Noch nicht fertig · 5 Min. länger" sind gesperrt, bis die Karte gesehen ist; „Ton aus", „Timer beenden", „Zurück" und „Rest lesen" nie. Damit stimmt der Satz „kein Zustand, in dem man … einen Timer starten kann". |
| 5.5 Gans | Keulen: Verweis auf Stufe 3a nennt `braucht` und `waehrend`. |
| 5.5 Schnitzel | Die Rezeptnotiz „Nicht im Ofen warm halten" wird in 3a angeglichen (bis zwei auf dem Gitter, ab drei bei 80 °C, nie abdecken). |
| 20, Stufe 3a | Keulen: zusätzlich `waehrend` an jedem Schritt auf „3 Stunden ziehen lassen"; die rund 3 Stunden Mehrzeit entfallen (286 statt 472 Minuten; ohne die Änderung 282). Abnahmetest: jeder Keulen-Schritt nach „Knochen und Fond dazugeben". Satz zu Plan und „Anfangen um" gestrichen. Garkarte: Tür nur offen, wenn der Ofen noch heiß ist. Kaltstellen der Jus zwischen 7a und 8 im Hinweis ihres letzten Schritts. |
| 20, Stufe 8 | Nimmt `jus` aus `braucht`, das `waehrend` und den Kaltstell-Hinweis wieder heraus. |
| 20, Liste Runde 2 | „Rückgängig im Wechselblock" durch Verweis auf die Zeile aus Runde 3 ersetzt. |
| 20, Liste Runde 3 | Neue erste Zeile „Ort von Rückgängig": beide Orte mit Für und Wider, E1 entscheidet. Ergonomie: drei Ergänzungen. UX: Meldung über Kreuz, Umschalter, Suchfeld. Gestaltung: Platz für den Namen im 64-px-Kopf. Barrierefreiheit und Technik: Kartenaktion verweist auf 1.3; Technik: ein Test je Einstiegsweg (10.2). |
| 23 | Diese Tabelle. |

### Geändert gegenüber Fassung 3

In Runde 4 geprüft; die Zeilen zu Stufe 3a und 8 sind durch die Tabelle oben überholt.

| Abschnitt | Änderung |
|---|---|
| Kopf | Fassung 4; Leseweise nennt drei Runden. |
| 5.2 | Beispiel in Regel 8: statt des Schnitzel-Warmhaltens das Confit eines anderen Gerichts. |
| 5.5 Gans | Keulen: Verweis, dass der Teil in Stufe 3a `braucht: ["poekeln", "jus"]` hat. |
| 5.5 Schnitzel | Kein Ofen-Schritt, kein `geraet`, kein Timer mehr. Hinweis am ersten Schritt: „Fett nie allein lassen. Ab {=3} Schnitzeln jetzt den Ofen auf 80 °C stellen." (77 Zeichen); „Die Pfanne darf höchstens halb voll sein." steht im Satz. |
| 17 | Frage 8: „Sichern und übertragen aufteilen" statt „teilen". |
| 20, Stufe 3a | Keulen `braucht` bis Stufe 8 auch die Jus (rund 3 Stunden länger); Abnahme per Test mit `vorausberechnung`; Alternative „Garschritt im Teil Gänsejus" verworfen. |
| 20, Stufe 8 | Löst 3a ab: `jus` aus `braucht`, Vorheiz-Karte, Garkarte ohne Vorsatz; Test. |
| 20, Liste | Absatz „Dazu aus Runde 3": je Rolle eine Zeile. |
| 23 | Diese Tabelle, „Antwort auf Runde 3"; in der Antwort auf Runde 2 die Zeile Technik 4 angepasst. |

### Antwort auf Runde 3

| Rolle, Nr. | Stichwort | Antwort |
|---|---|---|
| Technik 1 | Keulen-Garkarte kommt vor dem Rösten der Knochen | erledigt in 20 (3a und 8) und 5.5: `braucht` erzwingt die Reihenfolge, Test mit `vorausberechnung`, Ablösung in Stufe 8 |
| Küche 1 | Ofen-Schritt hält das Schnitzel am heißen Fett auf | erledigt in 5.5: nur noch ein Hinweis im ersten Schritt, Fettwarnung bleibt |

### Geändert gegenüber Fassung 2

In Runde 3 geprüft.

| Abschnitt | Änderung |
|---|---|
| 0 | Leitregeln 1, 6 und 7 im Wortlaut angepasst („Rest lesen" für jeden rechten Knopf, Meldung fest am Fensterrand, „unter den Handlungsknöpfen"). |
| 1.1 | „Rückgängig" ist keine Kartenaktion mehr, sondern ein benannter Knopf in der Karte; „Noch nicht fertig · 5 Min. länger" behält immer seinen Platz. Tipp auf die laufende Timerzeile zeigt die Karte des Warteschritts. |
| 1.2 | Einzeiliger Kopf auf 64 px festgelegt (8 px Rand oben). Fünfter Messfall mit „Rückgängig"-Knopf: 31 / 577 / 906 / 2080 Schritte brauchen „Rest lesen"; nicht Teil der Abnahme. |
| 1.3 | „Rest lesen" ersetzt jeden rechten Knopf, der die Karte verlässt oder einen Timer startet. Zugänglicher Name beginnt mit „Rest lesen". „Gesehen" gilt je Karte und Inhalt. |
| 1.6, 12.2 | Zutaten- und Ablauf-Blatt bleiben beim Timer-Ablauf offen, „Ton aus" als erste Zeile. Meldungen, die in einem Blatt entstehen, stehen im Blatt. |
| 2.1, 6.7 | Menü-Vorauswahl nur bei „Kochen" auf Rezept und Gericht; „Teil kochen" wählt nur den Teil vor. |
| 2.2, 2.4, 3.6 | „Verwerfen" steht auch beim Bereitstellen in der Zeile „Läuft: …"; es beendet alle Timer des Vorgangs und sagt das. |
| 2.3, 6.7 | Ein wartender Teil wird nie vorgewählt und beginnt nie neu; beim Bereitstellen steht er als „wartet" oder „abgelaufen". |
| 3.4, Frage 2 | Satz zur langen Wartezeit: „Die App läutet dafür nur, wenn sie gerade offen ist. Wecker stellen: …" |
| 3.5 | Unter 320 px Breite steht „Ton aus" in voller Breite unter der Ablaufzeile. |
| 3.7, 3.8 | Meldung fest am oberen Fensterrand, liegt über dem Inhalt, bleibt beim Rollen. Schwarz-Regel genauer: Auswahlzustände bleiben dunkel. |
| 4.3, 5.5 | `ansatz`-Satz auch im Termin-Blatt. Gans: Bräter 40 statt 15 Minuten, „(oder mehr Schmalz)", Vorheiz-Karte der Keulen erst ab Stufe 8. Schnitzel: Hinweis führt zurück zum Panieren, Ofen 80 °C als Schritt. Sahnekapsel gezählt, zweiter Durchgang kühlt wieder. Panna cotta: `{=1,7–2}`. |
| 5.2 | Regel 8 zählt den Ofen über alle Kochvorgänge und wartenden Teile. Regel 9 gilt in einem Anrichten mit Termin erst ab dessen geplantem Beginn. |
| 6.1 | Beilagen und Soßen gehören immer zur Hauptspeise. Gesperrt ist nur das Schlussstück eines späteren Gangs. Dessert 45 Minuten nach dem Gang davor. Servierzeiten stehen vor dem Kochen in Plan und Bereitstellen. |
| 6.2 | Die Warnung nennt den Ofen, wenn er der Grund ist. |
| 7.1 | Tippsperre bis 0,5 s nach dem Nachrücken. |
| 7.2 | „Habe ich" und „im Wagen" als zwei Zahlen. Gekürzt wird nur bei echter Planänderung und um genau die weggefallene Menge; der Haken eines Gerichts ändert nur die Anzeige. |
| 10.2 | Eine Ablehnung beim Schreiben bricht die ganze Handlung ab (Ausnahme bis zum Einstieg). |
| 12.1, 13 | Kartenbehälter mit `role="group"`, Name des Teils ist `h1`. Kreisbuchstaben am Tablet 20 px. |
| 16 | Widersprüche 19 bis 21 aus Runde 2. |
| 17 | Frage 5 einfacher, Frage 7 genauer, neue Frage 8 zur Reihenfolge der Stufen 4 bis 6. |
| 18 | Regeltexte zu „Rest lesen", Schwarz, Meldungen; neuer Satz zur Kochzeile; Rezeptfelder als eine Zeile. |
| 20, 21 | Stufe 1 braucht die Fehlerseite aus E1. Stufe 3a ohne 90-°C-Vorheiz-Karte der Keulen. Stufe 5: „+n" öffnet bis 6b „Alle Timer". Stufe 6 in 6a bis 6c. Liste „In Entwurf und Bauplan mitzunehmen". Ton-Prüfung am Gerät während Stufe 6. |
| 23 | Antwort auf Runde 1 gekürzt. |

### Antwort auf Runde 2

| Rolle, Nr. | Stichwort | Antwort |
|---|---|---|
| UX 1 | liegengebliebener Vorgang nicht zu beenden | erledigt in 2.4 und 2.2: „Verwerfen" in der Zeile „Läuft: …" beim Bereitstellen, danach „Los geht's" |
| UX 2 | Meldung nach dem Rollen unsichtbar | erledigt in 3.7: fest am oberen Fensterrand, über dem Inhalt, verschiebt nichts |
| UX 3 | „Rest lesen" nur für „Weiter" | erledigt in 1.3, 0 und 18: für jeden rechten Knopf, auch „45 Min. starten", „Fertig", „Wieder zu Schritt n", „Jetzt schon weiter" |
| UX 4 | „Teil kochen" wählt das ganze Menü vor | erledigt in 2.1 und 6.7: nur dieser Teil, die übrigen ohne Haken darunter |
| Ergonomie 1 | „Rückgängig" verdrängt „Noch nicht fertig" | erledigt in 1.1: „Noch nicht fertig" behält den Platz, „Rückgängig" steht benannt in der Karte; Höhe nachgerechnet (1.2, fünfter Fall) |
| Barrierefreiheit 1 | Blätter schließen oder bleiben offen | erledigt in 1.6 und 12.2: Sie bleiben offen, „Ton aus" als erste Zeile |
| Barrierefreiheit 2 | Name von „Rest lesen" | erledigt in 1.3: Der Name ist die sichtbare Beschriftung, ein Zusatz steht dahinter |
| Technik 1 | Ablehnung verwirft die Handlung nicht | erledigt in 10.2: Ausnahme bricht die ganze Handlung ab; Test mit „Weiter", das einen Timer startet |
| Technik 2 | wartender Teil erneut vorgewählt | erledigt in 2.3 und 6.7: nie vorgewählt, steht als „wartet" oder „abgelaufen" |
| Technik 3 | Haken löscht Einkaufszustände | erledigt in 7.2: Nur echte Planänderungen kürzen; der Haken ändert nur die Anzeige |
| Technik 4 | Ofen nur im eigenen Vorgang geschützt | erledigt in 5.2: Regel 8 zählt alle Vorgänge und wartenden Teile; das Warmhalten der Schnitzel zählt seit Fassung 4 nicht mehr mit (5.5) |
| Küche 1 | Vorspeise nicht anrichtbar, während die Gans im Ofen ist | erledigt in 6.1: Gesperrt ist nur das Schlussstück des späteren Gangs; Test Rote Bete und Gans |
| Küche 2 | Beilagen als eigene Gänge | erledigt in 6.1: Beilagen und Soßen gehören immer zur Hauptspeise; im Gang füllen sich die Anrichten die Wartezeiten |
| Küche 3 | „Vorheizen zuerst" blockiert den Ofen | erledigt in 5.2: im Anrichten erst ab dem geplanten Beginn; Test Gans und Fondant |
| Küche 4 | Stufe 3a verstellt den Ofen | erledigt in 20 (3a) und 5.5: keine 90-°C-Vorheiz-Karte vor Stufe 8, die Garkarte sagt „Wenn die Knochen aus dem Ofen sind: …" |

**Sollte, übernommen:** UX: Tipp auf die Timerzeile (1.1), „Verwerfen" beendet Timer (2.2), zwei Zahlen (7.2), „Alle Timer" bis 6b (20), Kochzeilen-Regel (18). Ergonomie: Kopf 64 px statt die Messung auf 72 px umzustellen (1.2), Tippsperre nach dem Nachrücken (7.1). Nutzer: genaues Kürzen (7.2), Servierzeiten vorher (6.1), Fragen 5 und 7. Küche: alle sechs (5.5, 6.1, 6.2, 4.3). Gestaltung: alle sechs (13, 3.8, 3.7, 18, 20). Barrierefreiheit: `h1` und `role="group"` (12.1), Ablaufzeile unter 320 px (3.5), „Rückgängig" im Blatt (12.2), „gesehen" je Karte (1.3). Technik: 6a bis 6c, Stufe 2 ohne Verhaltensänderung (20), Satz in Frage 2, Geräteprüfung während Stufe 6 (21).

**Abgelehnt oder anders gelöst:**
- Ergonomie, Blätter beim Ablauf schließen: abgelehnt, weil die Barrierefreiheit das Offenbleiben als Muss verlangt (Widerspruch 19).
- Ergonomie und Nutzer, Stufen 5 und 6 vor 4: nicht entschieden, sondern Frage 8, weil die Übergabe ein Blocker ist.
- Ergonomie, Wortlaut „Darauf ist kein Verlass": Der Satz sagt jetzt genauer, wann die App läutet (3.4).
- Technik, Zusatz zu Frage 3 (Ofen nur im eigenen Vorgang): entfällt, weil der Ofen jetzt über alle Vorgänge gezählt wird.
- Gestaltung, quittierte Ablaufzeile gibt dem laufenden Timer die Zeile zurück: bleibt als Entwurfsfrage in E1 (20).

### Antwort auf Runde 1 (gekürzt; Nummer → Abschnitt)

- **UX:** 1 → 2.1, 2.2, 2.5 · 2 → 2.4 · 3 → 2.1 · 4 → 2.1 · 5 → 6.6 · 6 → 2.2, 2.3 · 7 → 7.1, 7.2 · 8 → 7.1 · 9 → 7.1, 22 · 10 → 9.1 · 11 → 3.4, 3.7 · 12 → 20.
- **Ergonomie:** 1 → 1.1, 1.2 · 2 → 1.2 · 3 → 1.3 · 4 → 1.4 · 5 → 1.1 · 6 → 1.1, 3.7 · 7 → 3.4 · 8 → 3.4, Frage 2 · 9 → 1.7, 2.3 · 10 → 1.2 · 11 → 20 · 12 → 7.1. Abgelehnt: 56 px Zeilenhöhe im Laden (Listenzeilen sind 52 px, Widerspruch 18).
- **Nutzer:** 1 → 2.1, 2.2 · 2 → 6.2 · 3 → 7.2 · 4 → 1.1, 1.2 · 5 → 4.1 · 6 → 10.1 · 7 → 4.2 · 8 → 20.
- **Küche:** 1 bis 3 → 5.2 · 4 bis 7 → 5.5 · 8 bis 10 → 6.1 · 11, 12, 14 → 4.3 · 13 → 4.2 · 15 → 5.5 · 16 → 1.8 · 17 → 20 (3a). Nicht übernommen: `platten` je Topf (Frage 3).
- **Gestaltung:** 1 bis 3 → 3.5 · 4 → 1.1 · 5 → 3.8 · 6 → 3.7 · 7 → 9.2 · 8 → 6.4 · 9, 10 → 20 · 11 → 13, 15.
- **Barrierefreiheit:** 1 → 1.3 · 2 → 1.4 · 3 → 12.1 · 4 → 3.1, 3.5, 12.2 · 5 → 3.4, 3.7 · 6 → 7.1, 9.2, 9.3 · 7 → 3.5. Abgelehnt: die Probe fallen zu lassen, sobald Satz oder Hinweis rollen (auf kleinen Fenstern unvermeidbar, sicher durch „Rest lesen"); Maßprobe bei 135 % (Systemschrift gestrichen, 22).
- **Technik:** 1, 2 → 11.1, 11.2 · 3 → 5.4 · 4 → 2.5 · 5 → 2 · 6 → 2.2, 2.3 · 7 → 10.2 · 8 → 3.2 · 9 → 1.2 · 10 bis 12 → 20 · 13 → 5.2 · 14 → 10.1 · 15 → 7.2. Nicht übernommen: Wachhalten nach dem Ablauf auf 30 Minuten begrenzen (widerspricht „läuten, bis quittiert").

---

## 24. Nachtrag aus den Entwürfen E1 (27.12.2026)

Die Entwürfe E1 liegen auf der Zeichenfläche, Seite „Verbesserung" (A1–A60, B1–B41). Sören hat sechs offene Punkte entschieden; wo sie von einem Abschnitt oben abweichen, gilt dieser Nachtrag.

1. „Rückgängig" im Kochmodus liegt im Wechselblock, nicht in der Timerzeile (zu 1.1/1.2; Ansichten A21, A22, A60).
2. Die Meldung steht im Kochmodus am iPhone am oberen Rand zwischen Kreuz und Blatt-Knopf, sodass beide frei bleiben (zu 3.7; A47).
3. Am kleinen Tablet darf „Noch nicht fertig · 5 Min. länger" bei Platzmangel in die rechte Spalte; die linke Spalte rollt weiterhin nie (zu 1.4 und `konzept-tablet.md`; A39).
4. Läuft ein Kochvorgang ohne Timer, zeigt die Kochzeile rechts die Kapsel „Läuft gerade" (zu 3.5; B7, Fassung A).
5. Im Blatt „Läuft gerade" stehen die Timer zuerst, dann die Kochvorgänge, dann Liegengebliebenes (ändert 3.6; B16).
6. Ist ein Timer quittiert und läuft ein anderer, steht der nächste laufende mit Zeit als Kapsel daneben (ändert 1.1 „+n laufen"; A15).

In den Bauplan mitzunehmen, weil die Entwürfe es gezeigt haben:
- Die Maßprobe der Kochkarte (1.2) läuft vor Stufe 5 mit dem gezeichneten Aufbau neu: Zwei volle Karten waren dort 19 und 24 px zu hoch, obwohl die frühere Messung für die installierte App keinen Fall ergab.
- Die Lagerzeile der Gans (5.5) ist mit rund 70 Zeichen länger als die Grenze von 60; Text kürzen oder Grenze anheben (Stufe 7a).
- Fertig-Zeichen am Tablet: Bei 87 Zeichen auf jeder Karte passen 4 von 213 Rückkehrkarten nicht; Höchstlänge für `fertig` festlegen oder „Rest lesen" auch am Tablet (Stufe 7a).
- Knopftexte wie „3 Std. 30 Min. starten" und „Wieder zu Schritt 13" brauchen eine Kurzform oder zwei Zeilen (Stufe 5).
- Noch zu zeichnen vor Stufe 4a: Sicherung unlesbar oder aus neuerem Format; vor 4b: Link unlesbar; vor Stufe 1: Erstbesuch ohne Netz.
