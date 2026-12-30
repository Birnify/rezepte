# Konzept: Rezepte für die App aufbereiten

Stand 27.12.2026 (Abschnitt 8 neu: Felder der Stufe 7). Ergänzt `plan/bauplan.md`. „Gut/Schlecht" stammt aus den drei Rezepten. Zeichen werden ohne `**` gezählt.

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
| `hinweis` höchstens 60 Zeichen (Lagerzeile, siehe 8.6): wie lagern oder wiederbeleben, **ohne Wochentag** (den rechnet der Plan) | „Folie direkt auf die Creme" | „bis Samstag im Kühlschrank" |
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
| Was nicht linear skaliert, wird markiert (`skalierung`) | Lorbeerblatt, Vanilleschote: fest; Eier in Teigen in Gramm (8.7) | 0,5 Lorbeerblatt bei 1 Portion |
| Geteilte Zutat: je Baustein mit Teilmenge; der Einkauf addiert offene Bausteine | Sellerie 100 + 350 + 50 g | einmal 500 g in der Jus |
| `vorrat` je Name überall gleich und in `daten/vorrat.json` | Salz | Butter mal Vorrat, mal nicht |
| `zukaufen` nur, wenn das Produkt Zutaten und Schritte vollständig ersetzt; Name wie im Laden | „Nudelteig, frisch", 200 g | „Jus" |

Die App rechnet im Schritttext die fetten Mengen der Zutaten um, sonst nur Zahlen in `{…}` (8.1). Gefäße rechnet sie nicht um, nur den Schnellkochtopf in der Geräteliste (`portionenBis`, 8.4); sonst zeigt sie ab doppelter Menge „Topf- und Pfannengröße prüfen".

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

**Hände frei:** Jeder Schritt mit Timer hat `frei` (A). `true`: die Hände sind frei, der Teil wartet (Ofen, ruhen, ziehen, gehen, kalt stellen, zugedeckt leise garen ohne Rühren). `false`: dabeibleiben (rühren, braten, rösten, einkochen) und alles unter 3 Minuten; im Zweifel `false`. Die Dauer allein entscheidet nicht. Das Fertig-Zeichen eines `frei`-Timers steht im Feld `fertig` desselben Schritts (8.2); reine Ruhe-, Kühl- und Ziehzeiten brauchen keines. Ist in der Wartezeit zwischendurch etwas zu tun (rühren, abschäumen), nennt es `dabei` in wenigen Worten (Abschnitt 6).

**Kennung:** Jeder Schritt hat eine `id` (`s01`, `s02` …), eindeutig im Baustein. Sie wird nie geändert und nie wiederverwendet, auch nicht beim Umstellen, Teilen oder Löschen: Ein laufendes Kochen merkt sich seine Stelle damit. Neue Schritte ohne `id` anlegen; `node werkzeug/pruefen.mjs --ids` vergibt sie und führt in `daten/schritt-ids.json` Buch.

**Parallel:** `waehrend` nennt einen früheren Schritt mit Timer und `frei: true` als `"baustein/schritt"` (`"jus/s04"`), sonst `null`. Der Satz beginnt nicht mit „(Während …)"; die App setzt das Etikett („solange die Jus gart") und nur, wenn beide in derselben Sitzung offen sind. Der Schritt muss auch allein verständlich sein. Gut: „Ricotta im Passiertuch abtropfen lassen." Schlecht: „Inzwischen die zweite Hälfte ebenso." Liegt ein **Vorheizen** in der Wartezeit eines anderen Teils, beginnt es erst dort: So wird Gebackenes erst kurz vor dem Anrichten fertig, wenn etwas anderes länger braucht (Rote Bete im Ofen, während der Siphon kühlt). Wartet das Ofengericht selbst auf diese Wartezeit (Marinieren, Ruhen), beginnt das Vorheizen so, dass der Ofen zu ihrem Ende heiß ist.

**Direkt:** `direkt: true` heißt: Dieser Schritt duldet keine Pause nach dem Schritt davor im selben Baustein (heiße Pfanne, warme Masse, Eischnee, blanchieren und abschrecken, sofort servieren). Die Kochfolge legt dann nichts dazwischen. Nicht am ersten Schritt, nicht an Schritten mit `frei: true` (die folgen ohnehin sofort) und nicht nach einer Wartezeit. `false` heißt: klingt eilig, ist aber geprüft und kann warten. Fehlt das Feld bei „sofort", „zügig", „noch warm", „unterheben", warnt `pruefen.mjs`.

## 5. Kopfdaten

| Regel | Gut | Schlecht |
|---|---|---|
| `titel` nach Stilvorgabe; `kurztitel` ≤ 22 Zeichen, eine Zeile | „Salzkrusten-Bete" | „Rote Bete aus der Salzkruste" |
| `untertitel` ≤ 80 Zeichen, wiederholt den Kurztitel nicht | „mit Steinpilzbutter, Sellerie, …" | ganzer Titel |
| `zeiten` in Minuten: Pflicht ist nur `arbeit` = Summe der Baustein-Arbeit. `amTag` (Start bis Essen, wenn alles Vorziehbare fertig ist) und `gesamt` (alles an einem Tag mit Mindest-Ruhezeiten) errechnet der Bau aus den Schritten; neue Rezepte lassen sie weg | `{ "arbeit": 60 }` | `gesamt` von Hand geschätzt |
| `merkmale` ≤ 3; `vorbereitbar` genau dann, wenn ein Baustein `tage ≥ 1` hat | Raviolo: vorbereitbar | „vegetarisch" trotz Kälberlab im Parmesan |
| `geraete`: nur was man holen muss oder fehlen kann, ≤ 8 | Nudelmaschine, Siphon | Herd, Messer |
| `notizen` ≤ 5 Zeilen à 140 Zeichen (Bildnachweis ausgenommen), nichts, was die App selbst weiß | Ersatz, Allergiehinweis | „Schritte 1–7 gehen am Vortag." |

## 6. Optionale Zusatzfelder

| Feld | Nutzen | Wo sichtbar |
|---|---|---|
| Zutat `vorbereitung` („sehr fein gerieben", „Abrieb und Saft") | Einkauf fasst sauber zusammen, Mise en place bleibt vollständig | zweite Zeile in Baustein und Bereitstellen |
| Zutat `skalierung`: `"fest"` oder `"ganz"` (ohne: proportional) | keine halben Eier oder Schoten | wirkt auf Zutaten und Einkauf |
| Schritt `hinweis` ≤ 90 Zeichen | Warnung, „dabei …" oder was aufgehoben wird, ohne den Satz zu verlängern | unter dem Kochsatz |
| Baustein `arbeit` (Minuten) | Arbeitslast je Tag berechenbar (im Konzept §17 gefordert, im Format bisher ohne Feld) | Plan: „ca. 80 Min. Arbeit" |
| Baustein `haelt` (ganze Zahl 2–240, Minuten; Pflicht am letzten Baustein, außer bei Backen und Fonds und wenn er Tage vorher gemacht wird) | So lange darf der fertige Baustein stehen, bis er serviert oder weiterverarbeitet wird; fehlt es, gilt keine Grenze | Kochfolge am Esstag, „Anfangen um" |
| Baustein `geraete` (Pflicht bei mehreren Bausteinen, `[]` = braucht nichts) | nur die Geräte der gewählten Bausteine; jedes steht auch am Rezept (`geraete-teil`) | Bereitstellen |
| Schritt `id` (Pflicht, vergibt `--ids`) | Kochstand, Timer und `waehrend` bleiben richtig, wenn sich das Rezept ändert | unsichtbar |
| Schritt `fertig` ≤ 90 Zeichen (8.2) | Fertig-Zeichen auf der Karte und nach der Wartezeit | „Fertig, wenn …" |
| Schritt `dabei` ≤ 40 Zeichen, nur bei `frei: true`; kurzer Text ohne Punkt, der Satz nennt es ebenfalls | Hände frei heißt nicht: gar nichts tun | Teilseite und ganzes Rezept: „Hände frei · 1 Std. 30 Min. · alle 15 Min. rühren" |
| Schritt `direkt` (nur wo nötig) | Zusammengehöriges bleibt zusammen, auch wenn mehrere Teile nebeneinander laufen | Kochfolge |
| Schritt `wartet` (ganze Zahl 2–60, Minuten; nur wo nötig, meist am ersten Schritt auf dem Teller) | Vor diesem Schritt darf der Teil so lange stehen, etwa warm im Topf, bis die Beilage fertig ist; dann hat der Teil ein kurzes `haelt` ab dem Teller | Kochfolge am Esstag |
| Schritt `geraet` (8.3) | Ofen wird nicht doppelt belegt | Kochfolge, Ablauf-Blatt |
| Rezept `ansatz` (8.4) | Unteilbares rechnet in ganzen Ansätzen | Portionsregler |
| Rezept `portionenBis` (8.4) | Bis hierhin reicht der genannte Schnellkochtopf | darüber nennen Portionsregler, Geräteliste und Bereitstellen die nötige Topfgröße |
| Zutat `statt` (8.4) | Ersatz für eine andere Zutat desselben Teils | steht im Rezept, wird nicht gekauft |
| Baustein `kuerzel` (8.5) | Kreis ohne Foto | alle Listen |
| Schritt `frei` (Pflicht bei Timer) | Wartezeit lässt sich mit anderen Teilen füllen | Kochfolge |
| Baustein `braucht` (IDs anderer Teile, ohne Kreis) | Anrichten und Füllen kommen erst, wenn diese Teile fertig sind | Kochfolge, Bereitstellen |

## 7. Prüfliste für den Autor

(F7) = prüft `node werkzeug/pruefen.mjs`, Regeln in 8.8.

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
- [ ] Jeder Timer hat `frei`; `frei: true` mit Fertig-Zeichen in `fertig`, außer bei reinen Ruhezeiten (A: Warnung)
- [ ] Jede Wartezeit vor dem nächsten Schritt hat einen Timer
- [ ] `braucht` nennt nur andere Teile des Rezepts, ohne Kreis (A)
- [ ] Jeder Hitzeschritt hat ein Fertig-Zeichen; Rohei, Kerntemperatur, Druck am Schritt
- [ ] Mengen im Text passen zur Zutatenliste
- [ ] Jede andere Zahl ist Zeit, Stufe, Temperatur, Länge, „je …" oder steht in `{…}` / `{=…}` (F7)
- [ ] Ofen-Schritte mit `geraet`, Vorheizen als Wartezeit davor (F7)
- [ ] Teil ohne Foto mit `kuerzel`, Unteilbares mit `ansatz`, Eier in Teigen in Gramm (F7)
- [ ] Gegen die Vorlage gelesen: nichts verloren, nichts erfunden

## 8. Felder der Stufe 7

Grundlage: `konzept-verbesserung.md` 1.8, 4.2, 4.3, 5.1 bis 5.3 und 15. Die App zeigt diese Felder, die Prüfung gilt für alle Rezepte.

### 8.1 Zahlen im Text: `{…}` und `{=…}`

Gilt in `text`, `hinweis`, `fertig` und `vorab.hinweis`. Jede Zahl gehört zu genau einer Art:

| Art | Schreibweise | Verhalten |
|---|---|---|
| Menge einer Zutat des Teils | fett, ohne Klammer, Zutat beim Namen: „**3,2 g** Blattgelatine“ | rechnet mit wie die Zutatenzeile |
| Zeit, Stufe, Temperatur, Länge, Prozent und Bruchteil, „-mal“, „Durchgänge“, „Portionen“ als Schwelle oder Arbeitsgang, Gerätegröße | ohne Klammer | bleibt |
| „je …“, „pro …“, „à …“ | ohne Klammer | bleibt |
| wächst mit, ist aber keine Zutat des Teils | `{120}`, `{2–3}` | rechnet mit; ohne Einheit aufgerundet |
| bleibt absichtlich | `{=3}`, `{=1,7–2}`, `{=zwei}` | bleibt |

- In `{…}` steht nur die Zahl oder Spanne, die Einheit dahinter. Fett darum herum: `**{120} ml**`.
- Beispiele für `{…}`: Pilz-Portwein-Jus „auf ca. **{120} ml** einkochen“; Himbeersauce „Es sollen ca. **{110} ml** sein.“
- Beispiele für `{=…}`: Panna cotta „Ein Blatt wiegt je nach Marke {=1,7–2} g.“; Wiener Schnitzel „Ab {=3}: Fertige bei 80 °C warm halten.“
- Besser als eine Klammer ist oft die Angabe je Portion: „Je Portion **1** Förmchen“ statt „**2** Förmchen“.
- Mengen aus einem anderen Teil („**{80} g** Tomatensauce“) und Zahlen in Klammern hinter einer Menge („**1 TL** Butter ({5} g)“) sind keine Zutatenmengen des Teils und brauchen `{…}`.
- Zahlwörter von „zwei“ bis „zwölf“ zählen wie Zahlen: wächst es mit, als Ziffer („**{2}** tiefe Teller“), sonst `{=zwei}` („mit {=zwei} Gabeln zupfen“).
- „(für 2 Portionen)“ entfällt.

Festlegungen für die Prüfung, wo das Konzept offen ist:
- Welche Zutat zu einer Zahl gehört und was hinter „je“ steht, entscheidet derselbe Code wie im Kochmodus (`schrittzutaten.js`). Dazu kommt „pro“ oder „je“ bis vier Wörter hinter der Zahl („**2** Ananasriegel pro Teller“).
- „je“ direkt vor einer Zahl gilt nur für diese Zahl: In „Je **3 Scheiben** Chashu und **2** Eihälften“ ist die 2 offen. „je“ oder „pro“ mit Hauptwort gilt für den ganzen Rest des Satzes („Je Schale **3 Scheiben** Chashu und **2** Eihälften“, „je Korn **3–4** Stücke“); Seite, Sekunde, Minute, Stunde, Tag und Woche zählen nicht als Stück.
- „Je 0,25 TL Zucker und Salz“ verteilt eine Menge auf mehrere Zutaten des Teils. Sie müsste mitwachsen, bliebe hinter „je“ aber stehen: jede Zutat mit ihrer Menge nennen („**150 g** Sellerie, **150 g** Fenchel“).
- „n Portionen“ bleibt nur als Schwelle oder Bezug (ab, bei, für, bis, über, unter, höchstens, mindestens, „fasst“) und als Arbeitsgang („in zwei Portionen einrühren“). Was dabei herauskommt, wächst mit und braucht eine Klammer: „in **{4} Portionen** teilen“ (auch schneiden, formen, portionieren), „Ergibt ca. {10} Portionen“, „reicht für {4} Portionen“.
- `vorbereitung` der Zutaten rechnet nie um, `{…}` gilt dort nicht. Eine Zahl, die mitwachsen müsste („2 Stück, grob gewürfelt“, „für 3 l Kochwasser“), ist ein Hinweis (`zahl-vorbereitung`): weglassen oder je Stück angeben. Frei sind „1 Ei Größe M wiegt ca. 50 g“, „100 g ergeben …“, „je …“, „à …“, Schnitt („in 4 Stücken“), „ab 4 Portionen …“ und das Gewicht einer gezählten Zutat.
- Bruchteile wachsen mit der Menge mit und bleiben frei („die Hälfte der Fleischtomaten“). Ein Hinweis (`bruchteil`) kommt nur, wo der Bruch eine Stück- oder Tellerzahl ist: „Ein Drittel des Teigs eingießen“, „Je die Hälfte der Gemüsewürfel in die Teller geben“.
- Gerätegröße: Zahl mit ml oder l in Klammern direkt hinter einem Gefäßwort („Zwei-Drittel-Marke (4 l)“, „Gefrierbeutel (3 l)“) und Zusammensetzungen („0,5-l-Siphon“). Jede andere Gefäßangabe bekommt `{=…}`.
- Stückzahlen beim Teilen und Schneiden („in **6 Stücke** teilen“, „**6–8 Umdrehungen**“) werden gemeldet: Der Kochmodus lässt sie heute stehen, bei doppelter Menge wären sie falsch.
- Nicht gemeldet werden „ein“ und „eine“ (fast immer Artikel), „beide“, „halb“, „Hälfte“, „zweite“, „zweimal“ sowie „sieben“ und „acht“ ohne Hauptwort dahinter („Mehl sieben“).

### 8.2 `fertig` (Schritt)

Der Nebensatz nach „Fertig, wenn“: beginnt klein, kein Punkt, höchstens 90 Zeichen. `hinweis` behält Warnung, „dabei …“ und „nicht wegwerfen“. Pflicht an Ofen-Schritten mit `frei: true`; reine Wartezeiten haben keins.

Als reine Wartezeit gelten Ruhen, Kühlen, Ziehen, Marinieren, Quellen, Gehen, Einweichen, Gefrieren, Druck halten („auf Ring 2“) und abbauen sowie Aufkochen; dort warnt auch die Grundprüfung nicht. Garen, Backen, Braten, Schmoren, Rösten, Köcheln und Einkochen brauchen ein Zeichen, ebenso Ziehen auf einer Stufe oder ab 50 °C.

Steht ein Fertig-Zeichen ohne das Wort „Fertig“ im `hinweis` („Goldbraun und knusprig“, „Kern 70 °C“, „Bis die Sauce sämig ist“), meldet `fertig-im-hinweis` das nur als Hinweis. Geprüft wird der erste Satz.

- Gans, Anrichten: `"fertig": "die Brust im Kern 56 °C hat"`, dazu `"hinweis": "Fühler in die dickste Stelle der Brust, nicht an den Knochen."`
- Rote Bete, Salzkruste: `"fertig": "der Kern 92–95 °C hat (Fühler durch die Kruste)"`

Beginnt der Satz mit einem Hauptwort, den Artikel davorsetzen („die Blätter ganz weich sind“).

### 8.3 `geraet` (Schritt)

`{ "name": "ofen", "grad": 220, "art": "Ober-/Unterhitze" }`; `art` ist „Umluft“, „Ober-/Unterhitze“ oder „Grill“, `grad` eine ganze Zahl von 30 bis 300. Es steht am Vorheizen und an jedem Schritt, in dem etwas im Ofen ist.

- Gans, Gänsejus: „Ofen auf **220 °C** Ober-/Unterhitze vorheizen.“ mit `{ "name": "ofen", "grad": 220, "art": "Ober-/Unterhitze" }`, `timer: 15`, `frei: true`, `fertig` „der Ofen die Temperatur erreicht hat“
- Gans, Anrichten: „Den Ofen auf **250 °C** Grill stellen.“ mit `{ "name": "ofen", "grad": 250, "art": "Grill" }`, `waehrend` in der Ruhezeit von 15 Minuten

Regeln:
- `grad` steht im Satz oder im letzten Vorheiz-Schritt davor im selben Teil; bei einer Spanne („250–275 °C“) gilt jeder Wert darin.
- Vor dem ersten Garen im Ofen liegt im selben Teil ein Vorheizen: eigener Timer mit `frei: true` oder per `waehrend` in einer Wartezeit ab 10 Minuten. Heizt ein anderer Teil vor, gehört der Schritt umgezogen.
- Grenze: Das gilt auch, wenn der Teil davor den Ofen mit derselben Temperatur benutzt. Ob der Ofen dann noch läuft, ist aus dem Rezept nicht sicher zu erkennen: Teile lassen sich einzeln wählen und an verschiedenen Tagen kochen, und die Kochfolge ordnet sie um. Den Vorheizschritt stehen lassen und im `hinweis` sagen, dass es gleich weitergeht, wenn der Ofen noch läuft.
- Auskühlen im abgeschalteten Ofen oder bei geöffneter Ofentür belegt den Ofen weiter: `{ "name": "ofen", "grad": 0, "art": "aus" }`, kein Pflicht-`fertig`. Der Ofen ist dann für jede Temperatur gesperrt, bis der Teil heraus ist. „aus“ gilt nur für solche Schritte.
  - Käsekuchen: „Hitze abschalten und bei leicht geöffneter Ofentür ca. **60 Minuten** langsam auskühlen lassen.“
- `"geraet": null` heißt: geprüft, kein Ofen. Das ist die Abhilfe, wenn die Prüfung einen Satz falsch für einen Ofen-Schritt hält.

- Reines Tellerwärmen belegt den Ofen nicht: kein `geraet`, dafür der Ersatz im Satz („Tiefe Teller im Backofen bei **60 °C** Ober-/Unterhitze vorwärmen; ist der Ofen belegt, mit heißem Wasser.“). Danach heißt es „Ofen ausschalten, sobald er leer ist.“ Kommt Essen mit hinein, gilt das nicht.

Festlegungen, woran die Prüfung einen Ofen-Schritt ohne `geraet` erkennt:
- am Wort „Ofen“, „Backofen“, „Grill“, „grillen“, „Umluft“ oder „Ober-/Unterhitze“; „aus dem Ofen“ allein zählt nicht;
- an „backen“, „überbacken“, „rösten“, „gratinieren“, wenn nichts auf den Herd deutet (Stufe, Pfanne, Topf, je Seite, „je 7 Minuten … braten“, rühren, schwenken, darin, trocken, Fett);
- an „garen“, „braten“, „schmoren“, „stocken“ mit einem Timer ab 5 Minuten, wenn der Teil den Ofen schon benutzt und nichts auf den Herd deutet;
- nicht, wenn ein Schritt davor die Pfanne nennt und seither nichts in Form, Blech oder Ofen kam; läuft der Ofen schon, zählt „backen“ trotzdem;
- an der Ofentür, wenn etwas dabei auskühlt, ruht oder steht.
- Nennt das Rezept unter `geraete` einen Gasgrill oder Pizzaofen, zählen dort „Grill“, „grillen“, „backen“ und „rösten“ nicht. Geprüft wird nur `text`, nicht `hinweis`.

### 8.4 `ansatz` (Rezept)

Portionen, für die ein ganzer Ansatz reicht; nur bei unteilbarer Hauptzutat. Ganze Zahl, nicht kleiner als `portionen`. Darüber wird das ganze Rezept verdoppelt.

- Gans: `"portionen": 4, "ansatz": 6`: Eine Gans reicht bis 6 Portionen.
- Hühnerfrikassee: ein ganzes Maishähnchen für 2 Portionen; `ansatz` ist die Portionszahl, für die eines reicht (im Durchgang festlegen).

Ob ein Rezept `ansatz` braucht, erkennt die Prüfung nicht.

**`portionenBis` (Rezept):** So viele Portionen fasst der Schnellkochtopf, den das Rezept nennt, in einem Durchgang; nicht kleiner als `portionen`. Es begrenzt nichts: Der Regler geht weiter, die App nennt darüber die nötige Größe (Liter × Portionen ÷ `portionenBis`, aufgerundet auf 2,5 / 3 / 4,5 / 6 / 8 / 10 / 12 l; mit `ansatz` zählt die Menge in ganzen Ansätzen) und die Zahl der Durchgänge. Die Liter stehen am Gerät: „Schnellkochtopf (6 l)“; ohne Angabe gelten 6 l (Hinweis in `pruefen.mjs`), eine unlesbare ist eine Warnung. Pflicht (Warnung), sobald ein Schnellkochtopf unter `geraete` oder in einem Schritt steht. Gerechnet wird mit 6 l Inhalt (Fissler Vitaquick, höchstens zwei Drittel, also 4 l) und allem, was im Topf ist: Knochen, Fleisch, Gemüse, Flüssigkeit. Schäumt der Inhalt (Milch, Hülsenfrüchte), etwa die Hälfte, rund 3 l. Abgerundet auf ganze Portionen; ist der Topf schon mit der Grundmenge voll, ist `portionenBis` gleich `portionen`. Hinweise an den Schritten sagen dann nicht mehr „in zwei Durchgängen“, sondern nennen den Füllstand.

**`statt` (Zutat):** Name einer anderen Zutat desselben Teils, die diese ersetzt („Kalbsfond, dunkel“ mit `"statt": "Demi-Glace"`). Gekauft wird nur die genannte. Pflicht, wenn die `vorbereitung` „nur statt …“ sagt. Die Zutat bleibt an ihrem Platz in der Liste.

### 8.5 `kuerzel` (Teil)

Zwei Buchstaben für den Kreis ohne Foto, der erste groß, der zweite klein (Entwurf E3, gilt vor Abschnitt 15 des Verbesserungskonzepts). Pflicht bei Teilen ohne `bild`, eindeutig im Rezept.

- Ein Wort: die ersten zwei Buchstaben.
- Mehrere Wörter: die Anfangsbuchstaben der ersten zwei. „und“, „in“, „mit“ und andere Nebenwörter zählen nicht, ein Bindestrich trennt Wörter.
- Schon vergeben: Der zweite Buchstabe wird der nächste freie Konsonant des ersten Worts.

`node werkzeug/pruefen.mjs --kuerzel` trägt fehlende ein und ändert nie ein vorhandenes. Beispiele:

- Gans: Gans pökeln `"Gp"`, Gänsejus `"Gä"`, Confierte Keulen `"Ck"`, Brust und Anrichten `"Ba"`
- Rote Bete: Bete in Salzkruste `"Bs"`, Dillöl `"Di"`

### 8.6 Längen

Gezählt ohne `**` und ohne die Klammerzeichen.

| Feld | höchstens |
|---|---|
| `text` | 160 |
| `hinweis` | 90 |
| `fertig` | 90 |
| `dabei` | 40 |
| `vorab.hinweis` (Lagerzeile) | 60 |

Die Lagerzeile bleibt bei 60 Zeichen (Entscheidung zu Stufe 7a); gezählt wird `vorab.hinweis` ohne „Aufbewahren: Kühlschrank ·“. Zu lange Texte werden gekürzt: Gänsejus „abkühlen lassen, binnen 2 Std. kalt stellen“.

### 8.7 Teile und Zutaten

- **Abkühlen:** Endet ein Teil mit Lagerung „Kühlschrank“ heiß, nennt `vorab.hinweis` das Abkühlen („abkühlen“ oder „auskühlen“). Es zählt der letzte Schritt, der erhitzt oder kühlt; Passieren und Abschmecken danach ändern nichts.
- **Frisch Gebratenes:** Ein Teil mit `tage: 0`, der nicht der letzte ist, endet nicht mit Braten, Rösten, Schwenken, Grillen, Glasieren, Arrosieren oder Übergießen mit Butter. Handgriffe danach (Abtropfen, Salzen, Abschmecken, mit Knoblauch abreiben, Bestreuen, Beiseitestellen) zählen nicht als Ende. Nicht gemeldet wird, was danach abkühlen soll oder in einem Teil, der diesen per `braucht` voraussetzt (oder im letzten), noch erwärmt wird, weitergart oder ruht; erkannt am Namen des Teils, der Zutat oder des Gebratenen.
- **Eier in Teigen** stehen in Gramm: „Vollei“ 50 g mit `vorbereitung` „1 Ei Größe M wiegt ca. 50 g“, „Eigelb“ 18 g. Gemeldet werden gezählte Eier neben Mehl oder Semola; mit Bröseln im selben Teil ist es eine Panierstraße und bleibt frei. Frei bleibt auch das ganze Ei: pochiert, verloren, gekocht, als Spiegelei oder zum Bestreichen.
- **Gezähltes** (Einheit `null`) steht in ganzen oder halben Stück, sonst in Gramm.
- **Gleiche Ware, gleiche Einheit** über alle Rezepte, außer `daten/umrechnung.json` kennt den Weg. Mengen ohne Zahl und Prisen zählen nicht; g und kg gelten als gleich, ebenso ml, l, EL und TL.
- **Arbeitszeit:** `zeiten.arbeit` ist die Summe der `arbeit` der Teile; eine Abweichung ist ein Hinweis (`zeiten`).
- **Teilfarbe:** Blau #1F4E9C, Gelb #A87900, Orange #C05500, Petrol #177E7E, Lila #6B4FA3, Grau #6E7480, Schwarz #111111 (Entwurf E3). Der Ring hat mindestens 3:1 zu Weiß, die Schrift auf der Fläche 4,5:1; auf Gelb ist sie schwarz (#111111), sonst weiß. `node werkzeug/pruefen.mjs --farben` ersetzt das alte Gelb #F2C230 und das alte Orange #E07B2E und nennt unbekannte Werte.

`daten/umrechnung.json` nennt das Gewicht je Einheit und, wenn man etwas anderes kauft, die Ware:

```json
{ "Vollei": { "gramm": { "Stück": 50 }, "kauf": "Ei" }, "Zwiebeln": { "gramm": { "Stück": 80 } } }
```

### 8.8 Prüfen

```
node werkzeug/pruefen.mjs                       Fehler und Warnungen, je Zeile [Regel] Rezept, Teil/Schritt, Feld
node werkzeug/pruefen.mjs --hinweise            dazu, was nur zum Ansehen ist
node werkzeug/pruefen.mjs --zaehlen             dazu die Zahl je Regel und je Rezept
node werkzeug/pruefen.mjs --ids                 vergibt fehlende Schritt-IDs
node werkzeug/pruefen.mjs --kuerzel --farben    trägt fehlende Kürzel ein, ersetzt alte Teilfarben
node werkzeug/pruefen.mjs … --nur <datei,…>     alles davon nur für diese Rezepte
```

Hinweise sind `zahl-vorbereitung`, `bruchteil`, `brat-ende`, `eier-teig` und `zeiten`, dazu `fertig-im-hinweis` ohne das Wort „Fertig“: Sie bleiben ohne Folgen, weil erst der Blick ins Rezept entscheidet, ob etwas zu ändern ist. `--zaehlen` weist sie getrennt aus. Alles andere ist ein Fehler. `einheiten` vergleicht alle Rezepte und entfällt mit `--nur`.

Arbeiten mehrere zugleich im selben Ordner, vergibt jeder IDs mit `--ids --nur <datei>`: Der Lauf fasst nur dieses Rezept an und sperrt solange die Zählerdatei.

Die Regeln gelten immer: `zahl`, `zahl-vorbereitung`, `bruchteil`, `zahlwort`, `zahl-nicht-fett`, `klammer`, `portionen-zusatz`, `fertig-form`, `fertig-fehlt`, `fertig-im-hinweis`, `dabei-form`, `geraet-form`, `geraet-grad`, `geraet-fehlt`, `vorheizen`, `laenge`, `abkuehlen`, `brat-ende`, `eier-teig`, `gezaehlt-bruch`, `ansatz`, `portionen-bis`, `statt`, `kuerzel`, `farbkontrast`, `zeiten`, `einheiten`, `umrechnung`.
