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
  // v84: eigene Standardmaße der Templates (für alle Geräte)
  standardDatei: '10_Vorlagen/Aufmass_App/Eigene_Standards.json',

  // v78: Preise für Kantteile. Liegt in einem Ordner, den nur das Büro öffnen kann; ohne Recht erscheint kein Preis-Knopf.
  preisDatei: '01_Verwaltung/Kantteil_Preise.json',

  // v67: Zurück-Knopf oben links: Adresse des Dashboards je Bibliothek ('' = Baustellen), relativ zur Zeichen-App
  dashboards: { '': 'dashboard/', gutachter: 'gutachter/' },
  // v67: PDF-Leser für "Einzeichnen" (liegt beim Dashboard, wird nur bei Bedarf geladen)
  pdfLeser: 'dashboard/lib/pdf.min.mjs',
  pdfArbeiter: 'dashboard/lib/pdf.worker.min.mjs',

  // Weitere Bibliotheken, in die die App auf Übergabe eines Dashboards speichert (?bibliothek=<Schlüssel>).
  // Blattkopf, Feldnamen und Dateiname richten sich dann nach diesem Eintrag.
  bibliotheken: {
    gutachter: {
      // SharePoint-Bibliothek "Gutachter" (wie im Gutachten-Dashboard)
      driveId: 'b!kMQJYgajfUyg-aUFAJ21cJyAhKUcvM1DtFc9kpG401GdGfiOuNA4QoYUhEkq1vLY',
      dateiArt: 'Skizze',
      absender: 'Stefan Zolynski, Sachverständiger im Klempnerhandwerk',
      felder: { kunde: 'Auftraggeber', baustelle: 'Fall', projektNr: 'Aktenzeichen' },
      // Kopf wie in der Vorlage Layout.docx (Bibliothek Gutachter, 05_Vorlagen)
      kopf: {
        logo: 'icons/logo_sv.jpg',
        zeilen: ['Von der Handwerkskammer Ulm öffentlich bestellter und vereidigter', 'Sachverständiger im Klempnerhandwerk'],
      },
    },
  },
};
