# Rezept-App

Statische Rezeptsammlung. Gebraucht wird nur Node 20, keine Pakete.

## Rezept hinzufügen

1. Datei `rezepte/<id>.json` anlegen (id: Kleinbuchstaben, Ziffern, Bindestriche; Dateiname = id). Am einfachsten ein vorhandenes Rezept als Vorlage nehmen.
2. Foto als `bilder/<id>.jpg` ablegen (JPEG, höchstens 1200 px breit). Fotos der Bausteine (384×384) nach `bilder/bausteine/<id>/<baustein>.jpg`; ohne Foto steht `"bild": null`.
3. Prüfen: `node werkzeug/pruefen.mjs`
4. Committen und auf `main` pushen. Die GitHub Action baut und veröffentlicht die Seite.

Wichtig in der Rezeptdatei:

- Jede Zutat und jeder Schritt gehört zu genau einem Baustein; Bausteine stehen in Kochreihenfolge, Anrichten zuletzt.
- Zutatenname mit Hauptwort zuerst, Anfang groß („Champignons, braun"). `"vorrat": true` für alles, was immer da ist (`daten/vorrat.json`).
- Ein Schritt ist ein Arbeitsgang, möglichst höchstens 120 Zeichen. `**…**` hebt Mengen, Zeiten und Stufen hervor, `timer` steht in Minuten.
- `waehrend` ist die Nummer (ab 0, über das ganze Rezept gezählt) des Schritts, währenddessen dieser erledigt wird. Beim Einfügen von Schritten die Nummern nachziehen.

## Lokal bauen

```
node werkzeug/bauen.mjs
```

Ergebnis liegt in `dist/`. Zum Ansehen über einen lokalen Webserver öffnen, z. B. `python -m http.server --directory dist`. Eine andere Basis-Adresse setzt die Umgebungsvariable `SEITE_URL`.
