# Tests der Aufmaß-App
Stand: 09.12.2026

## Wofür
`alle.js` prüft nach jeder Änderung die wichtigsten Abläufe der App im unsichtbaren Browser: Start, Zuschnitt, Handschrift, Korrekturstift, Freihand-Bauteil, Zurück/Vor, Speichern, Öffnen, wartende Dateien, Tempo und Start aus dem Speicher. Es wird nichts nach SharePoint geschrieben.

## Start
Im Ordner `aufmass_app`:

```
node tests/alle.js
```

Am Ende steht "15 von 15 Tests bestanden". Bei einem Fehler steht der Name des Tests und der Grund in der Zeile darunter.

## Voraussetzung
Node und Playwright (`npm i playwright`, einmalig `npx playwright install chromium`).

## Neuer Test
In `alle.js` einen Block `await test('Name', async () => { ... })` ergänzen. `gleich(ist, soll)` und `wahr(bedingung, text)` melden Abweichungen.
