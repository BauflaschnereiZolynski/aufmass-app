// Eine Tafel des Blechzuschnitts zeichnen (v75, Stefan 22.12.2026): maßstäblich, jede Position in ihrer Farbe, Rest schraffiert.
// Zeichnet auf Canvas und auf den PDF-Kontext aus pdfvektor.js (gleiche Befehle).
import { laengeMm, breiteText, bandText } from './verschnitt.js';

const FARBEN = ['#cfe3f7', '#fbdcb8', '#cdebd0', '#f6cdd3', '#ddd2f1', '#fff0ad', '#c5e9ea', '#ecd3bf', '#d9e2b4', '#f3cfe8', '#c9d3e6', '#e6dccb', '#b9e3cf'];
const farbe = (pos) => FARBEN[(typeof pos === 'number' ? pos - 1 : parseInt(pos, 10) + pos.charCodeAt(pos.length - 1) - 97) % FARBEN.length]; // 3a wie 4: andere Farbe als 3

/** Überschrift einer Tafel: "2 × Band 65 cm, 3,00 m ablängen" */
export const tafelTitel = (t) => `${t.anzahl} × Band ${bandText(t.breite)}, ${laengeMm(t.laenge)} m ablängen`;
/** Größe der gezeichneten Tafel, s = Zeicheneinheiten je Meter */
export const tafelGroesse = (t, s) => ({ w: t.laenge * s, h: t.breite / 100 * s });

function schraffur(ctx, x, y, w, h, abstand) {
  if (w < 0.5 || h < 0.5) return;
  ctx.fillStyle = '#f2f3f5'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#aab2bd'; ctx.lineWidth = abstand / 9;
  ctx.beginPath();
  // Linien von links unten nach rechts oben, am Rand abgeschnitten
  for (let c = abstand; c < w + h; c += abstand) {
    const x0 = Math.max(0, c - h), x1 = Math.min(w, c);
    ctx.moveTo(x + x0, y + c - x0); ctx.lineTo(x + x1, y + c - x1);
  }
  ctx.stroke();
}

/** Tafel t mit der linken oberen Ecke bei (x, y) zeichnen; s = Einheiten je Meter, schrift = Schriftgröße */
export function tafelZeichnen(ctx, t, x, y, s, schrift) {
  const { w, h } = tafelGroesse(t, s), rand = schrift * 0.45;
  ctx.save();
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; ctx.textBaseline = 'middle';
  const text = (inhalt, tx, ty, g, fett, wo) => { ctx.font = `${fett ? 'bold ' : ''}${g}px sans-serif`; ctx.fillStyle = '#111111'; ctx.textAlign = wo; ctx.fillText(inhalt, tx, ty); };
  const breit = (inhalt, g, fett) => { ctx.font = `${fett ? 'bold ' : ''}${g}px sans-serif`; return ctx.measureText(inhalt).width; };
  const teil = (p, px, py, pw, ph) => {
    ctx.fillStyle = farbe(p.pos); ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#1f3a5f'; ctx.lineWidth = schrift / 14; ctx.strokeRect(px, py, pw, ph);
    const name = `Pos. ${p.pos}`, mass = `${breiteText(p.z)} × ${laengeMm(p.laenge)}`, my = py + ph / 2;
    const g = Math.min(schrift, ph * 0.86);
    if (g >= schrift * 0.4 && breit(name, g, true) + breit(mass, g) + 3.5 * rand <= pw) {
      text(name, px + rand, my, g, true, 'left'); text(mass, px + pw - rand, my, g, false, 'right');
      return;
    }
    // schmal: zwei Zeilen, notfalls kleiner; sonst nur die Nummer
    const k = Math.min(schrift * 0.85, ph * 0.42, schrift * 0.85 * (pw - rand) / Math.max(breit(name, schrift * 0.85, true), breit(mass, schrift * 0.85)));
    if (k >= schrift * 0.5) { text(name, px + pw / 2, my - k * 0.58, k, true, 'center'); text(mass, px + pw / 2, my + k * 0.58, k, false, 'center'); return; }
    const nur = Math.min(g, schrift * (pw - rand / 2) / Math.max(1, breit(String(p.pos), schrift, true)));
    if (nur >= schrift * 0.35) text(String(p.pos), px + pw / 2, my, nur, true, 'center');
  };
  const abstand = schrift * 0.62;
  let py = y;
  for (const b of t.bahnen) {
    const bh = b.z / 100 * s;
    let px = x;
    for (const p of b.teile) for (let i = 0; i < p.n; i++) {
      const pw = p.laenge * s, ph = p.z / 100 * s;
      if (bh - ph > 0.5) schraffur(ctx, px, py + ph, pw, bh - ph, abstand);
      teil(p, px, py, pw, ph);
      px += pw;
    }
    schraffur(ctx, px, py, x + w - px, bh, abstand);
    py += bh;
  }
  const rest = y + h - py;
  schraffur(ctx, x, py, w, rest, abstand);
  const rt = `Rest ${breiteText(t.rest)} cm`, rg = schrift * 0.85;
  if (rest > rg * 1.25 && breit(rt, rg) + 2 * rand < w) {
    const rb = breit(rt, rg) + rand;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + (w - rb) / 2, py + rest / 2 - rg * 0.6, rb, rg * 1.2);
    text(rt, x + w / 2, py + rest / 2, rg, false, 'center');
  }
  ctx.strokeStyle = '#111111'; ctx.lineWidth = schrift / 7; ctx.strokeRect(x, y, w, h);
  ctx.restore();
}
