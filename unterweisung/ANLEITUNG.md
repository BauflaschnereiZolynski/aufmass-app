# Unterweisungs-App (Arbeitsschutz)
Stand: 16.12.2026 (v2: Hautschutz-Thema nach GB Rev. 3, nur Thema "psa" wieder fällig). Auftrag Stefan 15.12.2026 ("ok ich möchte eine App für alle").

## Was sie macht
Mitarbeiter wählen am Tablet ihren Namen, geben ihr Passwort ein und durchlaufen die fälligen Themen der Gefährdungsbeurteilung: lesen, Verständnisfragen (falsche Antwort: Erklärung, Frage kommt erneut), Rückfragen an Stefan, Unterschrift mit Finger oder Stift. Danach schließt der Unterweisende (Stefan) ab: Rückfragen beantworten, persönlich Erledigtes anhaken, Passwort, Unterschrift. Die App erzeugt das PDF und legt es selbst im Personalordner ab.

## Ablage (SharePoint, Bibliothek Dokumente)
| Was | Wo |
|---|---|
| Nachweis je Unterweisung (PDF) | `02_Personal/Mitarbeiter/<Ordner>/Unterweisungen/Unterweisung <Name> <HHMM> <JJJJ-MM-TT>.pdf` |
| Mitarbeiter, Kürzel, Passwort (nur verschlüsselt), Themen je Person | `04_Baustellen/Arbeitsschutz & Gebrauchsanweisungen/Gefährdungsbeurteilung/Unterweisung/mitarbeiter.json` |
| Register aller Unterweisungen (für Ampel und Fälligkeit) | gleicher Ordner, `nachweise.json` |

Namen und Passwörter stehen nie im Code (der liegt öffentlich). Ohne Netz bleibt ein Nachweis auf dem Tablet und wird automatisch hochgeladen, sobald es wieder geht (Hinweis in der Verwaltung).

## Fälligkeit (Annahme, keine Rechtsberatung)
- Noch nie unterwiesen: rot ("noch nie", Erstunterweisung).
- Wiederholung nach 12 Monaten (§ 4 DGUV Vorschrift 1), unter 18 Jahren nach 6 Monaten (§ 29 JArbSchG). 30 Tage vorher gelb.
- Neue Fassung der Gefährdungsbeurteilung: in `js/inhalte.js` STAND hochsetzen (z. B. "GB Rev. 3"). Alle Themen werden sofort fällig. Einzelnes Thema: dort `stand` setzen.
- Themen mit Pflicht zum persönlichen Teil (Gefahrstoffe mündlich nach § 14 GefStoffV, PSA gegen Absturz mit Übung, Stapler und Manitou nur mit Beauftragung) zählen nur, wenn Stefan sie beim Abschluss anhakt.

## Verwaltung
Stefan meldet sich mit seinem Namen an und kommt in die Verwaltung: Übersicht (Ampel je Person und Thema), Person anlegen oder bearbeiten (Kürzel, Ordner, Passwort, unter 18, Themen), letzte Nachweise. Ausgeschiedene Personen nur auf "nicht aktiv" setzen, nicht löschen.

## Adresse und einmalige Einrichtung
- Adresse: https://bauflaschnereizolynski.github.io/aufmass-app/unterweisung/ (Vorschau ohne Anmeldung: `?demo=1`, Passwort dort jeweils das Kürzel, z. B. MM).
- Einmalig in Entra (App-Registrierung ac4b7618, "Authentifizierung", Plattform SPA): die Adresse oben als Umleitungs-URI ergänzen.
- Tablet: Adresse öffnen, "Mit Microsoft anmelden" (Firmenkonto mit Zugriff auf 02_Personal), dann im Browser-Menü "Zum Startbildschirm hinzufügen".

## Testen am PC
`unterweisung_test_starten.bat` doppelklicken: öffnet die Vorschau unter http://localhost:8765/?demo=1. Prüflauf mit Playwright: `node tests/demo_ablauf.js http://localhost:8765/ <Ausgabeordner>`.

## Dateien
| Datei | Zweck |
|---|---|
| js/inhalte.js | Themen, Punkte und Verständnisfragen aus der Gefährdungsbeurteilung Rev. 2 |
| js/config.js | Ablageorte, Intervalle, Sperre nach Untätigkeit |
| js/app.js | Bedienung, Fälligkeit, Verwaltung |
| js/nachweis.js, js/pdf.js | PDF-Nachweis (A4, Logo 95 mm oben rechts, beide Unterschriften als Linien) |
| js/unterschrift.js | Unterschriftenfeld |
| js/graph.js | Anmeldung und SharePoint (aus dem Baustellen-Dashboard) |
| js/demo.js | Beispieldaten der Vorschau (erfundene Personen) |
| sw.js | Start ohne Netz; bei Änderungen VERSION hochzählen |
