# Konzept: Das ganze Rezept lesen

Stand: Fassung 2, 27.12.2026, nach dem Runden Tisch (sieben Rollen: UX, Ergonomie, Nutzer, Küche, Gestaltung, Barrierefreiheit, Technik). Noch nicht von Sören abgenommen, noch nicht gebaut.

## Anlass (Sören, 27.12.2026)

Auf der Rezeptseite sieht man die Teile als Zeilen; die Schritte stehen nur auf der Seite des jeweiligen Teils. Wer ein Rezept lange nicht gekocht hat, will vorher einmal das Ganze sehen, um zu wissen, was auf ihn zukommt. Dafür muss er heute jeden Teil einzeln öffnen (Bœuf vier Teile, Eigelb-Raviolo sieben). Für Zutaten gibt es „Alle Zutaten“; für die Schritte fehlt das Gegenstück. Die Teilseiten bleiben.

## Ziel

Ein Tipp auf der Rezeptseite zeigt das ganze Rezept: zuerst, was einen erwartet (Ablauf), dann alle Teile mit ihren Schritten zum Durchlesen.

Kein Ziel: ein zweiter Kochmodus. Hier wird gelesen; keine Haken, keine Timer, kein Fortschritt. Kein Drucken (nicht gewünscht, am iPhone als Home-Bildschirm-App vermutlich ohne Druckmenü; später auf Wunsch).

## Die Seite

1. **Einstieg:** In der Portionenkarte der Rezeptseite steht direkt unter „Alle Zutaten“ eine zweite Zeile „Ganzes Rezept“, rechts klein „40 Schritte“, 52 px hoch, mit Pfeil. Die beiden Gesamtsichten stehen beisammen. Am Tablet steht sie in der linken Spalte an derselben Stelle. Keine Aktion in der Aktionsreihe.
2. **Eigene Seite** `#/rezept/<rezept>/ganz` mit dem Titel „Ganzes Rezept“. Zurück führt zur Rezeptseite und nennt sie. Reiterleiste und die Aktionsreihe der Rezeptseite (Kaufen, Einplanen, Kochen) bleiben, damit man nach dem Lesen nicht zurück muss. Teilen-Knopf oben rechts wie auf der Rezeptseite.
3. **Kopf:** Name (h1), Portionen (gezeigt, nicht gestellt), Arbeit, gesamt, am Tag selbst.
4. **Was dich erwartet** (der Überblick, ersetzt eine Sprungleiste):
   - **Ablauf:** je Vorlauftag („2 Tage vorher“, „Am Vortag“, „Am Tag“) die Teile als 52-px-Zeilen mit Kreis oder Foto, Name, Arbeit und Dauer und der längsten Wartezeit („24 Std. pökeln“). Ein Tipp springt zum Teil weiter unten. Bei Rezepten mit nur einem Teil entfällt der Ablauf.
   - **Du brauchst:** die Geräte aller Teile in einer Zeile (Schnellkochtopf, Passiertuch, Kernthermometer), wenn die Rezeptdaten welche nennen.
   - **Meine Notiz** und Sterne aus „Von mir“, nur lesend, wenn vorhanden. Nach langer Pause ist das das Wichtigste.
5. **Die Teile**, nach Vorlauf gegliedert, in der Reihenfolge des Ablaufs. Je Teil:
   - **Teilkopf** auf dem Seitengrund: Kreis 48 px, Name in 20 px halbfett, darunter Arbeit und Dauer in 14 px, „einfrierbar“ und „erledigt“ wo es gilt, rechts ein Pfeil zur Teilseite. Der Teilkopf bleibt beim Rollen oben stehen (deckend, kein Glas), bis der nächste Teil kommt.
   - **Vorlauf und Lagerung** des Teils als 14-px-Zeile („am Vortag, hält gekühlt 3 Tage“, „binnen 2 Std. kalt stellen“).
   - **Zutaten** als zugeklappte 52-px-Zeile „Zutaten · 21“; aufgeklappt die einheitliche Zutatenzeile ohne Kästchen, Mengen auf die Portionszahl umgerechnet. (Wiederholt je Teil, damit man nicht springen muss; zugeklappt, weil sie sonst ein Viertel der Seite füllen.)
   - **Schritte** in einer Karte, nummeriert je Teil nach Position: Satz in 17 px, darunter in 14 px der Hinweis und „Fertig, wenn …“, bei Wartezeiten mit freien Händen „Hände frei · 45 Min.“ (Spannen wie im Satz), und bei Schritten, die in die Wartezeit eines anderen Teils fallen, „währenddessen: Schmorfleisch gart“. Dieselbe Schrittzeile wie auf der Teilseite.
   - Ein Teil, der zugekauft wird, steht mit „zugekauft“ und ohne Schritte.
6. **Am Ende** die Notizen des Rezepts, offen.
7. **Reihenfolge:** nur nach Teilen, kein Umschalter auf die Kochfolge. Die Marke „währenddessen“ zeigt, was ineinandergreift.
8. **Von der Teilseite zurück:** Wer aus dem ganzen Rezept einen Teil öffnet, kommt mit Zurück wieder ins ganze Rezept an dieselbe Stelle; der Knopf heißt dann „‹ Ganzes Rezept“ (Regel: Zurück führt zur Herkunft und nennt das Ziel).
9. **Laufendes Kochen:** Die Kochzeile bleibt wie auf jeder Seite; kein Schritt wird markiert. Erledigte Teile tragen „erledigt“.
10. **Tablet:** Zweispalter wie die Rezeptseite: links Kopf, „Was dich erwartet“ und „Alle Zutaten“, rechts die Teile. Schrift wie am Telefon.

## Barrierefreiheit und Technik

- Überschriften: h1 Rezept, h2 Vorlauftag und „Notizen“, h3 Teil. Zutaten als `ul`, Schritte als `ol`, je mit `role="list"` und Namen („Schritte, Schmorfleisch“). Am Tablet steht die h1 im DOM vor den Zutaten.
- Sprung aus dem Ablauf: kein `#`-Anker (Hash-Router), sondern Aktion mit Rollen und Fokus auf die h3 (`tabindex="-1"`, feste `id`), `scroll-margin-top` für Notch und Meldung, ohne Gleiten bei reduzierter Bewegung.
- Bei 200 % Zoom brechen Zeilen um; nichts wird seitlich gewischt.
- Code: neue Ansicht `ansichten/ganz.js`, Adresse in `adressen.js`, Route in `routen.js` (vor der Teilprüfung; `pruefen.mjs` sperrt „ganz“ als Teil-ID). Die Schrittzeile der Teilseite wandert nach `ansichten/teile/` und wird von beiden Seiten benutzt; Aktionsreihe, Termin-Blatt, Zurück-Zeile, Teilen-Knopf und Zutatenzeile werden wiederverwendet. Kein neues Standfeld. Die Teilen-Seite `r/<rezept>/` bleibt unverändert.

## Entscheidungen des Runden Tisches

| Frage | Ergebnis |
|---|---|
| Eigene Seite oder aufklappen | eigene Seite (alle sieben) |
| Ort des Einstiegs | unter „Alle Zutaten“ in der Portionenkarte; „über den Teilen“ läge am iPhone unter der Leiste |
| Zutaten je Teil | ja, zugeklappt |
| Reihenfolge | nach Teilen, kein Umschalter; dafür „währenddessen“ |
| Sprungleiste | keine Kapselreihe; der Ablauf-Block oben springt, der Teilkopf haftet |
| Drucken | nein |
| Name | „Ganzes Rezept“ (Sörens Worte; „Ganzes Rezept: <Gericht>“ bei Bring stört nicht) |
| Laufendes Kochen | Kochzeile, keine Schrittmarke |
| Dazugekommen | Ablauf, Geräte, „Meine Notiz“, Fertig-Zeichen, Lagerung, „währenddessen“, Rückweg von der Teilseite |

Zahlen im Bestand: längstes Rezept Hühnerfrikassee (7 Teile, 57 Schritte); Gans 4 Teile, 42 Schritte; Eigelb-Raviolo 7 Teile, 48 Schritte; Bœuf 4 Teile, 40 Schritte.
