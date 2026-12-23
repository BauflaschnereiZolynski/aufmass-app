// Standarddetails (Kantteile) aus "Sammlung Standarddetails" (Schnitte A bis I).
// Jeder Schnitt als Kantenfolge: Startrichtung in Grad (0 = rechts, 90 = nach unten),
// dann [Länge in mm, Drehung danach in Grad] (+ = im Uhrzeigersinn auf dem Blatt).
// Doppelte Falze sind mit einem kleinen Versatz von 4 mm gezeichnet.
// Neue Profile: einfach einen Eintrag ergänzen.

import { umschlagNachMass, strichAmUmschlag } from './winkel.js';

export const DETAIL_TYPEN = ['Traufe', 'Wandanschluss', 'Ortgang', 'Seitenbleche', 'Mauerabdeckung', 'Kehle', 'Verwahrungen'];

// Buchstabe = Schnitt in der PDF; drehung in Grad, + = im Uhrzeigersinn
export const DETAILS = [
  { id: 'A', typ: 'Traufe', name: 'Traufstreifen', start: 30, kanten: [[140, 60], [50, 140], [20, 0]] },
  { id: 'E', typ: 'Seitenbleche', name: 'Seitenblech vertieft', drehung: 270, start: 180, kanten: [[150, -90], [60, -90], [40, 90], [150, -145], [20, 0]] },
  { id: 'H', typ: 'Wandanschluss', name: 'Kappleiste', start: 315, kanten: [[10, 90], [4, 90], [10, -35], [25, -90], [15, 80], [150, 90], [5, 90], [20, 0]] },
  { id: 'B', typ: 'Ortgang', name: 'Ortgangbekleidung', start: 0, kanten: [[20, 90], [100, 90], [20, 90], [20, 0]] },
  { id: 'F', typ: 'Ortgang', name: 'Ortgangblech', drehung: 270, start: 215, kanten: [[15, 145], [50, 90], [50, 90], [150, -90], [150, -145], [20, 0]] },
  { id: 'D', typ: 'Seitenbleche', name: 'Seitenblech', drehung: 270, start: 125, kanten: [[20, 145], [150, 90], [150, 0]] },
  { id: 'C', typ: 'Seitenbleche', name: 'Seitenblech mit Umschlag', drehung: 270, start: 125, kanten: [[20, 145], [150, 90], [150, 145], [20, 0]] },
  { id: 'I', typ: 'Mauerabdeckung', name: 'Mauerabdeckung', drehung: 275, start: 210, kanten: [[20, 140], [80, 100], [300, 80], [80, 140], [20, 0]] },
  { id: 'G', typ: 'Kehle', name: 'Kehlblech', drehung: -70, start: 235, kanten: [[20, -145], [250, -110], [60, 90], [4, 90], [60, -110], [250, -145], [20, 0]] },
];

// Punkte in mm, linke obere Ecke bei (0, 0)
export function detailPunkte(d) {
  return detailTeile(d)[0].punkte;
}

/**
 * Alle Teile einer Vorlage: [{punkte, ohneMass, rund}], gemeinsam an die linke obere Ecke gerückt.
 * Standarddetail und einfaches eigenes Profil haben ein Teil, eine Baugruppe mehrere (d.teile).
 */
export function detailTeile(d) {
  let teile;
  if (Array.isArray(d.teile) && d.teile.length) teile = d.teile.map(t => ({ punkte: t.punkte, ohneMass: t.ohneMass || [], rund: t.rund || [], masse: t.masse || {} }));
  else if (d.punkte) teile = [{ punkte: d.punkte, ohneMass: d.ohneMass || [], rund: d.rund || [], masse: d.masse || {} }];
  else {
    let x = 0, y = 0, w = d.start + (d.drehung || 0);
    const pts = [[0, 0]];
    for (const [l, dreh] of d.kanten) {
      const r = w * Math.PI / 180;
      x += l * Math.cos(r); y += l * Math.sin(r);
      pts.push([x, y]);
      w += dreh;
    }
    // Falzversatz braucht kein Maß
    teile = [{ punkte: pts, ohneMass: d.kanten.map((k, i) => (k[0] <= 5 ? i : -1)).filter(i => i >= 0), rund: [], masse: {} }];
  }
  const alle = teile.flatMap(t => t.punkte);
  const minX = Math.min(...alle.map(p => p[0])), minY = Math.min(...alle.map(p => p[1]));
  return teile.map(t => ({ ...t, punkte: t.punkte.map(p => [p[0] - minX, p[1] - minY]) }));
}

/**
 * v70 (Stefan, 20.12.2026): SVG-Pfad eines Zugs. Der Verbinder eines Umschlags (Segment ohne Maß, davor und danach laufen die
 * Schenkel gegeneinander) wird als Halbkreis gezeichnet, wie auf dem Blatt, nicht eckig.
 */
export function zugPfad(punkte, ohneMass = [], P = (p) => p) {
  const q = punkte.map(P), ohne = new Set(ohneMass || []);
  const f = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  let d = `M${f(q[0])}`;
  for (let i = 0; i < q.length - 1; i++) {
    const a = q[i], b = q[i + 1], v = q[i - 1], n = q[i + 2];
    if (ohne.has(i) && v && n) {
      const d0 = [a[0] - v[0], a[1] - v[1]], d1 = [n[0] - b[0], n[1] - b[1]], c = [b[0] - a[0], b[1] - a[1]];
      const l0 = Math.hypot(...d0), l1 = Math.hypot(...d1), lc = Math.hypot(...c);
      if (l0 > 0 && l1 > 0 && lc > 0 && (d0[0] * d1[0] + d0[1] * d1[1]) / (l0 * l1) < -0.94) {
        const r = lc / 2;
        d += ` A${r.toFixed(2)},${r.toFixed(2)} 0 0 ${d0[0] * c[1] - d0[1] * c[0] > 0 ? 1 : 0} ${f(b)}`;
        continue;
      }
    }
    d += ` L${f(b)}`;
  }
  return d;
}

// Kleines SVG für die Auswahl
// v71: Vorschau mit demselben Spalt am Umschlag und derselben Strichstärke wie auf dem Blatt (Punkte dazu in Blattgröße gerechnet)
export function detailSvg(d) {
  const f = vorlageFaktor(d);
  const teile = detailTeile(d).map(t => {
    const punkte = t.punkte.map(p => [p[0] * f, p[1] * f]);
    return { ...t, ...(umschlagNachMass(punkte, t.ohneMass, t.masse) || { punkte }) };
  });
  const pts = teile.flatMap(t => t.punkte);
  const x0 = Math.min(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1]));
  const w = Math.max(...pts.map(p => p[0])) - x0, h = Math.max(...pts.map(p => p[1])) - y0;
  const rand = Math.max(w, h) * 0.08;
  const sw = Math.max(w, h) / 45;
  const zug = (t) => `<path d="${zugPfad(t.punkte, t.ohneMass)}" fill="none" stroke="currentColor" stroke-width="${strichAmUmschlag(sw, t.punkte, t.ohneMass).toFixed(2)}" stroke-linejoin="round" stroke-linecap="round"/>`;
  return `<svg viewBox="${(x0 - rand).toFixed(1)} ${(y0 - rand).toFixed(1)} ${(w + 2 * rand).toFixed(1)} ${(h + 2 * rand).toFixed(1)}" preserveAspectRatio="xMidYMid meet">${teile.map(zug).join('')}</svg>`;
}

/**
 * Faktor von den Punkten der Vorlage auf das Blatt. Eigene Vorlagen kommen in der Größe, in der sie gezeichnet
 * wurden (d.groesse = größte Ausdehnung in Blatteinheiten). Ältere eigene Vorlagen ohne diese Angabe: aus dem Spalt
 * eines Umschlags zurückgerechnet (auf dem Blatt immer spalt Einheiten). Sonst etwa 1:5, kleine Teile größer.
 */
export function vorlageFaktor(d, spalt = 18) {
  const teile = detailTeile(d);
  const gross = Math.max(...teile.flatMap(t => t.punkte).flat()) || 1;
  if (d.groesse > 0) return d.groesse / gross;
  if (d.punkte || d.teile) {
    const verb = [];
    for (const t of teile) for (const i of t.ohneMass) if (t.punkte[i + 1]) verb.push(Math.hypot(t.punkte[i + 1][0] - t.punkte[i][0], t.punkte[i + 1][1] - t.punkte[i][1]));
    const kurz = Math.min(...verb);
    if (verb.length && kurz > 0) return spalt / kurz;
  }
  return Math.max(2, 400 / gross);
}
