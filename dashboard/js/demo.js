// Beispieldaten für die Vorschau ohne Anmeldung (Adresse mit ?demo=1).
// Gleiche Schnittstelle wie graph.js. Nichts wird gespeichert, alles bleibt im Speicher des Browsers.

const lager = new Map(); // Ordnerpfad -> Dateien

const LISTE = {
  projekte: [
    { bereich: 'Laufende Projekte', projekt: 'Beispiel Bv. Muster', seit: '2026-11-20' },
    { bereich: 'Laufende Projekte', projekt: 'Musterkunde Dachrinne 204999', seit: '2026-12-01' },
    { bereich: 'Laufende Projekte', projekt: 'Beispiel Halle', seit: '2026-11-03' },
    { bereich: 'Angebote Erstellen', projekt: 'Beispiel Anfrage', seit: '2026-11-09' },
    { bereich: 'Abrechnen', projekt: 'Beispiel fertig', seit: '2026-11-15' },
  ],
  abgeschlossen: ['Beispiel abgeschlossen'],
};

export const eigeneJson = async () => LISTE;
export const darfLesen = async () => true;
export const gesperrt = () => false;
export const schonDa = async () => false;
export const inhalt = async (pfad) => lager.get(pfad) || [];
export const suchen = async (pfad, begriff) => [{
  id: 'demo', name: `Beispiel-Beleg ${begriff}.pdf`, ordner: false, groesse: 1000,
  geaendert: new Date().toISOString(), url: '#', bild: null, pfad,
}];
export async function hochladen(pfad, name, blob) {
  const liste = lager.get(pfad) || [];
  liste.push({
    id: String(Date.now()), name, ordner: false, groesse: blob.size, geaendert: new Date().toISOString(),
    url: URL.createObjectURL(blob), bild: blob.type.startsWith('image/') ? URL.createObjectURL(blob) : null, pfad,
  });
  lager.set(pfad, liste);
}
