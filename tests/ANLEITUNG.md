# Tests der Aufmaß-App
Stand: 09.12.2026

## Wofür
`alle.js` prüft nach jeder Änderung die wichtigsten Abläufe der App im unsichtbaren Browser: Start, Zuschnitt, Handschrift (auch gedreht), Korrekturstift, Freihand-Bauteil, Radierer, Zurück/Vor, Speichern, Öffnen, wartende Dateien, Übergabe vom Dashboard, Kantliste, Vektor-PDF, Tempo und Start aus dem Speicher. Es wird nichts nach SharePoint geschrieben.

## Start
Im Ordner `aufmass_app`:

```
node tests/alle.js
```

Am Ende steht "22 von 22 Tests bestanden". Bei einem Fehler steht der Name des Tests und der Grund in der Zeile darunter.

## Voraussetzung
Node und Playwright (`npm i playwright`, einmalig `npx playwright install chromium`).

## Neuer Test
In `alle.js` einen Block `await test('Name', async () => { ... })` ergänzen. `gleich(ist, soll)` und `wahr(bedingung, text)` melden Abweichungen.
