// v88: Randdetails an Fassade und Gaubenfront, Winkelstehfalz. Maße aus den von Stefan geprüften Entwürfen:
// "Fassadendetails Winkelstehfalz Entwurf V3 2026-12-25" (Sockel, Ecken, oberer Abschluss) und "Dachgaube 1,80 m Entwurf V10 2026-12-31" (Brustblech, U-Profil).
// zugabe = Mehrlänge der Schar an diesem Rand. schenkel = [Länge, Biegewinkel, Umschlag], positiv = im Uhrzeigersinn auf dem Blatt (wie js/winkel.js).
// Farbseite liegt überall außen.

const GRAD = Math.PI / 180, MAX = 4000; // längstes Kantteil, wie an der Attika
export const FASSADE = {
  sockel: { name: 'Sockel mit Zuluft', zugabe: 67, teile: () => [{ name: 'Sockelprofil gelocht', richtung: 90, schenkel: [[142], [31, 180, true], [95, -90], [10, 180, true]] }],
    info: 'Schar hängt mit Umschlag 25 im Sockelprofil. Lochung 3 Reihen Ø 5, Abstand 8, Reihen 10.' },
  brust: { name: 'Brustblech auf dem Ziegeldach', gaube: true, zugabe: 50, braucht: ['hauptdach'], info: 'Höhe aus der Neigung des Hauptdachs, oben gleich hoch wie das Seitenblech. Brustband wird eingehängt.',
    teile: (w) => [{ name: 'Brustblech mit Einhang', richtung: -90, schenkel: [[22], [Math.round(83 / Math.cos(w.hauptdach * GRAD)), -180, true], [120, -(90 - w.hauptdach)], [20, 180, true]] }, { name: 'Brustband', richtung: 180, schenkel: [[20], [150, -180, true]] }] },
  decke: { name: 'Abschluss unter Überstand', zugabe: 22, teile: () => [{ name: 'Taschenprofil gelocht', richtung: 0, schenkel: [[20], [107, 90], [65, -180, true], [32, 95], [20, 85], [11, 180, true]] }],
    info: 'Nur unter einem Überstand, der den Regen abhält. Lochung 3 Reihen Ø 5, Abstand 8, Reihen 10.' },
  attika: { name: 'Abschluss an der Attika', zugabe: -11, teile: () => [{ name: 'Lüftungswinkel gelocht', richtung: -90, schenkel: [[20], [44, 90], [70, 90]] }],
    info: 'Überdeckung 50, bei höheren Gebäuden 80 oder 100, dann wird der vordere Schenkel länger.' },
  uprofil: { name: 'U-Profil unter der Untersicht', gaube: true, zugabe: 22, braucht: ['gaubendach'], info: 'Langer Schenkel 65 hinten auf die Schalung, kurzer 35 mit Umschlag 11 vorne.',
    teile: (w, rand) => { const g = rand.art === 'oben' ? w.gaubendach : 0; return [{ name: 'U-Profil ungleich', richtung: -90, schenkel: [[65], [32, 90 + g], [35, 90 - g], [11, 180, true]] }]; } },
  ecke: { name: 'Außenecke mit Eckblende', zugabe: 0, teile: () => [{ name: 'Eckblende', richtung: 180, schenkel: [[8], [39, -180, true], [12, -90], [8, -180, true]] }],
    info: 'Zugabe der Eckschar 35 (25 + 10), läuft sie 25 über die Ecke 60. Blende an einer Seite vorkanten, die andere vor Ort zufalzen.' },
  innen: { name: 'Innenecke, Schar in der Ecke gekantet', zugabe: 0, teile: () => [], info: 'Falz auf jeder Seite 100 neben der Ecke (mindestens 75), Zuschnitt der Eckschar 290. Kein eigenes Kantteil.' },
};
export const ANGABEN = { hauptdach: 'Neigung Hauptdach', gaubendach: 'Neigung Gaubendach' };
/** Details, die an diesem Rand möglich sind */
export const fassadeFuer = (rand) => (rand.oeffnung ? [] : { unten: ['sockel', 'brust'], oben: ['decke', 'attika', 'uprofil'], schraeg: ['uprofil'], seite: ['ecke', 'innen'] }[rand.art] || []);
/** Vorschlag der App, '' = bitte selbst wählen. aussen = Rand liegt ganz links oder rechts */
export function fassadeVorschlag(rand, w, aussen) {
  const gaube = w.ansicht === 'gaube';
  if (rand.oeffnung) return '';
  if (rand.art === 'unten') return gaube ? 'brust' : 'sockel';
  if (rand.art === 'oben') return gaube ? 'uprofil' : 'decke';
  if (rand.art === 'seite') return aussen ? 'ecke' : '';
  return gaube && rand.q[0] < rand.p[0] ? 'uprofil' : ''; // schräger Rand an der Fassade: noch kein geprüftes Detail
}
/** Angaben, die ein gewähltes Detail noch braucht */
export function detailAngaben(w, raender) {
  const f = new Set();
  for (const r of raender) { const d = w.details[r.key]; for (const b of FASSADE[d]?.braucht || []) if (!(b === 'gaubendach' && r.art !== 'oben')) f.add(b); }
  return [...f];
}
/** Kantteile für die Kantliste: [{rolle, name, richtung, schenkel, abschnitte: [{laenge in m, stueck}]}], Längen netto ohne Überlappung */
export function fassadeKantteile(w, raender) {
  const m = new Map();
  for (const r of raender) {
    const d = FASSADE[w.details[r.key]], l = Math.hypot(r.q[0] - r.p[0], r.q[1] - r.p[1]);
    if (!d || (d.braucht || []).some(b => !(b === 'gaubendach' && r.art !== 'oben') && !Number.isFinite(w[b]))) continue;
    for (const t of d.teile(w, r)) {
      const k = t.name + JSON.stringify(t.schenkel), e = m.get(k) || { ...t, rolle: `detail-${m.size}-${t.name}`, abschnitte: [] }, n = Math.max(1, Math.ceil(l / MAX - 1e-9)), laenge = Math.ceil(l / n / 10 - 1e-6) / 100;
      const a = e.abschnitte.find(x => x.laenge === laenge); if (a) a.stueck += n; else e.abschnitte.push({ laenge, stueck: n });
      m.set(k, e);
    }
  }
  return [...m.values()];
}
