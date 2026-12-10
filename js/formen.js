// Formerkennung für den Korrekturstift.
// Aus einer handgezeichneten Punktfolge wird eine saubere Form:
// Gerade, Linienzug (z. B. Kantteil-Profil), Rechteck, Vieleck, Kreis oder Ellipse.

const WINKEL_FANG_GRAD = 10;     // so nah an 0/45/90 Grad wird eingerastet
const ENDPUNKT_FANG_PX = 22;     // so nah an einem vorhandenen Endpunkt wird angedockt

function abstand(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function pfadLaenge(p) {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += abstand(p[i - 1], p[i]);
  return l;
}

function punktLinieAbstand(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return abstand(p, a);
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

// Ramer-Douglas-Peucker: reduziert die Punkte auf die Ecken
export function vereinfachen(p, eps) {
  if (p.length < 3) return p.slice();
  let maxD = 0, idx = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = punktLinieAbstand(p[i], p[0], p[p.length - 1]);
    if (d > maxD) { maxD = d; idx = i; }
  }
  if (maxD > eps) {
    const l = vereinfachen(p.slice(0, idx + 1), eps);
    const r = vereinfachen(p.slice(idx), eps);
    return l.slice(0, -1).concat(r);
  }
  return [p[0], p[p.length - 1]];
}

// Winkel einer Strecke auf 0/45/90/... Grad einrasten, Länge bleibt
export function winkelFangen(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len === 0) return b;
  const w = Math.atan2(dy, dx) * 180 / Math.PI;
  const ziel = Math.round(w / 45) * 45;
  if (Math.abs(w - ziel) <= WINKEL_FANG_GRAD) {
    const r = ziel * Math.PI / 180;
    return [a[0] + Math.cos(r) * len, a[1] + Math.sin(r) * len];
  }
  return b;
}

// rund: Indizes der Bogenmitten; Bogenmitte und Bogenende werden nur mitverschoben
function eckenFangen(punkte, rund = []) {
  const out = [punkte[0]];
  for (let i = 1; i < punkte.length; i++) {
    if (rund.includes(i) || rund.includes(i - 1)) {
      out.push([punkte[i][0] + out[i - 1][0] - punkte[i - 1][0], punkte[i][1] + out[i - 1][1] - punkte[i - 1][1]]);
    } else out.push(winkelFangen(out[i - 1], punkte[i]));
  }
  return out;
}

// Wie vereinfachen, liefert aber die Indizes der Ecken
function eckenIndizes(p, eps) {
  const out = new Set([0, p.length - 1]);
  const stapel = [[0, p.length - 1]];
  while (stapel.length) {
    const [a, b] = stapel.pop();
    let maxD = 0, idx = -1;
    for (let i = a + 1; i < b; i++) { const d = punktLinieAbstand(p[i], p[a], p[b]); if (d > maxD) { maxD = d; idx = i; } }
    if (idx > 0 && maxD > eps) { out.add(idx); stapel.push([a, idx], [idx, b]); }
  }
  return [...out].sort((x, y) => x - y);
}

function drehWinkel(a, b, c) {
  let w = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
  while (w > Math.PI) w -= 2 * Math.PI;
  while (w < -Math.PI) w += 2 * Math.PI;
  return w;
}

// Liegt das Stück auf einem Kreisbogen von mindestens 30 Grad? Dann {cx, cy, r, sweep}
function bogenPruefen(teil, minLaenge) {
  if (teil.length < 6 || pfadLaenge(teil) < minLaenge) return null;
  const f = kreisAnpassen(teil);
  if (!f || !(f.r > 10)) return null;
  if (f.rms > 0.06 * f.r || f.maxAbw > 0.16 * f.r) return null;
  let sweep = 0;
  for (let i = 1; i < teil.length; i++) {
    let d = Math.atan2(teil[i][1] - f.cy, teil[i][0] - f.cx) - Math.atan2(teil[i - 1][1] - f.cy, teil[i - 1][0] - f.cx);
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    sweep += d;
  }
  const g = Math.abs(sweep) * 180 / Math.PI;
  if (g < 30 || g > 300) return null;
  // gleichmäßige Krümmung: beide Hälften liegen auf ähnlichem Kreis (Gerade plus Bogen fällt durch)
  const h = Math.floor(teil.length / 2);
  if (h >= 5) {
    for (const t of [teil.slice(0, h + 1), teil.slice(h)]) {
      const fh = kreisAnpassen(t);
      if (!fh || fh.r > 1.6 * f.r || fh.r < f.r / 1.6) return null;
    }
  }
  return { ...f, sweep };
}

/**
 * Offener Zug: Ecken und Rundungen. Gibt {punkte, rund} zurück; rund = Indizes der Bogenmitten,
 * ein Bogen ist punkte[i-1] -> punkte[i] (Mitte) -> punkte[i+1].
 */
export function zugAnalysieren(roh, massstab = 1) {
  const p = roh.filter((q, i) => i === 0 || abstand(q, roh[i - 1]) > 0.5);
  if (p.length < 3) return { punkte: p.map(q => [q[0], q[1]]), rund: [] };
  const L = pfadLaenge(p);
  const idx = eckenIndizes(p, Math.max(0.035 * L, 4 / massstab));
  const minLaenge = Math.max(0.12 * L, 40);
  const punkte = [[p[0][0], p[0][1]]];
  const rund = [];
  let letzter = 0, letzterVorher = 0; // Indizes in p der zuletzt ausgegebenen Punkte
  let j = 0;
  const n = idx.length - 1;
  while (j < n) {
    let best = -1, bestF = null;
    for (let k = j + 1; k <= n; k++) {
      if (k - 1 > j) {
        // Ecken innerhalb eines Bogens: gleiche Drehrichtung, keine scharfe Ecke
        const w = drehWinkel(p[idx[k - 2]], p[idx[k - 1]], p[idx[k]]);
        const w0 = k - 2 > j ? drehWinkel(p[idx[k - 3]], p[idx[k - 2]], p[idx[k - 1]]) : w;
        if (Math.abs(w) > 1.4 || Math.sign(w) !== Math.sign(w0)) break;
      }
      const f = bogenPruefen(p.slice(idx[j], idx[k] + 1), minLaenge);
      if (f) { best = k; bestF = f; }
    }
    if (best > 0) {
      const tol = Math.max(0.015 * bestF.r, 2);
      const aufKreis = (q) => Math.abs(Math.hypot(q[0] - bestF.cx, q[1] - bestF.cy) - bestF.r) < tol;
      // Bogen bis zu den Tangentenpunkten ausdehnen (die Ecken der Vereinfachung liegen oft daneben)
      let s = idx[j], e = idx[best];
      const vorherGerade = punkte.length >= 2 && !rund.includes(punkte.length - 2);
      if (vorherGerade) {
        while (s - 1 > letzterVorher + 1 && aufKreis(p[s - 1])) s--;
        punkte[punkte.length - 1] = [p[s][0], p[s][1]];
      }
      const eMax = best < n ? idx[best + 1] - 2 : p.length - 1;
      while (e + 1 <= eMax && aufKreis(p[e + 1])) e++;
      const teil = p.slice(s, e + 1);
      // Mitte: Punkt bei halber Bogenlänge, auf den Kreis gelegt
      let halb = pfadLaenge(teil) / 2, m = teil[0];
      for (let i = 1; i < teil.length; i++) { const d = abstand(teil[i - 1], teil[i]); if (halb <= d) { m = teil[i]; break; } halb -= d; }
      const w = Math.atan2(m[1] - bestF.cy, m[0] - bestF.cx);
      punkte.push([bestF.cx + Math.cos(w) * bestF.r, bestF.cy + Math.sin(w) * bestF.r]);
      rund.push(punkte.length - 1);
      punkte.push([p[e][0], p[e][1]]);
      letzterVorher = letzter; letzter = e;
      j = best;
    } else {
      punkte.push([p[idx[j + 1]][0], p[idx[j + 1]][1]]);
      letzterVorher = letzter; letzter = idx[j + 1];
      j++;
    }
  }
  return { punkte, rund };
}

/** Kreis durch drei Punkte (für das Zeichnen von Bögen), null wenn fast gerade */
export function kreisDurchDrei(a, m, b) {
  const d = 2 * (a[0] * (m[1] - b[1]) + m[0] * (b[1] - a[1]) + b[0] * (a[1] - m[1]));
  if (Math.abs(d) < 1e-6) return null;
  const a2 = a[0] ** 2 + a[1] ** 2, m2 = m[0] ** 2 + m[1] ** 2, b2 = b[0] ** 2 + b[1] ** 2;
  const cx = (a2 * (m[1] - b[1]) + m2 * (b[1] - a[1]) + b2 * (a[1] - m[1])) / d;
  const cy = (a2 * (b[0] - m[0]) + m2 * (a[0] - b[0]) + b2 * (m[0] - a[0])) / d;
  const r = Math.hypot(a[0] - cx, a[1] - cy);
  const wa = Math.atan2(a[1] - cy, a[0] - cx), wm = Math.atan2(m[1] - cy, m[0] - cx), wb = Math.atan2(b[1] - cy, b[0] - cx);
  const voll = 2 * Math.PI, mod = (x) => ((x % voll) + voll) % voll;
  const imUhrzeiger = mod(wm - wa) < mod(wb - wa); // auf dem Bildschirm (y nach unten)
  return { cx, cy, r, wa, wb, gegen: !imUhrzeiger, laenge: r * (imUhrzeiger ? mod(wb - wa) : mod(wa - wb)) };
}

/** Punkte eines Zugs mit Rundungen, Bögen fein unterteilt (Treffer, Rahmen) */
export function zugDicht(punkte, rund) {
  if (!rund || !rund.length) return punkte;
  const out = [punkte[0]];
  for (let i = 1; i < punkte.length; i++) {
    if (rund.includes(i) && punkte[i + 1]) {
      const k = kreisDurchDrei(punkte[i - 1], punkte[i], punkte[i + 1]);
      if (k) {
        const span = k.gegen ? -(((k.wa - k.wb) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)) : ((k.wb - k.wa) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
        for (let t = 1; t <= 16; t++) { const w = k.wa + span * t / 16; out.push([k.cx + Math.cos(w) * k.r, k.cy + Math.sin(w) * k.r]); }
        i++; continue;
      }
    }
    out.push(punkte[i]);
  }
  return out;
}

// Endpunkt an vorhandene Endpunkte anderer Formen andocken
function andocken(pt, endpunkte, fang) {
  let best = null, bestD = fang;
  for (const e of endpunkte) {
    const d = abstand(pt, e);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best ? [best[0], best[1]] : pt;
}

// Kreis durch die Punkte nach kleinsten Quadraten (Kåsa); robuster als der Schwerpunkt,
// wenn die Punkte ungleich verteilt sind (schnell/langsam gezeichnet)
export function kreisAnpassen(p) {
  let mx = 0, my = 0;
  for (const q of p) { mx += q[0]; my += q[1]; }
  mx /= p.length; my /= p.length;
  let suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
  for (const q of p) {
    const u = q[0] - mx, v = q[1] - my;
    suu += u * u; svv += v * v; suv += u * v;
    suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u;
  }
  const det = suu * svv - suv * suv;
  if (Math.abs(det) < 1e-9) return null;
  const b1 = 0.5 * (suuu + suvv), b2 = 0.5 * (svvv + svuu);
  const uc = (b1 * svv - b2 * suv) / det, vc = (b2 * suu - b1 * suv) / det;
  const cx = uc + mx, cy = vc + my;
  const r = Math.sqrt(uc * uc + vc * vc + (suu + svv) / p.length);
  let qs = 0, maxAbw = 0;
  for (const q of p) { const a = Math.abs(Math.hypot(q[0] - cx, q[1] - cy) - r); qs += a * a; maxAbw = Math.max(maxAbw, a); }
  return { cx, cy, r, rms: Math.sqrt(qs / p.length), maxAbw };
}

function kreisPruefen(p) {
  const f = p.length >= 5 ? kreisAnpassen(p) : null;
  if (f && f.r > 0) return { cx: f.cx, cy: f.cy, r: f.r, guete: f.rms / f.r };
  let cx = 0, cy = 0;
  for (const q of p) { cx += q[0]; cy += q[1]; }
  cx /= p.length; cy /= p.length;
  const radien = p.map(q => Math.hypot(q[0] - cx, q[1] - cy));
  const r = radien.reduce((s, v) => s + v, 0) / radien.length;
  const streu = Math.sqrt(radien.reduce((s, v) => s + (v - r) ** 2, 0) / radien.length);
  return { cx, cy, r, guete: r > 0 ? streu / r : 1 };
}

function rahmen(p) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const q of p) {
    if (q[0] < minX) minX = q[0];
    if (q[1] < minY) minY = q[1];
    if (q[0] > maxX) maxX = q[0];
    if (q[1] > maxY) maxY = q[1];
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

function istRechterWinkel(a, b, c) {
  const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
  const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2) || 1);
  return Math.abs(cos) < 0.26; // etwa 75 bis 105 Grad
}

/**
 * Erkennt die gemeinte Form.
 * @param {Array<[number,number]>} roh Punkte des Strichs (Dokumentkoordinaten)
 * @param {Array<[number,number]>} endpunkte Endpunkte vorhandener Formen zum Andocken
 * @param {number} massstab Bildschirm-Zoom, damit Toleranzen in Fingerbreite gelten
 * @returns {object} Form ohne Farbe/Stärke: {typ:'linie'|'linienzug'|'vieleck'|'kreis'|'ellipse', ...}
 */
/** Punkt auf den nächsten Kreuzungspunkt des Rasters legen */
const aufRaster = (q, r) => [Math.round(q[0] / r) * r, Math.round(q[1] / r) * r];
/** Ecken auf das Raster legen. Ein angedockter Punkt (fest) bleibt, wo er ist; doppelte Nachbarn entfallen. */
function eckenAufRaster(punkte, r, fest = []) {
  const out = [];
  punkte.forEach((q, i) => {
    const z = fest.includes(i) ? [q[0], q[1]] : aufRaster(q, r);
    if (!out.length || abstand(out[out.length - 1], z) > 0.01) out.push(z);
  });
  return out;
}

/**
 * @param raster Kästchengröße in Blatteinheiten; größer 0: Ecken und Enden rasten auf die Kreuzungspunkte ein
 *   (Andocken an vorhandene Endpunkte hat Vorrang, Rundungen, Kreise und Ellipsen bleiben frei).
 */
export function formErkennen(roh, endpunkte = [], massstab = 1, raster = 0) {
  const p = roh.filter((q, i) => i === 0 || abstand(q, roh[i - 1]) > 0.5);
  const fang = ENDPUNKT_FANG_PX / massstab;
  if (p.length < 2) return { typ: 'linienzug', punkte: p.length ? [p[0], p[0]] : [] };

  const L = pfadLaenge(p);
  const a = p[0], e = p[p.length - 1];
  const d = abstand(a, e);
  const rb = rahmen(p);
  const diag = Math.hypot(rb.w, rb.h) || 1;

  // 1. Gerade: Sehne fast so lang wie der Weg
  if (d / L > 0.92) {
    const s = andocken(a, endpunkte, fang);
    if (raster > 0) {
      const zr = andocken(e, endpunkte, fang);
      const g = eckenAufRaster([s, zr], raster, [s !== a ? 0 : -1, zr !== e ? 1 : -1]);
      if (g.length === 2) return { typ: 'linie', punkte: g };
    }
    let z = winkelFangen(s, e);
    z = andocken(z, endpunkte, fang);
    return { typ: 'linie', punkte: [s, z] };
  }

  // 2. Geschlossene Form: Ende nah am Anfang
  const geschlossen = d < Math.max(0.18 * diag, 12 / massstab) || (d < 0.25 * diag && kreisPruefen(p).guete < 0.07);
  if (geschlossen) {
    const k = kreisPruefen(p);
    // geschlossener Zug: am entferntesten Punkt teilen, sonst setzt RDP Ecken falsch
    const epsG = Math.max(0.03 * diag, 4 / massstab);
    let fern = 0;
    for (let i = 1; i < p.length; i++) if (abstand(p[0], p[i]) > abstand(p[0], p[fern])) fern = i;
    const ecken = fern > 0 && fern < p.length - 1
      ? vereinfachen(p.slice(0, fern + 1), epsG).slice(0, -1).concat(vereinfachen(p.slice(fern), epsG))
      : vereinfachen(p, epsG);
    // ohne doppelten Schlusspunkt
    if (ecken.length > 2 && abstand(ecken[0], ecken[ecken.length - 1]) < 0.25 * diag) ecken.pop();
    // fast gerade durchlaufende Zwischenpunkte entfernen (Knick unter 20 Grad)
    for (let wieder = true; wieder && ecken.length > 3;) {
      wieder = false;
      for (let i = 0; i < ecken.length; i++) {
        const a = ecken[(i + ecken.length - 1) % ecken.length], b = ecken[i], c = ecken[(i + 1) % ecken.length];
        const w1 = Math.atan2(b[1] - a[1], b[0] - a[0]), w2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
        let dw = Math.abs(w2 - w1) * 180 / Math.PI;
        if (dw > 180) dw = 360 - dw;
        if (dw < 20 || abstand(a, b) < 0.04 * diag) { ecken.splice(i, 1); wieder = true; break; }
      }
    }

    const seitenverh = Math.min(rb.w, rb.h) / (Math.max(rb.w, rb.h) || 1);
    const rund = k.guete < 0.12 || (ecken.length > 5 && k.guete < 0.2);
    if (rund && (seitenverh > 0.82 || (k.guete < 0.07 && seitenverh > 0.72))) {
      return { typ: 'kreis', cx: k.cx, cy: k.cy, r: k.r };
    }
    // Ellipse oder Vieleck: was liegt näher an den gezeichneten Punkten?
    // Ein Vieleck mit geraden Kanten (z. B. Sechseck) behält so seine Ecken.
    if (ecken.length >= 5) {
      const ex = rb.minX + rb.w / 2, ey = rb.minY + rb.h / 2, erx = rb.w / 2 || 1, ery = rb.h / 2 || 1;
      let restV = 0, restE = 0;
      for (const q of p) {
        let m = Infinity;
        for (let i = 0; i < ecken.length; i++) m = Math.min(m, punktLinieAbstand(q, ecken[i], ecken[(i + 1) % ecken.length]));
        restV += m;
        const n = Math.hypot((q[0] - ex) / erx, (q[1] - ey) / ery) || 1;
        restE += Math.hypot(q[0] - ex, q[1] - ey) * Math.abs(1 - 1 / n);
      }
      let umfang = 0;
      for (let i = 0; i < ecken.length; i++) umfang += abstand(ecken[i], ecken[(i + 1) % ecken.length]);
      const geradeKanten = restV / p.length < 0.015 * (umfang / ecken.length) + 1 / massstab;
      if (!geradeKanten) {
        return { typ: 'ellipse', cx: ex, cy: ey, rx: erx, ry: ery };
      }
    }
    if (ecken.length === 4) {
      const rw = ecken.every((_, i) => istRechterWinkel(ecken[(i + 3) % 4], ecken[i], ecken[(i + 1) % 4]));
      if (rw) {
        // Rechteck: achsparallel, wenn die erste Kante fast waagrecht/senkrecht ist
        const w = Math.atan2(ecken[1][1] - ecken[0][1], ecken[1][0] - ecken[0][0]) * 180 / Math.PI;
        const rest = Math.abs(w - Math.round(w / 90) * 90);
        if (rest <= WINKEL_FANG_GRAD * 1.5) {
          const r = rahmen(ecken);
          if (raster > 0) {
            const [o, u] = [aufRaster([r.minX, r.minY], raster), aufRaster([r.maxX, r.maxY], raster)];
            if (u[0] > o[0] && u[1] > o[1]) Object.assign(r, { minX: o[0], minY: o[1], maxX: u[0], maxY: u[1] });
          }
          return {
            typ: 'vieleck',
            punkte: [[r.minX, r.minY], [r.maxX, r.minY], [r.maxX, r.maxY], [r.minX, r.maxY]],
          };
        }
      }
    }
    if (ecken.length >= 3) {
      if (raster > 0) {
        const g = eckenAufRaster(ecken, raster);
        if (g.length > 1 && abstand(g[0], g[g.length - 1]) < 0.01) g.pop();
        if (g.length >= 3) return { typ: 'vieleck', punkte: g };
      }
      return { typ: 'vieleck', punkte: eckenFangen(ecken) };
    }
    return { typ: 'kreis', cx: k.cx, cy: k.cy, r: k.r };
  }

  // 3. Offener Linienzug (Profil, Kantteil, Traufe ...), Rundungen bleiben rund
  const zug = zugAnalysieren(p, massstab);
  if (zug.rund.length) {
    const pkt = zug.punkte;
    pkt[0] = andocken(pkt[0], endpunkte, fang);
    const gef = eckenFangen(pkt, zug.rund);
    gef[gef.length - 1] = andocken(gef[gef.length - 1], endpunkte, fang);
    return { typ: 'linienzug', punkte: gef, rund: zug.rund };
  }
  const ecken = zug.punkte;
  const erster = ecken[0], letzterP = ecken[ecken.length - 1];
  ecken[0] = andocken(ecken[0], endpunkte, fang);
  let gefangen = null;
  if (raster > 0) {
    const ende = andocken(letzterP, endpunkte, fang);
    const g = eckenAufRaster([...ecken.slice(0, -1), ende], raster, [ecken[0] !== erster ? 0 : -1, ende !== letzterP ? ecken.length - 1 : -1]);
    if (g.length >= 2) gefangen = g;
  }
  if (!gefangen) {
    gefangen = eckenFangen(ecken);
    gefangen[gefangen.length - 1] = andocken(gefangen[gefangen.length - 1], endpunkte, fang);
  }
  const u = umschlaegeErkennen(gefangen);
  if (u.ohneMass.length) return { typ: 'linienzug', punkte: u.punkte, ohneMass: u.ohneMass };
  return { typ: gefangen.length === 2 ? 'linie' : 'linienzug', punkte: gefangen };
}

export const UMSCHLAG_SPALT = 18; // Abstand der beiden Bleche eines 180°-Umschlags (Blatteinheiten)

/**
 * 180°-Umschläge: Kehrt der Zug um (spitzer Winkel unter 25° oder kleiner Bogen zwischen
 * zwei fast gegenläufigen Schenkeln), wird der Rückschenkel genau parallel mit kleinem
 * Abstand gelegt. Die Biegung dazwischen ist ein Verbinder ohne eigenes Maß.
 */
export function umschlaegeErkennen(pts) {
  let P = pts.map(q => [q[0], q[1]]);
  const ohneMass = [];
  const len = (i) => abstand(P[i], P[i + 1]);
  const dir = (i) => { const l = len(i) || 1; return [(P[i + 1][0] - P[i][0]) / l, (P[i + 1][1] - P[i][1]) / l]; };
  for (let j = 0; j < P.length - 2; j++) {
    if (ohneMass.includes(j)) continue;
    const lj = len(j);
    // kurze Zwischenstücke (gerundete Biegung) überspringen
    let k = j + 1, kurz = 0;
    while (k < P.length - 2 && len(k) < 0.25 * lj && kurz + len(k) < 0.35 * lj && k - j <= 4) {
      kurz += len(k); k++;
    }
    const dj = dir(j);
    const gegen = (m) => { const d = dir(m); return -(dj[0] * d[0] + dj[1] * d[1]); }; // 1 = genau gegenläufig
    const grenze = Math.cos(25 * Math.PI / 180);
    let treffer = -1;
    for (let m = j + 1; m <= Math.min(k, P.length - 2); m++) if (gegen(m) >= grenze) { treffer = m; break; }
    if (treffer < 0) continue;
    k = treffer;
    // Seite des Rückschenkels
    let n = [-dj[1], dj[0]];
    const ende = P[k + 1], knick = P[j + 1];
    if ((ende[0] - knick[0]) * n[0] + (ende[1] - knick[1]) * n[1] < 0) n = [-n[0], -n[1]];
    const lk = Math.max(10, (ende[0] - knick[0]) * -dj[0] + (ende[1] - knick[1]) * -dj[1]);
    const c1 = [knick[0] + n[0] * UMSCHLAG_SPALT, knick[1] + n[1] * UMSCHLAG_SPALT];
    const e = [c1[0] - dj[0] * lk, c1[1] - dj[1] * lk];
    const versatz = [e[0] - ende[0], e[1] - ende[1]];
    const rest = P.slice(k + 2).map(q => [q[0] + versatz[0], q[1] + versatz[1]]);
    P = [...P.slice(0, j + 2), c1, e, ...rest];
    ohneMass.push(j + 1);
    j = j + 1; // nach dem Verbinder weiter
  }
  return { punkte: P, ohneMass };
}

// Endpunkte einer Form (für das Andocken des nächsten Strichs)
export function endpunkteVon(el) {
  if (el.typ === 'linie' || el.typ === 'linienzug') {
    return [el.punkte[0], el.punkte[el.punkte.length - 1]];
  }
  if (el.typ === 'vieleck') return el.punkte.slice();
  return [];
}
