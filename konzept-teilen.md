# Konzept: Rezept teilen

Stand 25.12.2026. Auftrag von Sören: ein einzelnes Rezept an jemanden schicken können, mit Foto und Rezeptnamen in der Vorschau. Konzept und Bau ohne weitere Rückfrage.

## Was man tut

Auf der Rezeptseite steht oben rechts über dem Foto ein runder Knopf „Teilen", im selben Glas-Stil wie der Zurück-Knopf links. Ein Tipp öffnet am iPhone das Teilen-Blatt des Systems (Nachrichten, WhatsApp, Mail, AirDrop). Geteilt werden Rezeptname und Link.

Am PC, oder wenn das Gerät kein Teilen-Blatt hat, wird der Link in die Zwischenablage kopiert; der Hinweis „Link kopiert" bestätigt das. Geht auch das nicht, zeigt der Hinweis den Link zum Markieren.

Auf der Seite eines Teils (zum Beispiel nur der Jus) steht derselbe Knopf oben rechts neben dem Titel; der Link führt dann direkt zu diesem Teil.

## Warum der Knopf oben steht

Die Aktionsreihe unten ist mit „Kaufen", „Einplanen" und „Kochen" voll; mehr als zwei Nebenaktionen erlaubt die Menüführung nicht. Teilen ist selten und gehört nicht in den Daumenbereich. Oben über dem Foto schwebt schon der Zurück-Knopf; Glasflächen sind genau für solche schwebenden Knöpfe über Fotos gedacht.

Der Knopf ist 44 px groß, trägt nur das Symbol (Pfeil aus einem Kasten nach oben, wie auf dem iPhone üblich) und den Namen „Rezept teilen" für Vorlesehilfen.

## Was der Link ist

`https://birnify.github.io/rezepte/r/<rezept>/`, für einen Teil mit `?teil=<teil>` dahinter.

Die Adressen der App selbst (`#/rezept/…`) sehen für WhatsApp und andere Dienste alle gleich aus, weil der Teil hinter dem `#` nicht mitgeschickt wird. Eine Vorschau mit Foto geht deshalb nur über eine eigene kleine Seite je Rezept. Diese Seiten erzeugt der Bau schon heute (für Suchmaschinen-Daten); sie werden zur Teilen-Seite ausgebaut.

## Was der Empfänger sieht

**Im Chat:** eine Vorschaukarte mit dem Rezeptfoto, dem Rezeptnamen und einer Zeile darunter: Untertitel, Portionen, Arbeitszeit („mit Steinpilzbutter … · 2 Portionen · 2 Std. Arbeit").

**Nach dem Tipp:** Die Teilen-Seite leitet sofort in die App weiter, auf die Rezeptseite (oder den Teil). Dort kann er blättern, Portionen ändern, bereitstellen und kochen, ohne Anmeldung. Ohne JavaScript bleibt die Teilen-Seite stehen und zeigt Foto, Zutaten und Zubereitung als lesbaren Text mit dem Verweis „In der App öffnen".

Sörens Plan, Einkaufsliste und Kochstand liegen nur auf seinem Gerät und gehen nicht mit. Bewertungen und Kochdaten stehen im Rezept und sind öffentlich (so entschieden am 24.12.2026).

## Technik

- `werkzeug/bauen.mjs`: Die Seiten `r/<id>/index.html` bekommen die Vorschau-Angaben (`og:title`, `og:description`, `og:image` mit voller Adresse, `og:url`, `og:type`, `og:site_name`, `og:locale`, `twitter:card`) und eine Weiterleitung per Skript in die App; `?teil=` wird dabei übernommen. Die lesbare Fassung bleibt als Rückfall.
- `app/js/adressen.js`: `adresse.teilen(id, teil)` baut den Link; keine andere Stelle setzt ihn zusammen.
- `app/js/dienste/teilen.js`: Teilen-Blatt, sonst Zwischenablage; liefert, was geschehen ist. Mit Test.
- `app/js/ui/`: Symbol und runder Glas-Knopf. Ansichten `rezept.js` und `baustein.js` binden ihn ein.
- Bricht der Nutzer das Teilen-Blatt ab, passiert nichts (kein Hinweis, kein Kopieren).

## Grenzen

- Die Vorschau erzeugt der Dienst des Empfängers; manche holen sie erst nach Sekunden oder merken sie sich lange. Ein später getauschtes Foto erscheint dort verzögert.
- Für einen Teil zeigt die Vorschau Foto und Namen des ganzen Rezepts.
- Rezepte mit Status außer „aktiv" haben keine Teilen-Seite.
