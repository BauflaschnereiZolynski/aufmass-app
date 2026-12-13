// Beispieldaten für die Vorschau ohne Anmeldung (Adresse mit ?demo=1). Erfundene Fälle.
// Gleiche Schnittstelle wie graph.js. Nichts wird gespeichert, alles bleibt im Speicher des Browsers.

const lager = new Map(); // Ordnerpfad -> Einträge
const o = (name, pfad) => ({ id: pfad + '/' + name, name, ordner: true, groesse: 0, geaendert: '2026-11-18T08:00:00Z', url: '#', bild: null, pfad });
const d = (name, pfad) => ({ id: pfad + '/' + name, name, ordner: false, groesse: 1000, geaendert: '2026-11-18T08:00:00Z', url: '#', bild: null, pfad });
const P = '02_Gutachten/Privatgutachten', G = '02_Gutachten/Gerichtsgutachten';
lager.set(P, [o('2025', P), o('2026', P)]);
lager.set(P + '/2025', [o('Beispiel Altfall', P + '/2025')]);
lager.set(P + '/2026', [o('Beispiel Flachdach', P + '/2026'), o('Beispiel Abnahme', P + '/2026')]);
lager.set(P + '/2025/Beispiel Altfall', [o('01_Dokumente', P + '/2025/Beispiel Altfall'), o('02_Bilder', P + '/2025/Beispiel Altfall')]);
lager.set(P + '/2026/Beispiel Abnahme', [d('Stellungnahme Beispiel.pdf', P + '/2026/Beispiel Abnahme')]);
const F = P + '/2026/Beispiel Flachdach';
lager.set(F, ['01 Auftrag & Schriftverkehr', '02 Unterlagen & Pläne', '03 Ortstermin Bilder', '04 Aufmaß & Skizzen', '05 Notizen & Diktate', '06 Gutachten', '07 Rechnung'].map(n => o(n, F)));
lager.set(F + '/01 Auftrag & Schriftverkehr', [d('Vertrag Beispiel.pdf', F + '/01 Auftrag & Schriftverkehr')]);
lager.set(F + '/04 Aufmaß & Skizzen', [o('Zeichnungen', F + '/04 Aufmaß & Skizzen'), d('Skizze Beispiel Flachdach 2026-12-10.pdf', F + '/04 Aufmaß & Skizzen')]);
lager.set(F + '/04 Aufmaß & Skizzen/Zeichnungen', [d('Skizze Beispiel Flachdach 2026-12-10.aufmass', F + '/04 Aufmaß & Skizzen/Zeichnungen')]);
lager.set(G, [o('2026', G)]);
lager.set(G + '/2026', [o('Beispiel gegen Muster', G + '/2026')]);
lager.set(G + '/2026/Beispiel gegen Muster', []);

const tag = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const DATEN = new Map([
  [F + '/gutachten.json', { art: 'Privatgutachten', status: 'offen', aktenzeichen: 'P 2026-03', auftraggeber: 'Max Beispiel', auftragsdatum: '2026-11-20',
    adresse: { strasse: 'Marktplatz', hausnr: '1', plz: '73525', ort: 'Schwäbisch Gmünd' }, kontakt: { name: 'Max Beispiel', telefon: '07171 000000' } }],
  [G + '/2026/Beispiel gegen Muster/gutachten.json', { art: 'Gerichtsgutachten', status: 'offen', aktenzeichen: '1 O 000/26', gericht: 'Landgericht Beispielstadt',
    parteien: 'Kläger: Beispiel, RA Muster\nBeklagte: Muster GmbH, RA Beispiel', fristen: [{ datum: tag(5), text: 'Ortstermin' }, { datum: tag(40), text: 'Gutachten abgeben' }],
    adresse: { strasse: 'Bahnhofstraße', hausnr: '2', plz: '73430', ort: 'Aalen' } }],
]);

export const eigeneJson = async () => null;
export const darfLesen = async () => true;
export const gesperrt = () => false;
export const schonDa = async () => false;
export const inhalt = async (pfad) => (lager.get(pfad) || []).slice();
export const suchen = async () => [];
export async function hochladen(pfad, name, blob) {
  const liste = lager.get(pfad) || [];
  liste.push({ id: String(Date.now()), name, ordner: false, groesse: blob.size, geaendert: new Date().toISOString(),
    url: URL.createObjectURL(blob), bild: blob.type.startsWith('image/') ? URL.createObjectURL(blob) : null, pfad });
  lager.set(pfad, liste);
}
export async function ordnerSichern(pfad) {
  if (!lager.has(pfad)) lager.set(pfad, []);
  const teile = pfad.split('/'), name = teile.pop(), eltern = teile.join('/');
  const liste = lager.get(eltern) || [];
  if (!liste.some(x => x.ordner && x.name === name)) { liste.push(o(name, eltern)); lager.set(eltern, liste); }
  return pfad;
}
export const verschieben = async () => {};
export async function textLesen(pfad) {
  const i = pfad.lastIndexOf('/');
  const e = (lager.get(pfad.slice(0, i)) || []).find(x => x.name === pfad.slice(i + 1));
  if (!e) return null;
  try { return await (await fetch(e.url)).text(); } catch { return null; }
}
export const jsonLesen = async (pfad) => DATEN.get(pfad) || null;
export const jsonSchreiben = async (pfad, daten) => { DATEN.set(pfad, daten); };

export async function loeschen(id) {
  for (const [pfad, liste] of lager) {
    const i = liste.findIndex(x => x.id === id);
    if (i >= 0) { liste.splice(i, 1); lager.set(pfad, liste); return; }
  }
}
export const bildGross = async (id) => {
  for (const liste of lager.values()) { const x = liste.find(y => y.id === id); if (x) return x.bild || x.url; }
  return '';
};
export const bildOriginal = async (id) => bildGross(id);
export const anzahl = async (id) => {
  for (const [pfad, liste] of lager) { const x = liste.find(y => y.id === id); if (x) return (lager.get(`${pfad}/${x.name}`) || []).length; }
  return (lager.get(id) || []).length;
};
