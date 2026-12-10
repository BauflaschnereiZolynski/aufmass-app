# Gutachten-Dashboard
Stand: 10.12.2026 (Stufe 1, Plan Stefan 10.12.2026)

## Wofür
Wie das Baustellen-Dashboard, aber für die Gutachten des Sachverständigen. Eigene Adresse, eigene Farbe, eigene Bibliothek.
- Adresse: https://bauflaschnereizolynski.github.io/aufmass-app/gutachter/ (Vorschau mit Beispieldaten: ?demo=1)
- Ablage: SharePoint-Bibliothek "Gutachter", 02_Gutachten/<Privatgutachten oder Gerichtsgutachten>/<Jahr>/<Fall>
- Zugriff: Wer die Bibliothek "Gutachter" in SharePoint nicht lesen darf, sieht nichts.

## So arbeitet es
- Bereiche: Privatgutachten, Gerichtsgutachten, Abgeschlossen.
- Die App zeigt die Ordner, die wirklich im Fall liegen. Vorhandene Fälle bleiben, wie sie sind.
- Knopf "Ordner anlegen": legt die vorgesehenen Ordner der Art an (privat 01 bis 07, Gericht 01 bis 09, Liste in js/config.js).
- "Daten bearbeiten" schreibt gutachten.json in den Fall: Aktenzeichen, Auftraggeber oder Gericht, Parteien, Fristen, Objekt, Kontakt, Haken "abgeschlossen".
- Fristen stehen oben im Fall. Orange: höchstens 7 Tage. Rot: vorbei.
- Abgeschlossen: Haken in den Daten. Fälle ohne Datendatei aus früheren Jahren zählen als abgeschlossen.
- Neuer Fall: Ordner in SharePoint unter dem Jahr anlegen (oder Claude beauftragen), im Dashboard "Ordner anlegen" tippen.
- Aufmaß-App ist hier noch nicht angebunden (sie speichert in die Bibliothek "Dokumente").

## Technik
- js/app.js, js/graph.js, js/warteschlange.js, css/app.css und lib sind Kopien aus baustellen_dashboard. Dort ändern, hierher kopieren.
- Eigene Dateien: index.html, js/config.js, js/demo.js, css/gutachter.css, sw.js, manifest, icons.
- Veröffentlichen: Ordner als "gutachter" ins Repo aufmass-app kopieren, VERSION in sw.js hochzählen.
- Einmalig in Entra (App ac4b7618): SPA-Umleitung https://bauflaschnereizolynski.github.io/aufmass-app/gutachter/ zusätzlich eintragen.
- Im öffentlichen Repo stehen keine Namen von Fällen.
