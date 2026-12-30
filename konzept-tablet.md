# Konzept: Tablet-Modus

Stand 25.12.2026. Entwurf in Claude Design: Seite „Tablet-Modus“ mit dreizehn Ansichten (Kochmodus quer in acht Zuständen, hoch in drei, Bereitstellen quer und hoch), lokal `entwurf-vorschau/T*.html`. Noch nicht abgenommen, noch nichts gebaut.

## Ausgangslage

Die App ist heute überall eine Spalte von höchstens 480 px. Auf einem Tablet im Querformat (rund 1180 × 820 Punkte) steht diese Spalte in der Mitte, zwei Drittel des Bildschirms bleiben leer, und die Schrift ist so groß wie am Telefon.

Das passt nicht zur Küche. Das Telefon hält man in der Hand, etwa 35 cm vor den Augen. Das Tablet steht auf der Arbeitsplatte oder am Regal, 70 bis 100 cm entfernt, und man schaut mit nassen Händen kurz hinüber.

## Leitgedanke

Das Tablet ist in der Küche kein großes Telefon, sondern eine Tafel: Man liest aus der Entfernung und tippt selten. Der Platz wird für zwei Dinge genutzt, in dieser Reihenfolge:

1. Größere Schrift, passend zum Abstand.
2. Dinge nebeneinander zeigen, für die man am Telefon tippen muss (Zutaten, Timer, nächster Schritt).

Mehr Inhalt je Karte gibt es nicht. Ein Schritt bleibt ein Schritt.

## Wann der Tablet-Modus gilt

| Lage | Bedingung | Aufbau |
| --- | --- | --- |
| Telefon | Breite unter 700 px | wie heute |
| Tablet hoch | Breite ab 700 px, höher als breit | eine Spalte, große Schrift |
| Tablet quer | Breite ab 900 px, Höhe ab 700 px, breiter als hoch | zwei Spalten, große Schrift |

Die Grenze von 700 px schließt das iPad mini ein (744 px hochkant). Das iPhone im Querformat bleibt außen vor: Es ist zu niedrig (430 px) für eine Kochkarte. Die Mindesthöhe von 700 px ist die, bei der der vollste Fall noch ganz passt (Ansicht 1h); alle iPads liegen darüber (iPad mini quer: 744 px). Ein niedrigeres Fenster bekommt die Telefon-Ansicht. Ein PC-Fenster in passender Größe bekommt denselben Aufbau wie das Tablet quer.

Es gibt keinen Schalter „Tablet-Modus". Die App richtet sich nach dem Bildschirm und wechselt beim Drehen sofort. Schritt, laufende Timer und die gemerkte Stelle bleiben dabei erhalten. Ein offenes Zutaten-Blatt oder die aufgeklappte Zutatenliste wird beim Wechsel geschlossen.

## Was man beim Kochen braucht

Die Prüfung mit Küchenpraktiker, Software-Ergonom und UX-Designer hat die Inhalte auf vier Fragen verdichtet. Alles andere ist vom Kochbildschirm verschwunden.

1. **Was tue ich jetzt?** Der Satz, dazu Warnung oder Fertig-Zeichen (Hinweis).
2. **Was brennt an?** Die laufenden und abgelaufenen Timer.
3. **Was nehme ich dafür in die Hand?** Die Zutaten dieses Schritts mit ihren Mengen.
4. **Was kommt gleich?** Der nächste Schritt, damit man schon danach greifen kann.

## Tablet-Schriftskala (Kochen und Bereitstellen)

| Größe | Verwendung |
| --- | --- |
| 56 px, ersatzweise 48 und 40 | Schritt-Satz: die größte Stufe, bei der Satz und Hinweis ganz auf die Karte passen |
| 44 px | Restzeit eines Timers |
| 34 px | Hinweis, Seitentitel „Bereitstellen" |
| 28 px | Zutaten, Name des Teils, „fertig gegen" |
| 24 px | Knöpfe, Timer-Name, „Schritt n von m", „Danach", Geräte |
| 20 px | Überschriften der Blöcke, zweite Zeile der Timer, „noch ca." |

Kleiner als 20 px ist nichts. Nach ISO 9241-303 sind 34 px aus 100 cm das Minimum (16 Bogenminuten), gut lesbar wird es ab etwa 44 px. Satz und Timer-Zeit liegen darüber, der Hinweis genau auf dem Minimum und wird deshalb nie kleiner: Wird es eng, schrumpft nur der Satz. Die Zutaten mit 28 px liest man beim Herantreten. Graue Schrift nur in #5C5C5C (Kontrast 6:1), kein helleres Grau.

## Kochmodus im Querformat

```
┌──────────────────────────────────────────┬──────────────────────────┐
│ ✕ (J) Pilz-Portwein-Jus  fertig gegen 18:40 │ Timer                 │
│       Schritt 4 von 9    noch ca. 1 Std. 10 │ [ Timer 12 Min. starten ] │
│ ━━━━━━━━━━━━━●────────────────────       │ Nudelteig        08:30   │
│                                          │ Selleriepüree    42:10   │
│ 200 ml Portwein und                      │  Sellerie bei 180 °C …   │
│ 150 ml Rotwein angießen                  │                          │
│ und auf ein Drittel einkochen.           │ Dieser Schritt   Alle 7 ›│
│                                          │ 200 ml  Portwein, rot    │
│ ▌Fertig, wenn die Flüssigkeit            │ 150 ml  Rotwein, trocken │
│ ▌sirupartig vom Löffel läuft.            │                          │
│                                          │ Danach                   │
│ [   ‹ Zurück   ]    [   Weiter ›   ]     │ 400 ml Kalbsfond und …   │
└──────────────────────────────────────────┴──────────────────────────┘
```

**Linke Spalte: die Karte.**

- Kopfzeile: Schließen, Foto und Name des Teils (bricht notfalls auf zwei Zeilen um, wird nie abgeschnitten), „Schritt n von m"; rechts „fertig gegen" groß und „noch ca." klein darunter.
- Der Satz beginnt immer an derselben Stelle, oben bündig. Die Zeile „solange: …" des Telefons entfällt am Tablet, weil die Timer daneben stehen.
- Der Hinweis steht in dunkler Schrift (34 px) mit einem Strich am linken Rand. Er trägt Warnung und Fertig-Zeichen.
- **Andere Portionszahl:** Die Mengen werden überall umgerechnet: im Satz selbst, bei „Dieser Schritt" und in „Danach". Eine falsche Zahl steht nirgends. Unter dem Satz steht klein „Mengen für 4 Portionen umgerechnet", und die Überschrift rechts heißt „Dieser Schritt · 4 Portionen". Umgerechnet wird eine fette Zahl genau dann, wenn sie die Menge einer Zutat aus der Liste ist: Zahl, wahlweise eine Einheit (g, kg, ml, l, EL, TL, Stück, Prise, Zehe, Zweig, Blatt, Scheibe, Bund, Dose und was die Zutatenliste sonst als Einheit führt), dann die Zutat. Sie wird gerechnet und gerundet wie die Zeile in der Zutatenliste, damit Satz, „Dieser Schritt" und Bereitstellen dieselbe Zahl zeigen („4 Zehen Knoblauch"). Unverändert bleiben Minuten, Stunden, Stufe, Ring, °C, cm, „Portionen", Angaben mit „je" („je 1 Scheibe Speck") und Schnittangaben („in 10 Scheiben schneiden"). Ist eine fette Zahl keins von beidem eindeutig, bleibt sie stehen und bekommt den Zusatz „(für 2 Portionen)". Der Satz „Topf- und Pfannengröße prüfen" steht bei doppelter Menge einmal beim Bereitstellen, nicht auf jeder Karte.
- Zurück und Weiter gleich breit, 72 px hoch, 32 px Abstand. Am letzten Schritt heißt der rechte Knopf „Fertig".
- **Nach einem Sprung** (Tipp auf einen Timer) steht über Zurück und Weiter der helle Knopf „Wieder zu Schritt n" mit dunklem Rand. Solange er da ist, ist auch „Fertig" hell: Wer nur nachsieht, schließt nicht versehentlich ab. Die Timer bleiben dabei sichtbar.
- Fortschrittsbalken: Schiene 8 px mit Kontrast 3:1, Griff 32 px, Trefferzone 56 px. Gesprungen wird nur durch Ziehen am Griff, nicht durch Antippen der Schiene, damit ein Wischer mit dem Tuch nichts verstellt.
- Die linke Spalte rollt nie. Passt der Text nicht, greift die nächstkleinere Stufe des Satzes.

**Rechte Spalte (440 px, bei kleinen Tablets 400 px): die Ablage.** Die Reihenfolge ist fest und folgt der Dringlichkeit.

1. **Timer**, ganz oben und nie wegrollbar.
   - **Abgelaufen** steht zuoberst: dunkle Fläche, oben Name in 28 px und rechts das Wort „abgelaufen", darunter die Zeit seit Ablauf („+1:12") in 44 px und rechts „Ton aus" (72 px), dazu der Ton wie heute. So passt die Karte auch in die schmale Ablage (400 px) und bei langen Zeiten. Die Fläche neben „Ton aus" springt zum Schritt. Das Wort „Fertig" bleibt dem Knopf am Ende vorbehalten.
   - **Der Timer dieses Schritts** hat darunter einen festen Platz von 88 px Höhe. Erst steht dort „Timer n Min. starten". Nach dem Tipp wird daraus an derselben Stelle und in derselben Höhe die Zeile „Dieser Schritt" mit Restzeit in 44 px und dem Knopf „Beenden" (mit „Rückgängig"). Nichts rutscht unter den Finger. Am Warteschritt steht dort „Timer n Min. · startet mit dem Knopf unten“ und auf der Karte „Ohne Timer weiter“; verdrängt „Noch nicht fertig“ diesen Knopf, rückt er hierher (30.12.2026). Jeder Timer der Ablage lässt sich nach links wegwischen, auch im Blatt „Alle Timer“ und in der Pause.
   - **Die übrigen Timer** stehen darunter, nach Restzeit sortiert, der kürzeste zuerst. Jede Zeile: Foto mit Farbring, voller Name des Teils (zweizeilig, nie abgeschnitten), Restzeit in 44 px; darunter der Satz des zugehörigen Schritts in einer Zeile. Dort steht auch die Temperatur („Sellerie bei 180 °C Umluft backen"), ohne neues Datenfeld. Timer eines anderen Gerichts nennen dort das Gericht.
   - **Eingeklappt:** Wird es eng, bleibt von den übrigen Timern eine Zeile: der dringendste mit Name und Zeit, dahinter „+n ›". Die ganze Zeile ist ein Ziel: Ein Tipp öffnet ein Blatt mit allen Timern (Zeit in 44 px); zu einem Schritt springt man erst aus dem Blatt. Es beginnt unter den abgelaufenen Timern, verdeckt sie nie und schließt sich beim Blättern, über ✕ und sofort, wenn ein Timer abläuft.
   - Ein Tipp auf eine ausgeklappte Timerzeile springt zum Schritt.
   - Der Block trägt keine Überschrift; die Zeitanzeigen erklären sich selbst.
   - **Tippsperre:** Nach Start, „Ton aus", „Beenden" und jedem Umsortieren nimmt der ganze Timer-Block eine Sekunde lang keine Tipps an, auch nicht „Beenden", „Ton aus" und Start. Ein Doppeltipp mit nasser Hand trifft so kein anderes Ziel.
   - Läuft kein Timer und hat der Schritt keinen, entfällt der Block.
2. **Dieser Schritt:** nur die Zutaten, die im Satz vorkommen, in 28 px, schwarz.
   - Nennt der Satz eine Menge, gilt diese („20 g Butter", auch wenn die Liste 30 g führt). Nennt er keine, steht die Menge aus der Zutatenliste da. Nennt er nur einen Teil ohne Zahl („die übrige Butter", „die Hälfte der Pinienkerne"), steht statt der Gesamtmenge „Rest" oder „die Hälfte" da.
   - Die letzte Zeile der Karte, „Alle n Zutaten ›" (64 px hoch, volle Breite), öffnet die ganze Liste des Teils als Blatt. Das Blatt beginnt unter dem Timer-Block und verdeckt ihn nie. Es schließt sich beim Blättern und sofort, wenn ein Timer abläuft.
   - Lässt sich keine Zutat zuordnen, bleibt nur die Zeile „Alle n Zutaten ›".
3. **Danach:** der nächste Schritt in 24 px, höchstens drei Zeilen, unten in der Spalte verankert. Nicht antippbar, damit es kein zweites „Weiter" gibt. Am letzten Schritt steht nichts.

**Was immer sichtbar bleibt:** Satz und Hinweis ganz, jeder abgelaufene Timer, der Timer dieses Schritts und die Zutaten dieses Schritts. Alles andere weicht, in dieser Reihenfolge und in beiden Lagen gleich:

1. „Danach" entfällt.
2. Die übrigen Timer verlieren ihre zweite Zeile, ebenso die abgelaufene Karte.
3. Die übrigen Timer klappen zu einer Zeile ein („Füllung 17:05 · +1 ›").
4. Die Zutatenzeilen werden 52 px hoch.
5. Der Satz wird eine Stufe kleiner (bis 40 px). Der Hinweis bleibt bei 34 px.
6. Reicht es für die Zutaten immer noch nicht (viele Zutaten in einem Schritt), bleiben so viele Zeilen stehen, wie passen, mindestens drei; die letzte Zeile heißt dann „+2 weitere · Alle n Zutaten ›" und öffnet das Blatt. Nichts wird stumm abgeschnitten.

Die Ansichten 1g (quer), 1h (kleines Tablet quer, 1133 × 700) und 2c (hoch) zeigen den vollsten Fall: ein abgelaufener Timer, der eigene, zwei weitere, ein Satz mit 160 Zeichen, ein Hinweis mit 90 und drei Zutaten. Alle drei passen, ohne dass etwas abgeschnitten wird. In der rechten Spalte rollt nichts.

## Kochmodus im Hochformat

Dieselben Blöcke in derselben Reihenfolge untereinander: Karte, Timer, Zutaten des Schritts. Der Satz hat Vorrang; die Blöcke darunter sind flach gebaut:

- Ein abgelaufener Timer steht in voller Breite in einer Zeile (Name, „abgelaufen +1:12", „Ton aus").
- Der Timer dieses Schritts hat darunter immer eine eigene Zeile in voller Breite, vor dem Start („Timer n Min. starten") wie danach (Restzeit und „Beenden"). Nichts rutscht.
- Die übrigen Timer stehen darunter nebeneinander; wird es nach der Rangfolge eng, klappen sie zu einer Zeile ein.
- Die Zutaten des Schritts stehen in zwei Spalten, rechts daneben das Feld „Alle n ›".
- „Danach" steht unter den Zutaten, wenn der Satz kurz ist (Ansicht 2); bei langem Satz oder vollem Timer-Block entfällt es nach der Rangfolge.
- Zurück und Weiter stehen fest am unteren Rand.

## Bereitstellen

- Gruppiert nach Teil: je Teil eine Überschrift mit Foto, Farbring und Minuten, darunter seine Zutaten zum Abhaken. „Geschirr und Geräte" ist eine weitere Gruppe und ebenfalls abhakbar.
- Quer fließen die Gruppen in zwei Spalten über die ganze Breite, hoch stehen sie untereinander. Die Liste rollt, „Los geht's" bleibt unten fest.
- Zeilen 64 px hoch, Schrift 28 px (Geräte 24 px). Die ganze Zeile ist Tippfläche.
- Der Verlauf am unteren Rand der Liste ist kurz (24 px), damit die nächste Zeile lesbar angeschnitten bleibt.
- Abgehaktes ist durchgestrichen und grau (#5C5C5C) und trägt den Haken: drei Merkmale, nicht nur Farbe.
- Oben rechts der Zähler „4 von 15" über alle Teile.
- Bei anderer Portionszahl stehen umgerechnete Mengen da, und unter dem Titel steht „für 4 Portionen"; ab doppelter Menge mit dem Zusatz „Topf- und Pfannengröße prüfen".
- Haltbarkeit („hält 3 Tage") steht hier nicht; sie gehört in den Plan.

## Daten, die der Entwurf braucht

- **Zutaten je Schritt:** Die Zuordnung entsteht im Modell aus dem Satz (fette Menge und folgendes Wort, sonst Namensvergleich mit der Zutatenliste des Teils). Sie bekommt einen Test, unter anderem für Teilmengen. Findet sich nichts, wird nichts gezeigt; geraten wird nie.
- **Teilmengen ohne Zahl:** Nennt der Satz bei einer Zutat „restlich", „übrig", „Rest", „Hälfte", „Drittel" oder „etwas", zeigt die Zeile bei „Dieser Schritt" statt der Gesamtmenge dieses Wort („Rest", „die Hälfte") oder keine Menge. Gehört in den Zuordnungstest.
- **Timer-Zeile:** nutzt den vorhandenen Satz des Schritts.
- **Testfälle fürs Umrechnen** (aus echten Rezepten): „2 Zweige Thymian", „2 Zehen Knoblauch", „45 Minuten auf Stufe 5", „50–58 °C", „in 4–5 Portionen", „je 1 Scheibe Speck", „in 10 Scheiben schneiden".
- **Mengen im Satz umrechnen:** Die fett ausgezeichneten Mengen des Schritttexts werden im Modell mit dem Portionsfaktor multipliziert und wie in der Zutatenliste gerundet; mit Test. Das gilt dann auch am Telefon und ersetzt dort den heutigen Mengenhinweis.
- **Nicht im Entwurf, weil Daten fehlen:** „Jetzt schon" beim Bereitstellen (Ofen vorheizen, Wasser aufsetzen) und „dann: …" nach Ablauf eines Timers. Beides bräuchte neue Felder im Rezeptformat.

## Die übrigen Seiten

Sie sind am Tablet nachrangig, weil man dort plant und nicht kocht. Sie sollen nur den Platz nicht verschenken:

- **Rezepte:** Karussell in voller Breite, darunter die Liste als Raster mit zwei (hoch) oder drei (quer) Spalten.
- **Rezept und Gericht:** Foto und Zutaten links, Teile und Schritte rechts.
- **Plan:** Wochenleiste und Sammlung links, der gewählte Tag rechts.
- **Einkauf:** Gerichte mit Haken links, die Liste rechts.

Schrift und Zeilenhöhen bleiben auf diesen Seiten wie am Telefon. Man sitzt dabei näher am Gerät.

## Menüführung

Die Regeln aus `konzept-navigation.md` gelten unverändert. Reiterleiste und Aktionsreihe bleiben unten in der Mitte, höchstens 480 px breit. Eine Seitenleiste wäre am Tablet üblich, brächte aber ein zweites Bedienmuster. Kochmodus und Bereitstellen bleiben Vollbild ohne Reiter.

## Technik

- Reines CSS mit Media-Abfragen für Raster und Schriftgrößen. Die Stufen der Kochschrift kommen aus einer CSS-Variable statt aus der festen Liste `[34, 30]`.
- Die Ablage (Timer, Zutaten des Schritts, Danach) ist ein eigener Baustein in `ansichten/teile/`. Der Kochmodus zeichnet ihn nur, wenn der Bildschirm breit genug ist. Das Zutaten-Blatt und die Timer-Kapseln bleiben für das Telefon.
- Die Zuordnung der Zutaten zum Schritt ist Fachlogik und kommt ins Modell, mit Test.
- Der Bildschirm bleibt wie heute wach.

## Reihenfolge

1. Kochmodus quer und hoch (der eigentliche Gewinn).
2. Bereitstellen.
3. Die übrigen Seiten.

Vor dem Bau kommt der Entwurf in Claude Design, zuerst nur Schritt 1.

## Entscheidungen (Sören, 25.12.2026: den Empfehlungen folgen)

1. **Gerät:** irgendein iPad; der Aufbau hängt nur an der Bildschirmgröße, nicht am Modell. Schrift nach der Tablet-Schriftskala.
2. **„Danach":** wird gezeigt, klein und grau.
3. **Reiter am Tablet:** unten wie am Telefon.
4. **Umfang:** zuerst Kochen und Bereitstellen, die übrigen Seiten später.

**Kopfzeile (30.12.2026).** Ein langes Wort im Namen des Teils („Schokoladencreme“) bricht nie ohne Trennstelle: Quer rücken Restzeit und Ende dann in eine eigene Zeile.
