// Beispieldaten für die Vorschau (?demo=1). Erfundene Personen, Passwort jeweils das Kürzel.
// Echte Namen stehen nur in SharePoint (mitarbeiter.json), nie hier.

const vor = (tage) => new Date(Date.now() - tage * 864e5).toISOString();

export const DEMO_PERSONEN = [
  { id: 'demo-mm', name: 'Max Muster', kuerzel: 'MM', ordner: 'Max_Muster', rolle: 'mitarbeiter', unter18: false, aktiv: true,
    salz: 'demo1', pwHash: 'a9c4cdee0cbe0101d90ba375a03321a7e1179bb03da45a4b14e23bdcdd783147',
    module: ['grund', 'psa', 'leiter_fahrzeug', 'absturz', 'geruest', 'heiss', 'werkstatt', 'm01', 'm10', 'stapler'] },
  { id: 'demo-eb', name: 'Erika Beispiel', kuerzel: 'EB', ordner: 'Erika_Beispiel', rolle: 'mitarbeiter', unter18: true, aktiv: true,
    salz: 'demo2', pwHash: 'c68ff5db1c460fb6c695adef10b18c57419783848c34764ca3c02cd588d8ceda',
    module: ['grund', 'psa', 'leiter_fahrzeug'] },
  { id: 'demo-cd', name: 'Chef Demo', kuerzel: 'CD', ordner: 'Chef_Demo', rolle: 'unterweisender', unter18: false, aktiv: true,
    salz: 'demo3', pwHash: '10e51c1984f570b2f7a4336cf6487944ed65c3103c5881d577619925b5a3285c', module: [] },
];

export const DEMO_NACHWEISE = [
  { id: 'demo-1', personId: 'demo-mm', name: 'Max Muster', datum: vor(350), unterweisender: 'Chef Demo', pdf: '',
    module: [{ id: 'grund', stand: 'GB Rev. 2', fehler: 0, fragen: 4, bestaetigt: true }, { id: 'psa', stand: 'GB Rev. 2', fehler: 1, fragen: 4, bestaetigt: true }],
    rueckfragen: [] },
  { id: 'demo-2', personId: 'demo-eb', name: 'Erika Beispiel', datum: vor(60), unterweisender: 'Chef Demo', pdf: '',
    module: [{ id: 'grund', stand: 'GB Rev. 2', fehler: 0, fragen: 4, bestaetigt: true }, { id: 'psa', stand: 'GB Rev. 2', fehler: 0, fragen: 4, bestaetigt: true },
      { id: 'leiter_fahrzeug', stand: 'GB Rev. 2', fehler: 0, fragen: 3, bestaetigt: true }],
    rueckfragen: [] },
];
