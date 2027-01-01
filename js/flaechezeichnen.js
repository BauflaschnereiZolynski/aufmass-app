// v88 (Stefan, 01.01.2027): Dachfläche und Fassade selbst zeichnen. Aus freien Strichen wird ein Umriss, schräge Kanten bleiben schräg.
// Danach wird von Hand bemaßt: Jedes Maß gilt genau, der Rest bleibt so nah wie möglich an der Zeichnung.
// Nur Geometrie, keine Oberfläche. Maße in mm, x nach rechts, y nach oben, Umriss gegen den Uhrzeigersinn, Kante i läuft von Ecke i zu i + 1.
//
// skizze = { p: [[x, y], ...] gezeichnete Ecken, art: ['w' waagrecht | 's' senkrecht | 'f' schräg], l: [Länge | null], g: [Neigung in ° | null],
//            sym: Spiegelzahl | null (Ecke i gehört zu sym - i), gleich: links und rechts gleich, b: Gesamtbreite | null, h: Gesamthöhe | null }

import { ecken } from './attikazeichnen.js';

const GRAD = Math.PI / 180, pos = (x) => Number.isFinite(x) && x > 0, abst = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const FANG = 9; // Kanten bis 9° neben der Waagrechten oder Senkrechten rasten ein
const TOLERANZ = 15; // so viel darf sich widersprechen, wenn mehr Maße da sind als nötig (Messungenauigkeit), dann wird gemittelt

const winkel = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) / GRAD;
const norm = (g) => ((g + 180) % 360 + 360) % 360 - 180;
const artVon = (a, b) => { const g = Math.abs(winkel(a, b)); return Math.min(g, 180 - g) <= FANG ? 'w' : Math.abs(g - 90) <= FANG ? 's' : 'f'; };

/**
 * Strich an den offenen Umriss hängen. pfad = bisherige Ecken oder null, nah = Fangabstand, je = mm je Bildpunkt
 * @returns {{pfad?: number[][], zu?: boolean, text?: string}}
 */
export function umrissStrich(pfad, punkte, nah, je) {
  let c = ecken(punkte, je);
  if (c.length < 2 || c.reduce((s, q, i) => s + (i ? abst(c[i - 1], q) : 0), 0) < 20 * je) return { pfad };
  if (pfad?.length) {
    const A = pfad[0], Z = pfad[pfad.length - 1], a = c[0], z = c[c.length - 1];
    const k = [[abst(Z, a), 0, 0], [abst(Z, z), 0, 1], [abst(A, a), 1, 0], [abst(A, z), 1, 1]].sort((x, y) => x[0] - y[0])[0];
    if (k[0] > nah * 1.6) return { pfad, text: 'Bitte an einem Ende des Umrisses weiterzeichnen.' };
    if (k[2]) c = [...c].reverse();
    c = [...(k[1] ? [...pfad].reverse() : pfad), ...c.slice(1)];
  }
  const um = c.reduce((s, q, i) => s + (i ? abst(c[i - 1], q) : 0), 0);
  return { pfad: c, zu: c.length >= 4 && abst(c[0], c[c.length - 1]) < Math.max(nah, um * 0.08) };
}

/** Geschlossener Pfad -> Skizze, null wenn keine Fläche übrig bleibt */
export function skizzeAus(pfad) {
  let p = pfad.map(q => [...q]);
  if (p.length > 3 && abst(p[0], p[p.length - 1]) < 0.1 * Math.max(...p.map(q => abst(p[0], q)))) { const z = p.pop(); p[0] = [(p[0][0] + z[0]) / 2, (p[0][1] + z[1]) / 2]; }
  for (let i = 0; p.length > 3 && i < p.length;) { // Ecke auf einer geraden Kante fällt weg
    const v = p[(i + p.length - 1) % p.length], n = p[(i + 1) % p.length], a = artVon(v, p[i]), b = artVon(p[i], n), d = Math.abs(norm(winkel(p[i], n) - winkel(v, p[i])));
    if (abst(v, p[i]) < 1 || d < 12 || (a === b && a !== 'f' && d < 90)) { p.splice(i, 1); i = 0; } else i++;
  }
  const flaeche = p.reduce((s, q, i) => { const n = p[(i + 1) % p.length]; return s + q[0] * n[1] - n[0] * q[1]; }, 0) / 2;
  if (p.length < 3 || Math.abs(flaeche) < 1) return null;
  if (flaeche < 0) p.reverse();
  // Kante 1 ist die unterste waagrechte
  let start = 0, tief = Infinity;
  p.forEach((q, i) => { const n = p[(i + 1) % p.length], y = (q[1] + n[1]) / 2; if (artVon(q, n) === 'w' && n[0] > q[0] && y < tief) { tief = y; start = i; } });
  p = [...p.slice(start), ...p.slice(0, start)];
  const s = { p, art: p.map((q, i) => artVon(q, p[(i + 1) % p.length])), l: p.map(() => null), g: p.map(() => null), sym: null, gleich: false, b: null, h: null };
  s.p = loesen(s).punkte;
  if ([0, 1].some(k => Math.max(...s.p.map(q => q[k])) < 1)) return null; // nur ein Strich
  s.sym = spiegel(s);
  if (s.sym != null) { s.gleich = true; s.p = loesen(s).punkte; }
  return s;
}
/** Skizze aus einem fertigen Umriss (bisherige feste Form), alle Kanten bemaßt */
export function skizzeAusUmriss(punkte) {
  const s = skizzeAus(punkte);
  if (s) { s.l = s.p.map((q, i) => (s.art[i] === 'f' ? null : Math.round(abst(q, s.p[(i + 1) % s.p.length])))); s.h = s.art.includes('f') ? Math.round(Math.max(...s.p.map(q => q[1]))) : null; }
  return s;
}
/** Ist die Zeichnung ungefähr spiegelgleich? Nur bei schrägen Kanten wichtig, Rechtecke sind es von selbst */
function spiegel({ p, art }) {
  if (!art.includes('f')) return null;
  const n = p.length, xs = p.map(q => q[0]), ys = p.map(q => q[1]), m = (Math.min(...xs) + Math.max(...xs)) / 2, grenze = 0.09 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  for (let s = 0; s < n; s++) if (p.every((q, i) => { const r = p[(s - i + 2 * n) % n]; return Math.hypot(2 * m - q[0] - r[0], q[1] - r[1]) < grenze; })) return s;
  return null;
}

// Alle Bedingungen als Zeilen: wert = Abweichung in mm, reihe = Ableitung nach x0, y0, x1, y1 ...
function bedingungen(s, P) {
  const n = P.length, aus = [], nx = (i) => (i + 1) % n;
  const dazu = (wert, teile, mehr = {}) => { const r = new Float64Array(2 * n); for (const [i, k, f] of teile) r[2 * i + k] += f; aus.push({ wert, reihe: r, ...mehr }); };
  s.p.forEach((q, i) => {
    const j = nx(i), z = s.p[j], d = [P[j][0] - P[i][0], P[j][1] - P[i][1]], vx = Math.sign(z[0] - q[0]) || 1, vy = Math.sign(z[1] - q[1]) || 1;
    if (s.art[i] === 'w') dazu(d[1], [[j, 1, 1], [i, 1, -1]]);
    if (s.art[i] === 's') dazu(d[0], [[j, 0, 1], [i, 0, -1]]);
    if (pos(s.l[i])) {
      if (s.art[i] === 'w') dazu(vx * d[0] - s.l[i], [[j, 0, vx], [i, 0, -vx]], { mass: `Kante ${i + 1}` });
      else if (s.art[i] === 's') dazu(vy * d[1] - s.l[i], [[j, 1, vy], [i, 1, -vy]], { mass: `Kante ${i + 1}` });
      else { const l = Math.hypot(...d) || 1, u = [d[0] / l, d[1] / l]; dazu(l - s.l[i], [[j, 0, u[0]], [j, 1, u[1]], [i, 0, -u[0]], [i, 1, -u[1]]], { mass: `Kante ${i + 1}` }); }
    }
    if (s.art[i] === 'f' && pos(s.g[i])) { const a = vx * Math.cos(s.g[i] * GRAD), b = vy * Math.sin(s.g[i] * GRAD); dazu(b * d[0] - a * d[1], [[j, 0, b], [i, 0, -b], [j, 1, -a], [i, 1, a]], { mass: `Neigung an Kante ${i + 1}` }); }
  });
  for (const [k, soll, name] of [[0, s.b, 'Gesamtbreite'], [1, s.h, 'Gesamthöhe']]) if (pos(soll)) {
    const w = s.p.map(q => q[k]), a = w.indexOf(Math.min(...w)), b = w.indexOf(Math.max(...w));
    dazu(P[b][k] - P[a][k] - soll, [[b, k, 1], [a, k, -1]], { mass: name });
  }
  if (s.gleich && s.sym != null) { // Spiegelachse über die erste Kante mit zwei verschiedenen Ecken
    const r = (i) => (s.sym - i + 2 * n) % n;
    for (let i = 0; i < n; i++) { const j = r(i); if (j > i) dazu(P[i][1] - P[j][1], [[i, 1, 1], [j, 1, -1]]); if (i && j >= i) dazu(P[i][0] + P[j][0] - P[0][0] - P[r(0)][0], [[i, 0, 1], [j, 0, 1], [0, 0, -1], [r(0), 0, -1]]); }
  }
  return aus;
}
function gauss(A, b) { // kleines Gleichungssystem mit Zeilentausch
  const n = b.length, M = A.map((z, i) => [...z, b[i]]);
  for (let i = 0; i < n; i++) {
    let k = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[k][i])) k = j;
    [M[i], M[k]] = [M[k], M[i]];
    if (Math.abs(M[i][i]) < 1e-12) continue;
    for (let j = i + 1; j < n; j++) { const f = M[j][i] / M[i][i]; if (f) for (let c = i; c <= n; c++) M[j][c] -= f * M[i][c]; }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let v = M[i][n]; for (let j = i + 1; j < n; j++) v -= M[i][j] * x[j]; x[i] = Math.abs(M[i][i]) < 1e-12 ? 0 : v / M[i][i]; }
  return x;
}

/**
 * Umriss aus Zeichnung und Maßen.
 * @returns {{punkte, offen: number[], bemasst: boolean, abweichung: number, streit: string[]}} offen = Kanten, deren Maß noch fehlt, streit = Maße, die nicht zusammenpassen
 */
export function loesen(s) {
  const n = s.p.length, kante = (i) => [s.p[i], s.p[(i + 1) % n]];
  // Zeichnung zuerst in Breite und Höhe auf die vorhandenen Maße strecken
  const fak = [[], []], beide = [], sp = [0, 1].map(k => Math.max(...s.p.map(q => q[k])) - Math.min(...s.p.map(q => q[k])));
  s.l.forEach((l, i) => { if (!pos(l)) return; const [a, b] = kante(i), d = abst(a, b); if (s.art[i] === 'w') fak[0].push([l, d]); else if (s.art[i] === 's') fak[1].push([l, d]); else beide.push([l, d]); });
  if (pos(s.b)) fak[0].push([s.b, sp[0]]); if (pos(s.h)) fak[1].push([s.h, sp[1]]);
  const mittel = (l) => (l.length ? l.reduce((a, q) => a + q[0], 0) / (l.reduce((a, q) => a + q[1], 0) || 1) : null);
  const alle = mittel(beide), fx = mittel(fak[0]) ?? mittel(fak[1]) ?? alle ?? 1, fy = mittel(fak[1]) ?? mittel(fak[0]) ?? alle ?? 1;
  let P = s.p.map(q => [q[0] * fx, q[1] * fy]), c = [];
  for (let k = 0; k < 80; k++) {
    c = bedingungen(s, P);
    if (!c.length || Math.max(...c.map(q => Math.abs(q.wert))) < 1e-4) break;
    const A = c.map((a, i) => c.map((b, j) => a.reihe.reduce((v, x, m) => v + x * b.reihe[m], 0) + (i === j ? 1e-7 : 0))), y = gauss(A, c.map(q => -q.wert));
    P = P.map((q, i) => [0, 1].map(k2 => q[k2] + c.reduce((v, z, m) => v + z.reihe[2 * i + k2] * y[m], 0)));
    if (!P.flat().every(Number.isFinite)) return { punkte: s.p.map(q => [...q]), offen: [], bemasst: true, abweichung: Infinity, streit: ['Umriss'] };
  }
  c = bedingungen(s, P);
  // Was ist durch die Maße festgelegt? Richtungen, in denen sich der Umriss noch bewegen kann, ohne ein Maß zu ändern
  const basis = [], rest = (v) => { const r = Float64Array.from(v); for (let m = 0; m < 2; m++) for (const q of basis) { const f = q.reduce((a, x, i) => a + x * r[i], 0); q.forEach((x, i) => { r[i] -= f * x; }); } return r; };
  for (const z of c) { const r = rest(z.reihe), l = Math.hypot(...r); if (l > 1e-5) basis.push(r.map(x => x / l)); }
  const fest = (i, k) => { const v = new Float64Array(2 * n), j = (i + 1) % n; v[2 * j + k] = 1; v[2 * i + k] -= 1; return Math.hypot(...rest(v)) < 1e-4; };
  const offen = s.p.map((_, i) => i).filter(i => !(fest(i, 0) && fest(i, 1)));
  const x0 = Math.min(...P.map(q => q[0])), y0 = Math.min(...P.map(q => q[1])), ab = c.filter(q => Math.abs(q.wert) > 0.5), groesst = Math.max(0, ...c.map(q => Math.abs(q.wert)));
  const rund = (v) => Math.round(v * 1e6) / 1e6;
  return { punkte: P.map(q => [rund(q[0] - x0), rund(q[1] - y0)]), offen, bemasst: s.l.some(pos) || pos(s.b) || pos(s.h), abweichung: groesst, streit: groesst > TOLERANZ ? [...new Set(ab.filter(q => q.mass).map(q => q.mass))] : [] };
}

/** Kante wegradieren: der Umriss ist wieder offen und beginnt hinter der Lücke */
export const kanteWeg = (punkte, i) => [...punkte.slice(i + 1), ...punkte.slice(0, i + 1)].map(q => [...q]);

/** Freier Strich als Öffnung: Rechteck um den Strich, an der Unterkante rastet es ein. Rückgabe {x, y, b, h} oder null */
export function oeffnungStrich(punkte, umriss, nah) {
  const xs = punkte.map(q => q[0]), ys = punkte.map(q => q[1]), L = Math.min(...umriss.map(q => q[0])), U = Math.min(...umriss.map(q => q[1])), R = Math.max(...umriss.map(q => q[0])), O = Math.max(...umriss.map(q => q[1]));
  let x0 = Math.max(L, Math.min(...xs)), x1 = Math.min(R, Math.max(...xs)), y0 = Math.max(U, Math.min(...ys)), y1 = Math.min(O, Math.max(...ys));
  if (x1 - x0 < nah * 0.5 || y1 - y0 < nah * 0.5) return null;
  if (y0 - U < nah) y0 = U;
  return { x: x0, y: y0, b: x1 - x0, h: y1 - y0 };
}
