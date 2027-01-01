// Einstellungen des Baustellen-Dashboards. Nur hier anpassen.
// Keine Passwörter oder Geheimnisse: Die Client-ID ist öffentlich und darf im Code stehen.

export const CONFIG = {
  // Dieselbe App-Registrierung wie die Aufmaß-App
  clientId: 'ac4b7618-cded-4cd7-ab14-37da41e5a4fc',
  tenant: '1fbefc8e-a27f-46b0-b3b4-77e9f6250e96', // Zolynski Bauflaschnerei GmbH

  // SharePoint-Bibliothek "Dokumente" der Site BauflaschnereiZolynski
  driveId: 'b!kMQJYgajfUyg-aUFAJ21cJyAhKUcvM1DtFc9kpG401FVb4JokI6RQrJrMHiEYZy9',
  scopes: ['Files.ReadWrite.All'],

  // Ablage der Baustellen: <wurzel>/<Bereich>/<Baustelle>/<Ordner>
  wurzel: '04_Baustellen',

  // Teststufe: Liste der Baustellen aus dem MemoMeister-Export im Second Brain
  // (persönliches OneDrive des angemeldeten Benutzers). Fehlt die Datei, zählen nur
  // die Ordner in SharePoint.
  listeDatei: 'Second Brain/memomeister_projekte.json',

  // Reihenfolge der Bereiche wie in MemoMeister. Weitere Bereiche aus der Liste folgen dahinter.
  bereiche: ['Laufende Projekte', 'Angebote abgegeben', 'Angebote Erstellen', 'Abrechnen', 'Abgeschlossene Projekte',
    'Fertigung', 'Bestellungen', 'Wartungsverträge', 'Schwarzes Brett', 'Arbeitsschutz & Gebrauchsanweisungen'],

  // Gruppen in der linken Spalte (Stefan 18.12.2026): Überschrift mit eingerückten Einträgen.
  // In SharePoint bleiben es eigene Ordner unter <wurzel>, "titel" ist nur der Name im Dashboard.
  gruppen: [{ name: 'Angebote', teile: [
    { bereich: 'Angebote abgegeben', titel: 'Abgegebene Angebote' },
    { bereich: 'Angebote Erstellen', titel: 'Noch zu erstellende Angebote' },
  ] }],

  // Bereiche ohne feste Ordner 01 bis 08: Hier zeigt das Dashboard die Ordner so, wie sie in SharePoint
  // liegen (Struktur aus MemoMeister, Stefan 09.12.2026).
  freieBereiche: ['Fertigung', 'Bestellungen', 'Wartungsverträge', 'Schwarzes Brett', 'Arbeitsschutz & Gebrauchsanweisungen'],

  // Ordner je Baustelle.
  // art "ordner": echter Ordner in SharePoint (entsteht beim ersten Speichern).
  // art "auftrag" und "belege": nur Ansicht auf 14_Streit_Belege, nichts wird kopiert.
  ordner: [
    { name: '01 Arbeitsauftrag', art: 'auftrag',
      text: 'Arbeitsaufträge der Baustelle, dazu die passenden Aufträge aus den Streit-Belegen.' },
    { name: '02 Pläne & Unterlagen', art: 'ordner', aktionen: ['datei'],
      text: 'Pläne und Unterlagen der Baustelle.' },
    { name: '03 Baustellen Bilder', art: 'ordner', aktionen: ['foto', 'galerie'],
      text: 'Fotos der Baustelle.' },
    { name: '04 Aufmaß', art: 'ordner', aktionen: ['aufmass', 'datei'],
      text: 'Aufmaße. "Aufmaßblatt" öffnet ein leeres Blatt für diese Baustelle, die Vorlagen gleich das passende Bauteil.' },
    { name: '05 Notizen', art: 'ordner', aktionen: ['notiz', 'datei'],
      text: 'Notizen und Diktate.' },
    { name: '06 Material & Lieferscheine', art: 'ordner', aktionen: ['foto', 'datei'],
      text: 'Bestellungen, Lieferscheine, Kantlisten.' },
    { name: '07 Angebot & Rechnung', art: 'belege', nurBuero: true,
      text: 'Nur für das Büro. Ansicht auf Angebote, Auftragsbestätigungen und Rechnungen in 14_Streit_Belege.' },
    { name: '08 Abnahme & Mängel', art: 'ordner', aktionen: ['abnahme', 'regie', 'foto', 'datei'],
      text: 'Abnahmeprotokoll, Mängelfotos, Regieberichte.' },
  ],

  // Quellen der Ansichten (Pfad ab Bibliothek "Dokumente")
  auftragOrdner: '14_Streit_Belege/Arbeitsauftraege',
  belegOrdner: ['14_Streit_Belege/Angebote', '14_Streit_Belege/Auftragsbestaetigungen', '14_Streit_Belege/Rechnungen'],

  // Unklare Handyfotos (zwei Baustellen zu nah beieinander): Die Foto-Aufgabe am PC legt Kopien in diesen
  // Ordner unter <wurzel>, das Büro ordnet sie im Dashboard zu. Liste der Baustellen zur Auswahl: fotosListe.
  fotosUnklar: '_Fotos unklar',
  fotosListe: 'fotos_unklar.json',
  fotosKeine: 'Keine Baustelle',
  fotoOrdner: '03 Baustellen Bilder',

  // v40: Vorlagen im Ordner Aufmaß, [Kennung in der Zeichen-App, Name]
  aufmassVorlagen: [['attika', 'Attika'], ['dach', 'Dachfläche'], ['fassade', 'Fassade']],

  // Adresse der Aufmaß-App, relativ zum Dashboard. Veröffentlicht liegt das Dashboard als
  // Unterordner "dashboard" in der Aufmaß-App, also eine Ebene darüber.
  // Liegt dort keine Aufmaß-App (z. B. beim Test am PC), meldet das Dashboard es.
  aufmassUrl: '../',
};
