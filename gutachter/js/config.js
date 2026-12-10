// Einstellungen des Gutachten-Dashboards. Nur hier anpassen.
// Keine Passwörter oder Geheimnisse, keine Namen von Fällen: Die Client-ID ist öffentlich und darf im Code stehen.
// app.js, graph.js, warteschlange.js und css/app.css sind Kopien aus dem Baustellen-Dashboard (dort ändern, hierher kopieren).

export const CONFIG = {
  modus: 'gutachter',
  schluessel: 'gutachter',        // Speicher auf dem Gerät getrennt vom Baustellen-Dashboard
  warteDb: 'gutachter-dashboard',
  wort: { eins: 'Fall', viele: 'Fälle', mappe: 'Fall', mappen: 'Fälle' },

  // Dieselbe App-Registrierung wie Aufmaß-App und Baustellen-Dashboard
  clientId: 'ac4b7618-cded-4cd7-ab14-37da41e5a4fc',
  tenant: '1fbefc8e-a27f-46b0-b3b4-77e9f6250e96',

  // SharePoint-Bibliothek "Gutachter" der Site BauflaschnereiZolynski. Zugriff hat nur, wem SharePoint ihn gibt.
  driveId: 'b!kMQJYgajfUyg-aUFAJ21cJyAhKUcvM1DtFc9kpG401GdGfiOuNA4QoYUhEkq1vLY',
  scopes: ['Files.ReadWrite.All'],

  // Ablage der Fälle: <wurzel>/<Art>/<Jahr>/<Fall>/<Ordner>. Vorhandene Fälle bleiben, wie sie sind.
  wurzel: '02_Gutachten',
  datei: 'gutachten.json',
  abgeschlossen: 'Abgeschlossen',

  // Die App zeigt immer die Ordner, die wirklich in SharePoint liegen. ordnerListe: Ordner, die der Knopf
  // "Ordner anlegen" für einen Fall dieser Art anlegt (Plan Stefan 10.12.2026).
  alleFrei: true,
  freiAktionen: ['foto', 'galerie', 'notiz', 'datei'],
  arten: [
    { name: 'Privatgutachten', ordner: 'Privatgutachten', ordnerListe: [
      '01 Auftrag & Schriftverkehr', '02 Unterlagen & Pläne', '03 Ortstermin Bilder', '04 Aufmaß & Skizzen',
      '05 Notizen & Diktate', '06 Gutachten', '07 Rechnung'] },
    { name: 'Gerichtsgutachten', ordner: 'Gerichtsgutachten', ordnerListe: [
      '01 Beweisbeschluss & Gerichtsakte', '02 Schriftverkehr Gericht & Parteien', '03 Unterlagen & Pläne',
      '04 Ladung & Protokoll Ortstermin', '05 Ortstermin Bilder', '06 Aufmaß & Skizzen', '07 Notizen & Diktate',
      '08 Gutachten', '09 Vergütung'] },
  ],

  // Felder der Datendatei: Eingabefeld -> Name in gutachten.json
  felder: { datNr: 'aktenzeichen', datKunde: 'auftraggeber', datGericht: 'gericht', datAuftrag: 'auftragsdatum', datParteien: 'parteien' },

  // Im Baustellen-Dashboard genutzt, hier leer
  bereiche: [], ordner: [], belegOrdner: [], auftragOrdner: '', aufmassUrl: '../',

  // Skizzen: Die Zeichen-App (aufmassUrl) speichert mit diesem Schlüssel in die Bibliothek Gutachter
  // und nimmt den Blattkopf des Sachverständigen (Eintrag bibliotheken.gutachter in ihrer config.js).
  aufmassBibliothek: 'gutachter',
};
