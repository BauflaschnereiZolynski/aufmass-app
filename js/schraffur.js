// v68 (Stefan, 20.12.2026): Schraffuren als Unterkategorie der Formen. Ein Rechteck (oder Vieleck) trägt el.schraffur = Art.
// Die Linien werden gerechnet und auf die Fläche beschnitten (kein Clip nötig, damit Bildschirm und Vektor-PDF gleich zeichnen).

// v70: farbe = Hinterlegung nach üblicher Planlegende (Mauerwerk rot, Beton grün, Holz braun, Dämmung gelb, Metall blau)
/** art -> Scharen: winkel in Grad, abstand in Blatteinheiten; paar = zweite Linie dicht daneben; strich = jede zweite Linie gestrichelt */
export const SCHRAFFUREN = {
  metall: { farbe: '#cfe0f2', name: 'Metall', scharen: [{ winkel: 45, abstand: 22 }] },
  mauerwerk: { farbe: '#f2b9a6', name: 'Mauerwerk', scharen: [{ winkel: 45, abstand: 55 }] },
  beton: { farbe: '#cde6c8', name: 'Beton', scharen: [{ winkel: 45, abstand: 44, strich: true }] },
  holz: { farbe: '#e9d2a6', name: 'Holz', scharen: [{ winkel: 45, abstand: 60, paar: 12 }] },
  daemmung: { farbe: '#fff1a0', name: 'Dämmung', scharen: [{ winkel: 60, abstand: 70 }, { winkel: 120, abstand: 70 }] },
  kreuz: { farbe: '#e4e6ea', name: 'Kreuz', scharen: [{ winkel: 45, abstand: 40 }, { winkel: 135, abstand: 40 }] },
};

/**
 * Linien einer Schraffur, auf das Vieleck beschnitten.
 * v71: dreh (Bogenmaß) = Drehung der Fläche, die Linien drehen mit. Das Muster hängt am ersten Eckpunkt, es wandert beim Verschieben und Drehen nicht durch die Fläche.
 * @returns {Array<{a:number[], b:number[], strich:boolean}>}
 */
export function schraffurLinien(punkte, art, dreh = 0) {
  const def = SCHRAFFUREN[art];
  if (!def || !Array.isArray(punkte) || punkte.length < 3) return [];
  const linien = [];
  const [ox, oy] = punkte[0];
  for (const sch of def.scharen) {
    const w = sch.winkel * Math.PI / 180 + (Number(dreh) || 0), c = Math.cos(w), s = Math.sin(w);
    // in ein Koordinatensystem drehen, in dem die Schar waagrecht liegt
    const P = punkte.map(q => [(q[0] - ox) * c + (q[1] - oy) * s, -(q[0] - ox) * s + (q[1] - oy) * c]);
    const ys = P.map(q => q[1]), minY = Math.min(...ys), maxY = Math.max(...ys);
    const versatz = sch.paar ? [0, sch.paar] : [0];
    let n = 0;
    for (let y0 = Math.ceil(minY / sch.abstand) * sch.abstand; y0 <= maxY && n < 4000; y0 += sch.abstand, n++) {
      for (const v of versatz) {
        const y = y0 + v + 0.01;
        const xs = [];
        for (let i = 0; i < P.length; i++) {
          const a = P[i], b = P[(i + 1) % P.length];
          if ((a[1] <= y) === (b[1] <= y)) continue;
          xs.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]));
        }
        xs.sort((p, q) => p - q);
        for (let i = 0; i + 1 < xs.length; i += 2) {
          if (xs[i + 1] - xs[i] < 1) continue;
          const zurueck = (x) => [ox + x * c - y * s, oy + x * s + y * c];
          linien.push({ a: zurueck(xs[i]), b: zurueck(xs[i + 1]), strich: !!sch.strich && n % 2 === 1 });
        }
      }
    }
  }
  return linien;
}
