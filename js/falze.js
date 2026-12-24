// Vorlagen "Falze" (v79, Stefan 24.12.2026): Zuschnitt der Scharenden am Doppelstehfalz, Oberfalz und Unterfalz nebeneinander.
// Eigene Zeichnung aus Maßen. Die vorausgefüllten Maße stehen in der KME-Broschüre "TECU Falzschablonen", jedes ist änderbar.
// Alle Maße in mm, x nach rechts, y zum Bauteil (Wand, First) hin nach oben. Liefert dieselben Elemente wie kaminkeil.js.
//
// Quetschfalte an einer Aufkantung (Wand senkrecht, Dach fällt von ihr weg): Zwischen Dach und Wand bleiben am Falz 90° + Neigung,
// flach sind es 180°. Das übrige Blech, 90° - Neigung, liegt doppelt. Erste Faltlinie bei 90° + Neigung ab der Dachfläche,
// die zweite halbiert den Rest bis zur Wand.

const GRAD = Math.PI / 180;
const zahl = (w, stellen = 1) => w.toFixed(stellen).replace('.', ',').replace(/,0+$/, '');

// [Schlüssel, Bezeichnung, Einheit, null erlaubt]
const FALZMASSE = [['falz', 'Falzhöhe', 'mm'], ['um1', 'Oberfalz, erster Umschlag', 'mm'], ['um2', 'Oberfalz, zweiter Umschlag', 'mm'], ['unter', 'Unterfalz, Umschlag', 'mm']];
const NEIGUNG = ['neigung', 'Dachneigung', '°', true];
export const FALZE = {
  traufe: { name: 'Schwäbische Traufe', felder: [...FALZMASSE, ['traufe', 'Traufumschlag und Radius', 'mm']], standard: { falz: 25, um1: 11, um2: 9, unter: 10, traufe: 25 } },
  wand: { name: 'Wandanschluss Bündnerfalz', felder: [NEIGUNG, ...FALZMASSE, ['auf', 'Aufkantung an der Wand', 'mm'], ['loch', 'Lochdurchmesser am Einschnitt', 'mm']], standard: { falz: 25, um1: 12, um2: 8, unter: 10, auf: 150, loch: 3 } },
  vorgekantet: { name: 'Falzabschluss vorgekantet', felder: [NEIGUNG, ...FALZMASSE, ['auf', 'Aufkantung', 'mm'], ['kuerzer', 'Oberfalz kürzer als die Aufkantung', 'mm']], standard: { falz: 25, um1: 12, um2: 8, unter: 10, auf: 60, kuerzer: 15 } },
  einlaufend: { name: 'Falzabschluss einlaufend', felder: [NEIGUNG, ...FALZMASSE, ['auf', 'Aufkantung', 'mm'], ['kuerzer', 'Oberfalz kürzer als die Aufkantung', 'mm']], standard: { falz: 25, um1: 12, um2: 8, unter: 10, auf: 60, kuerzer: 15 } },
};
export const falzName = (werte) => FALZE[werte?.form]?.name || 'Falz';

/** Was noch fehlt, als Liste der Bezeichnungen (leer = vollständig). */
export function falzFehlt(w) {
  return FALZE[w.form].felder.filter(([k, , , null0]) => !Number.isFinite(w[k]) || w[k] < 0 || (w[k] === 0 && !null0)).map(([, name]) => name);
}

/** Winkel der beiden Faltlinien ab der Dachfläche, im Bogenmaß */
export const faltWinkel = (neigung) => { const g1 = (90 + neigung) * GRAD; return [g1, g1 + (90 - neigung) * GRAD / 2]; };

// Eine Scharseite: Umriss aus Schnitten, dazu Kantungen und Falten. u = Abstand von der Kantung an der Schar nach außen.
function seite(w, ober) {
  const f = w.falz, U = ober ? f + w.um1 + w.um2 : f + w.unter, knicke = ober ? [0, f, f + w.um1] : [0, f];
  const t = Math.tan((w.neigung || 0) * GRAD), t2 = Math.tan((45 + (w.neigung || 0) / 2) * GRAD); // Steigung der beiden Faltlinien
  const s = { U, schnitt: [], bogen: [], kanten: [], falten: [], R: 30, oben: 0, unten: -60 };
  const zug = (...p) => p.forEach((q, i) => { if (i && Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > 1e-6) s.schnitt.push([p[i - 1], q]); });
  const kante = (u, von, bis) => { if (bis - von > 1e-6) s.kanten.push([[u, von], [u, bis]]); };
  const falte = (steigung, u, hoch) => { const y = u * steigung; s.falten.push([[0, 0], y > hoch ? [hoch / steigung, hoch] : [u, y]]); };

  if (w.form === 'traufe') { // y = 0 ist das Scharende, bei a wird um die Traufe gekantet
    const a = w.traufe, r = 1.5, xl = -Math.sqrt(a * a - r * r);
    Object.assign(s, { R: a + 10, oben: a + 65, unten: 0 });
    zug([U, s.oben], [U, ober ? 0 : Math.min(1.8, a)], [ober ? U : f, 0], [0, 0]);
    s.bogen.push({ m: [0, a], r: a, von: Math.PI + Math.asin(r / a), bis: 1.5 * Math.PI }, { m: [xl - r, a - r], r, von: 0, bis: Math.PI });
    zug([xl - 2 * r, a - r], [xl - 2 * r - 2, 0], [-s.R, 0]);
    knicke.forEach(u => kante(u, 0, s.oben));
    s.quer = [[xl - r, a], [U, a]];
    return s;
  }
  s.quer = [[-s.R, 0], [0, 0]]; // Aufkantung quer zur Schar
  s.oben = w.auf;
  if (w.form === 'wand') {
    const r = w.loch / 2, k = ober ? f + w.um1 : f + r, schraeg = Math.min(2.2, (U - k) / 4);
    zug([U, s.unten], [U, -r - schraeg], [k, -r], [f + r, -r]); zug([f + r, r], [k, r], [U, r + schraeg], [U, s.oben]);
    s.bogen.push({ m: [f + r, 0], r, von: Math.PI / 2, bis: 1.5 * Math.PI });
    knicke.forEach(u => { if (u > f) { kante(u, s.unten, -r); kante(u, r, s.oben); } else kante(u, s.unten, s.oben); });
    falte(t, U, s.oben); falte(t2, U, s.oben);
    return s;
  }
  const h = w.auf, kopf = h - w.kuerzer;
  if (w.form === 'vorgekantet') {
    const y1 = f * t;
    if (ober) {
      const y = (u) => Math.max(y1 - (u - f) * t, -50);
      zug([-s.R, h], [0, h], [0, kopf], [f, kopf], [f, y1], [U, y(U)], [U, s.unten]);
      kante(0, s.unten, kopf); kante(f, s.unten, y1); kante(f + w.um1, s.unten, y(f + w.um1));
    } else {
      zug([-s.R, h], [f, h], [f, y1], [U, y1], [U, s.unten]);
      kante(0, s.unten, h); kante(f, s.unten, y1);
    }
    falte(t, f, ober ? kopf : h); falte(t2, f, ober ? kopf : h);
  } else {
    const aussen = (f + w.um1 + w.um2) * t; // beide Falze enden außen auf gleicher Höhe
    if (ober) {
      zug([-s.R, h], [0, h], [0, kopf], [f, kopf], [f + w.um1, aussen], [U, aussen], [U, s.unten]);
      kante(0, s.unten, kopf); kante(f, s.unten, kopf); kante(f + w.um1, s.unten, aussen);
      falte(t, U, kopf);
    } else {
      zug([-s.R, h], [f, h], [f, f * t2], [U, aussen], [U, s.unten]);
      kante(0, s.unten, h); kante(f, s.unten, f * t2);
      falte(t, U, h);
    }
    falte(t2, f, ober ? kopf : h);
  }
  return s;
}

function pruefen(w) {
  const fehlt = falzFehlt(w);
  if (fehlt.length) throw new Error('Es fehlt: ' + fehlt.join(', ') + '.');
  if (w.neigung > 60) throw new Error('Die Dachneigung muss zwischen 0 und 60° liegen.');
  if (w.form === 'traufe' && w.traufe < 5) throw new Error('Der Traufumschlag muss mindestens 5 mm haben.');
  if (w.form === 'wand' && w.loch > Math.min(w.um1, w.unter)) throw new Error('Der Lochdurchmesser ist zu groß für die Umschläge.');
  if (w.form === 'vorgekantet' || w.form === 'einlaufend') {
    const t = Math.tan(w.neigung * GRAD), t2 = Math.tan((45 + w.neigung / 2) * GRAD), einl = w.form === 'einlaufend';
    const hoch = Math.max((einl ? w.falz + w.um1 + w.um2 : w.falz) * t + w.kuerzer, einl ? w.falz * t2 : 0);
    if (w.kuerzer >= w.auf || hoch >= w.auf) throw new Error(`Die Aufkantung ist zu niedrig für diese Dachneigung: Nötig sind mehr als ${Math.ceil(hoch)} mm.`);
  }
}

/** Fertige Zeichnung beider Scharseiten: {elemente, rahmen, flaeche} in mm. flaeche = Rahmen ohne die Angaben darunter. */
export function falzvorlage(w) {
  pruefen(w);
  const el = [], H = 3.2, ab = 9, o = seite(w, true), n = seite(w, false), x2 = o.U + 14 + n.U;
  const linie = (p, q, ebene, mehr) => el.push({ typ: 'linie', ebene, punkte: [p, q], ...mehr });
  const text = (t, p, winkel = 0, ebene = 'TEXT', hoehe = H, links = false) => el.push({ typ: 'text', ebene, x: p[0], y: p[1], text: t, winkel, hoehe, ...(links ? { links } : {}) });
  const mass = (p, q, wert, d) => { // d = Versatz der Maßlinie [x, y]
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), r = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], a = Math.hypot(...d), nn = [d[0] / a, d[1] / a], p1 = [p[0] + d[0], p[1] + d[1]], q1 = [q[0] + d[0], q[1] + d[1]];
    for (const [g, g1] of [[p, p1], [q, q1]]) {
      linie([g[0] + nn[0] * 2, g[1] + nn[1] * 2], [g1[0] + nn[0] * 1.3, g1[1] + nn[1] * 1.3], 'MASSE');
      const z = [(r[0] + nn[0]) * 1.3, (r[1] + nn[1]) * 1.3]; linie([g1[0] - z[0], g1[1] - z[1]], [g1[0] + z[0], g1[1] + z[1]], 'MASSE');
    }
    linie(p1, q1, 'MASSE');
    text(zahl(wert), [(p1[0] + q1[0]) / 2 + nn[0] * H, (p1[1] + q1[1]) / 2 + nn[1] * H], Math.abs(r[1]) > 0.5 ? Math.PI / 2 : 0, 'MASSE');
  };
  for (const [s, x0, v, name] of [[o, 0, 1, 'Oberfalz'], [n, x2, -1, 'Unterfalz']]) {
    const X = ([u, y]) => [x0 + v * u, y];
    for (const [p, q] of s.schnitt) linie(X(p), X(q), 'SCHNITT');
    for (const b of s.bogen) {
      const [x, y] = X(b.m), sp = (g) => (3 * Math.PI - g) % (2 * Math.PI); // gespiegelt läuft der Bogen andersherum
      el.push({ typ: 'bogen', ebene: 'SCHNITT', x, y, r: b.r, von: v > 0 ? b.von : sp(b.bis), bis: v > 0 ? b.bis : sp(b.von) });
    }
    for (const [p, q] of s.kanten) linie(X(p), X(q), 'KANTEN');
    linie(X(s.quer[0]), X(s.quer[1]), 'KANTEN');
    for (const [p, q] of s.falten) linie(X(p), X(q), 'KANTEN', { falte: true });
    // Rand der Schablone, hier geht das Blech weiter
    const traufe = w.form === 'traufe', wand = w.form === 'wand';
    linie(X([-s.R, s.unten]), X([-s.R, s.oben]), 'HILFSLINIE');
    if (traufe || wand) linie(X([-s.R, s.oben]), X([s.U, s.oben]), 'HILFSLINIE');
    if (!traufe) linie(X([-s.R, s.unten]), X([s.U, s.unten]), 'HILFSLINIE');
    // Maße
    const stufen = v > 0 ? [0, w.falz, w.falz + w.um1, s.U] : [0, w.falz, s.U];
    stufen.slice(1).forEach((u, i) => { const [a, b] = [X([stufen[i], s.oben]), X([u, s.oben])].sort((p, q) => p[0] - q[0]); mass(a, b, u - stufen[i], [0, ab]); });
    const hoehe = (von, bis, d) => mass(X([-s.R, von]), X([-s.R, bis]), bis - von, [-v * d, 0]);
    if (traufe) hoehe(0, w.traufe, ab);
    else { hoehe(0, w.auf, ab + (w.kuerzer && v > 0 ? 7 : 0)); if (w.kuerzer && v > 0) hoehe(w.auf - w.kuerzer, w.auf, ab - 2); }
    text(name, X([-s.R / 2, traufe ? s.oben - 8 : s.unten + 14]));
    text('Schar', X([-s.R / 2, traufe ? s.oben - 13 : s.unten + 9]), 0, 'TEXT', H * 0.85);
    if (!traufe) text(wand ? 'Wand' : 'Aufkantung', X([-s.R / 2, w.auf / 2]), 0, 'TEXT', H * 0.85);
    text(traufe ? 'Traufumschlag' : `${zahl(90 - w.neigung)}° auf`, X(traufe ? [w.falz / 2, w.traufe / 2] : [-s.R / 2, 2.8]), 0, 'TEXT', H * (traufe ? 0.7 : 0.85));
  }
  const rahmenVon = () => {
    const r = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    const fasse = (x, y) => { r.minX = Math.min(r.minX, x); r.maxX = Math.max(r.maxX, x); r.minY = Math.min(r.minY, y); r.maxY = Math.max(r.maxY, y); };
    for (const e of el) {
      if (e.punkte) e.punkte.forEach(p => fasse(p[0], p[1]));
      if (e.typ === 'bogen') { fasse(e.x - e.r, e.y - e.r); fasse(e.x + e.r, Math.max(e.y, e.y + (e.r < 5 ? e.r : 0))); }
      if (e.typ === 'text') { const q = Math.abs(Math.sin(e.winkel)) > 0.5, b = e.text.length * e.hoehe * (e.links ? 0.66 : 0.36), h = e.hoehe * 0.8; fasse(e.x - (e.links ? 0 : q ? h : b), e.y - (q ? b : h)); fasse(e.x + (q ? h : b), e.y + (q ? b : h)); }
    }
    return r;
  };
  const flaeche = rahmenVon(), falten = w.form === 'traufe' ? null : faltWinkel(w.neigung).map(g => zahl(g / GRAD));
  const zeilen = [`${falzName(w)}, Zuschnitt der Scharenden. Maße in mm`,
    ...(falten ? [`Dachneigung ${zahl(w.neigung)}°. Faltlinien (blau) ${falten[0]}° und ${falten[1]}° ab der Dachfläche`] : ['Der vorstehende Viertelkreis wird abgekantet oder angereift']),
    'Schwarz = schneiden, rot = kanten, grau = Rand der Schablone. Ohne Biegekorrektur'];
  zeilen.forEach((z, i) => text(z, [flaeche.minX, flaeche.minY - 6 - i * 5.5], 0, 'TEXT', H * 0.9, true));
  return { elemente: el, rahmen: rahmenVon(), flaeche };
}

/** Blattgröße in mm für die Schablone in 1:1: A4 hoch, sonst A3 hoch, sonst so groß wie nötig */
export function schabloneBlatt(d) {
  const b = d.rahmen.maxX - d.rahmen.minX + 16, h = d.rahmen.maxY - d.rahmen.minY + 46;
  return [[210, 297], [297, 420]].find(([x, y]) => b <= x && h <= y) || [Math.ceil(b), Math.ceil(h)];
}
/** Schablone in 1:1 zeichnen, dazu das Kontrollmaß 100 mm. ctx in Zehntelmillimetern, zeichnen = verwahrungZeichnen. */
export function schabloneZeichnen(ctx, d, blatt, zeichnen) {
  const [b, h] = blatt, hoch = d.rahmen.maxY - d.rahmen.minY;
  ctx.save(); ctx.translate(b * 5, (12 + hoch / 2) * 10);
  zeichnen(ctx, d, 10, 0.4);
  ctx.restore();
  const y = (h - 18) * 10, x = b * 5 - 500;
  ctx.strokeStyle = ctx.fillStyle = '#111111'; ctx.lineWidth = 2; ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 1000, y);
  for (const g of [x, x + 1000]) { ctx.moveTo(g, y - 25); ctx.lineTo(g, y + 25); }
  ctx.stroke();
  ctx.font = '34px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Kontrollmaß 100 mm', b * 5, y - 32);
  ctx.fillText(`Maßstab 1:1, Blatt ${b === 210 ? 'A4' : b === 297 && h === 420 ? 'A3' : `${b} x ${h} mm`}. In Originalgröße (100 %) drucken, nicht an die Seite anpassen.`, b * 5, y + 55);
}
