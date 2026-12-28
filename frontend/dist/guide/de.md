# OpenDraw 2.0.0 · Illustriertes Handbuch

## Einstieg und Arbeitsbereich

<a id="guide-01"></a>

### Die erste Zeichnung

Windows 10/11 x64 mit Microsoft Edge WebView2 verwenden. Paket vollständig entpacken und `OpenDraw.exe` starten. Zuordnungen können Sie später einrichten. Für KI-Clients benötigen Sie die MCP-Ausgabe, für lokale Orbitale `OpenDraw-3D` und `OpenDraw-xTB`.

![① Struktur　② Alle Tools　③ Benennungsübersicht　④ Eigenschaften　⑤ Dokumentstil　⑥ ±](figs/de/overview.webp)

Öffnen Sie `aspirin.chemdoc` mit `Strg+O`. Drücken Sie `V` und doppelklicken Sie auf eine Bindung, um das Molekül auszuwählen. Vergleichen Sie in ③ den chinesischen und englischen Namen und prüfen Sie in ④ die Formel C₉H₈O₄. Speichern Sie mit `Strg+Shift+S` eine Übungskopie.

#### Einstieg nach Aufgabe

- [Pfeile und Bedingungen](#guide-17) → [Mehrstufige Syntheserouten](#guide-62) → [Zeitschriftenstile](#guide-22) → [Grafik exportieren](#guide-34)
- [Klammern, Orbitale und Formen](#guide-60) → [Farbe, Gruppen und Skalierung](#guide-61)
- [Beide Namen vergleichen](#guide-24) → [Datensätze und Felder](#guide-31) → [Strukturen austauschen](#guide-35)
- [Teilstruktursuche](#guide-43) → [Gerüst und R-Gruppen](#guide-45) → [Bilanz und Ausbeute](#guide-47)
- [NMR-Verschiebungen](#guide-49) → [Messen und exportieren](#guide-50) → [Isotopenmuster](#guide-52)
- [MCP-Client verbinden](#guide-39) → [Mehrere Namen berechnen](#guide-40)

- **Einstieg und Arbeitsbereich**　[Arbeitsbereich anpassen](#guide-89)
- **Import und lokale Bibliotheken**　[Struktur aus Bild extrahieren](#guide-75) · [Lokale Verbindungsbibliothek](#guide-76) · [Lokale Reaktionsbibliothek](#guide-99)
- **Strukturen zeichnen und bearbeiten**　[Polymer-Wiederholungseinheiten](#guide-79) · [Feinbearbeitung](#guide-91) · [Axiale, helikale und planare Chiralität](#guide-92) · [Polymerdesign](#guide-94)
- **Text, Layout und Stile**　[Eine Struktur auf dem Blatt neigen](#guide-55) · [Strukturen im Raster anordnen](#guide-56) · [Hilfslinien verwalten](#guide-78) · [Layoutvarianten](#guide-90) · [Grafikstil vereinheitlichen](#guide-93)
- **Chemische Nomenklatur**　[Lokanten und Gruppen](#guide-77)
- **Eigenschaften, Datensätze und Serien**　[Nach Verhältnis berechnen](#guide-64) · [Substituententabelle](#guide-65) · [Gerüste ausrichten und vergleichen](#guide-66) · [Verbindungsdaten](#guide-70) · [Kombinationen und Filter](#guide-80) · [Strukturunterschiede](#guide-95) · [Atomdaten](#guide-96) · [Verbindungsserien](#guide-97) · [Abbildungen und Tabellen einer Serie exportieren](#guide-98)
- **Reaktionen, Routen und Stöchiometrie**　[Reaktionsweg prüfen](#guide-67) · [Mehrstufige Ansätze](#guide-81) · [Verteilung und Routenvergleich](#guide-100)
- **NMR und Massenspektrometrie**　[Gemessene Spektren](#guide-71) · [Aufspaltung erster Ordnung](#guide-72) · [Spinsimulation](#guide-84) · [NMR-Spektren vergleichen](#guide-101)
- **Lösungseigenschaften und Photophysik**　[Dissoziation und Verteilung](#guide-73) · [Emission und Farbort](#guide-85) · [Lebensdauer-Fit](#guide-86) · [Relative Quantenausbeute](#guide-87) · [Stern–Volmer](#guide-88) · [pKₐ, log S und Isotopenfeinstruktur vorhersagen](#guide-102) · [Spektren zuordnen](#guide-103)
- **3D-Konformere und Computerchemie**　[3D-Konformere](#guide-74) · [Molekülorbitale](#guide-83) · [Gaussian und ORCA](#guide-104)
- **Export, Office und MCP**　[ZIP exportieren](#guide-68) · [Lokaler Verlauf](#guide-69) · [Nach Einlesen vergleichen](#guide-82) · [Kompatible Kopie speichern](#guide-105)

> [!TIP]
> Öffnen Sie die Anleitung über **Hilfe → Illustriertes Handbuch…**. Sie können den Text durchsuchen und Abbildungen per Klick vergrößern. Siehe auch [Registerkarten, Sprache und Darstellung](#guide-53) und [Software aktualisieren](#guide-54).

<a id="guide-02"></a>

### Anisol zeichnen

Erstellen Sie mit `Strg+N` eine Zeichnung. Zeichnen Sie zuerst die Bindung und setzen Sie an ihr freies Ende eine Methoxygruppe.

1. Zeigen Sie auf eine freie Stelle, drücken Sie `B` und klicken Sie, um Benzol zu platzieren. Prüfen Sie, ob der Sechsring drei alternierende Doppelbindungen hat.
2. Bewegen Sie den Zeiger wieder ins Freie und drücken Sie `1` für eine Einfachbindung. Klicken Sie rechts auf eine Ecke des Rings, um die Bindung nach außen zu verlängern.

![① B → 1　② Enter → OMe](figs/anisole.webp)

![COc1ccccc1](figs/anisole2.webp)
3. Zeigen Sie auf das **äußere Ende** und geben Sie `Enter` → `OMe` → `Enter` ein. Die Methylgruppe ist über Sauerstoff mit dem Ring verbunden. Wurde ein Ringatom zu OMe, machen Sie die Änderung mit `Strg+Z` rückgängig und wählen das freie Ende.
4. Drücken Sie `V` und doppelklicken Sie auf eine Ringbindung. Prüfen Sie rechts C₇H₈O. **Struktur → Abgekürzte Gruppen → Abkürzungen auflösen** zeigt die O–C-Bindung. `Strg+Z` stellt die Abkürzung wieder her.

> [!TIP]
> Erscheint nach `B` ein Br, stand der Zeiger auf einem Atom. Machen Sie den Schritt rückgängig und wechseln Sie zu einer freien Stelle.

#### Chinesischen Namen prüfen

Klicken Sie bei ausgewähltem Molekül mit der rechten Maustaste auf die freie Fläche im Rahmen und wählen Sie **Chinesischen Namen erzeugen**. Unter der Struktur steht **甲氧基苯** (Methoxybenzol), unter **Chemische Daten** steht `COc1ccccc1`.

<a id="guide-03"></a>

### Namen erzeugen

![① Chinesischen Namen erzeugen　② Englischen Namen erzeugen　③ Weitere Benennungsoptionen　④ Benennungsübersicht](figs/de/context.webp)

1. Drücken Sie `V` und doppelklicken Sie auf eine Bindung oder ziehen Sie einen Rahmen um die Struktur. Klicken Sie mit der rechten Maustaste **in die freie Fläche im Rahmen**. Auf einer Bindung öffnet sich das Bindungsmenü.
2. Wählen Sie ① **Chinesischen Namen erzeugen** / ② **Englischen Namen erzeugen**. Der Name erscheint unter der Struktur. Für beide Namen wählen Sie dieselbe Struktur erneut aus und führen den anderen Befehl aus.
3. Mit `Strg+K` vergleichen Sie beide Namen vor dem Einfügen. Ohne Auswahl wird die gesamte Zeichenfläche geprüft.

#### Einen speziellen Namen nachschlagen

- Wählen Sie genau eine vollständige geladene Komponente und dann ③ **Weitere Benennungsoptionen → Ionennamen anzeigen…**. Bei Komplexionen müssen alle am Zentrum gebundenen Liganden enthalten sein.
- Für unterstützte biochemische Strukturen wählen Sie **Weitere Benennungsoptionen → Biochemische Namen anzeigen…**, dann **Chinesischen Namen kopieren** / **Englischen Namen kopieren**. Wechseln Sie zum Einfügen in ④ das Benennungssystem. Siehe [Zucker, Peptide und Nukleoside](#guide-27) und [Fehlende Namen](#guide-28).

> [!TIP]
> Alle Befehle finden Sie auch unter **Struktur**. Fassen Sie bei Salzen Hauptkomponente und Gegenionen in einem Datensatz zusammen und prüfen Sie Ladungen und Verhältnis. Siehe [Salze und Gruppen](#guide-32).

<a id="guide-04"></a>

### Dateien und Registerkarten

![① Öffnen…　② Verlauf und Wiederherstellung　③ Importieren　④ Lokale Bibliothek　⑤ Exportieren…　⑥ Einstellungen…](figs/de/file.webp)

1. Drücken Sie `Strg+O` und wählen Sie bei gedrückter Strg-Taste `aspirin.chemdoc` und `figure-text.chemdoc`. Jede Datei öffnet sich in einem eigenen Tab.
2. Speichern Sie `figure-text` mit `Strg+Shift+S` als `route-practice.chemdoc`. Zeigen Sie auf den Tab, um den Pfad zu prüfen. `Strg+S` speichert nun in der neuen Datei.
3. Ändern Sie Text. Ein Punkt kennzeichnet Änderungen bis zum Speichern mit `Strg+S`. Wechseln Sie mit `Strg+Tab` vor und mit `Strg+Shift+Tab` zurück. Auswahl, Ansicht und Verlauf bleiben je Tab erhalten.

| Aufgabe | Vorgehen |
| --- | --- |
| Neu | `Strg+N` oder +. Bei aktivem Tabfokus mit ←/→ wechseln, mit Home/End zum ersten bzw. letzten Tab springen. Maximal 32 pro normalem Fenster. |
| Strg+Shift+L | Datei suchen. Ziehen Sie Tabs zum Sortieren. Siehe [Registerkarten, Sprache und Darstellung](#guide-53). |
| Datei → Zuletzt geöffnet | Acht Dateien. Offene Tabs behalten Änderungen. Nur Lesezugriff, daher fragt Strg+S ggf. nach dem Ziel. „Zuletzt geöffnete Dateien und frühere Leseberechtigungen löschen“ behält die Dateien auf dem Datenträger. |
| Dateien ablegen | Mehrere Dateien im normalen Fenster werden getrennt geöffnet. |
| Datei → Importieren → In Zeichenfläche importieren… | Zuerst Zieltab aktivieren. Der eingefügte Inhalt bleibt zum Verschieben ausgewählt. `Strg+Z` macht den Import rückgängig. |
| Tab schließen | ×, Mittelklick oder `Strg+W`. Bei Tabfokus auch Delete. Nach dem letzten Tab bleibt eine leere Zeichenfläche. |
| Datei → Beenden | Beim Beenden wird für jeden geänderten Tab gefragt. Bei Abbruch oder Speicherfehler bleibt das Fenster offen. |

`Strg+S` speichert nur den aktuellen Tab. Wählen Sie nach dem Öffnen von MOL, SDF oder SMILES beim ersten Speichern einen Pfad. Sichern Sie auch nach dem Export mit `Strg+E` die `.chemdoc` mit Strukturen, Stilen, Text, Pfeilen, Datensätzen und Importprüfungen.

Wurde die Datei auf dem Datenträger geändert oder gelöscht, wählen Sie **Als Kopie speichern**, vergeben einen neuen Namen und vergleichen die Fassungen. Die Quelldatei eines anderen Tabs ist geschützt.

<a id="guide-05"></a>

### Wiederherstellung und Standardprogramme

1. Wurde WebView2 unerwartet beendet, startet **Erneut versuchen** OpenDraw neu. Wählen Sie im normalen Zeichenfenster **Datei → Verlauf und Wiederherstellung → Ungespeicherte Zeichnungen retten…** oder klicken Sie im Starthinweis auf **Anzeigen…**.
2. Prüfen Sie Uhrzeit, Vorschau und Anzahl der Atome, Texte und Pfeile. **Ohne Speichern geschlossen** umfasst auch bewusst verworfene Zeichnungen. Bei **Evtl. in anderem Fenster geöffnet** prüfen Sie zuerst das ursprüngliche Fenster.
3. **Wiederherstellen** öffnet eine ungespeicherte Kopie in einer neuen Registerkarte. Prüfen Sie die letzten Änderungen und speichern Sie mit `Strg+Shift+S` unter neuem Namen. Bei Office-Objekten prüfen Sie zusätzlich den letzten Stand in Word oder PowerPoint.
4. Räumen Sie erst nach erfolgreicher Prüfung auf. **Löschen** entfernt eine Sicherung. **Andere Sicherungen löschen** zeigt die Anzahl und löscht nach Bestätigung alle unbenutzten Sicherungen.

Änderungen aktualisieren die lokale Sicherung. Nach etwa 10 weiteren Bearbeitungsminuten beginnt eine neue Kopie. Üblich sind 30 Tage, höchstens 20 Kopien insgesamt und 6 pro Dokumentsitzung. Aktive Kopien sind geschützt. Ein erfolgreicher Speichervorgang entfernt die zugehörige automatische Sicherung. Kurz vor einem Absturz können Änderungen fehlen. Bei einem Sicherungsfehler sofort eine neue Datei im nativen Format speichern und prüfen. Bei Platzmangel bleibt die vorige Sicherung ohne die letzten Änderungen erhalten.

#### Standard-Apps festlegen

![① Format　② Standard-Apps festlegen　③ Erneut prüfen](figs/de/files.webp)

Öffnen Sie **Datei → Einstellungen… → Standard-Apps für Dateien…**. Vorausgewählt ist `.chemdoc`. Zusätzlich verfügbar sind MOL (`.mol`), SDF (`.sdf`, `.sd`), SMILES (`.smi`, `.smiles`). Klicken Sie auf **Standard-Apps festlegen**. Öffnen sich die Windows-Einstellungen, wählen Sie dort OpenDraw. Prüfen Sie danach mit **Erneut prüfen** jede Zeile auf **Öffnet mit dieser App**.

Unter **OpenDraw fehlt in der Liste?** können Sie die App für alle registrieren. Das angemeldete Konto benötigt Administratorrechte und OpenDraw muss in einem geschützten lokalen Ordner liegen. Bestätigen Sie die Standard-App in Windows. Den Starthinweis können Sie schließen. Den Office-Doppelklick richten Sie separat ein, siehe [In Word und PowerPoint bearbeiten](#guide-37).

<a id="guide-53"></a>

### Registerkarten, Sprache und Darstellung

![Geöffnete Datei suchen](figs/de/switcher.webp)

![Sprache](figs/de/languages.webp)

#### Mehrere Zeichnungen bearbeiten

- `Strg+Shift+L` drücken und einen Teil des Dateinamens oder Pfads eingeben. Mit ↑ oder ↓ wählen, mit Enter öffnen oder mit Esc abbrechen. Ein Haken kennzeichnet die aktuelle Datei, ein Punkt ungespeicherte Änderungen.
- Registerkarten ziehen oder mit Fokus auf der Karte `Strg+Shift+←` oder `Strg+Shift+→` drücken. Bei Platzmangel in der Leiste scrollen. Mittelklick schließt die Karte.
- Strukturen im Menü **Datei** hinzufügen, wechseln und speichern — siehe [Dateien und Registerkarten](#guide-04).

#### Sprache

Unter **Ansicht → Sprache / Language…** eine Sprache anklicken. Menüs, Bereiche und das integrierte Handbuch wechseln gemeinsam. Die Auswahl bleibt gespeichert.

Verbindungsnamen sind weiter auf Chinesisch und Englisch verfügbar. Zeichnungstexte, Dateinamen, eigene Vorlagennamen und Datenfelder bleiben unverändert.

In `OpenDraw-Manual.html` wechseln Text, Bildunterschriften und Abbildungen über die Navigation. Alle Kapitel liegen in zehn Sprachen vor.

Beim ersten Start gilt die erste unterstützte Systemsprache, sonst Englisch. Eine manuelle Wahl hat Vorrang.

#### Einstellungen

`Strg+,` oder **Datei → Einstellungen…** öffnet Sprache, Atomkürzel und **Meine Abkürzungen**. Im eigenständigen Desktopfenster auch Standard-Apps und Doppelklick-Bearbeitung in Word / PPT festlegen.

Standard ist die helle Ansicht. **Dunkler Modus** hier oder unter **Ansicht** einschalten. Mit **Zeichenfläche weiß lassen** Farben auf Weiß prüfen. Kopie, Druck und Export behalten die Originalfarben.

<a id="guide-54"></a>

### Software aktualisieren

Im normalen Zeichenfenster **Hilfe → Softwareupdate…** aufrufen. Die aktuelle Version steht unter dem Titel.

![① Update-Modus　② Jetzt prüfen　③ Updates und Datenschutz](figs/de/updater.webp)

| ① Update-Modus | Verhalten |
| --- | --- |
| Nur manuell prüfen | Standard. ② prüft offizielle GitHub-Veröffentlichungen. Bei neuer Version **Update laden** wählen. |
| Automatisch prüfen und melden | Prüft im laufenden Programm einmal täglich. Nach der Meldung über den Download entscheiden. |
| Automatisch laden, beim Beenden installieren | Lädt die neue Version und prüft sie. Vor dem Beenden lässt sich die Installation hier abbrechen. |

1. Sobald das Update bereit ist, Zeichnungen speichern und andere OpenDraw-Fenster, eingebettete Office-Editoren und MCP-Server schließen.
2. Normal beenden. Nach der Installation erneut aus dem ursprünglichen Ordner starten und die Version prüfen.
3. Bei geänderten Dateien oder fehlendem signiertem Manifest **Releases** öffnen. Das vollständige Paket in einen anderen leeren Ordner entpacken. Originale und Zeichnungen behalten.

Netzwerkzugriffe siehe ③. Die Abfrage sendet keine Strukturen, Dateinamen oder lokalen Pfade. Automatisch installiert werden nur signierte Pakete derselben Ausgabe. Eine Sicherung bleibt erhalten.

<a id="guide-89"></a>

### Arbeitsbereich anpassen

![① Arbeitsbereich　② Werkzeugleiste　③ Befehl suchen　④ Zusätzliche Tastenkombination　⑤ Anwenden](figs/de/guide-workspace.webp)

1. **Ansicht → Arbeitsbereich → Arbeitsbereich anpassen…** öffnen. In ① Zeichnen, Synthese, Analyse oder Publikation wählen. Position des Eigenschaftenfensters sowie Mausrad und Mitteltaste festlegen.

2. ② zeigt die Werkzeugleiste. Unter ③ Befehle suchen und markieren, mit × entfernen. In ④ ein freies Kürzel wählen und auf ⑤ klicken. **Standard wiederherstellen** setzt die Auswahl zurück.

## Import und lokale Bibliotheken

<a id="guide-06"></a>

### Strukturen importieren

`Strg+O` öffnet eine Datei, **Datei → Importieren → In Zeichenfläche importieren…** fügt sie zur Zeichnung hinzu. Beides unterstützt `.chemdoc`, MOL, SDF / SD, SMI / SMILES, RXN, `.inchi` und `.txt` mit SMILES oder InChI. Siehe auch [Reaktions-SMILES und RXN-Dateien importieren](#guide-57) und [ChemDraw-Dateien öffnen und prüfen](#guide-58). Am Desktop gilt je Eingabedatei oder gespeichertem nativem Dokument eine Grenze von 64 MiB. Bei Kodierungsfehlern im Quellprogramm als UTF-8 oder UTF-16 mit BOM neu speichern. Original zum Abgleich aufheben.

![① SMILES / InChI　② Eingabehilfe　③ Importieren](figs/de/import.webp)

**Zwei Verbindungen auf einmal.** Auf einer leeren Seite `Strg+I` drücken oder **Datei → Importieren → SMILES oder InChI importieren…** wählen. Beide Zeilen einfügen und auf **Importieren** klicken.

```text
CCO EtOH-01
CC(=O)Oc1ccccc1C(=O)O ASA-01
```

Jede Zeile beginnt mit einer Strukturzeichenfolge. Optional folgen Leerzeichen und Datensatzname. `Shift+Enter` fügt eine Zeile ein, `Enter` bestätigt. `@`, `@@`, `/`, `\` kennzeichnen die Stereochemie. RDKit erzeugt die 2D-Koordinaten lokal. Die zweite Struktur ganz auswählen und rechts `ASA-01` sowie C₉H₈O₄ prüfen. Fehlerhafte Zeilen korrigieren und erneut senden. Lädt die Chemie-Engine noch, kurz warten.

**Standard-InChI.** Ethanol separat mit `InChI=1S/C2H6O/c1-2-3/h3H,2H2,1H3` testen. Ein Eintrag pro Zeile, höchstens 64 pro Durchgang und 32 768 Zeichen pro Zeile. Die Rekonstruktion und Prüfung erfolgt einzeln und offline. Bei einem Fehler wird nichts eingefügt. Die gemeldeten Zeilen korrigieren. Ein InChIKey reicht nicht aus. Normalisierung kann Darstellung und Protonenpositionen ändern.

**MOL und SDF.** V2000 und V3000 werden unterstützt. Eine MOL-Verbindungstabelle kann mehrere Ionen eines Salzes enthalten. SDF wird datensatzweise mit verfügbaren Namen und Feldern gelesen. Übersprungene Einträge fehlen auf der Zeichenfläche. **Details** zeigt für die ersten 8 die ursprüngliche Nummer, ggf. den Namen und den Grund. Ein fehlerhafter Einzeleintrag lässt die Zeichnung intakt.

Abfrageatome und -bindungen, Reaktionszuordnungen, komplexe S-Gruppen oder unbekannte Attribute können den MOL/SDF-Import verhindern. Eine Kopie mit konkreten 2D-Strukturen exportieren und Ladungen, explizite H, Isotope, Keile und Doppelbindungsgeometrie erhalten. Bilder lassen sich nicht als Struktur öffnen. ChemDraw `.cdx` und `.cdxml` lassen sich direkt öffnen, siehe [ChemDraw-Dateien öffnen und prüfen](#guide-58).

<a id="guide-07"></a>

### Import prüfen

![① Offen　② Auf Zeichenfläche lokalisieren　③ Als geprüft markieren](figs/de/check.webp)
![Strukturprüfung](figs/de/structure-check.webp)

1. Öffnen Sie **Struktur → Import prüfen…**. Die Zahl in Klammern zählt offene Einträge. Alternativ die markierte Struktur auswählen und rechts **Details** anklicken. [3D-Kopie](#guide-117)
2. Unter **Offen** Quelle und Hinweis lesen. **Auf Zeichenfläche lokalisieren** wählt die Struktur aus. Mit der Datei oder einer geprüften Zeichnung vergleichen und ggf. korrigieren.
3. Erneut öffnen und **Als geprüft markieren** oder rechts **Geprüft** anklicken. Zum Zurücksetzen **Alle → Erneut prüfen** wählen. Sichtbar sind nur die ersten 200 Einträge. **Alle als geprüft markieren** erfasst auch nicht angezeigte offene Einträge.

| Hinweis | Prüfen |
| --- | --- |
| N–H abgeleitet oder unklar | H-tragendes N, aromatische Bindungsordnungen und Tautomer. Die Summenformel legt die H-Position nicht fest. |
| 3D-Projektion | Keilrichtung und Doppelbindungsgeometrie prüfen. `Strg+Shift+K` ordnet 2D. Original für 3D behalten. |
| S-Gruppe unvollständig | Atome, Anschlüsse, Wiederholungseinheiten und Kürzel. Erneuter Export stellt Gruppen nicht wieder her. |
| Gemischte oder relative Gruppen | Erhalt prüfen. AND / OR erlaubt keinen eindeutigen absoluten Namen, gewöhnlichen SMILES oder Standard-InChI. Fehlen Gruppen in älteren Dateien, können Keile als absolut gelten. |

**Geprüft** ändert nur den Prüfstatus. H, Gruppen und Konfiguration werden weder korrigiert noch bestätigt.

Öffnen Sie **Struktur → Strukturprüfung** beim Zeichnen. Ein Klick wählt die betroffenen Objekte aus. Prüfen Sie zuerst Valenz und Wasserstoffzahl. Beurteilen Sie Überlappungen, Bindungslängen, Winkel und Keilrichtung am Bild. Die Bilanz verwendet gespeicherte Koeffizienten, sonst jeweils 1.

<a id="guide-08"></a>

### Struktur nach Namen suchen

![① Name　② PubChem fragen　③ Suchen und einfügen](figs/de/lookup.webp)

1. Öffnen Sie **Struktur nach Namen suchen…** mit `Strg+Shift+N`. Geben Sie bei ① einen chinesischen oder englischen Namen wie `2-(乙酰氧基)苯甲酸` ein. Prüfen Sie Vorschau und Summenformel und klicken Sie auf ③. Ein zuvor markierter Name wird übernommen. Prüfen Sie Keilbindungen und Doppelbindungen auf R/S und E/Z.
2. `aspirin` und `acetaminophen` funktionieren offline. Für unbekannte englische Namen oder CAS-Nummern wie `50-78-2` aktivieren Sie ②. Unter Daten stehen `PUBCHEM_COMPOUND_CID` und `PUBCHEM_IUPAC_NAME` des ersten PubChem-Treffers. Abbrechen beendet die Suche.
3. Die Eingabe wird zum Datensatznamen. Vergleichen Sie `3-cyanopyridine 1-oxide` und `pyridine-3-carbonitrile oxide`. Bei gleicher Summenformel sitzt O am Ring- bzw. Nitrilstickstoff. Prüfen Sie Stereochemie, Salz und Hydrat. `Strg+Z` macht das Einfügen rückgängig.
4. Wählen Sie nach Änderungen einen veralteten Datensatz. **Erneut suchen** aktualisiert CID und verfügbaren IUPAC-Namen. **Veraltete Daten löschen** entfernt alte Suchnamen und zugehörige Kennungen. Eigene Namen und andere Felder bleiben erhalten. Prüfen Sie eigene Namen und unklare Dateititel.
5. Beispiele für Peptide sind `Leu-D-Glu-L-aThr-D-Val-Leu` und `cyclo-(Ala-Gly-)`. In `ambo-Ala-Leu` liegt nur Alanin in beiden Konfigurationen vor. Das Verhältnis bleibt offen.

> [!WARNING]
> **Netzwerk.** Chinesische Namen bleiben lokal. Nur bei aktivem ② können unbekannte englische Namen und CAS-Nummern an PubChem gehen. Eine erneute Suche nach Struktur sendet den aktuellen SMILES-String. Lassen Sie ② bei vertraulichen Proben aus und vermeiden Sie die erneute Suche.

<a id="guide-57"></a>

### Reaktions-SMILES und RXN-Dateien importieren

Öffnen Sie `esterification.rsmi` mit Strg+O oder geben Sie mit Strg+I pro Zeile eine Reaktion ein. Verwenden Sie `Edukte>Reagenzien>Produkte` mit Punkten zwischen den Komponenten. Ohne Reagenzien genügt etwa `CCO>>CC=O`. Pfeil und Strukturen sind einzeln bearbeitbar.

Mehrere Schritte schreiben Sie in einer Zeile als `A>Reagenz>B>Reagenz>C`. Reaktionen in getrennten Zeilen werden verbunden, wenn eine das Produkt einer anderen verwendet. Beides wird als [Route](#guide-62) angeordnet.

![① Originalzuordnung　② Atompaare　③ Reaktions-SMILES kopieren](figs/de/rx-input.webp)

Unter Analyse → Reaktionsanalyse → Atome zuordnen sehen Sie in ① die ursprünglichen Nummern. Prüfen Sie die Paare in ② und kopieren Sie die Reaktion mit ③ in eine leere Zeichnung.

Pro Import sind 32 Reaktionen mit je 36 Komponenten möglich. Bei Zuordnungen gilt je Seite eine Grenze von 84 Atomen. Jede Nummer von 1 bis 999 darf je Seite einmal vorkommen. .chemdoc speichert die Originalzuordnung. Manuelle Fixierungen gelten nur für diese Sitzung.

**RXN-Dateien** Eine `.rxn`-Datei in V2000 oder V3000 öffnen, ablegen oder hinzufügen. Auch `$RXN`-Text lässt sich einfügen. Edukte, Produkte und Reagenzien über dem Pfeil prüfen. Höchstens 36 Komponenten und 2.048 Atome je Rolle. Doppelte Zuordnungsnummern, Werte über 999 und abweichende Elemente in der Quelle korrigieren. Reaktionszentrumsmarken entfallen.

MDL RDfile mit reinen Reaktionsdaten ist möglich. Siehe [Abschnitt 67](#guide-96).  Mit Strg+E und **RXN-Reaktionsdatei** einen vollständigen Schritt exportieren. Zur Wahl stehen Automatik, V2000 und V3000. Geänderte Rollen oder Paare über das [Zuordnungsfenster](#guide-48) exportieren. Für Texte, Mengen und Anordnung `.chemdoc` speichern.

<a id="guide-58"></a>

### ChemDraw-Dateien öffnen und prüfen

Öffnen Sie `aspirin.cdxml` mit Strg+O. Binäre `.cdx`-Dateien öffnen Sie genauso. Drücken Sie V und klicken Sie auf ①. Prüfen Sie ② rechts. Bei „Auto“ liegt der kurze Strich im Benzolring. Alternativ wählen Sie links, rechts oder für eine Carbonylgruppe mittig.

![① Doppelbindung im Ring　② Position der Doppelbindung](figs/de/cdxml.webp)

Strukturen, Keile, Texte, Pfeile, Farben, Klammern, Formen, Orbitale und Mehrzentrenbindungen sind bearbeitbar. Abkürzungen mit einem Anschluss und eigener Verbindungstabelle lassen sich entfalten. Seiten folgen untereinander. Ein Hinweis nennt, was vereinfacht oder weggelassen wurde, etwa Tabellen, Spektren und eingebettete Bilder. Vergleichen Sie mit dem Original.

Mit Strg+Shift+S als `.chemdoc` speichern und mit Strg+E nach [CDXML oder CDX](#guide-82) exportieren. Prüfen Sie die Atompaare jedes Schritts. Für die Zuordnungsnummern zusätzlich Reaktions-SMILES speichern.

Beim Teilexport als CDX oder CDXML werden implizite H-Atome an Schnittstellen neu berechnet. Isolierte Kürzel können ausgeschrieben werden. Für alle Bindungen und Originalbeschriftungen das ganze Molekül wählen.

In OpenDraw erneut öffnen. Prüfen Sie Doppelbindungsabstand, breite Enden beider Keilarten und Bedingungen am Pfeil. Eine Zeit ändern, ins andere Format exportieren und erneut prüfen. Bei Koordinaten außerhalb des CDX-Bereichs CDXML verwenden. Layout und Bindungen auch im Zielprogramm prüfen.

Für Solvatangaben vollständige SDF-Datensätze exportieren. Ein Kreuz auf dem Pfeil kennzeichnet ausbleibende Reaktionen. Bei widersprüchlicher Beschriftung das angegebene Atom in der Quelldatei prüfen.

<a id="guide-75"></a>

### Eingebettete Struktur laden oder Kohlenstoffgerüst nachzeichnen

![① Original / Vorschau　② Erkennungsschwelle　③ Elemente, Verknüpfung und Bindungsordnungen geprüft　④ Struktur einfügen](figs/de/image-carbon.webp)

1. Öffnen Sie `carbon-skeleton.png` über **Datei → Importieren → Struktur aus Bild extrahieren**. Vergleichen Sie Original und Vorschau bei ①. Ziehen Sie bei Bedarf einen Rahmen mit weißem Rand um eine Struktur und passen Sie ② an.
2. Prüfen Sie Sechsring und drei alternierende Doppelbindungen. Markieren Sie ③ und klicken Sie auf ④. Führen Sie **Strukturprüfung** aus und prüfen Sie C₆H₆.
3. Eingebettete Strukturen in PNG oder SVG haben Vorrang. Bei Strichzeichnungen werden manche Elementsymbole erkannt. In der Vorschau Atome oder Bindungen anklicken, um Element oder Bindungsordnung zu ändern. Auf eine Struktur mit weißem Hintergrund ohne Kreuzungen oder Stereobindungen zuschneiden.

> [!WARNING]
> Vergleichen Sie die erkannte Struktur mit der Vorlage. Achten Sie auf Keilbindungen, Heteroatome und Ladungen.

<a id="guide-76"></a>

### Lokale Verbindungsbibliothek

![① Zeichnung übernehmen　② SMARTS　③ Suchergebnisse　④ Struktur einfügen](figs/de/compound-library.webp)

1. Öffnen Sie `series.chemdoc` und heben Sie die Auswahl auf. Fügen Sie über **Datei → Lokale Bibliothek → Lokale Verbindungsbibliothek** mit ① alle sechs Strukturen hinzu. Auch lokale Dateien und Ordner sind möglich. Die Bibliothek fasst 5.000 Einträge.
2. Wählen Sie **Teilstruktur**, geben Sie bei ② `c1ccccc1` ein und suchen Sie. Prüfen Sie Ring und Substitutionsstellen bei ③, die Stereochemie separat. **Ähnliche Strukturen** sortiert nach Ähnlichkeit der Morgan-Fingerprints.
3. Mit ④ werden 2D-Koordinaten neu erzeugt. Der Index enthält Kennungen, Namen und Dateinamen. Behalten Sie die Originalzeichnungen. Beim Entfernen eines Eintrags bleibt die Quelldatei erhalten. Prüfen Sie übersprungene `.smi`-Zeilen mit nicht unterstützten Erweiterungen und unvollständige SDF-Einträge vor dem erneuten Import.

<a id="guide-99"></a>

### Lokale Reaktionsbibliothek

![① Reaktionsgleichung　② Strukturvorschau　③ In Bibliothek aufnehmen](figs/de/guide-catalog.webp)

1. `allocation.chemdoc` öffnen und **Datei → Lokale Bibliothek → Lokale Reaktionsbibliothek → Aus Zeichnung hinzufügen** wählen. Schritte in ① markieren und ② prüfen. Für Pfeiltexte vor der Übernahme **Pfeilbedingungen übernehmen** wählen. Mit ③ lokal speichern. Änderungen bleiben bis zur Aufnahme über ③ im Entwurf. Mit **Änderungen an dieser Reaktion verwerfen** verwerfen Sie die Änderungen an einem Eintrag, mit **Stapel verwerfen** den ganzen Stapel.

2. Nach Edukt, Reagenz oder Produkt suchen. Mit **Reaktion einfügen** wiederverwenden und mit **Komponenten speichern** Komponenten sichern. **Ergebnisse exportieren…** speichert alle Treffer als ZIP. Mit **Dateien importieren…** wiederherstellen.

## Strukturen zeichnen und bearbeiten

<a id="guide-09"></a>

### Werkzeuge und Elemente

**Alle Tools** unten links zeigt Gruppen und Kürzel. Dreieckschaltflächen merken sich das letzte Werkzeug. Rechts unten klicken, rechtsklicken oder etwa 0,4 s halten. Mit Tastaturfokus `↓` oder `Alt+Enter` drücken. Über der Zeichenfläche zeigt die Statusleiste die nächste Aktion. `F1` öffnet **Hilfe → Tastenkürzel und Bedienung**.

| Gruppe | Werkzeuge | Bedienung |
| --- | --- | --- |
| Auswahl | Auswählen / verschieben (Rechteck), Lasso, Radierer | `V` letzte Auswahlart, `E` löschen |
| Bindungen | Einfachbindung, Doppelbindung, Dreifachbindung, Ausgefüllter Keil, Schraffierter Keil | `1` · `2` · `3` · `W` · `H` |
| Weitere Bindungstypen | Koordinative Bindung, Schraffierte Bindung (parallel), Wellenlinie, Fette Bindung, Gestrichelte Bindung, Gekreuzte Doppelbindung | Zum Ändern auf eine Bindung klicken. |
| Ketten und Ringe | Kohlenstoffkette, Benzolring, Cyclohexan, Cyclopentan, Strukturvorlagen | `Z` · `B` · `6` · `5` |
| Weitere Ringe | Cyclopropan, Cyclobutan, Cycloheptan, Cyclooctan, [Sessel](#guide-10) | `4`, `7`, `8` nach Größe. Auf Bindung `V` Dreiring anfügen, `3` Dreifachbindung. |
| Atom | C, N, O, S, Cl · Weitere Elemente (F, Br, I, P, H, B, Periodensystem) | Freier Klick setzt, Atomklick ersetzt. Vom Atom ziehen für Einfachbindung. |
| Hinweise | Text, Positive Ladung, Negative Ladung, Radikal, Pfeil, Wasserstoffbrücke | `T` Text, `A` Reaktionspfeil |
| Grafik | Formen und Linien, Klammern, Freihand, Ringdarstellung, Orbitale, Chemische Symbole | [Klammern, Orbitale und Formen](#guide-60) |

![Weitere Elemente → Periodensystem](figs/de/table.webp)

<a id="guide-10"></a>

### Tastenkürzel am Mauszeiger

Außer bei Mehrfachbeschriftung gilt das Objekt unter dem Zeiger. Für Werkzeuge ins Leere zeigen. Eingabefelder dienen dem Text.

| Taste | Freie Stelle | Über einem Atom | Über einer Bindung |
| --- | --- | --- | --- |
| `1` `2` `3` | Einfach, doppelt, dreifach | Einfachbindung · Carbonyl oder Acetyl · Phenyl | Einfach, doppelt, dreifach |
| `4`–`8` | Ring nach Größe | `4` Ausgefüllter Keil, `5` Schraffierter Keil, `6` c-C₆H₁₁, `7` c-C₅H₉, `8` =CH₂ | Ring der Größe anellieren |
| `9` / `0` | Sessel, `9` links oben, `0` rechts oben | `9` zwei Methylgruppen oder Isopropyl, `0` Einfachbindung zum Ringschluss | Sessel an Einfachbindung anellieren |
| `A` | Reaktionspfeil | Phenyl | Benzol anellieren |
| `Z` | Kohlenstoffkette | Alkinyl | Cyclopentadien anellieren |
| `B` | Benzolring | Br | Fette Bindung |
| `H` | Schraffierter Keil | H | Schraffierter Keil · `Shift+H` Schraffierte Bindung (parallel) |
| `W` | Ausgefüllter Keil | N | Ausgefüllter Keil |
| `V` | Letzte Auswahlart | — | Dreiring anellieren |
| `D` `Y` | — | `D` → ²H | Gestrichelt · gewellt |
| `L` `C` `R` | — | Cl · C · R | Doppelbindung links, mittig, rechts |

Auf freier Fläche mit `9` **Cyclohexan-Sessel (links oben)** oder `0` **Cyclohexan-Sessel (rechts oben)** wählen und klicken. Für eine äquatoriale Einfachbindung ein Ring-C anklicken, für eine axiale entlang der Achse ziehen. Bei Benzol wechselt `Shift` die Doppelbindungen.

**Über einem Atom** · `Q X Shift+C Shift+N` → O, X, Cl, Na. `C N O S P F I K` → C, N, O, S, P, F, I, K. `M E` → Me, Et. `Shift` + `P A E O F B S` → Ph, Ac, CO₂Me, OMe, CF₃, B, Si. Die Kürzel orientieren sich an ChemDraw. Anpassung in [Eigene Abkürzungen und Tasten](#guide-63). Nach Austausch Ladung, Isotop und festgelegte H-Zahl prüfen.

#### Weitere Bindungstypen

![① Schraffierte Bindung (parallel)　② Wellenlinie (Konfiguration offen)　③ E/Z ?](figs/de/bonds.webp)

Zum Ändern auf die Bindungsmitte zeigen. Für eine neue Bindung Typ wählen und in die gewünschte Richtung ziehen.

<a id="guide-11"></a>

### Bindungen, Ketten und Ringe

**Bindung zeichnen.** Ins Freie klicken, um zu beginnen, auf ein Atom für die vorgeschlagene Richtung. Beim Ziehen rastet die Bindung nahe einem passenden Winkel ein, sonst in 15°-Schritten. `Alt` gibt den Winkel frei, `Shift` die Länge. Am Zielatom wird die Bindung erstellt oder geändert.

**Bindungsordnung.** Mehrfaches Klicken mit **Einfachbindung** entfernt zuerst Sonderstile und schaltet dann 1 → 2 → 3 → 1. Mit **Doppelbindung** mehrfach auf eine normale Doppelbindung klicken oder rechtsklicken und **Doppel­bindung → Auto / Mitte / Links / Rechts** wählen. Nur die parallele Linie verschiebt sich.

**Kohlenstoffkette.** Im Freien `Z` drücken, von dort oder einem Atom ziehen. Raster 15°, `Shift` kehrt das Zickzack um. Für Kurven `Strg` sofort oder unterwegs halten. Zurückziehen kürzt. Klick im Freien fügt 3 Bindungen hinzu, am Atom eine. `Alt`-Klick wiederholt die letzte Zahl neuer C-Atome im Tab.

C≡C–, –C≡C und =C= bleiben gerade. Zum Zielatom ziehen. Passen die Enden nicht, bleibt die Zeichnung erhalten. Atome und Beschriftungen durch Umkehren des Zickzacks oder Umleiten umgehen. Ziehen mit `Alt` gibt den Winkel frei.

**Anzahl der C-Atome vorgeben.** Halten Sie beim normalen Ziehen die Maustaste gedrückt und geben Sie `1` bis `200` ein. Korrigieren Sie mit `Backspace`. Bei `12` auf freier Fläche bedeutet C₁₂ zwölf C-Atome und elf Bindungen. Am vorhandenen Atom bedeutet +C₁₂ zwölf zusätzliche C-Atome. Lassen Sie zum Zeichnen los oder brechen Sie mit `Esc` ab. Beim freien Führen um Ecken ist keine Zahleneingabe möglich.

**Ringe.** Ring wählen, Vorschau und Status prüfen. Bei Überschneidung drehen oder Nachbarn verschieben.

| Ziel | Ergebnis |
| --- | --- |
| Freie Stelle | Einzeln setzen. Ziehen dreht, `Alt` löst das 15°-Raster. |
| Bindungsmitte | Klicken, um die Kante zu teilen, oder zu einer Seite ziehen. Vorschau prüfen und loslassen. |
| Normales C mit zwei Bindungen im gesättigten Ring | Ein gesättigter Ring teilt das C als Spirozentrum. |
| Heteroatom, Gruppenlabel oder Benzolwerkzeug an C mit ≥2 Nachbarn | Zusätzliche Verbindungsbindung. Benzol auf eine Benzolecke setzen ergibt Biphenyl. |

**Über eine Einfachbindung anfügen.** Wählen Sie einen Ring oder eine Vorlage. Klicken Sie bei gedrückter `Alt`-Taste auf ein Atom mit freier Valenz. So lässt sich etwa mit dem Cyclopentanwerkzeug ein Fünfring an eine Ecke von Cyclohexan anfügen, ohne ein Atom zu teilen. Für eine Anellierung ziehen Sie von der Bindung zur gewünschten Seite. Bleiben die Ringe getrennt, prüfen Sie die Verbindung vergrößert.

![① Von der Bindungsmitte nach außen ziehen　② Blaue Vorschau prüfen　③ Für Naphthalin loslassen](figs/drag-ring.webp)

<a id="guide-12"></a>

### Atombeschriftung und Kürzel

`V` drücken und Atom doppelklicken, darüber `Enter` oder `F2` drücken oder per Rechtsklick **Beschriftung ändern…** wählen. `Enter` bestätigt, `Esc` bricht ab. Ein leerer Eintrag stellt den Gerüstkohlenstoff wieder her. Maximal 200 Zeichen je Beschriftung.

Mit dem Auswahlwerkzeug zwei endständige C-Atome bei gedrückter Umschalttaste anklicken. Nur Atome wählen. `N` ersetzt beide durch Stickstoff, `Shift+O` durch OMe. Passt eine Bindung nicht, bleibt alles unverändert. `Strg+Z` nimmt beides zurück.

| Eingabe zum Kopieren | Verwendung |
| --- | --- |
| `13CH3`, `D`, `T` | Endständiges ¹³CH₃, Deuterium oder Tritium. |
| `NH3+`, `O-`, `Fe3+` | H-Zahl und Ladung festlegen. Nachbarbindungen prüfen. |
| `OMe`, `CO2Et`, `NHBoc`, `CH2OH`, `B(OH)2`, `PPh3` | Erkannte Gruppen wählen und **Struktur → Abgekürzte Gruppen → Abkürzungen auflösen** aufrufen. Lange Gruppen speichern, siehe [Eigene Abkürzungen und Tasten](#guide-63). |
| `R1`, `Ar` | Platzhalter. Undefinierte Gruppen verhindern Gesamtmasse und vollständige Elementaranalyse. |
| `[Ar]`, `[Ac]`, `[Pr]`, `[Ts]` | Klammern erzwingen ein Element. `Ac` ist Acetyl, `[Ac]` Actinium. |

Erweitert werden geeignete ausgewählte Stellen, ohne Auswahl die ganze Zeichnung. Platzhalter und Freitext liefern keine eindeutige Struktur.

Für eine bereits gezeichnete Boc-Gruppe klicken Sie mit der rechten Maustaste auf die verbindende Einfachbindung, wählen **Endgruppe erkennen…** und [prüfen die Vorschau](#guide-63).

> [!TIP]
> Für Abbildungsnummern und Bedingungen mit **Text** ins Freie klicken. Eine Atombeschriftung verändert die Strukturinterpretation.

<a id="guide-13"></a>

### Ladung, Isotope und Radikale

![① Element oder Beschriftung　② Weitere Atomeigenschaften　③ C-Symbol anzeigen](figs/de/atom.webp)

Ein Atom wählen, **Element/Text** bearbeiten und `Enter` drücken. Bei Bedarf **Ansicht → Eigenschaften** einschalten. **Weitere Atomeigenschaften** aufklappen.

| Eigenschaft | Vorgehen |
| --- | --- |
| Ladung | Direkt mit `−2 − 0 + +2`. Stufen von −8 bis +8 mit Ladungswerkzeugen oder am Atom mit `+` / `=`, `-`. |
| Isotop | Massenzahl 1–999 ist nur der Eingabebereich. Leer für natürliche Häufigkeit. |
| Radikal | 0, 1 oder 2 ungepaarte Elektronen. Werkzeugklick oder `.` am Atom schaltet 1 → 2 → 0. |
| H-Zahl | Leer für automatisch, `0` für kein H. Nach Änderung der Bindungsordnung prüfen. |
| Freie Elektronen­paare | 0–4 Paare wählen oder Werkzeug unter **Chemische Symbole** nutzen. Nur Darstellung, keine Valenzänderung. |
| C-Symbol anzeigen | Gilt für dieses C. Per Rechtsklick einblenden oder **C-Symbol ausblenden**. |

Zwei Radikalpunkte an einem Atom bedeuten zwei ungepaarte Elektronen, in MOL ein Triplett (`RAD=3`). Für freie Paare **Freie Elektronen­paare** verwenden. Ein Singulett (`RAD=1`) lässt sich so nicht darstellen. Spinmultiplizität des Moleküls separat prüfen, siehe [Solvate und Deklarationen](#guide-33).

Bei Teilauswahl erscheinen Atome und Bindungen getrennt. **Gemischt / Mehrere Werte** zeigt Unterschiede. Änderungen gelten für alle gelisteten Objekte. Für ganze Moleküle **Atome und Bindungen → Mehrfachbearbeitung…** und danach **Bearbeitung beenden** wählen. Einzelatome direkt unter **Atome und Bindungen** bearbeiten. Orange Rahmen melden Valenzprobleme. Element, Bindungsordnung, Ladung, H-Zahl und Anschlüsse prüfen.

<a id="guide-14"></a>

### Stereochemie und Koordination

![① Stereochemie und Linienart　② Doppelbindung　③ Bindung löschen](figs/de/bond.webp)

| Darstellung | Zeichnen und prüfen |
| --- | --- |
| Ausgefüllter Keil, Schraffierter Keil | Vom Stereozentrum nach außen ziehen. Das schmale Ende liegt am Start. Zum Umwandeln die Bindung nahe dem Zentrum anklicken. Erneutes Klicken oder Rechtsklick auf **Keil umkehren** kehrt sie um. |
| Wellenlinie (Konfiguration offen) | Für unbestimmte Konfiguration einer Einfachbindung. Parallele Striche, gestrichelte und fette Linien haben eigene Werkzeuge. Sie setzen die Ordnung auf eins. |
| Gekreuzte Doppelbindung (Geometrie offen) | Erneut klicken für die normale Doppelbindung. In manchen kleinen Ringen und konjugierten Makrocyclen erscheint sie normal. Typ und Hinweis rechts prüfen. |
| Koordinative Bindung | Vom Donor zum Akzeptor ziehen. Erneut klicken oder per Rechtsklick **Koordinative Bindung umkehren** wählen. Reaktionspfeile verbinden keine Atome. |

**Ansicht → Strukturanzeige → R/S und E/Z anzeigen** einschalten. Bei **Strukturvorlagen → Biomoleküle → L-Alanin** erscheint am chiralen Zentrum ein violettes S. RDKit ordnet zu. Fehlende Markierung schließt Stereoisomerie nicht aus.

**Konfiguration prüfen.** Bei einem impliziten H am Stereozentrum genügt ein Keil. Unklare Stellen zeigt die Strukturprüfung. Spiegeln der ganzen Struktur tauscht volle und schraffierte Keile und erhält die Konfiguration. Für das Enantiomer Zentren ändern und prüfen.

Keilanfang oder gruppiertes Zentrum wählen. Unter **Weitere Atomeigenschaften → Konfiguration** **Absolut / Gemisch (AND) / Relativ (OR)** festlegen. Über **Stereogruppe / Neue Gruppe** eine Gruppe im Molekül nutzen oder anlegen. Mehrfachauswahl, Rückgängig und Wiederholen sind möglich.

`&1` und `or1` bleiben ohne R/S sichtbar. Nummern beginnen je Molekül und Typ bei 1. R in `R &1` gilt nur für die Zeichnung. V2000-Chiralitätsflag 0 kann AND ergeben. Vor Sammelumstellung absolute Konfiguration prüfen. Gruppen in `.chemdoc`, V3000 oder CDXML sichern.

> [!TIP]
> Reaktionspfeile zählen nicht zur Summenformel. Prüfen Sie eine koordinative Bindung zwischen zwei isolierten Kohlenstoffatomen. War sie unbeabsichtigt, markieren Sie sie und wählen Sie **In Reaktionspfeil umwandeln**. Mit `Strg+Z` machen Sie dies rückgängig.

<a id="guide-15"></a>

### Vorlagen einsetzen und speichern

1. Links **Ketten und Ringe → Strukturvorlagen** öffnen. `NDI` suchen und **Naphthalindiimid (NDI)** anklicken oder mit `Enter` den ersten Treffer wählen. Chinesische und englische Namen sowie Kürzel wie `indole` und `THF` sind möglich. `Esc` im Suchfeld leert erst die Suche und schließt beim zweiten Mal.
2. Ins Freie klicken zum Platzieren, ziehen zum Drehen. `V` kehrt zur Auswahl zurück.
3. Auf Atom oder Bindung zeigen. Ein endständiges C kann mit dem C der Vorlage zusammenfallen. Sonst ist eine Einfachbindung möglich. Zum Anellieren von einer passenden Kante aus ziehen. Bei besetzter Stelle einen anderen Ansatzpunkt wählen oder die Vorlage separat ablegen. Ein `Alt`-Klick auf ein endständiges C-Atom erhält dieses und fügt die Vorlage über eine Einfachbindung an.
4. Der Stern oben rechts schaltet Favoriten um. **Zuletzt** speichert die letzten 12. Fokussierte Kategorien mit `←`, `→`, `Home` und `End` wechseln.

![① Vorlagen suchen　② Auswählen　③ Als Vorlage speichern](figs/de/templates.webp)

![① Vorlagenname　② Atom　③ Vorlage speichern](figs/de/saveTpl.webp)

#### Meine Vorlagen

1. Bindung doppelklicken für die ganze Struktur oder Fragment mit Lasso wählen. Nur markierte Atome und Bindungen dazwischen werden gespeichert, keine freien Texte oder Pfeile.
2. **Struktur → Als Vorlage speichern…** / **Strukturvorlagen → Als Vorlage speichern…**
3. Namen eingeben und in der Vorschau **das Anschlussatom anklicken**. Blauen Kreis prüfen, **Vorlage speichern** wählen. Abruf unter **Meine Vorlagen**. Am Vorschaubild löschen. Bei Bedarf sofort **Rückgängig** im Hinweis anklicken.

Lokal bis 200 Vorlagen, 80 Zeichen je Name, je 2.000 Atome und 4.000 Bindungen. Relative oder gemischte Stereogruppen, bestimmte Pt-Geometrien, Solvatangaben und Importhinweise können das Speichern sperren. **Struktur → Import prüfen…** prüfen und Original nativ sichern.

<a id="guide-16"></a>

### 100 integrierte Vorlagen

Die Bibliothek ist nach Kategorien geordnet. **Biphenyl** steht unter **Sonstige**, da seine Benzolringe durch eine Einfachbindung verbunden sind und keine Kante teilen.

| Vorlagenkategorie | Vorlage |
| --- | --- |
| Aromatische Heterocyclen (14) | Pyridin, Pyrimidin, Pyrazin, Pyridazin, 1,3,5-Triazin, Furan, Thiophen, Pyrrol, Imidazol, Pyrazol, Oxazol, Thiazol, 1,2,3-Triazol, Tetrazol |
| Gesättigte Heterocyclen (10) | Piperidin, Pyrrolidin, Morpholin, Piperazin, Tetrahydrofuran, Tetrahydropyran, 1,4-Dioxan, Oxiran, Azetidin, Tetrahydrothiophen |
| Kondensierte Ringe (26) | Naphthalin, Anthracen, Phenanthren, Pyren, Fluoren, Inden, Tetralin, Indol, Benzofuran, Benzothiophen, Benzimidazol, Benzothiazol, Chinolin, Isochinolin, Chinoxalin, Purin, Carbazol, Acridin, Phenothiazin, Phenoxazin, Dibenzofuran, Dibenzothiophen, Phenazin, 1,10-Phenanthrolin, Perylen, Triphenylen |
| Fluorophore / Farbstoffe (17) | Cumarin, 1,8-Naphthalimid, Naphthalindiimid (NDI), Perylendiimid (PDI), BODIPY, Fluorescein (Lacton), Fluorescein (Dianion), Rhodamin B (Lacton), Rhodamin B (Kation), Rhodamin B (Zwitterion), Cyanidin (Kation), Anthrachinon, Diketopyrrolopyrrol (DPP), Triphenylamin, Tetraphenylethen, Porphyrin, Benzothiadiazol (BTD) |
| Biomoleküle (25) | Glycin, L-Alanin, L-Phenylalanin, L-Cystein, L-Tyrosin, L-Tryptophan, L-Lysin, L-Prolin, L-Arginin, L-Asparagin, L-Asparaginsäure, L-Glutamin, L-Glutaminsäure, L-Histidin, L-Isoleucin, L-Leucin, L-Methionin, L-Serin, L-Threonin, L-Valin, Adenin, Guanin, Cytosin, Thymin, Uracil |
| Sonstige (8) | Adamantan, 18-Krone-6, Cyclopentadien, Norbornan, Decalin, Cyclohexen, 1,4-Cyclohexadien, Biphenyl |

<a id="guide-60"></a>

### Klammern, Orbitale und Formen

![① Wiederholeinheit　② Übergangszustand　③ Wasserstoffbrücke　④ Mehrzentrenbindung　⑤ Orbitale　⑥ Gefüllter Ring und Kreis](figs/objects.webp)

Öffnen Sie `objects.chemdoc` zum Ausprobieren. Diese Objekte ändern nur die Zeichnung, nicht die Summenformel, den Namen oder eine MOL-Datei. Die Werkzeuge stehen links in der Gruppe Grafik, Wasserstoffbrücken und andere Linien in der Gruppe Hinweise. Ein kleines Dreieck an einer Schaltfläche [öffnet](#guide-09) die übrigen Werkzeuge der Gruppe.

| Werkzeuge | Verwendung |
| --- | --- |
| Eckige Klammern, runde Klammern, geschweifte Klammern | Struktur wählen, über Objekt → Klammern setzen [ ]ₙ oder [ ]‡ setzen. Alternativ Struktur anklicken oder Bereich aufziehen. Doppelklick ändert den Index. Rechts Hochstellung, Stil oder nur eine Seite einstellen. |
| Wasserstoffbrücken, gestrichelte Verbindung | Von einem Atom zum anderen ziehen |
| Mehrzentrenbindung, koordinative Mehrzentrenbindung | Vom Metall zur Ringmitte oder zur Mitte einer Bindung ziehen. Die koordinative Bindung hat eine Pfeilspitze |
| Rechteck, abgerundetes Rechteck, Ellipse, Kreis | Ziehen. Mit Shift entsteht ein Quadrat oder Kreis, mit Alt wird von der Mitte aus gezeichnet |
| Gerade, gestrichelte Linie, fette Linie, Wellenlinie, Bogen | Vom Anfang zum Ende ziehen. Den Bogen an seiner Mitte biegen |
| Freihandkurve, Kurve mit Pfeilspitze, geschlossene Kurve | Mit gedrückter Maustaste zeichnen. Nahe Enden werden verbunden |
| p-Orbital, s-Orbital, Hybridorbital, einzelner Lappen, d-Orbital, d-Orbital (z²) | Auf ein Atom klicken oder ziehen, um die Richtung festzulegen. Schattierung und Phase rechts ändern |
| Freie Elektronenpaare, Einzelelektron | Am Atom anbringen. Die Markierung folgt dem Atom. Erneut klicken für weitere freie Paare. |
| Plus im Kreis, Minus im Kreis, Radikalkation, Radikalanion, δ⁺, δ⁻, Übergangszustand ‡, Kreuz † | Zum Platzieren klicken. Zeichen im Kreis sind nur Grafik. Die Ladung ändern Positive Ladung und Negative Ladung |
| Ring füllen, delokalisierter Ring (Kreis) | In den Ring klicken. Ein weiterer Klick entfernt sie wieder |

Die Größe einer ausgewählten Form ändern Sie an den Quadraten, die Richtung am runden Griff. Farbe, Füllung, Linienart und Linienbreite stellen Sie rechts ein.

> [!NOTE]
> **Einzelelektron** am Atom kennzeichnet ein Radikal und beeinflusst H-Zahl und MOL-Export. Im freien Bereich entsteht eine Grafik.

<a id="guide-63"></a>

### Eigene Abkürzungen und Tasten

![① Abkürzung und Seite　② Vorher und nachher　③ Als Abkürzung einklappen](figs/de/nick.webp)

`Strg+I` → `CC(C)(C)OC(=O)N[C@@H](CO)C(=O)OC`

**Vordefinierte Gruppe erkennen.** Klicken Sie bei einem Boc-geschützten Amin mit der rechten Maustaste auf die Einfachbindung zwischen Stickstoff und Carbonyl-C der Schutzgruppe. Wählen Sie **Endgruppe erkennen…**. Prüfen Sie in ① Boc, die Seite und die Zahl von 7 Atomen. Gibt es Treffer auf beiden Seiten, wählen Sie die gewünschte aus. Vergleichen Sie in ② die Verknüpfung und die Keile und klicken Sie auf ③. `Esc` bricht ab.

Erkannt werden endständige Gruppen mit einem Anschluss und 2 bis 200 Atomen. Die Zeichnung bleibt unverändert, wenn die Identität nicht geprüft werden kann oder Atomzuordnungen oder Mengenangaben verloren gingen. Beim Aufklappen kann sich die Anordnung ändern. Für die ursprünglichen Positionen drücken Sie sofort `Strg+Z`.

#### Meine Abkürzungen

1. Einen Substituenten mit genau einer Einfachbindung zum Molekülrest auswählen. **Struktur → Abgekürzte Gruppen → Als Abkürzung einklappen…** wählen und die angezeigte Zusammensetzung prüfen.
2. Geben Sie einen Namen wie `OTEG` ein. Speichern Sie ihn unter **Meine Abkürzungen**, um ihn in anderen Zeichnungen zu nutzen. Um die Auswahl zu ersetzen, aktivieren Sie zusätzlich das Einklappen der Auswahl und klicken Sie auf **OK**.
3. Formel, Masse und SMILES berücksichtigen die vollständige Gruppe. **Struktur → Abgekürzte Gruppen → Abkürzungen auflösen** stellt die Struktur wieder her. Die Zeichnung enthält die Definitionen auch für andere Rechner.

Unter **Struktur → Abgekürzte Gruppen → Meine Abkürzungen…** gespeicherte Kürzel anzeigen oder löschen. Bei einer einzeln gezeichneten Gruppe ein `R` an den Verknüpfungspunkt setzen und vor dem Abkürzen die ganze Gruppe auswählen.

Hilfe → Atom-Tastenkürzel anpassen listet die Buchstabentasten auf, die über einem Atom gelten. Klicken Sie auf „Taste hinzufügen“, drücken Sie `T`, geben Sie `OTBS` ein und speichern Sie. Danach setzt `T` über einem Atom diese Beschriftung. „Standard wiederherstellen“ macht alle Änderungen rückgängig. `A` und `Z` allein fügen Phenyl bzw. Ethinyl an. `Shift+A` steht für Ac, `Shift+Z` ist frei belegbar.

<a id="guide-79"></a>

### Polymer-Wiederholungseinheiten

![① Einheitslabel　② Vorschau　③ Kettenlänge　④ Kopie einfügen](figs/de/guide-repeat.webp)

1. Öffnen Sie `repeat-unit.chemdoc` und wählen Sie **Struktur → Serien- und Polymerdesign → Polymer-Wiederholungseinheiten**. Für eine neue Einheit markieren Sie die inneren Atome so, dass an jedem Ende eine Einfachbindung die Grenze schneidet.
2. Legen Sie bei ① Beschriftung und Verknüpfung fest. Wählen Sie bei ② **Erweiterte Kopie** und geben Sie bei ③ die Zahl 3 ein. Prüfen Sie C₈H₁₈O₃.
3. Mit ④ fügen Sie eine separat bearbeitbare Kette ein. Eine lineare Kopf-Schwanz-Einheit lässt sich 1- bis 128-mal wiederholen. Für Klammern und Beschriftung allein wechseln Sie zurück zur Einheitenvorschau.

<a id="guide-91"></a>

### Feinbearbeitung

![① Richtung festlegen　② Strukturvorschau　③ Anwenden](figs/de/guide-turn.webp)

`Strg+I` → `C[C@@H](O)C(=O)O`

1. Drücken Sie `V` und wählen Sie eine Bindung aus, etwa zwischen dem Stereozentrum und dem Carboxyl-C der Milchsäure. Alternativ wählen Sie mit `Shift` zwei Atome desselben Moleküls. Drücken Sie `Strg+R`, wählen Sie in ① **Richtung festlegen** und geben Sie 45° ein. Der Winkel zählt im Uhrzeigersinn von der Waagerechten nach rechts. Die gesamte Struktur dreht sich auf kürzestem Weg in eine parallele Lage. Prüfen Sie ② und klicken Sie auf ③.

**Bindungen parallel ausrichten.** Klicken Sie zuerst auf die Referenzbindung, dann mit `Shift` auf je eine Bindung der anderen Moleküle. Drücken Sie `Strg+R` und wählen Sie **Parallel zur ersten Bindung**. Für eine relative Drehung wählen Sie eine ganze Struktur und geben unter **Im Uhrzeigersinn drehen** den Winkel ein.

Zum Drehen oder Spiegeln um ein Atom wählen Sie es aus und verwenden **Objekt → Feinbearbeitung → Um Atom transformieren…**.

2. Mit Shift zwei Einfachbindungen zu Substituenten markieren und **Substituenten tauschen…** wählen. Bei verschiedenen Ansatzstellen ändert sich die Konnektivität. Am Ende einer geraden Alkylkette mit **Kettenlänge ändern…** die C-Zahl einstellen.

3. Unter **Sperren und isolieren** stehen **Auswahl sperren**, **Auswahl entsperren** und **Alle entsperren** bereit. Nach **Auswahl ausblenden** oder **Auswahl isolieren** mit **Alle Objekte zeigen** zur Gesamtansicht zurückkehren.  [Zwei Strukturen verbinden](#guide-119)

<a id="guide-119"></a>

### Zwei Strukturen verbinden

![① Methode　② Vorschau　③ Feste Struktur　④ Anwenden](figs/de/guide-join.webp)

1. Mit `6` zwei Sechsringe an freien Stellen zeichnen. `V` drücken, ein C-Atom im ersten Ring anklicken und mit `Shift` ein C-Atom im zweiten Ring hinzuwählen. Rechts **Strukturen verbinden…** öffnen.

2. Unter ① verbindet **Einfachbindung** beide Ringe. Mit **Atome vereinigen** entsteht die Spiroverbindung in ② mit einem gemeinsamen C-Atom. Die blaue Markierung erscheint nur in der Vorschau. Summenformel prüfen.

3. Die zuerst ausgewählte Struktur bleibt fest. Mit ③ die feste Seite wechseln und mit ④ anwenden. `Strg+Z` stellt beide Strukturen wieder her.

**Ringe anellieren.** In jedem Ring eine Einfachbindung auswählen. Für Naphthalin in zwei Benzolringen je eine Doppelbindung wählen. Das vermeidet eine zu hohe Valenz an den gemeinsamen C-Atomen.

Verbinden ändert die Konnektivität. Stereomarkierungen, Sperren und verknüpfte Datensätze können dies verhindern. Zum Verschieben siehe [Auswählen und drehen](#guide-120).

<a id="guide-92"></a>

### Axiale, helikale und planare Chiralität

![① Konfiguration　② Name　③ Anwenden](figs/de/guide-axis.webp)

1. Das folgende [6]Helicen mit Strg+I einlesen. **Struktur → Axiale, helikale und planare Chiralität** öffnen, unter ① P oder M wählen, ② prüfen und ③ anklicken.

```
c1ccc2c(c1)ccc1ccc3ccc4ccc5ccccc5c4c3c12
```

2. Nur bekannte Konfigurationen zuweisen. Auch für bestimmte Allene, rotationsgehinderte Biaryle und monosubstituierte [2.2]Paracyclophane. Mit **Ohne Angabe** entfernen. Als `.chemdoc` oder vollständigen SDF-Datensatz speichern.

<a id="guide-94"></a>

### Polymerdesign

![① Kettenstruktur　② Monomer　③ Block hinzufügen　④ Kopieren　⑤ Struktur einfügen](figs/de/guide-chains.webp)

1. **Struktur → Serien- und Polymerdesign → Polymerdesign** öffnen. Unter ① **Blockcopolymer** mit Cl und OH als Endgruppen wählen. In ② PS und danach PMMA einstellen, mit n und m beschriften.

2. Unter ③ Blöcke hinzufügen. Klammern, Endgruppen und Reihenfolge prüfen. Mit ④ Namen kopieren, mit ⑤ Wiederholungseinheiten einfügen. Für eine endliche Kette **Erweiterte Kopie** und ganzzahlige Längen wählen.

## Text, Layout und Stile

<a id="guide-18"></a>

### Text und Indizes

![2a (85%)](figs/de/text.webp)

![① Größe (pt)　② Zeilenabstand (×)　③ Drehung (°)　④ Formelsatz](figs/de/details.webp)

**Bearbeiten → Text suchen und ersetzen…** · `EtOH` → `MeOH`

Mit `Strg+H` ändern Sie Beschriftungen und Reaktionsbedingungen. Wählen Sie einen Pfeil aus, um dessen Bedingungen einzubeziehen. Jede Zeile zeigt die erste Änderung im Textfeld und die Anzahl der Treffer. Entfernen Sie das Häkchen bei Feldern, die unverändert bleiben sollen. Ein leerer Ersatz löscht die Treffer. `Strg+Z` macht alle Änderungen auf einmal rückgängig. Atombezeichnungen, erzeugte Namen und Moleküldatensätze bleiben erhalten.

**Text**. `T` drücken und ins Freie klicken. Ein Atomklick öffnet dessen Label. `Enter` fügt eine Zeile ein, `Strg+Enter` bestätigt, `Esc` verwirft. Doppelklick oder `Enter` bzw. `F2` über Text öffnet ihn erneut. Leer bestätigen löscht ihn. Manuell geänderte generierte Namen verlieren den Strukturbezug.

**Zeichenauswahl.** **B** (`Strg+B`), **I** (`Strg+I`), **x²**, **x₂** für fett, kursiv, hoch- und tiefgestellt. Schrift oder Farbe ändern, aus **Symbole** (α, β, λ, Φ, Å, ±, ×, →, ⇌, ≤, ≥) einfügen. Im Feld bleibt der Rohtext. Wenn Platz ist, erscheint eine Vorschau. Indizes danach auf der Zeichenfläche prüfen.

Rechts **Formelsatz** einschalten. Einige Indizes sind automatisch. `^` und `_` setzen hoch oder tief, mehrere Zeichen in geschweifte Klammern fassen.

| Eingabe | Ergebnis prüfen |
| --- | --- |
| `H2O`, `C6H5OH` | H₂O, C₆H₅OH |
| `SO4^{2-}`, `Fe^{3+}` | SO₄²⁻, Fe³⁺ |
| `λ_{em} = 520 nm` | Nur em tiefgestellt. |
| `10^{-3} mol L^{-1}` | 10⁻³ mol L⁻¹ |
| Element/Text · `R^a`, `BAr^F_4` | Automatisch · `R1`, `CO2Me`, `C1-6alkyl` |

Für Unterstriche in Probenkennungen Formatierung aus oder `\_` eingeben. Für Klartext nur Text markieren und per Rechtsklick **Text kopieren** wählen.

**Ganze Textfelder.** Mit `V` eines oder mehrere wählen. Größe (2–400 pt), Schrift, Farbe, Zeilenabstand (0,5–5×), Umbruchbreite (1–10.000 pt), Drehung (−360° bis 360°), fett, kursiv, links, mittig oder rechts einstellen. Leere Größe und Schrift folgen dem Stil. Farbe mit **Standard** zurücksetzen, Breite leeren für automatische Anpassung. Ein Feld hat rechts einen Breitenanfasser.

<a id="guide-19"></a>

### Auswählen und verschieben

| Ziel | Vorgehen |
| --- | --- |
| Zusammenhängende Struktur | `V` und Doppelklick auf Bindung oder Rechtsklick auf Atom oder Bindung und **Ganze Struktur wählen**. An einem Datensatzatom auch **Ganzen Datensatz wählen**. |
| Auswahl ändern | Im Freien Rahmen ziehen oder über das Dreieck zum Lasso wechseln. `Shift`+Klick nimmt ein Objekt hinzu oder entfernt es. Mit `Shift` einen weiteren Bereich aufziehen. `Esc` bricht das Lasso ab. |
| Text, Pfeile, Bindungen | Rechteck um das ganze Textfeld, Lasso um dessen Mitte. Beide Pfeilenden einschließen. Beide Atome schließen ihre Bindung ein. |
| Struktur bewegen | Ohne Auswahl Bindung ziehen. Sonst Inhalt, freien Innenbereich oder Rahmen ziehen. |
| Ein Atom bewegen | Auswahl aufheben, Atom ziehen. Ablegen auf einem nicht benachbarten Atom kann beide vereinigen. Zielhinweis beachten. Eigenschaftskonflikte verhindern das Vereinigen. |
| Verschieben und Kopieren | Pfeiltasten, `Shift` ×10. Mit `Strg` ziehen zum Kopieren, `Strg+D` für denselben Versatz. `Strg+Z` macht rückgängig, `Strg+Y` oder `Strg+Shift+Z` wiederholt. |

**Navigieren, ohne die Zeichnung zu verschieben.** Heben Sie die Auswahl auf und zeigen Sie auf ein Atom oder eine Bindung. Wechseln Sie mit den Pfeiltasten zwischen Atomen und Bindungen. Mit `Shift` bleiben Sie beim selben Objekttyp, mit `Shift+Alt` springen Sie zu einem Atom der Nachbarstruktur. Prüfen Sie die Markierung, bevor Sie ein Element oder eine Bindungsordnung eingeben. Beenden Sie mit `Esc` oder einer Mausbewegung.

**Löschen.** `Entf` oder `Rücktaste` löscht die Auswahl, ohne Auswahl das Objekt unter dem Zeiger. Ein Klick auf eine Bindung wählt beide Atome mit aus. Um nur die Bindung zu trennen, im Kontextmenü **Bindung löschen** wählen. Isolierte unbeschriftete C-Atome können entfallen. Zum Radieren mit `E` klicken oder ziehen.

`Esc` bricht Ziehen ab, hebt die Auswahl auf und kehrt zur Auswahl zurück. Werkzeugwechsel hebt die Auswahl ebenfalls auf. `Strg+A` wählt alles. Rechtsklick ins Freie zeigt **Einfügen** oder **Alles auswählen**, bei Auswahl **Zeitschriftenstil anwenden · Struktur bereinigen · Drehen und spiegeln · Ausrichten und verteilen · Als Vorlage speichern…**. Auf einer Bindung hat deren Menü Vorrang.

![① Auswahl mit Strg ziehen　② Strg+D wiederholt den Abstand](figs/drag-copy.webp)

<a id="guide-120"></a>

### Auswählen und um einen Punkt drehen

![① Auswahlmitte　② Carbonyl-C fixiert　③ 60° im Uhrzeigersinn](figs/drag-turn.webp)

1. `aspirin.chemdoc` öffnen, `V` drücken und eine Bindung doppelt anklicken. Mit `Alt` die Mitte in ① auf das untere Carbonyl-C ziehen. Bei gedrückter `Shift`-Taste entfällt das Einrasten.

2. Oder den Drehgriff und dann den Drehpunkt anklicken. Position ② prüfen. Griff wie in ③ auf 60° ziehen. `Alt` erlaubt freie Drehung, `Esc` bricht ab. Eine neue Auswahl setzt die Mitte zurück.

Alternativ **Struktur → Transformation und Perspektive → Drehpunkt festlegen** wählen und auf die Zeichenfläche klicken. Danach steht dort **Drehpunkt zurücksetzen**.

3. Eine Bindung wählen und mit `Strg+R` ein Ende fixieren. Nach dem Drehen eines ganzen Moleküls direkt ein weiteres wählen und `F4` drücken oder im selben Menü **Drehung wiederholen** wählen. Eigene Tastenkürzel haben Vorrang.

**Mehrfachauswahl.** `Shift` und Doppelklick fügt ein Molekül hinzu oder entfernt es. Mit `Tab` und `Shift+Tab` auf der Zeichenfläche wechseln. Ziehen im Zwischenraum verschiebt keine Struktur.

**Umriss.** Rahmen und Lasso markieren die Auswahl sofort. Zum Verschieben des Umrisses die Leertaste halten. `Esc` behält die alte Auswahl. Eine gehaltene Pfeiltaste ergibt einen Rückgängig-Schritt.

<a id="guide-20"></a>

### Ausrichten und bereinigen

#### Ausrichten und verteilen

1. Zwei Strukturen und einen Pfeil grob von links nach rechts anordnen. Außen genügend Platz lassen. Alle drei einrahmen oder mit `Shift` hinzuwählen. Bedingungen später ergänzen.
2. Mit **Struktur → Ausrichten und verteilen → Vertikal zentrieren** die Mittelpunkte auf eine Waagerechte bringen, dann **Horizontal verteilen**. Die äußeren Objekte bleiben fest, die inneren gleichen die Randabstände aus. Bei Überlappung die äußeren weiter auseinanderziehen.
3. Für Spalten **Horizontal zentrieren → Vertikal verteilen**. Links, rechts, oben und unten ausrichten geht auch rechts unter **Anordnen**. Ausrichten ab 2 Objekten, Verteilen ab 3. Teilmarkierte zusammenhängende Strukturen zählen als Ganzes.

#### Drehen und spiegeln · Struktur bereinigen

| Bedienung | Umfang und Wirkung |
| --- | --- |
| Runder Griff oben | 15°-Schritte, mit `Alt` frei. Winkel für ein einzelnes Textfeld rechts eingeben. |
| Exakt drehen · `Strg+R` | An einer Bindung oder zwei Atomen ausrichten. Siehe [Feinbearbeitung](#guide-91). |
| Quadrat unten rechts | Proportional skalieren, siehe [Farbe, Gruppen und Skalierung](#guide-61). |
| Struktur → Transformation und Perspektive → 90° nach rechts drehen / 90° nach links drehen | Auswahl, sonst gesamte Zeichnung um ihre Mitte |
| Struktur → Transformation und Perspektive → Horizontal spiegeln / Vertikal spiegeln | `Strg+Shift+H` / `Strg+Shift+V` · Auswahl, sonst gesamte Zeichnung |
| Struktur → Struktur bereinigen | `Strg+Shift+K` mit RDKit. Ein Atom erfasst die ganze Struktur, weitere Komponenten des Datensatzes können folgen. Ohne Auswahl alle. Bei drohendem Verlust oder Platzmangel wird mit Hinweis übersprungen. |
| Struktur → Anordnung und Stil → Bindungslängen vereinheitlichen | Skaliert den Median je Struktur auf den Dokumentwert, interne Verhältnisse bleiben. Dokumentstil kann lokale Stile und Schriftgrößen ersetzen. Bei lokaler Verzerrung zuerst bereinigen. |

![Adamantan und Fluorenon vor und nach der Neuanordnung](figs/cleanup.webp)

Verknüpfte Namen folgen der Struktur. Pfeile und eigene Texte bleiben stehen. Bei Platzmangel Nachbarn verschieben. `Strg+Z` macht rückgängig.

<a id="guide-21"></a>

### Ansicht und Eigenschaften

![Ansicht](figs/de/view.webp)

![① Datensatzname　② Drehen und spiegeln　③ Atome und Bindungen](figs/de/name.webp)

- `Strg+Mausrad` zoomt am Zeiger. Unter **Ansicht** vergrößern oder verkleinern (`Strg+=` / `Strg+-`). In der Statusleiste eine Vorgabe wählen oder 5 % bis 1600 % eingeben.
- `Strg+0` zeigt alles, `Strg+1` die Originalgröße, `Strg+2` die Auswahl. **Bereich vergrößern** (`Strg+3`) und Rahmen ziehen oder per Klick verdoppeln. `Esc` bricht ab, `Strg+4` zeigt die vorherige Ansicht.
- `Mausrad / Shift+Mausrad` scrollt vertikal bzw. horizontal. Mit Leertaste oder mittlerer Maustaste ziehen zum Verschieben.
- **Ansicht** · Atome einfärben, Endständiges CH₃ anzeigen, R/S und E/Z anzeigen, Atomnummern anzeigen, Raster, Eigenschaften. Den Rand zur Zeichenfläche hin ziehen. Doppelklick setzt die Breite zurück.
- Atomnummern zeigen die Reihenfolge, keine systematischen Lokanten. Raster, Nummern und violette Stereomarken fehlen im normalen Bildexport. Dauerhafte Hinweise als Text setzen. Ausrichtung und Reaktionen in [Einrasten und Reaktionen anordnen](#guide-59).

**Ergebnisse neben der Zeichnung.** Oben rechts im Analysefenster **Rechts andocken / Unten andocken** wählen. Trennlinie ziehen, Doppelklick setzt zurück. Ziehen zum Verschieben, Mausrad zum Zoomen, Doppelklick für die Gesamtansicht. Erneuter Klick löst das Fenster.

Angedockt wird ein Treffer vorübergehend markiert. Tabellenwerte bleiben erhalten, Zeichnen pausiert. Schließen stellt Ansicht und Auswahl wieder her. Die Andockposition bleibt für die nächste Analyse gespeichert.

<a id="guide-22"></a>

### Zeitschriftenstile

![① Zeitschriftenstile　② Stilvergleich　③ Ausgewählte Strukturen　④ Auf Dokument anwenden　⑤ Werte ändern](figs/de/style.webp)

Unter **Datei → Dokumentstil → Zeitschriftenstile…** dieselbe Struktur vergleichen. Von ACS 1996 zu Nature wechselt die Linienbreite von 0,6 auf 0,595 pt und die Atomschrift von 10 auf 6 pt. Quellen unter **Stildetails**. Die Tabelle zeigt Programmvorgaben. Vor Einreichung die Zeitschriftenvorgaben prüfen.

| Stil | Bindungslänge (pt) | Linienbreite (pt) | Atombeschriftung (pt) | Beschriftung (pt) |
| --- | --- | --- | --- | --- |
| ACS 1996 | 14.4 | 0.6 | 10 | 10 |
| RSC | 12.2 | 0.5 | 7 | 7 |
| Wiley-Standard | 12.6 | 0.6 | 9 | 9 |
| Wiley-VCH (Angewandte) | 17 | 0.75 | 12 | 12 |
| Nature | 10.8 | 0.595 | 6 | 6.5 |
| Science | 12 | 0,55 | 7 | 7 |
| Elsevier | 13 | 0,6 | 8 | 8 |
| Thieme (Synthesis/Synlett) | 10.12 | 0.567 | 6 | 6 |
| Präsentation / Poster | 28.8 | 1.2 | 20 | 20 |

<a id="guide-23"></a>

### Eigenen Stil speichern

![① Bindungslänge　② Speichern als　③ Stil speichern](figs/de/editor.webp)

**Ganze Zeichnung.** **Auf Dokument anwenden** skaliert Strukturen und Pfeile mit der Bindungslänge und vereinheitlicht lokale Stile und Schriftgrößen. Der Zoom passt sich an, daher kann die sichtbare Größe fast gleich bleiben. Ein gespeicherter Dokumentstil gilt anschließend auch für neue Zeichnungen. Ausgangswert ist ACS 1996.

**Auswahl.** Objekte markieren, rechts unter **Auswahlstil → Stil wechseln…** eine Vorgabe wählen, dann **Auf Auswahl anwenden**. Ein Atom genügt für die ganze Struktur. Markierte Texte und Pfeile sind enthalten. Oben steht der Dokumentstil. Lokale Werte unter **Auswahlstil → Alle Werte und Quellen** prüfen. Doppelklick wendet sofort an, daher zunächst die Bereichstaste nutzen.

**Eigene Werte.** **Datei → Dokumentstil → Stil bearbeiten…** gilt für das Dokument, **Auswahlstil → Werte ändern…** für die Auswahl. Bindungslänge, Strichstärke, Fett- oder Keilbreite, Beschriftungsrand und Schraffurabstand in pt oder cm angeben. Doppelbindungsabstand in Prozent der Bindungslänge, beide Schriftgrößen in pt. Schriften sind Arial, Helvetica, Times New Roman. Positive Werte und **Speichern als** eintragen, **Stil speichern** klicken. Zum Anwenden aus der Liste wählen. Über **Werte ändern…** aktualisieren oder mit **Stil löschen** entfernen.

<a id="guide-55"></a>

### Eine Struktur auf dem Blatt neigen

Öffnen Sie `perspective-before.chemdoc`. Drücken Sie V und doppelklicken Sie auf eine Bindung, um das ganze Molekül zu markieren. Ziehen Sie das Trapez ① oben rechts und beobachten Sie den Ring und den Winkel ②. Lassen Sie los. Der runde Griff dreht in der Ebene.

![① Perspektivgriff　② Neigungswinkel　③ Strukturperspektive](figs/de/perspective.webp)

Alternativ wählen Sie Struktur → Transformation und Perspektive → Strukturperspektive oder drücken Strg+Shift+D und ziehen innerhalb der Auswahl. Shift fixiert die Achse, Alt dient zur Feinsteuerung, Esc bricht ab. Auch die Pfeiltasten ändern die Neigung. Mit ③ können Sie erneut neigen. Deaktivieren Sie die tiefenabhängige Strichstärke oder wählen Sie „Frontansicht wiederherstellen“.

Vergleichen Sie `perspective-after.chemdoc`. Verknüpfungen und Keilrichtungen bleiben erhalten. Speichern Sie als .chemdoc zum Nachbearbeiten oder mit Strg+E als SVG für die Abbildung. MOL und SDF verwenden die Frontansicht.

Kreuzen sich innerhalb einer Struktur zwei Bindungen ohne gemeinsames Atom, kann bei genügend Platz und geeignetem Winkel eine Lücke in der hinteren Linie erscheinen. Sie bleibt im SVG transparent. Es entsteht kein Atom und Keile bleiben intakt.

<a id="guide-56"></a>

### Strukturen im Raster anordnen

Öffnen Sie `series.chemdoc`, drücken Sie Strg+A und wählen Sie Struktur → Anordnung und Stil → Strukturen im Raster anordnen. Stellen Sie Spaltenzahl und Abstand ein. Prüfen Sie die Maße. Bei Zeitschriftenstilen mit Spaltenbreiten können Sie eine oder zwei Spalten als Zielbreite wählen.

![① Spalten　② Abstand　③ Layout anwenden](figs/de/grid.webp)

Klicken Sie auf ③. Bindungslängen bleiben gleich. Die Bestandteile eines Datensatzes und erzeugte Namen wandern mit der Struktur. Strg+Z macht das Layout in einem Schritt rückgängig.

Markieren Sie mindestens zwei vollständige Einträge. Bei Pfeilen auf dem Blatt wählen Sie nur die Strukturen aus. Pfeile und freie Texte bleiben an ihrer Position. Ändern Sie bei Überlappungen den Abstand oder verschieben Sie die Beschriftung.

<a id="guide-61"></a>

### Farbe, Gruppen und Skalierung

![① Gruppieren　② Reihenfolge　③ Farbe　④ Klammern　⑤ Skalieren](figs/de/objmenu.webp)

Wählen Sie mindestens zwei Objekte. Halten Sie `Strg+Shift+Alt` gedrückt und drücken Sie L, C oder R für links, mittig oder rechts, T, M oder B für oben, Mitte oder unten. Ab drei Objekten verteilen H und V mit denselben Zusatztasten die Abstände horizontal oder vertikal gleichmäßig.

Wählen Sie Atome, Bindungen, Text oder Pfeile aus. Farbe und Hervorhebung stehen rechts und im Menü Objekt. Eine eigene Farbe hat Vorrang vor Ansicht → Strukturanzeige → Atome einfärben. Der durchgestrichene Kreis stellt den Standard wieder her.

Strg+G gruppiert die ausgewählten Objekte. Ein Klick wählt dann die ganze Gruppe, Alt+Klick ein einzelnes Objekt. Strg+Shift+G hebt die Gruppe auf. Gruppen betreffen nur Auswahl und Verschieben, nicht die [Datensätze](#guide-32). In den Vordergrund und In den Hintergrund ändern die Reihenfolge von Text, Pfeilen und Grafik.

Kreuzen sich Bindungen innerhalb einer Struktur, klicken Sie auf einen sichtbaren Abschnitt einer normalen Bindung. Wählen Sie im Menü „Objekt“ die Option „In den Vordergrund“ oder „In den Hintergrund“. „Standardreihenfolge“ setzt die Änderung zurück. Keilbindungen und Kreuzungen ohne Platz für eine Lücke sind ausgenommen.

Ziehen Sie am Quadrat unten rechts, um die Auswahl samt Text und Linien zu skalieren. Mit Shift bleiben Schriftgröße und Linienbreite gleich. Objekt → Skalieren nimmt einen Prozentwert an. Für Publikationen eignet sich ein [Zeitschriftenstil](#guide-22) besser.

<a id="guide-78"></a>

### Hilfslinien verwalten

![① Hilfslinie hinzufügen　② Position　③ Anwenden](figs/de/guide-guides.webp)

1. Schalten Sie **Ansicht → Lineale** ein. Ziehen Sie mit dem Auswahlwerkzeug eine Linie vom oberen oder linken Lineal. Öffnen Sie **Ansicht → Hilfslinien → Hilfslinien verwalten**.
2. Klicken Sie auf ① und setzen Sie bei ② zum Beispiel die vertikale Linie auf 3 cm und die horizontale auf 6,45 cm. Klicken Sie auf ③. Beim Ziehen rasten Kante oder Mitte der Struktur ein. Alt unterdrückt das Einrasten.
3. Markieren Sie ein oder mehrere Objekte. Wählen Sie **An Auswahlkanten hinzufügen** für die vier Kanten oder **An Auswahlmitte hinzufügen** für die Mitte.
4. Im Untermenü **Hilfslinien** stehen **Hilfslinien anzeigen** und **Hilfslinien sperren** zur Wahl. Entfernen Sie eine entsperrte Linie per Doppelklick oder ziehen Sie sie aufs Lineal. Mit **Hilfslinien löschen** entfernen Sie alle. Hilfslinien gelten pro Tab und werden weder gespeichert noch exportiert.

<a id="guide-90"></a>

### Layoutvarianten

![① Layoutvarianten　② Seitenkettenrichtung　③ Layout anwenden](figs/de/guide-layout.webp)

1. Ein ganzes Molekül auswählen und **Struktur → Anordnung und Stil → Layoutvarianten** öffnen. Seitenketten in ① und ② vergleichen, dann ③ anklicken. Für einen Teil der Kette nur diesen markieren und **Nur Auswahl bereinigen** verwenden.

2. Für ein festes NDI-Gerüst das Gerüst markieren und **Struktur mit fixierter Auswahl bereinigen** wählen. Für mehrere Änderungen unter **Objekt → Sperren und isolieren** die Befehle **Atompositionen fixieren**, **Bindungswinkel fixieren** oder **Ringsystem fixieren** nutzen. Beim Winkel werden auch die Nachbarn des Scheitelatoms fixiert. Mit **Alle Fixierungen lösen** aufheben.

<a id="guide-93"></a>

### Grafikstil vereinheitlichen

![① Spalten　② Spaltenbreite　③ Teilbildbeschriftung　④ Layout anwenden](figs/de/guide-plate.webp)

1. `series.chemdoc` öffnen und unter **Datei → Dokumentstil → Zeitschriftenstile…** etwa Science oder Elsevier wählen. Mit **Struktur → Anordnung und Stil → Grafikstil vereinheitlichen** bleibt das Layout erhalten.

2. Für ein neues Raster **Strukturen im Raster anordnen** wählen. Unter ① drei Spalten einstellen oder mit ② an die Spaltenbreite anpassen. Unter ③ a, b, c wählen, prüfen und ④ anklicken. Mit Strg+E Endbreite, Schriftgröße und Linienstärke prüfen.

## Chemische Nomenklatur

<a id="guide-24"></a>

### Beide Namen vergleichen

`rule-20.chemdoc` öffnen. Mit `Esc` Auswahl aufheben, dann `Strg+K`. Zunächst den Platinkomplex in der ersten Zeile prüfen. Darstellung siehe [Materialien und Komplexe](#guide-26).

![① Zu benennende Strukturen　② Nomenklatur　③ Namen, Formeln oder Gründe suchen　④ Auf Zeichenfläche zeigen　⑤ Einfügen　⑥ Chinesischen Namen einfügen / Englischen Namen einfügen　⑦ Tabelle kopieren](figs/de/workbench.webp)

1. In ① zwischen Auswahl und Zeichenfläche wechseln. In ② **Systematisch** wählen. In ③ `01` oder einen Namensteil eingeben. Zeile anklicken und Vorschau, chinesischen und englischen Namen, Summenformel und Hinweise prüfen.
2. Mit ⑤ den Namen in der gewünschten Sprache kopieren oder einfügen. Zum Bearbeiten schließt ④ **Auf Zeichenfläche lokalisieren** den Arbeitsbereich und wählt die Struktur.
3. Für Sammeleinfügen mit ⑥ Suche leeren. Für eine Liste ohne Zeichnungstext ⑦ nutzen. Siehe [Filtern und einfügen](#guide-25).

<a id="guide-25"></a>

### Filtern und einfügen

#### Filter prüfen

- **Unvollständig** listet Strukturen ohne chinesischen oder englischen Namen. Mit **Mit Hinweisen** Hinweise filtern. Suche nach Name, Formel, Nummer oder Meldung.
- Hinweise und TSV-Kopfzeilen folgen der Oberflächensprache. Details unter **Originalmeldung anzeigen**. Stoffnamen bleiben chinesisch und englisch.
- Bis 30 Zeilen je Seite. `↑` und `↓` wechseln die Zeile, `Home` und `End` springen zum ersten und letzten Treffer. **Stopp** hält die Berechnung an, **Neu benennen** startet erneut.

#### Einfügen · Tabelle kopieren · TSV exportieren…

1. Rechts gilt **Einfügen** für eine Zeile. Die Zählerschaltflächen unten fügen verfügbare Namen der Sprache im Filter ein oder aktualisieren sie, bis zu 300 gleichzeitig. `Strg+Z` nimmt den ganzen Vorgang zurück.
2. **Tabelle kopieren** zum Einfügen in Tabellen, **TSV exportieren…** für tabgetrennten Text. Beide erfassen seitenübergreifend **alle bearbeiteten Treffer**. Bei Abbruch fehlen noch nicht berechnete Zeilen.
3. Benennung, Regeln und Gründe prüfen. Masse und Nettoladung stehen getrennt. Siehe [Formel und Kennungen](#guide-29) und [Masse und Elementaranalyse](#guide-30).

#### Nach Strukturänderungen

Automatischen Namen für System, Sprache und Regeln anklicken. **Neu erzeugen** im Hinweis nutzen oder denselben Befehl erneut aufrufen. Manuelle Textänderung löst die Verknüpfung.

**Struktur → Weitere Benennungsoptionen → Letzte Benennung…** zeigt Gründe und lokalisiert direkte Ergebnisse. Anschlüsse, festgelegte H, Ladung, Konfiguration, **Import prüfen…** und Datensatz prüfen. Bei Grenzen Zeichnung behalten und Namen selbst prüfen.

<a id="guide-26"></a>

### Materialien und Komplexe

`rule-20.chemdoc` öffnen. Ladungen und koordinative Bindungen kennzeichnen die Liganden. Beide N und beide Cl⁻ zeigen auf Pt²⁺. Nettoladung 0. Die übliche Darstellung mit Pt–Cl-Einfachbindungen passt nicht zu dieser Regel.

![N → Pt²⁺ ← Cl⁻](figs/ptRight.webp)

![Pt–Cl ×](figs/ptWrong.webp)

| Struktur | Chinesischer Name | Englischer Name |
| --- | --- | --- |
| Pt-Komplex | 二氯·(4,4′-二叔丁基-2,2′-联吡啶-κ²N,N′)合铂(II) | dichlorido(4,4′-di-tert-butyl-2,2′-bipyridine-κ²N,N′)platinum(II) |
| Se-Ringsystem | 4,4-二甲基-4H-二硒吩并[3,2-b:2′,3′-d]硅杂环戊二烯 | 4,4-dimethyl-4H-diselenopheno[3,2-b:2′,3′-d]silole |
| Bisphosphonat | P,P′-(苯-1,4-叉基)二膦酸四甲酯 | tetramethyl P,P′-(1,4-phenylene)bis(phosphonate) |
| Dithiocarbamat | N,N-二乙基二硫代氨基甲酸乙酯 | ethyl N,N-diethylcarbamodithioate |

#### Umfang und Prüfung

Auch übliche offenkettige und cyclische Verbindungen werden benannt. Teils gelten beibehaltene Namen. Der englische Name ist nicht immer der bevorzugte IUPAC-Name.

| Bereich | Beispiele | Prüfen |
| --- | --- | --- |
| Optoelektronik | Anellierte und Spirogerüste, Se/Te-Ringe, Aldehyd-, Carboxy-, Cyano- und Sulfonsäuregruppen | Anellierung, Brückenköpfe, angegebene H, Oxidations- und Substitutionsstellen. |
| Organische Reagenzien | Diboron- und Bisphosphonsäuren, einige Ester, Dithiocarbamate, Xanthate, Thiurame und ausgewählte Organometalle | C–Metall erhalten. S/O-Folge prüfen. Keine Ableitung von Aggregaten oder Lösungsspezies. |
| Anorganik und Komplexe | Oxide, Oxosäuren, Salze, einige Halogenidkomplexe, substituierte Bipyridine, Phenanthrolin, Phosphine und Kronenether | Donor → Metall. Ladung, Koordinationszahl und Gegenionen im selben Datensatz prüfen. |

> [!TIP]
> `rule-22.chemdoc` zeigt vier Beispiele zur aktuellen Regel 22. Ru-Komplexion und Spiroverbindung nach Regel 21 in [Komplexe Beispiele](#guide-42).

<a id="guide-27"></a>

### Zucker, Peptide und Nukleoside

`rule-20-biochemical.chemdoc` öffnen, `Strg+K` drücken und **Nomenklatur → Biochemisch** wählen. Keile, Reihenfolge der Reste und Bindungsstellen zeilenweise prüfen.

![① Biochemisch　② Auswählen　③ Einfügen](figs/de/bio.webp)

| Struktur | Chinesischer Name | Englischer Name |
| --- | --- | --- |
| Modifiziertes Nukleosid | 2′-脱氧-2′-氟-5-碘-5′-O-甲基胞苷 | 2′-deoxy-2′-fluoro-5-iodo-5′-O-methylcytidine |
| Cyclisches Nukleotid | 腺苷-3′,5′-环磷酸 | adenosine 3′,5′-cyclic phosphate |
| Cyclisches Tripeptid | 环-(甘氨酰-丙氨酰-亮氨酰-) | cyclo(glycyl-L-alanyl-L-leucyl) |
| Geschützte Aminosäure | N-(苄氧羰基)-L-丙氨酸异丙酯 | propan-2-yl N-(benzyloxycarbonyl)-L-alaninate |

> [!NOTE]
> Im ersten Beispiel gehört 5 zur Base, 5′ zum Zucker. Im zweiten führen beide Phosphatesterbindungen zum selben Phosphoratom. Eine Struktur kann ihren systematischen und ihren biochemischen Namen behalten.

<a id="guide-28"></a>

### Fehlende Namen

#### Nur eine Sprache oder kein Name

Zuerst die Zeilenmeldung lesen und die ganze Struktur wählen. Undefinierte R-Gruppen, Valenz, offene Importprüfungen, fehlende Stereochemie und widersprüchliche Datensatzangaben prüfen.

#### Bei korrekter Zeichnung

- Zucker und biochemische Namen brauchen korrekte Konfiguration und Bindungen. Vorschau über **Struktur → Weitere Benennungsoptionen → Biochemische Namen anzeigen…**.
- Hauptkomponente, Gegenionen und Stöchiometrie prüfen. `CCN.Cl` kann Ethylaminhydrochlorid sein. `C.Cl` ergibt kein Hydrochlorid.
- Geometrie und Lösungsmittelverhältnis folgen nicht aus der Anordnung. Quelle prüfen und unter **Daten** angeben.

| Klasse | Beispiele | Prüfen |
| --- | --- | --- |
| Nukleoside und Nukleotide | 22 Basenformen einschließlich einzelner Halogen- und Methylderivate. Einige Desoxy-, Fluor-, O-Methyl- und Isopropylidenformen, Mono- bis Triphosphate, Bisphosphate und cyclische 2′,3′- oder 3′,5′-Phosphate. | Zuckerring vollständig stereochemisch festlegen. Polyphosphate als freie Säure oder vollständig deprotoniert. Nur eine passende Gegenionenart in korrekter Menge (Li⁺, Na⁺, K⁺, Mg²⁺, Ca²⁺). |
| Aminosäuren und Peptide | Ornithin, Citrullin, Homoserin, Homocystein, Selenocystein, Selenomethionin, Norvalin, Norleucin und einige Endschutzgruppen. Bis 16 Reste linear oder 12 im Kopf-Schwanz-Ring. | Konfiguration, Richtung der Peptidbindung und Schutzpositionen prüfen. Grenzen für Bindungen, Verzweigungen, Kombinationen und Atomzahl bleiben. |

#### Beiliegende Hinweise

Regel 22 ist in `docs/naming-144-r22.md` erläutert. `docs/naming-guide.md` · `docs/naming-144.md` beschreiben die Bedienung und acht Beispiele aus [Komplexe Beispiele](#guide-42) nach Regel 21. In `docs` behandeln `materials-r19.md`, `coordination-rule19.md`, `nucleosides-r19.md` Materialien, Komplexe und Nukleoside nach Regel 19. Übungen mit `structure-and-naming.chemdoc`, `rule-17.chemdoc`.

Vor Einreichung Kursivsatz von Stereodeskriptoren und Elementlokanten prüfen. Einige sind auf der Zeichenfläche formatiert. Nach Klartextkopie oder TSV-Export im Satzprogramm nachprüfen.

<a id="guide-42"></a>

### Komplexe Beispiele

`rule-21.chemdoc` öffnen, `Strg+K` → **Ganze Zeichenfläche** → **Systematisch** wählen. Zeile anklicken und rechts Struktur und beide Namen vergleichen.

![Ru²⁺ · κ²N,N′ · Se · P=S](figs/d-rule-21.webp)

Beide N jedes Liganden zeigen zu Ru²⁺, zusammen sechs koordinative Bindungen. Die Spirosysteme teilen nur ein C mit den Lokanten 3 und 9′. Biuret trägt zwei Carbonyle innen und unterschiedliche Arylgruppen außen.

| Chinesischer Name | Englischer Name |
| --- | --- |
| 三(4,4′-二苯基-2,2′-联吡啶-κ²N,N′)合钌(II)离子 | tris(4,4′-diphenyl-2,2′-bipyridine-κ²N,N′)ruthenium(II) |
| 螺[2-苯并呋喃-3,9′-硒杂蒽]-1-酮 | spiro[2-benzofuran-3,9′-selenoxanthen]-1-one |
| 1-(4-氟苯基)-5-(4-甲氧基苯基)缩二脲 | 1-(4-fluorophenyl)-5-(4-methoxyphenyl)biuret |
| 2-苯氧基-1,3,2-二氧磷杂环己烷 2-硫化物 | 2-phenoxy-1,3,2-dioxaphosphorinane 2-sulfide |
| 2′-O-乙基腺苷 | 2′-O-ethyladenosine |
| N⁴-苄基-2′-脱氧胞苷-3′,5′-环磷酸 | N⁴-benzyl-2′-deoxycytidine 3′,5′-cyclic phosphate |
| 甘氨酰-4-(三氟甲基)-L-苯丙氨酸 | glycyl-4-(trifluoromethyl)-L-phenylalanine |
| 1,2-二(辛酰基)-sn-甘油-3-磷酰胆碱 | 1,2-dioctanoyl-sn-glycero-3-phosphocholine |

#### Biochemisch

In `rule-21-biochemical.chemdoc` zu **Biochemisch** wechseln. Oben modifiziertes Nukleosid, cyclisches Phosphat und Dipeptid vergleichen. Unten das Phosphocholin wählen. Glycerinkeil und Ladungen an Phosphat und quartärem N erhalten.

> [!TIP]
> `docs/naming-144.md` enthält alle acht Namen auf Chinesisch und Englisch.

<a id="guide-77"></a>

### Lokanten und Gruppen

![① Lokanten und Gruppen　② Struktur　③ Stammverbindung](figs/de/guide-locants.webp)

1. Öffnen Sie `aspirin.chemdoc`, drücken Sie `Strg+K`, wählen Sie das Ergebnis und klicken Sie auf ①.
2. Suchen Sie in ② die Position 1 mit der Carboxygruppe und die benachbarte Position 2. Zeigen Sie in ③ auf die Acetyloxygruppe und verfolgen Sie die markierten Bindungen.
3. Ein Klick fixiert die Markierung, ein weiterer löst sie. Die Zuordnungen stehen bei bekannter Atomposition zur Verfügung und bleiben außerhalb der Zeichnung.
4. Zeigen Sie mit dem Auswahlwerkzeug auf einen erzeugten Namen oder ein Atom. Doppelklicken Sie auf den Namen und markieren Sie einen Teil, um die Atome hervorzuheben. Neue Namen können Sie über die Statusleiste kopieren.

## Eigenschaften, Datensätze und Serien

<a id="guide-29"></a>

### Formel und Kennungen

![① Chemische Daten　② Summenformel　③ HRMS　④ Schätzwerte (RDKit)](figs/de/chem.webp)
![Moleküleigenschaften in Echtzeit](figs/de/live-props.webp)

`aspirin.chemdoc` öffnen, `V` drücken und eine Bindung doppelklicken. Rechts unter **Chemische Daten** prüfen — C₉H₈O₄ · Relative Molekülmasse 180.16 · Exakte Masse 180.0423 Da (Kopierwert 180.042259 Da) · Ungesättigtheitsgrad 6. Die relative Molekülmasse ist dimensionslos. Formel über das Symbol daneben kopieren.

#### Zusammensetzung

Die relative Molekülmasse nutzt mittlere Atomgewichte. Für die exakte Masse gilt an unmarkierten Positionen das häufigste natürliche Isotop. Ohne Markierungen ist dies die monoisotopische Masse. Explizite Isotope gelten in beiden Rechnungen.

Der Ungesättigtheitsgrad gilt für eine neutrale Einzelstruktur. Höherwertiges P oder S sowie Radikale separat prüfen. Undefinierte Gruppen können die Zusammensetzung verkürzen. Bei fehlender Nuklidmasse entfallen beide Massen, HRMS und Elementaranalyse.

#### Kennungen

Wählen Sie eine Struktur und kopieren Sie SMILES, InChIKey oder InChI. Ein Klick klappt lange InChI auf. Bei mehreren unabhängigen Strukturen wählen Sie zuerst die gewünschte aus.

#### Schätzwerte (RDKit)

cLogP, topologische polare Oberfläche (TPSA, Å²), H-Brückendonoren und -akzeptoren und drehbare Bindungen vergleichen. Messwerte separat erfassen.

Wählen Sie **Analyse → Moleküleigenschaften in Echtzeit**. In `series.chemdoc` bei der ersten Struktur auf **Als Referenz fixieren** klicken. Mit dem Pfeil zur zweiten wechseln und Molmasse und TPSA vergleichen. Beim Zeichnen ändern sich nur die aktuellen Werte. Ein Dokumentwechsel löst die Referenz.

> [!TIP]
> Bei Pfeilen, Texten oder Formen sehen Sie Objektdetails. Wählen Sie zum Kopieren der Summenformel das ganze Molekül aus.

<a id="guide-30"></a>

### Masse und Elementaranalyse

#### Berichtsvorlage für Ionen kopieren

1. Eine ganze Struktur wählen. Rechts **Chemische Daten → HRMS (ber. m/z)** öffnen.
2. Beobachteten Ionentyp wählen. Acetylsalicylsäure hat die exakte Masse 180.0423 Da. Berechnete *m/z* der Ionen sind `[M + H]⁺` 181.0495, `[M − H]⁻` 179.0350. Die Neutralmasse darf das Ionen-*m/z* nicht ersetzen.
3. Passende Zeile in den Bericht kopieren. Ionisierung, Addukt und Ladung prüfen. Messwert in die Lücke eintragen.

Gängige ESI-Rechnungen berücksichtigen die Elektronenmasse. Na⁺-, K⁺- und NH₄⁺-Addukte sind Kandidaten. In Gemischen Zielion oder Molekül einzeln wählen.

**Isotopencluster.** Bei Pt oder mehreren Cl bzw. Br kann der höchste Peak vom monoisotopischen abweichen. Erst Abstände und relative Intensitäten, dann das zugehörige *m/z* prüfen. Der Basispeak ist der stärkste im Gesamtspektrum und identifiziert das Zielion nicht allein.

#### Elementaranalyse (ber.)

Wählen Sie Aspirin und öffnen Sie **Elementaranalyse (ber.)**. Erwartet werden C 60,00 %, H 4,48 % und O 35,52 %. Kopieren Sie die Vorlage und tragen Sie die Messwerte ein. Prüfen Sie bei Salzen und Solvaten das [Mengenverhältnis](#guide-64).

> [!NOTE]
> Strukturen und Datenfelder werden getrennt gespeichert. Nach Änderungen eigene Elementaranalysen, Charge und Identitätsfelder prüfen.

<a id="guide-31"></a>

### Datensätze und Felder

![① Daten　② Feldname　③ Feldwert　④ Fertig](figs/de/viewdata.webp)

1. Ein ganzes Molekül auswählen. Falls nötig **Ansicht → Eigenschaften** einschalten. Bei reinen Atom- oder Bindungseigenschaften das Molekül erneut ganz einrahmen.
2. Oben in **Datensatzname** `ASA-01` eingeben und `Enter` drücken. Der Name steht in der ersten MOL/SDF-Zeile und im SMILES-Namensfeld. Ein eingefügter systematischer Name bleibt getrennt.
3. Unter **Daten → Feld hinzufügen** im Feldnamen mit `Alt+↓` oder Pfeil `Batch` wählen, `B01` eingeben. `Source`, `Purity` oder eigenes Feld ergänzen. `Enter` fügt Zeile ein, `Strg+Enter` oder **Fertig** schließt ab.
4. Zum Ändern **Felder bearbeiten**. × leert nur den Wert. Name leeren oder **Feld löschen** entfernt das ganze Feld, rückgängig möglich. Neue Felder brauchen Namen. Für Austausch SDF exportieren, öffnen und **Daten** prüfen.

Bis 20.000 Datensätze mit je 500 Feldern. Datensatzname, Feldname und Wert erlauben 500, 100 bzw. 100.000 Zeichen. Bei Kürzung, Grenzwert oder fehlendem Feld Quelle prüfen und aufteilen. Leerzeilen beenden SDF-Felder und werden beim Export aus Werten entfernt.

<a id="guide-32"></a>

### Salze und Gruppen

![① Molekülinfos und Gruppen　② Datensätze zusammenführen　③ Datensätze entfernen (Strukturen behalten)…](figs/de/record.webp)

Mit `Strg+I` → `[Na+]` → `Shift+Enter` → `[Cl-]` beide Zeilen importieren. Beide Ionen einrahmen und **Struktur → Molekülinfos und Gruppen** → **Datensätze zusammenführen** wählen. Unter **Datensatzname** `Salt-01` und als Feld `Batch` = `B01` eingeben. Die Ionen teilen einen Datensatz ohne chemische Bindung.

| Ziel | Vorgehen und Prüfung |
| --- | --- |
| Hauptteil und Gegenionen | Eine Komponente auswählen und **Struktur → Molekülinfos und Gruppen → Ganzen Datensatz wählen** wählen. Prüfen, ob alle Komponenten markiert sind. |
| Verschiedene Felder | **Datensätze zusammenführen…** übernimmt identische Paare einmal. Namen frei festlegen. Bei Wertkonflikt einen wählen oder **Alle in Feldern nach Quelle behalten**. Feldzahl vor **Zusammenführen** prüfen. |
| Komponenten trennen | **Datensatz teilen** kopiert meist Name und normale Felder je Teil. Namen prüfen. Solvat- und Kokristallverhältnisse entfallen. Geometrie braucht einen eindeutig zuordenbaren intakten Komplex. Andere unklare Angaben können das Teilen blockieren. |
| Zeichnung behalten | **Datensätze entfernen (Strukturen behalten)…** entfernt Namen, Felder und Zuordnung des ganzen betroffenen Datensatzes. Strukturen und eingefügte Namen bleiben. Zurück mit `Strg+Z`. |

Eine Bindung über Datensätze hinweg kann mehrere einem Molekül zuordnen. Würde nur der Hauptdatensatz geschrieben, **Zusammenführen…** oder beim Export **Zuerst verbinden…** nutzen. Nebenfelder prüfen.

<a id="guide-33"></a>

### Solvate und Deklarationen

**Kristallsolvens.** Zwei gleiche Wirtseinheiten und ein separates Wassermolekül im selben Datensatz zeichnen. Datensatz auswählen, in **Daten → Kristallsolvens angeben…** **Wasser** markieren, **Gezeichnete Wirteinheiten** auf 2 setzen und **Verhältnis setzen** anklicken. Feld unten prüfen. Bei Salzen die kleinste ausgeglichene Formeleinheit zählen. Die Angabe dokumentiert bekannte Zusammensetzung und belegt keine Kristallphase.

1–3 erkannte separate Lösungsmittel, 1–23 Wirtsbestandteile, insgesamt bis 24 Komponenten. Auch Eingaben wie `water 1; ethanol 1` sind möglich. Isotope müssen der Zeichnung entsprechen. Wasser, Schweres Wasser, (¹⁸O)Wasser, Methanol, Ethanol, Acetonitril, Aceton, Tetrahydrofuran, Dimethylsulfoxid, N,N-Dimethylformamid, Ethylacetat, Isopropanol, Toluol, Diethylether, n-Hexan, Dichlormethan, 1,4-Dioxan.

Gesicherte Angaben für den ganzen Datensatz über **Daten → Feld hinzufügen** erfassen. Feldnamen in App oder Offline-Handbuch kopieren. Möglichst ganze SDF-Datensätze austauschen.

| Feldname | Wert und Grenzen |
| --- | --- |
| `OPENDRAW_SOLVATE` | `water 1/2` — ein Wasser je zwei Einheiten. |
| `OPENDRAW_PT_GEOMETRY` | Quadratisch-planares Pt(II) mit zwei NH₃ und zwei Halogeniden, `cis` oder `trans`. |
| `OPENDRAW_COORD_GEOMETRY` | `square-cis`, `square-trans`, `oct-cis`, `oct-trans`, `fac`, `mer`. Bei unterstützten Komplexen mit drei gleichen zweizähnigen Liganden beschreibt `delta` (Δ), `lambda` (Λ) die Gesamthelizität, δ und λ lokale Chelatringe. Nur ein Geometriefeld nutzen. |
| `OPENDRAW_COCRYSTAL` | Gekürztes Verhältnis wie `1/2` für 2 oder 3 neutrale Komponenten, nach erzeugtem englischem systematischem Namen sortiert. Je 1–9, Summe ≤12. |
| `OPENDRAW_AXIAL_STEREO` | Eine unterstützte Biarylachse, `Ra` oder `Sa`. |
| `OPENDRAW_SPIN_MULTIPLICITY` | Gesicherter Wert 1–9. Nur Speicherung, kein Name mit Spinzustand. Zahl ungepaarter Elektronen allein genügt nicht. |
| `OPENDRAW_OCCUPANCY` | `variable` — unklare Besetzung verhindert exakte ganzzahlige Benennung. |
| `OPENDRAW_MULTICENTRE` | `mu`, `eta`, `mu+eta` für Brücken oder π-Koordination. Donoratome und Verknüpfung separat sichern. |

Je Datensatz nur eine der letzten fünf Angaben. Bei Widerspruch oder fehlender Abdeckung Belege sichern und Benennungshinweise lesen.

<a id="guide-43"></a>

### Teilstruktursuche

Mit `series.chemdoc` → `Strg+Shift+F` oder **Analyse → Teilstruktursuche…** öffnen.

![① Teilstrukturabfrage　② Suchen　③ Gefundene Atome　④ Alle Treffer auswählen](figs/de/lab-search.webp)

1. **Ganze Zeichenfläche** und SMARTS wählen. In ① `c1ccccc1` eintragen und `Enter` oder ② drücken. Alle sechs Strukturen sind Treffer.
2. Über ein Vorschaubild in ③ fahren. Passende Atome und Bindungen sind hellblau. Anklicken wählt den Treffer in der Zeichnung aus.
3. Mit ④ alle Treffer wählen. Vor dem Bearbeiten Auswahl prüfen.

| Abfrage | Beispiel |
| --- | --- |
| SMARTS | `[F,Cl,Br,I]` findet Halogene in drei Strukturen. |
| SMILES | `COC` sucht das konkrete Etherfragment C–O–C. |
| Auswahl unter dem Feld | Benzolring, Amid, Ester, Boronsäureester, Aromatischer N |

Je Struktur zählen eindeutige Trefferatome und -bindungen. Höchstens 512 Zeichen und 128 Atome je Abfrage.

Angedockt markieren ③ und ④ nur vorübergehend. Zum Auswählen und Bearbeiten zuerst wie in [Ansicht und Eigenschaften](#guide-21) lösen.

<a id="guide-44"></a>

### Eigenschaften vergleichen

`series.chemdoc` öffnen, Auswahl aufheben und **Analyse → Moleküleigenschaften vergleichen…** wählen.

![① Struktur zeigen　② TPSA　③ TSV exportieren　④ Filter](figs/de/lab-compare.webp)

1. In ④ beide Filter setzen (Molmasse 150–180 g/mol, TPSA ≥ 40 Å²). Die Grenzen zählen mit, geprüft werden ungerundete Werte. Es bleiben 3 und 5.
2. ② sortiert nach TPSA, nochmals klicken kehrt um. Auf ① zeigen zum Vergrößern, klicken zum Orten. Formeln beachten Groß- und Kleinschreibung.
3. **Ergebnisse auswählen**, Kopieren und TSV-Export ③ umfassen alle Treffer. Bei mehreren Komponenten erscheinen nur berechenbare Werte.
4. Nach **Stopp** mit **Neu berechnen** dieselben Filter nutzen. Kopieren und Export nach Abschluss.

| Spalte | Bedeutung |
| --- | --- |
| M / Monoisotopisch | Molmasse (g/mol) / Monoisotopische Masse (Da) |
| cLogP / TPSA | Geschätzter dekadischer Logarithmus des Octanol/Wasser-Verteilungskoeffizienten / Topologische polare Oberfläche (Å²) |
| HBD / HBA | H-Brücken-Donoren / H-Brücken-Akzeptoren |
| RotB / Rings / Ar rings | Drehbare Bindungen / Ringzahl / Aromatische Ringe |
| Fsp³ | Anteil der sp³-C an allen C-Atomen |

<a id="guide-45"></a>

### Gerüst und R-Gruppen

In `series.chemdoc` **Analyse → Gerüst- und Clusteranalyse…** öffnen. In ① **Gemeinsames Gerüst und R-Gruppen** wählen.

![① Analysemethode　② Bereich　③ R1　④ Struktur zeigen](figs/de/lab-series.webp)

1. In ② **Ganze Zeichenfläche** wählen. Das gemeinsame Benzoesäuregerüst ist hellblau, R1 markiert die Substitutionsstelle.
2. In ③ auf `F` / `OMe` zeigen. Links wird Fluor bzw. Methoxy markiert. Der Tooltip zeigt den ursprünglichen SMILES-Code, z. B. `CO[*:1]`. `[*:1]` verbindet mit Gerüstposition 1. H bedeutet unsubstituiert.
3. ④ lokalisiert auf der Zeichenfläche. Die ΔM-Referenz steht unten. Tabelle kopieren, TSV exportieren oder SVG speichern.

#### Auswahl als Gerüst

In einem Molekül eine zusammenhängende Teilmenge schwerer Atome wählen, Ringsysteme vollständig lassen. Fenster erneut öffnen und in ② **Auswahl als Gerüst** wählen. Ohne gemeinsamen Kern die Menge eingrenzen oder das Gerüst ändern.

2–64 vollständige Einzelmoleküle vergleichen. Für die Gerüstsuche je Molekül bis 100 verbundene schwere Atome. Kürzel zuerst auflösen.

<a id="guide-46"></a>

### Ähnlichkeit und Cluster

Die sechs Moleküle aus `series.chemdoc` beibehalten. Unter **Analyse → Gerüst- und Clusteranalyse…** zu **Ähnlichkeit und Cluster** wechseln.

![① Analysemethode　② Clusterschwelle　③ Tᵢⱼ　④ T · ΔM](figs/de/lab-cluster.webp)

1. ② auf 0,50 stellen. Rahmen entlang der Diagonale kennzeichnen zwei Cluster. Zeilen und Spalten folgen der Clusterreihenfolge, die Strukturnummern bleiben erhalten.
2. In ③ auf ein Paar zeigen. Beim Verlassen erscheint die vorige Auswahl. Per Klick oder Pfeiltasten auswählen und mit Enter lokalisieren. ④ zeigt die Ähnlichkeit T. Auf der Diagonale gilt T = 1.
3. Den Schwellenwert auf 0,60 erhöhen und die Clusterzahl vergleichen. **SVG exportieren…** speichert die Matrix, **TSV exportieren…** die Werte.

Die Tanimoto-Ähnlichkeit misst die Übereinstimmung von Morgan-Fingerprints mit Radius 2. Maßgeblich ist das Clusterzentrum. Einzelne Paare im Cluster können unter dem Schwellenwert liegen. Nicht alle Stereoisomere sind unterscheidbar.

<a id="guide-64"></a>

### Zusammensetzung nach Mengenverhältnis

![① Anzahl　② Zusammensetzung　③ Tabelle kopieren](figs/de/measure-ratio.webp)

1. Wählen Sie eine vollständige Struktur aus. Getrennte Moleküle werden nicht automatisch summiert. Fixieren Sie in den [Live-Eigenschaften](#guide-29) eine Referenz, um die Differenzen einzeln zu prüfen.
2. Zeichnen und markieren Sie Ethanol und Wasser. Unter **Chemische Daten** wählen Sie **Nach Verhältnis berechnen**. Geben Sie bei ① für Ethanol 2 und für Wasser 1 ein. Zulässig sind ganze Zahlen von 1 bis 99.
3. Prüfen Sie bei ② C₄H₁₄O₃, Nettoladung und 110,0943 Da (Kopierwert 110,094294 Da). Kopieren Sie mit ③. Die Zeichnung bleibt unverändert. Prüfen Sie die Verhältnisse bei Salzen und Solvaten anhand der Probendaten.

<a id="guide-65"></a>

### Aus einer R-Gruppen-Tabelle eine Reihe erzeugen

![① Substituententabelle　② Spalten · Vorschau　③ Einfügen](figs/de/series-table.webp)

1. Öffnen Sie `series-sites.chemdoc` und wählen Sie **Struktur → Serien- und Polymerdesign → Strukturen aus R-Gruppen-Tabelle erzeugen**. Tragen Sie bei ① je Zeile eine Verbindung in der Reihenfolge ID, R1, R2 ein.

```
ID R1 R2
1a H H
1b F H
1c Cl H
1d Br H
1e OMe H
1f CN H
```

2. Prüfen Sie bei ② OMe für 1e und CN für 1f. Mit ③ fügen Sie Kopien ein, der Kern bleibt erhalten. Unter **Substituenten ersetzen** wählen Sie Endgruppen an Einfachbindungen einzeln. Der Stern in `*OC` markiert die Bindungsstelle.
3. Markieren Sie den Kern für **Struktur mit fixierter Auswahl bereinigen**. Per Rechtsklick auf eine Einfachbindung außerhalb eines Rings und **Um den Ansatzpunkt drehen** drehen Sie eine Seite. Nach dem Verschieben eines Duplikats wiederholt Strg+D den Versatz.
4. Markieren Sie einen Teil eines Rings oder beide Enden einer Kette. Nur die übrigen Atome derselben Struktur können sich bewegen. Die Stereochemie bleibt erhalten.

<a id="guide-66"></a>

### Gerüste ausrichten und vergleichen

![① Referenz　② Vorschau　③ Anwenden](figs/de/series-fit.webp)

1. Öffnen Sie `series.chemdoc` und wählen Sie **Struktur → Serien- und Polymerdesign → Gerüste ausrichten und vergleichen**. Wählen Sie #1 bei ①. In ② sind Gruppen außerhalb des Kerns markiert. Bei #2 erhöht Cl anstelle von F die molare Masse um 16,46 g/mol (beim Zeigen mit der Maus 16,455 g/mol).
2. Bei ausgerichteten Strukturen ist ③ inaktiv. Drehen Sie ein Molekül und versuchen Sie es erneut. Die Referenz bleibt fest, die übrigen Moleküle werden gedreht und gleichmäßig skaliert. Prüfen Sie bei mehreren Treffern die Stereomarkierungen.
3. Mit **Duplikate und Isomere prüfen** finden Sie zu prüfende Paare. Über **Verbindungs-ID** nummerieren Sie die Reihe. **Nummer sperren** erhält eine bestehende Kennung.

<a id="guide-70"></a>

### Chargen erfassen und HRMS prüfen

![① Chargen · HRMS　② Ion · Gemessenes m/z　③ Berechnet　④ Anwenden](figs/de/record-hrms.webp)

1. Öffnen Sie `synthetic-record.chemdoc` und **Analyse → Verbindungsdaten**. Alle Beispieldaten sind simuliert. Prüfen Sie bei ① Demo-01 und Charge Demo-A. Legen Sie für Wiederholungen neue Chargen an.
2. Wählen Sie bei ② `[M + H]+` und geben Sie ESI und 153.054927 ein. Bei ③ erscheint der berechnete Wert 153.0546 (beim Zeigen 153.054621) mit +2,0 ppm Abweichung. Prüfen Sie Ladung und Addukt.
3. Klicken Sie auf ④ und speichern Sie die Zeichnung. Prüfen Sie nach Strukturänderungen die Verknüpfung, bevor Sie Messdaten verwenden.

<a id="guide-80"></a>

### Kombinationen und Filter

![① R2　② Generieren　③ SDF　④ Auswahl einfügen](figs/de/guide-enumerate.webp)

1. Öffnen Sie `pyridine-r.chemdoc` und wählen Sie **Struktur → Serien- und Polymerdesign → Kombinationen und Filter**. Lassen Sie R1 bei `H F Cl Br` und geben Sie `H F Me OMe` bei ① ein.
2. Klicken Sie auf ②. Durch Symmetrie ergeben 16 Kombinationen 15 verschiedene Strukturen. Filtern Sie nach SMARTS oder Eigenschaften. **Einzelne Ersetzung** vergleicht Änderungen an einer Stelle.
3. Markieren Sie Zeilen und exportieren Sie mit ③ als SDF oder fügen Sie sie mit ④ ein. Die Tabelle ist als TSV verfügbar, Dubletten separat. Pro Lauf sind 4096 Kombinationen möglich.

<a id="guide-95"></a>

### Strukturunterschiede

![① Referenz　② Änderung　③ Alle Änderungen　④ SVG exportieren…](figs/de/guide-changes.webp)

1. Beide Bromanisole unten mit Strg+I einlesen. **Struktur → Serien- und Polymerdesign → Strukturunterschiede** öffnen und unter ① die Referenz wählen.

```
COc1ccc(Br)cc1
COc1cc(Br)ccc1
```

2. In ② getrennte und gebildete Bindungen anklicken und das C-Atom mit Br prüfen. Mit ③ alle Änderungen anzeigen, mit ④ SVG exportieren. Bei Symmetrie sind mehrere Zuordnungen möglich. Gesicherte Stände mit **Lokaler Verlauf → Mit aktueller Version vergleichen** vergleichen.

<a id="guide-96"></a>

### Atomdaten

![① Feldname　② Feldwert　③ Speichern](figs/de/guide-dat.webp)

1. In `aspirin.chemdoc` den Carbonylsauerstoff der Acetylgruppe markieren. **Atomdaten → Atomdaten hinzufügen** öffnen. In ① Site und in ② Acetyl C=O eintragen. Auf ③ klicken.

2. Die Zeichnung speichert DAT-Gruppen. Für MOL oder SDF die Atomdaten ausdrücklich einschließen und die Gruppe in einem Datensatz halten. Abfragen über **Teilstruktursuche…** laden.

3. Nach Strg+E bei CDX oder CDXML Reagenzien und Zuordnungen prüfen. Bei Radikalen und Elementlisten CDXML bevorzugen. Für mehrere Schritte RDfile mit einer RXN pro Schritt wählen. Chargen, Mengen und Layout bleiben im Original.

<a id="guide-97"></a>

### Verbindungsserien

![① Bereich　② Übersicht　③ Struktur　④ Abbildungen und Tabellen exportieren…](figs/de/guide-desk.webp)

1. `ndi-series.chemdoc` öffnen und **Analyse → Verbindungsserien** wählen. In ① Gerüst mit R1 und R2 wählen, in ② Namen, Eigenschaften und HRMS dreier Derivate vergleichen.

2. Strukturen in ③ markieren, mit ④ Abbildungen und Tabellen exportieren. Gemessene Absorptions- und Emissionsmaxima sowie Φ stammen aus **Verbindungsdaten**.

![① Strukturvorschau　② R1, R2　③ Vorschau　④ Zeile hinzufügen](figs/de/guide-derivatives.webp)

3. **R-Gruppen bearbeiten** wählen und nach ① unten Me und Et in ② eintragen. Bindungsstellen in ③ prüfen, mit ④ Zeile hinzufügen. Eindeutige IDs vergeben, **Einfügen** wählen und speichern.

<a id="guide-98"></a>

### Abbildungen und Tabellen einer Serie exportieren

![① Spalten　② Abbildungen　③ Abbildungen und Tabellen exportieren…](figs/de/guide-figures.webp)

1. Öffnen Sie `ndi-series.chemdoc`. Wählen Sie in **Verbindungsserien** unter **Übersicht** die gewünschten Strukturen und öffnen Sie **Abbildungen**. Stellen Sie bei ① die Spaltenzahl ein und prüfen Sie bei ② Kennungen und Ausrichtung.

2. Klicken Sie auf ③ und entpacken Sie die ZIP-Datei in einen neuen Ordner. Verwenden Sie die SVG-Dateien für das Layout. Prüfen Sie die Summenformeln in `Compounds.tsv` und vor der Weitergabe auch die Datenspalten und Messbedingungen.

## Reaktionen, Routen und Stöchiometrie

<a id="guide-17"></a>

### Pfeile und Bedingungen

![Pfeil](figs/de/arrowtools.webp)

![Bedingungen](figs/de/arrows.webp)
![Reaktionsbedingungen gemeinsam bearbeiten](figs/de/conditions.webp)

1. Über einer freien Stelle `A` drücken. Ziehen in 15°-Schritten, mit `Alt` frei. Ein Klick setzt einen Rechtspfeil. Danach ein Ende frei ziehen, mit `Shift` im Raster. Länge und Winkel auch rechts einstellbar.
2. Mit `V` nur diesen Pfeil auswählen. Rechts **Pfeil → Oben** → `THF` → `Strg+Enter`. Dann **Unten** → `25 °C, 2 h` → `Strg+Enter`.
3. Am Schaft verschieben, an den Enden drehen und strecken. Zentrierung prüfen. Erneut auf die Bedingung klicken zum Bearbeiten, `Esc` zum Abbrechen.
4. Bedingung einzeln ziehen zum Lösen. Löschen des Pfeils lässt Text stehen. Zum gemeinsamen Löschen beide Texte und Pfeil einrahmen und **Bearbeiten → Löschen** wählen.

Für gerade Pfeile **Bedingungen…** wählen. Oben Reagenzien und Katalysator, unten Lösungsmittel, Temperatur, Zeit und Ausbeute. `60`, `2`, `85` ergeben 60 °C, 2 h, 85 %. Auch `30 min` gilt. Text bleibt als Notiz.

Mit `Shift` gerade Pfeile wählen, dieselbe Taste anklicken. [Vorlage oder Bedingungen übernehmen](#guide-67) oder THF, 25, 2 eingeben. Schritte prüfen und **Anwenden** wählen. Standard ist **Nur leere Felder ausfüllen**. Leere Eingaben ändern nichts. Ausbeute und Notizen bleiben. `Strg+Z` widerruft alles. Verdeckt der Bedingungstext ein Reagenz im selben Schritt, erscheint nach Möglichkeit **Überlappende Reagenzstrukturen verschieben**. Für eine feste Position abwählen, bei Bedarf von Hand korrigieren.


| Hinweise → Pfeil | Zweck |
| --- | --- |
| Reaktionspfeil, Gleichgewichtspfeil | Gerichteter, reversibler oder Gleichgewichtsprozess |
| Mesomeriepfeil, Retrosynthesepfeil | Grenzstrukturen oder Retrosynthese |
| Gebogener Pfeil (Elektronenpaar), Halbpfeil (ein Elektron) | Elektronenpaar- oder Einelektronenübertragung |
| Keine Reaktion, Gestrichelter Pfeil | Keine Reaktion oder anderer Weg laut Legende |
| Gleichgewicht auf Produktseite, Gleichgewicht auf Eduktseite | Längerer Pfeil zur bevorzugten Seite |
| Hohler Blockpfeil, Hemmung (⊣), Dipolpfeil | Ablauf, Hemmung oder Bindungspolarität |

Typ in der Liste wählen. **Richtung umkehren** tauscht die Enden. Bei Bögen und Fischhaken Mitte ziehen oder **Krümmung** ändern. **Krümmung umkehren** ändert nur den Bogen. Bei Fischhaken Text mit `T` ergänzen.

**Nächster Schritt.** Struktur wählen, mit `Strg+→` Pfeil und Kopie rechts einfügen. Kopie zum Produkt ändern. Alle vier Richtungen möglich. Pfeile umgehen Text. Importprüfungen bleiben erhalten. [Routen](#guide-62)

> [!TIP]
> Markieren Sie einen geraden Reaktionspfeil und einen freien Text gemeinsam. Wählen Sie **Als Bedingung oberhalb setzen** oder **Als Bedingung unterhalb setzen**. Zum Lösen markieren Sie die Bedingung und wählen **Vom Pfeil lösen**.

<a id="guide-47"></a>

### Bilanz und Ausbeute

`esterification.chemdoc` öffnen und **Analyse → Reaktionsanalyse → Stöchiometrietabelle…** wählen. Abgebildet sind Essigsäure, Ethanol, Ethylacetat und Wasser.

![① Automatisch ausgleichen　② Einsatz / Erhalt　③ Sollmasse (mg)　④ Ausbeute (%)](figs/de/lab-stoich.webp)

1. Edukte am Pfeilanfang und Produkte an der Spitze prüfen. Lösungsmittel und Katalysatoren unter **Rolle** ausschließen. Bei Bedarf **Reaktion umkehren** wählen, dann ① anklicken. Alle vier Koeffizienten sind 1.
2. Zuerst die Einheiten wählen. In ② **1 mmol** Säure und **3 mL** Ethanollösung mit **0,5 mol/L** eingeben. Das ergibt 1,5 mmol Ethanol, also 1,5 Äquivalente. Die Säure ist limitierend. Äquivalente beziehen sich auf die Stoffmenge des ersten limitierenden Edukts. Der Faktor bezieht sich auf den jeweiligen stöchiometrischen Bedarf. Ethanol liegt beim 1,5-Fachen, also 50 % im Überschuss.
3. In ③ beträgt die theoretische Estermasse 88,11 mg. 75 mg isolierte Masse bei 100 % Reinheit ergeben in ④ rund **85,1 %** Ausbeute. Für Wasser die erhaltene Menge bei Bedarf leer lassen.
4. Mengen bleiben im Tab. Bereich prüfen, **Mit Zeichnung speichern** wählen, Tabelle schließen und `.chemdoc` speichern. Ein neuer Bereich ersetzt die Tabelle des Schritts. Abwählen entfernt dessen Mengen (umkehrbar). Vor dem Teilen lassen sich alle Mengen löschen. Bewahren Sie Original und TSV auf. Ältere Fassungen können geschützte Zeichnungen mit Tabellen nicht öffnen. Geben Sie eine [kompatible Kopie](#guide-105) weiter.

Bei mg oder g ist die Reinheit optional, bei mL die Stoffmengenkonzentration nötig. Der Abgleich prüft Elemente, Isotope und Ladung. Bei mehreren unabhängigen Lösungen die Koeffizienten von Hand eintragen.

Die Struktur am Zeilenanfang anklicken, um sie zu lokalisieren. Die Tabelle [dockt an](#guide-21) und behält die Eingaben.

<a id="guide-48"></a>

### Atomzuordnung

In `esterification.chemdoc` **Analyse → Reaktionsanalyse → Atome zuordnen…** öffnen. Erst die Rollen aller Komponenten prüfen, dann Atome mit gleicher Nummer vergleichen.

![① Zuordnung　② EtOH　③ EtOAc　④ Reaktions-SMILES kopieren　⑤ Atompaare](figs/de/lab-map.webp)

1. Bei mehreren Vorschlägen in ① gelöste Bindungen in Orange, neue in Blau und die Änderungen unten vergleichen. Aus der Konnektivität allein ergibt sich die Herkunft der Atome nicht immer eindeutig.
2. Um den Sauerstoff aus Ethanol im Ester zu erhalten, links O ② und dann rechts O ③ anklicken. Ein Punkt an der Nummer zeigt die Fixierung. O 7 geht eine Bindung mit C 2 ein.
3. Links erneut auf das fixierte Atom klicken oder mit **Fixierung lösen** neu beginnen. Bei unvollständigen Produkten **Teilzuordnung zulassen** aktivieren.
4. ⑤ zeigt die Paare. ↑ und ↓ wechseln die Zeile, die Leertaste fixiert oder löst, Enter lokalisiert. Mit + und − zoomen. ④ kopiert die Reaktions-SMILES.

TSV enthält Änderungen und Paare, SVG die Grafik. Bei unveränderter Zeichnung bleiben Fixierungen im selben Bereich bis zum Schließen verfügbar. [Importierte Zuordnungen](#guide-57) lassen sich in `.chemdoc` speichern.

**RXN exportieren…** schreibt die aktuellen Rollen und Zuordnungen als RXN V3000. Vor dem Schließen exportieren, um vorläufig fixierte Paare zu behalten.

<a id="guide-59"></a>

### Einrasten und Reaktionen anordnen

Öffnen Sie `esterification.chemdoc`. Drücken Sie `V` und ziehen Sie das Produkt an einer Bindung, bis die gestrichelte Linie auf der Pfeilachse liegt. Mit `Alt` ziehen Sie frei, mit `Shift` während des Ziehens entlang einer Achse. `Esc` bricht ab.

![Das Produkt liegt auf der Pfeilachse. Beide Abstände am Pluszeichen sind gleich.](figs/snap-reaction.webp)

Ansicht → Intelligente Hilfslinien richtet auch Kanten und Schriftgrundlinien aus. Klicken Sie in die Ecke der Lineale, um cm und pt zu wechseln. Ziehen Sie das Fadenkreuz zum neuen Nullpunkt. Am Raster einrasten nutzt die Rasterlinien. Hilfslinien werden nicht exportiert.

In `figure-text.chemdoc` den Pfeil doppelt anklicken. `Strg+Shift+X` oder Struktur → Reaktionen zeichnen → Reaktion anordnen. Reagenzien über dem Pfeil platzieren. Für mehrere Schritte siehe [74 · Mehrstufige Syntheserouten](#guide-62).

![① Abstand　② Pfeillänge　③ Layout anwenden](figs/de/rx-arrange.webp)

Ändern Sie ①. Für automatische Pfeillänge lassen Sie ② leer. Ist die Reaktion breiter als die Gesamtbreite, wird sie umbrochen. Prüfen Sie zusätzliche Pluszeichen und Beschriftungen unter den Strukturen. Klicken Sie auf ③. `Strg+Z` macht die Anordnung rückgängig.

<a id="guide-62"></a>

### Mehrstufige Syntheserouten

Öffnen Sie `route.chemdoc`. Die sechs Schritte stehen in einer Zeile, und die Statusleiste meldet, dass zwei Spalten überschritten sind. Klicken Sie auf diesen Hinweis oder drücken Sie `Strg+Shift+X`.

![① Gesamtbreite　② Umbruch　③ Ausrichtung　④ Gleiche Ringsysteme ausrichten　⑤ Layout anwenden](figs/de/route.webp)

1. In ① einspaltige, zweispaltige oder eigene Breite zum Umbrechen wählen. **Kein Umbruch** lässt alle Schritte in einer Zeile.
2. Wählen Sie in ② die Pfeilposition. **Pfeil an den Zeilenanfang** beginnt die neue Zeile mit dem Pfeil. **Hin und zurück (Schlangenform)** wechselt die Richtung. **Zeilen und Spalten beibehalten** erhält die Umbrüche. Ein importierter Reaktionspfeil, der allein in einer Zeile stünde, verbindet die Zeilen senkrecht.
3. Lange Bedingungen brechen bevorzugt nach Komma oder Semikolon um. Für eine Zeile **Lange Bedingungen umbrechen** deaktivieren.
4. Bei eindeutiger Zuordnung gleich großer und gleich gerichteter Ringe ④ aktivieren. Neutrale Benzolringe und anellierte Sechsringe aus Kohlenstoff wie in Naphthalin dürfen verschiedene Kekulé-Formen haben. Die Strukturen werden nur verschoben, die Bindungsordnungen bleiben erhalten. Mit ⑤ folgen Bedingungen und Namen. `Strg+Z` macht das Layout rückgängig.

Um nur einen Teil anzuordnen, wählen Sie zuerst dessen Strukturen und Pfeile aus. Verzweigte, zusammenlaufende und zyklische Schemata behalten ihre Form. Sie werden ausgerichtet, aber nicht umbrochen. Alle Reaktionspfeile wählen. In der [Stapelbearbeitung](#guide-67) ggf. **Reaktion beim Anwenden anordnen** für die Gesamtvorschau aktivieren.

Schnell zeichnen Sie eine Route, indem Sie bei ausgewählter Struktur `Strg+→` drücken und die Kopie hinter dem neuen Pfeil ändern. Oder Sie geben nach `Strg+I` den [Reaktions-SMILES](#guide-57) `A>Reagenz>B>Reagenz>C` ein.

<a id="guide-67"></a>

### Reaktionsweg prüfen

![① Stöchiometrietabelle…　② Schließen](figs/de/route-check.webp)

1. Öffnen Sie `linked-yield.chemdoc` und **Analyse → Reaktionsanalyse → Reaktionsweg prüfen**. Prüfen Sie Rollen und Koeffizienten in der gespeicherten Tabelle bei ①. Ohne Tabelle gilt zunächst der Faktor 1. Fehlende Nebenprodukte können Warnungen auslösen.
2. Lassen Sie **Mit Zeichnung speichern** aktiv und ändern Sie die erhaltene Masse an Ethylacetat von 75 mg auf 70 mg. Die Ausbeute sinkt von 85,1 % auf 79,4 %. Prüfen Sie den Wert unter **Bedingungen** und übernehmen Sie ihn mit **Ausbeute übernehmen**. Manuelle Eingabe löst die Verknüpfung.
3. Mit ② schließen. **Reaktionsvorlagen** enthält verzweigte, konvergente und parallele Beispiele. Platzhalter ersetzen und mit Strg+Shift+X die Anordnung prüfen. Gespeicherte Vorlagen enthalten keine Versuchsprotokolle, Tabellen oder Ausbeuten.

In der [Stapelbearbeitung](#guide-17) vor der Eingabe mit **Bedingungen übernehmen** die gemeinsamen Felder des angezeigten Schritts kopieren. Ausbeute und Notizen bleiben pro Schritt erhalten. Unter **Bedingungsvorlagen** Reagenzien, Katalysator, Lösungsmittel, Temperatur und Zeit lokal speichern. Klicken Sie zum Vergrößern auf die Vorschau. Scrollen Sie durch die Ansicht und klicken Sie erneut, um zur Gesamtansicht zurückzukehren. Bei gleichzeitiger Anordnung der Reaktion macht `Strg+Z` Text und Layout in einem Schritt rückgängig.

> [!NOTE]
> Prüfen Sie nach einem Zeilenumbruch unter **Reaktionsweg prüfen** die Edukte und Produkte. Markieren Sie einen Pfeil, wählen Sie im Arbeitsblatt **Schritt des gewählten Pfeils** und prüfen Sie die erhaltene Menge und die Ausbeute.

<a id="guide-81"></a>

### Mehrstufige Ansätze

![① Zielmenge　② Schritt 2　③ Massenkennzahlen　④ TSV　⑤ Plan speichern](figs/de/guide-plan.webp)

1. Öffnen Sie `stepwise.chemdoc` und wählen Sie **Analyse → Reaktionsanalyse → Mehrstufige Ansätze**. Setzen Sie bei ① für Schritt 2 das Ziel auf 6 mmol.
2. Prüfen Sie bei ②, dass das Ethanol aus Schritt 1 stammt. 80 % und 75 % ergeben eine Gesamtausbeute von 60 %. Prüfen Sie externe Einsatzstoffe und Mengen je Schritt.
3. Vergleichen Sie bei ③ AE, RME und PMI. Mit den tatsächlichen Einsatzverhältnissen und 1,5 g weiteren Stoffen in Schritt 2 ergibt sich ein PMI von 4,90. Über ④ exportieren Sie TSV, mit ⑤ speichern Sie den Plan in der Zeichnung.

<a id="guide-100"></a>

### Verteilung und Routenvergleich

![① Fehlmenge　② Verteilung　③ TSV exportieren…　④ Plan speichern](figs/de/guide-split.webp)

1. `allocation.chemdoc` öffnen und unter **Analyse → Reaktionsanalyse → Mehrstufige Ansätze** auf ① klicken. In ② benötigen zwei Zweige 40 mg und 35 mg von 70 mg. Es fehlen 5 mg. Quellen, Chargen und Istmengen prüfen.

2. In **Routenvergleich** und **Massenkennzahlen** Gesamtausbeute, AE, PMI und E-Faktor prüfen. Mit ③ TSV exportieren und mit ④ speichern. Unter **Reaktionsweg prüfen** das **Reaktionszentrum…** prüfen, Häkchen setzen und **Schritte als ZIP exportieren…** wählen.

3. Mit Strg+Shift+X Breite einstellen und **Nach Bearbeitung neu anordnen** aktivieren. Nach Austausch einer Zwischenstufe Pfeile und Bedingungen prüfen. Störende Sperren zuerst anpassen.

## NMR und Massenspektrometrie

<a id="guide-49"></a>

### NMR-Verschiebungen

In `spectra.chemdoc` **Analyse → NMR-Vorhersage…** wählen. Mit dem ersten Molekül, Ethylacetat, beginnen.

![① Struktur　② Kern　③ Überlagern　④ Messfrequenz　⑤ Position　⑥ Peakanalyse exportieren　⑦ Verschiebungen kopieren](figs/de/nmr.webp)

1. In ① C₄H₈O₂ und in ② ¹H wählen. DMSO-d₆ einstellen, mit ③ die Vorhersage für CDCl₃ einblenden. Blau zeigt das aktuelle Lösungsmittel, Orange die Referenz. Δδ ist der aktuelle Wert minus Referenzwert.
2. In ④ `600` eingeben und Enter drücken. Die Frequenz dient zur Umrechnung von ppm in Hz. Für ¹³C lässt sich eine eigene Messfrequenz einstellen.
3. Auf einen Peak zeigen, um die Position in ⑤ und der Struktur zu sehen. In der Tabelle wechseln ↑ und ↓ die Zeile, ← und → zwischen Haupt- und Referenzspektrum.
4. ⑥ exportiert Struktur, aktuelle Ansicht und vollständige Peaktabelle als SVG-Bericht. Zoom und Messung siehe [Messen und exportieren](#guide-50).
5. ⑦ kopiert die vorhergesagten Verschiebungen des Hauptspektrums nach absteigendem δ. Bei ¹H steht die vorhergesagte Protonenzahl in Klammern.

Für ¹H und ¹³C stehen CDCl₃, DMSO-d₆ und **Ohne Angabe** zur Wahl. Austauschbare Protonen in DMSO-d₆ erhalten eine allgemeine Prognose ohne Lösungsmitteldifferenz. Für ¹⁹F und ³¹P gelten allgemeine Modelle. **Modelle und Daten** zeigt Fehler und Quellen.

<a id="guide-50"></a>

### Messen und exportieren

Im ¹H-Spektrum aus [NMR-Verschiebungen](#guide-49) die Überlagerung ausschalten. Oben rechts steht die Zeigerposition. In Peaknähe wird links die zugehörige Stelle markiert.

![① Abstand messen　② Peaks im Bereich　③ Δδ · Δν](figs/de/nmr-tools.webp)

1. Mit ① vom Peak bei etwa 1,97 ppm bis 1,18 ppm ziehen. ③ verwendet ungerundete Werte. Bei 600 MHz entsprechen 0,7909 ppm etwa 474,53 Hz.
2. Mit ② von 2,1 bis 1,0 ppm ziehen. Die Statistik zählt vorhergesagte Positionen und Kerne, hier zwei Positionen und sechs Protonen.
3. Unter **Optionen** Linien, Linienbreite und Lösungsmittelpeak einstellen. Unter **Aufspaltung** die **Erste Ordnung** wählen. Die CH₂-Zeile von Ethylacetat doppelt anklicken und den Abstand zweier benachbarter Linien des Quartetts messen (ca. 7,1 Hz). ¹H bietet auch eine **Spinsimulation**. Ohne passende J-Werte erscheinen nur die Zentren.

Mit Fokus im Diagramm zoomen + und −, ← und → verschieben, ↑ und ↓ ändern die 1D-Höhe, `[` und `]` wechseln die Ansicht, Pos1 setzt zurück. Spaltenkopf zum Sortieren anklicken. Enter zentriert den Peak.

| Aktion | Bedienung |
| --- | --- |
| Zoom | Am Zeiger scrollen, Zoomrahmen ziehen oder + und − wählen. |
| Verschieben und Höhe | Mit Umschalt- oder Mitteltaste ziehen. Alt und Mausrad ändern die 1D-Höhe. |
| Fokus und Rückkehr | Zeile doppelt anklicken. Zurück mit Vorige Ansicht. Doppelklick ins Diagramm oder Vollansicht setzt zurück. |
| Peakbeschriftung | Etikettsymbol in der Werkzeugleiste anklicken. |
| Export | Tabelle oder TSV für Werte. SVG und Bericht zeigen Messmarken. Zurück zum Rahmenzoom löscht die Marken. Der Bericht ergänzt Struktur und alle Peaks. |

<a id="guide-51"></a>

### 2D-Korrelationen

Im NMR-Fenster unter ① **2D** den Korrelationstyp wählen. Die waagerechte Achse zeigt die ¹H-Verschiebung, die senkrechte hängt vom Typ ab. Beide Achsen sind in ppm angegeben.

![① 2D　② HSQC　③ δ ¹H · δ ¹³C](figs/de/nmr-2d.webp)

| Typ | Kriterium für einen Punkt |
| --- | --- |
| HSQC | ¹H und ¹³C über eine Bindung direkt verknüpft. |
| HMBC | ¹H und ¹³C über zwei oder drei Bindungen verknüpft. |
| COSY | Protonen an benachbarten Schweratomen, drei Bindungen voneinander entfernt. |

Für Ethylacetat in DMSO-d₆ HSQC wählen. In ③ die Zeile bei etwa 4,12 / 60,4 ppm auswählen. Links wird das CH₂ der Ethoxygruppe markiert. Auf ② zeigen und mit anderen Punkten vergleichen. Ein Zoomrahmen vergrößert beide Achsen.

Die Punkte ergeben sich aus Konnektivität und vorhergesagten Verschiebungen. Ihre Größe gibt keine Kreuzpeakintensität an.

<a id="guide-52"></a>

### Isotopenmuster

In `spectra.chemdoc` **Analyse → Isotopenmuster berechnen…** öffnen und das zweite Molekül, 1,2-Dibrombenzol, wählen.

![① Ion　② Auflösung　③ Minimale relative Intensität　④ m/z](figs/de/ms.webp)

1. In ① `[M + H]⁺`, in ② 60000 und in ③ 0,5 % wählen. Die drei Hauptpeaks bei *m/z* 234.8753, 236.8732, 238.8712 haben ein Intensitätsverhältnis von etwa 1∶2∶1.
2. In ④ *m/z*, relative Intensität und zusammengefasste Komponenten ablesen. Der Basispeak hat 100 %. Der monoisotopische *m/z*-Wert unten kann von der Position des stärksten Peaks abweichen.
3. Auflösungsvermögen erhöhen und benachbarte Peaks vergrößern, um die Feinstruktur zu vergleichen. Für schwache Peaks den Schwellenwert senken. Zur Gesamtansicht zurückkehren, ein anderes Ion wählen und die Peakanalyse exportieren.

Bei Nettoladung zählt das gezeichnete Ion. Für neutrale Moleküle sind Addukte, Deprotonierung oder Mehrfachladung wählbar. Berechnet wird die Isotopenverteilung. Fragmentionen werden nicht vorhergesagt. `[M − H]⁻` entfernt bevorzugt unmarkiertes H, sonst explizites ¹H. D und T sind ausgeschlossen.

<a id="guide-71"></a>

### Spektren und Peaklisten vergleichen

![① Spektren importieren　② Absorption · Emission　③ Normieren · Peaktabelle exportieren](figs/de/measured-data.webp)

1. Wählen Sie in `synthetic-record.chemdoc` unter **Gemessene Spektren** beide simulierten Kurven bei ②. Importieren Sie eigene Absorption und Emission getrennt über ①. TXT, CSV oder TSV braucht zwei Spalten, auf- oder absteigende Wellenlänge in nm und Intensität. Auch kontinuierliche JCAMP-DX-Spektren in nm sind möglich. Bei fehlerhaftem Differenzprüfwert die gemeldete Zeile mit dem letzten Wert der vorherigen Zeile vergleichen.
2. Die Normierung bei ③ ändert nur die Grafik. Zeigen Sie auf die Kurve für die Originalintensität. Klicken Sie ins Diagramm und wechseln Sie mit ← → die Messpunkte, mit ↑ ↓ die Spektren. Exportieren Sie Originalwerte, Peakliste oder SVG. Die ZIP-Datei enthält pro Spektrum eine TSV-Datei mit zwei Spalten und eine gemeinsame Peakliste.
3. Die Maxima liegen bei 400 und 500 nm, die Halbwertsbreiten bei Nulllinie bei 36 und 56 nm. Prüfen Sie Verbindung, Charge und Bedingungen auf Übereinstimmung. Mit **Messung aus Peaks anlegen** ergibt sich eine Stokes-Verschiebung von 100 nm bzw. 5000 cm⁻¹.

<a id="guide-72"></a>

### Protonenintegrale und Aufspaltung erster Ordnung

![① Aufspaltung erster Ordnung　② δ · Integral · J　③ Simulieren](figs/de/j-lines.webp)

1. Prüfen Sie in `synthetic-record.chemdoc` unter **NMR** 400 MHz, DMSO-d₆ und die Integralsumme 8 / 8. Prüfen Sie austauschbare Protonen und Überlagerungen im Originalspektrum.
2. Öffnen Sie ①. In ② je Zeile Verschiebung in ppm, Integral und J in Hz eingeben. `7.91 2 8.8` ergibt ein Dublett mit 0,022 ppm Abstand. Ohne J entsteht ein Singulett.

```
7.91 2 8.8
7.01 2 8.8
3.82 3
```

3. Mit `7.20 2 8.4×2 1.2` allein erscheinen bei ③ sechs Linien. Positionen und relative Flächen als TSV exportieren. Berücksichtigt werden eingegebene Spin-½-Kopplungen ohne Effekte zweiter Ordnung.

<a id="guide-84"></a>

### Spinsimulation

![① Optionen　② Aufspaltung　③ CH₂　④ Peakanalyse exportieren…](figs/de/guide-spin.webp)

1. Öffnen Sie `spectra.chemdoc` und wählen Sie **Analyse → NMR-Vorhersage…**. Öffnen Sie für das ¹H-Spektrum von Ethylacetat ① und wählen Sie bei ② **Erste Ordnung**.
2. Doppelklicken Sie bei ③ auf die CH₂-Zeile. Das Quartett hat einen Linienabstand von etwa 7,1 Hz. Mit **Spinsimulation** betrachten Sie den Einfluss starker Kopplung.
3. Pro lokalem Netzwerk werden bis zu 7 Protonen simuliert. Größere Systeme verwenden für bekannte Kopplungen die Näherung erster Ordnung. Exportieren Sie bei ④ die Peakanalyse und vermerken Sie Lösungsmittel und Messfrequenz.

<a id="guide-101"></a>

### NMR-Spektren vergleichen

![① Referenz　② Atom　③ Lösungsmittel　④ Zuordnung　⑤ SVG exportieren…](figs/de/guide-signals.webp)

1. `series.chemdoc` und **Analyse → NMR-Spektren vergleichen** öffnen. In ① die erste Struktur wählen, in ② C2, in ③ CDCl₃. Zuordnungen in ④ korrigieren. Beide Kerne folgen derselben Stelle.

2. Stapeln oder überlagern, zum Vergrößern ziehen, per Doppelklick zurücksetzen. Δδ nutzt ungerundete Zentren. Für Kohlenstoff in Zeile 2 ergibt sich +0,03 ppm. Mit ⑤ SVG ausgeben, zum Nachrechnen TSV verwenden.

3. Bei der [Einzelprognose](#guide-49) eine 1D-Position wählen, **Peakzuordnung** ausfüllen und Enter drücken. Für die Ausgabe **Zuordnungen exportieren** aktivieren.

## Lösungseigenschaften und Photophysik

<a id="guide-73"></a>

### pKₐ aus einer Titration bestimmen und log D abschätzen

![① pKₐ aus Titrationsdaten bestimmen　② pH und Signal　③ pKₐ anpassen](figs/de/titration.webp)

1. Öffnen Sie **Analyse → Dissoziation und Verteilung**, erweitern Sie ① und laden Sie `simulated-titration.tsv` mit **Daten laden…**. In ② stehen der pH-Wert und ein vom Speziesanteil linear abhängiges Signal.
2. Prüfen Sie beide Plateaus und klicken Sie auf ③. Die simulierten Daten ergeben pKₐ 4,65. Mit **Angepassten Wert übernehmen**, pH 4,65 und log P 2 erhalten Sie 50 % Neutralform und log D etwa 1,70.
3. Das Modell nimmt ein Gleichgewicht und nur die Neutralform in der organischen Phase an. Für Basen gilt der pKₐ der konjugierten Säure. Die Struktur liefert einen Schätzwert für log P der Neutralform. pKₐ separat eingeben oder anpassen.

<a id="guide-85"></a>

### Emission und Farbort

![① Emission und Farbort　② Emissionsspektrum　③ Intensitätsmaß　④ Berechnen　⑤ SVG](figs/de/guide-emission.webp)

1. Öffnen Sie `synthetic-record.chemdoc` und wählen Sie **Analyse → Photophysik…**. Wählen Sie bei ① **Emission und Farbort** und klicken Sie auf **Beispiel**.
2. Eigene Messwerte fügen Sie bei ② als zwei Spalten mit Wellenlänge (nm) und Intensität ein. Wählen Sie bei ③ Energie oder Photonenzahl. Prüfen Sie Basislinie und Bereich und klicken Sie auf ④. Bei negativen korrigierten Werten wird mit Vorzeichen integriert. Schwerpunkt und Farbkoordinaten bleiben leer. Minimum und Basislinie prüfen.
3. Bei 2 nm Schrittweite liegt das Maximum bei 526 nm, die FWHM bei 86,9 nm, der Schwerpunkt bei 530,7 nm und das Integral bei 97,3. Öffnen Sie CIE 1931 für eine größere Ansicht des Farborts (0,267 / 0,552).
4. Zeigen Sie auf einen Wert für weitere Stellen. Exportieren Sie bei ⑤ SVG oder wählen Sie TSV für Zahlenwerte. Messbedingungen lassen sich aus eigenen Daten hinzufügen. Beispiele dienen zum Üben.

> [!TIP]
> Diese Seite ist auch über **Verbindungsdaten → Photophysik** erreichbar. Prüfen Sie Messbedingungen und Intensitätseinheiten für Probe und Referenz.

<a id="guide-86"></a>

### Lebensdauer-Fit

![① Abklingkurve　② Zeiteinheit　③ IRF　④ Berechnen　⑤ SVG](figs/de/guide-decay.webp)

1. Wählen Sie **Verbindungsdaten → Photophysik → Lebensdauer-Fit**. Geben Sie bei ① Zeit und Intensität mit steigender Zeit ein. Wählen Sie bei ② die Zeiteinheit und 1 bis 3 Komponenten oder die Automatik.
2. Stellen Sie Bereich und Hintergrund ein. Falls vorhanden, geben Sie bei ③ eine zeitlich ausgerichtete IRF auf demselben äquidistanten Raster mit gleicher Punktzahl ein. Klicken Sie auf ④.
3. Prüfen Sie Residuen und Standardfehler. Im Beispiel beträgt die amplitudengewichtete Lebensdauer τA 2,37 ns und die intensitätsgewichtete τI 3,83 ns. Über ⑤ exportieren Sie Grafik oder Daten. Erreicht der Poisson-Untergrund die Grenze 0, gelten die SE bei festem Untergrund 0. Für eine Exponentialfunktion dient der ggf. angezeigte Profilbereich bei ΔD = 3,84 nur zur Sensitivitätsprüfung. Er ist kein Konfidenzintervall.

<a id="guide-87"></a>

### Relative Quantenausbeute

![① Probe　② Referenz　③ n　④ Φref　⑤ Berechnen](figs/de/guide-quantumyield.webp)

1. Wählen Sie **Verbindungsdaten → Photophysik → Relative Quantenausbeute**. Geben Sie für Probe ① und Referenz ② die Absorbanz bei Anregung und das korrigierte Photonenintegral ein. Verwenden Sie gleiche Messbedingungen.
2. Tragen Sie bei ③ beide Brechungsindizes und bei ④ die Referenzausbeute in Prozent ein. Verwenden Sie je Serie einen oder mindestens drei Punkte. Ein freier Achsenabschnitt erfordert mindestens drei pro Serie.
3. Klicken Sie auf ⑤. Für Φref = 55 % folgt im Beispiel Φ = 46,59 %. SE erfasst die Unsicherheit der Steigungen. Prüfen Sie Referenzkalibrierung und innere Filtereffekte gesondert. Bei festem Achsenabschnitt bedeutet ein negatives R² größere Fehler als bei Vorhersage mit dem Mittelwert. Blindwert und Achsenabschnitt prüfen.

<a id="guide-88"></a>

### Stern–Volmer

![① Konzentration und Signal　② Einheit von [Q]　③ Dynamische Löschung　④ Berechnen](figs/de/guide-quenching.webp)

1. Wählen Sie Stern–Volmer unter **Verbindungsdaten → Photophysik**. Geben Sie bei ① Quencherkonzentration und Intensität oder Lebensdauer für mindestens drei Konzentrationen einschließlich null ein.
2. Prüfen Sie bei ② Einheit und Signalart und klicken Sie auf ④. Die Regression verwendet I₀/I oder τ₀/τ und gibt KSV in M⁻¹ an. Bei negativem R² mit festem Achsenabschnitt Blindwert und linearen Konzentrationsbereich prüfen.
3. Bei unabhängigen Belegen für dynamische Löschung geben Sie bei ③ die unverminderte Lebensdauer τ₀ (ns) ein und klicken auf ④, um kq zu bestimmen. Linearität allein belegt den Mechanismus nicht.

<a id="guide-102"></a>

### pKₐ, log S und Isotopenfeinstruktur vorhersagen

![① Aus Struktur　② pH　③ Neutraler Anteil　④ Daten exportieren…](figs/de/guide-estimate.webp)

1. `O=C(O)c1ccccc1` mit Strg+I einlesen. **Analyse → Dissoziation und Verteilung** zeigt unter ① für Benzoesäure pKₐ 3,7 und log S −1,3 mit 90 % Vorhersageintervallen.

2. In ② pH 3,75 eingeben und in ③ den Neutralanteil ablesen. Über pKₐ zeigt der Mauszeiger den Rechenwert. Neue Eingabe ersetzt die Schätzung. Mit ④ exportieren.

![① Auflösung　② Gaußprofil　③ Vereinte Komponenten　④ Peakanalyse exportieren…](figs/de/guide-profile.webp)

3. Coffein `Cn1cnc2c1c(=O)n(C)c(=O)n2C` einlesen. Unter **Isotopenmuster berechnen** [M + H]⁺ wählen, ① auf 30000, Schwelle auf 0,01 % und ② auf **Gaußprofil** setzen.

4. In ③ *m/z* 196,0901 doppelt anklicken und vier Anteile prüfen. Mit **Isotopologe** einzeln anzeigen. In ④ Peakbericht exportieren.

> [!NOTE]
> Prüfen Sie unter **Methode und Gültigkeitsbereich** die Eingabedaten und den Geltungsbereich. Halten Sie Vorhersagen und Messwerte getrennt.

<a id="guide-103"></a>

### Spektren zuordnen

![① Spektrum　② Typ　③ Zugeordnete Struktur　④ Zu Einträgen hinzufügen](figs/de/guide-channels.webp)

1. In `synthetic-record.chemdoc` unter **Verbindungsdaten → Gemessene Spektren** für beide Kurven dieselbe neue Charge (z. B. Demo-B) und dieselben Bedingungen angeben. Über **Spektren importieren…** gemeinsam `simulated-abs.tsv` und `simulated-em.tsv` wählen.

2. In ① markieren, in ② Absorption und Emission prüfen, in ③ dieselbe Struktur wählen. Nach ④ beide Kurven markieren und mit **Messung aus Peaks anlegen** die Stokes-Verschiebung prüfen. Für CIE 1931 nur Emission wählen. Mit **Anwenden** sichern. Vor Weitergabe Dateinamen und Messangaben prüfen. [Einheiten](#guide-118)

<a id="guide-118"></a>

### Intensitätseinheiten der Emission

![① Daten und Originaleinheit　② Intensitätsmaß](figs/de/guide-q-units.webp)

1. Wählen Sie in „Photophysik“ die Emission. Ersetzen Sie für diese Übung in der Simulation `simulated-em.tsv` die Überschrift Intensity durch `Emission (photons/s/nm)`. Fügen Sie die Daten in ① ein.

2. Prüfen Sie in ② „Photonen“. W/nm gibt die spektrale Leistung an. Prüfen Sie bei counts oder a.u. die Geräteeinstellung. Die Originaleinheit bleibt sichtbar.

3. Für CIE 1931 wird mit der Photonenenergie umgerechnet. 560 mAU und 0.56 AU bedeuten die gleiche Absorbanz. Der TSV-Export enthält die Originalwerte und Einheiten.

## 3D-Konformere und Computerchemie

<a id="guide-74"></a>

### 3D-Konformere ansehen und vermessen

![① 3D-Koordinaten aus Datei　② Konformer · Darstellung](figs/de/conformer.webp)

1. Öffnen Sie `lactic-acid-3d.sdf` über **Analyse → 3D-Konformere → 3D-Datei öffnen…**. Gespeicherte Koordinaten lassen sich ohne Zusatzmodul ansehen. Die 2D-Zeichnung bleibt unverändert.
2. Ziehen Sie bei ① zum Drehen, zoomen Sie per Mausrad und setzen Sie mit Home zurück. Wählen Sie nacheinander 2, 3 oder 4 Atome für Abstand, Winkel oder Diederwinkel. Bei ② wechseln Sie Konformer oder Darstellung.
3. Für die Erzeugung aus 2D legen Sie den passenden Ordner `OpenDraw-3D` neben `OpenDraw.exe`. Legen Sie die Stereochemie fest. ETKDGv3-Konformere werden per Kraftfeld optimiert. Vergleichen Sie ΔE nur innerhalb eines Laufs. Ohne R/S- oder E/Z-Angabe sind verschiedene Stereoisomere möglich. Das 3D-Fenster blendet dann die Kraftfeldwerte für ΔE aus und sperrt den Export der Kandidaten.

<a id="guide-117"></a>

### Ursprüngliche 3D-Koordinaten abrufen

![① Originales 3D-MOL　② Als geprüft markieren](figs/de/guide-q-3d.webp)

1. Öffnen Sie `lactic-acid-3d.sdf`. Prüfen Sie im Strukturmenü unter „Importprüfung“ Keilbindungen, Doppelbindungen und Stereogruppen. Die Zeichenfläche zeigt die 2D-Projektion.

2. Bei vorhandener 3D-Kopie exportiert ① die ursprüngliche Bindungstabelle und die Koordinaten mit neuem Kopf ohne SD-Felder. Bewahren Sie das Original auf. Bearbeitungen ändern die Kopie nicht.

3. ② ändert nur den Prüfstatus. Die AND-Gruppe lässt die absolute Konfiguration offen. Vor der Weitergabe können Sie die Kopie entfernen.

<a id="guide-83"></a>

### Molekülorbitale

![① Gasphase　② HOMO　③ Orbitalenergien　④ Exportieren…](figs/de/guide-orbital.webp)

1. Öffnen Sie `dimethyl-ndi.chemdoc` in einem Paket mit `OpenDraw-3D` und `OpenDraw-xTB`. Wählen Sie **Analyse → Molekülorbitale**, belassen Sie ① und klicken Sie auf **Berechnen**.
2. Die GFN2-xTB-Einzelpunktrechnung am Kraftfeldkonformer ergibt etwa −11,49 eV für das HOMO und −9,59 eV für das LUMO. Der Abstand beträgt 1,90 eV. Die Farben zeigen die Orbitalphasen.
3. Wechseln Sie bei ② das Orbital. Ziehen dreht beide Bilder, das Mausrad zoomt. Prüfen Sie die Besetzung unter ③. Rechnen Sie nach jedem Wechsel des Konformers oder ALPB-Mediums neu.
4. Wählen Sie bei ④ PNG, TSV, CUBE, XYZ oder eine Eingabedatei. Laden Sie Gaussian- oder ORCA-Protokolle über **Dateien importieren…**. Prüfen Sie Energien aus demselben Rechenschritt.

> [!NOTE]
> Orbitalenergien hängen von Methode, Konformation und Umgebung ab. Aus dem HOMO–LUMO-Abstand allein ergibt sich keine optische Bandlücke.

[SOMO](#guide-106)　[ESP](#guide-107)　[CUBE / Molden](#guide-108)　[XYZ](#guide-109)　[ALPB](#guide-110)　[ODMO](#guide-112)

<a id="guide-111"></a>

### Einzelpunkt oder Geometrieoptimierung

![① Aufgabe　② Rechenoptionen　③ Änderung der Lücke](figs/de/guide-q-task.webp)

1. Importieren Sie `O` mit Strg+I. In „Molekülorbitale“ wählen Sie unter ① eine Einzelpunktrechnung mit festen 3D-Koordinaten oder eine Optimierung mit beweglichen Atomen. Beide liefern Orbitale der Endgeometrie.

2. Aktivieren Sie unter ② „Elektrostatisches Potential abtasten“ und optimieren Sie in der Gasphase. In ③ ändert sich die Lücke für Wasser von 14.16 auf 14.39 eV. Prüfen Sie das Minimum mit einer Frequenzrechnung.

![① Orbitale zum Neuzeichnen　② Orbitalgitter　③ Eingabedatei](figs/de/guide-q-formats.webp)

3. Wählen Sie ① zum späteren Neuzeichnen oder ② für das CUBE-Gitter des gewählten Orbitals. Klicken Sie dann auf Exportieren. Esc schließt die Liste.

4. ③ schreibt eine Gasphasen-Eingabe für Gaussian oder ORCA. Starten Sie die Rechnung separat.

<a id="guide-104"></a>

### Gaussian und ORCA

![① Quantenchemie　② Importieren…　③ Strukturvorschau　④ Aufgabe　⑤ Exportieren…](figs/de/guide-external.webp)

1. Mit Strg+I `O` einlesen. Unter **Analyse → Verbindungsdaten** ① wählen. Die Koordinaten (Å) als `water.xyz` speichern, mit ② laden und ③ prüfen.

```
3
H2O
O 0 0 0
H 0.964 0 0
H -0.24 0.92 0
```

2. In ④ Optimierung, PBE0, def2-TZVP, q = 0 und Multiplizität 1 wählen. Über ⑤ GJF für Gaussian oder INP für ORCA exportieren. Für vertikale TD-DFT- oder TDA-Anregungen ein geschlossenschaliges Singulett in der Gasphase wählen und Zustandszahl angeben.
3. Dieses Programm separat ausführen. Nach regulärem Ende die vollständige `.log` oder `.out` über ② laden. Geometrie, Ladung, Gesamtspin und verfügbare HOMO/LUMO-, SOMO- oder α/β-Niveaus in den angegebenen Zeilen prüfen. **Zu Einträgen hinzufügen**, **Anwenden** und speichern.
4. Für ΔE (aktuell − Referenz) eine Referenz mit gleicher Struktur und gleichen Einstellungen wählen. ΔG erfordert zudem konvergierte Gasphasenoptimierungen, nur positive Schwingungsfrequenzen und identisches thermisches Modell, Temperatur und Druck. CSV / TSV über ⑤. [Orbitalbilder](#guide-83)

> [!WARNING]
> Gespeichert wird eine Zusammenfassung. Originalausgabe aufbewahren. Koordinaten allein liefern keine Energie. Für ein Minimum Schwingungsmoden prüfen. Nach Strukturänderungen neu rechnen. Ältere Versionen können neue Felder ablehnen.

<a id="guide-112"></a>

### Orbitale aus einem Eintrag neu zeichnen

![① ODMO prüfen…　② Orbitale neu zeichnen](figs/de/guide-q-replay.webp)

1. Berechnen Sie einen Einzelpunkt für `CCO` in der Gasphase. [Exportieren Sie ODMO](#guide-111), klicken Sie auf „Zu Einträgen hinzufügen“ und speichern Sie die Zeichnung.

2. Wählen Sie unter „Verbindungsdaten → Quantenchemie“ den Eintrag und über ① die passende `.odmo`-Datei. Bei Übereinstimmung stellt ② Ansicht und Orbitale ohne Neuberechnung wieder her. Der Eintrag bleibt bei Abweichungen erhalten.

3. Ein direkter Import im Orbitalfenster ist möglich. SHA-256 prüft den Inhalt. Prüfen Sie die Herkunft separat und vor der Weitergabe auch Koordinaten und Koeffizienten.

<a id="guide-106"></a>

### Radikale und Spin

![① spGFN2-xTB · α / β　② Multiplizität　③ Spinkanal　④ Anzeige und Export](figs/de/guide-mo-spin.webp)

1. Importieren Sie `[CH3]` mit Strg+I. Wählen Sie unter **Analyse → Molekülorbitale** bei ① spGFN2-xTB. Das Methylradikal ist ein Dublett. Prüfen Sie bei ② 2S + 1 = 2 und starten Sie die Rechnung.
2. Wechseln Sie bei ③ zwischen α und β und prüfen Sie Besetzung und Energien je Kanal. Öffnen Sie ④ und wählen Sie links **Spindichte** für die Differenz der beiden Elektronendichten.
3. Bei gewöhnlichem GFN2-xTB sind die Raumorbitale für beide Spins gleich. Die Kennzeichnung SOMO setzt eine Einfachbesetzung voraus. Prüfen Sie bei gebrochener Besetzung die Zahlenwerte.

> [!WARNING]
> Spinpolarisation ist hier auf Einzelpunkte in der Gasphase beschränkt. Mehrere Radikalzentren können unterschiedliche Gesamtspins ergeben. Prüfen Sie die Zuordnung. Das gepaarte Modell für 2S + 1 = 1 erfasst keine offenschaligen Singuletts.

<a id="guide-107"></a>

### Geometrieoptimierung und elektrostatisches Potential

![① Optimierung　② Rechenoptionen　③ Elektrostatisches Potential abtasten　④ Atomladungen und Dipolmoment](figs/de/guide-mo-esp.webp)

1. Importieren Sie `O` mit Strg+I. Wählen Sie unter **Analyse → Molekülorbitale** ① mit Gasphase und 2S + 1 = 1. Öffnen Sie ②, aktivieren Sie **Elektrostatisches Potential abtasten** und starten Sie die Rechnung.
2. ③ zeigt die xTB-Werte auf der Van-der-Waals-Oberfläche, rot für negative, blau für positive Werte. Wählen Sie unter **Anzeige und Export** links **Atome und Bindungen** und aktivieren Sie **Ladungen anzeigen** und **Dipolrichtung**.
3. Prüfen Sie bei ④ Koordinaten (Å), Partialladungen (e) und Dipolmoment (D). Der Pfeil zeigt von − nach +. TSV enthält die ursprünglichen und optimierten Koordinaten, XYZ die optimierte Geometrie.

> [!NOTE]
> Ob die optimierte Struktur ein Minimum ist, muss eine Frequenzanalyse klären. Partialladungen sind methodenabhängig. Bei Ionen hängt das Dipolmoment auch vom Koordinatenursprung ab.

<a id="guide-108"></a>

### CUBE und Molden einlesen

![① Koordinateneinheit　② Datentyp　③ Isowert　④ PNG…](figs/de/guide-mo-file.webp)

1. Exportieren Sie im vorigen Beispiel das LUMO rechts als CUBE. Öffnen Sie die gespeicherte Datei `.cube` unter **Molekülorbitale → Dateien importieren…**.
2. Prüfen Sie bei ① die Einheit für Achsenvektoren und Ursprung, bohr oder Å. Wählen Sie bei ② ψ · MO und variieren Sie ③ für die Isofläche. Wählen Sie Elektronendichte, ESP oder NTO nur bei gesicherter Zuordnung.
3. Speichern Sie das Bild über ④. Bei `.molden` können Sie Orbitale auswählen. Prüfen Sie zuerst Spin, Energie und Besetzung. Nur bestimmte Basisdarstellungen werden unterstützt. Enthält Ene Besetzungen oder bleibt seine Bedeutung unklar, erscheinen Rohwerte ohne eV.

> [!NOTE]
> Die schreibgeschützte Vorschau ändert weder Zeichnung noch Archiv. Der Datentyp ändert nur die Beschriftung, ohne Umrechnung. Linien beruhen auf Abständen. Erreicht die Isofläche den Rand, vergrößern Sie das Ausgangsgitter.

<a id="guide-109"></a>

### Metallkomplexe aus Koordinaten

![① Dateien importieren…　② Multiplizität　③ Gesamtladung　④ Berechnen](figs/de/guide-mo-metal.webp)

1. Speichern Sie das Beispiel (Å) als `cucl4.xyz`. Wählen Sie **Analyse → Molekülorbitale** und importieren Sie die Datei mit ①.

```
5
CuCl4 demo
Cu 0 0 0
Cl 1.3 1.3 1.3
Cl 1.3 -1.3 -1.3
Cl -1.3 1.3 -1.3
Cl -1.3 -1.3 1.3
```

2. Setzen Sie ② 2S + 1 = 2 und ③ q = −2. Prüfen Sie Koordinaten, Koordination, Oxidationsstufe und Spin. Bestätigen Sie beides und klicken Sie auf ④. 3D-MOL und SDF müssen alle H-Atome enthalten.

> [!WARNING]
> Nur für unterstützte einkernige Systeme und Gasphasen-Einzelpunkte. Die idealisierten Koordinaten belegen weder eine stabile Geometrie noch den Spin des Grundzustands.

<a id="guide-110"></a>

### Konformere und Medien vergleichen

![① Struktur / Konformer　② Lösungsmittel　③ Exportieren… TSV　④ Energieniveaus vergleichen](figs/de/guide-mo-series.webp)

1. Importieren Sie `CCO` mit Strg+I. Öffnen Sie **Analyse → Molekülorbitale**. Wählen Sie unter **Rechenoptionen** den Umfang **Alle Medien** und starten Sie eine Einzelpunktrechnung.
2. Prüfen Sie bei ① und ② dasselbe Ethanolkonformer in der Gasphase und in sechs ALPB-Lösungsmitteln. Exportieren Sie die TSV-Tabelle bei ③ und öffnen Sie ④ für die Orbitalenergien (eV). Die Gesamtenergie ist in Eₕ angegeben. Die Tabelle enthält höchstens 48 Zeilen. Das Diagramm zeigt die letzten 12. α und β bleiben zusammen. Beim Abbruch entfällt die neue Serie.
3. Bei **Alle Konformere** folgt die Nummerierung der anfänglichen Kraftfeldenergie. Unter **Anzeige und Export** können Sie ein Einzelbild mit transparentem Hintergrund als PNG ausgeben.

> [!NOTE]
> Bei gleichen Bedingungen kann das Fenster Ergebnisse wiederverwenden. Exportieren Sie benötigte Daten vor dem Schließen. Prüfen Sie vor Vergleichen Methode, Ladung, Spin und Geometrie.

<a id="guide-113"></a>

### Energieniveaus und Fragmentladungen

![① Gauß-Breite　② Export　③ Niveauabstände](figs/de/guide-q-levels.webp)

1. Öffnen Sie `dimethyl-ndi.chemdoc` und berechnen Sie einen [Einzelpunkt in der Gasphase](#guide-83). Unter „Rechenauswertung → Niveauverteilung“ setzen Sie ① auf σ = 0.15 eV. Gewichten Sie nach Orbitalzahl oder Besetzung.

2. Über ② TSV oder SVG exportieren. Die HOMO–LUMO-Lücke bei ③ beträgt 1.8973 eV. Die Breite ändert nur die Kurve. Das Gauß-Integral im sichtbaren Bereich kann leicht von der Trapezsumme der exportierten Werte abweichen.

3. Geben Sie in „Fragmentladungen“ `1, 2, 4-6` ein, um die Partialladungen dieser Atome zu summieren. Formalladungen stehen separat.

<a id="guide-114"></a>

### Geometrie und Bindungsordnungen

![① RMSD nach Überlagerung　② Atomnummern　③ Wiberg-Index](figs/de/guide-q-geometry.webp)

1. Öffnen Sie nach der [Optimierung von Wasser](#guide-111) „Geometrie und Bindungsordnungen“. ① zeigt die quadratisch gemittelte Ortsabweichung nach Abzug von Translation und Rotation.

2. Geben Sie in ② `2, 1, 3` ein. Der H–O–H-Winkel ändert sich von 104.0° auf 107.3°. Zwei Nummern ergeben einen Abstand, vier einen Diederwinkel.

3. Die WBO für O–H in ③ beträgt 0.920. Nicht ausgegebene Paare bleiben leer. Bei erfasstem Potenzial zeigt „Elektrostatisches Potenzial“ Quantile der Oberflächenpunkte.

<a id="guide-115"></a>

### Orbitalprofile untersuchen

![① Kolokalisation　② Schnittebene　③ Atompaar](figs/de/guide-q-profile.webp)

1. Öffnen Sie „Orbitalprofile“ für HOMO und LUMO aus dem [Niveaubeispiel](#guide-113). ① liegt bei etwa 0.54 und beschreibt die räumliche Überdeckung der Orbitaldichten. Daraus folgt keine Übergangsintensität.

2. Wählen Sie in ② XY, XZ oder YZ und bewegen Sie den Regler. `1, 2` in ③ zeigt die Dichte zwischen den Kernen. Exportieren Sie Daten als TSV oder die Kurve als SVG.

3. Benachbarte Niveaus im Abstand von höchstens 0.001 eV bilden eine Gruppe. Nur vollständige Gruppen werden aufsummiert. Verwenden Sie dieselbe Gitterweite.

<a id="guide-116"></a>

### Fragmentladungen von Konformeren

![① TSV-Export　② Fragmentnummern　③ Ladungsdifferenz](figs/de/guide-q-fragment.webp)

1. Importieren Sie `CCCCCC` mit Strg+I. Berechnen Sie unter „Rechenoptionen“ mit „Alle Konformere“. Nehmen Sie Zeile eins als Referenz. Wechseln Sie von „Nach Element gruppieren“ zu „Fragmentladungen“.

2. Geben Sie `2, 3` in ② ein. Konformere gleicher Herkunft und Atomreihenfolge teilen die Nummern. Ordnen Sie bei separaten Einträgen die Atome nach Elementen und Isotopen der Referenz zu. Leere Zeilen entfallen.

3. Lesen Sie Δq in ③ ab und speichern Sie über ①. Vergleichen Sie passende Bedingungen. Differenzen der Gesamtenergie erfordern zusätzlich dasselbe Molekül.

## Export, Office und MCP

<a id="guide-34"></a>

### Grafik exportieren

![① Format　② Bereich　③ Bildauflösung　④ Hintergrund　⑤ Ausgabebreite　⑥ Exportieren](figs/de/export.webp)

Die Ausgabebreite entspricht zunächst der Originalgröße. Wählen Sie eine Spaltenbreite des Dokumentstils oder geben Sie 0,1–200 cm einschließlich Rand ein. PNG, TIFF, PDF, SVG und EMF werden proportional skaliert. Prüfen Sie den kleinsten Schriftgrad einschließlich der Indizes und die dünnste Linie. Das Original bleibt unverändert. Die Auflösung ändert nur die Pixelzahl der Rasterbilder. Unter **Abbildung prüfen** die Mindestwerte für Grundschrift und Linien nach Zeitschriftenvorgabe einstellen. Indizes werden separat ausgewiesen. **Anzeigen** führt zur Zeichnung. Die **Graustufenvorschau** ändert die Ausgabe nicht.

1. Mit `Esc` Auswahl aufheben oder **Ganze Zeichenfläche** wählen. Für einen Ausschnitt alle nötigen Atome, Texte und Pfeile auch mehrerer Moleküle oder Datensätze einrahmen.
2. `Strg+E` / **Datei → Exportieren…** nutzt bei Auswahl **Nur Auswahl**, sonst alles. Format, Umfang und Vorschau prüfen. Format, Auflösung, Hintergrund und SDF-Gruppierung bleiben nach Export gespeichert.
3. Maße und Spaltenbreite, bei PNG/TIFF Pixel und dpi, bei Strukturen Datensätze, Zeilen und Verluste prüfen. Mit **Exportieren…** Ort und Namen wählen, dann im Zielprogramm prüfen.

| Format | Zweck | Optionen und Grenzen |
| --- | --- | --- |
| PNG `.png` | Zeitschriften | 150, 300, 600 (Standard) oder 1200 dpi. Transparent oder weiß. Über 12.000 px je Seite sinken die dpi. |
| TIFF `.tif` | TIFF-Vorgabe | Nur weiß. PNG-Grenzen. Verlustfreies LZW mit dpi. |
| PDF `.pdf` | Druck | Eine Seite in Ausgabegröße. Schriften eingebettet, Text wählbar. Fehlende Zeichen als Bild mit Hinweis. |
| EMF `.emf` | Office | Skalierbar, physische Größe. Doppelklick in Word oder PowerPoint für Windows mit `Strg+J`, siehe [In Word und PowerPoint bearbeiten](#guide-37). |
| SVG `.svg` | Satz | Transparenter oder weißer Hintergrund. Unter **SVG-Text** Schriften beibehalten oder vereinheitlichen. Für editierbaren Text in Illustrator oder Inkscape **In Pfade umwandeln** ausschalten. Pfade fixieren die Zeichenform. |
| CDXML `.cdxml`, CDX `.cdx` | ChemDraw | Strukturen, Stile, Farben, Klammern und Grafiken austauschen. CDX ist binär. Für Radikale oder Elementlisten empfiehlt sich CDXML. Siehe [ChemDraw-Dateien öffnen und prüfen](#guide-58). Pfeile, Text und Bindungen prüfen. Doppelbindungen ohne festgelegte Geometrie in konjugierten Makrocyclen können gekreuzt erscheinen. |

**Beispiel.** `figure-text.chemdoc` ganz als weißes SVG ausgeben. Pfeile, Bedingungen, Ausbeuten und hochgestelltes ¹³C prüfen. PNG mit 600 dpi, effektive dpi prüfen. Ungerundete Maße können 1 px von Vorschau-cm abweichen. Bei Überschreitung Bereich verkleinern oder Vektor wählen. Kein Raster.

`Strg+P` druckt. Die Zeichnung steht in Originalgröße in der Mitte einer A4-Seite und wird nur verkleinert, wenn sie nicht passt. Papier, Ausrichtung und Größe wählen Sie im Dialog. Vor dem Drucken Vorschau in **Datei → Drucken…** prüfen.

<a id="guide-35"></a>

### Strukturen austauschen

![① Format　② Datensatzbildung　③ MOL](figs/de/sdf.webp)

![① SDF　② Datensatzbildung　③ MOL](figs/de/sdfSplit.webp)

**Zwei SDF-Varianten.** `Salt-01` aus [Salze und Gruppen](#guide-32) zweimal exportieren und neu öffnen. **Je Datensatz** ergibt 1 Eintrag mit Na⁺, Cl⁻, Name und Charge. **Nach Zusammenhang** ergibt 2 Einträge mit `Batch`, ohne Salznamen oder Identitätsfelder wie CAS. Das Original bleibt erhalten.

| Format | Zweck | Optionen und Grenzen |
| --- | --- | --- |
| MOL `.mol` | 2D-Strukturen | **MOL-Version → Auto / V2000 / V3000**. Eine Tabelle für alle Fragmente. Bei einem vollständigen Datensatz ist der Name in Zeile 1 möglich. Keine eigenen Felder, Texte oder Pfeile. |
| SDF `.sdf` | Bibliotheken und Felder | **MOL-Version + Datensatzbildung**. Salze und Gemische zusammenhalten oder in Komponenten teilen. Keine Texte oder Pfeile. |
| SMILES `.smi` | Stapelaustausch | Eine Zeile je Datensatz, Name optional. Keine sonstigen Felder, Anordnung oder Koordinaten. |

**Vier Prüfungen vor dem Austausch**

- V3000 für koordinative Bindungen, bestimmte Stereogruppen, zu lange Koordinaten oder mehr als 999 Atome oder Bindungen nach Auflösen von Kürzeln und nötigen H. Wenn V2000 sperrt, Vorschau lesen. **Auto** wählt je Datensatz.
- Fette, parallel schraffierte und gestrichelte Bindungen werden in MOL/SDF einfache Linien. Keile und Wellen bleiben möglich. Für Stile native Datei beilegen.
- Für Geometrie- oder Kokristallangaben ganze SDF-Datensätze nutzen. Fragmente können Namen und IDs verlieren oder gesperrt sein. Bei **Stereodaten exportieren** Original prüfen, im Zweifel **Abbrechen**.
- Veraltete Suchnamen und verfolgte Kennungen entfallen. Bei Zeichnungsnamen **Veraltete Namen → Neu erzeugen** und prüfen oder einmalig **Veraltete Namen auslassen / Veraltete Namen einschließen**. Automatische Namen mit ganzer Struktur markieren. Pfeile enthalten verknüpfte Bedingungen.

<a id="guide-36"></a>

### Zwischenablage

![① Bild　② Weitere Formate](figs/de/quick.webp)

Fokus auf die Zeichenfläche setzen. In Text- und Datenfeldern gelten Befehle meist dem Text. Sonst wird die Auswahl kopiert. Ohne Auswahl erfassen `Strg+C` und `Strg+J` die ganze Zeichnung.

Die Auswahl unter **Bild kopieren → Bild / Bearbeitbares Objekt** kopiert sofort und setzt die Haupttaste. **Weitere Formate** kopiert Textformate. Die Kürzel bleiben gleich. Bei seiteninterner Kopie vor externem Einfügen die Systemzwischenablage erneut versuchen.

| Ziel | Vorgehen |
| --- | --- |
| Festes Office-Bild | `Strg+C` / **Bearbeiten → Bild kopieren**. Windows bietet EMF und PNG gleichzeitig an. Das Zielprogramm wählt. |
| Kopie in OpenDraw | `Strg+C`, Seite wechseln, Ziel ansteuern, `Strg+V`. Interne Strukturdaten haben Vorrang. Die Kopie übernimmt die Zielbindungslänge und bleibt auf einer nahen freien Stelle markiert. Ganze Datensätze werden eigenständig kopiert. |
| Analogon auf der Seite | Ganzes Molekül wählen, `Strg+D` (**Auswahl duplizieren**). Eigener Text bleibt, die automatische Nummer entfällt. |
| Verschieben | `Strg+X`, dann `Strg+V`. Bei Verknüpfungen ziehen oder Pfeiltasten nutzen. Bei Fehlern oder Änderungen an Auswahl oder Dokument bleibt das Original. Ohne Auswahl kopiert `Strg+X` nur die Zeichnung. |
| Aus anderer App | ChemDraw-Zeichnung oder Rohtext (SMILES, InChI, MOL, SDF, RXN, CDXML) kopieren und auf der Zeichenfläche `Strg+V` drücken. Eine Bitmap reicht nicht für Strukturdaten. `Strg+Shift+V` spiegelt vertikal. |
| → ChemDraw | `Strg+C` enthält ein bearbeitbares ChemDraw-Format. Für reine Textziele **Bearbeiten → Kopieren als → CDXML-Text (ChemDraw)** nutzen. |
| Klartext | Nur Text wählen und per Rechtsklick **Text kopieren**. Für Strukturen **Bearbeiten → Kopieren als → SMILES / MOL-Text / InChI / InChIKey**. **SVG-Code** braucht Atome in Auswahl oder Zeichnung. |

Kopierte SMILES verbinden Fragmente mit Punkten in einer Zeile. Für benannte Zeilen je Datensatz `.smi` exportieren. Koordinative Bindungen, relative Konfigurationen oder undefinierte Gruppen können Standardkennungen verhindern. Dann native Datei oder passendes MOL/SDF nutzen.

<a id="guide-37"></a>

### In Word und PowerPoint bearbeiten

![① Aktivieren　② Vollständige Diagnose](figs/de/office.webp)

1. OpenDraw für Windows im normalen Konto aus einem festen Ordner starten. In **Datei → Einstellungen… → Word / PPT per Doppelklick bearbeiten…** auf **Aktivieren** klicken, Pfad und Startprüfung kontrollieren. **Diese Version nutzen** gilt auch für ältere eingebettete Objekte. Beim ersten `Strg+J` stehen **Aktivieren und kopieren / Nur Bild kopieren** zur Wahl.
2. Struktur und Text markieren, `Strg+J` / **Bearbeiten → Bearbeitbares Objekt kopieren** nutzen und in Word oder PowerPoint für Windows mit `Strg+V` einfügen. Leeres Objekt in Office unter Einfügen → Objekt als `OpenDraw 结构式` anlegen.
3. Objekt doppelklicken und Zieldokument oben prüfen. Nur dieses Objekt ist bearbeitbar. Registerkarten, Neu und Öffnen sind nicht verfügbar. Abgelegte Strukturdateien werden dem Objekt hinzugefügt.
4. Sichtbar ändern. **Dokument aktualisieren** oder `Strg+S` schreibt sofort zurück. Normales Schließen oder **Schließen und aktualisieren** aktualisiert ebenfalls. Separate `.chemdoc` über **Datei → Kopie als Datei speichern…** / `Strg+Shift+S` sichern.
5. In Office Änderung prüfen, `.docx` oder `.pptx` speichern und vor Weitergabe neu öffnen und doppelklicken. Auch Empfänger benötigen die OpenDraw-Zuordnung.

**Änderungen verwerfen und schließen** behält den letzten übertragenen Stand einschließlich früherer `Strg+S`-Änderungen. Bei Lesefehler, Verbindungsabbruch oder Schreibfehler zuerst separat sichern. Vor erneutem Einbetten das Office-Dokument prüfen.

<a id="guide-38"></a>

### Office-Diagnose

| Symptom | Zuerst prüfen |
| --- | --- |
| Office zeigt nur ein Bild | Vom Original erneut mit `Strg+J` kopieren, ohne **Nur Bild kopieren**, dann einfügen. Bereits eingefügte PNG, EMF und SVG werden durch die Zuordnung nicht umgewandelt. |
| Alte Version startet | Nach Umzug oder Update unter **Datei → Einstellungen… → Word / PPT per Doppelklick bearbeiten…** Einstellungen, Starttest und **Details** prüfen. Ggf. Office schließen, gewünschte Version im Explorer starten und **Diese Version nutzen / Erneut aktivieren** wählen. |
| Nur abgeleitet, 32-Bit-Office verweist anderswohin oder Startfehler | Hinweis notieren. Erst Teststruktur in leeres Office-Dokument einfügen und doppelklicken. Bei Bedarf vollständig prüfen. |
| Start trotz Deaktivierung | Nach **Deaktivieren** kann die systemweite Zuordnung greifen. Umfang prüfen. **Für alle Benutzer entfernen…** benötigt Administratorrechte und betrifft andere. |

Ein normales Konto reicht meist. Mit Administratorrechten vorher Hinweis lesen. Aktivieren kann Benutzer- und Systemzuordnung ändern. Für Bilder `Strg+C`.

#### Vollständige Diagnose…

> [!WARNING]
> **Arbeit und benötigte Zwischenablage vorher sichern.** Die Diagnose ersetzt den Inhalt durch eine Teststruktur und registriert diese statt der bisherigen Version. PowerPoint zeigt kurz ein Testfenster. Für Pfad und Status genügt **Datei → Einstellungen… → Word / PPT per Doppelklick bearbeiten…**.

1. Im normalen Fenster **Hilfe → Word- / PPT-Diagnose…** oder in den Einstellungen **Vollständige Diagnose…** öffnen. Folgen lesen, dann **Diagnose starten**.
2. Einfügen, Einbetten, Doppelklick, Rückschreiben, Speichern und Öffnen prüfen. Über **Im Hintergrund fortsetzen** später zur Hilfe zurückkehren. Schließen stoppt nicht. **Stopp** wählen und Bereinigung abwarten.
3. **Bestanden / Fehlgeschlagen / Unbestätigt / Nicht ausgeführt** unterscheiden. **Abgeleitet / Referenz** zählen nicht als gemessener Erfolg. **Ergebnisse kopieren · Berichtsordner öffnen · Erneut ausführen**. Geteilte Berichte enthalten keine temporären Office-Dateien oder lokalen Detailprotokolle.

<a id="guide-39"></a>

### MCP-Client verbinden

Windows-x64-MCP-Paket vollständig in einen festen Ordner entpacken. OpenDraw darf geschlossen bleiben. Im Ordner mit `runtime` und `mcp` in PowerShell ausführen.

```powershell
.\runtime\node.exe .\mcp\config.mjs
```

Die Ausgabe zeigt nur die lokale Konfiguration. `opendraw` zu `mcpServers` hinzufügen, andere Dienste behalten. Befehl und Argument sind `runtime\node.exe` → `mcp\server.mjs`. Nach Verschieben beide Pfade neu erzeugen. Vor Weitergabe Benutzername und Pfade entfernen.

Mit installiertem Codex CLI alternativ im selben Ordner registrieren. Nur eine Methode verwenden.

```powershell
codex mcp add opendraw -- (Resolve-Path .\runtime\node.exe).Path (Resolve-Path .\mcp\server.mjs).Path
```

Dienst neu laden und neun Werkzeuge prüfen. Namen in App oder Offline-Handbuch kopieren. CCO benennen, dann Formel und Masse analysieren lassen. Beide Aufrufe nutzen `{"format":"smiles","structure":"CCO"}`.

| Werkzeug | Eingabe und Ergebnis |
| --- | --- |
| `opendraw_name_structure` | Einzelbenennung. Standard `mode` = `systematic`, alternativ `biochemical`. CCO → 乙醇 / ethanol · `ruleVersion` = 22. |
| `opendraw_structure_from_name` | `{"name":"(S)-2-羟基丙酸"}` erzeugt die Struktur offline. Die Antwort enthält normalerweise `mol`, bei expliziter η⁵-Bindung oder Koordinationsgeometrie `sdf`. |
| `opendraw_analyze_structure` | CCO-Formel, Ladung, mittlere molare und monoisotopische Masse — `C2H6O` · 0 · 46.069 g·mol⁻¹ · ≈46.041865 Da. SMILES / InChI / InChIKey. `null` → `warnings`. Ionen-*m/z* berücksichtigt Ladung und Elektronenmasse. |
| `opendraw_create_document` | `"output":"chemdoc"` angeben. `structuredContent.chemdoc` unverändert als `.chemdoc` in UTF-8 speichern. Mit `Strg+O` öffnen. |
| `opendraw_name_batch` | 1–16 `records`, Modus je Eintrag. Summen und `rows` in Eingabereihenfolge. Siehe [Mehrere Namen berechnen](#guide-40). |
| `opendraw_structures_from_names` | Chinesische oder englische Namen als `names` senden. Die Strukturen folgen in gleicher Reihenfolge. |
| `opendraw_analyze_batch` | Mit `tasks` für die `records` unter anderem Eigenschaften, HRMS und Verschiebungen berechnen. |
| `opendraw_spectra_batch` | `emission` und optional `absorption` liefern Integral, CIE-1931-Koordinaten und Peaks. |
| `opendraw_reactions_batch` | Schritte aus `rsmi` oder `rxn` prüfen und zugeordnete Atome vergleichen. |

<a id="guide-40"></a>

### Mehrere Namen berechnen

Diese Argumente an `opendraw_name_batch` senden.

```json
{
  "records": [
    {"format":"smiles","structure":"Cl[Mg]c1ccccc1"},
    {"format":"smiles","structure":"NCC(=O)NCC(=O)O","mode":"biochemical"},
    {"format":"smiles","structure":"C.Cl"}
  ]
}
```

Erwartet wird `structuredContent` → `total` 3, `succeeded` 2, `failed` 1. Zeile 1 ist Phenylmagnesiumchlorid, Zeile 2 Glycylglycin. Zeile 3 hat `ok` = `false`, weil kein basischer Stickstoff zur Salzbildung erkannt wurde. `index` beginnt bei 1. Eine Sprache genügt als Erfolg. Vor Übernahme `names.zh`, `names.en`, `reasons`, `warnings` einzeln prüfen.

**Eingabegrenzen und Abhilfe**

- Rohtext in `structure`. Für `smiles` eine Zeile ohne Namen, Leerzeichen oder CXSMILES. Für `mol` eine vollständige Tabelle bis `M  END`. Für `sdf` ein Datensatz bis `$$$$`, Leerzeilen zwischen Datenfeldern. Weitere Datensätze in getrennte Array-Einträge aufteilen.
- Je Eintrag 256 Atome, 512 Bindungen, SMILES bis 4.096 Zeichen. Pro MOL/SDF und für alle Strukturtexte zusammen jeweils 131.072 UTF-16-Codeeinheiten. Lese- und Namensfehler sind je Zeile möglich. Falsche Parameter, Gesamtgrenze, Abbruch und Zeitüberschreitung betreffen den Aufruf.
- Pro Dienst 2 parallele Aufgaben, 8 mit Warteschlange, je 15 s einschließlich Wartezeit. Je Anfrage und Antwort höchstens 2 MiB (UTF-8-JSON). Bei voller Warteschlange später erneut versuchen, bei Zeit- oder Größenlimit kleinere Stapel wählen. Fehlen Werkzeuge, MCP-Paket und beide absoluten Pfade prüfen.
- Der Dienst verarbeitet Eingaben lokal im Speicher über stdio. Kein Netzwerkport, direkter Zugriff auf Zeichnung, Zwischenablage oder Pfade und keine automatische Dateispeicherung. Bei Cloud-Modellen steuert der Client Übermittlung und Aufbewahrung von Strukturen, SDF-Feldern und Ergebnissen.

Im Stammverzeichnis des MCP-Pakets mit Python ab 3.10 `python -B python/example.py` ausführen. Je Zeile `ok`, `partial` und ggf. `errors` prüfen. `app.document_text("CCO")` liefert den Dateitext. Bei Stapelfehlern enthält `OpenDrawBatchError.completed` die schon erhaltenen Zeilen.

<a id="guide-68"></a>

### Exportbereiche und Stapelexport

![① Auswahl hinzufügen　② Dateiname　③ ZIP exportieren　④ Anwenden](figs/de/batch-pictures.webp)

1. Wählen Sie einen Text oder Pfeil und öffnen Sie **Bearbeiten → Format übertragen**. Wählen Sie **Format kopieren**, markieren Sie die Ziele oder nutzen Sie **Gleichartige Objekte auswählen** und dann **Format anwenden**.
2. Markieren Sie ein Molekül in `series.chemdoc` und fügen Sie es unter **Datei → Exportbereiche und Stapelexport** mit ① hinzu. Wählen Sie für ② `Figure 1`, PNG, 4,2 cm und 600 dpi. Kontrollieren Sie Schrift und Strichstärke in der [Abbildungsprüfung](#guide-34).
3. Mit ③ erhalten Sie Abbildungen und Verzeichnis als ZIP. Zum Behalten der Bereiche zusätzlich ④ wählen und `.chemdoc` speichern. Bereiche folgen den Objekten. Nach dem Löschen der Objekte den Bereich neu festlegen.

<a id="guide-69"></a>

### Kopien speichern, wiederherstellen und teilen

![① Momentaufnahme speichern　② Nur aktuelles Dokument　③ Als Kopie öffnen](figs/de/snapshot.webp)

1. Öffnen Sie **Datei → Verlauf und Wiederherstellung → Lokaler Verlauf**. Geben Sie bei ① `Scheme A` ein und speichern Sie den Stand. Prüfen Sie ihn unter ② und öffnen Sie ihn mit ③ in einem neuen Tab. Manuelle Stände enthalten Versuchsdaten und bleiben bis zum Löschen. Bei aktivierter Automatik bleiben die letzten 10 je Dokument.
2. Behalten Sie die vollständige `.chemdoc`. Prüfen Sie vor **Kompatible Kopie speichern**, was entfällt. Ältere Programme können das Original eventuell nicht öffnen. Nach CDX- oder CDXML-Import Bericht und Atompaare prüfen.
3. Unter Windows kopiert Strg+C ein Bild, Strg+J ein bearbeitbares Word / PPT-Objekt. Prüfen Sie die Zusatzfelder. Versuchsprotokolle, Spektren und lokaler Verlauf werden nicht eingebettet.

<a id="guide-82"></a>

### Nach Einlesen vergleichen

![① Format　② Nach Einlesen vergleichen　③ Exportieren…](figs/de/guide-readback.webp)

1. Öffnen Sie `aspirin.chemdoc`, drücken Sie `Strg+E` und wählen Sie bei ① CDXML. Auch CDX, MOL, SDF, RXN und SMILES lassen sich prüfen.
2. Öffnen Sie ② und vergleichen Sie Original und erneut eingelesene Struktur. Aspirin enthält 13 schwere Atome und 13 Bindungen. Prüfen Sie Stereochemie, Gruppen und Datenfelder.
3. Bei Abweichungen ändern Sie Format oder Umfang vor dem Klick auf ③. Behalten Sie die Originaldatei `.chemdoc` und prüfen Sie das Layout im Zielprogramm.

**CDX / CDXML** Ein einzelner Text je Seite ist mit dem Pfeil bearbeitbar, wenn er ihm ausdrücklich zugeordnet ist und mittig nahe am Pfeil liegt. Mehrere oder unklare Texte bleiben an ihrer Position. Beim Export mit **Nach Einlesen vergleichen** Bedingungen, Textstil und Reihenfolge an Kreuzungen prüfen. Stöchiometriewerte und Ansatzplanung in `.chemdoc` sichern.

<a id="guide-105"></a>

### Kompatible Kopie speichern

![① 1.0.43　② Kopie speichern](figs/de/guide-compat.webp)

1. Unter **Hilfe → Über OpenDraw** Build und **Mindestens erforderlich** prüfen. Auch 1.0.44 hat mehrere Builds. **Word- / PPT-Diagnose…** zeigt das per Doppelklick gestartete Programm.

2. Original von `reaction-worksheet.chemdoc` behalten. Unter **Datei → Kompatible Kopie speichern** ausgelassene Inhalte prüfen, ① markieren und ② anklicken. Die Kopie für 1.0.43 fixiert die Bedingungen. Stöchiometrie und Atomzuordnung bleiben im Original. Kopie in der Zielversion öffnen. Zeichnungen mit 3D-Kopie, Spektraleinheiten oder erweiterten Rechendaten benötigen einen kompatiblen Build wie 2.0.0 16C. Geladene Elementlisten und die automatische Ringausrichtung nach Änderungen erfordern 16D.

Die kompatible Kopie enthält keine Versuchsprotokolle. Um [Berechnungen zur früheren Struktur](#guide-104) zu behalten, bewahren Sie das Original auf und öffnen Sie es mit OpenDraw 2.0.0 oder neuer.

## Tastenkürzel und Hilfe

<a id="guide-41"></a>

### Hilfe und Rückmeldung

![① Befehl suchen　② Illustriertes Handbuch　③ Word- / PPT-Diagnose](figs/de/help.webp)

Öffnen Sie ① **Befehl suchen…** oder drücken Sie `Strg+Shift+P`. Suchen Sie nach Befehl, Werkzeug oder Tastenkürzel. `B` findet das Benzolwerkzeug, `Br` Brom. Mit ↑ und ↓ auswählen, mit `Enter` ausführen oder mit `Esc` schließen.

**Hilfe → Tastenkürzel und Bedienung** (`F1`) zeigt Gesten und erlaubt eigene Atomtasten. Version und Lizenzen unter **Über OpenDraw → Drittlizenzen**. `OpenDraw-Manual.html` auf einen anderen Rechner kopieren und per Doppelklick offline lesen.

#### Kurzreferenz

| Aufgabe | Tastenkürzel |
| --- | --- |
| Registerkarten | `Strg+N` Neu · `Strg+O` Öffnen… · `Strg+S` Speichern · `Strg+Shift+S` Speichern unter… · `Strg+W` Tab schließen · `Strg+Shift+L` Geöffnete Datei suchen |
| Ansicht | `Strg+,` Einstellungen · `Strg+Shift+D` Strukturperspektive · `Strg+Shift+P` Befehl suchen |
| Dateien und Suche | `Strg+I` Importieren · `Strg+Shift+N` Struktur nach Namen suchen… · `Strg+Shift+F` Teilstruktursuche… · `Strg+E` Exportieren… · `Strg+P` Drucken… |
| Bearbeiten | `V` Auswählen · `Strg+A` Alles auswählen · `Strg+D` Auswahl duplizieren · `Strg+X` Ausschneiden · `Strg+V` Einfügen · `Strg+Z` Rückgängig · `Strg+Y` Wiederholen |
| Office | `Strg+C` Bild kopieren · `Strg+J` Bearbeitbares Objekt kopieren |
| Struktur | `Strg+K` Benennungsübersicht · `Strg+Shift+K` Struktur bereinigen · `Strg+Shift+X` Reaktion oder Route ordnen |
| Gruppieren | `Strg+G` Gruppieren · `Strg+Shift+G` Gruppierung aufheben · `Strg+←/↑/→/↓` Pfeil und Strukturkopie anfügen |
| Ansicht | `Strg+0` An Fenster anpassen · `Strg+1` Originalgröße (100 %) · `Strg+2` Auf Auswahl zoomen · `Strg+3` Bereich vergrößern · `Strg+4` Vorherige Ansicht · Leertaste + Ziehen |
| Text | `T` Text · `Strg+Enter` Fertig · `Esc` Abbrechen · `Strg+H` Text suchen und ersetzen · `Strg+Z` Stapel rückgängig |

#### Problem melden

Mit Beispiel oder Minimalzeichnung nachstellen. Interne Fehler aus **Hilfe → Fehlerprotokoll…** kopieren. Protokolle bleiben lokal und werden nicht automatisch gesendet. Version, Schritte, Soll und Ist angeben. Bei Namen Struktur, Sprache, System und Meldung ergänzen. Vor GitHub Issues Benutzernamen, Pfade, unveröffentlichte Strukturen, Datenfelder und persönliche Berichtsdaten entfernen.
