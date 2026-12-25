# Konzept Menüführung

Stand 25.12.2026. Grundlage: Prüfung des Codes durch drei Rollen (UX-Designer, Ergonomie-Berater, Usability-Tester mit sechs Aufgaben). Nichts davon ist am iPhone gemessen; die Befunde stammen aus dem Code und aus Sörens Rückmeldung. Gebaut ist noch nichts.

## 1. Was heute schiefgeht

Alle drei Prüfer nennen dieselbe Hauptursache: **Unten sitzt immer genau eine Leiste, an derselben Stelle, im selben Aussehen.** Mal sind es die Reiter (Rezepte, Plan, Einkauf), mal ein Menüband mit Aktionen. Grau hinterlegt heißt einmal „hier bist du" und einmal „drück mich".

| # | Bruch | Was man erwartet | Was passiert |
|---|---|---|---|
| 1 | Im Rezept steht unten ein Kalender „Im Plan" | Plan-Hauptansicht | ein einzelnes Gericht im Plan |
| 2 | Im Rezept steht unten ein Einkaufswagen | die Einkaufsliste | Liste nur für dieses Rezept; der Reiter mit demselben Symbol zeigt alle |
| 3 | Auf Rezept, Gericht, Einkauf gibt es keine Reiter | Bereich wechseln mit einem Tipp | nur über mehrere Zurück-Pfeile |
| 4 | „Zurück" auf der Bausteinseite | dorthin, wo ich herkam (Plan) | immer zum Rezept, von dort zur Übersicht |
| 5 | „Planen" wird nach dem Tipp zu „Im Plan" | derselbe Knopf tut dasselbe | erst speichern, dann navigieren; ein Doppeltipp springt weg |
| 6 | „Kochen" | es geht los | erst „Bereitstellen", dort noch einmal „Kochen" |
| 7 | „Kochen" auf der Bausteinseite | diesen Teil kochen | alle heute fälligen Teile |
| 8 | „Fertig" am Ende des Kochens | Teil ist erledigt, zurück zum Plan | nichts wird abgehakt, Landung im Rezept |
| 9 | Timer-Kapsel antippen | kurz nachsehen | die Kochstelle (z. B. Schritt 12) ist überschrieben |
| 10 | Mitten im Kochen in ein anderes Rezept schauen | ein, zwei Tipps | acht Tipps hin und zurück |
| 11 | Im Einkauf ein Gericht anhaken | Liste ändert sich | die Leiste unten tauscht von Reitern zu „An Picnic" |
| 12 | Wischen vom linken Rand | eine Seite zurück | nach einem Zurück-Knopf landet man wieder auf der eben verlassenen Seite; offene Blätter schließen nicht |
| 13 | „An Bring" nach dem Abwählen von Zutaten | nur das Angehakte | Bring übernimmt immer das ganze Rezept |

## 2. Regeln, die künftig gelten

1. **Reiter sind Orte, Aktionen sind Handlungen.** Reiter heißen wie Hauptwörter und wechseln nur den Bereich. Aktionen heißen wie Verben und wechseln nie den Bereich.
2. **Ein Reiter führt immer zur Hauptansicht seines Bereichs**, auch wenn er schon aktiv ist.
3. **Gleiches Symbol und gleiches Wort heißen überall dasselbe.** Kein Aktionsknopf trägt Symbol oder Namen eines Reiters.
4. **Ein Knopf ändert sein Ziel nicht**, nachdem man ihn gedrückt hat.
5. **Zurück führt dorthin, wo man herkam**, und nennt das Ziel: „‹ Plan", „‹ Rezepte", „‹ Coq au vin".
6. **Abhaken und Auswählen tauschen nie die Leiste.**
7. **Es gibt genau eine Hauptaktion je Seite.** Sie sieht anders aus als alles andere und steht rechts unten.
8. **Kochen ist ein eigener Vollbild-Ablauf.** Wer ihn verlässt, kommt mit einem Tipp an dieselbe Stelle zurück.

## 3. Zielbild

Es gibt drei klar unterscheidbare Ebenen.

**A. Reiterleiste (Orte).** Glasleiste ganz unten wie heute: Rezepte · Plan · Einkauf. Sie steht auf allen Seiten außer im Kochablauf, also auch auf Rezept, Baustein, Gericht im Plan und Einkauf. Markiert ist der Bereich, in dem man losgegangen ist (ein Rezept, das aus dem Plan geöffnet wurde, bleibt unter „Plan").

**B. Aktionsreihe (Handlungen).** Sie schwebt über der Reiterleiste und sieht bewusst anders aus: einzelne Kapseln statt einer Leiste, Symbol neben dem Text statt darüber. Rechts die Hauptaktion: breiter und gefüllt. Links davon höchstens zwei Nebenaktionen: schmal und hell.

**C. Kochablauf (Vollbild).** Bereitstellen und Kochmodus haben keine Reiter. Oben links das Kreuz, unten nur die Schritte.

```
Rezept                                Kochmodus
┌──────────────────────────┐          ┌──────────────────────────┐
│ ‹ Rezepte                │          │ ✕                Zutaten │
│ [Foto]                   │          │ Schmorhuhn · 12 von 32   │
│ Coq au vin               │          │ ━━━━━━━●──────────────── │
│ …                        │          │ noch ca. 1 Std. 10       │
│                          │          │                          │
│ (Kaufen)(Einplanen)[Kochen]│        │ Satz in 34 px            │
│ ╭ Rezepte │ Plan │ Einkauf ╮│       │                          │
└──────────────────────────┘          │ [ Zurück ]  [ Weiter ]   │
                                      └──────────────────────────┘
```

## 4. Je Seite

| Seite | Zurück oben links | Aktionsreihe | Reiter |
|---|---|---|---|
| Rezepte (Übersicht) | – | – | ja |
| Rezept | ‹ Herkunft | Kaufen · Einplanen · **Kochen** | ja |
| Baustein | ‹ Herkunft (Rezept oder Gericht im Plan) | Kaufen · Einplanen · **Diesen Teil kochen** | ja |
| Plan | – | – | ja |
| Gericht im Plan | ‹ Plan | Kaufen · Termin · **Kochen** | ja |
| Einkauf (alle gewählten Gerichte) | – | An Bring · **An Picnic** | ja |
| Einkauf für ein Rezept | ‹ Herkunft | An Bring · **An Picnic** | ja |
| Bereitstellen | ✕ zur Herkunft | **Los geht's** (volle Breite) | nein |
| Kochmodus | ✕ zur Herkunft | Zurück · **Weiter** (gleich groß) | nein |

## 5. Knöpfe und Namen

| Heute | Neu | Was der Knopf tut |
|---|---|---|
| „Einkauf" im Rezept (Wagen) | **Kaufen** (Korb mit Plus) | öffnet „Einkauf für Coq au vin" als eigene Seite mit Zurück |
| „Planen" / „Im Plan" (Kalender) | **Einplanen** (Kalender mit Plus), danach **Geplant ✓** bzw. **Sa 27. ✓** | erster Tipp legt das Gericht ohne Datum in den Plan und bleibt auf der Seite. Ist es schon im Plan, öffnet der Knopf das Blatt „Termin" (Termin setzen oder ändern, aus dem Plan nehmen). Er navigiert nie |
| „Termin" (Kalender) | **Termin** (Uhr) | öffnet dasselbe Blatt |
| „Kochen" → Bereitstellen → „Kochen" | **Kochen** → Bereitstellen → **Los geht's** | zwei verschiedene Wörter für zwei verschiedene Schritte |
| „Zurück" in Bereitstellen | entfällt | das Kreuz reicht |
| „Zurück" im Kochmodus | **Zurück** | nur „voriger Schritt"; bei Schritt 1 ausgegraut |
| „Fertig" | **Fertig** | hakt die gekochten Teile im Plan ab und führt zur Herkunft |
| „+ Rezept" im Plan | **Rezept hinzufügen** | führt zu den Rezepten |
| Zeile „Einkauf für alles" im Plan | entfällt | der Reiter „Einkauf" steht jetzt immer unten |
| Kopfzeile „Plan" beim Gericht | **‹ Plan** | ist der Zurück-Knopf; die Überschrift ist der Name des Gerichts |

## 6. Zurück, Wischen, Blätter

- Die Zurück-Knöpfe der App gehen im Verlauf einen Schritt zurück, statt vorwärts auf eine feste Seite zu verlinken. So arbeiten Knopf und Wischgeste nicht mehr gegeneinander.
- Gibt es keinen Verlauf (App frisch geöffnet), gilt die Elternseite.
- Blätter (Termin, Tag, Bring, Zutaten) schließen auch per Wisch vom linken Rand.
- Beim Zurückkehren steht die Liste dort, wo man sie verlassen hat.

## 7. Kochablauf

- **Weiterkochen:** Läuft ein Kochvorgang, schwebt auf allen anderen Seiten über den Reitern eine Kapsel „Weiterkochen · Coq au vin · Schritt 12". Ein Tipp führt genau dorthin zurück. Damit kann man mitten im Kochen in ein anderes Rezept schauen.
- **Timer-Kapsel:** Springt zum Timer-Schritt, merkt sich aber die Stelle; dort steht „Zurück zu Schritt 12".
- **Kreuz:** führt dorthin, von wo das Kochen gestartet wurde (Plan, Gericht oder Rezept).
- **Zutaten:** bleibt oben rechts. Unten stehen nur Zurück und Weiter, je halbe Breite.
- **Bereitstellen:** zeigt genau, was gleich gekocht wird, mit der richtigen Überschrift (heute, oder der Name des Teils).

## 8. Einkauf

- Die Reiter bleiben immer stehen. „An Bring" und „An Picnic" sind die Aktionsreihe darüber, auch wenn noch nichts gewählt ist (dann ausgegraut).
- Die Liste für ein einzelnes Rezept ist eine eigene Seite mit eigener Überschrift, nicht mehr dieselbe Adresse mit verstecktem Zustand.
- Im Bring-Blatt steht ehrlich: „Bring übernimmt das ganze Rezept, nicht deine Auswahl." Das lässt sich über den Import-Weg von Bring nicht ändern.
- Der Kopf sagt, was gewählt ist („3 von 5 Gerichten"), nicht „für alles".

## 9. Entscheidungen für Sören

1. **Reiter auch auf Rezept, Gericht und Einkauf.** Empfehlung: ja. Das ist genau deine Erwartung („unten auf Plan drücken führt zum Plan"). Preis: unten sind rund 70 px mehr belegt. Alternative: keine Reiter auf Detailseiten, dafür ein Zurück-Knopf unten links.
2. **Hauptaktion gefüllt.** Empfehlung: dunkel gefüllt mit weißer Schrift, weil die App sonst keine Farbe hat. Das hebt die bisherige Regel „keine dunkel hervorgehobene Hauptaktion" auf. Alternative: ein warmer Akzentton nur für Hauptaktionen.
3. **„Einplanen" mit einem Tipp.** Empfehlung: ein Tipp legt das Gericht ohne Datum ab, damit du schnell ein Menü zusammenklickst. Alternative: jeder Tipp öffnet sofort das Terminblatt.

## 10. Reihenfolge

1. **Stufe 1, reine Logik, ohne neues Aussehen:** Zurück führt zur Herkunft; Baustein aus dem Plan führt zurück zum Gericht; „Fertig" hakt ab; Timer-Kapsel merkt die Stelle; Kochen am Baustein kocht nur diesen Teil; Einkauf für ein Rezept bekommt eine eigene Adresse; Blätter schließen per Wisch.
2. **Stufe 2, Entwurf in Claude Design:** Reiter plus Aktionsreihe auf Rezept, Gericht, Einkauf; Kochablauf; Kapsel „Weiterkochen". Abnahme durch Sören.
3. **Stufe 3, Bau** nach der Abnahme.
