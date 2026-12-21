// Formerkennung für den Korrekturstift.
// Aus einer handgezeichneten Punktfolge wird eine saubere Form:
// Gerade, Linienzug (z. B. Kantteil-Profil), Rechteck, Vieleck, Kreis oder Ellipse.

const WINKEL_FANG_GRAD = 7;      // so nah an 0/45/90 Grad wird eingerastet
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
  const bogen = []; // Rohpunkte jedes erkannten Bogens (für die Prüfung im strengen Modus)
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
      bogen.push(teil);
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
  return { punkte, rund, bogen };
}

/** Echte Rundung: gleichmäßig gekrümmt. Zwei gerade Schenkel mit einer Ecke dazwischen sind keine. */
function echterBogen(teil) {
  const ecken = vereinfachen(teil, Math.max(0.012 * pfadLaenge(teil), 1.5));
  if (ecken.length < 4) return false;
  let summe = 0;
  for (let i = 1; i < ecken.length - 1; i++) {
    const w = drehWinkel(ecken[i - 1], ecken[i], ecken[i + 1]);
    if (Math.abs(w) > 32 * Math.PI / 180) return false;
    summe += w;
  }
  return Math.abs(summe) >= 55 * Math.PI / 180; // flache Bögen sind verwackelte Geraden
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
// ---------- Strenger Modus (Raster eingeschaltet): gerade Schenkel, Einrasten nahe 0, 45 und 90 Grad ----------
const STRENG_FANG_GRAD = 10;   // so nah an 0/45/90 Grad rastet ein Schenkel ein
const STRENG_SCHRITT_GRAD = 5; // freie Neigungen (z. B. 30 Grad) laufen auf 5-Grad-Schritte
// Richtung in Grad (0..359): nahe an einem 45-Grad-Schritt genau dieser, sonst die gezeichnete Neigung
// Kurze Schenkel (kurz = true) zeichnet die Hand ungenauer, dort gilt die 1,5-fache Toleranz.
const richtungVon = (a, b, kurz = false) => {
  const w = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
  const z = Math.round(w / 45) * 45;
  const r = Math.abs(w - z) <= STRENG_FANG_GRAD * (kurz ? 1.5 : 1) ? z : Math.round(w / STRENG_SCHRITT_GRAD) * STRENG_SCHRITT_GRAD;
  return ((r % 360) + 360) % 360;
};
const einheit = (r) => [Math.cos(r * Math.PI / 180), Math.sin(r * Math.PI / 180)];

/**
 * Offener Zug nur aus geraden Schenkeln; nahe 0/45/90 Grad rastet ein, sonst bleibt die Neigung. Längen bleiben, wie gezeichnet;
 * Schenkel gleicher Richtung verschmelzen, Zitter-Stücke entfallen, 180°-Umschläge bleiben erhalten.
 */
function zugStreng(p, massstab) {
  const L = pfadLaenge(p);
  const ecken = vereinfachen(p, Math.max(0.03 * L, 4 / massstab)).map(q => [q[0], q[1]]);
  const u = umschlaegeErkennen(ecken);
  const P = u.punkte;
  // Schenkel als Richtung und Länge; Verbinder eines Umschlags (ohne Maß) gesondert
  let segs = [];
  for (let i = 0; i < P.length - 1; i++) {
    const v = [P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]];
    if (u.ohneMass.includes(i)) { segs.push({ verb: true, v }); continue; }
    const nachVerb = segs.length && segs[segs.length - 1].verb;
    const r = nachVerb ? (segs[segs.length - 2].r + 180) % 360 : richtungVon(P[i], P[i + 1], Math.hypot(v[0], v[1]) < 0.15 * L); // Rückschenkel genau gegenläufig
    const e = einheit(r);
    segs.push({ r, len: Math.abs(v[0] * e[0] + v[1] * e[1]), fest: nachVerb || u.ohneMass.includes(i + 1) });
  }
  const verschmelzen = () => {
    for (let i = 0; i < segs.length - 1;) {
      const a = segs[i], b = segs[i + 1];
      if (!a.verb && !b.verb && a.r === b.r) { a.len += b.len; a.fest = a.fest || b.fest; segs.splice(i + 1, 1); } else i++;
    }
  };
  verschmelzen();
  // Zitter-Stücke zwischen zwei Schenkeln entfernen (nicht am Umschlag)
  // v74 (Stefan, 21.12.2026): Grenze angehoben (vorher 2 % bzw. 6 Bildpunkte), Mini-Stücke an Ecken wurden zu eigenen Schenkeln
  const kurz = Math.max(0.03 * L, 12 / massstab);
  for (let i = 1; i < segs.length - 1;) {
    const s = segs[i];
    if (!s.verb && !s.fest && s.len < kurz && !segs[i - 1].verb && !segs[i + 1].verb) { segs.splice(i, 1); verschmelzen(); i = 1; } else i++;
  }
  segs = segs.filter(s => s.verb || s.len > 0.5);
  // v74: kurzer Haken am Anfang oder Ende des Strichs (Ansetzen, Absetzen) entfällt
  let start = [P[0][0], P[0][1]];
  const kurzEnde = Math.max(0.02 * L, 10 / massstab);
  const haken = (s, n) => s && n && !s.verb && !s.fest && !n.verb && s.len < kurzEnde;
  if (segs.length > 2 && haken(segs[0], segs[1])) { const e = einheit(segs[0].r); start = [start[0] + e[0] * segs[0].len, start[1] + e[1] * segs[0].len]; segs.shift(); }
  if (segs.length > 2 && haken(segs[segs.length - 1], segs[segs.length - 2])) segs.pop();
  const punkte = [start], ohneMass = [];
  segs.forEach((s, i) => {
    const q = punkte[punkte.length - 1];
    if (s.verb) {
      const vor = segs[i - 1] ? einheit(segs[i - 1].r) : [1, 0];
      let n = [-vor[1], vor[0]];
      if (s.v[0] * n[0] + s.v[1] * n[1] < 0) n = [-n[0], -n[1]];
      punkte.push([q[0] + n[0] * UMSCHLAG_SPALT, q[1] + n[1] * UMSCHLAG_SPALT]);
      ohneMass.push(i);
    } else {
      const e = einheit(s.r);
      punkte.push([q[0] + e[0] * s.len, q[1] + e[1] * s.len]);
    }
  });
  return { punkte, ohneMass };
}

/**
 * @param streng true (Raster eingeschaltet): Gerade und offene Züge bestehen nur aus geraden Schenkeln,
 *   die nahe 0/45/90 Grad einrasten; Rundungen nur, wenn deutlich rund gezeichnet. false: frei wie bisher (Einrasten nur nahe 0/45/90, Rundungen möglich).
 */
function formRoh(roh, endpunkte = [], massstab = 1, streng = false) {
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
    if (streng) {
      const r = einheit(richtungVon(s, e));
      const len = Math.abs((e[0] - s[0]) * r[0] + (e[1] - s[1]) * r[1]);
      return { typ: 'linie', punkte: [s, [s[0] + r[0] * len, s[1] + r[1] * len]] };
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
          return {
            typ: 'vieleck',
            punkte: [[r.minX, r.minY], [r.maxX, r.minY], [r.maxX, r.maxY], [r.minX, r.maxY]],
          };
        }
      }
    }
    if (ecken.length >= 3) {
      return { typ: 'vieleck', punkte: eckenFangen(ecken) };
    }
    return { typ: 'kreis', cx: k.cx, cy: k.cy, r: k.r };
  }

  // 3. Offener Linienzug (Profil, Kantteil, Traufe ...)
  const zug = zugAnalysieren(p, massstab);
  // Streng nur, wenn keine echte Rundung gezeichnet wurde (dann gilt die freie Erkennung mit Bogen)
  if (streng && !(zug.rund.length && zug.bogen.every(echterBogen))) {
    const z = zugStreng(p, massstab);
    if (z.punkte.length >= 2) {
      const erster = andocken(z.punkte[0], endpunkte, fang);
      const dx = erster[0] - z.punkte[0][0], dy = erster[1] - z.punkte[0][1]; // ganzer Zug wandert mit zum Andockpunkt
      const punkte = z.punkte.map(q => [q[0] + dx, q[1] + dy]);
      if (z.ohneMass.length) return { typ: 'linienzug', punkte, ohneMass: z.ohneMass };
      return { typ: punkte.length === 2 ? 'linie' : 'linienzug', punkte };
    }
  }
  // Rundungen bleiben rund
  if (zug.rund.length) {
    const pkt = zug.punkte;
    pkt[0] = andocken(pkt[0], endpunkte, fang);
    const gef = eckenFangen(pkt, zug.rund);
    gef[gef.length - 1] = andocken(gef[gef.length - 1], endpunkte, fang);
    return { typ: 'linienzug', punkte: gef, rund: zug.rund };
  }
  const ecken = zug.punkte;
  ecken[0] = andocken(ecken[0], endpunkte, fang);
  const gefangen = eckenFangen(ecken);
  gefangen[gefangen.length - 1] = andocken(gefangen[gefangen.length - 1], endpunkte, fang);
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
    // v74 (Stefan, 21.12.2026): Läuft die Hand nach einem kurzen Stück zurück schräg weg (bis 45 Grad), ist das kein eigener
    // Knick: Stummel und schräges Stück bilden zusammen den Rückschenkel, er wird gerade und parallel gelegt.
    const grenze45 = Math.cos(45 * Math.PI / 180);
    while (k < P.length - 2 && gegen(k + 1) >= grenze45 && len(k) < 0.5 * len(k + 1)) k++;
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

/**
 * Zwei Umschläge hintereinander, der zweite nach innen (zurück zwischen die beiden ersten Bleche): Der erste Spalt
 * muss doppelt so breit sein wie der zweite, sonst läge das innere Blech genau auf dem ersten Schenkel.
 * Ändert nur, wo es nötig ist; alles hinter dem ersten Verbinder rückt entsprechend ab.
 */
export function umschlagLuft(punkte, ohneMass = []) {
  const P = punkte.map(q => [q[0], q[1]]);
  const ohne = [...ohneMass].sort((x, y) => x - y);
  for (const i of ohne) {
    const j = i + 2;
    if (!ohne.includes(j) || !P[j + 1]) continue;
    const v1 = [P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]], v2 = [P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]];
    const l1 = Math.hypot(v1[0], v1[1]), l2 = Math.hypot(v2[0], v2[1]);
    if (!l1 || !l2 || v1[0] * v2[0] + v1[1] * v2[1] >= 0) continue; // zweiter Umschlag nach außen: liegt frei
    if (Math.max(l1, l2) >= 1.5 * Math.min(l1, l2)) continue; // Spalte schon deutlich verschieden: nichts liegt aufeinander
    // Das längere der beiden äußeren Bleche liegt außen, sein Spalt wird doppelt so breit wie der innere
    const aussenZuerst = (i === 0 ? 0 : Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])) >= (P[j + 2] ? Math.hypot(P[j + 2][0] - P[j + 1][0], P[j + 2][1] - P[j + 1][1]) : 0);
    const [ab, v, l, innen] = aussenZuerst ? [i, v1, l1, l2] : [j, v2, l2, l1];
    const mehr = (2 * innen - l) / l;
    for (let k = ab + 1; k < P.length; k++) { P[k][0] += v[0] * mehr; P[k][1] += v[1] * mehr; }
  }
  return P;
}

export function formErkennen(...a) {
  const f = formRoh(...a);
  if (f && f.typ === 'linienzug' && f.ohneMass?.length > 1) f.punkte = umschlagLuft(f.punkte, f.ohneMass);
  return f;
}
