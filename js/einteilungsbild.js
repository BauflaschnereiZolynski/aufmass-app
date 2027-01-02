// v80: Plan, Haftenplan und Scharenliste zur Einteilung. Der Plan liefert dieselben Elemente wie kaminkeil.js, damit gehen
// Blatt, PDF und DXF ohne eigenen Weg. Haftenplan und Liste sind eigene Seiten im PDF.

import { einteilen, detailName, randName, laibungen, meter, EINBAUTEN, MATERIAL, LAGEN } from './einteilung.js';
import { haften, haftenFehlt, lageText } from './haften.js';
import { QUERFALZ } from './kaminblech.js';
import { kaminSeiten } from './kaminblechbild.js';

const zahl = (x, n = 0) => x.toFixed(n).replace('.', ',');
const rund = (x) => String(Math.round(x));

/** Haften oder null, wenn Angaben fehlen. fehler nennt den Grund. */
export function haftenVon(e) {
  const fehlt = haftenFehlt(e.w);
  if (fehlt.length) return { fehlt };
  try { return haften(e); } catch (f) { return { fehlt: [], fehler: f.message }; }
}

/** Gleiche Scharen zu einer Zeile zusammenfassen */
export function scharenListe(e) {
  const m = new Map();
  for (const s of e.scharen) {
    const k = [s.band, rund(s.breite), rund(s.laenge), s.schraeg ? [rund(s.links), rund(s.rechts)].sort().join() : '', s.ausschnitt ? s.nr : ''].join('|');
    const z = m.get(k) || { ...s, nummern: [] };
    z.nummern.push(s.nr); m.set(k, z);
  }
  return [...m.values()].map(z => ({
    nummern: bereiche(z.nummern), stueck: z.nummern.length, band: z.band, breite: Math.round(z.breite), zuschnitt: Math.round(z.zuschnitt), laenge: z.laenge,
    hinweis: [z.schraeg ? `schräg ${meter(Math.min(z.links, z.rechts))} auf ${meter(Math.max(z.links, z.rechts))} m` : '', z.ausschnitt ? 'Ausschnitt am Einbau' : '', z.zuschnitt < z.band - 1 ? 'Band schneiden' : ''].filter(Boolean).join(', '),
  }));
}
function bereiche(n) { // 2, 3, 4, 7a -> "2 bis 4, 7a"
  const aus = [];
  for (const x of n) { const l = aus[aus.length - 1]; if (l && /^\d+$/.test(x) && /^\d+$/.test(l[1]) && +x === +l[1] + 1) l[1] = x; else aus.push([x, x]); }
  return aus.map(([a, b]) => (a === b ? a : +b === +a + 1 ? `${a}, ${b}` : `${a} bis ${b}`)).join(', ');
}

// Der Teil einer Zelle, der auf der Höhe y im Blech liegt: [von, bis] oder null
function imBlech(z, y) {
  let t0 = 0, t1 = 1;
  for (const [c, d] of [[y - z.u[0], y - z.u[1]], [z.o[0] - y, z.o[1] - y]]) { // Abstand zum Rand links und rechts, muss positiv sein
    if (c <= 0 && d <= 0) return null;
    if (c < 0) t0 = Math.max(t0, c / (c - d)); else if (d < 0) t1 = Math.min(t1, c / (c - d));
  }
  return t1 - t0 > 0.01 ? [z.a + (z.b - z.a) * t0, z.a + (z.b - z.a) * t1] : null;
}

/** Der Plan als Zeichnung: {elemente, cad, rahmen, ergebnis} in mm */
export function einteilungsplan(w) {
  const e = einteilen(w), pts = e.umriss, xs = pts.map(p => p[0]), L = Math.min(...xs), R = Math.max(...xs), { unten: U, oben: O } = e;
  const s = Math.max((R - L) / 2350, (O - U) / 1180), H = 26 * s, el = []; // H = Schrifthöhe, passend zum Blatt
  const linie = (p, q, ebene, mehr) => el.push({ typ: 'linie', ebene, punkte: [p, q], ...mehr });
  const text = (t, x, y, mehr = {}) => el.push({ typ: 'text', ebene: 'TEXT', x, y, text: t, winkel: 0, hoehe: H, ...mehr });
  const breite = (t, h = H) => t.length * h * 0.75;
  const mass = (a, b, fest, t, quer, gesamt, kette) => { // Maßlinie waagrecht bei y = fest oder senkrecht (quer) bei x = fest
    const P = (l, v = 0) => (quer ? [fest + v, l] : [l, fest + v]), z = H * 0.35;
    linie(P(a), P(b), 'MASSE', { kette });
    for (const l of [a, b]) linie(quer ? [fest - z, l - z] : [l - z, fest - z], quer ? [fest + z, l + z] : [l + z, fest + z], 'MASSE', { kette });
    const eng = !quer && breite(t) > b - a, m = (a + b) / 2;
    text(t, quer ? fest - H * 0.9 : m, quer ? m : eng ? fest - breite(t) / 2 - H * 0.4 : fest - H, { ebene: 'MASSE', gesamt, kette, ...(kette && quer ? { hoehe: H * Math.max(0.5, Math.min(1, (b - a) * 1.1 / breite(t))) } : {}), winkel: quer || eng ? Math.PI / 2 : 0 });
  };
  for (const f of e.falzStuecke) linie([f.x, f.unten], [f.x, f.oben], 'KANTEN', { vorn: true });
  // Kaminbleche: beide Querfalze, die Nähte an den Kaminecken und der Gefällekeil
  const felder = e.kamine.filter(k => k.ergebnis);
  for (const f of felder) {
    const { o, ergebnis: k } = f, p = k.werte, r = f.x + f.b, y = f.y + f.h, T = o.y + o.h, m = o.x + o.b / 2, n = (a, b) => linie(a, b, 'KANTEN', { vorn: true });
    n([f.x, f.y], [r, f.y]); n([f.x, y], [r, y]);
    n([f.x, o.y - p.abfall], [o.x, o.y]); n([r, o.y - p.abfall], [o.x + o.b, o.y]);
    n([f.x, T - p.links * Math.tan(k.K.ds)], [o.x, T]); n([r, T - p.rechts * Math.tan(k.K.ds)], [o.x + o.b, T]);
    if (p.hinten === 'keil') { n([m, T], [m, y]); for (const x of [o.x, o.x + o.b]) linie([x, T], [m, T + p.keiltiefe], 'HILFSLINIE'); }
  }
  el.push({ typ: 'zug', ebene: 'SCHNITT', punkte: pts.map(p => [...p]) });
  w.oeffnungen?.forEach((o, i) => {
    el.push({ typ: 'zug', ebene: 'SCHNITT', punkte: [[o.x, o.y], [o.x + o.b, o.y], [o.x + o.b, o.y + o.h], [o.x, o.y + o.h]] });
    const t = `${EINBAUTEN[o.art]} ${o.nr ?? i + 1}`, h = Math.min(H, o.b / (t.length * 0.8), o.h / 2.6), gross = `${meter(o.b)} x ${meter(o.h)}`, h2 = Math.min(h, o.b / (gross.length * 0.8));
    text(t, o.x + o.b / 2, o.y + o.h / 2 + h * 0.7, { hoehe: h }); text(gross, o.x + o.b / 2, o.y + o.h / 2 - h * 0.7, { hoehe: h2 });
  });
  // Scharnummern in halber Höhe der größten Zelle
  for (const c of e.scharen) {
    const z = c.zellen.reduce((a, b) => ((b.b - b.a) * (b.o[0] - b.u[0] + b.o[1] - b.u[1]) > (a.b - a.a) * (a.o[0] - a.u[0] + a.o[1] - a.u[1]) ? b : a));
    text(c.nr, (z.a + z.b) / 2, (z.u[0] + z.u[1] + z.o[0] + z.o[1]) / 4, { hoehe: Math.min(H, (z.b - z.a) / (c.nr.length * 0.85), (z.o[0] - z.u[0] + z.o[1] - z.u[1]) / 2.4) });
  }
  // Maßkette der Scharbreiten: gleiche nebeneinander als "4 x 527"
  const ketten = [];
  e.falze.slice(1).forEach((x, i) => { const b = rund(x - e.falze[i]), k = ketten[ketten.length - 1]; if (k && k.b === b) { k.n++; k.bis = x; } else ketten.push({ b, n: 1, von: e.falze[i], bis: x }); });
  const y1 = U - 1.6 * H;
  for (const f of e.falze) linie([f, U - 0.4 * H], [f, y1 - 0.35 * H], 'MASSE');
  for (const k of ketten) mass(k.von, k.bis, y1, k.n > 1 ? `${k.n} x ${k.b}` : k.b);
  const eng = ketten.map(k => [k.n > 1 ? `${k.n} x ${k.b}` : k.b, k.bis - k.von]).filter(([t, b]) => breite(t) > b).map(([t]) => breite(t));
  let y2 = y1 - Math.max(2.8 * H, ...eng.map(b => b + 1.2 * H)), rechts = 0;
  // v88: selbst gezeichnete Ansicht von Hand bemaßt: Kette mit allen Ecken und Öffnungen unten und rechts, in Metern
  const stufen = (l) => [...new Set(l.map(v => Math.round(v)))].sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > 4);
  if (w.skizze) {
    const o = w.oeffnungen || [], kx = stufen([...xs, ...o.flatMap(q => [q.x, q.x + q.b])]), ky = stufen([...pts.map(p => p[1]), ...o.flatMap(q => [q.y, q.y + q.h])]);
    if (kx.length > 2) { const t = kx.slice(1).map((x, i) => [kx[i], x, meter(x - kx[i])]); for (const [a, b, m] of t) mass(a, b, y2, m, false, null, true); y2 -= Math.max(2.8 * H, ...t.filter(([a, b, m]) => breite(m) > b - a).map(([, , m]) => breite(m) + 1.2 * H)); }
    if (ky.length > 2) { rechts = 3.4 * H; ky.slice(1).forEach((y, i) => mass(ky[i], y, R + rechts + 0.6 * H, meter(y - ky[i]), true, null, true)); }
  }
  mass(L, R, y2, `${meter(R - L)} m`, false, 'breite'); // gesamt: Im Fenster steht dort ein Feld zum Ändern (v82)
  mass(U, O, L - 2.2 * H, `${meter(O - U)} m`, true, 'hoehe');
  // Ränder mit Detail, außerhalb der Fläche
  const fuss = [];
  for (const r of e.raender) {
    const d = w.details?.[r.key];
    if (r.oeffnung) { if (d) fuss.push(`${r.name}: ${detailName(d)}`); continue; }
    if (r.art === 'unten') { text(randName(r, d), (r.p[0] + r.q[0]) / 2, y2 - 2.8 * H, { rand: true }); continue; }
    const l = Math.hypot(r.q[0] - r.p[0], r.q[1] - r.p[1]), n = [(r.q[1] - r.p[1]) / l, -(r.q[0] - r.p[0]) / l], ab = (r.art === 'seite' && n[0] < 0 ? 4.8 : 1.3) * H;
    let g = Math.atan2(r.q[1] - r.p[1], r.q[0] - r.p[0]); if (g > Math.PI / 2 + 1e-6) g -= Math.PI; if (g <= -Math.PI / 2 + 1e-6) g += Math.PI;
    const t = r.art === 'schraeg' && !w.skizze ? '' : r.art === 'schraeg' ? `${meter(l)} m, ${zahl(Math.abs(g) * 180 / Math.PI, 1).replace(',0', '')}°${d ? ', ' + detailName(d) : ''}` : randName(r, d);
    const dazu = r.art === 'seite' && n[0] > 0 && r.p[0] > R - 1 && rechts ? rechts + 0.9 * H : 0, kurz = Math.min(1, l * 1.25 / breite(t)); // lange Namen an kurzen Rändern kleiner
    if (t) text(t, (r.p[0] + r.q[0]) / 2 + n[0] * (ab + dazu), (r.p[1] + r.q[1]) / 2 + n[1] * (ab + dazu), { rand: true, winkel: g, ...(kurz < 1 && w.skizze ? { hoehe: H * Math.max(0.6, kurz) } : {}) });
  }
  const M = MATERIAL[e.w.material], h = haftenVon(e);
  // Festhaftbereich gestrichelt
  for (const f of h.festStuecke || []) for (const y of f.von) if (y > f.schar.unten + 1 && y < f.schar.oben - 1) for (const z of f.schar.zellen) { const q = imBlech(z, y); if (q) linie([q[0], y], [q[1], y], 'HILFSLINIE'); }
  const zeilen = [`${e.fassade ? 'Fassade in Winkelstehfalz' : `Dach in Doppelstehfalz, Neigung ${zahl(e.w.neigung, 1).replace(',0', '')}°`}, ${M.name} ${zahl(e.w.dicke, 2)} mm, Band ${e.w.band} mm, Scharbreite ${zahl(e.D)} mm (Band minus ${e.abzug}). ${LAGEN[e.w.lage]}${laibungen(e.w).length ? ', Falz auf jeder Laibung' : ''}`,
    `Fläche ${zahl(e.flaeche / 1e6, 1)} m², ${e.scharen.length} Scharen, Band ${zahl(e.bedarf.reduce((a, b) => a + b.laenge, 0) / 1000, 1)} m, Falz ${zahl(e.falzLaenge / 1000, 1)} m, Verschnitt ${zahl(e.verschnitt * 100, 1)} %. Rot = Falz. Scharbreiten in mm, in der Blechfläche gemessen`,
    ...(h.punkte ? [`Haften Schatzer, höchstens ${h.max} mm Abstand${e.fassade ? '' : ', für PV ausgelegt'}: ${h.fest} Festhaften im Festhaftbereich (gestrichelt), ${h.schiebe} Schiebehaften`] : []), ...(fuss.length ? [fuss.join(', ')] : []),
    ...felder.map(f => `Kamin ${f.nr}: Querfalz ${zahl(f.o.y - f.y)} mm unter und ${zahl(f.y + f.h - f.o.y - f.o.h)} mm über dem Kamin (${QUERFALZ[f.ergebnis.quer]}), dazwischen ${f.ergebnis.bleche.length} Anschlussbleche`)];
  zeilen.forEach((t, i) => text(t, L - 6 * H, y2 - (5 + i * 1.7) * H, { links: true, hoehe: H * 0.85 }));
  const rahmen = { minX: L - 6.4 * H, maxX: R + 3 * H + rechts * 1.25, minY: y2 - (5.8 + zeilen.length * 1.7) * H, maxY: O + 2.4 * H };
  for (const t of el) if (t.links) rahmen.maxX = Math.max(rahmen.maxX, t.x + t.text.length * t.hoehe * 0.66);
  // Für die DXF kommen die Haften dazu: kurze Striche auf der Ebene ZUGABE, Festhaften als Kreuz
  const cad = [...el];
  if (h.punkte && h.punkte.length < 2500) for (const p of h.punkte) {
    cad.push({ typ: 'linie', ebene: 'ZUGABE', punkte: [[p.x - 30, p.y], [p.x + 30, p.y]] });
    if (p.fest) cad.push({ typ: 'linie', ebene: 'ZUGABE', punkte: [[p.x, p.y - 30], [p.x, p.y + 30]] });
  }
  return { elemente: el, cad, rahmen, ergebnis: e, haften: h, kamine: e.kamine, massLage: { unten: y2, links: L - 2.2 * H } };
}

// ---------- weitere Seiten im PDF ----------
const BLAU = '#1f3a5f', ZEILE = 46, OBEN = 60, HOCH = 1640, JE_SEITE = 27;
const FARBE = { Fh: '#f4b6a6', F: '#f8cdb8', G: '#fbe6b5', J: '#dcebc4', H: '#e9f1f8', A: '#fbe6b5', B: '#e9f1f8' };

export function tabelle(ctx, x, y, spalten, zeilen, schrift = 30) { // spalten: [[Titel, Breite, rechts]]
  ctx.textBaseline = 'middle'; ctx.setLineDash([]);
  const b = spalten.reduce((s, c) => s + c[1], 0);
  const zeile = (werte, yy, fett) => { let xx = x; spalten.forEach(([, breite, rechts], i) => { ctx.font = `${fett ? 'bold ' : ''}${schrift}px sans-serif`; ctx.textAlign = rechts ? 'right' : 'left'; ctx.fillText(String(werte[i] ?? ''), rechts ? xx + breite - 14 : xx + 10, yy + ZEILE / 2); xx += breite; }); };
  ctx.fillStyle = '#e8eef5'; ctx.fillRect(x, y, b, ZEILE);
  ctx.fillStyle = BLAU; zeile(spalten.map(c => c[0]), y, true);
  ctx.strokeStyle = '#c4ccd6'; ctx.lineWidth = 2; ctx.fillStyle = '#111111';
  zeilen.forEach((z, i) => { zeile(z, y + (i + 1) * ZEILE); ctx.beginPath(); ctx.moveTo(x, y + (i + 2) * ZEILE); ctx.lineTo(x + b, y + (i + 2) * ZEILE); ctx.stroke(); });
  return y + (zeilen.length + 1) * ZEILE;
}
export function titel(ctx, t, rechts = '') {
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = BLAU; ctx.font = 'bold 56px sans-serif'; ctx.fillText(t, 90, OBEN);
  if (rechts) { ctx.fillStyle = '#6b7380'; ctx.font = '30px sans-serif'; ctx.textAlign = 'right'; ctx.fillText(rechts, 2880, OBEN + 8); }
}
function umbrechen(ctx, t, breite) {
  const aus = [''];
  for (const w of t.split(' ')) { const v = aus[aus.length - 1], n = v ? v + ' ' + w : w; if (v && ctx.measureText(n).width > breite) aus.push(w); else aus[aus.length - 1] = n; }
  return aus;
}
export function absaetze(ctx, liste, x, y, breite) {
  ctx.font = '28px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (const [t, f] of liste) { ctx.fillStyle = f || '#111111'; for (const z of umbrechen(ctx, t, breite)) { ctx.fillText(z, x, y); y += 38; } y += 10; }
  return y;
}

function haftenSeite(ctx, e, h) {
  titel(ctx, 'Haftenplan', `Schatzer-Haften, ${e.fassade ? 'Fassade' : 'PV immer eingeplant'}. Vorbemessung, ersetzt keinen Standsicherheitsnachweis`);
  const xs = e.umriss.map(p => p[0]), L = Math.min(...xs), R = Math.max(...xs), f = Math.min(1560 / (R - L), (HOCH - 190) / (e.oben - e.unten));
  const X = (x) => 90 + (x - L) * f, Y = (y) => 150 + (e.oben - y) * f;
  const zug = (p) => { ctx.beginPath(); p.forEach((q, i) => (i ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1])))); ctx.closePath(); };
  // Festhaftbereich als blaues Band am Falz, Haften in der Farbe ihres Bereichs hinterlegt
  ctx.setLineDash([]);
  for (const s of e.falzStuecke) { ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(s.x), Y(s.unten)); ctx.lineTo(X(s.x), Y(s.oben)); ctx.stroke(); }
  const halb = Math.min(16, h.breit * f * 0.42);
  for (const p of h.punkte) { ctx.fillStyle = FARBE[p.bereich]; const hh = Math.max(2, h.zeilen.find(z => z.bereich === p.bereich).abstand * f); ctx.fillRect(X(p.x) - halb, Y(p.y) - hh / 2, 2 * halb, hh); }
  const r = Math.max(2, Math.min(6, h.max * f * 0.3));
  for (const p of h.punkte) { ctx.fillStyle = p.fest ? '#c62828' : '#1565c0'; ctx.fillRect(X(p.x) - r, Y(p.y) - r / (p.fest ? 1 : 2.5), 2 * r, 2 * r / (p.fest ? 1 : 2.5)); }
  ctx.strokeStyle = '#111111'; ctx.lineWidth = 6; zug(e.umriss); ctx.stroke();
  for (const o of e.w.oeffnungen) { ctx.fillStyle = '#ffffff'; zug([[o.x, o.y], [o.x + o.b, o.y], [o.x + o.b, o.y + o.h], [o.x, o.y + o.h]]); ctx.fill(); ctx.lineWidth = 4; ctx.stroke(); }
  // rechts: Tabelle und Angaben
  const x = 1720;
  let y = tabelle(ctx, x, 130, [['Bereich', 200], ['Sog kN/m²', 170, 1], ['Abstand mm', 190, 1], ['Stück/m²', 150, 1], ['kN je Haft', 170, 1], ['Anzahl', 130, 1], ['', 60]],
    h.zeilen.map(z => [z.name, zahl(z.sog, 2), z.abstand, zahl(z.jeM2, 1), zahl(z.kraft, 2), z.anzahl]), 28);
  h.zeilen.forEach((z, i) => { ctx.fillStyle = FARBE[z.bereich]; ctx.fillRect(x + 1022, 130 + (i + 1) * ZEILE + 8, 36, ZEILE - 16); });
  y = tabelle(ctx, x, y + 30, [['Bestellen', 700], ['Stück', 200, 1]], [[`Festhaft Schatzer LFHU-2012 E 25 (rot)`, h.fest], ['Schiebehaft Schatzer LSHU-2012 E 25 (blau)', h.schiebe], ['Schrauben Schatzer 4 x 25, 3 je Haft', 3 * (h.fest + h.schiebe)]], 28);
  const { w } = e;
  const text = [
    [`Windzone ${w.zone}${w.ort ? ` (${w.ort})` : ''}, Gebäude ${meter(w.gebLaenge)} x ${meter(w.gebBreite)} m, Höhe ${meter(w.gebHoehe * 1000)} m${w.neigung >= 75 ? '' : `, ${w.dachform === 'pult' ? 'Pultdach' : 'Sattel- oder Walmdach'}`}.`],
    [`Gerechnet mit ${zahl(h.last * 1000)} N je Haft${w.untergrund === 'osb' ? ' (OSB, 40 % weniger)' : ' in Vollholzschalung, mindestens 24 mm'}. Diesen Wert muss Schatzer mit dem Prüfbericht bestätigen.`],
    [`Höchstabstand ${h.max} mm${h.max === 250 ? ', die Vorgabe von Schatzer bei PV' : h.max === 300 ? ', die Vorgabe von Schatzer ohne Aufbauten' : ''}.`],
    [`Festhaftbereich ${meter(w.fest)} m lang, ${lageText(w.neigung)}. Sonst Schiebehaften.`],
    ...(e.fassade ? [] : [['PV: Klemme auf jeden Falz. Dachanker und Schneefang brauchen zusätzliche Haften: 200 mm Abstand um den Anker, am Rand 120 mm.']]),
    ['Haften in Randanschlüssen und Einfassungen sind nicht mitgezählt. Schneeschub und Modulgewicht prüft Schatzer oder der Statiker.'],
    ...h.hinweise.map(t => [t, '#b3261e']),
  ];
  absaetze(ctx, text, x, y + 50, 1130);
}

function listenSeiten(e) {
  const liste = scharenListe(e), seiten = [], n = Math.max(1, Math.ceil(liste.length / JE_SEITE));
  for (let i = 0; i < n; i++) seiten.push((ctx) => {
    titel(ctx, 'Scharenliste' + (n > 1 ? ` (${i + 1} von ${n})` : ''), 'Länge mit Zugaben für die Details, Breiten in mm');
    tabelle(ctx, 90, 130, [['Schar', 430], ['Stück', 110, 1], ['Band', 110, 1], ['Scharbreite', 180, 1], ['Zuschnitt', 160, 1], ['Länge m', 150, 1], ['Hinweis', 700]],
      liste.slice(i * JE_SEITE, (i + 1) * JE_SEITE).map(z => [kurz(z.nummern, 27), z.stueck, z.band, z.breite, z.zuschnitt, meter(z.laenge), z.hinweis]), 27);
    if (i) return;
    const x = 1960;
    let y = tabelle(ctx, x, 130, [['Bandbedarf', 260], ['Stück', 130, 1], ['Meter', 170, 1], ['m²', 150, 1], ['kg', 150, 1]], [...e.bedarf.map(b => [`Band ${b.band} mm`, b.stueck, zahl(b.laenge / 1000, 1), zahl(b.flaeche / 1e6, 1), zahl(b.kg)])], 28);
    y = tabelle(ctx, x, y + 30, [['Summen', 560], ['', 300, 1]], [['Fläche ohne Einbauten', `${zahl(e.flaeche / 1e6, 1)} m²`], ['Falzlänge', `${zahl(e.falzLaenge / 1000, 1)} m`], ['Verschnitt', `${zahl(e.verschnitt * 100, 1)} %`]], 28);
    absaetze(ctx, [...e.kamine.filter(k => k.ergebnis).map(k => [`Dazu kommen ${k.ergebnis.bleche.length} Anschlussbleche an Kamin ${k.nr}, Zuschnitte auf der Seite dazu. Die Scharen am Querfalz sind mit Überlappung und Umschlag gerechnet.`]), ...e.hinweise.map(h => [(h.art === 'warnung' ? 'Achtung: ' : '') + h.text, h.art === 'warnung' ? '#b3261e' : '#111111'])], x, y + 50, 860);
  });
  return seiten;
}
const kurz = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);

/** Zusätzliche PDF-Seiten zu einer Einteilung: Scharenliste, Haftenplan, dann die Kaminbleche. Jede zeichnet ab (0, 0) unter dem Blattkopf. */
export function einteilungSeiten(d) {
  const e = d.ergebnis;
  return [...listenSeiten(e), ...(d.haften.punkte ? [(ctx) => haftenSeite(ctx, e, d.haften)] : []), ...kaminSeiten(d.kamine, e)];
}
