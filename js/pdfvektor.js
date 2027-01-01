// PDF mit echten Linien und echter Schrift (Vektor) statt eines Bildes je Seite.
// Vorteil: beliebig scharf beim Zoomen und Drucken, Text ist suchbar, die Datei ist klein.
// Ohne fremde Bibliothek, damit die App offline läuft.
//
// PdfKontext versteht dieselben Zeichenbefehle wie der Canvas-Kontext, soweit der Editor
// sie nutzt (Linien, Bögen, Text, Bilder, Verschieben, Drehen). Der Editor zeichnet eine Seite
// also einmal auf den Bildschirm und mit denselben Befehlen ins PDF.
// Schrift: Helvetica (in jedem PDF-Betrachter vorhanden). Fotos bleiben Bilder (JPEG).

const B = 841.89, H = 595.28; // A4 quer in Punkt

// Zeichenbreiten Helvetica und Helvetica-Bold (Tausendstel der Schriftgröße), Zeichen 32 bis 126
const BREITE = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015,
  667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333,
  556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const BREITE_FETT = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975,
  722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333,
  556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
// Umlaute und Sonderzeichen: Breite des Grundbuchstabens
const GRUND = { 'Ä': 'A', 'Ö': 'O', 'Ü': 'U', 'ä': 'a', 'ö': 'o', 'ü': 'u', 'é': 'e', 'è': 'e', 'á': 'a', 'à': 'a', 'É': 'E', '–': '0', '×': '+', '±': '+', '·': '.', '€': '0', '§': '0', 'µ': 'u' };
const FEST = { 'ß': [611, 611], '°': [400, 400], '²': [333, 333], '³': [333, 333], '…': [1000, 1000], '—': [1000, 1000], '½': [834, 834], '¼': [834, 834], ' ': [278, 278] };
// Zeichen außerhalb Latin-1, die WinAnsi kennt
const WINANSI = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97 };

function zeichenBreite(z, fett) {
  if (FEST[z]) return FEST[z][fett ? 1 : 0];
  const c = (GRUND[z] || z).charCodeAt(0);
  if (c >= 32 && c <= 126) return (fett ? BREITE_FETT : BREITE)[c - 32];
  return 556;
}

function textHex(t) {
  let h = '';
  for (const z of String(t)) {
    let c = WINANSI[z] ?? z.codePointAt(0);
    if (c > 255 || c < 32) c = 63; // unbekannt: Fragezeichen
    h += c.toString(16).padStart(2, '0');
  }
  return '<' + h + '>';
}

function farbe(f) {
  let m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(f || '');
  if (m) return m.slice(1).map(x => parseInt(x, 16) / 255);
  m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(f || '');
  if (m) return m.slice(1).map(x => parseInt(x + x, 16) / 255);
  m = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(f || '');
  if (m) return m.slice(1).map(x => +x / 255);
  return [0, 0, 0];
}

const z = (n) => { const t = (Math.round(n * 100) / 100).toFixed(2); return t.replace(/\.?0+$/, '') || '0'; };
const zf = (n) => (Math.round(n * 1000) / 1000).toString();

export class PdfKontext {
  constructor(bildNr, hoehe = H) {
    this._bildNr = bildNr; // (img) => Name des Bildes im PDF, z. B. "Im3"
    this.ops = [];
    this._stapel = [];
    this._pfad = [];
    this._punkt = null;
    this.fillStyle = '#000000'; this.strokeStyle = '#000000';
    this.lineWidth = 1; this.lineCap = 'butt'; this.lineJoin = 'miter';
    this.font = '10px sans-serif'; this.textAlign = 'left'; this.textBaseline = 'alphabetic';
    this.globalAlpha = 1; this._strich = [];
    // Blatteinheiten (0,1 mm, y nach unten) auf die PDF-Seite (Punkt, y nach oben)
    const s = B / 2970;
    this.ops.push(`${zf(s)} 0 0 ${zf(-s)} 0 ${z(hoehe)} cm`);
  }

  // ----- Zustand -----
  save() {
    this._stapel.push({ fillStyle: this.fillStyle, strokeStyle: this.strokeStyle, lineWidth: this.lineWidth, lineCap: this.lineCap, lineJoin: this.lineJoin, font: this.font, textAlign: this.textAlign, textBaseline: this.textBaseline, globalAlpha: this.globalAlpha, _strich: this._strich });
    this.ops.push('q');
  }
  restore() {
    const s = this._stapel.pop();
    if (!s) return;
    Object.assign(this, s);
    this.ops.push('Q');
  }
  translate(x, y) { this.ops.push(`1 0 0 1 ${z(x)} ${z(y)} cm`); }
  rotate(w) { const c = Math.cos(w), s = Math.sin(w); this.ops.push(`${zf(c)} ${zf(s)} ${zf(-s)} ${zf(c)} 0 0 cm`); }
  scale(x, y) { this.ops.push(`${zf(x)} 0 0 ${zf(y)} 0 0 cm`); }
  setLineDash(d) { this._strich = d || []; }

  // ----- Pfad -----
  beginPath() { this._pfad = []; this._punkt = null; }
  moveTo(x, y) { this._pfad.push(`${z(x)} ${z(y)} m`); this._punkt = [x, y]; }
  lineTo(x, y) { if (!this._punkt) return this.moveTo(x, y); this._pfad.push(`${z(x)} ${z(y)} l`); this._punkt = [x, y]; }
  closePath() { this._pfad.push('h'); }
  rect(x, y, w, h) { this._pfad.push(`${z(x)} ${z(y)} ${z(w)} ${z(h)} re`); this._punkt = [x, y]; }
  bezierCurveTo(a, b, c, d, x, y) { this._pfad.push(`${z(a)} ${z(b)} ${z(c)} ${z(d)} ${z(x)} ${z(y)} c`); this._punkt = [x, y]; }
  quadraticCurveTo(cx, cy, x, y) {
    const [px, py] = this._punkt || [cx, cy];
    this.bezierCurveTo(px + 2 / 3 * (cx - px), py + 2 / 3 * (cy - py), x + 2 / 3 * (cx - x), y + 2 / 3 * (cy - y), x, y);
  }
  arc(cx, cy, r, a0, a1, gegen = false) { this.ellipse(cx, cy, r, r, 0, a0, a1, gegen); }
  ellipse(cx, cy, rx, ry, dreh, a0, a1, gegen = false) {
    let lauf = a1 - a0;
    const voll = Math.PI * 2;
    if (!gegen) { if (lauf >= voll) lauf = voll; else { lauf %= voll; if (lauf < 0) lauf += voll; } }
    else { if (lauf <= -voll) lauf = -voll; else { lauf %= voll; if (lauf > 0) lauf -= voll; } }
    const cd = Math.cos(dreh), sd = Math.sin(dreh);
    const pt = (w) => { const x = rx * Math.cos(w), y = ry * Math.sin(w); return [cx + x * cd - y * sd, cy + x * sd + y * cd]; };
    const abl = (w) => { const x = -rx * Math.sin(w), y = ry * Math.cos(w); return [x * cd - y * sd, x * sd + y * cd]; };
    const start = pt(a0);
    if (this._punkt) this.lineTo(start[0], start[1]); else this.moveTo(start[0], start[1]);
    const n = Math.max(1, Math.ceil(Math.abs(lauf) / (Math.PI / 2)));
    const d = lauf / n, k = 4 / 3 * Math.tan(d / 4);
    for (let i = 0; i < n; i++) {
      const w0 = a0 + i * d, w1 = w0 + d;
      const p0 = pt(w0), p1 = pt(w1), t0 = abl(w0), t1 = abl(w1);
      this.bezierCurveTo(p0[0] + k * t0[0], p0[1] + k * t0[1], p1[0] - k * t1[0], p1[1] - k * t1[1], p1[0], p1[1]);
    }
  }

  _strichZustand() {
    const [r, g, b] = farbe(this.strokeStyle);
    const kappe = { butt: 0, round: 1, square: 2 }[this.lineCap] ?? 0;
    const ecke = { miter: 0, round: 1, bevel: 2 }[this.lineJoin] ?? 0;
    return `${zf(r)} ${zf(g)} ${zf(b)} RG ${z(this.lineWidth)} w ${kappe} J ${ecke} j [${this._strich.map(z).join(' ')}] 0 d`;
  }
  _fuellZustand() { const [r, g, b] = farbe(this.fillStyle); return `${zf(r)} ${zf(g)} ${zf(b)} rg`; }

  stroke() { if (this._pfad.length) this.ops.push(this._strichZustand(), ...this._pfad, 'S'); }
  fill() { if (this._pfad.length) this.ops.push(this._fuellZustand(), ...this._pfad, 'f'); }
  fillRect(x, y, w, h) { this.ops.push(this._fuellZustand(), `${z(x)} ${z(y)} ${z(w)} ${z(h)} re f`); }
  strokeRect(x, y, w, h) { this.ops.push(this._strichZustand(), `${z(x)} ${z(y)} ${z(w)} ${z(h)} re S`); }

  // ----- Text -----
  _schrift() {
    const m = /(\d+(?:\.\d+)?)px/.exec(this.font);
    const fett = /\bbold\b/.test(this.font), schraeg = /\bitalic\b/.test(this.font);
    return { groesse: m ? +m[1] : 10, fett, name: fett ? 'F2' : schraeg ? 'F3' : 'F1' };
  }
  measureText(t) {
    const s = this._schrift();
    let w = 0;
    for (const c of String(t)) w += zeichenBreite(c, s.fett);
    return { width: w * s.groesse / 1000 };
  }
  /** v87: Umriss einer Zahl, damit sie über Linien lesbar bleibt */
  strokeText(t, x, y) { this.fillText(t, x, y, true); }
  fillText(t, x, y, umriss = false) {
    t = String(t);
    if (!t) return;
    const s = this._schrift();
    const w = this.measureText(t).width;
    if (this.textAlign === 'center') x -= w / 2;
    else if (this.textAlign === 'right' || this.textAlign === 'end') x -= w;
    // Grundlinie: Oberkante, Mitte und Unterkante des Schriftkegels wie im Browser (Werte von Arial/Helvetica)
    const oben = 0.905, unten = 0.212;
    if (this.textBaseline === 'top' || this.textBaseline === 'hanging') y += oben * s.groesse;
    else if (this.textBaseline === 'middle') y += (oben - unten) / 2 * s.groesse;
    else if (this.textBaseline === 'bottom' || this.textBaseline === 'ideographic') y -= unten * s.groesse;
    this.ops.push(`BT /${s.name} ${z(s.groesse)} Tf ${umriss ? this._strichZustand() + ' 1 Tr' : this._fuellZustand()} 1 0 0 -1 ${z(x)} ${z(y)} Tm ${textHex(t)} Tj${umriss ? ' 0 Tr' : ''} ET`);
  }

  // ----- Bild -----
  drawImage(img, x, y, w, h) {
    const name = this._bildNr(img);
    if (!name) return;
    this.ops.push(`q ${z(w)} 0 0 ${z(-h)} ${z(x)} ${z(y + h)} cm /${name} Do Q`);
  }
}

function bytesAusDatenUrl(url) {
  const bin = atob(url.split(',')[1]);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function packen(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const strom = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    return new Uint8Array(await new Response(strom).arrayBuffer());
  } catch { return null; }
}

function titelHex(t) {
  let h = 'FEFF';
  for (const c of String(t || '')) { const n = c.codePointAt(0); if (n <= 0xffff) h += n.toString(16).padStart(4, '0'); }
  return '<' + h + '>';
}

/**
 * @param {number} anzahl Seitenzahl
 * @param {(ctx: PdfKontext, seite: number) => void} zeichne zeichnet eine Seite in Blatteinheiten (2970 x 2100)
 * @param {object} info {titel, autor, blatt: [Breite, Höhe] in mm (ohne Angabe A4 quer)}
 * @returns {Promise<Blob>} application/pdf
 */
export async function pdfVektor(anzahl, zeichne, info = {}) {
  const [breit, hoch] = info.blatt ? info.blatt.map(x => Math.round(x * 72 / 25.4 * 100) / 100) : [B, H];
  // Bilder: jedes nur einmal im PDF, als JPEG, lange Seite höchstens 2000 Pixel
  const bilder = new Map();
  const bildNr = (img) => {
    if (!img || !(img.naturalWidth || img.width)) return null;
    let b = bilder.get(img);
    if (!b) {
      const bw = img.naturalWidth || img.width, bh = img.naturalHeight || img.height;
      const f = Math.min(1, 2000 / Math.max(bw, bh));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bw * f)); c.height = Math.max(1, Math.round(bh * f));
      const k = c.getContext('2d');
      k.fillStyle = '#ffffff'; k.fillRect(0, 0, c.width, c.height); // durchsichtige Stellen werden weiß
      k.drawImage(img, 0, 0, c.width, c.height);
      b = { name: 'Im' + (bilder.size + 1), w: c.width, h: c.height, jpg: bytesAusDatenUrl(c.toDataURL('image/jpeg', 0.88)) };
      bilder.set(img, b);
    }
    return b.name;
  };

  const enc = new TextEncoder();
  // Notizen (Infos hinter dem i-Knopf): Textanmerkung, im Betrachter antippbar, wird nicht gedruckt (kein Print-Flag).
  // Lage in Blatteinheiten (2970 x 2100) wie der Editor zeichnet.
  const notizenAuf = (seite) => {
    const n = (info.notizen || []).filter(x => x.seite === seite && x.text);
    if (!n.length) return '';
    const fx = B / 2970, fy = H / 2100, f = (v) => v.toFixed(2);
    return ' /Annots [' + n.map(x => `<< /Type /Annot /Subtype /Text /Rect [${f((x.x - x.r) * fx)} ${f(H - (x.y + x.r) * fy)} ${f((x.x + x.r) * fx)} ${f(H - (x.y - x.r) * fy)}] /Contents ${titelHex(x.text)} /T ${titelHex('Infos')} /Name /Comment /Open false >>`).join(' ') + ']';
  };
  const inhalte = [];
  for (let i = 0; i < anzahl; i++) {
    const ctx = new PdfKontext(bildNr, hoch);
    zeichne(ctx, i);
    while (ctx._stapel.length) ctx.restore();
    const roh = enc.encode(ctx.ops.join('\n'));
    const gepackt = await packen(roh);
    inhalte.push(gepackt ? { bytes: gepackt, filter: ' /Filter /FlateDecode' } : { bytes: roh, filter: '' });
  }

  const teile = [], offsets = [];
  let laenge = 0;
  const schreib = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; teile.push(b); laenge += b.length; };
  const obj = (n, kopf, strom) => {
    offsets[n] = laenge;
    schreib(`${n} 0 obj\n${kopf}\n`);
    if (strom) { schreib('stream\n'); schreib(strom); schreib('\nendstream\n'); }
    schreib('endobj\n');
  };

  // Objekte: 1 Katalog, 2 Seitenbaum, 3 Info, 4 bis 6 Schriften, dann Bilder, dann je Seite: Seite, Inhalt
  const bildListe = [...bilder.values()];
  const ersteBildNr = 7, ersteSeitenNr = ersteBildNr + bildListe.length;
  const seitenNr = (i) => ersteSeitenNr + i * 2;
  schreib('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${inhalte.map((_, i) => `${seitenNr(i)} 0 R`).join(' ')}] /Count ${anzahl} >>`);
  obj(3, `<< /Title ${titelHex(info.titel)} /Author ${titelHex(info.autor)} /Creator (Aufmass-App Zolynski) >>`);
  ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique'].forEach((name, i) => obj(4 + i, `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`));
  bildListe.forEach((b, i) => obj(ersteBildNr + i, `<< /Type /XObject /Subtype /Image /Width ${b.w} /Height ${b.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${b.jpg.length} >>`, b.jpg));
  const xobj = bildListe.length ? ` /XObject << ${bildListe.map((b, i) => `/${b.name} ${ersteBildNr + i} 0 R`).join(' ')} >>` : '';
  inhalte.forEach((inh, i) => {
    const sNr = seitenNr(i);
    obj(sNr, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${breit} ${hoch}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >>${xobj} >> /Contents ${sNr + 1} 0 R${notizenAuf(i)} >>`);
    obj(sNr + 1, `<< /Length ${inh.bytes.length}${inh.filter} >>`, inh.bytes);
  });
  const gesamt = ersteSeitenNr + anzahl * 2;
  const xref = laenge;
  let x = `xref\n0 ${gesamt}\n0000000000 65535 f \n`;
  for (let k = 1; k < gesamt; k++) x += String(offsets[k]).padStart(10, '0') + ' 00000 n \n';
  schreib(x);
  schreib(`trailer\n<< /Size ${gesamt} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(teile, { type: 'application/pdf' });
}
