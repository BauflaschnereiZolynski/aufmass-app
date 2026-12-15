// Schenkel eines Kantteils als Tabelle: Länge, Winkel zum Schenkel davor, Umschlag.
// Hin: zugZuSchenkeln(punkte, ohneMass). Zurück: schenkelZuZug(start, schenkel).
// Winkel in der Tabelle = Winkel zwischen den beiden Schenkeln (90 = rechter Winkel, 180 = gerade weiter).
// Ein Umschlag (180° umgelegt) liegt parallel zum Schenkel davor, mit kleinem Spalt.

import { UMSCHLAG_SPALT } from './formen.js';

const GRAD = 180 / Math.PI;
const norm = (w) => { let x = ((w + 180) % 360 + 360) % 360 - 180; if (x === -180) x = 180; return x; };

/**
 * @returns {{start:number[], schenkel:Array<{laenge:number, richtung?:number, winkel?:number, seite:number, umschlag:boolean, ohne:boolean}>}}
 * richtung (nur erster Schenkel): Grad auf dem Blatt, 0 = nach rechts, 90 = nach unten.
 * seite: +1 = Knick im Uhrzeigersinn (auf dem Blatt), -1 = dagegen.
 */
export function zugZuSchenkeln(punkte, ohneMass = []) {
  const ohne = new Set(ohneMass);
  const seg = (i) => {
    const dx = punkte[i + 1][0] - punkte[i][0], dy = punkte[i + 1][1] - punkte[i][1];
    return { laenge: Math.hypot(dx, dy), r: Math.atan2(dy, dx) * GRAD };
  };
  const schenkel = [];
  let vor = null; // Richtung des letzten Schenkels
  for (let i = 0; i < punkte.length - 1; i++) {
    const s = seg(i);
    // Verbinder eines Umschlags: kurzes Stück ohne Maß, danach läuft der Schenkel gegenläufig zurück
    if (ohne.has(i) && vor != null && i + 1 < punkte.length - 1) {
      const n = seg(i + 1);
      if (Math.abs(norm(n.r - vor)) > 165) {
        schenkel.push({ laenge: n.laenge, winkel: 0, seite: norm(s.r - vor) >= 0 ? 1 : -1, umschlag: true, spalt: s.laenge, ohne: ohne.has(i + 1) });
        vor = n.r; i++;
        continue;
      }
    }
    if (vor == null) schenkel.push({ laenge: s.laenge, richtung: s.r, seite: 1, umschlag: false, ohne: ohne.has(i) });
    else {
      const dreh = norm(s.r - vor);
      schenkel.push({ laenge: s.laenge, winkel: 180 - Math.abs(dreh), seite: dreh >= 0 ? 1 : -1, umschlag: false, ohne: ohne.has(i) });
    }
    vor = s.r;
  }
  return { start: [punkte[0][0], punkte[0][1]], schenkel };
}

/** @returns {{punkte:number[][], ohneMass:number[]}} */
export function schenkelZuZug(start, schenkel, spalt = UMSCHLAG_SPALT) {
  const punkte = [[start[0], start[1]]], ohneMass = [];
  let r = 0;
  schenkel.forEach((s, k) => {
    const q = punkte[punkte.length - 1];
    if (k === 0) r = s.richtung || 0;
    else if (s.umschlag) {
      const n = (r + 90 * (s.seite < 0 ? -1 : 1)) / GRAD;
      ohneMass.push(punkte.length - 1);
      const sp = s.spalt > 0 ? s.spalt : spalt;
      punkte.push([q[0] + Math.cos(n) * sp, q[1] + Math.sin(n) * sp]);
      r = norm(r + 180);
    } else r = norm(r + (s.seite < 0 ? -1 : 1) * (180 - s.winkel));
    const p = punkte[punkte.length - 1];
    if (s.ohne) ohneMass.push(punkte.length - 1);
    punkte.push([p[0] + Math.cos(r / GRAD) * s.laenge, p[1] + Math.sin(r / GRAD) * s.laenge]);
  });
  return { punkte: punkte.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]), ohneMass };
}
