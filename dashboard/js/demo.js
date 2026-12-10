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
    { bereich: 'Fertigung', projekt: 'Beispiel Serie', seit: '2026-11-18' },
  ],
  abgeschlossen: ['Beispiel abgeschlossen'],
};

// Freier Bereich: echte Ordner statt 01 bis 08
const o = (name, pfad) => ({ id: name, name, ordner: true, groesse: 0, geaendert: '2026-11-18T08:00:00Z', url: '#', bild: null, pfad });
const d = (name, pfad) => ({ id: name, name, ordner: false, groesse: 1000, geaendert: '2026-11-18T08:00:00Z', url: '#', bild: null, pfad });
const SERIE = '04_Baustellen/Fertigung/Beispiel Serie';
lager.set(SERIE, [o('Serienteile', SERIE), o('Kiesleisten', SERIE), d('baustelle.json', SERIE)]);
lager.set(SERIE + '/Serienteile', [o('Grundbleche', SERIE + '/Serienteile'), d('Zeichnung Serienteil.pdf', SERIE + '/Serienteile')]);
lager.set(SERIE + '/Serienteile/Grundbleche', [d('Grundblech 1.pdf', SERIE + '/Serienteile/Grundbleche')]);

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

const DATEN = new Map([
  ['04_Baustellen/Laufende Projekte/Beispiel Bv. Muster/baustelle.json', { name: 'Beispiel Bv. Muster', projektNr: '204998', kunde: 'Beispiel', adresse: { strasse: 'Marktplatz', hausnr: '1', plz: '73525', ort: 'Schwäbisch Gmünd' }, lat: 48.7996, lon: 9.7977, kontakt: { name: 'Max Beispiel', telefon: '07171 000000', mobil: '+49 170 0000000', email: 'max@beispiel.example', hinweis: 'Bauleiter' } }],
  ['04_Baustellen/Laufende Projekte/Beispiel Halle/baustelle.json', { name: 'Beispiel Halle', projektNr: '', kunde: '', adresse: { strasse: 'Bahnhofstraße', hausnr: '', plz: '73430', ort: 'Aalen' }, lat: 48.8413, lon: 10.0963 }],
]);
export const jsonLesen = async (pfad) => DATEN.get(pfad) || null;
export const jsonSchreiben = async (pfad, daten) => { DATEN.set(pfad, daten); };
