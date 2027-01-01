// Vorlage "Fensterbank" (v78, Stefan 24.12.2026): ein Blech mit Aufkantung hinten, Tropfkante mit Umschlag 135° vorn und Seiten an beiden Enden.
// Der Umschlag ist doppelt (Stefan, 24.12.2026): sein Rand ist um 180° zurückgekantet, damit keine scharfe Schnittkante bleibt.
// Die Ecken sind nicht ausgeklinkt, sondern gefaltet (Quetschfalte):
// - Vorn geht die Seite der Fläche 90° nach oben und die Seite der Tropfkante 90° nach hinten. Damit das Blech in einer Ebene liegt,
//   muss es an einer Linie um 180° umgelegt werden: (90° - Neigung) / 2 zur Seitenkante. Kein Schnitt, kein übriges Blech.
// - Hinten gehen beide Aufkantungen nach oben. Das Eckblech (90° - Neigung) liegt doppelt an der seitlichen Aufkantung an.
// Liefert die Abwicklung mit Profil als Linien und Texte in mm (y nach oben), wie kaminkeil.js. Aufs Blatt kommt bei langen
// Bänken eine gekürzte Darstellung (Bruchlinien), die DXF bekommt die Abwicklung in voller Länge.
// Zuschnitt = Summe der Außenmaße, wie in der Kantliste.

const GRAD = Math.PI / 180;
const zahl = (w, stellen = 1) => w.toFixed(stellen).replace('.', ',');
const cm = (mm) => zahl(mm / 10);

// [Schlüssel, Bezeichnung, Einheit, null erlaubt]
export const BANK_MASSE = [
  ['laenge', 'Länge', 'cm'], ['ausladung', 'Ausladung, waagrecht gemessen', 'cm'], ['tropfkante', 'Tropfkante', 'cm'], ['umschlag', 'Umschlag unten, 135° (0 = ohne)', 'cm', true], ['saum', 'Rand am Umschlag, 180° (0 = ohne)', 'cm', true],
  ['hinten', 'Aufkantung hinten', 'cm'], ['seite', 'Aufkantung seitlich (0 = ohne)', 'cm', true], ['neigung', 'Neigung', '°', true],
];

// Übliche Maße bei uns, im Fenster vorausgefüllt (Stefan, 24.12.2026)
export const BANK_STANDARD = { tropfkante: 5, umschlag: 1.5, saum: 1, hinten: 2.5, seite: 5, neigung: 5 };

/** Was noch fehlt, als Liste der Bezeichnungen (leer = vollständig). */
export function bankFehlt(w) {
  return BANK_MASSE.filter(([k, , , null0]) => !Number.isFinite(w[k]) || w[k] < 0 || (w[k] === 0 && !null0)).map(([, name]) => name.split(',')[0].replace(' (0 = ohne)', ''));
}

/** Maße in mm und Winkel. Wirft einen Fehler mit Klartext, wenn es die Form nicht gibt. */
export function bankMasse(w) {
  const fehlt = bankFehlt(w);
  if (fehlt.length) throw new Error('Es fehlt: ' + fehlt.join(', ') + '.');
  if (w.neigung > 30) throw new Error('Die Neigung muss zwischen 0 und 30° liegen.');
  const L = w.laenge * 10, a = w.ausladung * 10, t = w.tropfkante * 10, um = w.umschlag * 10, sm = um > 0 ? w.saum * 10 : 0, ha = w.hinten * 10, sa = w.seite * 10, n = w.neigung * GRAD;
  const s = a / Math.cos(n), falte = (Math.PI / 2 - n) / 2; // falte: Winkel der Faltlinie vorn zur Seitenkante
  if (sa > 0 && sa / Math.tan(falte) > s) throw new Error(`Die seitliche Aufkantung ist zu hoch für diese Ausladung: Die Falte vorn braucht ${cm(sa / Math.tan(falte))} cm.`);
  if (sm > um) throw new Error('Der Rand am Umschlag darf nicht länger sein als der Umschlag.');
  // Blechfläche in der Neigung; hintere Aufkantung und Tropfkante stehen senkrecht
  return { L, a, t, um, sm, ha, sa, n, s, falte, kante: 90 - w.neigung, zuschnitt: ha + s + t + um + sm, gesamt: L + 2 * sa };
}

// Vieleck an der Halbebene q[0]*x + q[1]*y <= c abschneiden
const kappen = (poly, q, c) => poly.flatMap((p, i) => {
  const b = poly[(i + 1) % poly.length], gp = c - q[0] * p[0] - q[1] * p[1], gb = c - q[0] * b[0] - q[1] * b[1];
  const aus = gp >= -1e-9 ? [p] : [];
  if ((gp > 1e-9 && gb < -1e-9) || (gp < -1e-9 && gb > 1e-9)) { const f = gp / (gp - gb); aus.push([p[0] + (b[0] - p[0]) * f, p[1] + (b[1] - p[1]) * f]); }
  return aus;
});

/**
 * Ecke hinten, flach: x nach außen, y nach hinten, Ursprung am Knick. Drei Stücke: gerade weiter an der Seite, erste und zweite Lage der Falte.
 * Gekürzt ist das Eckblech so, dass die Falte nicht über die seitliche Aufkantung hinaussteht.
 * w = Winkel ab der Seitenkante nach vorn; von/bis je Stück, lage = Winkel im gekanteten Zustand.
 */
function eckeHinten({ sa, ha, n, falte }) {
  const g0 = Math.PI / 2, g1 = g0 + n, g2 = g1 + falte, ecke = [[0, 0], [sa, 0], [sa, ha], [0, ha]];
  return [[g0, g1, (w) => w], [g1, g2, (w) => 2 * g1 - w], [g2, Math.PI, (w) => w - 2 * falte]].map(([von, bis, lage]) => {
    // Richtung zum Winkel w: (sin w, -cos w). Höhe über der Fläche im gekanteten Zustand = l * sin(lage(w)) = q * Punkt
    const dreh = lage(1) > lage(0) ? lage(0) : null, q = dreh != null ? [Math.cos(dreh), -Math.sin(dreh)] : [-Math.cos(2 * g1), -Math.sin(2 * g1)];
    let p = kappen(ecke, [-Math.cos(von), -Math.sin(von)], 0);
    p = kappen(p, [Math.cos(bis), Math.sin(bis)], 0);
    return { von, bis, lage, punkte: kappen(p, q, sa) };
  });
}
/** Außenkante der Ecke hinten von der Seite bis zur hinteren Aufkantung */
function eckRand(m) {
  const rand = [];
  for (const { punkte } of eckeHinten(m)) {
    const w = (p) => Math.atan2(p[0], -p[1]);
    for (const p of punkte.filter(q => Math.hypot(...q) > 1e-6).sort((a, b) => w(a) - w(b) || Math.hypot(...b) - Math.hypot(...a))) rand.push(p);
  }
  return ohneZwischen([...rand, [0, m.ha]]).filter((p, i, l) => i || !(Math.abs(l[1][0] - p[0]) < 1e-6)); // Anfang liegt auf der Seitenkante
}
/** doppelte Punkte und Punkte auf einer Geraden weglassen */
const ohneZwischen = (l) => {
  const p = l.filter((q, i) => !i || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 1e-6);
  return p.filter((q, i) => !i || i === p.length - 1 || Math.abs((q[0] - p[i - 1][0]) * (p[i + 1][1] - q[1]) - (q[1] - p[i - 1][1]) * (p[i + 1][0] - q[0])) > 1e-6);
};

function zeichnung(m, Lz, cad) {
  const { L, t, um, sm, ha, sa, s, a, n } = m, kurz = Lz < L - 1e-6;
  const hoch = ha + s + t + um + sm, unterkante = -t - um - sm, H = Math.max(6, Math.max(Lz + 2 * sa, hoch) / 48), ab = 2.9 * H;
  const el = [];
  const linie = (p, q, ebene) => el.push({ typ: 'linie', ebene, punkte: [p, q] });
  const text = (t_, p, winkel = 0, ebene = 'TEXT', hoehe = H, links = false) => el.push({ typ: 'text', ebene, x: p[0], y: p[1], text: t_, winkel, hoehe, ...(links ? { links } : {}) });
  const falte = (p, q) => el.push({ typ: 'linie', ebene: 'KANTEN', punkte: [p, q], falte: true });
  // Umriss gegen den Uhrzeigersinn
  const eck = sa > 0 ? eckRand(m) : [];
  const umriss = sa > 0
    ? [[0, unterkante], [Lz, unterkante], ...(um > 0 ? [[Lz, -t]] : []), [Lz + sa, -t], ...eck.map(p => [Lz + p[0], s + p[1]]), ...[...eck].reverse().map(p => [-p[0], s + p[1]]), [-sa, -t], ...(um > 0 ? [[0, -t]] : [])]
    : [[0, unterkante], [Lz, unterkante], [Lz, s + ha], [0, s + ha]];
  el.push({ typ: 'zug', ebene: 'SCHNITT', punkte: umriss.filter((p, i) => { const v = umriss[(i + umriss.length - 1) % umriss.length]; return Math.hypot(p[0] - v[0], p[1] - v[1]) > 1e-6; }) });
  linie([0, 0], [Lz, 0], 'KANTEN'); linie([0, s], [Lz, s], 'KANTEN');
  if (um > 0) linie([0, -t], [Lz, -t], 'KANTEN');
  if (sm > 0) linie([0, -t - um], [Lz, -t - um], 'KANTEN');
  if (sa > 0) {
    const [, l1, l2] = eckeHinten(m), ende = (stueck, w) => stueck.punkte.reduce((b, p) => (Math.abs(Math.sin(Math.atan2(p[0], -p[1]) - w)) < 1e-6 && Math.hypot(...p) > Math.hypot(...b) ? p : b), [0, 0]);
    const f1 = ende(l1, l1.von), f2 = ende(l1, l1.bis), f3 = ende(l2, Math.PI);
    for (const [x, v] of [[0, -1], [Lz, 1]]) {
      linie([x, -t], [x, 0], 'KANTEN'); linie([x, 0], [x, s], 'KANTEN'); linie([x, s], [x, s + f3[1]], 'KANTEN');
      falte([x, 0], [x + v * sa, sa / Math.tan(m.falte)]);
      for (const f of [f1, f2]) falte([x, s], [x + v * f[0], s + f[1]]);
    }
  }
  const mass = (p, q, wert, abstand, schub = 0) => { // Maßlinie links der Richtung p -> q (abstand > 0) oder rechts davon
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], v = Math.sign(abstand), nn = [-d[1] * v, d[0] * v], A = Math.abs(abstand);
    const auf = (g, f) => [g[0] + nn[0] * f, g[1] + nn[1] * f], p1 = auf(p, A), q1 = auf(q, A);
    linie(p, auf(p, A * 1.15), 'MASSE'); linie(q, auf(q, A * 1.15), 'MASSE'); linie(p1, q1, 'MASSE');
    for (const g of [p1, q1]) { const z = [(d[0] + nn[0]) * H * 0.43, (d[1] + nn[1]) * H * 0.43]; linie([g[0] - z[0], g[1] - z[1]], [g[0] + z[0], g[1] + z[1]], 'MASSE'); }
    const senkrecht = Math.abs(d[1]) > Math.abs(d[0]);
    text(cm(wert), auf([(p1[0] + q1[0]) / 2 + d[0] * schub, (p1[1] + q1[1]) / 2 + d[1] * schub], H), senkrecht ? Math.PI / 2 : 0, 'MASSE');
  };
  mass([0, s + ha], [Lz, s + ha], L, ab);
  if (sa > 0) { mass([-sa, unterkante], [0, unterkante], sa, -ab); mass([-sa, unterkante - ab - 2.8 * H], [Lz + sa, unterkante - ab - 2.8 * H], m.gesamt, -ab); }
  const xr = Lz + sa;
  mass([xr, s + ha], [xr, s], ha, ab); mass([xr, s], [xr, 0], s, ab); mass([xr, 0], [xr, -t], t, ab); 
  // kurze Maße unten: das letzte steht unter der Maßkette, das vorletzte eine Spalte weiter außen
  if (um > 0) mass([xr, -t], [xr, -t - um], um, sm > 0 && um < 2.4 * H ? ab + 1.7 * H : ab, sm > 0 || um >= 3 * H ? 0 : um / 2 + 1.5 * H);
  if (sm > 0) mass([xr, -t - um], [xr, unterkante], sm, ab, sm < 3 * H ? sm / 2 + 1.5 * H : 0);
  mass([-sa, unterkante], [-sa, s + ha], hoch, ab);
  const kText = `${Math.ceil(m.kante - 0.15)}°`, hk = Math.min(H * 0.86, s / 6);
  text(`K1 ${kText} ab`, [Lz * 0.28, 1.1 * hk], 0, 'TEXT', hk); text(`K2 ${kText} auf`, [Lz * 0.28, s - 1.1 * hk], 0, 'TEXT', hk);
  if (um > 0) { const h = Math.min(hk, t / 2.4); text('Umschlag 135° ab', [Lz * 0.28, -t + 1.1 * h], 0, 'TEXT', h); }
  if (sm > 0) text('Rand 180° ab', [Lz * 0.28, unterkante - 0.9 * hk], 0, 'TEXT', hk);
  if (sa > 0) {
    const kl = Math.min(hk, sa / 3), auf = sa / Math.tan(m.falte), ym = (Math.max(auf, 0) + s) / 2, halb = 14 * kl * 0.42 * 0.62;
    for (const [x, v] of [[0, -1], [Lz, 1]]) {
      text(`K${v < 0 ? 3 : 4} 90° auf`, [x - v * 1.1 * hk, s / 2], Math.PI / 2, 'TEXT', hk);
      if (t > 2.4 * kl) text('90° ab', [x - v * 1.1 * kl, -t / 2], Math.PI / 2, 'TEXT', Math.min(kl, t / 5));
      if (s - auf > 2.4 * halb) text(`Falte ${Math.round(m.falte / GRAD)}°`, [x + v * sa / 2, ym], Math.PI / 2, 'TEXT', kl);
    }
  }
  text('Sichtseite', [Lz * 0.72, s / 2], 0, 'TEXT', Math.min(H, s / 5));
  if (kurz) { // Bruchlinien: zwei Zickzacklinien quer durch das Blech
    for (const x of [Lz / 2 - 0.6 * H, Lz / 2 + 0.6 * H]) {
      const y0 = unterkante - 0.8 * H, y1 = s + ha + 0.8 * H, ym = (y0 + y1) / 2, z = 0.7 * H;
      [[x, y0], [x, ym - z], [x - z, ym - z / 3], [x + z, ym + z / 3], [x, ym + z], [x, y1]].forEach((p, i, alle) => { if (i) linie(alle[i - 1], p, 'TEXT'); });
    }
  }
  let rechts = xr + ab + 3.5 * H;
  if (!cad) { // Profil (Querschnitt) daneben, im Maßstab der Abwicklung
    const x0 = rechts + 4 * H, y0 = s + ha - ha, fall = a * Math.tan(n);
    const P = [[x0, y0 + ha], [x0, y0], [x0 + a, y0 - fall], [x0 + a, y0 - fall - t], ...(um > 0 ? [[x0 + a - um * Math.SQRT1_2, y0 - fall - t + um * Math.SQRT1_2]] : [])];
    if (sm > 0) { const e = P[4], d = Math.max(0.15 * H, Math.min(0.45 * H, (um - sm) * 0.7)) * Math.SQRT1_2, l = sm * Math.SQRT1_2; P.push([e[0] + d, e[1] + d], [e[0] + d + l, e[1] + d - l]); } // Rand liegt innen am Umschlag an, mit Abstand gezeichnet
    P.forEach((p, i) => { if (i) linie(P[i - 1], p, 'SCHNITT'); });
    text('Profil', [x0 + a / 2, y0 + ha + 2.2 * H]);
    text(cm(ha), [x0 - 1.6 * H, y0 + ha / 2], 0, 'MASSE'); text(cm(s), [x0 + a / 2, y0 - fall / 2 + 1.3 * H], -n, 'MASSE'); text(cm(t), [x0 + a + 1.6 * H, y0 - fall - t / 2], 0, 'MASSE');
    text(`${180 - Math.ceil(m.kante - 0.15)}°`, [x0 + 2.4 * H, y0 - 1.5 * H], 0, 'MASSE', H * 0.86); text(`${180 - Math.ceil(m.kante - 0.15)}°`, [x0 + a - 2.4 * H, y0 - fall - 1.9 * H], 0, 'MASSE', H * 0.86);
    text('Fenster', [x0 - 0.2 * H, y0 + ha + 0.9 * H], 0, 'TEXT', H * 0.7); text('Tropfkante', [x0 + a, y0 - fall - t - 1.1 * H], 0, 'TEXT', H * 0.7);
    if (um > 0) text(`Umschlag ${cm(um)}, 135°${sm > 0 ? `, Rand ${cm(sm)}, 180°` : ''}`, [x0 + a - 1.5 * H, y0 - fall - t - 2.8 * H], 0, 'MASSE', H * 0.8);
    rechts = x0 + a + 3 * H;
  }
  const rahmen = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const fasse = (x, y) => { rahmen.minX = Math.min(rahmen.minX, x); rahmen.maxX = Math.max(rahmen.maxX, x); rahmen.minY = Math.min(rahmen.minY, y); rahmen.maxY = Math.max(rahmen.maxY, y); };
  for (const e of el) {
    if (e.punkte) e.punkte.forEach(p => fasse(p[0], p[1]));
    if (e.typ === 'text') { const b = e.text.length * e.hoehe * 0.42, c = Math.abs(Math.cos(e.winkel)), q = Math.abs(Math.sin(e.winkel)); fasse(e.x - b * c - H / 2, e.y - b * q - H / 2); fasse(e.x + b * c + H / 2, e.y + b * q + H / 2); }
  }
  const w = m.w;
  const zeilen = [`Fensterbank, Sichtseite. Maße in cm am Bau, Zeichnung in mm. auf = zur Sichtseite${kurz ? '. Länge gekürzt dargestellt' : ''}`,
    `Länge ${cm(L)}, Ausladung ${cm(a)} waagrecht, Tropfkante ${cm(t)}, Umschlag ${um > 0 ? cm(um) + (sm > 0 ? ' + ' + cm(sm) : '') : 'ohne'}, Aufkantung hinten ${cm(ha)}, seitlich ${sa > 0 ? cm(sa) : 'ohne'}, Neigung ${zahl(w.neigung).replace(',0', '')}°`,
    `Zuschnitt ${cm(m.zuschnitt)} x ${cm(m.gesamt)} cm${sa > 0 ? `, Ecken gefaltet (Faltlinie vorn ${Math.round(m.falte / GRAD)}° zur Seitenkante)` : ''}, ohne Biegekorrektur`];
  const unten = rahmen.minY - 2.5 * H, links = rahmen.minX;
  zeilen.forEach((z, i) => { text(z, [links, unten - i * 2 * H], 0, 'TEXT', H, true); fasse(links + z.length * H * 0.66, unten - i * 2 * H - H / 2); });
  return { elemente: el, rahmen };
}

/**
 * Fertige Zeichnung.
 * @returns {{elemente:Array, cad:Array, rahmen:Object, masse:Object, kurz:boolean}} elemente fürs Blatt, cad in voller Länge für die DXF
 */
export function fensterbank(w) {
  const m = { ...bankMasse(w), w };
  const hoch = m.zuschnitt, Lz = Math.min(m.L, 2.4 * hoch);
  const blatt = zeichnung(m, Lz, false);
  return { elemente: blatt.elemente, rahmen: blatt.rahmen, cad: zeichnung(m, m.L, true).elemente, masse: m, kurz: Lz < m.L - 1e-6 };
}

/** Gekantete Bank als Flächen im Raum (mm): x entlang der Länge, y nach vorn, z nach oben. Die Falten liegen außen an, 1 mm je Lage. */
export function bankFlaechen(w) {
  const m = bankMasse(w), { L, a, t, um, sm, ha, sa, n, s, falte } = m, f = -a * Math.tan(n);
  const flaechen = [
    [[0, 0, ha], [L, 0, ha], [L, 0, 0], [0, 0, 0]],
    [[0, 0, 0], [L, 0, 0], [L, a, f], [0, a, f]],
    [[0, a, f], [L, a, f], [L, a, f - t], [0, a, f - t]],
  ];
  if (um > 0) { const d = um * Math.SQRT1_2; flaechen.push([[0, a, f - t], [L, a, f - t], [L, a - d, f - t + d], [0, a - d, f - t + d]]);
    if (sm > 0) { const e = sm * Math.SQRT1_2, i = Math.SQRT1_2, y = a - d + i, z = f - t + d + i; flaechen.push([[0, y, z], [L, y, z], [L, y + e, z - e], [0, y + e, z - e]]); }
  }
  if (sa > 0) {
    // Seitenebene: l und Winkel g ab der Seitenkante, vorn ab der Richtung nach hinten, hinten ab der Richtung nach vorn (nach oben positiv)
    const vorn = (l, g) => [a - l * Math.cos(n + g), f + l * Math.sin(n + g)], hinten = (l, g) => [l * Math.cos(g - n), l * Math.sin(g - n)];
    const auf = sa / Math.tan(falte), seite = [vorn(0, 0), vorn(Math.hypot(auf, sa), falte), ...eckeHinten(m)[0].punkte.filter(p => p[0] > sa - 1e-6).sort((p, q) => p[1] - q[1]).map(p => hinten(Math.hypot(...p), Math.atan2(p[0], -p[1]))), hinten(0, 0)];
    const lagen = [[seite, 0], [[[0, 0], [auf, sa], [-t, sa], [-t, 0]].map(([u, v]) => vorn(Math.hypot(u, v), 2 * falte - Math.atan2(v, u))), 1]];
    eckeHinten(m).forEach(({ punkte, lage }, i) => { if (i && punkte.length > 2) lagen.push([punkte.map(p => (Math.hypot(...p) < 1e-6 ? hinten(0, 0) : hinten(Math.hypot(...p), lage(Math.atan2(p[0], -p[1]))))), i]); });
    for (const [x, v] of [[0, -1], [L, 1]]) for (const [p, lagig] of lagen) flaechen.push(p.map(([y, z]) => [x + v * lagig, y, z]));
  }
  return flaechen;
}
