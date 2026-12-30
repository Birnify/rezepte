# Menüplan: Gänge selbst legen

Stand 30.12.2026. Auftrag Sören: „Eine Funktion für Menüplan wäre doch dann super". Entwurf auf der Zeichenfläche, Seite „Menüplan"; gebaut wird nach seiner Abnahme.

## Heute

Den Gang bestimmt allein die Kategorie des Rezepts. Zwei Hauptspeisen im selben Termin werden zu zwei Gängen mit 30 Minuten Abstand, ein Hauptgericht lässt sich nicht als Vorspeise planen, Beilagen gehen an die Hauptspeise davor. Die Abstände (30, Dessert 45 Minuten) stehen fest.

## Neu

1. **Ort:** Blatt „Menü", je Termin eines. Es öffnet sich über die Zeile „Menü" beim Essen auf der Planseite (ab zwei Gerichten am selben Termin). Kein neuer Reiter.
2. **Inhalt:** die Gänge untereinander mit Uhrzeit und Gerichten. Der Vorschlag kommt weiter aus der Kategorie; wer nichts ändern will, muss nichts tun.
3. **Gericht umlegen:** Zeile antippen, dann eine Wahl: „Zusammen mit …" oder „Eigener Gang" an einer Stelle. Ein Tipp, dann ist man zurück im Menü.
4. **Abstand:** zwischen zwei Gängen mit − und + in 5-Minuten-Schritten, 10 bis 120 Minuten. Vorgabe bleibt 30, vor dem Dessert 45.
5. **Namen:** „1. Gang", „2. Gang", … auch im Kochmodus. „Vorspeise" oder „Hauptgang" stimmten nach dem Umlegen nicht mehr.
6. **Folgen sofort sichtbar:** „Anfangen um" rechnet mit. Geht ein Menü nicht auf (ein Ofen, zwei Hände), steht dort, was wie lange wartet. Übernehmen geht trotzdem.
7. **Übernehmen:** erst der Knopf „Menü übernehmen" ändert etwas, mit „Rückgängig". „Wie vorgeschlagen" stellt die Ordnung aus den Kategorien wieder her.

## Regeln

- Gespeichert wird am Eintrag im Plan (Gang und Abstand), nie am Rezept. Sicherung und Übergabe nehmen es mit.
- Kommt ein Gericht zum Termin dazu, geht es an die Stelle, die seine Kategorie vorschlägt; alles andere bleibt. Zieht ein Gericht auf einen anderen Termin, verliert es seinen Gang.
- Läuft das Kochen schon, lassen sich nur Gänge ändern, in denen noch nichts begonnen ist.
- Backen und Fonds stehen nicht im Menü.

## Nicht dabei

Fertige Menüs als Vorlage speichern, Menüvorschläge, Weinbegleitung.

## Nach dem Gremium (UX und Ergonomie, Koch, Technik; 30.12.2026)

Diese Punkte gelten vor dem Entwurf.

**Ordnung**
- Ohne eigene Angabe gilt der Vorschlag aus den Kategorien. Ob zwei Hauptspeisen darin ein Gang oder zwei sind, sagt der Abschnitt „Gleichzeitig oder nacheinander“.
- „Alles zusammen" legt alle Gerichte in einen Gang (Brunch, Tisch zum Teilen). „Vorschlag wiederherstellen" nimmt alle eigenen Angaben zurück; beide Knöpfe erscheinen nur, wenn sie etwas ändern.
- Verlässt die einzige Hauptspeise eines Gangs ihn, gehen seine Beilagen und Soßen mit. Eine Beilage lässt sich einzeln umlegen.
- Selbst gestellte Abstände bleiben. Sonst 30 Minuten, 45 vor einem Gang nur aus Desserts.
- Wandert das ganze Menü auf einen anderen Termin, bleiben Gänge und Abstände. Ein einzelnes Gericht, das auf einen anderen Termin geht, verliert seinen Gang. Neu hinzukommende Gerichte ordnen sich nach Kategorie ein, der Rest bleibt.

**Namen:** ab zwei Gängen „1. Gang", „2. Gang"; bei nur einem Gang keine Nummer („Alles zusammen"). Überall, auch im Kochmodus und auf der Gang-Karte.

**Blatt**
- Rechts an der Gerichtzeile steht „Umlegen" statt des Pfeils; Unterzeile mit der Kategorie entfällt.
- Umlegen: Überschrift Gerichtname, darunter „Wann kommt es auf den Tisch?". Gruppe „Zusammen mit" mit einer Zeile je Gang („1. Gang: Rote Bete, Raviolo"), Gruppe „Als eigener Gang" mit „Vor …" / „Nach …". Der jetzige Stand trägt „so ist es jetzt". Es sind Knöpfe, ein Tipp genügt. Gehen Beilagen mit, sagt es ein Satz.
- Hauptknopf: ohne Änderung „Fertig" (schließt), mit Änderung „Änderungen übernehmen". Schließen mit Änderung verwirft sie mit der Meldung „Menü nicht geändert" und „Doch übernehmen".
- „Anfangen um" und Hinweise rechnen kurz nach dem letzten Tipp nach; Gänge und Uhrzeiten stehen sofort.
- Hinweis „Das geht nicht ganz auf", wenn ein Teil mehr als 10 Minuten über `haelt` hinaus steht oder ein Gang mehr als 10 Minuten zu spät wird. Er nennt Gericht, Minuten und, wenn bekannt, den Grund; höchstens die zwei schwersten Fälle.
- Laufendes Kochen: Gesperrt ist alles bis einschließlich des letzten Gangs, dessen Anrichten begonnen hat oder der serviert ist („Schon begonnen"). Reine Vorbereitung sperrt nicht.
- Vorlesen: „Abstand vor dem 2. Gang, 5 Minuten weniger", neuer Wert wird angesagt; nach dem Umlegen Fokus auf der Zeile und Ansage „Eigelb-Raviolo, jetzt im 1. Gang".

**Daten:** je Planeintrag optional `menue: { gang, abstand, an }` (`an` = Termin „JJJJ-MM-TT HH:MM"; passt er nicht, gilt der Vorschlag). Format bleibt 2; Sicherung und Übergabe nehmen es mit.

## Gleichzeitig oder nacheinander (Sören, 30.12.2026; gebaut)

Stehen an einem Termin (Tag und Uhrzeit) mindestens zwei Hauptspeisen, fragt das Termin-Blatt unter „Essen um“: „Gleichzeitig“ (zusammen oder zur Wahl) oder „Nacheinander“ (Gänge).

- **Vorauswahl:** Gibt es auch eine Vorspeise oder ein Dessert, nacheinander, sonst gleichzeitig. Wer gewählt hat, dessen Wahl bleibt, auch wenn Gerichte dazukommen oder gehen. Als Wahl zählt auch, wer im Blatt einer Hauptspeise ihre eigene Zahl gibt oder im Blatt „Menü“ die Hauptspeisen anders zueinander legt; „Vorschlag wiederherstellen“ nimmt sie zurück.
- **Gleichzeitig** heißt ein Gang für alle Hauptspeisen mit ihren Beilagen und Soßen; Vorspeise und Dessert behalten ihre Gänge. Selbst gelegte Gänge gehen vor: Das Blatt zeigt, was gilt, und wer umschaltet, rückt nur die Hauptspeisen (mit den Beilagen und Soßen aus deren Gängen).
- **Portionen:** Gleichzeitig hat jede Hauptspeise ihre Zahl (vorgegeben ist die bisherige), alles andere richtet sich nach der Summe (4 + 2 = 6). Nacheinander gilt eine Zahl für alle; nach dem Umschalten ist es die größte der Hauptspeisen. Das Blatt merkt sich beide Eingaben getrennt, gesetzt wird nur, was gerade gilt. Nach jeder Änderung am Termin stimmen die Zahlen wieder; was schon gekocht wird, bleibt.
- **Ziehen und „Auf Tage verteilen“** fragen nicht, es gilt die Vorauswahl oder die Wahl am Zieltermin. Umstellen lässt es sich im Blatt „Menü“ mit „Hauptgerichte gleichzeitig“ oder „Hauptgerichte nacheinander“. Haben zwei Knöpfe dort dieselbe Wirkung, steht nur einer da.
- **Laufendes Kochen:** Ab „Los geht’s“ ist die Folge als Wahl festgehalten. Ein Kochen aus einer früheren Fassung bleibt nacheinander. Hat das Anrichten einer Hauptspeise begonnen, lässt sich nichts mehr umstellen.
- **Bestehende Termine** ohne laufendes Kochen folgen der Vorauswahl. Ihre Mengen bleiben, bis jemand den Termin oder eine Portionszahl ändert: Vielleicht ist schon eingekauft.
- **Daten:** `haupt: { gleich, an }` an jedem Planeintrag des Termins, neben `menue`; `an` wie dort. Format bleibt 2.
