// Kleiner PDF-Baustein: Seiten A4 quer mit je einem JPEG-Bild.
// Ohne fremde Bibliothek, damit die App offline läuft.

function datenUrlZuBytes(url) {
  const b64 = url.split(',')[1];
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * @param {HTMLCanvasElement|HTMLCanvasElement[]} canvasse Bilder der Seiten (A4 quer)
 * @param {object} info {titel, autor}
 * @returns {Blob} application/pdf
 */
export function pdfAusCanvas(canvasse, info = {}) {
  const seiten = (Array.isArray(canvasse) ? canvasse : [canvasse]).map(c => ({ c, jpg: datenUrlZuBytes(c.toDataURL('image/jpeg', 0.9)) }));
  const B = 841.89, H = 595.28; // A4 quer in Punkt
  const enc = new TextEncoder();
  const teile = [];
  const offsets = [];
  let laenge = 0;
  const schreib = (x) => {
    const b = typeof x === 'string' ? enc.encode(x) : x;
    teile.push(b); laenge += b.length;
  };
  const pdfText = (t) => '(' + String(t || '').replace(/[\\()]/g, '\\$&').replace(/[^\x20-\x7e]/g, c => {
    const m = { 'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'Ä': 'Ae', 'Ö': 'Oe', 'Ü': 'Ue', 'ß': 'ss' };
    return m[c] || '?';
  }) + ')';
  const obj = (n, inhalt) => { offsets[n] = laenge; schreib(`${n} 0 obj\n`); schreib(inhalt); schreib('\nendobj\n'); };

  // Objekte: 1 Katalog, 2 Seitenbaum, 3 Info, je Seite: Seite, Bild, Inhalt
  const n = seiten.length;
  const seitenNr = (i) => 4 + i * 3;
  schreib('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${seiten.map((_, i) => `${seitenNr(i)} 0 R`).join(' ')}] /Count ${n} >>`);
  obj(3, `<< /Title ${pdfText(info.titel)} /Author ${pdfText(info.autor)} /Creator (Aufmass-App Zolynski) >>`);
  seiten.forEach(({ c, jpg }, i) => {
    const sNr = seitenNr(i), bNr = sNr + 1, iNr = sNr + 2;
    obj(sNr, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${B} ${H}] /Resources << /XObject << /Im1 ${bNr} 0 R >> >> /Contents ${iNr} 0 R >>`);
    offsets[bNr] = laenge;
    schreib(`${bNr} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
    schreib(jpg);
    schreib('\nendstream\nendobj\n');
    const inhalt = `q ${B} 0 0 ${H} 0 0 cm /Im1 Do Q`;
    obj(iNr, `<< /Length ${inhalt.length} >>\nstream\n${inhalt}\nendstream`);
  });
  const anzahl = 4 + n * 3;
  const xref = laenge;
  let x = `xref\n0 ${anzahl}\n0000000000 65535 f \n`;
  for (let k = 1; k < anzahl; k++) x += String(offsets[k]).padStart(10, '0') + ' 00000 n \n';
  schreib(x);
  schreib(`trailer\n<< /Size ${anzahl} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(teile, { type: 'application/pdf' });
}
