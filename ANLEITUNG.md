# Aufmaß-App (Stufe 1: Zeichen-App)

Stand: 08.12.2026. Auftrag: Plaud-Diktat vom 08.12.2026, 17:57 ("Anforderungsgespräch: Baustellenaufmaß-App für Handskizzen").

## Wofür
Handskizzen und Aufmaße auf dem Android-Tablet mit Stift zeichnen und direkt als PDF und PNG in den Projektordner auf SharePoint speichern. Ersetzt das Skizzieren in MemoMeister.

## Bedienung
| Knopf | Wirkung |
|---|---|
| Freihand | Zeichnet frei, mit Stiftdruck |
| Korrigiert | Begradigt beim Absetzen: Gerade, Linienzug (Kantteil-Profil), Rechteck, Vieleck, Kreis, Ellipse. Winkel rasten bei 0/45/90 Grad ein, Enden docken an vorhandene Linien an |
| Formen | Menü: Rechteck, Kreis, Halbbogen, Pfeil. Form durch Ziehen aufziehen. Kreis: Mitte antippen, nach außen ziehen. Halbbogen: über die Breite ziehen, Wölbung links der Zugrichtung (von links nach rechts = nach oben). Pfeil: vom Anfang zur Spitze. Maß: Maßlinie ziehen und Maß eingeben, oder einen Schenkel eines Kantteils antippen und sein Maß eingeben. Halbbogen und Pfeil rasten bei 0/45/90 Grad ein. Stärke und Farbe aus der Leiste |
| Details | Standarddetails aus "Sammlung Standarddetails": Traufe (Traufstreifen), Wandanschluss (Kappleiste), Ortgang (Ortgangbekleidung, Ortgangblech), Seitenbleche (Seitenblech, Seitenblech mit Umschlag, Seitenblech vertieft), Mauerabdeckung, Kehle (Kehlblech). Antippen setzt den Schnitt markiert in die Blattmitte, dann verschieben oder Größe ziehen. Neue Profile in js/details.js ergänzen |
| Bild | Foto aufnehmen oder aus der Galerie holen. Liegt im Hintergrund, darauf zeichnen. Verschieben, Größe, Drehen wie alles andere. Radierer lässt Bilder in Ruhe, Löschen über Auswahl |
| Text | Aufs Blatt tippen, Text tippen oder mit Wispr Flow diktieren. Vorhandenen Text antippen = ändern oder entfernen |
| Radierer | Löscht ganze Striche, die er berührt |
| Auswahl | Antippen markiert ein Element, Rahmen ziehen oder Lasso markiert mehrere. In die Markierung tippen und ziehen = verschieben. Runder Anfasser über der Markierung = drehen (stufenlos), Knopf 90° = Vierteldrehung. Ecken und Seitenmitten der Markierung ziehen = Größe ändern (Ecke: im gleichen Verhältnis, Seite: nur in eine Richtung; Strichstärke bleibt, Text wächst mit). Knöpfe darüber: Kopieren, Farbe/Stärke (aktuelle übernehmen), Löschen |
| Schieben | Blatt verschieben (mit dem Finger geht das auch so, siehe unten) |
| 4 Punkte | Strichstärke dünn, mittel, dick, sehr dick (gilt auch für Textgröße) |
| Farben | Schwarz, Rot, Blau, Grün, Orange, Grau |
| Zurück / Vor | Oben in der Kopfleiste neben Speichern: Rückgängig, Wiederholen (auch für Verschieben, Drehen, Größe, Löschen, Neu) |
| Raster | Kästchen (5 mm) ein/aus |
| Finger | Ein: Finger zeichnet. Aus: Finger verschiebt nur. Sobald der Stift einmal das Blatt berührt, schaltet die App auf "Aus", damit der Handballen nicht zeichnet |
| Blatt | Ganzes Blatt zeigen |
| Neu | Leeres Blatt (Zurück holt die alte Skizze wieder) |

Zwei Finger: zoomen und verschieben. Blatt: A4 quer.

Blattkopf wie beim MemoMeister-Schmierzettel: Logo links, rechts Kunde, Baustelle, Projekt-Nr., Datum, Erstellt von. Die App füllt ihn selbst: Datum beim Anlegen der Skizze (und bei "Neu"), Erstellt von aus der Microsoft-Anmeldung, Kunde und Baustelle aus dem Ordnernamen beim Wählen des Projektordners ("2026-11-26 Eisele BV Wissgoldingen" ergibt Kunde Eisele, Baustelle Wissgoldingen; ohne "BV" kommt der ganze Ordnername in Baustelle). Projekt-Nr. nur, wenn der Ordnername eine enthält. Kopf antippen = Kunde, Baustelle und Projekt-Nr. ändern. Der Kopf steht im PDF und PNG.

Oben: Ordner wählen (Schnellwahl Baustellen, Anfragen und Angebote, Skizzen), Bezeichnung eintragen, Speichern.
Dateiname: `Aufmass <Bezeichnung> <JJJJ-MM-TT>.pdf` und `.png`. Gleicher Name schon da: SharePoint hängt eine Nummer an, nichts wird überschrieben.

Die Skizze wird laufend auf dem Tablet gesichert (Entwurf). App zu, Akku leer: Beim nächsten Öffnen ist sie wieder da.
Kein Netz auf der Baustelle: Die Dateien warten auf dem Tablet und werden automatisch hochgeladen, sobald wieder Netz da ist (Anzeige oben rechts).

## Aufbau (für das spätere Dashboard)
| Datei | Zweck |
|---|---|
| index.html, css/app.css | Oberfläche |
| js/app.js | Verbindet alles; stellt `window.aufmassApp` bereit |
| js/editor.js | Zeichenfläche, eigenständig. Das Dashboard bindet sie genauso ein |
| js/formen.js | Formerkennung des Korrekturstifts |
| js/zuschnitt.js | Zuschnitt Z aus Schenkelmaßen und Maßlinien |
| js/handschrift.js, js/ziffern.json | Ziffernerkennung auf dem Gerät (kleines Netz, trainiert auf MNIST, CC BY-SA 3.0) |
| js/details.js | Standarddetails (Kantteile) als Kantenfolge, Vorschau-SVG |
| js/graph.js | SharePoint: Anmeldung, Ordner lesen, Hochladen. Gemeinsam mit dem Dashboard |
| js/speicher.js | Entwurf und Warteschlange auf dem Tablet (IndexedDB) |
| js/pdf.js | PDF ohne fremde Bibliothek |
| js/config.js | Einstellungen: Client-ID, Mandant, SharePoint-Bibliothek, Schnellwahl |
| lib/msal-browser.min.js | Microsoft-Anmeldebaustein (MSAL 4.30.0) |
| sw.js, manifest.webmanifest, icons/ | Installierbar als App, läuft offline |

## Einrichten
1. App im Internet bereitstellen (HTTPS nötig): siehe APP_REGISTRIERUNG.md, Schritt 1.
2. App-Registrierung in Microsoft Entra anlegen: APP_REGISTRIERUNG.md, Schritt 2.
3. Client-ID in `js/config.js` eintragen, in `sw.js` VERSION hochzählen, neu bereitstellen.
4. Auf dem Tablet in Chrome öffnen, Menü > "Zum Startbildschirm hinzufügen". Anmelden mit sz@.

## Testen am PC
Im Ordner `aufmass_app`: `python -m http.server 8765`, dann http://localhost:8765 öffnen. Ohne Client-ID läuft die Testversion: Zeichnen und "Auf Tablet speichern" gehen, SharePoint nicht.

## Zuschnitt
Alle Maße in cm ("15" = 15 cm, "2,5" = 2,5 cm). Neben jedem Kantteil (Korrekturstift oder Standarddetail) steht Z in cm = Summe aller Schenkelmaße, Umschläge und Falze voll, kein Abzug, keine Rundung. Maße kommen aus dem Antippen eines Schenkels (Formen, Maß) oder aus einer Maßlinie parallel neben dem Schenkel. Handschriftlich: Maß mit Freihand neben den Schenkel schreiben (Komma als kleiner Strich unten). Nach 0,7 s Pause liest die App die Zahl, beim Ansetzen an einem anderen Schenkel sofort (Ziffernerkennung auf dem Tablet, ohne Netz) und übernimmt sie sofort. Klein in Blau daneben steht, was sie gelesen hat (nur auf dem Bildschirm). Bei einem Lesefehler den blauen Wert antippen und korrigieren. Zahl wegradieren = Maß weg.
Fehlt ein Maß, steht dort "Z = ? (n Maße fehlen)". Material steht einmal im Blattkopf. Gelesen wird nur, was wie eine Zahl aussieht: Schrifthöhe etwa 0,3 bis 3 cm auf dem Blatt, ziffernförmig, sicher erkannt und ohne Berührung anderer Linien. Freihand-Skizzen bleiben Zeichnung.
Leere Kopffelder sind am Bildschirm hellblau mit "antippen" markiert (nicht im PDF). Die Ziffernerkennung kennt die deutsche 1 mit Aufstrich und die 7 mit und ohne Querstrich.
Material im Blattkopf (Kopf antippen, ✎ oben rechts): Alu Hellgrau, Alu Dunkelgrau, Alu Bronze, Alu Braun, Alu Anthrazit, Zink, Kupfer, Ugitop oder "Anderes …" mit freier Eingabe.

## Umschlag (180°)
Mit dem Korrekturstift am Ende eines Schenkels umkehren, als kleiner Bogen oder spitzer Winkel unter etwa 25°. Die App legt den Rückschenkel genau parallel mit kleinem Abstand und zeichnet die Biegung rund. Die Biegung braucht kein Maß. Winkel ab 25° (z. B. Wasserfalz 35°) bleiben, wie gezeichnet.

## Bild
Knopf Bild öffnet ein kleines Menü: "Foto aufnehmen" (Kamera) oder "Bild aus Galerie". Tippen daneben schließt es. Das Android-Auswahlfenster danach schließt die Zurück-Geste.

## Fenster
Tippen neben ein offenes Fenster schließt es wie Abbrechen. Sicherheitsfragen schließen nur über ihre Knöpfe.

## Seiten
Das Blatt geht nach unten weiter: Unter der letzten benutzten Seite liegt immer eine leere. Jede Seite hat den Blattkopf. Beim Speichern: ein PDF mit allen Seiten, ein PNG je Seite.

## Eigene Standardprofile
Kantteil zeichnen (Korrekturstift) oder Detail einsetzen und anpassen, markieren, Details öffnen, unten klein "Markiertes Profil als Standard speichern". Name und Gruppe (auch neue Gruppe) angeben. Ablage: SharePoint 10_Vorlagen/Aufmass_App/Eigene_Profile.json (für alle Geräte), Kopie auf dem Gerät. Ohne Anmeldung nur auf dem Gerät, Abgleich nach der Anmeldung. Langes Drücken auf ein eigenes Profil (gestrichelter Rahmen): umbenennen, Gruppe ändern, entfernen. Entfernte Profile bleiben in der Datei als "geloescht" markiert.

## Ergänzungen 09.12.2026
- Blaue Kontrollwerte: Ist Z vollständig, blenden sie sich nach 5 s aus. Antippen von Z oder der Stelle neben der Zahl zeigt sie wieder für 5 s; ein Tipp auf einen sichtbaren Wert öffnet die Korrektur. Ändert sich ein Maß, erscheinen sie erneut.
- Freihandteile bemaßen: Ein Freihandstrich ab etwa 4,5 cm Größe auf dem Blatt gilt als Teil. Die App sucht darin Ecken und Rundungen, die Zeichnung bleibt unverändert. Maß tippen oder Zahl daneben schreiben wie beim Korrekturstift.
- Zurück bei Handmaßen: Ein geschriebenes Maß hat keinen eigenen Zurück-Schritt. Es gehört zum letzten Strich seiner Zahl. Setzt der Stift an einem anderen Schenkel an, übernimmt die App die vorige Zahl schon beim Aufsetzen.
- Rundungen (Korrekturstift): Gleichmäßig gekrümmte Stücke ab etwa 30° werden ein glatter Bogen und zählen als ein Schenkel. Große Kreise werden großzügiger erkannt.
- Fingertipp: Ein kurzer Tipp mit dem Finger (unter 0,3 s, ohne Bewegung, Stift nicht auf dem Blatt) öffnet Blattkopf, blaue Werte und Z. Wischen verschiebt weiter, zeichnen nur mit dem Stift.
- Fenster mit Auswahlfeldern schließen beim Zumachen auch die offene Auswahlliste.
- Knopf Details: Symbol um 270° gedreht.

## Ergänzungen 09.12.2026, zweiter Durchgang
- **Zeichnung weiterbearbeiten:** Beim Speichern legt die App neben PDF und PNG die Zeichnung selbst ab (Haken "Zeichnung zum Weiterbearbeiten", Datei `Aufmass <Bezeichnung> <Datum>.aufmass`). Knopf **Öffnen** in der linken Leiste zeigt die Zeichnungen des gewählten Projektordners, neueste zuerst. Antippen lädt die Zeichnung mit allen Strichen, Maßen, Bildern und dem Blattkopf. "Vom Tablet öffnen" nimmt eine Datei aus dem Gerät. Vor dem Ersetzen einer nicht leeren Skizze fragt die App nach.
- **Wartende Dateien:** Klappt ein Upload nicht, steht oben ein gelber Knopf "x Datei(en) warten". Bei fehlendem Netz oder kurzer Störung lädt die App von selbst nach. Braucht eine Datei eine Entscheidung (keine Berechtigung, Ordner gelöscht, Speicher voll, Anmeldung abgelaufen), wird der Knopf rot. Antippen zeigt jede Datei mit Grund und den Knöpfen: Nochmal versuchen, In den gerade gewählten Ordner speichern, Auf Tablet speichern, Verwerfen (mit Rückfrage). Dateien mit dauerhaftem Fehler versucht die App nur noch beim Start und auf Knopfdruck.
- **Tempo:** Bei vollen Blättern zeichnet die App während eines Strichs nur noch den neuen Strich, der Rest kommt aus einem Zwischenbild. Zurück-Schritte kosten kaum noch Zeit.
- **Start:** Die App startet sofort aus dem Speicher des Tablets, auch bei schlechtem Netz. Im Hintergrund holt sie neue Dateien. Gibt es eine neue Version, erscheint der Hinweis "Neue Version der App geladen" mit Knopf "Neu laden".
- **Tests:** `tests/alle.js`, siehe `tests/ANLEITUNG.md`.
- Knopf "Details" heißt seit 09.12.2026 "Vorlagen". Das Symbol zeigt das Ortgangblech, wie es in den Standarddetails liegt.
- Speichern-Fenster (09.12.2026): Die Zeile "Dateiname" entfällt. PDF, Bild und Zeichnung stehen unter dem ausklappbaren Punkt "Formate" (alle drei gesetzt). "Raster mitdrucken" bleibt sichtbar.
- Übergabe vom Dashboard (09.12.2026): Aufruf der App mit `?ordner=<Pfad ab Bibliothek>&baustelle=<Name>&projektNr=<Nr.>` setzt Zielordner und Blattkopf ("Kunde Bv. Ort" wird getrennt). Der Ordner entsteht erst beim ersten Speichern. Ist noch eine Skizze offen, fragt die App vorher. Das Dashboard liegt im Unterordner `dashboard/` derselben Adresse und hat einen eigenen Service Worker; der Service Worker der Aufmaß-App lässt `dashboard/` in Ruhe und löscht nur Speicher, deren Name mit `aufmass-` beginnt.
- Speichern-Fenster (09.12.2026): Beim Öffnen geht die Tastatur nicht mehr auf. Sie erscheint erst beim Tippen in das Feld "Bezeichnung".
- Ordnerwahl (09.12.2026): Auch hier geht die Tastatur erst auf, wenn man in das Suchfeld tippt.

## Ergänzungen 09.12.2026, dritter Durchgang
- **Kantliste:** Knopf "Kantliste" in der linken Leiste. Die Liste zeigt jedes Kantteil mit mindestens einem Maß: Position, Bezeichnung, Schenkel, Zuschnitt in cm, Stück, Länge in m und Fläche in m² (Zuschnitt x Länge x Stück). Bezeichnung, Stück und Länge trägt man dort ein. Gibt es mehr als ein bemaßtes Teil, steht in der Zeichnung "Pos. 1", "Pos. 2" vor Z. Im Speichern-Fenster hängt der Haken "Kantliste als letzte Seite anhängen" die Liste an PDF und Bilder an. Die App merkt sich den Haken.
- **PDF als Vektor:** Das PDF enthält jetzt echte Linien und echte Schrift (Helvetica) statt eines Bildes je Seite. Es bleibt beim Vergrößern scharf, der Text ist suchbar, die Datei ist deutlich kleiner. Fotos bleiben Bilder. Schlägt das fehl, entsteht das PDF wie bisher aus Bildern (`js/pdf.js` bleibt als Ersatz). Baustein: `js/pdfvektor.js`.
- **Radierer:** Tippen löscht wie bisher das ganze Element. Reiben über einen Freihandstrich radiert nur die berührte Stelle, der Rest bleibt stehen. Geschriebene Zahlen, bemaßte Teile und Formen (Linien, Kreise, Kantteile) werden weiter ganz gelöscht.
- **Gedrehte Maße:** Neben einem steilen Schenkel liest die App auch Zahlen, die um 90° gedreht geschrieben sind, von unten nach oben wie in Bauzeichnungen, notfalls auch von oben nach unten.
- **Unterordner einer Baustelle:** Ist der gewählte Ordner ein nummerierter Unterordner wie "04 Aufmaß", nimmt die App für Blattkopf und Dateiname den Namen der Baustelle darüber.
- Z-Beschriftung (10.12.2026): "Pos. … Z = …" steht rechts oben am Teil. Liegt dort schon Zeichnung oder eine andere Beschriftung, sucht die App selbst einen freien Platz: rechts unten, darunter, darüber oder links.
- Fußzeile (10.12.2026): Ohne gewählten Ordner bleibt kein leerer Abschnitt mehr stehen.

## Fassung 75 (22.12.2026)
- **Handschrift:** Die App liest auch ein langes Komma, eine 5 in einem Zug und eine weit geschwungene 2. Eine sicher gelesene Zahl darf die Linie leicht berühren. Kann die App eine Zahl nicht lesen, sagt sie es. Bei mehreren Ziffern öffnet sie gleich das Eingabefeld, bei einer einzelnen mit dem Knopf "Eintippen".
- **Längen aus Skizze** (früher "Längen aus Grundriss"): Kantteil und bemaßte Skizze zusammen markieren und den Knopf antippen. Die Skizze darf aus mehreren einzelnen Linien bestehen. Jede bemaßte Seite wird eine Länge des Kantteils, Änderungen ziehen mit. "Skizze lösen" trennt beides, die Längen bleiben stehen.
- **Bleche teilen:** Längen über 4 m teilt die Kantliste in gleich lange Stücke bis 4 m. Höchstlänge, Überlappung je Stoß und der Haken stehen im Fenster Kantliste unter der Tabelle. Der Knopf unter der Länge einer Position nimmt eine Wunschteilung an ("4 + 1,7", "2 x 2,85") oder schaltet die Teilung für diese Position aus.
- **Verschnitt:** Bandbreiten anhaken oder dazuschreiben (50 = 50 cm, 1,25 = 1,25 m). Die App zeichnet jede Tafel maßstäblich, jede Position in ihrer Farbe, Rest schraffiert. Verschiedene Längen kommen neben- und hintereinander auf eine Tafel. Teilt sie ein Blech von selbst, probiert sie auch gleich lange Stücke von 2,60 bis 3,00 m und nimmt sie, wenn die Ausnutzung um einen Prozentpunkt steigt. Eine Wunschteilung ändert sie nie. Gerechnet wird ohne Randbeschnitt und ohne Schnittverlust, Teile werden nicht gedreht. Im PDF folgt der Blechzuschnitt auf eigenen Blättern nach der Kantliste. Bausteine: `js/verschnitt.js` (Rechnung), `js/tafelbild.js` (Bild).

## Fassung 76 (23.12.2026)
- **Bemaßen über Auswahl:** Das Fenster zeigt je Schenkel die Spalte "Maß cm" (bei Skizzen "Länge m") statt der gezeichneten Länge. Die Werte stehen danach am Schenkel und zählen für Zuschnitt und Kantliste. Enter springt zum nächsten Maß.
- **Wartender Schenkel:** Leuchtet ein Schenkel, geht die nächste geschriebene Zahl an ihn, egal wo sie steht. Sie darf bis etwa 6 cm hoch sein und andere Linien berühren. Mit "m" wird sie die Länge dieses Teils, mit "°" bleibt sie ein Winkel. Die Handschrift verschwindet und die Zahl steht gedruckt am Schenkel, auch wenn die Druckschrift aus ist. Nicht lesbar: Hinweis, der Schenkel wartet weiter.
- **Kein Schenkel wartet:** Eine Zahl zählt nur direkt neben dem Schenkel oder der Seite einer Skizze: höchstens 1,2 Ziffernhöhen Abstand, nicht über das Ende hinaus.
- Tests in Teilen nebeneinander: `TEIL=1/3 node tests/alle.js`, `TEIL=2/3 ...`, `TEIL=3/3 ...`.
- **Zahlenfelder:** Antippen markiert die ganze Zahl, die erste Ziffer ersetzt sie. Der zweite Tipp in dasselbe Feld setzt den Cursor.
- **Längen unter Z** beginnen immer mit "L =", auch bei mehreren Längen oder Längen aus der Skizze.

## Fassung 77 (23.12.2026)
- **Verwahrungen, Kaminkeil:** Neue Gruppe unter "Vorlagen". Das Fenster fragt jedes Maß ab, Standardmaße gibt es nicht. Fehlt eines, nennt die App es. Die Keilhöhe misst man senkrecht an der Kaminrückseite, die Keiltiefe entlang der Dachfläche, beide an der hohen Seite. Statt Höhe und Tiefe gehen auch die zwei Winkel der Excel, dann zeigt die App die Höhe und Tiefe dazu. Passen zwei Keile zu den Winkeln, gilt wie in der Excel der tiefere.
- **Unmögliche Eingaben:** Lässt sich das Blech so nicht kanten, sagt die App warum und zeichnet nichts.
- **Auf dem Blatt:** Jedes Detail kommt auf ein eigenes leeres Blatt: Umriss schwarz, Kantlinien rot, Zugaben blau, Maße grün. Markieren und "Maße ändern" öffnet das Fenster wieder. Der Radierer lässt das Detail stehen, "Löschen" über der Markierung entfernt es. In die Kantliste kommt es nicht.
- **DWG und DXF:** Entstehen bei jedem Speichern neben dem PDF, ohne Netz und ohne Server, in mm, mit den Ebenen SCHNITT, KANTEN, ZUGABE, HILFSLINIE, MASSE, TEXT. Ein zweites Detail heißt "... Kaminkeil 2 <Datum>".
- **Biegekorrektur:** Schröder POS3000 (r = s, K 0,335), erst wenn sie mindestens 1 mm ausmacht. Bei 0,7 mm entfällt sie.
- Bausteine: `js/kaminkeil.js` (Rechnung, Zeichnung, DXF), `js/dwg.js` (DWG-Schreiber, AutoCAD 2000).

## Fassung 78 (24.12.2026)
- **Kantprüfung:** Ein gelbes Dreieck am Z-Kästchen weist auf ein Teil hin, das die Maschine so nicht kantet: Stück über 6,40 m, Zuschnitt über 1,25 m, Biegewinkel über 140° (bis Fassung 82: 135°), Schenkel unter 1 cm. Umschläge zählen nicht. Antippen zeigt den Grund, die Kantliste auch. Gesperrt wird nichts, im PDF steht es nicht. Eine Kollision mit der Maschine prüft die App nicht.
- **Blechdicke:** Neues Feld im Blattkopf. Hinweis bei Stahl über 2, Edelstahl über 1, Alu und Kupfer über 3 mm. Für Zink gibt es keinen Maschinenwert.
- **Preis:** Knopf in der Kantliste, nur wenn das Konto die Preisdatei im Büro-Ordner lesen darf (`preisDatei` in `js/config.js`) und Kantteile da sind. Rechnung je Meter: Zuschnitt x €/m² plus Kantzeit. Steht nie auf Blatt oder PDF. Preise nur in SharePoint pflegen, nie in diesem Ordner.
- Bausteine: `js/kantpruefung.js`, `js/preis.js`.
- **Fensterbank:** Neue Vorlage unter "Vorlagen", Gruppe Verwahrungen. Vorausgefüllt sind Tropfkante 5, Umschlag 1,5 mit Rand 1, hinten 2,5, seitlich 5 cm und Neigung 5°. Länge und Ausladung (waagrecht) fragt die App ab. Der Umschlag sitzt mit 135° unten an der Tropfkante, sein Rand ist um 180° zurückgekantet, damit keine scharfe Schnittkante bleibt.
- **Falten statt ausgeklinkter Ecken:** Vorn geht die Seite der Fläche nach oben und die Seite der Tropfkante nach hinten. Die Faltlinie liegt bei (90° - Neigung) / 2 zur Seitenkante, geschnitten wird nichts. Hinten liegt das Eckblech doppelt an der seitlichen Aufkantung, seine Spitze ist gekürzt. Auf dem Blatt sind Falten blau, in DWG und DXF liegen sie auf der Ebene KANTEN.
- **Fensterbank auf dem Blatt:** Abwicklung und Profil, lange Bänke gekürzt mit Bruchlinie. DWG und DXF haben die volle Länge. Zuschnitt = Summe der Außenmaße, ohne Biegekorrektur. In die Kantliste kommt sie nicht.
- **Falze (Fassung 79):** Neue Gruppe unter "Vorlagen": Schwäbische Traufe, Wandanschluss Bündnerfalz, Falzabschluss vorgekantet und einlaufend. Oberfalz und Unterfalz stehen nebeneinander. Falzmaße in mm sind vorausgefüllt (Quelle: KME, TECU Falzschablonen) und änderbar, die Dachneigung fragt die App ab. Faltlinien: die erste bei 90° + Dachneigung ab der Dachfläche, die zweite halbiert den Rest. Das gilt für eine senkrechte Wand, von der das Dach wegfällt. Durchgezogene Linien gehen nach vorne, gestrichelte nach hinten (Blick auf die Oberseite), rot Kantung, blau Quetschfalte. Abweichend von KME sind die Umschläge am Falzabschluss schräg gekürzt, damit sie umgelegt vor der Aufkantung enden. Der Wandanschluss hat zusätzlich eine Rückkantung oben (0 = ohne) und den um 3 mm versetzten Ansatz der Zange. In DXF und DWG sind gestrichelte Linien einzelne Striche.
- **Schablone 1:1:** Beim Speichern entsteht je Falz ein PDF "... Schablone <Falz> <Datum>.pdf" in Originalgröße (A4, bei langer Aufkantung A3), dazu DWG und DXF. In 100 % drucken und das Kontrollmaß nachmessen: Es muss genau 100 mm haben.
- **3D:** Knopf "3D" über der Markierung bei Kaminkeil, Fensterbank und konischen Kantteilen. Mit dem Finger drehen, Farbe nach dem Material im Blattkopf. "Bild aufs Blatt" legt die Ansicht als Bild aufs Blatt, so kommt sie ins PDF.
- **Konisch:** Beim ersten "3D" fragt die App die Schenkelmaße am zweiten Ende ab. Sie stehen danach als "Ende 2" in der Kantliste (Fenster und PDF). "Konisch aus" löscht sie.
- Bausteine: `js/fensterbank.js`, `js/drei.js` (eigener Rechner mit Tiefenspeicher, keine fremde Bibliothek).

## Fassung 80 (24.12.2026)
- **Einteilung Stehfalz:** Unter "Vorlagen" ganz oben, für Dach und Fassade. Links die Angaben, rechts der Plan. Alle Maße in Metern in der Blechfläche gemessen, also die Dachschräge entlang.
- **Fläche:** Rechteck, Trapez, Dreieck oder freie Form (Ecken im Plan ziehen oder eintragen), dazu Kamin, Fenster, Gaube, Tür, Aussparung.
- **Dach oder Fassade:** entscheidet die Neigung. 3° bis unter 70° = Dach in Doppelstehfalz, ab 70° = Fassade in Winkelstehfalz. Unter 7° kommt der Hinweis auf Falzdichtband.
- **Scharen:** Scharbreite = Band minus 73 mm am Dach, minus 80 mm an der Fassade. Bänder 500, 600, 650, 670. Schmale Scharen liegen außen, keine unter 300 mm (änderbar). Wird der Rand zu schmal, verteilt die App ihn auf mehrere äußere Scharen. Lagen: symmetrisch, von links, von rechts, alle gleich breit, Falz auf den Kanten der Einbauten, Falz auf fester Linie, Falze nach dem Kamin (20 bis 30 cm Abstand). "Vorschläge im Vergleich" rechnet alle Bänder und Lagen durch, Antippen übernimmt.
- **Hinweise:** Randschar zu schmal, Falz zu nah am Einbau (Dach mindestens 200 mm, am Kamin besser 300, Fassade 100, änderbar), Schar zu lang (Alu, Zink, Kupfer 10 m, Edelstahl und verzinkter Stahl 14 m), Schar zu breit, Blech zu dünn.
- **Falzdetails:** Rand im Plan antippen und das Detail wählen. Die App übernimmt die Neigung und zeigt die Schablone, beim Speichern entsteht sie als PDF 1:1. Grat und Fassadendetails (Sockel, Laibung, Außenecke) fehlen noch.
- **Anschlussbleche am Kamin:** Beim Einbau "Kamin" wählen: mit Gefällekeil zu beiden Seiten (voreingestellt), hinten flach oder keine Bleche. Anschlusshöhe, Keilhöhe, Keiltiefe fragt die App je Kamin ab, den Abstand zu beiden Querfalzen schlägt sie vor. Radius am Falz 90 mm, unter 80 geht nicht (Material reißt). Im PDF folgen je Kamin vier Seiten (Übersicht, Brust, Seiten, Nacken), dazu eine DWG und DXF "Kaminbleche" in 1:1. Biegeabzug nach Schröder ist eingerechnet.
- **Querfalz über und unter dem Kamin:** 7° bis unter 25° Einhangfalz mit Zusatzfalz (Überlappung 250 mm), ab 25° einfacher Einhangfalz, unter 7° Hinweis auf wasserdichten Querstoß. Vorschlag 300 mm Abstand, unten mit Zusatzfalz 420 mm, weil die untere Schar vor der Naht zur Seite enden muss. Die Scharen sind dort geteilt (8a, 8b), die Länge enthält Überlappung und Umschlag. Plan und Scharenliste zeigen beide Querfalze.
- **Haften:** Ort eintragen, die Windzone kommt aus der amtlichen Liste für Baden-Württemberg (ohne Netz), sonst von Hand wählen. Schatzer-Haften mit 1600 N Rechenwert, höchstens 250 mm Abstand am Dach (PV immer eingeplant), 300 mm an der Fassade. Vorbemessung, ersetzt keinen Standsicherheitsnachweis. Je Schar gibt es nur einen Festhaftbereich.
- **Beim Speichern:** Der Plan steht auf dem Blatt, im PDF folgen Scharenliste mit Bandbedarf und Haftenplan. DWG und DXF enthalten Plan und Haften (Ebene ZUGABE).
- Verschnitt: Reste schräg geschnittener Scharen zählen voll als Verschnitt.
- Bausteine: `js/einteilung.js` (Scharen), `js/haften.js` (Wind und Haften), `js/windzonen.js` (Orte), `js/einteilungsbild.js` (Plan, Liste, Haftenplan), `js/einteilungsdialog.js` (Fenster), `js/kaminblech.js` (Abwicklungen am Kamin), `js/kaminblechbild.js` (deren PDF-Seiten).

## Fassung 82 (29.12.2026)
- **Templates getrennt:** Der Knopf "Templates" neben "Vorlagen" führt zu Dachfläche, Fassade und Kantschablonen (Falze, Kaminkeil, Fensterbank). Unter "Vorlagen" stehen nur noch einfache Kantprofile und eigene Vorlagen. Jedes Template kommt auf eine eigene Seite im selben Aufmaß. VERALTET sind die Hinweise oben, dass diese Punkte unter "Vorlagen" liegen.
- **Dachfläche und Fassade** zeigen nur ihre Felder. Passt die Neigung nicht (Grenze 70°), bietet die App den Wechsel an. Bei der Fassade sind 90° voreingestellt.
- **Plan wächst mit:** Ab der ersten Breite steht rechts ein Plan. Fehlende Maße sind angenommen und stehen dort als "?", Einbauten ohne alle Maße sind gestrichelt. Aufs Blatt geht es erst, wenn alle Maße da sind.
- **Maße im Plan:** Zahl im Plan antippen und überschreiben, links steht sofort dasselbe und umgekehrt. Bei Fenstern, Türen und anderen Einbauten erst den Einbau antippen.
- **",8" und ".8"** gelten als 0,8, also 80 cm.
- **Falz auf der Laibung:** An der Fassade endet der Falz bei jeder Einteilung und jedem Vorschlag genau auf der Laibung von Fenstern und Türen, ohne Zuschlag. Dazwischen sind die Scharen gleich breit. Wird eine Schar zu schmal, warnt die App, der Falz bleibt. Vorher gespeicherte Fassaden bleiben, der Knopf "Falze auf die Laibungen legen" stellt sie um. Am Dach gilt weiter der Abstand zum Einbau.
- **Standardmaße:** Zugaben, Umschläge und Aufkantungen sind vorausgefüllt, wo es eine Vorgabe von Stefan oder ein Regelwerk gibt. Baumaße bleiben leer. Geänderte Standardmaße sind orange, "Standardmaße zurück" setzt sie zurück, der i-Knopf nennt die Herkunft.
- Bausteine: `js/standardmasse.js` (Herkunft und Leiste).

## Fassung 83 (30.12.2026)
- **Biegegrenze 140°:** Die Variobend kantet bis 140°. Was darüber gezeichnet oder eingegeben wird, wird ein Umschlag. VERALTET ist die Regel aus Fassung 81 (136 bis 145° werden 135°). Die Vorlagen Ortgang, Kehle und Seitenbleche haben jetzt 140 statt 145°. Vorhandene Zeichnungen bleiben, wie sie sind.
- **Attika / Mauerabdeckung:** Neues Template unter "Templates". Mauerdicke eingeben, dann Wand für Wand im Uhrzeigersinn (außen links), der Grundriss wächst mit. Wandlängen lassen sich im Plan antippen und ändern. Nach jeder Wand kommt eine Außen- oder Innenecke, am Schluss ein Endstück, eine Wand oder der geschlossene Umlauf.
- **Bleche:** Am Eck höchstens 4 m, dazwischen höchstens 5,5 m, beides änderbar. Umschlag 25 mit 15 zurück an beiden Schenkeln, Gehrung bis auf den Punkt außen, Laschen 20 an einem Arm jeder Ecke. Warnung, wenn die Ausdehnung größer ist als die Luft am Stoß.
- **Schiebleisten:** Am Eck 60 breit (nur 90°, andere Winkel von Hand), am geraden Stoß 70 (2 x 25 + 10 Luft + 10 Toleranz).
- **Halter:** Durchgehendes Einhangblech (Auslastung in Prozent) oder Stahl 70 x 2 mit Langlöchern (Abstand und Stückzahl, je Stoß und Ecke ein Halter). Gerechnet aus Windsog, Zuschnitt und Haltekraft, die Haltekraft lässt sich überschreiben. Vorbemessung, ersetzt keinen Standsicherheitsnachweis.
- **Ergebnis:** Plan auf dem Blatt, Abdeckung und Leisten als Kantteile auf der nächsten Seite und in der Kantliste. Dort ist die Länge das Maß über alles, auf ganze cm aufgerundet. Im PDF folgen Blechliste und Abwicklungen in mm, ohne Biegekorrektur. DXF (bis Fassung 83 auch DWG): Plan und eine eigene Datei mit allen Blechen in voller Länge. Wird die Attika geändert, ersetzt die App ihre Kantteile.
- Bausteine: `js/attika.js` (Rechnung), `js/attikabild.js` (Plan, Liste, Abwicklungen), `js/attikadialog.js` (Fenster).

## Fassung 84 (01.01.2027)
("Templates" heißen seit Fassung 85 "Vorlagen", Auswahl im Dashboard.)
- **Überstand an der Attika:** Zwei Felder direkt neben der Mauerdicke, außen und innen. Innen gilt der Wert von außen, bis dort etwas eingetragen ist. Kopfbreite, Zuschnitt, Ecken, Leisten und Halter rechnen damit. Unter 20 mm kommt eine Warnung.
- **Eigener Standard:** In den Templates speichert "Als meinen Standard speichern" die geänderten Zugaben und Umschläge, sie stehen beim nächsten Mal so da. Baumaße bleiben leer. "Werkszustand" nimmt den eigenen Standard zurück. Abgelegt in SharePoint `10_Vorlagen/Aufmass_App/Eigene_Standards.json`, gilt also auf allen Geräten, je Template zählt die neueste Fassung. Vorhandene Zeichnungen ändern sich nicht. Falzdetails am Rand einer Einteilung rechnen weiter mit den Maßen ab Werk.
- **Neues Aufmaß und Neu:** Erst wird die Zeichnung auf dem Blatt gesichert, dann kommt ein leeres Blatt, auch in derselben Mappe. Gefragt wird nur, wenn sie nicht nach SharePoint kam.
- **Alle zwei Minuten:** Gibt es Änderungen und ruht der Stift, geht die bearbeitbare Zeichnung nach SharePoint (Unterordner "Zeichnungen"). PDF und CAD entstehen wie bisher beim Speichern und Verlassen. Nicht bei Einzeichnungen in einen Plan, ohne Netz, ohne Anmeldung und bei offenem Fenster. Wird beim Speichern eine andere Bezeichnung eingetragen, benennt die App die Datei um.
- **Nur noch DXF:** Zu jeder DXF gibt es eine PDF mit demselben Namen. Beides und die Schablonen 1:1 liegen im Unterordner "CAD", im Aufmaß-Ordner steht nur das Aufmaß. VERALTET sind alle Hinweise auf DWG in dieser Anleitung. Vorhandene DWG- und DXF-Dateien bleiben liegen.
- **Winkel nur als ganze Zahl:** Biegewinkel aufgerundet, Anrisswinkel auf Abwicklungen kaufmännisch gerundet. Eingetippte Kommawinkel rundet die App auf. Die Form und die DXF bleiben genau. Die Dachneigung steht so da, wie sie eingegeben wurde.
- **Zeichnungen größer (VERALTET, Maße siehe Fassung 87):** 1 cm Blech = 5 mm auf dem Blatt (vorher 2 mm), Vorlagen ohne Maße 100 mm groß. Was nicht aufs Blatt passt, wird nur so weit verkleinert, dass es passt. Die Maßzahlen bleiben gleich groß. Gilt auch für eigene Vorlagen und die Kantteile der Attika. Gespeicherte Aufmaße bleiben, wie sie sind.
- Bausteine: `js/eigenstandard.js`. VERALTET: `js/dwg.js`.

## Fassung 85 (01.01.2027)
- **Neues Blatt sofort leer:** Bei "Aufmaßblatt", "Neu", Einzeichnen und Weiterbearbeiten ist die vorige Zeichnung nicht mehr zu sehen. Sie wird zuerst auf dem Gerät gesichert und dann im Hintergrund hochgeladen (Warteschlange, auch ohne Netz). Gefragt wird nur noch, wenn kein Projektordner gewählt ist oder in einen Plan eingezeichnet wurde.
- **Vorlagen im Dashboard:** Attika, Dachfläche und Fassade wählt man im Ordner "04 Aufmaß" aus. Der Knopf "Templates" in der Zeichen-App ist weg (VERALTET: alle Hinweise darauf weiter oben). Der Knopf "Vorlagen" mit den einfachen Profilen heißt jetzt "Kantprofile". Kantschablonen ruft man in der Vorlage über "Kantschablone" auf.
- **Attika selbst zeichnen:** Rechts mit dem Stift zeichnen, am Stück oder Wand für Wand. Die App macht die Linien gerade (90° und 45°), schließt den Umlauf und legt außen und innen fest. "Außen / innen tauschen" dreht das um. Längen links oder direkt im Plan eintragen. Antippen markiert dieselbe Wand links und rechts. "Radieren" nimmt Wände und Hauswände weg, "Zurück" macht den letzten Schritt rückgängig. Eintippen ohne Zeichnen geht weiter.
- **Hauswand:** Endet die Attika an einer gezeichneten Hauswand, wird das Blech dort hochgekantet. Läuft sie daran entlang, wird dieses Stück ein Wandanschlussblech (eigenes Profil, eigene Abwicklung, eigene Position in der Kantliste).
- **Anschlusshöhe:** Vorgabe aus der Klempnerfachregel 03/2020, 4.9.1, Tabelle 16, seitlicher Anschluss: unter 5° Gefälle 150 mm, 5° bis unter 22° 100 mm, ab 22° 80 mm, gemessen rechtwinklig zum Kopf. Die Übertragung auf die Attika ist eine Annahme. Überschreibbar, zu niedrig wird gemeldet. Kappleiste: Länge und Stückzahl der Befestigung (alle 250 mm), überdeckt mindestens 30 mm.
- **Zeichnet die App noch nicht:** Schiebleisten an der Ecke zur Hauswand und am Übergang zum Wandanschlussblech, die Kappleiste als Kantteil, Halter für das Wandanschlussblech.
- Bausteine: `js/attikazeichnen.js` (Striche deuten, Hauswand, Radieren), dazu `js/attika.js`, `js/attikabild.js`, `js/attikadialog.js`.

## Fassung 86 (01.01.2027)
- **Attika, alle Wände gleich:** Mauerdicke, Überstand und Profil gelten für alle Wände. In der Wandliste steht je Wand nur die Länge. Erst nach dem Antippen (links oder im Plan) klappt die Wand auf, dort stehen eigene Maße, Blechart und Ecke. Leere Felder gelten wie bei allen, "Wie alle" nimmt eigene Maße zurück.
- **Ungleiche Wände:** Jede Ecke läuft außen und innen auf einen Punkt, der Winkel der Gehrung ändert sich (Stefan, 01.01.2027). Innen- und Außenkante laufen auf gleicher Höhe durch: Die breiteste Wand hat das eingestellte Gefälle, schmalere sind steiler. Jedes Profil bekommt eine eigene Position in der Kantliste. VERALTET: Die Eckleiste zwischen ungleichen Wänden war in Fassung 86 falsch, siehe Fassung 87.
- **Zeichnet die App noch nicht:** den geraden Stoß, an dem das Profil wechselt (nur Warnung).
- **Zurück:** führt in den Ordner, aus dem das Aufmaß geöffnet wurde (Dashboard ab Fassung 41).

## Fassung 87 (01.01.2027)
- **Größe der Zeichnungen:** Mittelmaß zwischen vorher und Fassung 84: 1 cm Blech = 3,5 mm auf dem Blatt, Vorlagen ohne Maße 70 mm groß. Maßzahlen bleiben gleich groß, gespeicherte Aufmaße unverändert.
- **Eckleiste zwischen ungleich breiten Wänden berichtigt:** Die Kantlinie zum Querblech läuft schräg zur Gehrung, damit das Querblech an beiden Schenkeln anliegt. Je Seite liegt sie b / tan(Gehrungswinkel) hinter dem Eckpunkt (b = halbe Leistenbreite), die Mitte endet im Eckpunkt. Fassung 86 kantete rechtwinklig zur Gehrung: bei Mauer 20 auf 50 cm rund 38 mm Spalt auf der einen und 16 mm Überschneidung auf der anderen Seite.
- **Umschlag am spitzen Ende der Gehrung:** beginnt erst dort, wo er zurückgelegt auf dem eigenen Blech bleibt (Umschlag / tan(Gehrungswinkel)).
- **Maße für die Fertigung von Hand:** Jede Eckleiste steht im PDF mit allen Kantpunkten ab dem vorspringenden Eckpunkt. Daneben beide Enden vergrößert, mit Kantenlängen, Anrisswinkeln (eine Nachkommastelle) und Biegewinkeln.
- **Gleiche Wände:** Die Eckleiste rechnet die Punkte am Querblech jetzt auch mit dem Gefälle (Unterschied 0,1 bis 0,3 mm).
- Noch nicht in Blech geprüft, ohne Biegekorrektur.

## Fassung 88 (01.01.2027)
- **Dachfläche und Fassade selbst zeichnen:** Links die Ansicht wählen (Fassadenansicht, Gaubenfront, Draufsicht Dach), rechts ist das Feld leer. Umriss mit dem Stift zeichnen, am Stück oder Kante für Kante. Bis 9° neben waagrecht oder senkrecht rastet eine Kante ein, sonst bleibt sie schräg. Ob eine Kante waagrecht, senkrecht oder schräg ist, lässt sich links ändern. Die festen Formen (Rechteck, Trapez, Dreieck) gibt es weiter unter "Form".
- **Öffnungen:** "Fenster", "Tür", "Kamin", "Dachfenster" oder "Gaube" wählen und als Rechteck in die Fläche zeichnen. "Verschieben" zieht Öffnungen und Ecken, "Radieren" nimmt Öffnungen und Kanten weg, "Zurück" macht den letzten Schritt rückgängig.
- **Von Hand bemaßen:** Jede Kante und jede Öffnung hat Maßfelder, im Plan und links. Gelb = Maß fehlt, grau = ergibt sich aus den anderen. An schrägen Kanten reicht die Länge, die Neigung oder die Gesamthöhe. Eingetragene Maße gelten genau, der Rest folgt der Zeichnung. Sind es mehr Maße als nötig, mittelt die App bis 15 mm Abweichung und sagt es, darüber meldet sie die Maße. "Links und rechts gleich" setzt die App, wenn so gezeichnet wurde. Dachflächen werden in der Dachfläche gemessen.
- **Details von selbst:** Neue Einteilungen bekommen an jedem Rand ein Detail, die App nennt sie als Vorschlag. Rand antippen zum Ändern, die eigene Wahl bleibt. Dach: Traufabschlüsse, First vorgekantet, Grat am schrägen Rand, Wandanschluss unter Gaube und Aussparung. Fassade: Sockel mit Zuluft, Abschluss unter Überstand oder an der Attika, Außen- und Innenecke (Entwurf V3 vom 25.12.2026). Gaubenfront: Brustblech, U-Profil, Außenecke (Entwurf V10 vom 31.12.2026). Ortgang, schräger Rand an der Fassade sowie Laibung, Sturz und Fensterbank haben noch kein Detail.
- **Kantteile der Fassade** kommen in die Kantliste, Längen netto ohne Überlappung, höchstens 4 m je Stück. Brustblech braucht die Neigung des Hauptdachs, das U-Profil an der waagrechten Oberkante die Neigung des Gaubendachs. Die Lochung steht nur als Hinweis dabei.
- **Auf dem Blatt:** Ansicht mit Maßketten unten und rechts, Länge und Winkel an schrägen Kanten, Scharenliste wie bisher.
- **Neue Namen:** Traufabschlüsse (vorher Schwäbische Traufe), Wandanschluss (Wandanschluss Bündnerfalz), Kaminverwahrung Blechdach (Kaminkeil), First und Grat mit "First, Falzabschluss vorgekantet", "First, Falzabschluss einlaufend" und "Grat, Falz stehend einlaufend". VERALTET sind die alten Namen weiter oben.
- **Falzschablonen berichtigt:** Wandanschluss: erste Falte auf der Kantlinie, zweite (90° minus Neigung) / 2 darüber. VERALTET: Die Schablonen "Wandanschluss Bündnerfalz" bis Fassung 87 legten die erste Falte zu hoch. Traufe: Ecke gerade statt Viertelkreis, beide Spitzen 6 x 6 gekappt. Neu: Grat (gefaltet und bestätigt am 27.12.2026). Wandanschluss und Traufe vor dem ersten Einsatz in Papier falten.
- Noch nicht enthalten: Verlegerichtung mit Anfänger und Passschar. Zugaben der Eckscharen nur als Hinweis.
- Bausteine: `js/flaechezeichnen.js` (Striche deuten, Maße lösen), `js/fassadendetails.js`.

## Fassung 89 (02.01.2027)
- **Kamin im Ziegeldach:** In der Dachfläche unter "Kantschablone" gibt es zwei neue Vorlagen, "Kaminverwahrung Ziegeldach" (Entwurf V14) und "Kaminverkleidung" (Entwurf V5). Maße eingeben, die App zeichnet alle Zuschnitte auf das Blatt. Jedes Blech steht im PDF noch einmal groß, DXF und PDF liegen nach dem Speichern im Ordner "CAD". Der Knopf "3D" zeigt den Kamin im Raum.
- **Verwahrung, abgefragt werden:** Kaminstein, Dachneigung, K (Kaminvorderkante bis Knick), N1 und N2 (Nackenblech, Länge und Winkel), V1 und V2 (Brustblech, Länge und Winkel). Der Knick liegt an der Unterkante der ersten Latte, vor der kein Ziegel mehr durchläuft. Liegt sie vor dem Kamin, knicken Brust- und Seitenblech. Liegt sie neben dem Kamin, knickt nur das Seitenblech und bekommt eine Quetschfalte.
- **Verwahrung, fest:** Zuschnitt Seitenblech 325 (20 + 100 + 40 + 165), Nacken- und Brustblech einteilig mit Radius 30, oben kein Wasserfalz. Seitenbleche über 1,40 m werden gestoßen: unteres 145, oberes 140, Überdeckung 100 mm ab 22°, darunter 150 mm.
- **Verkleidung:** Seitenteil mit großem Falz (17 und 13), Vorder- und Rückteil hängen mit 15 ein. Breite = Stein + 80, Tiefe = Stein + 90, Abdeckung = Breite + 45. Loch rund, mehrere Löcher oder Rechteck mit runden Ecken, rundum 12 kleiner geschnitten. Abstand zum Blech vorne und seitlich 50, hinten 70.
- **Noch nicht enthalten:** N2 ungleich Dachneigung (Seitenblech bräuchte hinten einen Knick), Keil oder Sattel bei Kaminen über 1 m Breite, Seitenblechanfänger an der Gaube. Ohne Biegeabzug.
- Bausteine: `js/ziegelkamin.js` (Maße und Zuschnitte), `js/ziegelkaminbild.js` (Plan, PDF, 3D).

## Fassung 90 (02.01.2027)
- **Kaminverwahrung Ziegeldach:** N2 (Winkel Nackenblech) ist mit der Dachneigung vorausgefüllt und folgt ihr, bis es von Hand geändert wird. Ein anderer Winkel ist ein seltener Sonderfall mit eigenen Maßen und Details, die App rechnet ihn nicht. Radius 30 hinten ist Standardmaß.

## Fassung 91 (02.01.2027)
- **Kaminverwahrung Ziegeldach fragt die Lattung ab:** Maß A (Kaminstein vorne bis Unterkante der nächsten Latte), Maß B (Kaminstein hinten bis Oberkante der ersten Latte, aus der Lattweite vorausgefüllt) und ob auf der Latte vor dem Kamin noch ein Ziegel liegt. Alles auf der Dachfläche ab Kaminstein ohne Dämmung gemessen. K, N1, V1 und V2 rechnet die App daraus. Von Hand geänderte Werte bleiben stehen. Feld leeren und verlassen: Die App rechnet wieder. VERALTET: K, N1, V1 und V2 selbst messen (Fassung 89).
- **Regeln dahinter:** V1 = 40 cm ab Knick bei Lattweite 34,5 (14 cm auf dem Ziegel, unter 22° 15 cm, unter 15° 20 cm). V2 = Dachneigung minus 9°. N1 bis Oberkante Latte. Bliebe weniger als ein halber Ziegel, wird das Blech länger und die App nennt die Lage der Stützlatte. Gerechnet für Ziegel 42 cm lang (Erlus E 58 S).
- **Dämmung** 20 mm, Zugabe 22,5 mm je Seite wie bisher. Feste Maße sind zugeklappt.
- **Kaminverkleidung, Höhe:** Gemessen wird vorne vom Knick (senkrechte Fläche auf Dachfläche) bis Oberkante Kamin. Vorder-, Seiten- und Rückteil rechnet die App. Die Abdeckung liegt auf der Oberkante Kamin auf.
- **Kaminverkleidung, Löcher:** Runde und eckige Löcher in der Draufsicht aufziehen, verschieben, mischen (höchstens 6). Lage als Maß ab Kaminstein links und vorne. Die App meldet Löcher über dem Rand oder mit weniger als 3 cm Abstand.
- **Kaminverkleidung, untere Ecken (Entwurf V7):** Vorder- und Rückteil 45° durch den Kreuzungspunkt der Kantlinien. Seitenteil mit schrägen Schnitten je Dachneigung (35°: Traufe 85, First 35). VERALTET: die Ausklinkungen aus Entwurf V5. Bei steilem Dach liegen Vorder- und Rückteil auf Höhe der Ecken vom Seitenteil.
- Baustein: `js/ziegelkamindialog.js` (Fenster, Skizze, Löcher einzeichnen).
