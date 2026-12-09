// Einstellungen der Aufmaß-App. Nur hier anpassen.
// Keine Passwörter oder Geheimnisse: Die Client-ID ist öffentlich und darf im Code stehen.

export const CONFIG = {
  // Aus der App-Registrierung (siehe APP_REGISTRIERUNG.md), Feld "Anwendungs-ID (Client)"
  clientId: 'ac4b7618-cded-4cd7-ab14-37da41e5a4fc',

  // Mandant: Firmen-Domain reicht
  tenant: '1fbefc8e-a27f-46b0-b3b4-77e9f6250e96', // Zolynski Bauflaschnerei GmbH

  // SharePoint-Bibliothek "Dokumente" der Site BauflaschnereiZolynski
  driveId: 'b!kMQJYgajfUyg-aUFAJ21cJyAhKUcvM1DtFc9kpG401FVb4JokI6RQrJrMHiEYZy9',

  // Schnellwahl in der Ordnerauswahl (Pfad ab Bibliothek "Dokumente")
  startOrdner: [
    { name: 'Baustellen', pfad: '04_Baustellen' },
    { name: 'Anfragen und Angebote', pfad: '03_Anfragen_Angebote' },
    { name: 'Skizzen, Pläne, Scans', pfad: '04_Baustellen/Skizzen_Plaene_Scans' },
  ],

  // Rechte: nur Dateien lesen und schreiben, für den angemeldeten Benutzer
  scopes: ['Files.ReadWrite.All'],

  // Dateiname: "<Art> <Name> <Datum>.pdf" (Datum immer am Ende)
  dateiArt: 'Aufmass',
  // Eigene Standardprofile (für alle Geräte)
  profilDatei: '10_Vorlagen/Aufmass_App/Eigene_Profile.json',
};
