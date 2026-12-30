# Konzept: Kochfolge – mehrere Teile in einer sinnvollen Reihenfolge

Stand 26.12.2026, Fassung 5 nach der Prüfschleife und Sörens Rückmeldung (Küchenpraktiker, Software-Ergonom, UX-Designer). Entwurf: Seite „Kochfolge" der Zeichenfläche, acht Ansichten für das iPhone, sieben für das Tablet. Noch nichts gebaut.

## Das Problem

Wer mehrere Teile eines Gerichts vorbereitet, kocht sie heute nacheinander: erst alle Schritte der Bete, dann alle der Espuma, dann die eingelegte Bete. Bei „75 Minuten backen" steht als Nächstes „Kruste aufklopfen", obwohl in diesen 75 Minuten die Espuma, das Dillöl und der Crunch fertig würden. Man müsste zurück in den Plan, einen anderen Teil öffnen, später zurückspringen. Die App kennt die Wartezeiten, nutzt sie aber nicht.

## Leitgedanke

**Ein Kochvorgang, eine Folge, ein Knopf.** Man wählt, was jetzt gekocht wird, und tippt danach nur noch „Weiter". Die App legt die Schritte aller gewählten Teile zu einer Folge zusammen und füllt Wartezeiten mit Arbeit aus anderen Teilen. Zwischen Teilen wechselt die App, nicht der Koch.

Es bleibt bei einem Schritt je Bildschirm, am Telefon wie am Tablet. Spalten oder Reiter je Teil wurden verworfen: Dann müsste man am Herd selbst entscheiden, was zuerst dran ist, und genau das soll die App abnehmen.

## Wie die Folge entsteht

Jeder Teil ist eine Kette von Schritten. Ein Schritt mit Timer und freien Händen (siehe „Was die Rezepte dafür brauchen") lässt den Teil warten.

1. **Längste Wartezeit zuerst.** Begonnen wird mit dem Teil, dessen restliche Wartezeiten zusammen am längsten sind. So läuft das Lange, während das Kurze entsteht.
2. **Warten heißt wechseln.** Wartet ein Teil, kommt als Nächstes ein Schritt aus einem anderen Teil. Der wartende Teil geht erst weiter, wenn seine Zeit um ist.
   Ausnahme: Schritte desselben Teils, die das Rezept ausdrücklich in diese Wartezeit legt (`waehrend`: Wasser aufkochen, Ofen vorheizen, während der Teig ruht), kommen zuerst.
3. **Angefangenes zu Ende.** Die App bleibt bei einem Teil, bis er wartet oder fertig ist. Hat etwas Eiliges ihn unterbrochen, geht es danach zu ihm zurück („Weiter mit Meerrettich-Espuma“, „Hier warst du vorhin.“).
4. **Was fertig wird, geht vor.** Läuft eine Wartezeit ab, ist dieser Teil als Nächstes dran, sobald der laufende Schritt abgeschlossen ist. Der laufende Schritt wird nie von selbst weggeblättert.
   Sofort gilt das nur für Eiliges: Garendes, aufgehender Teig, ruhendes Fleisch. Was nur zieht, kühlt oder kocht (Wasser), wartet bis zur nächsten Pause des angefangenen Teils, höchstens 10 Minuten; geläutet wird trotzdem (30.12.2026). Käme sonst etwas, bei dem man minutenlang dabeibleiben muss, gehen ein kurzer Handgriff (sieben, weiter kühlen) und kochendes Wasser vor.
5. **Nichts Gebundenes kurz vor dem Läuten.** Ein Schritt mit Timer, bei dem man dabeibleiben muss, wird nicht begonnen, wenn währenddessen ein anderer Timer abläuft. Dann kommt etwas anderes oder die Pause; die Pause sagt dann, was zurückgestellt ist („Der Lack braucht 15 Min. am Herd und kommt nach dem Jus.“). Für Schritte ohne Timer kennt die App keine Dauer; dort greift die Regel nicht.
6. **Teile, die andere brauchen, kommen danach.** „Anrichten" braucht alle anderen Teile (Feld `braucht`).
7. **Zusammengehöriges bleibt zusammen** (30.12.2026). Der Start einer Wartezeit („20 Minuten ziehen lassen“) folgt sofort auf den Schritt davor. Dasselbe gilt für Schritte, die im Rezept `direkt` tragen, weil eine Pause schadet. Dazwischen kommt höchstens ein Handgriff an etwas, das sonst verbrennt.
8. **Ist nichts zu tun, sagt die App das.** Dann erscheint die Pause.

Die Folge ist kein starrer Zeitplan. Sie wird bei jedem „Weiter" aus dem neu berechnet, was erledigt ist und was noch wartet. Die Gesamtzahl der Schritte bleibt dabei fest; die Pause zählt nicht als Schritt.

### Am Beispiel Rote Bete (schematisch)

Die Espuma hat die längsten Wartezeiten (20 Min. ziehen, 120 Min. kalt stellen), deshalb beginnt sie: Meerrettich reiben, Sahne erwärmen, 20 Minuten ziehen lassen. In dieser Zeit kommt die Bete in die Salzkruste und in den Ofen (75 Min.). Dann ist die Espuma zurück: sieben und abkühlen lassen (neue Wartezeit mit Timer), später mit dem Frischkäse verrühren, in den Siphon füllen und kalt stellen (120 Min.). Es folgen eingelegte Bete (60 Min. ziehen), Dillöl (30 Min. ablaufen), Lack und Crunch, jeweils unterbrochen, sobald die Bete aus dem Ofen muss. Statt gut vier Stunden nacheinander dauert es etwa so lange wie die längste Kette.

## Was man sieht (iPhone)

**Kochkarte.** Wie heute: Foto mit Farbring, Name des Teils, „Schritt 4 von 24“, Satz, Hinweis, darunter die Zutaten des Schritts mit Menge.

**Wechselzeile.** Wechselt die App den Teil, steht über dem Satz ein Block mit Strich in der Farbe des Teils: halbfett „Jetzt Nudelteig“, darunter grau der Grund („Der Sellerie ist im Ofen.“). Bei der Rückkehr: „Wieder Selleriepüree“ und „Der Timer ist abgelaufen.“

**Warteschritt.** Der Hauptknopf heißt „45 Min. starten“ und trägt eine Uhr, damit er nicht wie „Weiter“ aussieht. Ein Tipp startet den Timer und zeigt den nächsten Schritt. Zurück und Hauptknopf bleiben gleich breit. Nach jedem Kartenwechsel und immer, wenn über den Knöpfen etwas erscheint oder verschwindet, nehmen die Knöpfe eine Sekunde lang keinen Tipp an. Darüber steht hell „Ohne Timer weiter“ (seit 30.12.2026, siehe Nachtrag am Ende).

- **Timer loswerden:** Ein Tipp auf die Timer-Kapsel zeigt die Karte des Warteschritts. Dort steht hell „Timer beenden · läuft noch 44:10“ am Platz der Nebenaktion; der rechte Knopf heißt „Wieder zu Schritt n“.
- **Nach „Timer beenden“** ist der Warteschritt wieder offen; der Teil gilt nicht als gegart und nie als „abgelaufen“. An derselben Stelle steht bis zum nächsten Kartenwechsel „Rückgängig“; es stellt den Timer mit seiner ursprünglichen Endzeit wieder her, ein Fehltipp kostet also keine Zeit. Danach zeigt die Karte wieder „45 Min. starten“, und die Folge führt den Warteschritt als nächsten Schritt dieses Teils. Wer früher fertig ist, beendet nichts, sondern tippt im Ablauf beim nächsten Schritt des Teils auf „Diesen jetzt machen“.
- **Früher gesehene Karten:** Wer mit „Zurück“, über den Balken oder das Ablauf-Blatt auf einer anderen als der aktuellen Karte steht, sieht rechts immer „Wieder zu Schritt n“. Läuft der Timer dieser Karte, steht dort die Restzeit und „Timer beenden“, nie „starten“; „starten“ gibt es nur, wenn der Warteschritt offen ist (noch nie gestartet oder beendet).

Schritte mit Timer, bei denen man dabeibleibt (rühren, einkochen), bleiben wie heute: Timer-Knopf auf der Karte, „Weiter“ bleibt „Weiter“.

**Von selbst verschwindet ein Timer erst, wenn sein Teil weitergeht.** Solange der nächste Schritt des Teils nicht mit „Weiter“ abgeschlossen ist, bleibt der Timer erhalten; Zurückblättern verliert deshalb nie etwas. Das Läuten endet, sobald die Rückkehrkarte des Teils erscheint; auf ihr entfällt die Anzeige dieses Timers.

**Timer läuft ab, während man etwas anderes tut.** Die Karte bleibt stehen. Über den Knöpfen erscheint eine dunkle Leiste: Teil, darunter „im Ofen · abgelaufen +0:12“, Knopf „Ton aus“. „Ton aus“ stellt nur das Läuten ab; die Leiste bleibt ohne Knopf stehen, bis der Teil dran war. Ein Tipp auf die Leiste holt den Teil sofort vor (Rückkehrkarte); sonst kommt er mit dem nächsten „Weiter“. Laufen zwei ab, stehen beide Leisten da, die länger abgelaufene oben.

**Rückkehr.** Die Karte zeigt den nächsten Schritt des Teils. Als Hinweis in normaler, dunkler Schrift steht das Fertig-Zeichen des Warteschritts („Vorher prüfen: Die Würfel sind weich und haben leicht Farbe.“); hat der Schritt selbst einen Hinweis, stehen beide untereinander, das Fertig-Zeichen zuerst. Darunter die helle Kapsel „Noch nicht fertig · 5 Min. länger“: Sie stellt den Timer neu, und die App macht anderswo weiter.

**Pause.** Wartet alles, steht als Satz „Gerade ist nichts zu tun. Weiter in 12:04.“ (die Zeit halbfett und laufend), darunter im Farbblock, was dann kommt („Dann Pilz-Portwein-Jus“ mit dem Satz des Schritts), was man dafür bereitlegen kann (die Zutaten jenes Schritts) und was außerdem wartet. Im Kopf steht „Pause · 16 von 24 erledigt“. Rechts steht hell „Jetzt schon weiter“: Es zeigt den Schritt, der Timer läuft sichtbar weiter, „Zurück“ führt wieder in die Pause. Läuft die Zeit ab, wird daraus an derselben Stelle das dunkle „Weiter“.

**Fortschritt.** Der Balken zählt die Schritte der Folge. Ziehen am Balken und Tippen im Ablauf zeigen einen Schritt nur an; abgehakt wird dadurch nichts. Bei einem künftigen Schritt gibt es zusätzlich hell „Diesen jetzt machen“; danach rechnet die Folge neu. Überspringt das Schritte desselben Teils, sagt es die Karte („2 Schritte davor übersprungen.“) und bietet „Rückgängig“ an (30.12.2026). Wird ein Schritt eines Teils mit „Weiter“ abgeschlossen, gelten die früheren Schritte desselben Teils samt Wartezeit als erledigt (ihr Timer endet); Übersprungenes anderer Teile bleibt offen. „Zurück“ führt immer zur zuletzt gesehenen Karte.

**Ablauf-Blatt.** Der Listen-Knopf oben rechts bekommt neben „Zutaten“ den Reiter „Ablauf“: „Jetzt“, „Wartet“ (mit Restzeit), „Kommt noch“, „Erledigt“. Jede Zeile nennt den Teil und den Satz in höchstens zwei Zeilen.

## Am Tablet

Derselbe Weg, dieselben Wörter. Der Platz zeigt dauernd, was am Telefon im Blatt oder in Kapseln steckt:

- **Timer-Block** oben rechts wie im Tablet-Konzept; die zweite Zeile nennt den Zustand („im Ofen“, „ruht in Folie“). Abgelaufene Timer erscheinen als dunkle Karte; der Knopf heißt künftig „Ton aus“ statt „Aus“ (Änderung am Tablet-Konzept, damit niemand „Ofen aus“ liest).
- **Fester Timer-Platz:** Beim Warteschritt steht dort nur grauer Text ohne Rahmen: „Timer 45 Min. · startet mit dem Knopf unten“. Bei Dabeibleib-Timern wie bisher der Startknopf.
- **Dieser Schritt:** die Zutaten mit Menge.
- **Danach:** nur der nächste Schritt, ungekürzt in bis zu drei Zeilen. Steht ein Wechsel an, steht darüber „Wechsel zu Nudelteig“ mit Foto. Nicht antippbar.
- **Ablauf:** runder Listen-Knopf in der Kopfzeile öffnet dasselbe Blatt wie am Telefon. Lange Teilnamen brechen im Kopf zweizeilig um.
- **Rückkehr:** Fertig-Zeichen als Hinweis in 34 px; „Noch nicht fertig · 5 Min. länger“ als helle Kapsel über Zurück und Weiter.
- **Nebenaktionen** („Timer beenden“ mit anschließendem „Rückgängig“ wie im Tablet-Konzept, „Noch nicht fertig · 5 Min. länger“): helle Kapsel, 72 px hoch, über dem rechten Knopf.
- **Pause:** der Satz in 56 px mit der laufenden Zeit; rechts „Dafür bereitlegen“ und „Außerdem wartet“.
- **Bereitstellen:** links die Teile zum Wählen, rechts die Zutaten der gewählten Teile.

## Was man wählt

Gewählt wird beim Bereitstellen. Oben stehen die Teile als Zeilen mit Foto, Arbeitszeit und rundem Haken (die Zutaten darunter haben eckige Kästchen). Vorausgewählt ist, was laut Plan heute dran ist; Teile mit `braucht` nur, wenn das Gebrauchte fertig oder mitgewählt ist. Darunter: „Im Wechsel ca. 1 Std. 30 Min. · fertig gegen 18:40". Die Wahl ändert die Zutatenliste sofort; Haken an Zutaten bleiben erhalten. Ohne gewählten Teil ist „Los geht's" gesperrt.

Im Plan bleibt alles wie heute.

## Was die Rezepte dafür brauchen

- **`frei`** an jedem Schritt mit Timer: `true` heißt Hände frei (backen, ruhen, ziehen, kalt stellen), `false` heißt dabeibleiben (rühren, rösten, einkochen). Die Dauer sagt darüber nichts (Sören, 26.12.2026). Ohne Angabe gilt dabeibleiben.
- **Jeder `frei`-Timer hat ein Fertig-Zeichen** im `hinweis` seines Schritts (Garprobe, Temperatur, Aussehen). Steht es heute im Satz, wandert es beim Durchgang in den Hinweis. `werkzeug/pruefen.mjs` meldet `frei`-Timer ohne Hinweis.
- **Jede Wartezeit bekommt einen Timer.** Muss etwas abkühlen, ruhen oder fest werden, bevor der nächste Schritt geht, steht das als Schritt mit Timer und `frei` im Rezept. Sonst käme „die kalte Sahne aufschlagen" direkt nach „kalt stellen".
- **`braucht`** an einem Teil: Liste der Teile, die vorher fertig sein müssen.
- **Einmaliger Durchgang** durch alle Rezepte: 514 Timer einstufen, Fertig-Zeichen und fehlende Wartezeiten ergänzen, `braucht` setzen. Unklare Fälle kommen auf eine kurze Liste für Sören. `werkzeug/pruefen.mjs` meldet künftig jeden Timer ohne `frei`.

## Grenzen der ersten Fassung

- Belegte Geräte (ein Ofen, zwei Temperaturen; Zahl der Herdplatten) kennt die Folge nicht. Hilfe: „Diesen jetzt machen" im Ablauf.
- Keine Angabe, wie dringend ein abgelaufener Timer ist; beide stehen sichtbar da, der Koch entscheidet.
- Ton: Die App kann nur läuten, solange sie offen ist. Vor dem Bau wird am iPhone geprüft, ob der Bildschirm im Kochmodus wach bleibt und was bei gesperrtem Gerät passiert; die Pause lädt deshalb nicht zum Weggehen ein.
- Mehrere Gerichte in einer Folge: vorbereitet, aber noch nicht sichtbar.

## Was dafür umgebaut wird

- Modell: reine Funktion, die aus gewählten Teilen, Erledigtem und laufenden Zeiten den nächsten Schritt und die ganze Folge bestimmt; Tests an echten Rezepten.
- Kochstand: je Teil, wie weit er ist, statt einer Stelle in einer Liste; dazu der gesehene Verlauf für „Zurück".
- Kochmodus: Wechselzeile, Warteschritt, Leiste für Abgelaufenes, Rückkehr, Pause, Ablauf-Reiter, Tippsperre.
- Bereitstellen: Teile wählen.
- Restzeit: Dauer der Folge statt Summe.

## Entscheidungen

Sören, 26.12.2026: Teile wählen beim Bereitstellen – ja. „Hände frei" als eigenes Feld je Schritt, keine Regel nach Minuten. Timer und Weiter in einem Knopf – im Entwurf zeigen, mit Weg ohne Timer und Rücknahme. Tablet: prüfen, ob mehr gleichzeitig sinnvoll ist.

Offen bis zur Abnahme: der Entwurf insgesamt.

Sören, 26.12.2026: Einen Weg „ohne Timer“ oder „ohne Ton“ gibt es nicht; ein stiller Timer wäre erklärungsbedürftig. Am Warteschritt steht nur „45 Min. starten“. Wer den Timer nicht will, beendet ihn über die Kapsel; wer ohne Wartezeit weitermachen will, wählt im Ablauf beim nächsten Schritt des Teils „Diesen jetzt machen“. Der Knopf an der Leiste heißt „Ton aus“, auch am Tablet.

**Überholt am 30.12.2026** (Sören): Den Weg ohne Timer gibt es jetzt an jedem Warteschritt; siehe den Nachtrag am Ende.

## Nachträge aus dem Bau (26.12.2026)

- **Früher fertig** (Sören, 30.12.2026): Jede laufende Wartezeit lässt sich als vorbei melden („Ofen ist heiß · weiter“, „Wasser kocht · weiter“, „Schon fertig · weiter“). „Timer beenden“ an einer Wartezeit heißt jetzt „Timer abbrechen“ und macht den Schritt wieder offen.

- **In die Wartezeit gelegt.** Schritte, die das Rezept per `waehrend` in eine laufende Wartezeit legt, kommen in dieser Wartezeit, auch im selben Teil und auch, wenn ihr Teil per `braucht` sonst noch gesperrt ist. Ein Vorheizen, das in der Wartezeit eines anderen Teils liegt, beginnt nicht vorher (30.12.2026). Gegen diese eine Wartezeit gilt Regel 5 für sie nicht, gegen alle anderen schon.
- **Rechtzeitig vorheizen (30.12.2026).** Liegt das Vorheizen per `waehrend` in einer Wartezeit und wartet das, was danach in den Ofen kommt, auf genau diese Wartezeit, beginnt es erst so spät, dass der Ofen zu ihrem Ende heiß ist. Bis dahin zeigt die Pause die Zeit bis zum Vorheizen, und der Pausen-Timer läutet dann. Wird die Wartezeit vorzeitig beendet, kommt das Vorheizen sofort.
- **Nachsehen.** Endet ein Teil mit einer Wartezeit, kommt deren Karte nach dem Ablauf noch einmal: Rückkehrblock, Fertig-Zeichen, „Noch nicht fertig · 5 Min. länger", rechts „Weiter". Der Zähler lautet „Nachsehen · 18 von 29 erledigt".
- **Pause am Schluss.** Sind nur noch Wartezeiten offen, steht dort „Jetzt läuft nur noch …" und hell „Fertig".
- **Lange Wartezeiten.** Jede Wartezeit mit Dauer hat einen Timer, auch über Stunden und Tage („36 Std. starten", „fertig Mo. gegen 13:44", „Weiter in 17:59:00, morgen gegen 9:13"). Die frühere Grenze von 120 Minuten ist aufgehoben.
- **Wartezeiten ohne Angabe im Rezept** werden fachkundig eingeordnet (Sören, 26.12.2026): realistische Mindestdauer für die Menge als Richtwert im Satz („ca. **20 Minuten**") mit Timer, und ein Fertig-Zeichen überall, wo es etwas zu prüfen gibt. Reine Ruhe- und Ziehzeiten haben kein Fertig-Zeichen.
- **Neuer Kochgang.** Nach „Fertig" beginnt dasselbe Gericht wieder bei Schritt 1. Ein Timer aus dem vorigen Gang bleibt sichtbar, bis er quittiert oder derselbe Schritt neu gestartet ist.
- **„Rückgängig" nach „Timer beenden"** steht als helle Nebenaktion an derselben Stelle. Am Telefon steht bei mehreren laufenden Timern der dringendste als Kapsel, daneben „+n" mit dem Blatt „Alle Timer".
- **Begonnene Teilwahl.** Solange ein Kochen des Gerichts begonnen ist, zeigt Bereitstellen dessen Teile vorausgewählt.
- **Platznot am Tablet.** Erst wird der Satz kleiner (bis 40 px), dann rücken Abstände zusammen und Knöpfe werden 60 px hoch, dann entfällt die Restzeit, zuletzt der Wechselblock. Satz und Hinweis bleiben immer ganz lesbar.
- **Offen:** Teilfotos gibt es bisher nur beim Eigelb-Raviolo, alle anderen Teile zeigen Buchstaben im Farbring. Ton bei gesperrtem Gerät und Wachhalten sind am echten iPhone und iPad nicht geprüft.

## Endspurt bei mehreren Gerichten (30.12.2026)

Früher plante die App jedes Anrichten für sich. Beim Durchspielen von 31 Menüs lagen Steaks und Püree dadurch bis zu einer Stunde fertig herum. Jetzt plant sie am Esstag alles gemeinsam, was nur kurz hält:

- `haelt` am Teil sagt, wie viele Minuten er fertig stehen darf. Fehlt es, hält er sich.
- Diese Teile und die Anrichten werden rückwärts von der Servierzeit verteilt, ohne Hände oder Ofen doppelt zu belegen; Empfindliches kommt zuletzt. Die Kochfolge rechnet die besten Verteilungen nach, es gilt die mit den wenigsten Mängeln.
- Ein Teil darf an bestimmten Stellen warten: bevor er warm wird, vor dem Ofen, nach einer Ruhezeit und vor einem Schritt mit `wartet`. Die Pause nennt dann die Uhrzeit („Weiter ab 18:44“); „Jetzt schon weiter“ geht immer.
- Wer schon kocht, bekommt für bis zu 3 Minuten keine Pause, nur weil die Uhr noch nicht so weit ist.
- Vortage und Kochen ohne Termin bleiben unverändert.

Grenzen: ein Paar Hände, ein Ofen; Herdplatten werden nicht gezählt.

## Nachtrag 30.12.2026: Timer wegwischen, ohne Timer weiter

Sören, 30.12.2026: Jeder Timer soll sich oben einfach löschen lassen („ich wäre jetzt fertig damit“), und überall, wo ein Timer startet, soll es auch ohne gehen.

- **Wegwischen.** Jeder Timer im Kochmodus, ob laufend, läutend oder stumm abgelaufen, lässt sich nach links wegwischen; Fläche rot, „Entfernen“, Meldung mit „Rückgängig“. Es heißt „Damit bin ich fertig“: Die Wartezeit gilt als um, der Schritt bleibt erledigt, der Teil kommt nach der normalen Reihenfolge dran. Die gezeigte Karte wechselt nicht; nur in der Pause geht es weiter, wenn dadurch etwas zu tun ist. „Timer abbrechen“ macht den Schritt dagegen wieder offen. Die Meldung sagt, was jetzt gilt („Schokoladencreme gilt als fertig“, „Ofen gilt als heiß“); wo man dabeibleibt, „Timer … entfernt“. Die nächste Karte des Teils nennt das Fertig-Zeichen noch einmal, wenn sie keinen eigenen Hinweis und kein eigenes Fertig-Zeichen hat und beides zusammen höchstens 120 Zeichen lang ist.
- **Ohne Timer weiter.** Heller Knopf an jedem Warteschritt. Nichts läutet, es gibt keine Uhr, der Bildschirm bleibt nicht an. Still zählt die App die Wartezeit mit und plant wie sonst auch: Ist sie um, ist der Teil wieder dran, ohne Meldung und ohne „abgelaufen“. Auf der nächsten Karte steht „Rückgängig“; auf der Karte des Schritts lässt sich der Timer noch starten, er zählt ab dann.
- **Pause ohne Uhr.** Ruht alles Übrige ohne Timer, steht dort „Schokoladencreme · im Kühlschrank · ohne Timer“ mit dem Fertig-Zeichen und rechts „Schon fertig · weiter“ (ruhen mehrere, „Jetzt schon weiter“). Liegt alles Offene sicher, im Kühlschrank oder Tiefkühler oder als ruhender oder gehender Teig, mindestens 60 Minuten, steht darüber hell „Für heute beenden“; der Teil bleibt im Plan offen und lässt sich weiterkochen. Gart, kocht, backt oder heizt noch etwas oder läuft ein richtiger Timer, gibt es das nicht. Ist die gedachte Zeit um, steht dort „Die Wartezeit dürfte um sein“.
