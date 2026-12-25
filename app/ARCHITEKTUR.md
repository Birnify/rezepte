# Aufbau der App

Statische Web-App aus ES-Modulen, ohne Framework und ohne Pakete. `app.js` enthält nur den Start.

```
app.js            Daten laden, Routen und Dienste an den Kern hängen, Service Worker
js/routen.js      Tabelle: Adresse → Ansicht (einzige Liste aller Ansichten)
js/helfer.js      Text, Datum, Mengen
js/kern/          zustand (Speicher, Migration), router (Adressen, Zurück), buehne (zeichnen, Ereignisse, Rollstand), blatt
js/modell/        rezepte, einkauf, plan, kochen: reine Fachlogik
js/dienste/       timer, bring, picnic: Außenwelt; unterzone: die Leisten jeder Seite
js/ui/            icons, bausteine, leisten, hinweis, rollstand, wischen, karussell
js/ansichten/     je Seite eine Datei; teile/ enthält, was mehrere Seiten teilen oder eine Seite auslagert
test/             node --test app/test/ (je Modell-Datei und für den Zustand eine Datei)
```

## Abhängigkeitsrichtung

`ansichten → ui / dienste / modell → kern / helfer`, nie nach oben.

- `modell/` fasst weder Seite noch Fenster noch Browserspeicher an. Reihenfolge darin: `rezepte ← einkauf ← plan ← kochen`.
- `ui/` kennt kein Modell; Zahlen und Daten werden übergeben.
- `kern/` kennt keine Ansicht und keinen Dienst. Was er von ihnen braucht, wird bei ihm angemeldet.
- Den Browserspeicher liest und schreibt nur `kern/zustand.js`.

## Lebenslauf eines Tipps

1. Ein Element trägt `data-aktion="name"` (und oft `data-key`).
2. `kern/buehne.js` fängt `click` (bei Kästchen `change`) und sucht die Aktion: zuerst im globalen Register,
   dann in `ansicht.aktionen`, dann in den `aktionen`, die das letzte `zeichne()` geliefert hat.
3. Die Aktion ändert den Zustand `z` über eine Modell-Funktion und ruft `speichern()`.
4. Liefert sie `true`, zeichnet die Bühne neu: `zeichne()` → `{ html, leiste, blatt, aktionen, danach }`.
   Ein Verweis (`href`) ändert nur den Hash; der Router wählt die Ansicht, die Bühne zeichnet.

Texteingaben laufen über `data-eingabe` und `ansicht.eingaben` und zeichnen nicht neu.
Außerhalb einer Aktion (Wischen, Ziehen, Rückgängig) ruft man `neuZeichnen()`.

## Untere Zone

Von unten nach oben: **Reiter** (Orte), **Aktionsreihe** (Handlungen), **Kapseln** (Timer, „Weiterkochen", eine Zeile).
Eine Ansicht baut davon kein HTML, sondern beschreibt in `leiste`, was sie braucht (`null`: nichts):

```js
leiste: { reiter: true, aktionen: [{ text: 'Kaufen', symbol: 'kaufen', href }, { text: 'Kochen', symbol: 'kochen', href, haupt: true }] }
```

- `reiter`: Hauptbereiche zeigen; dann auch „Weiterkochen". Fehlt in Bereitstellen und Kochmodus.
- `aktionen`: Felder `text, symbol, href | aktion, haupt, kurz, label, aus, extern, ersetzen`. Höchstens eine `haupt`
  (rechts, dunkel), davor höchstens zwei Nebenaktionen. Symbole stehen in `ui/icons.js` (`AKTIONEN`, nie ein Reiter-Symbol).
- `art: 'schritte'`: alle gleich breit und höher (Kochmodus).

`dienste/unterzone.js` ergänzt Bereich, Zahl im Plan und laufendes Kochen, `ui/leisten.js` setzt das HTML.
Den Bereich merkt der Router je Verlaufseintrag (`bereichVon`): `#/`, `#/plan…`, `#/einkauf` setzen ihn,
alle anderen Seiten (auch `#/einkauf/<rezept>`) behalten den, aus dem man kommt. Wie hoch die Zone ist, rechnet `app.css` selbst
(`--unten-zone`, über `:has`); Seite, Kochmodus und Hinweis richten sich danach.

## Adressen

`#/`, `#/plan[/<rezept>]`, `#/rezept/<rezept>[/<baustein>]`, `#/einkauf` (gewählte Plan-Gerichte),
`#/einkauf/<rezept>` (nur dieses), `#/bereit|kochen/<rezept>[/<baustein,baustein>]` (ohne Liste: das heute Fällige).

## Zurück

- Jeder Verlaufseintrag trägt in `history.state` seine Stelle und die Adresse davor (`router.erfasse`).
- Zurück-Pfeile und Kreuze sind `<a href="Elternseite" data-aktion="herkunft">` (`zurueckKnopf`, `schliessen`):
  Sie gehen im Verlauf zurück; hat die App auf der Seite begonnen, führen sie zur Elternseite.
- Ihr Ziel nennt `herkunftName()`; dafür liefert jede Ansicht `titel(...werte)`.
- `<a data-ersetzen>` oder `ersetze()` tauscht die Seite ohne neuen Eintrag (Bereitstellen → Kochmodus).
  `verlasse()` für Seiten, die sich erledigt haben.

## Startort des Kochens

Bereitstellen merkt sich im Kochstand, von welcher Adresse es kam (`merkeStartort`); Kreuz und „Fertig" führen dorthin
(`verlasse`), auch wenn man über „Weiterkochen" oder eine Timer-Kapsel hereinkam. Ohne Startort gilt die Elternseite.

## Blätter

Nur über `kern/blatt.js`: `oeffneBlatt()` legt einen Verlaufseintrag mit gleicher Adresse an, Zurück-Wischen
schließt das Blatt. Abdeckung und Kreuz tragen `data-aktion="blattZu"` (gilt überall), `schliesseBlatt()` nimmt
den Eintrag wieder weg. Beim Seitenwechsel verwirft die Bühne das Blatt selbst.
Jedes Blatt entsteht mit `bogen()` (`role="dialog"`); die Bühne setzt den Fokus hinein und gibt ihn danach zurück.

## Rollstand

Die Bühne merkt je Verlaufseintrag die Rollposition: Zurückkehren stellt sie her, eine neue Seite beginnt oben.
`ui/rollstand.js` hält nur die Wischpositionen innerhalb einer Seite beim Neuzeichnen.

## Neue Ansicht

1. `js/ansichten/name.js`: `export const name = { titel(...werte), zeichne(...werte) { return { html, leiste, aktionen }; }, verlassen() {} }`.
   Optional `vollbild: true` (Kochmodus-Layout) und `takt: true` (im Sekundentakt neu zeichnen).
2. In `js/routen.js` eintragen; die Funktion liefert `[ansicht, werte]` oder `null` (dann die Übersicht). Ein dritter Eintrag ist die Adresse,
   auf die berichtigt wird, wenn die verlangte Seite es nicht gibt.
3. Flüchtigen Ansichtszustand in `verlassen` zurücksetzen (Blätter nicht, das tut die Bühne).
4. Datei in `sw.js` (`DATEIEN`) ergänzen und die Cache-Namen hochzählen.

## Neue Aktion

- Nur in einer Seite: Eintrag in `aktionen`, im HTML `data-aktion`. `true` zurückgeben, wenn neu gezeichnet werden soll.
- In jeder Seite (Leiste, Timer-Kapsel): `registriereAktion('name', (ziel) => …)` aus `kern/buehne.js`, auf Modulebene.

## Neues Feld im Zustand

1. In `LEER` in `kern/zustand.js` mit Grundwert ergänzen; alte Stände bekommen ihn automatisch.
2. Ändert sich die Bedeutung eines alten Felds, in `uebernehmen()` umwandeln und in `test/zustand.test.mjs` prüfen.
3. Lesen und ändern über eine Funktion im Modell, nicht quer aus den Ansichten.

## Neuer Dienst

1. `js/dienste/name.js` darf Modell, `ui/`, `kern/` und `helfer.js` importieren, keine Ansicht.
2. Braucht er eine Aktion in jeder Seite, meldet er sie mit `registriereAktion` an.
   Braucht er einen Lauf nach jedem Zeichnen, hängt `app.js` ihn mit `nachDemZeichnen` ein.
3. Datei in `sw.js` ergänzen und die Cache-Namen hochzählen.
