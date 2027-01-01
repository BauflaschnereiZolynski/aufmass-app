// v83: Plan, Blechliste und Abwicklungen zur Attika. Der Plan liefert dieselben Elemente wie kaminkeil.js, damit gehen Blatt, PDF,
// und DXF ohne eigenen Weg. Liste und Abwicklungen sind eigene Seiten im PDF, die Bleche in voller Größe eine eigene DXF.

import { attikaRechnen, attikaBlech, ueberInnen, KAPPLEISTE, laenge, ENDEN, LASCHE, LEISTE_UM, SPIEL } from './attika.js';
import { tabelle, titel, absaetze } from './einteilungsbild.js';
import { MATERIAL } from './einteilung.js';
import { biegewinkelText } from './winkel.js';

const zahl = (x, n = 1) => x.toFixed(n).replace('.', ',').replace(/,0$/, '');
const W40 = 40 * Math.PI / 180;

function rahmenVon(el, H) {
  const r = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const fasse = (x, y) => { r.minX = Math.min(r.minX, x); r.maxX = Math.max(r.maxX, x); r.minY = Math.min(r.minY, y); r.maxY = Math.max(r.maxY, y); };
  for (const e of el) {
    if (e.punkte) e.punkte.forEach(p => fasse(...p));
    if (e.typ !== 'text') continue;
    const b = e.text.length * e.hoehe * (e.links ? 0.66 : 0.38), c = Math.abs(Math.cos(e.winkel)), q = Math.abs(Math.sin(e.winkel));
    if (e.links) { fasse(e.x, e.y - e.hoehe); fasse(e.x + b, e.y + e.hoehe); } else { fasse(e.x - b * c - e.hoehe / 2, e.y - b * q - e.hoehe / 2); fasse(e.x + b * c + e.hoehe / 2, e.y + b * q + e.hoehe / 2); }
  }
  return { minX: r.minX - H / 2, minY: r.minY - H / 2, maxX: r.maxX + H / 2, maxY: r.maxY + H / 2 };
}
function stift(H) {
  const el = [];
  const linie = (p, q, ebene, mehr) => el.push({ typ: 'linie', ebene, punkte: [p, q], ...mehr }), text = (t, x, y, mehr = {}) => el.push({ typ: 'text', ebene: 'TEXT', x, y, text: t, winkel: 0, hoehe: H, ...mehr });
  // Maßlinie im Abstand ab links der Richtung p -> q
  const mass = (p, q, t, ab, mehr = {}) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], v = Math.sign(ab), n = [-d[1] * v, d[0] * v], A = Math.abs(ab), auf = (g, f) => [g[0] + n[0] * f, g[1] + n[1] * f], a = auf(p, A), b = auf(q, A), z = H * 0.35;
    linie(auf(p, H * 0.3), auf(p, A + z), 'MASSE'); linie(auf(q, H * 0.3), auf(q, A + z), 'MASSE'); linie(a, b, 'MASSE');
    for (const g of [a, b]) linie([g[0] - (d[0] + n[0]) * z, g[1] - (d[1] + n[1]) * z], [g[0] + (d[0] + n[0]) * z, g[1] + (d[1] + n[1]) * z], 'MASSE');
    let w = Math.atan2(d[1], d[0]); if (w > Math.PI / 2 + 1e-6) w -= Math.PI; if (w <= -Math.PI / 2 + 1e-6) w += Math.PI;
    text(t, ...auf([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], H * 0.85), { ebene: 'MASSE', winkel: w, ...mehr });
  };
  return { el, linie, text, mass };
}

const mauerText = (w) => `Mauer ${zahl(w.mauer)} mm, Überstand ${ueberInnen(w) === w.ueber ? `${zahl(w.ueber)} mm` : `außen ${zahl(w.ueber)}, innen ${zahl(ueberInnen(w))} mm`}`;
/** Der Plan als Zeichnung: {elemente, cad, cadBleche, rahmen, ergebnis} in mm */
export function attikaplan(w) {
  const e = attikaRechnen(w), D = e.p.D, HAUS = Math.max(e.p.D * 0.55, 200), ecken = e.waende.flatMap(x => [x.P, x.Q]), xs = ecken.map(p => p[0]), ys = ecken.map(p => p[1]);
  const B = Math.max(...xs) - Math.min(...xs), T = Math.max(...ys) - Math.min(...ys), s = Math.max((B + 2 * D) / 1750, (T + 2 * D) / 1050), H = 26 * s;
  const { el, linie, text, mass } = stift(H);
  for (const x of e.waende) {
    // u entlang der Wand ab der Wandecke, d ab der Außenkante der Mauer nach innen (beim Überstand unter null)
    const P = (u, d) => [x.P[0] + x.r[0] * u + x.innen[0] * d, x.P[1] + x.r[1] * u + x.innen[1] * d], winkel = lesbar(Math.atan2(x.r[1], x.r[0]));
    const kl = x.li.km || 0, kr = x.re.km || 0, o = x.p.o, D = x.p.D, haus = x.art === 'anschluss';
    linie(P(0, 0), P(x.l, 0), 'HILFSLINIE'); linie(P(-kl * x.w.mauer, x.w.mauer), P(x.l + kr * x.w.mauer, x.w.mauer), 'HILFSLINIE'); // Mauer
    const ab = (en, d) => (en.k || 0) * Math.max(0, d - (en.flach ? o : 0));
    for (const b of x.bleche) {
      const a = b.a, z = b.a + b.L, knick = (en) => (en.flach ? [o] : []);
      el.push({ typ: 'zug', ebene: 'SCHNITT', punkte: [P(a, -o), P(z, -o), ...knick(b.rechts).map(() => P(z, 0)), P(z + ab(b.rechts, D), D - o), P(a - ab(b.links, D), D - o), ...knick(b.links).map(() => P(a, 0))] });
      const m = (a + z + ((b.rechts.k || 0) - (b.links.k || 0)) * D / 2) / 2, h = Math.min(H * 1.15, D * 0.62);
      text(String(b.nr), ...P(m, D / 2 - o), { hoehe: h, winkel });
      if (x.bleche.length > 1) mass(P(a, -o), P(z, -o), laenge(b.L), 1.3 * H + (haus ? HAUS : 0), { hoehe: H * 0.8 });
    }
    // v85: Hauswand schraffiert, am Wandanschlussblech entlang und quer am Ende
    const schraffur = (A, r, q, l) => { // ab A in Richtung r der Länge l, q zeigt in die Hauswand
      const G = (u, d) => [A[0] + r[0] * u + q[0] * d, A[1] + r[1] * u + q[1] * d], n = Math.max(2, Math.round(l / HAUS * 1.6));
      linie(G(0, 0), G(l, 0), 'SCHNITT'); linie(G(0, HAUS), G(l, HAUS), 'HILFSLINIE'); linie(G(0, 0), G(0, HAUS), 'HILFSLINIE'); linie(G(l, 0), G(l, HAUS), 'HILFSLINIE');
      for (let i = 0; i < n; i++) linie(G(l * i / n, 0), G(l * (i + 1) / n, HAUS), 'HILFSLINIE');
    }, aussen = x.innen.map(v => -v);
    if (haus) { schraffur(P(0, 0), x.r, aussen, x.l); text('Wandanschlussblech', ...P(x.l / 2, D + 0.9 * H), { winkel, hoehe: H * 0.8 }); }
    for (const [en, u, r] of [[x.li, 0, x.r.map(v => -v)], [x.re, x.l, x.r]]) if (en.art === 'wand') schraffur(P(u, -o - HAUS * 0.7), x.innen, r, D + HAUS * 1.4);
    mass(P(0, -o), P(x.l, -o), `${laenge(x.l)} m`, (x.bleche.length > 1 ? 3.6 : 1.4) * H + (haus ? HAUS : 0), { wand: x.nr });
  }
  for (const st of e.stoesse.filter(y => !y.sprung)) { // Schiebleiste am geraden Stoß
    const x = st.wand, b = w.leiste + w.luft / 2 + SPIEL / 2, o = st.uebergang ? 0 : x.p.o, D = st.uebergang ? x.p.D - x.p.o : x.p.D, P = (u, d) => [x.P[0] + x.r[0] * u + x.innen[0] * (d - o), x.P[1] + x.r[1] * u + x.innen[1] * (d - o)];
    linie(P(st.s - b, 0), P(st.s - b, D), 'KANTEN', { vorn: true }); linie(P(st.s + b, 0), P(st.s + b, D), 'KANTEN', { vorn: true });
  }
  const halter = e.halter.punkte || [];
  for (const p of halter) { const x = e.waende[p.wand - 1], i = x.innen, D = x.p.D, g = (d) => [p.x[0] + i[0] * d, p.x[1] + i[1] * d]; linie(g(D * 0.03), g(D * 0.17), 'KANTEN', { falte: true }); linie(g(D * 0.83), g(D * 0.97), 'KANTEN', { falte: true }); }
  const plan = rahmenVon(el, H), nurPlan = el.length;
  // Profile rechts daneben, vergrößert und untereinander: Attika, bei Hauswand das Wandanschlussblech, bei ungleichen Wänden jedes Profil
  const f = Math.max(1, 15 * H / D), unter = ({ w, p, name }) => (name ? `${name}${p.an ? ', Wandanschlussblech' : ''}: Gefälle ${zahl(w.gef)}°, Zuschnitt ${zahl(p.zuschnitt)}` : p.an ? `Wandanschlussblech, Zuschnitt ${zahl(p.zuschnitt)}, oben Kappleiste` : `Umschlag ${zahl(w.um)}${w.rueck > 0 ? ` + ${zahl(w.rueck)}` : ''}, Gefälle ${zahl(w.gef)}°`);
  const x0 = plan.maxX + Math.max(7 * H, ...e.typen.filter(t => t.name).map(t => unter(t).length * 0.33 * H - t.p.D * f / 2 + 2 * H)), LUFT = 4.5 * H, hoehen = e.typen.map(({ w, p }) => (w.innen + p.D * Math.tan(w.gef * Math.PI / 180) + (p.an ? p.teile[2] : 0)) * f);
  let oben = (plan.minY + plan.maxY) / 2 + hoehen.reduce((a, h) => a + h / 2 + LUFT, 0);
  e.typen.forEach(({ w, p, name }, nr) => {
    const { D, an } = p, auf = p.teile[2], tan = Math.tan(w.gef * Math.PI / 180), fall = -D * tan, y0 = oben - LUFT - (an ? auf * f : 0), Q = (x, y) => [x0 + x * f, y0 + y * f];
    oben -= hoehen[nr] + 2 * LUFT;
    const um = (cx, cy, sg) => { const v = [sg * Math.sin(W40), Math.cos(W40)], n = [-sg * v[1], sg * v[0]], sp = Math.min(4, w.um / 6), z = [cx + v[0] * w.um, cy + v[1] * w.um], r = [z[0] + n[0] * sp, z[1] + n[1] * sp]; return w.rueck > 0 ? [[cx, cy], z, r, [r[0] - v[0] * w.rueck, r[1] - v[1] * w.rueck]] : [[cx, cy], z]; };
    const zug = [...(an ? [[0, auf]] : um(0, -w.aussen, 1).reverse()), [0, 0], [D, fall], ...um(D, fall - w.innen, -1)].map(q => Q(...q));
    zug.forEach((q, i) => { if (i) linie(zug[i - 1], q, 'SCHNITT'); });
    const tief = Math.max(w.aussen, w.innen) * 1.5, mu = [[p.o, -tief], [p.o, fall * p.o / D - 4], [D - ueberInnen(w), fall * (1 - ueberInnen(w) / D) - 4], [D - ueberInnen(w), -tief]].map(q => Q(...q)); mu.forEach((q, i) => { if (i) linie(mu[i - 1], q, 'HILFSLINIE'); });
    if (an) { linie(Q(-3, auf * 1.35), Q(-3, -tief), 'HILFSLINIE'); text('Hauswand', Q(0, 0)[0] - 1.1 * H, Q(0, auf * 0.5)[1], { hoehe: H * 0.8, winkel: Math.PI / 2 }); mass(Q(0, 0), Q(0, auf), zahl(auf), -1.4 * H); }
    else mass(Q(0, -w.aussen), Q(0, 0), zahl(w.aussen), 1.4 * H);
    mass(Q(0, 0), Q(D, fall), zahl(p.kopf), 1.2 * H, an ? { hoehe: H * 0.9 } : {}); mass(Q(D, fall), Q(D, fall - w.innen), zahl(w.innen), 1.4 * H);
    if (!an) text('außen', ...Q(0, -w.aussen).map((v, i) => v - (i ? 1.2 * H : 1.3 * H)), { hoehe: H * 0.8 });
    text('innen', ...Q(D, fall - w.innen).map((v, i) => v + (i ? -1.2 * H : 1.3 * H)), { hoehe: H * 0.8 });
    text(unter({ w, p, name }), ...Q(D / 2, -Math.max(tief, w.innen - fall) - 3 * H / f), { hoehe: H * 0.8 });
  });
  const p = e.p;
  const M = MATERIAL[w.material], hr = e.halter, zeilen = [
    `Attika / Mauerabdeckung${M ? `, ${M.name}` : ''}. ${e.mehrere ? '' : `${mauerText(w)}, Zuschnitt ${zahl(p.zuschnitt)} mm. `}Maße im Plan in m, am Profil in mm`,
    ...(e.mehrere ? e.typen.map(t => `${t.name}: ${mauerText(t.w)}, Zuschnitt ${zahl(t.p.zuschnitt)} mm`) : []),
    `${e.bleche.length} Bleche, ${e.stoesse.length} gerade Stöße, ${e.ecken.length} Ecken, zusammen ${laenge(e.meter)} m an der Außenkante. Im Plan steht die Außenseite an den Maßen. Rot = Schiebleiste`,
    hr.punkte ? `${hr.punkte.length} ${hr.name} (blau), Eckbereich höchstens ${zahl(hr.abstandEck / 10)} cm, sonst ${zahl(hr.abstandRand / 10)} cm Abstand` : `Halter: ${hr.name}, ${laenge(hr.meter)} m`,
    ...(e.anschluss ? [`Hauswand: ${zahl(e.anschluss.hoehe)} mm hochgekantet, Kappleiste ${laenge(e.anschluss.kapp)} m, überdeckt mindestens ${KAPPLEISTE.ueberdeckung} mm, befestigt alle ${KAPPLEISTE.abstand} mm`] : [])];
  const r1 = rahmenVon(el, H);
  zeilen.forEach((t, i) => text(t, plan.minX + H / 2, r1.minY - (1.5 + i * 1.7) * H, { links: true, hoehe: H * 0.85 }));
  return { elemente: el, cad: el, cadBleche: blecheCad(e), rahmen: rahmenVon(el, H), planTeil: { elemente: el.slice(0, nurPlan), rahmen: plan }, ohneText: { elemente: el.slice(0, -zeilen.length), rahmen: r1 }, ergebnis: e };
}
const lesbar = (g) => { let w = g; if (w > Math.PI / 2 + 1e-6) w -= Math.PI; if (w <= -Math.PI / 2 + 1e-6) w += Math.PI; return w; };

// ---------- Abwicklungen ----------
const kantlinien = (linie, kanten, V = (p) => p) => { for (const [a, b, vorn, falte] of kanten) linie(V(a), V(b), 'KANTEN', falte ? { falte: true, hinten: !vorn } : vorn ? { vorn: true } : {}); };
const seite = (b) => (b.art === 'stoss' ? (b.uebergang ? 'Übergang Hauswand' : b.sprung ? 'Stoß, Profil wechselt' : 'gerader Stoß') : b.art === 'ende' ? 'Endstück' : b.art === 'wand' ? 'an der Hauswand hochgekantet' : `${ENDEN[b.art]}${Math.abs(b.winkel - 90) > 0.01 ? ` ${zahl(b.winkel)}°` : ''}${b.laschen ? ', mit Laschen' : ', ohne Laschen'}`);

/** Ein Blech oder eine Leiste mit Maßen. Lange Bleche sind im PDF gekürzt gezeichnet, die Maße stimmen trotzdem. */
function blechBild(e, b, voll = false) {
  const { w } = e, p = b.p, Lz = voll ? b.L : Math.min(b.L, 1.9 * p.zuschnitt + 2 * Math.max(0, -b.links.k, -b.rechts.k) * p.D), x = attikaBlech(w, b, Lz), H = p.zuschnitt / 24, { el, linie, text, mass } = stift(H);
  el.push({ typ: 'zug', ebene: 'SCHNITT', punkte: x.kontur }); kantlinien(linie, x.kanten);
  const xs = x.kontur.map(q => q[0]), l = Math.min(...xs), oben = 0, unten = -p.zuschnitt, yk = -p.S[3], yi = -p.S[4], innen0 = -(b.links.k || 0) * (p.D - (b.links.flach ? p.o : 0));
  for (let i = 0; i < 7; i++) if (p.teile[i] > 0) mass([l, -p.S[i + 1]], [l, -p.S[i]], zahl(p.teile[i]), (i === 0 || i === 6 ? 5 : p.teile[i] < 1.5 * H ? 3.1 : 1.3) * H, { hoehe: H * (p.teile[i] < 2 * H ? 0.62 : 0.8) });
  mass([0, oben], [Lz, oben], `außen ${zahl(b.L)}`, 1.4 * H); mass([innen0, unten], [innen0 + x.innen, unten], `innen ${zahl(b.innen)}`, -1.4 * H);
  mass([l, unten], [Math.max(...xs), unten], `Länge über alles ${zahl(b.breit)}`, -3.8 * H);
  text(p.an ? 'Hauswand' : 'außen', Lz / 2, -(p.S[2] + p.S[3]) / 2, { hoehe: H * 0.8 }); text('innen', Lz / 2, -(p.S[4] + p.S[5]) / 2, { hoehe: H * 0.8 }); text(b.nummern ? `Blech ${b.nummern.join(', ')}` : '', Lz * 0.5, (yk + yi) / 2, { hoehe: H * 1.3 });
  if (Lz < b.L - 1e-6) for (const x1 of [Lz * 0.72, Lz * 0.72 + 1.2 * H]) { const q = [[x1, unten - 0.6 * H], [x1, yi], [x1 - 0.6 * H, yi + 0.4 * H], [x1 + 0.6 * H, yi + 0.9 * H], [x1, yi + 1.3 * H], [x1, oben + 0.6 * H]]; q.forEach((v, i) => { if (i) linie(q[i - 1], v, 'TEXT'); }); }
  return { elemente: el, rahmen: rahmenVon(el, H) };
}
function leisteBild(e, l) {
  const H = l.laenge / 30, { el, linie, text, mass } = stift(H), quer = !!l.kette, V = (p) => (quer ? [-p[1], p[0]] : p), b = l.breite / 2, ho = b + LEISTE_UM;
  el.push({ typ: 'zug', ebene: 'SCHNITT', punkte: l.kontur.map(V) }); kantlinien(linie, l.kanten, V);
  if (quer) {
    const s = l.kette, xm = l.laenge * 0.4;
    s.slice(1).forEach((z, i) => mass([s[i], -ho], [z, -ho], zahl(z - s[i]), -1.4 * H, { hoehe: H * 0.85 }));
    mass([xm, -b], [xm, b], zahl(l.breite), 0.01 * H, { hoehe: H * 0.85 }); mass([xm + 3 * H, b], [xm + 3 * H, ho], String(LEISTE_UM), 0.01 * H, { hoehe: H * 0.5 });
    return { elemente: el, rahmen: rahmenVon(el, H) };
  }
  // v87 (Stefan, 01.01.2027): alle Kantpunkte waagrecht ab dem vorspringenden Eckpunkt, damit man die Leiste von Hand anreißen kann
  const { I, T1, Q1, R1, T2, Q2, R2, W } = l.punkte, ys = l.kontur.map(q => q[1]), unten = Math.min(...ys), oben = Math.max(...ys);
  const ordinaten = (punkte, y, v) => { let letzt = -1e9, hoch = 0; [...punkte].sort((a, c) => a[0] - c[0]).forEach(q => { hoch = q[0] - letzt < 2.6 * H ? hoch + 1 : 0; letzt = q[0]; const yy = y + v * (0.9 + hoch * 1.1) * H; linie(q, [q[0], yy - v * 0.1 * H], 'MASSE'); text(zahl(q[0]), q[0], yy + v * 0.45 * H, { ebene: 'MASSE', hoehe: H * 0.8 }); }); };
  ordinaten([T1, Q1, R1, ...(W[1] > 1 ? [W] : [])], oben, 1); ordinaten([[0, 0], I, T2, Q2, R2, ...(W[1] > 1 ? [] : [W])], unten, -1);
  const xm = l.Lm * 0.3;
  for (const [u, o] of [[-ho, -b], [-b, 0], [0, b], [b, ho]]) { linie([xm, u], [xm, o], 'MASSE'); text(zahl(o - u), xm + 0.9 * H, (u + o) / 2, { ebene: 'MASSE', hoehe: H * 0.6 }); }
  if (l.mitte > 0.5) text(`Mitte ${biegewinkelText(l.mitte)} nach ${l.art === 'aussen' ? 'vorne' : 'hinten'}`, l.Lm * 0.62, 0.55 * H, { hoehe: H * 0.7 });
  if (l.seiten) l.seiten.forEach((t, i) => text(t, l.Lm * 0.62, (i ? -1 : 1) * (b + LEISTE_UM / 2), { hoehe: H * 0.6 }));
  return { elemente: el, rahmen: rahmenVon(el, H) };
}
/** v87: Beide Enden der Eckleiste vergrößert, mit allen Kanten, Anrisswinkeln und Biegewinkeln */
function leisteEnden(l) {
  const F = 3, H = 25, winkelzahlen = [], { el, linie, text, mass } = stift(H), { I, T1, Q1, R1, T2, Q2, R2, W } = l.punkte, b = l.breite / 2, ho = b + LEISTE_UM, O = [0, 0], grad = (g) => `${zahl(g)}°`;
  const weit = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), xT = Math.max(T1[0], T2[0]) + 30, xI = Math.min(I[0] - 45, Q1[0] - 15, Q2[0] - 15);
  const bild = (V, links, rechts) => {
    // Kontur und Kantlinien zwischen links und rechts
    const schnitt = (p, q, x) => [x, p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0])], drin = (p) => p[0] >= links && p[0] <= rechts;
    const stueck = (p, q) => { if (p[0] > q[0]) return stueck(q, p)?.reverse(); if (q[0] < links || p[0] > rechts) return null; return [p[0] < links ? schnitt(p, q, links) : p, q[0] > rechts ? schnitt(p, q, rechts) : q]; };
    l.kontur.forEach((p, i) => { const s = drin(p) || drin(l.kontur[(i + 1) % l.kontur.length]) ? stueck(p, l.kontur[(i + 1) % l.kontur.length]) : null; if (s) linie(V(s[0]), V(s[1]), 'SCHNITT'); });
    kantlinien(linie, l.kanten.map(([p, q, ...m]) => [stueck(p, q), m]).filter(([s]) => s).map(([s, m]) => [...s, ...m]), V);
    // Maß an einer Kante: außen neben dem Umschlag mit der Breite z
    const kante = (p, q, z, v) => mass(V(p), V(q), zahl(weit(p, q)), v * (z * F + 0.9 * H), { hoehe: H * 0.8 });
    const breit = (p, q, z, v, wo = 0.5) => { const m = [0, 1].map(i => p[i] + (q[i] - p[i]) * wo), d = [0, 1].map(i => (q[i] - p[i]) / weit(p, q)), n = [-d[1] * v, d[0] * v], e = [0, 1].map(i => m[i] + n[i] * z); linie(V(m), V(e), 'MASSE'); text(zahl(z), ...V([0, 1].map(i => (m[i] + e[i]) / 2 + d[i] * 5)), { ebene: 'MASSE', hoehe: H * 0.6 }); };
    // Winkel bei c zwischen den Richtungen nach p und q, dreh = Zahl aus der Winkelmitte rücken
    const winkel = (c, p, q, r, dreh = 0) => {
      const a = Math.atan2(p[1] - c[1], p[0] - c[0]), d = ((Math.atan2(q[1] - c[1], q[0] - c[0]) - a) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI, P = (w, s) => V([c[0] + s * Math.cos(w), c[1] + s * Math.sin(w)]);
      for (let i = 0; i < 8; i++) linie(P(a + d * i / 8, 8), P(a + d * (i + 1) / 8, 8), 'MASSE');
      winkelzahlen.push([grad(Math.abs(d) * 180 / Math.PI), ...P(a + d / 2 + dreh * Math.PI / 180, r), { hoehe: H * 0.72, frei: true }]);
    };
    return { kante, breit, winkel };
  };
  const V1 = (p) => [p[0] * F, p[1] * F], A = bild(V1, -60, xT);
  A.kante(O, T1, 18, 1); A.kante(O, T2, 18, -1); A.breit(O, T1, 18, 1, 0.6); A.breit(O, T2, 18, -1, 0.6);
  A.winkel(O, [1, 0], T1, 21); A.winkel(O, [1, 0], T2, 21);
  text('Lasche 10', ...V1([-38, 2]), { hoehe: H * 0.6 }); text('Vorspringendes Ende', ...V1([xT / 2 - 10, -ho - 24]), { hoehe: H * 0.85 });
  for (const [u, o] of [[-ho, -b], [-b, 0], [0, b], [b, ho]]) { const x = xT - 8; linie(V1([x, u]), V1([x, o]), 'MASSE'); text(zahl(o - u), ...V1([x - 6, (u + o) / 2]), { ebene: 'MASSE', hoehe: H * 0.6 }); }
  const dx = xT + 50 - xI, V2 = (p) => [(p[0] + dx) * F, p[1] * F], B = bild(V2, xI, Infinity), s = l.schraeg;
  B.kante(Q1, R1, LEISTE_UM, 1); B.kante(Q2, R2, LEISTE_UM, -1); B.kante(R1, W, 30, 1); B.kante(R2, W, 30, -1);
  B.breit(Q1, R1, LEISTE_UM, 1); B.breit(Q2, R2, LEISTE_UM, -1); B.breit(R1, W, 30, 1); B.breit(R2, W, 30, -1);
  mass(V2(Q2), V2(Q1), zahl(weit(Q1, Q2)), -1.1 * H, { hoehe: H * 0.8 });
  const eng = Q1[0] < Q2[0] ? Q1 : Q2; // an der engen Seite liegt die Kante zum Eckpunkt in der Winkelmitte
  for (const [q, t, g, v] of [[Q1, T1, Q2, 1], [Q2, T2, Q1, -1]]) B.winkel(q, t, g, s ? (q === eng ? 23 : 36) : 20, s ? v * (q === eng ? 32 : 13) : 0);
  B.winkel(R1, R2, W, s && weit(R1, W) > weit(R2, W) ? 33 : 19); B.winkel(R2, R1, W, s && weit(R2, W) > weit(R1, W) ? 33 : 19); B.winkel(W, R1, R2, s ? 46 : 15);
  for (const [q, r, g] of [[Q1, R1, R2], [Q2, R2, R1]]) B.winkel(r, q, g, s ? 23 : 18, s && weit(r, W) < weit(r === R1 ? R2 : R1, W) ? (r === R1 ? -22 : 22) : 0);
  linie(V2(I), V2([I[0] - 12, 0]), 'MASSE'); text('Eckpunkt', ...V2([xI + 14, 5]), { hoehe: H * 0.6 });
  if (s) for (const q of [Q1, Q2]) text(zahl(weit(I, q)), ...V2(q === eng ? [(I[0] + q[0]) / 2 - 16, q[1] * 0.62] : [(I[0] + q[0]) / 2 - 18, q[1] * 0.78]), { ebene: 'MASSE', hoehe: H * 0.6 });
  winkelzahlen.forEach(z => text(...z)); // zuletzt, damit keine Linie darüber läuft
  const r0 = rahmenVon(el, H), vorn = l.art === 'aussen' ? 'vorne' : 'hinten', g = (x) => biegewinkelText(x);
  text('Zurückspringendes Ende', V2([(Math.min(Q1[0], Q2[0]) + W[0]) / 2, 0])[0], r0.minY - 0.3 * H, { hoehe: H * 0.85 });
  const zeilen = [`Biegewinkel: Mitte ${g(l.mitte)} nach ${vorn}${s ? `, vom Eckpunkt zur Querkantung ${g(s[0])} (${l.seiten[0]}) und ${g(s[1])} (${l.seiten[1]}) nach ${vorn}` : ''}`,
    `Nach hinten: Querkantung ${g(l.quer)}, Umschläge ${LEISTE_UM} zurück und offen, Abkantung 18 zuletzt am Bau, Lasche 90°, Einhang 30 mit 140°`];
  zeilen.forEach((t, i) => text(t, r0.minX + H / 2, r0.minY - (2 + i * 1.2) * H, { links: true, hoehe: H * 0.68 }));
  return { elemente: el, rahmen: rahmenVon(el, H) };
}
/** Alle Bleche und Leisten in voller Größe untereinander, für die DXF */
function blecheCad(e) {
  const el = [];
  let y = 0;
  const dazu = (d, name) => {
    const dy = y - d.rahmen.maxY - 120, S = (p) => [p[0] - d.rahmen.minX, p[1] + dy];
    el.push({ typ: 'text', ebene: 'TEXT', x: 0, y: y - 40, text: name, winkel: 0, hoehe: 30, links: true });
    for (const t of d.elemente) el.push(t.punkte ? { ...t, punkte: t.punkte.map(S) } : { ...t, x: t.x - d.rahmen.minX, y: t.y + dy });
    y = d.rahmen.minY + dy - 200;
  };
  for (const g of e.gruppen) dazu(blechBild(e, g, true), blechName(g));
  for (const l of e.leisten) dazu(leisteBild(e, l), `${l.name}: ${l.stueck} Stück`);
  return el;
}
const blechName = (g) => `${g.art === 'anschluss' ? 'Wandanschlussblech' : 'Blech'} ${g.nummern.join(', ')}: ${g.nummern.length} Stück, außen ${zahl(g.L)}, innen ${zahl(g.innen)}. Links ${seite(g.links)}, rechts ${seite(g.rechts)}`;

// ---------- weitere Seiten im PDF ----------
const JE_SEITE = 26, HOCH = 1640;
function listenSeiten(e) {
  const seiten = [], n = Math.max(1, Math.ceil(e.gruppen.length / JE_SEITE)), { w } = e;
  for (let i = 0; i < n; i++) seiten.push((ctx) => {
    titel(ctx, 'Blechliste Attika' + (n > 1 ? ` (${i + 1} von ${n})` : ''), 'Maße in mm, Blick auf die Oberseite, außen oben');
    tabelle(ctx, 90, 130, [['Blech', 240], ['Stück', 110, 1], ['außen', 150, 1], ['innen', 150, 1], ['über alles', 180, 1], ['linkes Ende', 400], ['rechtes Ende', 400]],
      e.gruppen.slice(i * JE_SEITE, (i + 1) * JE_SEITE).map(g => { const t = g.nummern.join(', '); return [(t.length > 14 ? t.slice(0, 13) + '…' : t) + (g.art === 'anschluss' ? ' (Wand)' : ''), g.nummern.length, zahl(g.L), zahl(g.innen), zahl(g.breit), seite(g.links), seite(g.rechts)]; }), 26);
    if (i) return;
    const x = 1810, h = e.halter;
    let y = tabelle(ctx, x, 130, [['Schiebleisten', 520], ['Stück', 130, 1], ['breit', 140, 1], ['lang', 160, 1]], e.leisten.map(l => [l.name, l.stueck, zahl(l.breite), zahl(l.laenge)]), 28);
    y = tabelle(ctx, x, y + 30, [['Halter', 720], ['Menge', 230, 1]], h.punkte ? [['Stahl verzinkt 70 x 2 mit Langlöchern', `${h.punkte.length} Stück`], ['Abstand im Eckbereich höchstens', `${zahl(h.abstandEck / 10)} cm`], ['Abstand im Randbereich höchstens', `${zahl(h.abstandRand / 10)} cm`], ['Eckbereich ab der Ecke', `${laenge(h.eckbereich)} m`]]
      : [[h.name.replace('Einhangblech ', 'Einhang '), `${laenge(h.meter)} m`], ...(h.auslastung ? [['Auslastung im Eckbereich', `${Math.round(h.auslastung * 100)} %`]] : [])], 26);
    absaetze(ctx, [
      [`Arm mit Laschen: ${LASCHE} mm, außen am Eck nach hinten, innen nach vorne. Der andere Arm hat keine Laschen, seine Schenkel liegen davor.`],
      [`Umschläge für die Schiebleiste ${zahl(w.leiste)} mm nach vorne, offen lassen, nicht zudrücken.`],
      ['Halter: vordere Schraube 2 cm hinter der Außenkante, je Stoß und je Ecke ein Halter. Vorbemessung, ersetzt keinen Standsicherheitsnachweis.'],
      ...(e.anschluss ? [[`Hauswand: Blech ${zahl(e.anschluss.hoehe)} mm hochkanten, rechtwinklig zum Kopf gemessen. Darüber Kappleiste, ${laenge(e.anschluss.kapp)} m, überdeckt mindestens ${KAPPLEISTE.ueberdeckung} mm, befestigt alle ${KAPPLEISTE.abstand} mm. „(Wand)“ = Wandanschlussblech.`]] : []),
      ...e.hinweise.map(t => [t.text, t.art === 'warnung' ? '#b3261e' : t.art === 'gut' ? '#1b7a2a' : '#111111'])], x, y + 50, 1060);
  });
  return seiten;
}
/** Zusätzliche PDF-Seiten: Blechliste, dann je Seite vier Abwicklungen. zeichnen = verwahrungZeichnen */
export function attikaSeiten(d, zeichnen) {
  const e = d.ergebnis, teile = [...e.gruppen.map(g => [`${g.art === 'anschluss' ? 'Wandanschlussblech' : 'Blech'} ${g.nummern.length > 8 ? g.nummern.slice(0, 8).join(', ') + ' …' : g.nummern.join(', ')}: ${g.nummern.length} Stück`, `links ${seite(g.links)}, rechts ${seite(g.rechts)}`, () => blechBild(e, g)]), ...e.leisten.flatMap(l => [[`${l.name}: ${l.stueck} Stück`, l.punkte ? 'Waagrecht alle Maße ab dem vorspringenden Eckpunkt auf der Mitte' : '', () => leisteBild(e, l)], ...(l.punkte ? [[`${l.name}: Maße der Enden`, 'Vergrößert, Winkel zum Anreißen', () => leisteEnden(l)]] : [])])];
  const n = Math.ceil(teile.length / 4);
  return [...listenSeiten(e), ...Array.from({ length: n }, (_, s) => (ctx) => {
    titel(ctx, 'Abwicklungen Attika' + (n > 1 ? ` (${s + 1} von ${n})` : ''), 'Schwarz schneiden, rot kanten: durchgezogen nach vorne, gestrichelt nach hinten, blau Quetschfalte. Maße in mm, ohne Biegekorrektur');
    teile.slice(s * 4, s * 4 + 4).forEach(([name, wo, bauen], i) => {
      const b = bauen(), x = 90 + (i % 2) * 1410, y = 120 + (i >> 1) * 770, br = 1350, ho = (HOCH - 120) / 2 - 90, f = Math.min(br / (b.rahmen.maxX - b.rahmen.minX), (ho - 90) / (b.rahmen.maxY - b.rahmen.minY));
      ctx.setLineDash([]); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#1f3a5f'; ctx.font = 'bold 36px sans-serif'; ctx.fillText(name, x, y + 20); ctx.fillStyle = '#555b66'; ctx.font = '27px sans-serif'; ctx.fillText(wo, x, y + 60);
      ctx.save(); ctx.translate(x + br / 2, y + 90 + (ho - 90) / 2); zeichnen(ctx, b, f, 0.8); ctx.restore();
    });
  })];
}
