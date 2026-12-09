// Standarddetails (Kantteile) aus "Sammlung Standarddetails" (Schnitte A bis I).
// Jeder Schnitt als Kantenfolge: Startrichtung in Grad (0 = rechts, 90 = nach unten),
// dann [Länge in mm, Drehung danach in Grad] (+ = im Uhrzeigersinn auf dem Blatt).
// Doppelte Falze sind mit einem kleinen Versatz von 4 mm gezeichnet.
// Neue Profile: einfach einen Eintrag ergänzen.

export const DETAIL_TYPEN = ['Traufe', 'Wandanschluss', 'Ortgang', 'Seitenbleche', 'Mauerabdeckung', 'Kehle'];

// Buchstabe = Schnitt in der PDF; drehung in Grad, + = im Uhrzeigersinn
export const DETAILS = [
  { id: 'A', typ: 'Traufe', name: 'Traufstreifen', start: 30, kanten: [[140, 60], [50, 140], [20, 0]] },
  { id: 'E', typ: 'Seitenbleche', name: 'Seitenblech vertieft', drehung: 270, start: 180, kanten: [[150, -90], [60, -90], [40, 90], [150, -145], [20, 0]] },
  { id: 'H', typ: 'Wandanschluss', name: 'Kappleiste', start: 315, kanten: [[10, 90], [4, 90], [10, -35], [25, -90], [15, 80], [150, 90], [5, 90], [20, 0]] },
  { id: 'B', typ: 'Ortgang', name: 'Ortgangbekleidung', start: 0, kanten: [[20, 90], [100, 90], [20, 90], [20, 0]] },
  { id: 'F', typ: 'Ortgang', name: 'Ortgangblech', drehung: 270, start: 215, kanten: [[15, 145], [50, 90], [50, 90], [150, -90], [150, -145], [20, 0]] },
  { id: 'D', typ: 'Seitenbleche', name: 'Seitenblech', drehung: 270, start: 125, kanten: [[20, 145], [150, 90], [150, 0]] },
  { id: 'C', typ: 'Seitenbleche', name: 'Seitenblech mit Umschlag', drehung: 270, start: 125, kanten: [[20, 145], [150, 90], [150, 145], [20, 0]] },
  { id: 'I', typ: 'Mauerabdeckung', name: 'Mauerabdeckung', drehung: 270, start: 210, kanten: [[20, 140], [80, 100], [300, 80], [80, 140], [20, 0]] },
  { id: 'G', typ: 'Kehle', name: 'Kehlblech', drehung: -70, start: 235, kanten: [[20, -145], [250, -110], [60, 90], [4, 90], [60, -110], [250, -145], [20, 0]] },
];

// Punkte in mm, linke obere Ecke bei (0, 0)
export function detailPunkte(d) {
  if (d.punkte) { // eigenes Profil: Punkte schon gespeichert
    const minX = Math.min(...d.punkte.map(p => p[0])), minY = Math.min(...d.punkte.map(p => p[1]));
    return d.punkte.map(p => [p[0] - minX, p[1] - minY]);
  }
  let x = 0, y = 0, w = d.start + (d.drehung || 0);
  const pts = [[0, 0]];
  for (const [l, dreh] of d.kanten) {
    const r = w * Math.PI / 180;
    x += l * Math.cos(r); y += l * Math.sin(r);
    pts.push([x, y]);
    w += dreh;
  }
  const minX = Math.min(...pts.map(p => p[0])), minY = Math.min(...pts.map(p => p[1]));
  return pts.map(p => [p[0] - minX, p[1] - minY]);
}

// Kleines SVG für die Auswahl
export function detailSvg(d) {
  const pts = detailPunkte(d);
  const w = Math.max(...pts.map(p => p[0])), h = Math.max(...pts.map(p => p[1]));
  const rand = Math.max(w, h) * 0.08;
  const sw = Math.max(w, h) / 45;
  return `<svg viewBox="${-rand} ${-rand} ${w + 2 * rand} ${h + 2 * rand}" preserveAspectRatio="xMidYMid meet"><polyline points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="${sw.toFixed(2)}" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
