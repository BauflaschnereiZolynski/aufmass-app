# Aufmaß-App: Bereitstellung und App-Registrierung (einmalig)

Die App läuft im Browser des Tablets und braucht eine feste HTTPS-Adresse. Die Anmeldung bei SharePoint läuft über eine App-Registrierung in Microsoft Entra. Es gibt kein Passwort und keinen geheimen Schlüssel in der App: Jeder meldet sich mit seinem eigenen Microsoft-Konto an und sieht nur, was er auch in SharePoint sieht.

## Schritt 1: Adresse bereitstellen (Azure Static Web Apps, kostenlos)
1. https://portal.azure.com mit sz@ öffnen > "Static Web Apps" > "Erstellen".
2. Abonnement: vorhandenes oder kostenloses anlegen. Ressourcengruppe: `aufmass`. Name: `aufmass-zolynski`. Plan: **Free**. Region: West Europe.
3. Quelle: **GitHub**, Repo `zolynski-scripts`, Branch `main`.
4. Build-Vorgaben: **Benutzerdefiniert**. App-Speicherort: `aufmass_app`. API-Speicherort: leer. Ausgabespeicherort: leer.
5. "Überprüfen und erstellen". Azure legt im Repo eine GitHub-Aktion an und stellt die App bei jeder Änderung neu bereit.
6. Die angezeigte Adresse notieren, z. B. `https://<name>.azurestaticapps.net/`.

## Schritt 2: App-Registrierung
1. https://entra.microsoft.com > Identität > Anwendungen > **App-Registrierungen** > "Neue Registrierung".
2. Name: `Aufmass-App Zolynski`.
3. Unterstützte Kontotypen: **Nur Konten in diesem Organisationsverzeichnis**.
4. Umleitungs-URI: Plattform **Single-Page-Anwendung (SPA)**, Adresse aus Schritt 1 (mit `/` am Ende). Registrieren.
5. Unter "Authentifizierung" zusätzlich `http://localhost:8765/` als SPA-Umleitungs-URI eintragen (für Tests am PC).
6. **API-Berechtigungen** > "Berechtigung hinzufügen" > Microsoft Graph > **Delegierte Berechtigungen** > `Files.ReadWrite.All` > hinzufügen. Danach "Administratorzustimmung für Zolynski Bauflaschnerei GmbH erteilen".
7. Unter "Übersicht" die **Anwendungs-ID (Client)** kopieren.

Kein geheimer Clientschlüssel und kein Zertifikat anlegen. Die App braucht keins.

## Schritt 3: Eintragen
In `aufmass_app/js/config.js` bei `clientId` die Anwendungs-ID eintragen. In `aufmass_app/sw.js` VERSION hochzählen (z. B. `aufmass-v2`). Commit nach `main`: Die App ist nach etwa 2 Minuten neu bereitgestellt.
