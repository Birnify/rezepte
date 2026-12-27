# Konzept: Rezepte für die App aufbereiten

Stand 24.12.2026, erster Entwurf. Ergänzt `plan/bauplan.md`. „Gut/Schlecht" stammt aus den drei Rezepten. Zeichen werden ohne `**` gezählt.

## 1. Bausteine

| Regel | Gut | Schlecht |
|---|---|---|
| Eigener Baustein, wenn das Ergebnis getrennt aufbewahrt wird, einen eigenen Vorab-Tag hat oder zukaufbar ist | Dillöl | „Steinpilzpulver" (1 Zutat, unter 5 Min.) |
| Ein Baustein hat genau einen Vorab-Tag; späteres Fertigstellen wandert ins Anrichten | Jus: kochen (3 Tage); binden im Anrichten | Jus samt Butter montieren „bis 3 Tage vorher" |
| Höchstens 7 inklusive Anrichten (6 Farben plus Schwarz) | Rote Bete: 6 + Anrichten | „Gelbe Bete schneiden" und „Sud" getrennt |
| Name höchstens 22 Zeichen, Hauptwort, ohne „Für …" | Blutorangensirup | „Für die Bete in Salzkruste" |
| Reihenfolge: mehr Vorab-Tage zuerst, bei gleichem Tag die längste Wartezeit zuerst | Schokoladencreme vor Brösel | Zutaten zum Anrichten zuerst |
| Letzter Baustein „Anrichten" oder „… und Anrichten", `tage: 0`, mit allem Erwärmen und Temperieren | „Creme 10 Minuten vorher herausnehmen" als Schritt | derselbe Satz nur in den Notizen |

## 2. Vorab-Angaben

| Regel | Gut | Schlecht |
|---|---|---|
| `tage` = längster sicherer Vorlauf. Ohne Quellenangabe höchstens 1; mehr nur bei eingekochten oder einfrierbaren Bausteinen; 0 bei rohem Ei und geformten Ravioli | Jus 3, Nudelteig 1, Ravioli 0 | Ravioli 1 |
| `text` nur: „am Tag", „am Vortag", „bis N Tage vorher" | „am Vortag" | „über Nacht oder früher" |
| `lagerung` nur: Kühlschrank, Raumtemperatur, Raumtemperatur luftdicht, Tiefkühler | Brösel: Raumtemperatur luftdicht | „kalt" |
| `hinweis` höchstens 40 Zeichen: wie lagern oder wiederbeleben, **ohne Wochentag** (den rechnet der Plan) | „Folie direkt auf die Creme" | „bis Samstag im Kühlschrank" |
| Aufwärmen: ein Schritt im Anrichten mit Stufe und Ziel | „Püree auf **Stufe 2** unter Rühren erwärmen." | „Püree erwärmen." |

**Plan** zeigt je Tag Baustein, `hinweis`, Arbeitsminuten. **Bereitstellen** zeigt Zutaten der heute offenen Bausteine mit Vorbereitung, deren Geräte und fertige Bausteine samt Lagerort („Jus, Kühlschrank").

## 3. Zutaten

| Regel | Gut | Schlecht |
|---|---|---|
| Name = Hauptwort, danach nur kaufrelevante Eigenschaft; höchstens 28 Zeichen, keine Klammern | „Champignons, braun" | „vollreifes Ananasfruchtfleisch (ca. eine halbe …)" |
| Verarbeitung nicht in den Namen (→ `vorbereitung`) | „Parmigiano Reggiano" | „Parmigiano Reggiano, sehr fein gerieben" |
| Gleiche Ware = buchstabengleicher Name und gleiche Einheit in allen Rezepten | zweimal „Knollensellerie" in g | „Sellerie" und „Knollensellerie" |
| Einheiten nur: g, kg, ml, l, EL, TL, Prise, Bund, Zehe(n), Zweig(e), Blatt/Blätter, Scheibe(n), Dose, Glas, Päckchen, `null` (gezählt) | `2`, „Zweige" | „Stück", „ca. 1 Prise" |
| `menge` ist eine Zahl; `null` nur bei Abschmecken | 0.5 Bio-Zitrone | „½, Abrieb und etwas Saft" |
| Was nicht linear skaliert, wird markiert (`skalierung`) | Lorbeerblatt, Vanilleschote: fest; Eigelb: ganz | 0,5 Lorbeerblatt bei 1 Portion |
| Geteilte Zutat: je Baustein mit Teilmenge; der Einkauf addiert offene Bausteine | Sellerie 100 + 350 + 50 g | einmal 500 g in der Jus |
| `vorrat` je Name überall gleich und in `daten/vorrat.json` | Salz | Butter mal Vorrat, mal nicht |
| `zukaufen` nur, wenn das Produkt Zutaten und Schritte vollständig ersetzt; Name wie im Laden | „Nudelteig, frisch", 200 g | „Jus" |

Die App skaliert weder Schritttext noch Gefäße. Bei anderer Portionszahl zeigt sie „Mengen im Text gelten für 2", ab doppelter Menge zusätzlich „Topf- und Pfannengröße prüfen".

## 4. Schritte im Kochmodus

| Regel | Gut | Schlecht |
|---|---|---|
| Ein Schritt = ein Arbeitsgang, Infinitiv am Ende, höchstens zwei Verben | „Tomatenmark zugeben und **2 Minuten** mitrösten." | Rösten samt Tomatenmark in einem Schritt |
| Reihenfolge Menge – Zutat – Dauer – Stufe | „… **30 Minuten** auf **Stufe 8** rösten." | „auf Stufe 8 30 Minuten rösten" |
| Ziel ≤ 90 Zeichen, Maximum 160; geteilt wird nur bei einer neuen Handlung, nie zwischen Handlung und dem, was man dafür wissen muss | „Mehl, **1 Ei** und **1 Eigelb** **8 Minuten** fest kneten." | der Püree-Schritt mit über 300 Zeichen |
| Höchstens 3 fette Stellen: Menge, Zeit, Stufe, Temperatur | „**50 g** Butter auf **Stufe 5** nussig bräunen." | jede Zahl und jede Zutat fett |
| Menge nur, wenn die Zutat geteilt ist oder das Timing davon abhängt | „**30 g** kalte Butter einschwenken." | sämtliche Füllungszutaten mit Menge |
| Jeder Hitzeschritt nennt ein Fertig-Zeichen (Farbe, Geruch, Konsistenz, Kerntemperatur) | „bis der Kern **92 °C** hat" | „75 Minuten backen." |
| Eine Karte enthält alles, was man wissen muss, bevor man handelt: Warnung, Zielzustand, „dabei …", „nicht …", was aufgehoben wird. Das steht im Satz oder im `hinweis` desselben Schritts, nie erst im nächsten | „Bäckchen parieren." mit Hinweis „Abschnitte aufheben, sie kommen in die Sauce" | „Bäckchen parieren." und danach eigener Schritt „Abschnitte nicht wegwerfen." |
| Sicherheit steht am betroffenen Schritt | „Achtung: Eigelb bleibt roh" | nur in den Notizen |

**Timer:** höchstens einer je Schritt, Wert = Zeit im Text; jede Wartezeit mit genannter Dauer bekommt einen Timer mit `frei: true`, auch über Stunden und Tage; Dauer = kleinste genannte Zeit („12–18 Stunden" = 720, „über Nacht" = 480). Keine Timer für Höchstangaben und Aufbewahrungshinweise. Sekunden als Dezimalminute (2 Min. 45 = `2.75`). Längeres Kühlen steht zusätzlich in `vorab` und `hinweis`. „Je Seite 2 Minuten" bekommt `timer: 2`, nicht 4.

**Hände frei:** Jeder Schritt mit Timer hat `frei` (A). `true`: die Hände sind frei, der Teil wartet (Ofen, ruhen, ziehen, gehen, kalt stellen, zugedeckt leise garen ohne Rühren). `false`: dabeibleiben (rühren, braten, rösten, einkochen) und alles unter 3 Minuten; im Zweifel `false`. Die Dauer allein entscheidet nicht. Das Fertig-Zeichen eines `frei`-Timers steht im `hinweis` desselben Schritts; reine Ruhe-, Kühl- und Ziehzeiten brauchen keines.

**Kennung:** Jeder Schritt hat eine `id` (`s01`, `s02` …), eindeutig im Baustein. Sie wird nie geändert und nie wiederverwendet, auch nicht beim Umstellen, Teilen oder Löschen: Ein laufendes Kochen merkt sich seine Stelle damit. Neue Schritte ohne `id` anlegen; `node werkzeug/pruefen.mjs --ids` vergibt sie und führt in `daten/schritt-ids.json` Buch.

**Parallel:** `waehrend` nennt einen früheren Schritt mit Timer und `frei: true` als `"baustein/schritt"` (`"jus/s04"`), sonst `null`. Der Satz beginnt nicht mit „(Während …)"; die App setzt das Etikett („solange die Jus gart") und nur, wenn beide in derselben Sitzung offen sind. Der Schritt muss auch allein verständlich sein. Gut: „Ricotta im Passiertuch abtropfen lassen." Schlecht: „Inzwischen die zweite Hälfte ebenso."

## 5. Kopfdaten

| Regel | Gut | Schlecht |
|---|---|---|
| `titel` nach Stilvorgabe; `kurztitel` ≤ 22 Zeichen, eine Zeile | „Salzkrusten-Bete" | „Rote Bete aus der Salzkruste" |
| `untertitel` ≤ 80 Zeichen, wiederholt den Kurztitel nicht | „mit Steinpilzbutter, Sellerie, …" | ganzer Titel |
| `zeiten` in Minuten: `arbeit` = Summe der Baustein-Arbeit; `amTag` = Start bis Essen, wenn alles Vorziehbare fertig ist; `gesamt` = alles an einem Tag mit Mindest-Ruhezeiten | amTag 60: „18:30 anfangen" | amTag = nur Handarbeit |
| `merkmale` ≤ 3; `vorbereitbar` genau dann, wenn ein Baustein `tage ≥ 1` hat | Raviolo: vorbereitbar | „vegetarisch" trotz Kälberlab im Parmesan |
| `geraete`: nur was man holen muss oder fehlen kann, ≤ 8 | Nudelmaschine, Siphon | Herd, Messer |
| `notizen` ≤ 5 Zeilen à 140 Zeichen (Bildnachweis ausgenommen), nichts, was die App selbst weiß | Ersatz, Allergiehinweis | „Schritte 1–7 gehen am Vortag." |

## 6. Optionale Zusatzfelder

| Feld | Nutzen | Wo sichtbar |
|---|---|---|
| Zutat `vorbereitung` („sehr fein gerieben", „Abrieb und Saft") | Einkauf fasst sauber zusammen, Mise en place bleibt vollständig | zweite Zeile in Baustein und Bereitstellen |
| Zutat `skalierung`: `"fest"` oder `"ganz"` (ohne: proportional) | keine halben Eier oder Schoten | wirkt auf Zutaten und Einkauf |
| Schritt `hinweis` ≤ 90 Zeichen | Sinneszeichen, Warnung oder was aufgehoben wird, ohne den Satz zu verlängern | unter dem Kochsatz |
| Baustein `arbeit` (Minuten) | Arbeitslast je Tag berechenbar (im Konzept §17 gefordert, im Format bisher ohne Feld) | Plan: „ca. 80 Min. Arbeit" |
| Baustein `geraete` | nur die Geräte der heutigen Sitzung | Bereitstellen |
| Schritt `id` (Pflicht, vergibt `--ids`) | Kochstand, Timer und `waehrend` bleiben richtig, wenn sich das Rezept ändert | unsichtbar |
| Schritt `frei` (Pflicht bei Timer) | Wartezeit lässt sich mit anderen Teilen füllen | Kochfolge |
| Baustein `braucht` (IDs anderer Teile, ohne Kreis) | Anrichten und Füllen kommen erst, wenn diese Teile fertig sind | Kochfolge, Bereitstellen |

## 7. Prüfliste für den Autor

(A) = automatisch prüfbar.

- [ ] 1–7 Bausteine, Anrichten zuletzt mit `tage: 0`, absteigend nach Tagen (A)
- [ ] Bausteinname ≤ 22, Kurztitel ≤ 22, Untertitel ≤ 80 Zeichen (A)
- [ ] `tage`, `text`, `lagerung` passen zusammen; kein Wochentag im `hinweis` (A)
- [ ] Jeder vorgezogene Baustein hat Lagerung und, wenn nötig, einen Erwärmschritt
- [ ] Zutatenname ≤ 28 Zeichen, Hauptwort zuerst, keine Verarbeitung darin
- [ ] Nur erlaubte Einheiten, `menge` Zahl oder `null` (A)
- [ ] Gleiche Ware: gleicher Name, Einheit, Vorrat-Kennzeichen (A)
- [ ] `skalierung` bei Lorbeer, Schoten, Eiern, Kapseln geprüft
- [ ] Schritte ≤ 160 Zeichen (A: Warnung ab 161), möglichst ≤ 90; kein Schritt, der nur den vorigen ergänzt
- [ ] Höchstens 3 fette Stellen; Dauer vor Stufe (A)
- [ ] `timer` passt zur Zeit im Text (keine Obergrenze); `waehrend` nennt einen früheren Schritt mit `frei: true` (A)
- [ ] Neue Schritte haben eine `id` aus `--ids`, alte ihre behalten (A)
- [ ] Jeder Timer hat `frei`; `frei: true` mit Fertig-Zeichen im `hinweis`, außer bei reinen Ruhezeiten (A: Warnung)
- [ ] Jede Wartezeit vor dem nächsten Schritt hat einen Timer
- [ ] `braucht` nennt nur andere Teile des Rezepts, ohne Kreis (A)
- [ ] Jeder Hitzeschritt hat ein Fertig-Zeichen; Rohei, Kerntemperatur, Druck am Schritt
- [ ] Mengen im Text passen zur Zutatenliste
- [ ] Gegen die Vorlage gelesen: nichts verloren, nichts erfunden
