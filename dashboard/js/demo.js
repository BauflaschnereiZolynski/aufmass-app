// Beispieldaten für die Vorschau ohne Anmeldung (Adresse mit ?demo=1).
// Gleiche Schnittstelle wie graph.js. Nichts wird gespeichert, alles bleibt im Speicher des Browsers.

const lager = new Map(); // Ordnerpfad -> Dateien

const LISTE = {
  projekte: [
    { bereich: 'Laufende Projekte', projekt: 'Beispiel Bv. Muster', seit: '2026-11-20' },
    { bereich: 'Laufende Projekte', projekt: 'Musterkunde Dachrinne 204999', seit: '2026-12-01' },
    { bereich: 'Laufende Projekte', projekt: 'Beispiel Halle', seit: '2026-11-03' },
    { bereich: 'Angebote abgegeben', projekt: 'Beispiel Angebot', seit: '2026-12-01' },
    { bereich: 'Angebote Erstellen', projekt: 'Beispiel Anfrage', seit: '2026-11-09' },
    { bereich: 'Abrechnen', projekt: 'Beispiel fertig', seit: '2026-11-15' },
    { bereich: 'Fertigung', projekt: 'Beispiel Serie', seit: '2026-11-18' },
  ],
  abgeschlossen: ['Beispiel abgeschlossen'],
};

// Freier Bereich: echte Ordner statt 01 bis 08
const o = (name, pfad) => ({ id: name, name, ordner: true, anzahl: 2, groesse: 0, geaendert: '2026-11-18T08:00:00Z', url: '#', bild: null, pfad });
const d = (name, pfad) => ({ id: name, name, ordner: false, groesse: 1000, geaendert: '2026-11-18T08:00:00Z', url: '#', bild: null, pfad });
const SERIE = '04_Baustellen/Fertigung/Beispiel Serie';
lager.set(SERIE, [o('Serienteile', SERIE), o('Kiesleisten', SERIE), d('baustelle.json', SERIE)]);
lager.set(SERIE + '/Serienteile', [o('Grundbleche', SERIE + '/Serienteile'), o('Zeichnungen', SERIE + '/Serienteile'), d('Zeichnung Serienteil.pdf', SERIE + '/Serienteile')]);
lager.set(SERIE + '/Serienteile/Zeichnungen', [d('Zeichnung Serienteil.aufmass', SERIE + '/Serienteile/Zeichnungen')]);
lager.set(SERIE + '/Serienteile/Grundbleche', [d('Grundblech 1.pdf', SERIE + '/Serienteile/Grundbleche')]);

// Fotos und Aufmaß einer Beispiel-Baustelle (für die Karten mit Vorschaubild und Kurzinfo)
const MUSTER = '04_Baustellen/Laufende Projekte/Beispiel Bv. Muster';
const dach = (f1, f2) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120"><rect width="160" height="120" fill="#b9c8d8"/><path d="M0 120V70l70-40 90 50v40z" fill="${f1}"/><path d="M70 30l90 50v40H70z" fill="${f2}"/></svg>`);
const musterFoto = (name, zeit, f1, f2) => ({ id: name, name, ordner: false, groesse: 1000, geaendert: zeit, url: '#', bild: dach(f1, f2), pfad: MUSTER + '/03 Baustellen Bilder' });
lager.set(MUSTER + '/03 Baustellen Bilder', [musterFoto('Foto Beispiel 1.jpg', '2026-12-09T10:14:00Z', '#5b6675', '#7d8794'),
  musterFoto('Foto Beispiel 2.jpg', '2026-12-10T08:02:00Z', '#8a5a3a', '#b8693a'), musterFoto('Foto Beispiel 3.jpg', '2026-12-08T15:40:00Z', '#3f4a57', '#62707f')]);
if (!lager.has(MUSTER + '/04 Aufmaß')) lager.set(MUSTER + '/04 Aufmaß', [d('Aufmass Beispiel Bv. Muster 2026-12-09.pdf', MUSTER + '/04 Aufmaß')]);

// Notizen einer Beispiel-Baustelle (für den Verlauf im Ordner 05 Notizen)
const musterNotiz = (name, zeit, text) => ({ id: name, name, ordner: false, groesse: 200, geaendert: zeit, url: '#', bild: null, pfad: MUSTER + '/05 Notizen', text });
lager.set(MUSTER + '/05 Notizen', [
  musterNotiz('Notiz Beispiel Bv. Muster 0715 2026-12-10.txt', '2026-12-10T06:15:00Z', 'Notiz Beispiel Bv. Muster\n10.12.2026, 07:15:02, Marvin Beispiel\n\nBaustelle eingerichtet.\n'),
  musterNotiz('Notiz Beispiel Bv. Muster 0830 2026-12-10.txt', '2026-12-10T07:30:00Z', 'Notiz Beispiel Bv. Muster\n10.12.2026, 08:30:11, Marvin Beispiel\n\nDachanschluss aufgenommen. Traufe Nordseite fehlt noch, Blech ist bestellt.\n'),
  musterNotiz('Notiz Beispiel Bv. Muster 1320 2026-12-09.txt', '2026-12-09T12:20:00Z', 'Notiz Beispiel Bv. Muster\n9.12.2026, 13:20:40, Stefan Beispiel\n\nMateriallieferung eingetroffen.\n'),
  d('Diktat Beispiel 2026-12-08.pdf', MUSTER + '/05 Notizen')]);
export async function textLesen(pfad) {
  const i = pfad.lastIndexOf('/');
  const e = (lager.get(pfad.slice(0, i)) || []).find(x => x.name === pfad.slice(i + 1));
  if (!e) return null;
  if (typeof e.text === 'string') return e.text;
  try { return await (await fetch(e.url)).text(); } catch { return null; }
}

export const eigeneJson = async () => LISTE;
export const darfLesen = async () => true;
export const gesperrt = () => false;
export const schonDa = async () => false;
export const inhalt = async (pfad) => lager.get(pfad) || [];
const beleg = (name, pfad, text) => ({ id: name, name, ordner: false, groesse: 1000, geaendert: new Date().toISOString(), url: '#', bild: null, pfad, ...(text ? { text } : {}) });
export const suchen = async (pfad, begriff) => {
  // Arbeitsaufträge zu Mappen ohne Projekt-Nr.: Der Beleg nennt die Nummer (eine bei "Halle", zwei verschiedene bei "Anfrage")
  if (/Arbeitsauftraege/.test(pfad) && /Halle/.test(begriff)) return [beleg('Arbeitsauftrag_900001 Beispiel.pdf', pfad, 'Arbeitsauftrag - Nr: 900001 Beispiel Bv. Halle Projekt Nr.: 204777')];
  if (/Arbeitsauftraege/.test(pfad) && /Anfrage/.test(begriff)) return [beleg('Arbeitsauftrag_900002 Beispiel.pdf', pfad, 'Projekt Nr.: 204778'), beleg('Arbeitsauftrag_900003 Beispiel.pdf', pfad, 'Projekt Nr.: 204779')];
  return [beleg(`Beispiel-Beleg ${begriff}.pdf`, pfad)];
};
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
  ['04_Baustellen/Fertigung/Beispiel Serie/baustelle.json', { name: 'Beispiel Serie', kunde: 'Beispiel', fertigung: { status: 'offen' } }],
  ['04_Baustellen/Laufende Projekte/Beispiel Halle/baustelle.json', { name: 'Beispiel Halle', projektNr: '', kunde: '', adresse: { strasse: 'Bahnhofstraße', hausnr: '', plz: '73430', ort: 'Aalen' }, lat: 48.8413, lon: 10.0963 }],
]);
// Unklare Fotos für "Fotos zuordnen"
const UNKLAR = '04_Baustellen/_Fotos unklar';
const farbe = (f) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120"><rect width="160" height="120" fill="${f}"/></svg>`);
const foto = (name, f) => ({ id: name, name, ordner: false, groesse: 1000, geaendert: '2026-12-08T10:00:00Z', url: '#', bild: farbe(f), pfad: UNKLAR });
lager.set(UNKLAR, [foto('Foto unklar 101502 4f2a 2026-12-08.jpg', '#9fb3c8'), foto('Foto unklar 101731 91c0 2026-12-08.jpg', '#bcccdc'),
  foto('Foto unklar 154410 07be 2026-12-09.jpg', '#829ab1'), d('fotos_unklar.json', UNKLAR)]);
const kand = [{ bereich: 'Laufende Projekte', ordner: 'Beispiel Bv. Muster', name: 'Beispiel Bv. Muster', m: 12 },
  { bereich: 'Laufende Projekte', ordner: 'Beispiel Halle', name: 'Beispiel Halle', m: 31 }];
DATEN.set(UNKLAR + '/fotos_unklar.json', {
  'Foto unklar 101502 4f2a 2026-12-08.jpg': { aufnahme: '2026-12-08T10:15:02', kandidaten: kand },
  'Foto unklar 101731 91c0 2026-12-08.jpg': { aufnahme: '2026-12-08T10:17:31', kandidaten: kand },
  'Foto unklar 154410 07be 2026-12-09.jpg': { aufnahme: '2026-12-09T15:44:10', kandidaten: kand.slice(0, 1) },
});
export async function ordnerSichern(pfad) {
  if (!lager.has(pfad)) lager.set(pfad, []);
  const teile = pfad.split('/'), name = teile.pop(), eltern = teile.join('/');
  const liste = lager.get(eltern) || [];
  if (!liste.some(x => x.ordner && x.name === name)) { liste.push(o(name, eltern)); lager.set(eltern, liste); }
  return pfad;
}
export async function mappeVerschieben(pfad, zielPfad) {
  const [, bereich, name] = pfad.split('/'), ziel = zielPfad.split('/')[1];
  if (LISTE.projekte.some(p => p.bereich === ziel && p.projekt === name)) throw Object.assign(new Error('Name vergeben'), { status: 409 });
  const e = LISTE.projekte.find(p => p.bereich === bereich && p.projekt === name);
  if (!e) throw Object.assign(new Error('Ordner fehlt'), { status: 404 });
  e.bereich = ziel;
  for (const [k, v] of [...lager]) if (k === pfad || k.startsWith(pfad + '/')) { lager.delete(k); lager.set(`${zielPfad}/${name}${k.slice(pfad.length)}`, v); }
}
export async function verschieben(id, zielPfad, nameFn) {
  for (const [pfad, liste] of lager) {
    const i = liste.findIndex(x => x.id === id);
    if (i < 0) continue;
    const [x] = liste.splice(i, 1);
    const ziel = lager.get(zielPfad) || [];
    let n = 1;
    while (ziel.some(y => y.name === nameFn(n))) n++;
    ziel.push({ ...x, name: nameFn(n), id: nameFn(n), pfad: zielPfad });
    lager.set(zielPfad, ziel);
    return;
  }
}

export const jsonLesen = async (pfad) => DATEN.get(pfad) || null;
export const jsonSchreiben = async (pfad, daten) => { DATEN.set(pfad, daten); };

export async function loeschen(id) {
  for (const [pfad, liste] of lager) {
    const i = liste.findIndex(x => x.id === id);
    if (i >= 0) { liste.splice(i, 1); lager.set(pfad, liste); return; }
  }
  // ganze Mappe (id = Pfad): aus der Liste nehmen
  const i = LISTE.projekte.findIndex(p => id === `04_Baustellen/${p.bereich}/${p.projekt}`);
  if (i >= 0) LISTE.projekte.splice(i, 1);
}
export const bildOriginal = async (id) => bildGross(id);
export const anzahl = async (id) => {
  for (const [pfad, liste] of lager) { const x = liste.find(y => y.id === id); if (x) return (lager.get(`${pfad}/${x.name}`) || []).length; }
  return (lager.get(id) || []).length;
};
export const bildGross = async (id) => {
  for (const liste of lager.values()) { const x = liste.find(y => y.id === id); if (x) return x.bild || x.url; }
  return '';
};
