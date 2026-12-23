// Handschriftliche Ziffern erkennen, direkt auf dem Gerät (ohne Netz, ohne Kosten).
// Kleines neuronales Netz (784-256-128-10), trainiert auf dem freien MNIST-Ziffernsatz
// (Yann LeCun, Corinna Cortes; CC BY-SA 3.0), Gewichte in ziffern.json (int8).
// Zusätzlich trainiert mit deutscher Schreibweise von 1 (Aufstrich) und 7 (mit und ohne Querstrich).

let netz = null;
let ladeVersprechen = null;

function b64ZuInt8(b64) {
  const bin = atob(b64);
  const a = new Int8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = (bin.charCodeAt(i) << 24) >> 24;
  return a;
}

export function bereit() { return !!netz; }

export function laden() {
  if (netz) return Promise.resolve(netz);
  if (!ladeVersprechen) {
    ladeVersprechen = fetch(new URL('./ziffern.json', import.meta.url))
      .then(r => { if (!r.ok) throw new Error('ziffern.json fehlt'); return r.json(); })
      .then(j => {
        netz = {};
        for (const [k, v] of Object.entries(j)) {
          const q = b64ZuInt8(v.daten);
          const f = new Float32Array(q.length);
          for (let i = 0; i < q.length; i++) f[i] = q[i] * v.skala;
          netz[k] = { w: f, form: v.form };
        }
        return netz;
      })
      .catch(e => { ladeVersprechen = null; throw e; });
  }
  return ladeVersprechen;
}

function schicht(x, { w, form }, b, relu) {
  const [ein, aus] = form;
  const y = new Float32Array(aus);
  for (let j = 0; j < aus; j++) y[j] = b.w[j];
  for (let i = 0; i < ein; i++) {
    const xi = x[i];
    if (!xi) continue;
    const off = i * aus;
    for (let j = 0; j < aus; j++) y[j] += xi * w[off + j];
  }
  if (relu) for (let j = 0; j < aus; j++) if (y[j] < 0) y[j] = 0;
  return y;
}

function rahmen(striche) {
  const r = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const s of striche) for (const q of s.punkte) {
    r.minX = Math.min(r.minX, q[0]); r.maxX = Math.max(r.maxX, q[0]);
    r.minY = Math.min(r.minY, q[1]); r.maxY = Math.max(r.maxY, q[1]);
  }
  return r;
}

// Striche einer Ziffer als 28x28-Bild wie MNIST: in 20x20 einpassen, Schwerpunkt in die Mitte
function bildAus(striche) {
  const r = rahmen(striche);
  const w = Math.max(r.maxX - r.minX, 1), h = Math.max(r.maxY - r.minY, 1);
  const G = 112, box = 80; // 4-fach gerechnet, dann verkleinert
  const f = box / Math.max(w, h);
  const c = document.createElement('canvas'); c.width = c.height = G;
  const ctx = c.getContext('2d');
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.lineWidth = 9;
  const ox = (G - w * f) / 2 - r.minX * f, oy = (G - h * f) / 2 - r.minY * f;
  for (const s of striche) {
    ctx.beginPath();
    s.punkte.forEach((q, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, q[0] * f + ox, q[1] * f + oy));
    if (s.punkte.length === 1) ctx.lineTo(s.punkte[0][0] * f + ox + 0.5, s.punkte[0][1] * f + oy);
    ctx.stroke();
  }
  const k = document.createElement('canvas'); k.width = k.height = 28;
  const kc = k.getContext('2d');
  kc.imageSmoothingEnabled = true; kc.imageSmoothingQuality = 'high';
  kc.drawImage(c, 0, 0, 28, 28);
  let d = kc.getImageData(0, 0, 28, 28).data;
  // Schwerpunkt
  let sx = 0, sy = 0, sm = 0;
  for (let i = 0; i < 784; i++) { const a = d[i * 4 + 3] / 255; sx += (i % 28) * a; sy += Math.floor(i / 28) * a; sm += a; }
  const dx = sm ? Math.round(13.5 - sx / sm) : 0, dy = sm ? Math.round(13.5 - sy / sm) : 0;
  const x = new Float32Array(784);
  for (let yy = 0; yy < 28; yy++) for (let xx = 0; xx < 28; xx++) {
    const qx = xx - dx, qy = yy - dy;
    if (qx >= 0 && qx < 28 && qy >= 0 && qy < 28) x[yy * 28 + xx] = d[(qy * 28 + qx) * 4 + 3] / 255;
  }
  return x;
}

// Wahrscheinlichkeiten 0 bis 9 aus dem Netz
function netzLesen(striche) {
  const x = bildAus(striche);
  const h1 = schicht(x, netz.W1, netz.b1, true);
  const h2 = schicht(h1, netz.W2, netz.b2, true);
  const z = schicht(h2, netz.W3, netz.b3, false);
  const m = Math.max(...z);
  const e = Array.from(z, v => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map(v => v / s);
}
const groesste = (w) => w.reduce((b, v, i) => (v > w[b] ? i : b), 0);

export function zifferErkennen(striche) {
  if (!netz) return null;
  let e = netzLesen(striche), best = groesste(e);
  // v75 (Stefan, 22.12.2026): Unsicher gelesen (schräge oder weit geschwungene Schrift): dieselbe Ziffer in vier
  // Schräglagen lesen und mitteln
  if (e[best] < 0.8) {
    const lagen = [-0.15, 0.15, 0.3].map(k => netzLesen(striche.map(st => ({ punkte: st.punkte.map(q => [q[0] + k * q[1], q[1]]) }))));
    e = e.map((v, i) => (v + lagen.reduce((a, l) => a + l[i], 0)) / 4);
    best = groesste(e);
    if (best !== 2 && e[2] >= 0.15 && istZweiForm(striche)) best = 2;
    if (best === 2 && istZweiForm(striche)) return { ziffer: 2, p: Math.max(e[2], 0.75) };
  }
  if (best === 3 && istFuenfForm(striche)) return { ziffer: 5, p: 0.8 };
  // 1 und 7 nach der Form trennen (deutsche 1 mit Aufstrich, 7 mit Dach)
  if (best === 1 || best === 7) {
    const f = einsOderSieben(striche);
    if (f != null && f !== best) return { ziffer: f, p: Math.max(e[f], 0.6) };
  }
  return { ziffer: best, p: e[best] };
}

// v75: 2 in einem Zug mit weitem Bogen unten: beginnt oben links, läuft nach rechts, schräg nach unten links
// und endet rechts, ohne wieder nach oben zu schließen.
function istZweiForm(striche) {
  if (striche.length !== 1) return false;
  const p = striche[0].punkte, r = rahmen(striche), W = r.maxX - r.minX, H = r.maxY - r.minY;
  if (p.length < 5 || W < 0.3 * H || W > 1.3 * H) return false;
  const a = p[0], z = p[p.length - 1];
  if (a[1] > r.minY + 0.35 * H || z[1] < r.minY + 0.45 * H || z[0] < r.minX + 0.6 * W) return false;
  let re = 0; // rechtester Punkt im oberen Drittel, solange der Strich noch oben ist
  for (let i = 0; i < p.length && p[i][1] < r.minY + 0.4 * H; i++) if (p[i][0] > p[re][0]) re = i;
  if (p[re][0] - a[0] < 0.35 * W) return false;
  let li = re; // danach der linkeste Punkt: er muss unten liegen
  for (let i = re; i < p.length; i++) if (p[i][0] < p[li][0]) li = i;
  return p[li][1] > r.minY + 0.6 * H && p[re][0] - p[li][0] > 0.4 * W && z[0] - p[li][0] > 0.4 * W;
}

// v75: 5 in einem Zug (Dach zuerst von rechts nach links, dann nach unten). Das Netz liest sie sonst als 3.
// Bei einer 3 läuft der Anfang dagegen nach rechts.
function istFuenfForm(striche) {
  if (striche.length !== 1) return false;
  const p = striche[0].punkte, r = rahmen(striche), W = r.maxX - r.minX, H = r.maxY - r.minY;
  if (p.length < 5 || p[0][1] > r.minY + 0.15 * H || p[p.length - 1][1] < r.minY + 0.6 * H) return false;
  let links = p[0][0], rechts = p[0][0];
  for (let i = 0; i < p.length && p[i][1] < r.minY + 0.12 * H; i++) { links = Math.min(links, p[i][0]); rechts = Math.max(rechts, p[i][0]); }
  return p[0][0] - links > 0.2 * W && rechts - p[0][0] < 0.1 * W;
}

// Hauptstrich (größte Höhe): geht er oben ein Stück waagrecht nach rechts (Dach) und dann
// schräg nach unten links, ist es eine 7. Geht er vom höchsten Punkt gleich nach unten, eine 1.
export function einsOderSieben(striche) {
  const r = rahmen(striche);
  const H = r.maxY - r.minY;
  if (H <= 0) return null;
  let haupt = null, hh = -1;
  for (const st of striche) { const q = rahmen([st]); if (q.maxY - q.minY > hh) { hh = q.maxY - q.minY; haupt = st.punkte; } }
  if (!haupt || haupt.length < 2 || hh < 0.6 * H) return null;
  // Strich von oben nach unten lesen
  const p = haupt[0][1] <= haupt[haupt.length - 1][1] ? haupt : [...haupt].reverse();
  let t = 0;
  for (let i = 1; i < p.length; i++) if (p[i][1] < p[t][1]) t = i;
  const top = p[t], ende = p[p.length - 1];
  if (ende[1] - top[1] < 0.7 * H) return null;
  let dachX = top[0];
  for (let i = t; i < p.length; i++) { if (p[i][1] > top[1] + 0.25 * H) break; dachX = Math.max(dachX, p[i][0]); }
  const dach = dachX - top[0];
  if (dach > 0.3 * H && ende[0] < dachX - 0.1 * H) return 7;
  if (dach < 0.15 * H) return 1;
  return null;
}

// Striche einer Zahl in Ziffern aufteilen (überlappende x-Bereiche gehören zusammen)
export function inZiffernTeilen(striche) {
  const mit = striche.map(s => ({ s, r: rahmen([s]) })).sort((a, b) => a.r.minX - b.r.minX);
  const gruppen = [];
  for (const m of mit) {
    const g = gruppen[gruppen.length - 1];
    if (g) {
      const ueber = Math.min(g.r.maxX, m.r.maxX) - Math.max(g.r.minX, m.r.minX);
      const kleiner = Math.min(g.r.maxX - g.r.minX, m.r.maxX - m.r.minX);
      // v75: zwei hohe Striche sind eher zwei Ziffern, deren Bögen untereinander greifen (15): erst ab 45 % Überdeckung eine Ziffer
      const hoch = Math.min(g.r.maxY - g.r.minY, m.r.maxY - m.r.minY) > 0.5 * (Math.max(g.r.maxY, m.r.maxY) - Math.min(g.r.minY, m.r.minY));
      if (ueber > (hoch ? 0.45 : 0.3) * kleiner || (ueber > 0 && kleiner < 0.15 * (g.r.maxY - g.r.minY + m.r.maxY - m.r.minY))) {
        g.striche.push(m.s);
        g.r = { minX: Math.min(g.r.minX, m.r.minX), maxX: Math.max(g.r.maxX, m.r.maxX), minY: Math.min(g.r.minY, m.r.minY), maxY: Math.max(g.r.maxY, m.r.maxY) };
        continue;
      }
    }
    gruppen.push({ striche: [m.s], r: { ...m.r } });
  }
  return gruppen;
}

// v75 (Stefan, 22.12.2026): langes Komma: schmaler Strich zwischen zwei Ziffern, der erst unterhalb ihres oberen Drittels
// beginnt, bis zur Grundlinie oder darunter reicht und höchstens 60 % so hoch ist wie die Zahl.
function langesKomma(s, r, striche, ganz) {
  const H = ganz.maxY - ganz.minY, w = r.maxX - r.minX, h = r.maxY - r.minY;
  if (striche.length < 3 || h > 0.6 * H || w > 0.35 * H || w > 0.8 * h || r.minY < ganz.minY + 0.33 * H) return false;
  let links = false, rechts = false, grund = -Infinity;
  for (const x of striche) {
    if (x === s) continue;
    const q = rahmen([x]);
    if (Math.min(q.maxX, r.maxX) - Math.max(q.minX, r.minX) > 0.25 * w) return false; // gehört zu einer Ziffer (z. B. zur 4)
    if (q.maxY - q.minY < 0.6 * H) continue;
    grund = Math.max(grund, q.maxY);
    if (q.maxX < (r.minX + r.maxX) / 2) links = true; else rechts = true;
  }
  return links && rechts && r.maxY > grund - 0.1 * H;
}

// Ganze Zahl aus Strichen: { wert, sicherheit, rahmen }
export function zahlErkennen(striche) {
  if (!netz || !striche.length) return null;
  // Komma: kleiner Strich oder Punkt im unteren Teil
  const ganz = rahmen(striche);
  const H = ganz.maxY - ganz.minY || 1;
  let kommaX = null;
  const ziffernStriche = [];
  for (const s of striche) {
    const r = rahmen([s]);
    const gross = Math.max(r.maxX - r.minX, r.maxY - r.minY);
    // Komma: schmaler, kurzer Strich in der unteren Hälfte, auch wenn er kräftig geschrieben ist
    const istKomma = striche.length > 1 && kommaX == null && ((r.minY > ganz.minY + 0.5 * H
      && (gross < 0.28 * H || (r.maxY - r.minY < 0.5 * H && r.maxX - r.minX < 0.3 * H))) || langesKomma(s, r, striche, ganz));
    if (istKomma) kommaX = (r.minX + r.maxX) / 2;
    else ziffernStriche.push(s);
  }
  const teile = inZiffernTeilen(ziffernStriche);
  if (!teile.length || teile.length > 5) return null;
  let text = '', p = 1, minP = 1, kommaGesetzt = false;
  for (const t of teile) {
    if (kommaX != null && !kommaGesetzt && (t.r.minX + t.r.maxX) / 2 > kommaX && text) { text += ','; kommaGesetzt = true; }
    const e = zifferErkennen(t.striche);
    t.ziffer = String(e.ziffer);
    text += e.ziffer; p *= e.p; minP = Math.min(minP, e.p);
  }
  return { wert: parseFloat(text.replace(',', '.')), text, sicherheit: p, minP, teile, rahmen: ganz };
}

// Meter-Zeichen hinter einer Zahl: ein "m" oder nur eine kleine Wellenlinie.
// Wellig = die Höhe wechselt mindestens zweimal deutlich die Richtung; dazu breiter als hoch
// oder deutlich niedriger als die Ziffern (zHoehe), damit keine 8 oder 3 als Welle gilt.
export function istMeterZeichen(strich, zHoehe = 0) {
  const r = rahmen([strich]);
  const w = r.maxX - r.minX, h = r.maxY - r.minY;
  if (w < 12 || h < 4) return false;
  if (!(w >= 1.2 * h || (zHoehe && h <= 0.65 * zHoehe))) return false;
  if (zHoehe && (h > 1.1 * zHoehe || w > 3.5 * zHoehe)) return false;
  const schwelle = Math.max(2, 0.22 * h);
  const y0 = strich.punkte[0][1];
  let wechsel = 0, richtung = 0, extrem = y0;
  for (const q of strich.punkte) {
    const y = q[1];
    if (richtung === 0) {
      if (Math.abs(y - y0) > schwelle) { richtung = y > y0 ? 1 : -1; extrem = y; }
    } else if (richtung === 1) {
      if (y > extrem) extrem = y;
      else if (extrem - y > schwelle) { richtung = -1; wechsel++; extrem = y; }
    } else if (y < extrem) extrem = y;
    else if (y - extrem > schwelle) { richtung = 1; wechsel++; extrem = y; }
  }
  if (wechsel >= 2) return true;
  // v50: flache, schräg laufende Welle (echte Handschrift): Schräglage abziehen, dann die Wechsel zählen
  const p0 = strich.punkte[0], p1 = strich.punkte[strich.punkte.length - 1];
  if (Math.abs(p1[0] - p0[0]) < 0.6 * w || w < 1.8 * h) return false;        // läuft von links nach rechts durch, deutlich breiter als hoch
  const st = (p1[1] - p0[1]) / (p1[0] - p0[0]);
  const rest = strich.punkte.map(q => q[1] - (p0[1] + st * (q[0] - p0[0])));
  const hr = Math.max(...rest) - Math.min(...rest);
  if (hr < Math.max(5, 0.05 * w)) return false;                              // ein gerader Strich ist keine Welle
  const sw = Math.max(2, 0.3 * hr);
  let w2 = 0, ri = 0, ex = rest[0];
  for (const y of rest) {
    if (ri === 0) { if (Math.abs(y - rest[0]) > sw) { ri = y > rest[0] ? 1 : -1; ex = y; } }
    else if (ri === 1) { if (y > ex) ex = y; else if (ex - y > sw) { ri = -1; w2++; ex = y; } }
    else if (y < ex) ex = y;
    else if (y - ex > sw) { ri = 1; w2++; ex = y; }
  }
  return w2 >= 2;
}

/**
 * Grad-Zeichen (kleiner Kreis oder Punkt) rechts oben hinter einer Zahl? zahl: Rahmen der Zahl links davon.
 */
export function istGradZeichen(strich, zahl) {
  const r = rahmen([strich]);
  const w = r.maxX - r.minX, h = r.maxY - r.minY, zh = zahl.maxY - zahl.minY;
  if (zh < 20 || h > 0.6 * zh || w > 0.7 * zh) return false;       // deutlich kleiner als die Ziffern
  if (r.maxY > zahl.minY + 0.62 * zh) return false;                 // sitzt oben (ein Komma sitzt unten)
  if (r.minY < zahl.minY - 0.6 * zh) return false;
  const luecke = r.minX - zahl.maxX;
  return luecke > -0.25 * zh && luecke < 1.2 * zh;                  // direkt rechts neben der Zahl
}

export { rahmen as stricheRahmen };
