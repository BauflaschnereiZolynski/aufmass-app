// Standarddetails (Kantteile) aus "Sammlung Standarddetails" (Schnitte A bis I).
// Jeder Schnitt als Kantenfolge: Startrichtung in Grad (0 = rechts, 90 = nach unten),
// dann [Länge in mm, Drehung danach in Grad] (+ = im Uhrzeigersinn auf dem Blatt).
// Doppelte Falze sind mit einem kleinen Versatz von 4 mm gezeichnet.
// Neue Profile: einfach einen Eintrag ergänzen.

import { umschlagNachMass, strichAmUmschlag, zugZuSchenkeln, schenkelZuZug } from './winkel.js';

export const DETAIL_TYPEN = ['Traufe', 'Wandanschluss', 'Ortgang', 'Seitenbleche', 'Mauerabdeckung', 'Kehle', 'Verwahrungen'];

// Buchstabe = Schnitt in der PDF; drehung in Grad, + = im Uhrzeigersinn
export const DETAILS = [
  { id: 'A', typ: 'Traufe', name: 'Traufstreifen', start: 30, kanten: [[140, 60], [50, 140], [20, 0]] },
  { id: 'E', typ: 'Seitenbleche', name: 'Seitenblech vertieft', drehung: 270, start: 180, kanten: [[150, -90], [60, -90], [40, 90], [150, -140], [20, 0]] },
  { id: 'H', typ: 'Wandanschluss', name: 'Kappleiste', start: 315, kanten: [[10, 90], [4, 90], [10, -35], [25, -90], [15, 80], [150, 90], [5, 90], [20, 0]] },
  { id: 'B', typ: 'Ortgang', name: 'Ortgangbekleidung', start: 0, kanten: [[20, 90], [100, 90], [20, 90], [20, 0]] },
  { id: 'F', typ: 'Ortgang', name: 'Ortgangblech', drehung: 270, start: 215, kanten: [[15, 140], [50, 90], [50, 90], [150, -90], [150, -140], [20, 0]] },
  { id: 'D', typ: 'Seitenbleche', name: 'Seitenblech', drehung: 270, start: 125, kanten: [[20, 140], [150, 90], [150, 0]] },
  { id: 'C', typ: 'Seitenbleche', name: 'Seitenblech mit Umschlag', drehung: 270, start: 125, kanten: [[20, 140], [150, 90], [150, 140], [20, 0]] },
  { id: 'I', typ: 'Mauerabdeckung', name: 'Mauerabdeckung', drehung: 275, start: 210, kanten: [[20, 140], [80, 100], [300, 80], [80, 140], [20, 0]] },
  { id: 'G', typ: 'Kehle', name: 'Kehlblech', drehung: -70, start: 235, kanten: [[20, -140], [250, -110], [60, 90], [4, 90], [60, -110], [250, -140], [20, 0]] },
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
  const teile = vorlageTeile(d).map(t => ({ ...t, ...umschlagNachMass(t.punkte, t.ohneMass, t.masse) }));
  const pts = teile.flatMap(t => t.punkte);
  const x0 = Math.min(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1]));
  const w = Math.max(...pts.map(p => p[0])) - x0, h = Math.max(...pts.map(p => p[1])) - y0;
  const rand = Math.max(w, h) * 0.08;
  const sw = Math.max(w, h) / 45;
  const zug = (t) => `<path d="${zugPfad(t.punkte, t.ohneMass)}" fill="none" stroke="currentColor" stroke-width="${strichAmUmschlag(sw, t.punkte, t.ohneMass).toFixed(2)}" stroke-linejoin="round" stroke-linecap="round"/>`;
  return `<svg viewBox="${(x0 - rand).toFixed(1)} ${(y0 - rand).toFixed(1)} ${(w + 2 * rand).toFixed(1)} ${(h + 2 * rand).toFixed(1)}" preserveAspectRatio="xMidYMid meet">${teile.map(zug).join('')}</svg>`;
}

/**
 * Faktor von den Punkten der Vorlage auf das Blatt. v84 (Stefan, 01.01.2027: Zeichnungen größer im Verhältnis zu den Maßzahlen):
 * v87 (Stefan, 01.01.2027): Mittelmaß zwischen vorher (2 mm, 40 mm) und v84 (5 mm, 100 mm).
 * Mit Maßen 1 cm Blech = 3,5 mm auf dem Blatt, ohne Maße mindestens 70 mm groß. Eigene Vorlagen nie kleiner als gezeichnet
 * (d.groesse = größte Ausdehnung in Blatteinheiten), alle höchstens so groß, dass sie mit ihren Maßen aufs Blatt passen.
 */
export const VORLAGE_JE_CM = 35, VORLAGE_OHNE = 700, VORLAGE_MAX = [2400, 1300]; // Blatteinheiten, 10 = 1 mm
export function vorlageFaktor(d) {
  const teile = detailTeile(d), alle = teile.flatMap(t => t.punkte), xs = alle.map(p => p[0]), ys = alle.map(p => p[1]);
  const b = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), gross = Math.max(b, h) || 1;
  let lang = 0, cm = 0;
  for (const t of teile) for (const [i, m] of Object.entries(t.masse || {})) {
    const p = t.punkte[+i], q = t.punkte[+i + 1];
    if (p && q && m > 0) { lang += Math.hypot(q[0] - p[0], q[1] - p[1]); cm += m; }
  }
  const f = Math.max(cm > 0 && lang > 0 ? cm * VORLAGE_JE_CM / lang : VORLAGE_OHNE / gross, d.groesse > 0 ? d.groesse / gross : 0);
  return Math.min(f, VORLAGE_MAX[0] / (b || 1), VORLAGE_MAX[1] / (h || 1));
}

/** v84: Teile der Vorlage in Blattgröße. Nur die Schenkel wachsen, der Spalt am Umschlag bleibt wie gezeichnet (offen oder zugedrückt). */
export function vorlageTeile(d, spalt = 18) {
  const teile = detailTeile(d), f = vorlageFaktor(d), gross = Math.max(...teile.flatMap(t => t.punkte).flat()) || 1;
  let alt = Math.max(2, 400 / gross); // Maßstab, in dem der Spalt stimmt: Standarddetails etwa 1:5, eigene wie gezeichnet
  if (d.groesse > 0) alt = d.groesse / gross;
  else if (d.punkte || d.teile) { // ältere eigene Vorlage ohne Größe: aus dem Spalt zurückgerechnet
    const kurz = Math.min(...teile.flatMap(t => t.ohneMass.filter(i => t.punkte[i + 1]).map(i => Math.hypot(t.punkte[i + 1][0] - t.punkte[i][0], t.punkte[i + 1][1] - t.punkte[i][1]))));
    if (kurz > 0 && kurz < Infinity) alt = spalt / kurz;
  }
  return teile.map(t => {
    const punkte = t.punkte.map(p => [p[0] * f, p[1] * f]);
    if (t.rund.length || !t.ohneMass.length) return { ...t, punkte };
    const z = zugZuSchenkeln(punkte, t.ohneMass);
    for (const x of z.schenkel) if (x.umschlag && x.spalt > 0) x.spalt *= alt / f;
    const neu = schenkelZuZug(punkte[0], z.schenkel);
    return { ...t, punkte: neu.punkte.length === punkte.length ? neu.punkte : punkte };
  });
}
