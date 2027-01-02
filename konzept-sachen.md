# Konzept: Worum geht es gerade? („Sachen“ im Kochmodus)

Stand 02.01.2027. Entwurf B1 und BT1 von Sören abgenommen und nach Abschnitt 4b gebaut. Umgestellt: Eigelb-Raviolo, Rote Bete aus der Salzkruste, Glasierte Ananas.
Gremium: Küchenchef und Rezeptautor, Ergonomin, Softwarearchitekt (alle drei: derselbe Weg).

## 1. Anlass

Silvester 2026, Menü aus Roter Bete, Eigelb-Raviolo und Ananas. Die Vorbereitung lief gut, am Esstag ging der Überblick verloren. Nachgestellt mit der echten Kochfolge:

- Der Teil „Garen und Anrichten“ hat 17 Schritte. Darin liegen Jus, Püree, Pilze, Steinpilzbutter, Nudelwasser, Ravioli und Teller durcheinander.
- Alle 17 Karten tragen denselben Kopf, dasselbe Foto, und jeder Timer heißt „Garen und Anrichten“.
- Dreimal „Butter“ in 14 Minuten, ohne Wort dazu, wofür.

Das ist kein Einzelfall: Nach Namen sind rund 78 von 267 Teilen Sammelteile („Sauce und Anrichten“, „Korma und Reis“), etwa 790 von 2412 Schritten. Auch Rezepte mit einem einzigen Teil mischen (Carbonara: Guanciale, Ei-Creme, Pasta).

## 2. Ziel

Auf jeder Karte ist mit einem Blick aus einem Meter klar: **Was mache ich, und woran?**

Nicht Ziel: Pfannen und Töpfe benennen, die Rezepte in neue Teile zerlegen, ein Cockpit auf der Karte.

## 3. Die Sache

Eine **Sache** ist das, was gerade entsteht und später auf dem Teller liegt: Jus, Püree, Pilze, Ravioli. Nie ein Gefäß, nie eine Herdplatte.

- Ist die Sache ein Teil des Rezepts, heißt sie wie der Teil und trägt dessen Foto und Farbe.
- Hilfsdinge gehören zu ihrem Zweck: Nudelwasser und Steinpilzbutter zählen zu „Ravioli“.
- Allgemein gibt es nur „Teller“ (vorwärmen) und „Anrichten“ (ab dem ersten Stück auf dem Teller).
- Verbindet ein Schritt zwei Sachen, zählt die, die bearbeitet wird; die andere steht im Satz („Ravioli in der Steinpilzbutter …“ gehört zu Ravioli).
- Je Rezept wenige Sachen, in der Regel drei bis sechs. Zu viele sind neues Durcheinander.

Beispiel Eigelb-Raviolo am Esstag: Sellerie · Pilze · Ravioli · Jus · Püree · Teller · Anrichten.

## 4. Was die Karte zeigt

1. **Kopf:** groß die Sache (28 px, halbfett, mit Farbring und Foto des Teils), darunter klein „Eigelb-Raviolo“. Der Sammelname „Garen und Anrichten“ entfällt im Kochmodus.
2. **Wechsel:** Wechselt die Sache, sagt es die Karte an fester Stelle: „Jetzt: Jus“ und, wenn nötig, was mit dem Verlassenen geschieht („Püree bleibt auf Stufe 2“).
3. **Timer heißen nach der Sache,** mit Zusatz, wo nötig: „Nudelwasser 11:53“, „Pilze 3:07“.
4. **Zweck an der Zutat,** wenn dieselbe Ware im Gericht mehrfach vorkommt: „25 g Butter · für die Pilze“. Ebenso beim Bereitstellen, dort werden die drei Butterportionen getrennt hingestellt.
5. **Ablaufliste** (Knopf oben rechts): nach Sachen gruppiert.
6. Bei nur einer Sache bleibt alles wie heute.

Bewusst nicht in dieser Stufe: ein Überblick „Was steht wo“ mit Zuständen wie „steht warm“. Die App wüsste das nur aus Freitext und würde raten. Die Ergonomin wünscht eine stille Zeile für das, was ohne Timer auf der Platte steht; das wird im Entwurf geprüft.

## 4a. Foto der Sache (Sörens Idee, 02.01.2027)

Das Foto sagt schneller als jedes Wort, worum es geht. Jeder Teil hat schon ein eigenes Foto (`bilder/bausteine/<rezept>/…`); für Sachen ohne Teil (Anrichten) gilt das Foto des Gerichts. Drei Stufen, im Entwurf nebeneinander:

- **Kreis (W4–W8):** kleines rundes Foto mit Farbring neben dem Namen, wie heute, nur zeigt es die Sache statt des Gerichts. Kostet keinen Platz.
- **Band (W11, W12):** das Foto füllt den Kopf der Karte (ca. 230 px), der Name steht weiß darauf. Der Satz steht weiter auf ruhigem, hellem Grund. Beim Wechsel der Sache wechselt das ganze Kopfbild; das sieht man auch aus dem Augenwinkel. Empfehlung.
- **Ganze Karte (W13):** das Foto liegt abgedunkelt hinter allem, Schrift weiß. Am stärksten im Eindruck, aber der Satz steht dann auf einem Bild. Das widerspricht der Regel „nie ein Bild oder Glas unter Anweisungstext“ und liest sich am Herd (Dampf, Fett auf dem Glas, helle Küche) schlechter.

Offen beim Band: Es nimmt dem Satz etwa 60 px. Karten, die heute gerade so passen, bekämen öfter „Rest lesen“; das prüft die Maßprobe vor dem Bau. Am iPad ist der Platz da.

## 4b. Finale Fassung (Sören, 02.01.2027: „B1 & BT1“)

Gebaut wird das Band mit Verlauf: Entwurf B1 (iPhone), BT1 (iPad quer), BT3 (iPad hoch), Wechsel wie B7.

**Kopf der Kochkarte**
- Das Foto der Sache füllt den Kopf, bis an den oberen Rand. Darauf liegt ein dunkler Verlauf (oben leicht, unten kräftig), damit Weiß immer lesbar ist.
- Unten links im Band: der Name der Sache, weiß, 28 px halbfett (iPad 40 px). Darunter „<Gericht> · Schritt 24 von 41“, 17 px (iPad 20 px); diese Zeile öffnet wie bisher den Ablauf.
- Oben im Band: Kreuz links, Liste rechts, als runde dunkle Glasknöpfe (Schwebendes über einem Foto).
- iPad: rechts unten im Band „fertig gegen 20:15“ und „noch ca. …“.
- Höhe: iPhone 232 px einschließlich Statusleiste, iPad 190 px. Wird es eng, schrumpft das Band zuerst (iPhone bis 132 px), dann weicht das Foto ganz und der Kopf steht wie bisher ohne Bild; das regeln die Stufen der Kochkarte. Telefon quer und 200 % Zoom: kein Foto.
- Das Band gilt für alle Rezepte. Ohne Angabe einer Sache steht dort der Teil wie heute, mit seinem Foto; hat der Teil keines, das Foto des Gerichts.
- Pause: kein Foto, Kopf wie bisher. So ist „gerade nichts zu tun“ auf einen Blick anders. Gang-Karte („1. Gang servieren“): Foto des Gerichts.
- Andere Portionszahl: steht wie bisher in der Zeile unter dem Namen.

**Wechsel.** Wechselt die Sache, steht über dem Satz „Jetzt Jus“ mit dem Grund, wie heute beim Wechsel des Teils. Das Bild wechselt ohne Blende.

**Timer.** Ein Timer heißt nach dem neuen Feld `timername` des Schritts („Nudelwasser“), sonst nach der Sache, sonst nach dem Teil. Das gilt überall, wo ein Timer genannt wird (Fußzeile, Ablage, Pause, Meldungen, untere Zeile auf anderen Seiten).

**Zweck an der Zutat.** Hat die Zutat einen Zweck („für die Pilze“, „zum Anrichten“, Feld `vorbereitung`, beginnt mit für/zum/zur), steht er grau hinter dem Namen: „25 g Butter · für die Pilze“.

**Felder**
- `sache` am Schritt: ID eines Teils desselben Rezepts oder eines Eintrags in `sachen`.
- `sachen` am Rezept: `[{ id, name, bild? }]`. Ein Eintrag mit der ID eines Teils gibt diesem Teil im Kochmodus einen kurzen Namen („Jus“ statt „Pilz-Portwein-Jus“) und, wenn angegeben, ein anderes Foto.
- `timername` am Schritt mit Timer: höchstens 24 Zeichen.
- Fotos der Sachen: `bilder/bausteine/<rezept>/<sache>.jpg`, quer, mindestens 1200 px breit, im Stil der Rezeptfotos; Vorschaubild wie bei allen Fotos.

**Später, nicht in diesem Bau:** Ablauf-Blatt nach Sachen gruppiert (W9), stille Zeile für das, was ohne Timer auf dem Herd steht, Bereitstellen nach Sachen (W10).

## 5. Regeln für den Rezeptschnitt

1. **Eine Sache am Stück.** Was an einer Sache fertiggestellt wird, steht hintereinander. Unterbrochen wird nur durch eine echte Wartezeit.
2. **Jede Handlung ist ein Schritt.** „Jus erwärmen“, „Pilze auf einen Teller, Platte aus“ stehen nicht im Hinweis einer anderen Karte.
3. **Der Satz nennt sein Objekt.** Kein „darin“, „daraufsetzen“, „sie“ über Karten hinweg. Fachwörter nur mit dem Handgriff („mit der schäumenden Butter übergießen“).
4. **Was ohne Timer auf dem Herd steht, kommt wieder vor** oder wird erst begonnen, wenn es gebraucht wird (Püree).

## 6. Technik

- Neues Feld `sache` am Schritt: ID eines Teils oder eines Eintrags der neuen Rezeptliste `sachen: [{id, name}]`. Kein freies Wort am Schritt.
- Teile, Schritt-IDs, gespeicherter Stand und die eingefrorenen Dateien bleiben unberührt. Ohne Feld gilt der Teilname wie heute; ältere Fassungen ignorieren es.
- Code: Kopf, Wechselzeile, Timername, Ablaufblatt, Pause und „Danach“ lesen die Sache statt des Teils (eine Hilfsfunktion im Modell, etwa zehn Dateien).
- Der Zweck der Zutat steht schon im Rezept (`vorbereitung`: „für die Pilze“) und wird nur gezeigt.
- `pruefen.mjs`: Verweis muss existieren; in einem Teil haben alle Schritte eine Sache oder keiner; Sammelteil ohne Sache erst Warnung, später Fehler. `ablauf.mjs` gibt die Sache mit aus.

## 7. Verworfen

- **Teile neu zuschneiden** (jede Komponente mit Vortags- und Esstagsphase): bricht den gespeicherten Stand, greift in Plan, Menü und Einkauf ein und löst weder das Mischen beim Anrichten noch Rezepte mit einem Teil.
- **Nur eine Schreibregel** („Jus: …“ vor jedem Satz): Kopf, Timer und Liste blieben beim Sammelnamen, und der Vorsatz kostet Platz im Satz.
- **Sache aus dem Satz erraten:** Eine falsche Sache ist schlimmer als keine.

## 8. Reihenfolge

1. Entwurf auf der Zeichenfläche, Seite „Worum geht es“ (W1–W13, liegt vor), Abnahme durch Sören.
2. Code mit Rückfall bauen.
3. Die drei Silvester-Rezepte umstellen (Sachen eintragen, Schnitt nach Abschnitt 5), mit dem Koch gegenlesen und nachstellen.
4. Carbonara und Hühnerfrikassee als Gegenprobe.
5. Dann alle übrigen Sammelteile, je Rezept vom Koch gegengelesen.

## 9. Getrennt davon: die Zeit zwischen den Gängen

Die Nachstellung zeigt ein zweites Problem, das die Sache nicht löst: Um 19:00 wird der 1. Gang serviert, und in derselben Minute beginnen 17 Karten für den 2. Gang. Ein Essfenster je Gang und das Vorziehen von Wasser, Pilzen und Co. vor den 1. Gang gehören in die Menülogik (`endspurt.js`) und bekommen ein eigenes Konzept.

## 10. Offene Fragen an Sören

1. Foto der Sache als Kreis, als Band oder hinter der ganzen Karte (Abschnitt 4a)?

Entschieden: Es steht nur der Name da („Jus“), kein Etikett davor.
