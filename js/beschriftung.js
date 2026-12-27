// Platz für Maßzahlen an ihren Schenkeln (v81, Stefan 27.12.2026): Zahlen dürfen weder Linien noch andere Zahlen oder
// Winkelscheiben berühren und müssen erkennbar zu ihrem Schenkel gehören. Reine Rechnung ohne Bildschirm.

const grenzen = (mx, my, hw, hh) => ({ minX: mx - hw, maxX: mx + hw, minY: my - hh, maxY: my + hh, mx, my });
export const ueberlappt = (a, b, m = 0) => a.minX - m < b.maxX && a.maxX + m > b.minX && a.minY - m < b.maxY && a.maxY + m > b.minY;

/** Berührt die Strecke a-b den Rahmen r (mit Abstand m)? */
export function streckeTrifft(a, b, r, m = 0) {
  let t0 = 0, t1 = 1;
  const d = [b[0] - a[0], b[1] - a[1]];
  for (const [p, q] of [[-d[0], a[0] - (r.minX - m)], [d[0], r.maxX + m - a[0]], [-d[1], a[1] - (r.minY - m)], [d[1], r.maxY + m - a[1]]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}
const zumPunkt = (r, x, y) => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minY - y, 0, y - r.maxY));
/** Abstand Rahmen zu Strecke (0, wenn sie sich berühren) */
export function abstandZurStrecke(r, a, b) {
  if (streckeTrifft(a, b, r)) return 0;
  const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1;
  let d = Math.min(zumPunkt(r, a[0], a[1]), zumPunkt(r, b[0], b[1]));
  for (const [x, y] of [[r.minX, r.minY], [r.maxX, r.minY], [r.minX, r.maxY], [r.maxX, r.maxY]]) {
    const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l2));
    d = Math.min(d, Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - y));
  }
  return d;
}

/**
 * Besten Platz für eine Zahl suchen.
 * @param {{a, b, m}} st Schenkel mit Mitte m
 * @param {{hw, hh, gr, ab, rand, aussen: number[], frei: number[]|null, fest: number[]|null, hand: number[]|null,
 *   linien: Array<{a, b, eigen}>, belegt: Array, kurz: boolean, innenKostet: number}} o
 *   hw, hh: halbe Größe; ab: kleinster Abstand zur Linie; aussen: Einheitsvektor nach außen; frei/fest: Endpunkte, wenn der
 *   Schenkel ein freies Ende hat; hand: von Hand gewählte Mitte; linien: alle Strecken ohne diesen Schenkel; belegt: Rahmen.
 * @returns Rahmen mit mx, my und strich (true: Hinweislinie zum Schenkel zeichnen)
 */
export function zahlPlatz(st, o) {
  const { hw, hh, gr, ab, rand } = o, { a, b, m } = st;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = o.aussen;
  const plaetze = [];
  const dazu = (mx, my, kosten) => plaetze.push({ ...grenzen(mx, my, hw, hh), kosten });
  if (o.hand) {
    // von Hand gesetzt: genau dort, sonst so nah wie möglich daran
    dazu(o.hand[0], o.hand[1], -1e6);
    for (let r = 1; r <= 10; r++) for (let w = 0; w < 16; w++) dazu(o.hand[0] + Math.cos(w * Math.PI / 8) * r * gr * 0.4, o.hand[1] + Math.sin(w * Math.PI / 8) * r * gr * 0.4, r * gr * 0.4 - 1e5);
  }
  const versatz = l > gr * 1.6 ? [0, 0.18, -0.18, 0.34, -0.34] : [0];
  for (const seite of [1, -1]) for (const weit of [0, 0.45, 0.9, 1.35, 1.8, 2.7, 3.6, 4.5]) for (const t of versatz) {
    const x = n[0] * seite, y = n[1] * seite, d = ab + weit * gr + Math.abs(x) * hw + Math.abs(y) * hh;
    dazu(m[0] + e[0] * t * l + x * d, m[1] + e[1] * t * l + y * d, weit * gr + Math.abs(t) * l * 0.4 + (seite < 0 ? o.innenKostet : 0));
  }
  if (o.frei) {
    // kurzer Schenkel am Anfang oder Ende: Zahl am freien Ende, zuerst in Verlängerung
    const w0 = Math.atan2(o.frei[1] - o.fest[1], o.frei[0] - o.fest[0]);
    for (const weit of [0, 0.5, 1, 1.6]) for (const dw of [0, 30, -30, 60, -60]) {
      const x = Math.cos(w0 + dw * Math.PI / 180), y = Math.sin(w0 + dw * Math.PI / 180), d = ab + weit * gr + Math.abs(x) * hw + Math.abs(y) * hh;
      dazu(o.frei[0] + x * d, o.frei[1] + y * d, weit * gr + Math.abs(dw) / 60 * gr * 0.5 - gr * 0.3);
    }
  }
  if (o.kurz) for (const weit of [1.2, 2, 2.8, 3.6]) for (let w = 0; w < 16; w++) {
    const x = Math.cos(w * Math.PI / 8), y = Math.sin(w * Math.PI / 8), d = weit * gr + Math.abs(x) * hw + Math.abs(y) * hh;
    dazu(m[0] + x * d, m[1] + y * d, weit * gr + gr * 0.6 - (x * n[0] + y * n[1]) * gr * 0.4);
  }
  plaetze.sort((p, q) => p.kosten - q.kosten);
  let best = null;
  for (const k of plaetze) {
    if (best && k.kosten >= best.wert) break;
    if (o.belegt.some(r => ueberlappt(k, r, Math.min(4, gr * 0.08))) || streckeTrifft(a, b, k, rand) || o.linien.some(s => streckeTrifft(s.a, s.b, k, rand))) continue;
    // Zugehörigkeit: liegt ein anderer Schenkel näher als der eigene, hilft nur die Hinweislinie
    const eigen = abstandZurStrecke(k, a, b), fremd = Math.min(Infinity, ...o.linien.filter(s => s.eigen).map(s => abstandZurStrecke(k, s.a, s.b)));
    const [p, q] = hinweisLinie(st, k), dazwischen = o.linien.some(s => s.eigen && schneiden(p, q, s.a, s.b));
    const unklar = fremd < eigen - 2 || dazwischen, strich = unklar || eigen > ab + gr * (o.kurz ? 0.3 : 0.8); // kurze Schenkel: schon bei kleinem Abstand zeigen, wohin die Zahl gehört
    let wert = k.kosten + (unklar ? gr * 1.2 : 0);
    if (strich) {
      if (o.belegt.some(r => streckeTrifft(p, q, r, 2))) wert += gr * 6;
      if (o.linien.some(s => schneiden(p, q, s.a, s.b))) wert += gr * 1.5;
    }
    if (!best || wert < best.wert) best = { ...k, wert, strich };
  }
  if (best) return best;
  const k = plaetze[0];
  return { ...k, strich: abstandZurStrecke(k, a, b) > ab + gr * 0.8 };
}
const quer = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
export function schneiden(p, q, r, s) { return quer(p, q, r) * quer(p, q, s) < 0 && quer(r, s, p) * quer(r, s, q) < 0; }

/** Hinweislinie von der Schenkelmitte zum Rand der Zahl: [Anfang, Ende] */
export function hinweisLinie(st, k, luft = 4) {
  const m = st.m, dx = k.mx - m[0], dy = k.my - m[1], hw = (k.maxX - k.minX) / 2 + luft, hh = (k.maxY - k.minY) / 2 + luft;
  const t = Math.min(1, Math.max(0, 1 - Math.min(Math.abs(dx) > 1e-6 ? hw / Math.abs(dx) : Infinity, Math.abs(dy) > 1e-6 ? hh / Math.abs(dy) : Infinity)));
  return [[m[0], m[1]], [m[0] + dx * t, m[1] + dy * t]];
}
