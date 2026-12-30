# Menüplan: Gänge selbst legen

Stand 30.12.2026. Auftrag Sören: „Eine Funktion für Menüplan wäre doch dann super". Entwurf auf der Zeichenfläche, Seite „Menüplan"; gebaut am 30.12.2026 („Mach mit einem geeigneten Gremium“), geprüft von UX, Koch und Technik.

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
- Ohne eigene Angabe gilt der Vorschlag aus den Kategorien wie bisher. Zwei Hauptspeisen sind darin weiter zwei Gänge.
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

**Nach der Prüfung des Gebauten**
- Wiedergeöffnet nach versehentlichem Schließen steht der Entwurf wieder da, mit „Noch nicht übernommen“ und „Verwerfen“.
- Liegen die Hinweise nicht im Bild, steht über dem Hauptknopf die Zeile „Das geht nicht ganz auf“; ein Tipp rollt dorthin.
- Gangübersicht und Gang-Karte im Kochmodus nennen alle Gerichte eines Gangs.
- Teller vorzuwärmen belegt den Ofen nicht: kein `geraet`, im Text steht der Ersatz („ist der Ofen belegt, mit heißem Wasser“).
- Umlegen in einer Kochpause stellt deren Wecker auf die neue Zeit.

**Daten:** je Planeintrag optional `menue: { gang, abstand, an }` (`an` = Termin „JJJJ-MM-TT HH:MM"; passt er nicht, gilt der Vorschlag). Format bleibt 2; Sicherung und Übergabe nehmen es mit.
