// 3D-Ansicht (v78, Stefan 24.12.2026): zeigt ein gekantetes Blech im Raum, mit dem Finger drehbar.
// Für Kaminkeil, Fensterbank und konische Kantteile. Ohne fremde Bibliothek, damit die App offline läuft:
// Die Flächen werden in Dreiecke zerlegt und mit Tiefenspeicher gerechnet, verdeckte Kanten verschwinden.

import { bogenPunkte } from './kaminkeil.js';
import { bankFlaechen } from './fensterbank.js';
import { ziegelkaminFlaechen } from './ziegelkaminbild.js';

const GRAD = Math.PI / 180;
const kreuz2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const kreuz3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Farbe des Blechs zum Material im Blattkopf */
export function materialFarbe(material) {
  const m = String(material || '').toLowerCase();
  for (const [wort, farbe] of [['kupfer', '#b87333'], ['zink', '#9aa3ab'], ['anthrazit', '#4a4f54'], ['dunkelgrau', '#70767c'], ['hellgrau', '#c6cace'], ['bronze', '#8a6f4d'],
    ['braun', '#5f4a3a'], ['ugitop', '#b4babf'], ['edelstahl', '#b4babf'], ['corten', '#8b4a2b'], ['stahl', '#8f969d'], ['alu', '#c0c5ca']]) if (m.includes(wort)) return farbe;
  return '#aab2ba';
}

/** Einfaches Vieleck (2D) in Dreiecke zerlegen. Gibt Dreiecke aus Punkten zurück. */
export function dreiecke(punkte) {
  let p = punkte.filter((q, i) => { const v = punkte[(i + punkte.length - 1) % punkte.length]; return Math.hypot(q[0] - v[0], q[1] - v[1]) > 1e-7; });
  let fl = 0;
  p.forEach((q, i) => { const r = p[(i + 1) % p.length]; fl += q[0] * r[1] - r[0] * q[1]; });
  if (fl < 0) p = [...p].reverse();
  const aus = [];
  for (let wacht = 0; p.length > 3 && wacht < 5000; wacht++) {
    let ohr = -1, gerade = -1;
    for (let i = 0; i < p.length && ohr < 0; i++) {
      const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length], k = kreuz2(a, b, c);
      if (Math.abs(k) <= 1e-9) { gerade = i; continue; }
      if (k < 0) continue;
      if (!p.some(q => q !== a && q !== b && q !== c && kreuz2(a, b, q) > 1e-9 && kreuz2(b, c, q) > 1e-9 && kreuz2(c, a, q) > 1e-9)) ohr = i;
    }
    if (ohr < 0 && gerade < 0) break;
    if (ohr >= 0) aus.push([p[(ohr + p.length - 1) % p.length], p[ohr], p[(ohr + 1) % p.length]]);
    p.splice(ohr >= 0 ? ohr : gerade, 1);
  }
  if (p.length === 3 && Math.abs(kreuz2(p[0], p[1], p[2])) > 1e-9) aus.push(p);
  return aus;
}

// Vieleck an der Halbebene g(p) >= 0 abschneiden (nur für gewölbte Vielecke)
function schneiden(poly, g) {
  const aus = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], ga = g(a), gb = g(b);
    if (ga >= 0) aus.push(a);
    if ((ga > 0 && gb < 0) || (ga < 0 && gb > 0)) { const f = ga / (ga - gb); aus.push(a.map((x, n) => x + (b[n] - x) * f)); }
  });
  return aus;
}

/** Netz aus ebenen Vielecken im Raum: {tri: Dreiecke, kanten: Strecken} */
function netzAusFlaechen(flaechen) {
  const netz = { tri: [], kanten: [] };
  for (const f of flaechen) {
    for (let i = 1; i < f.length - 1; i++) netz.tri.push(Object.assign([f[0], f[i], f[i + 1]], f.farbe ? { farbe: f.farbe } : {})); // v89: eigene Farbe für Kaminstein, Ziegel, Dämmung
    if (!f.glatt) f.forEach((p, i) => netz.kanten.push([p, f[(i + 1) % f.length]]));
  }
  return netz;
}

/** Fensterbank; lange Bänke werden für das Bild gekürzt (kurz = true) */
export function bankNetz(werte) {
  const hoch = werte.ausladung + werte.tropfkante + werte.hinten + 2 * werte.seite, lang = Math.min(werte.laenge, 3.5 * hoch);
  return { ...netzAusFlaechen(bankFlaechen({ ...werte, laenge: lang })), kurz: lang < werte.laenge };
}

/** v89: Kamin im Ziegeldach, Verwahrung oder Verkleidung */
export const ziegelkaminNetz = (werte) => netzAusFlaechen(ziegelkaminFlaechen(werte));

/** Kaminkeil: die Abwicklung d (aus kaminkeil()) an den vier Kantlinien in den Raum falten */
export function keilNetz(d, links) {
  const k = d.winkel, sp = links ? -1 : 1;
  const wl = [Math.PI / 2, Math.PI / 2 + k.P, Math.PI / 2 + k.P + k.W, Math.PI / 2 + k.P + k.W + k.G, 2.5 * Math.PI];
  const umriss = bogenPunkte(d.kontur).map(p => [p[0] * sp, p[1]]);
  const netz = { tri: [], kanten: [] };
  const laengen = d.elemente.filter(e => e.ebene === 'KANTEN').map(e => Math.hypot(e.punkte[1][0], e.punkte[1][1]));
  const ecken = dreiecke(umriss);
  for (let i = 0; i < 4; i++) {
    const A = k.richt[i], Aq = kreuz3(k.n[i], A), c = Math.cos(wl[i]), s = Math.sin(wl[i]);
    const raum = (p) => { const u = p[0] * c + p[1] * s, v = -p[0] * s + p[1] * c; return [(A[0] * u + Aq[0] * v) * sp, A[1] * u + Aq[1] * v, A[2] * u + Aq[2] * v]; };
    // Fläche zwischen zwei Kantlinien; über 170° in zwei Hälften, damit jede Hälfte gewölbt ist
    const teile = wl[i + 1] - wl[i] > 170 * GRAD ? [[wl[i], (wl[i] + wl[i + 1]) / 2], [(wl[i] + wl[i + 1]) / 2, wl[i + 1]]] : [[wl[i], wl[i + 1]]];
    for (const [von, bis] of teile) {
      const g1 = (p) => Math.cos(von) * p[1] - Math.sin(von) * p[0], g2 = (p) => -(Math.cos(bis) * p[1] - Math.sin(bis) * p[0]);
      for (const t of ecken) {
        const stueck = schneiden(schneiden(t, g1), g2);
        for (let n = 1; n < stueck.length - 1; n++) netz.tri.push([stueck[0], stueck[n], stueck[n + 1]].map(raum));
      }
      umriss.forEach((a, n) => {
        const st = schneiden(schneiden([a, umriss[(n + 1) % umriss.length]], g1), g2);
        if (st.length >= 2 && Math.hypot(st[0][0] - st[1][0], st[0][1] - st[1][1]) > 1e-6) netz.kanten.push([raum(st[0]), raum(st[1])]);
      });
    }
    netz.kanten.push([[0, 0, 0], [A[0] * laengen[i] * sp, A[1] * laengen[i], A[2] * laengen[i]]]);
  }
  return netz;
}

/**
 * Konisches Kantteil: Querschnitt am Anfang und am Ende, dazwischen gerade Kantlinien.
 * @param teile [{d: Richtung auf dem Blatt, mass: cm am Anfang, ende: cm am Ende}], @param laenge in cm
 */
export function konischNetz(teile, laenge) {
  const zug = (wert) => { const p = [[0, 0]]; for (const t of teile) { const l = p[p.length - 1]; p.push([l[0] + t.d[0] * wert(t), l[1] - t.d[1] * wert(t)]); } return p; };
  const a = zug(t => t.mass), b = zug(t => t.ende ?? t.mass);
  // gemeinsamer Punkt: Anfang des längsten Schenkels, der an beiden Enden gleich ist
  let fest = 0, best = -1;
  teile.forEach((t, i) => { if (Math.abs((t.ende ?? t.mass) - t.mass) < 1e-9 && t.mass > best) { best = t.mass; fest = i; } });
  const dx = a[fest][0] - b[fest][0], dz = a[fest][1] - b[fest][1];
  const gross = Math.max(...[a, b].flatMap(z => [Math.max(...z.map(p => p[0])) - Math.min(...z.map(p => p[0])), Math.max(...z.map(p => p[1])) - Math.min(...z.map(p => p[1]))]), 1);
  const lang = Math.min(laenge > 0 ? laenge : 3 * gross, 4 * gross);
  const A = a.map(p => [p[0], 0, p[1]]), B = b.map(p => [p[0] + dx, lang, p[1] + dz]);
  const flaechen = teile.map((_, i) => [A[i], A[i + 1], B[i + 1], B[i]]);
  return { ...netzAusFlaechen(flaechen), kurz: laenge > 0 && lang < laenge, ohneLaenge: !(laenge > 0) };
}

const hex = (f) => [1, 3, 5].map(i => parseInt(f.slice(i, i + 2), 16));

/** Netz auf eine Zeichenfläche rechnen. gier und nick in Grad. */
export function netzZeichnen(canvas, netz, farbe, gier, nick) {
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
  const bild = ctx.createImageData(W, H), px = new Uint32Array(bild.data.buffer), tiefe = new Float32Array(W * H).fill(-Infinity);
  px.fill(0xffffffff);
  const alle = netz.tri.flat();
  if (!alle.length) { ctx.putImageData(bild, 0, 0); return; }
  const mitte = [0, 1, 2].map(i => (Math.min(...alle.map(p => p[i])) + Math.max(...alle.map(p => p[i]))) / 2);
  const radius = Math.max(...alle.map(p => Math.hypot(p[0] - mitte[0], p[1] - mitte[1], p[2] - mitte[2]))) || 1;
  const cg = Math.cos(gier * GRAD), sg = Math.sin(gier * GRAD), cn = Math.cos(nick * GRAD), sn = Math.sin(nick * GRAD);
  // so groß, wie es in jeder Drehung sicher passt, aber nie kleiner als nötig: Mittel aus Kugel und aktueller Ansicht
  let bx = 1e-9, by = 1e-9;
  for (const p of alle) { const x = p[0] - mitte[0], y = p[1] - mitte[1], z = p[2] - mitte[2]; bx = Math.max(bx, Math.abs(x * cg - y * sg)); by = Math.max(by, Math.abs((x * sg + y * cg) * sn + z * cn)); }
  const f = Math.min(W * 0.46 / bx, H * 0.46 / by, Math.min(W, H) * 0.8 / radius);
  // Blick von vorn oben: x nach rechts, z nach oben, y in die Tiefe
  const bildschirm = (p) => {
    const x = p[0] - mitte[0], y = p[1] - mitte[1], z = p[2] - mitte[2];
    const x1 = x * cg - y * sg, y1 = x * sg + y * cg;
    return [W / 2 + x1 * f, H / 2 - (y1 * sn + z * cn) * f, -(y1 * cn - z * sn) * f];
  };
  const [r0, g0, b0] = hex(farbe), licht = [-0.35, -0.5, 0.79];
  for (const t of netz.tri) {
    const [a, b, c] = t.map(bildschirm), [r, g, bl] = t.farbe ? hex(t.farbe) : [r0, g0, b0];
    const fl = kreuz2(a, b, c);
    if (Math.abs(fl) < 1e-6) continue;
    let nrm = kreuz3([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    const l = Math.hypot(...nrm) || 1;
    nrm = nrm.map(x => x / l * (nrm[2] < 0 ? -1 : 1)); // beide Seiten des Blechs sind sichtbar
    const hell = 0.5 + 0.5 * Math.max(0, nrm[0] * licht[0] + nrm[1] * licht[1] + nrm[2] * licht[2]);
    const farbwert = (255 << 24) | (Math.round(bl * hell) << 16) | (Math.round(g * hell) << 8) | Math.round(r * hell);
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const qx = x + 0.5, qy = y + 0.5;
        const w0 = ((b[0] - qx) * (c[1] - qy) - (b[1] - qy) * (c[0] - qx)) / fl, w1 = ((c[0] - qx) * (a[1] - qy) - (c[1] - qy) * (a[0] - qx)) / fl, w2 = 1 - w0 - w1;
        if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
        const z = w0 * a[2] + w1 * b[2] + w2 * c[2], i = y * W + x;
        if (z > tiefe[i]) { tiefe[i] = z; px[i] = farbwert; }
      }
    }
  }
  // Kanten darüber, verdeckte bleiben weg
  const dick = Math.max(2, Math.round(Math.min(W, H) / 330)), vor = 5 + radius * f * 0.006, schwarz = r0 + g0 + b0 < 300 ? 0xffd8d4d0 : (255 << 24) | (0x26 << 16) | (0x20 << 8) | 0x1c; // dunkles Blech: helle Kanten
  for (const k of netz.kanten) {
    const a = bildschirm(k[0]), b = bildschirm(k[1]), n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
    for (let s = 0; s <= n; s++) {
      const x = Math.round(a[0] + (b[0] - a[0]) * s / n - dick / 2), y = Math.round(a[1] + (b[1] - a[1]) * s / n - dick / 2), z = a[2] + (b[2] - a[2]) * s / n + vor;
      for (let dy = 0; dy < dick; dy++) for (let dx = 0; dx < dick; dx++) {
        const X = x + dx, Y = y + dy;
        if (X >= 0 && Y >= 0 && X < W && Y < H && z >= tiefe[Y * W + X]) px[Y * W + X] = schwarz;
      }
    }
  }
  ctx.putImageData(bild, 0, 0);
}

/** Drehbare Ansicht auf einer Zeichenfläche. Die Fläche rechnet in doppelter Auflösung, das glättet die Kanten. */
export class Ansicht3d {
  constructor(canvas) {
    this.c = canvas; this.netz = null; this.farbe = '#aab2ba'; this.gier = -35; this.nick = 28;
    let letzter = null;
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); letzter = [e.clientX, e.clientY]; e.preventDefault(); });
    canvas.addEventListener('pointermove', (e) => {
      if (!letzter) return;
      this.gier += (e.clientX - letzter[0]) * 0.5; this.nick = Math.max(-89, Math.min(89, this.nick + (e.clientY - letzter[1]) * 0.5));
      letzter = [e.clientX, e.clientY];
      this.zeichnen();
    });
    for (const art of ['pointerup', 'pointercancel']) canvas.addEventListener(art, () => { letzter = null; });
    new ResizeObserver(() => this.zeichnen()).observe(canvas);
  }
  zeigen(netz, farbe, gier = -35, nick = 28) { Object.assign(this, { netz, farbe, gier, nick }); this.zeichnen(); }
  zeichnen() {
    if (!this.netz) return;
    const r = this.c.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    const f = Math.min(2, Math.sqrt(1400000 / (r.width * r.height)));
    const w = Math.round(r.width * f), h = Math.round(r.height * f);
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; }
    netzZeichnen(this.c, this.netz, this.farbe, this.gier, this.nick);
  }
}
