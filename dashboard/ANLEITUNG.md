# Baustellen-Dashboard (Teststufe)
Stand: 09.12.2026. Auftrag Stefan 09.12.2026, Freigabe "Nur die App bauen".

## Was es ist
Web-App mit der Ordnerstruktur von MemoMeister: links Bereiche, in der Mitte Baustellen, rechts die Ordner der Baustelle. Läuft im Browser auf PC, Tablet und Handy. Anmeldung mit dem Microsoft-Konto der Firma (dieselbe App-Registrierung wie die Aufmaß-App). Jeder sieht nur, was SharePoint ihm erlaubt.

## Was die Teststufe macht
- Liste der Baustellen: aus `Second Brain/memomeister_projekte.json` (OneDrive des angemeldeten Benutzers) plus vorhandene Ordner unter `04_Baustellen/<Bereich>` in SharePoint.
- Echte Ordner (02, 03, 04, 05, 06, 08): Ablage `04_Baustellen/<Bereich>/<Baustelle>/<Ordner>`. Die App legt von sich aus nichts an. Ein Ordner entsteht erst, wenn jemand dort ein Foto, eine Datei oder eine Notiz speichert.
- Ansichten (01 Arbeitsauftrag, 07 Angebot & Rechnung): zeigen Treffer aus `14_Streit_Belege`, nichts wird kopiert. Mit Projekt-Nr. im Namen der Baustelle wird nach der Nummer gesucht, sonst nach dem Namen (als "nicht sicher zugeordnet" gekennzeichnet).
- 07 erscheint nur, wenn der Benutzer `14_Streit_Belege/Rechnungen` lesen darf.
- Ohne Netz: Fotos, Dateien und Notizen bleiben auf dem Gerät gemerkt und werden hochgeladen, sobald wieder Netz da ist (Knopf "Uploads warten" in der Kopfzeile).
- Dateinamen: `Foto <Baustelle> <Uhrzeit> <Datum>.jpg`, `Notiz <Baustelle> <Uhrzeit> <Datum>.txt` (Datum am Ende).

## Was noch fehlt (folgt nach dem Test, jeweils mit Freigabe)
- Ordner und Rechte in SharePoint (Gruppen Büro und Monteure).
- Datendatei je Baustelle (Standort, Projekt-Nr.), damit die Zuordnung der Belege fest ist.
- Automatik (Arbeitsauftrag, Handyfotos, Plaud-Notizen, Pläne kopieren, Verschieben zwischen Bereichen).
- Knöpfe "In der Nähe", "Navigation", "Neue Baustelle", "Verschieben".
- Übergabe an die Aufmaß-App: Das Dashboard öffnet die Aufmaß-App eine Ebene darüber (`../`, Einstellung `aufmassUrl`) mit `?ordner=<Pfad>&baustelle=<Name>&projektNr=<Nr>`. Die Aufmaß-App muss dafür neben dem Dashboard liegen und diese Angaben lesen.
- Veröffentlichung (Plan freigegeben 09.12.2026): als Unterordner `dashboard` im Repo aufmass-app (GitHub Pages), gleiche Adresse wie die Aufmaß-App, damit eine Anmeldung für beide gilt. In Entra kommt die Adresse des Dashboards als zweite Umleitungs-Adresse (SPA) dazu.

## Testen am PC
1. `dashboard_test_starten.bat` doppelklicken. Der Browser öffnet `http://localhost:8765/`.
2. "Mit Microsoft anmelden". Die Adresse `http://localhost:8765/` ist in der App-Registrierung schon als Umleitung eingetragen.
3. Schließen: das schwarze Fenster zumachen.
Läuft die Aufmaß-App gerade auf demselben Port 8765, vorher deren Fenster schließen.

## Vorschau ohne Anmeldung
`http://localhost:8765/?demo=1` zeigt Beispieldaten. Nichts wird gespeichert.

## Dateien
| Datei | Zweck |
|---|---|
| index.html, css/app.css | Seite und Aussehen |
| js/config.js | Einstellungen: Ablage, Bereiche, Ordner, Quellen der Ansichten |
| js/graph.js | Anmeldung und SharePoint-Zugriff |
| js/app.js | Bedienung |
| js/warteschlange.js | Uploads ohne Netz |
| js/demo.js | Beispieldaten für die Vorschau |
| sw.js, manifest.webmanifest | App startet auch ohne Netz, lässt sich auf dem Startbildschirm ablegen. Bei Änderungen VERSION in sw.js hochzählen |

## Datendatei je Baustelle (seit 09.12.2026)
- In jedem Baustellenordner liegt `baustelle.json` (Name, Projekt-Nr., Kunde, Adresse der Baustelle, Koordinaten). Sie wandert mit dem Ordner.
- Angelegt und nachgefüllt wird sie vom PC-Skript im Unterordner `abgleich` (siehe dort ANLEITUNG.md). Der Unterordner `abgleich` gehört nie ins öffentliche Repo aufmass-app.
- Das Dashboard liest die Datei: Projekt-Nr. für die Ansichten 01 und 07, Knopf Navigation, Knopf In der Nähe (sortiert nach Luftlinie zum Gerät). Das Büro kann die Daten über "Daten bearbeiten" ändern.
- Übergang: Bis der Abgleich läuft, kommt die Liste zusätzlich aus Second Brain/memomeister_projekte.json.

## Fassung 37 (22.12.2026): Teilen
- **Aus der Liste:** Datei lange drücken oder "Auswählen" antippen, dann "Teilen". Geht mit bis zu 10 PDFs und Bildern auf einmal, nicht mit Ordnern.
- **Im Betrachter:** "Teilen" gibt die geöffnete Datei weiter. Ein PDF wird dafür nicht noch einmal geladen.
- Steht "Jetzt teilen" am Knopf, sind die Dateien geladen: noch einmal tippen.
- Kann das Gerät eine Datei nicht teilen (Dateiart oder Größe), liegt sie danach bei den Downloads.
- Das Gutachten-Dashboard nutzt dieselbe `js/app.js` und kann es ab Fassung 26 genauso.

## Fassung 38 (24.12.2026): Abnahme und Regiebericht
- Im Ordner "08 Abnahme & Mängel" öffnen die Knöpfe "Abnahme" und "Regiebericht" ein Formular. Kunde, Baustelle, Projekt-Nr. und Datum sind vorausgefüllt.
- **Abnahme:** ohne Mängel, mit Mängeln (Liste mit Frist und Fotos) oder verweigert (Grund). **Regiebericht:** Arbeiten, Stunden je Mitarbeiter, Material, keine Preise.
- Kunde und Monteur unterschreiben am Tablet. Unterschreibt der Kunde nicht, steht das im PDF.
- "Später weiter" (oder die Zurück-Taste) schließt das Formular, die Eingaben bleiben bis zum Schließen der App erhalten.
- Das PDF kommt in den Ordner, ohne Netz wartet es auf dem Gerät. Verschickt wird nichts. Name: `Regiebericht <Baustelle> <Uhrzeit> <Datum>.pdf`.
- Bausteine: `js/formulare.js`, `js/formularpdf.js`, `js/unterschrift.js`, `js/pdf.js`. Test: `node tests/formulare.js`.

## Fassung 39 (28.12.2026): Liste bleibt aktuell
- Die Liste der Mappen lädt nach, wenn das Dashboard wieder nach vorn kommt, und sonst alle 5 Minuten. Neu laden von Hand ist nicht mehr nötig.
- Wandert die geöffnete Mappe in einen anderen Bereich (zum Beispiel nach einer Rechnung), geht das Dashboard mit und sagt, wo sie liegt.
- "Bereich wechseln" bei einer schon verschobenen Mappe nennt den neuen Bereich. Alte Einträge ohne Ordner werden als solche gemeldet.
- Solange ein Fenster offen ist (Betrachter, Formular, Daten), ändert sich nichts. Das Gutachten-Dashboard lädt wie bisher nur beim Start.
- Test: `node tests/liste.js`.

## Fassung 40 (01.01.2027): Aufmaßblatt und Vorlagen
- Im Ordner "04 Aufmaß" heißt "Neues Aufmaß" jetzt "Aufmaßblatt". Daneben stehen die Vorlagen Attika, Dachfläche und Fassade. Jede öffnet die Zeichen-App mit einem leeren Blatt und der gewählten Vorlage (ab Zeichen-App Fassung 85).
- Die Liste der Vorlagen steht in `js/config.js` (`aufmassVorlagen`).

## Fassung 41 (01.01.2027): Zurück in den Ordner
- Aus der Zeichen-App zurück landet man in dem Ordner, aus dem man kam, mit Zurück-Taste und Knopf. Gilt für dieses eine Zurück, sonst öffnet das Dashboard wie bisher die letzte Baustelle.
- Test: `node tests/zurueck.js`.
