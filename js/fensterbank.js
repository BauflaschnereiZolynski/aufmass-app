// Vorlage "Fensterbank" (v78, Stefan 24.12.2026): ein Blech mit Aufkantung hinten, Tropfkante vorn und Aufkantungen an beiden Enden.
// Liefert die Abwicklung mit Profil als Linien und Texte in mm (y nach oben), wie kaminkeil.js. Aufs Blatt kommt bei langen
// Bänken eine gekürzte Darstellung (Bruchlinien), DWG und DXF bekommen die Abwicklung in voller Länge.
// Keine Standardmaße: Jedes Maß wird bei jeder Fensterbank abgefragt. Zuschnitt = Summe der Außenmaße, wie in der Kantliste.

const GRAD = Math.PI / 180;
const zahl = (w, stellen = 1) => w.toFixed(stellen).replace('.', ',');
const cm = (mm) => zahl(mm / 10);

// [Schlüssel, Bezeichnung, Einheit, null erlaubt]
export const BANK_MASSE = [
  ['laenge', 'Länge', 'cm'], ['ausladung', 'Ausladung, waagrecht gemessen', 'cm'], ['tropfkante', 'Tropfkante', 'cm'],
  ['hinten', 'Aufkantung hinten', 'cm'], ['seite', 'Aufkantung seitlich (0 = ohne)', 'cm', true], ['neigung', 'Neigung', '°', true],
];

/** Was noch fehlt, als Liste der Bezeichnungen (leer = vollständig). */
export function bankFehlt(w) {
  return BANK_MASSE.filter(([k, , , null0]) => !Number.isFinite(w[k]) || w[k] < 0 || (w[k] === 0 && !null0)).map(([, name]) => name.split(',')[0].replace(' (0 = ohne)', ''));
}

/** Maße in mm und Winkel. Wirft einen Fehler mit Klartext, wenn es die Form nicht gibt. */
export function bankMasse(w) {
  const fehlt = bankFehlt(w);
  if (fehlt.length) throw new Error('Es fehlt: ' + fehlt.join(', ') + '.');
  if (w.neigung > 30) throw new Error('Die Neigung muss zwischen 0 und 30° liegen.');
  const L = w.laenge * 10, a = w.ausladung * 10, t = w.tropfkante * 10, ha = w.hinten * 10, sa = w.seite * 10, n = w.neigung * GRAD;
  if (sa > 0 && sa > a) throw new Error('Die seitliche Aufkantung ist höher als die Ausladung.');
  // Blechfläche in der Neigung; hintere Aufkantung und Tropfkante stehen senkrecht
  return { L, a, t, ha, sa, n, s: a / Math.cos(n), kante: 90 - w.neigung, zuschnitt: ha + a / Math.cos(n) + t, gesamt: L + 2 * sa };
}

function zeichnung(m, Lz, cad) {
  const { L, t, ha, sa, s, a, n } = m, kurz = Lz < L - 1e-6;
  const hoch = ha + s + t, H = Math.max(6, Math.max(Lz + 2 * sa, hoch) / 48), ab = 2.9 * H;
  const el = [];
  const linie = (p, q, ebene) => el.push({ typ: 'linie', ebene, punkte: [p, q] });
  const text = (t_, p, winkel = 0, ebene = 'TEXT', hoehe = H, links = false) => el.push({ typ: 'text', ebene, x: p[0], y: p[1], text: t_, winkel, hoehe, ...(links ? { links } : {}) });
  // Umriss gegen den Uhrzeigersinn, Ecken ausgeklinkt
  const umriss = sa > 0
    ? [[0, -t], [Lz, -t], [Lz, 0], [Lz + sa, 0], [Lz + sa, s], [Lz, s], [Lz, s + ha], [0, s + ha], [0, s], [-sa, s], [-sa, 0], [0, 0]]
    : [[0, -t], [Lz, -t], [Lz, s + ha], [0, s + ha]];
  el.push({ typ: 'zug', ebene: 'SCHNITT', punkte: umriss });
  linie([0, 0], [Lz, 0], 'KANTEN'); linie([0, s], [Lz, s], 'KANTEN');
  if (sa > 0) { linie([0, 0], [0, s], 'KANTEN'); linie([Lz, 0], [Lz, s], 'KANTEN'); }
  const mass = (p, q, wert, abstand) => { // Maßlinie links der Richtung p -> q (abstand > 0) oder rechts davon
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], v = Math.sign(abstand), nn = [-d[1] * v, d[0] * v], A = Math.abs(abstand);
    const auf = (g, f) => [g[0] + nn[0] * f, g[1] + nn[1] * f], p1 = auf(p, A), q1 = auf(q, A);
    linie(p, auf(p, A * 1.15), 'MASSE'); linie(q, auf(q, A * 1.15), 'MASSE'); linie(p1, q1, 'MASSE');
    for (const g of [p1, q1]) { const z = [(d[0] + nn[0]) * H * 0.43, (d[1] + nn[1]) * H * 0.43]; linie([g[0] - z[0], g[1] - z[1]], [g[0] + z[0], g[1] + z[1]], 'MASSE'); }
    const senkrecht = Math.abs(d[1]) > Math.abs(d[0]);
    text(cm(wert), auf([(p1[0] + q1[0]) / 2, (p1[1] + q1[1]) / 2], H), senkrecht ? Math.PI / 2 : 0, 'MASSE');
  };
  mass([0, s + ha], [Lz, s + ha], L, ab);
  if (sa > 0) { mass([-sa, -t], [0, -t], sa, -ab); mass([-sa, -t - ab - 2.8 * H], [Lz + sa, -t - ab - 2.8 * H], m.gesamt, -ab); }
  const xr = Lz + sa;
  mass([xr, s + ha], [xr, s], ha, ab); mass([xr, s], [xr, 0], s, ab); mass([xr, 0], [xr, -t], t, ab);
  mass([-sa, -t], [-sa, s + ha], hoch, ab);
  const kText = `${zahl(m.kante)}°`, hk = Math.min(H * 0.86, s / 6);
  text(`K1 ${kText} ab`, [Lz * 0.28, 1.1 * hk], 0, 'TEXT', hk); text(`K2 ${kText} auf`, [Lz * 0.28, s - 1.1 * hk], 0, 'TEXT', hk);
  if (sa > 0) { text('K3 90,0° auf', [1.1 * hk, s / 2], Math.PI / 2, 'TEXT', hk); text('K4 90,0° auf', [Lz - 1.1 * hk, s / 2], Math.PI / 2, 'TEXT', hk); }
  text('Sichtseite', [Lz * 0.72, s / 2], 0, 'TEXT', Math.min(H, s / 5));
  if (kurz) { // Bruchlinien: zwei Zickzacklinien quer durch das Blech
    for (const x of [Lz / 2 - 0.6 * H, Lz / 2 + 0.6 * H]) {
      const y0 = -t - 0.8 * H, y1 = s + ha + 0.8 * H, ym = (y0 + y1) / 2, z = 0.7 * H;
      [[x, y0], [x, ym - z], [x - z, ym - z / 3], [x + z, ym + z / 3], [x, ym + z], [x, y1]].forEach((p, i, alle) => { if (i) linie(alle[i - 1], p, 'TEXT'); });
    }
  }
  let rechts = xr + ab + 2.5 * H;
  if (!cad) { // Profil (Querschnitt) daneben, im Maßstab der Abwicklung
    const x0 = rechts + 2 * H, y0 = s + ha - ha, fall = a * Math.tan(n);
    const P = [[x0, y0 + ha], [x0, y0], [x0 + a, y0 - fall], [x0 + a, y0 - fall - t]];
    P.forEach((p, i) => { if (i) linie(P[i - 1], p, 'SCHNITT'); });
    text('Profil', [x0 + a / 2, y0 + ha + 2.2 * H]);
    text(cm(ha), [x0 - 1.6 * H, y0 + ha / 2], 0, 'MASSE'); text(cm(s), [x0 + a / 2, y0 - fall / 2 + 1.3 * H], -n, 'MASSE'); text(cm(t), [x0 + a + 1.6 * H, y0 - fall - t / 2], 0, 'MASSE');
    text(`${zahl(180 - m.kante)}°`, [x0 + 2.4 * H, y0 - 1.5 * H], 0, 'MASSE', H * 0.86); text(`${zahl(180 - m.kante)}°`, [x0 + a - 2.4 * H, y0 - fall - 1.9 * H], 0, 'MASSE', H * 0.86);
    text('Fenster', [x0 - 0.2 * H, y0 + ha + 0.9 * H], 0, 'TEXT', H * 0.7); text('Tropfkante', [x0 + a, y0 - fall - t - 1.1 * H], 0, 'TEXT', H * 0.7);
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
    `Länge ${cm(L)}, Ausladung ${cm(a)} waagrecht, Tropfkante ${cm(t)}, Aufkantung hinten ${cm(ha)}, seitlich ${sa > 0 ? cm(sa) : 'ohne'}, Neigung ${zahl(w.neigung)}°`,
    `Zuschnitt ${cm(m.zuschnitt)} x ${cm(m.gesamt)} cm${sa > 0 ? ', Ecken ausgeklinkt' : ''}, ohne Biegekorrektur`];
  const unten = rahmen.minY - 2.5 * H, links = rahmen.minX;
  zeilen.forEach((z, i) => { text(z, [links, unten - i * 2 * H], 0, 'TEXT', H, true); fasse(links + z.length * H * 0.66, unten - i * 2 * H - H / 2); });
  return { elemente: el, rahmen };
}

/**
 * Fertige Zeichnung.
 * @returns {{elemente:Array, cad:Array, rahmen:Object, masse:Object, kurz:boolean}} elemente fürs Blatt, cad in voller Länge für DWG und DXF
 */
export function fensterbank(w) {
  const m = { ...bankMasse(w), w };
  const hoch = m.ha + m.s + m.t, Lz = Math.min(m.L, 2.4 * hoch);
  const blatt = zeichnung(m, Lz, false);
  return { elemente: blatt.elemente, rahmen: blatt.rahmen, cad: zeichnung(m, m.L, true).elemente, masse: m, kurz: Lz < m.L - 1e-6 };
}

/** Gekantete Bank als Flächen im Raum (mm): x entlang der Länge, y nach vorn, z nach oben. */
export function bankFlaechen(w) {
  const { L, a, t, ha, sa, n } = bankMasse(w), f = -a * Math.tan(n), nx = [0, Math.sin(n) * sa, Math.cos(n) * sa];
  const flaechen = [
    [[0, 0, ha], [L, 0, ha], [L, 0, 0], [0, 0, 0]],
    [[0, 0, 0], [L, 0, 0], [L, a, f], [0, a, f]],
    [[0, a, f], [L, a, f], [L, a, f - t], [0, a, f - t]],
  ];
  if (sa > 0) for (const x of [0, L]) flaechen.push([[x, 0, 0], [x, a, f], [x, a + nx[1], f + nx[2]], [x, nx[1], nx[2]]]);
  return flaechen;
}
