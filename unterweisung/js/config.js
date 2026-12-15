// Einstellungen der Unterweisungs-App. Nur hier anpassen.
// Keine Namen, Passwörter oder Geheimnisse in diese Datei: Sie liegt öffentlich im Netz.
// Mitarbeiter und Nachweise stehen nur in SharePoint (datenOrdner).

export const CONFIG = {
  // Dieselbe App-Registrierung wie Aufmaß-App und Baustellen-Dashboard
  clientId: 'ac4b7618-cded-4cd7-ab14-37da41e5a4fc',
  tenant: '1fbefc8e-a27f-46b0-b3b4-77e9f6250e96', // Zolynski Bauflaschnerei GmbH

  // SharePoint-Bibliothek "Dokumente" der Site BauflaschnereiZolynski
  driveId: 'b!kMQJYgajfUyg-aUFAJ21cJyAhKUcvM1DtFc9kpG401FVb4JokI6RQrJrMHiEYZy9',
  scopes: ['Files.ReadWrite.All'],

  // Daten der App: mitarbeiter.json (Namen, Kürzel, Passwort verschlüsselt, Module) und nachweise.json (Register)
  datenOrdner: '04_Baustellen/Arbeitsschutz & Gebrauchsanweisungen/Gefährdungsbeurteilung/Unterweisung',

  // Ablage der unterschriebenen Nachweise je Mitarbeiter: <personalOrdner>/<ordner des Mitarbeiters>/<nachweisUnterordner>
  personalOrdner: '02_Personal/Mitarbeiter',
  nachweisUnterordner: 'Unterweisungen',

  // Wiederholung in Monaten (§ 4 DGUV Vorschrift 1: mindestens jährlich; unter 18: halbjährlich nach § 29 JArbSchG)
  intervallMonate: 12,
  intervallMonateUnter18: 6,
  // So viele Tage vor Ablauf wird ein Modul gelb
  vorlaufTage: 30,

  // Nach so vielen Sekunden ohne Bedienung zurück zur Namensauswahl
  sperreNachSekunden: 300,

  firma: 'Zolynski Bauflaschnerei GmbH',
  anschrift: 'Auf der Höhe 45, 73529 Schwäbisch Gmünd-Straßdorf',
};
