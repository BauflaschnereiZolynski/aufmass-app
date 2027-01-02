// v89: Plan, PDF-Seiten und 3D-Flächen zur Kaminverwahrung im Ziegeldach und zur Kaminverkleidung. Die Bleche rechnet ziegelkamin.js.
import { ziegelkaminRechnen, verwahrung, verkleidung, kiemen } from './ziegelkamin.js';
import { blechElemente, rahmenVon, verschoben } from './kaminblech.js';
import { blechSeite } from './kaminblechbild.js';

const PI = Math.PI;
const z1 = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
/** Zuschnitt eines Blechs, Breite und Höhe auf ganze mm aufgerundet */
export const zuschnitt = (s) => [0, 1].map(i => { const q = s.kontur.map(p => p[i]); return Math.ceil(Math.max(...q) - Math.min(...q) - 0.05); });

/** Kopfzeilen: Maße am Bau und Biegewinkel (0 = gerade) */
function zeilen(e, w) {
  const m = e.m, grad = (x) => `${Math.ceil(x - 1e-6)}°`;
  if (e.teil === 'verkleidung') return [
    `Kaminstein ${z1(w.breite)} x ${z1(w.tiefe)} cm, Dach ${z1(w.neigung)}°. Außen ${z1(m.B / 10)} breit, ${z1(m.D / 10)} tief (Seitenteil).${w.gemessen > 0 ? ` Vorne gemessen ${z1(w.gemessen)} cm.` : ''} Oben 19 nach außen, 46 nach unten, Ecken stumpf.`,
    'Seitenteil 17 um die Ecke, 13 zurück. Vorder- und Rückteil hängen mit 15 ein. Unten 20 mit 35° nach innen, Umschlag 15. Abdeckung 50, unten 15 mit 125°.'];
  return [
    `Kaminstein ${z1(w.breite)} x ${z1(w.tiefe)} cm, Dach ${z1(w.neigung)}°, ${w.zugabe > 0 ? `${z1(w.daemmung * 10)} mm Dämmung, Zugabe ${z1(w.zugabe * 10)} je Seite` : `rundum ${z1(w.daemmung * 10)} mm Dämmung`}. Verwahrung ${z1(m.B / 10)} x ${z1(m.tief / 10)} cm. N1 ${z1(w.n1)}, K ${z1(w.k)} ${e.neben ? 'neben' : 'vor'} dem Kamin, V1 ${z1(w.v1)} cm, V2 ${z1(w.v2)}°.`,
    `Biegewinkel: Nackenblech am Kamin ${grad(e.biegung.nacken)}, Brustblech am Kamin ${grad(e.biegung.brust)}, beide als Radius 30. Knick ${grad(e.biegung.knick)}${e.neben ? ', dort Quetschfalte nach hinten in der Aufkantung' : ' in Brust- und Seitenblech'}.` + (e.stoss ? ` Seitenbleche am Stoß ${e.UEB} mm ineinander stecken.` : '') + (w.stuetz > 0 ? ` Stützlatte: Oberkante ${z1(w.stuetz)} cm ab Kaminstein hinten.` : '')];
}

/** Bleche in Spalten anordnen: [[Blech unten, Blech darüber], ...]. Liefert Elemente und Rahmen */
function anordnen(spalten, H, mitText) {
  const el = []; let x = 0;
  const mitte = Math.max(...spalten.map(sp => sp.reduce((s, b) => { const r = rahmenVon(blechElemente({ ...b, hin: [] }, H)); return s + r.maxY - r.minY + 4.5 * H; }, 0)));
  for (const sp of spalten) {
    const teile = sp.map(s => { const e = blechElemente({ ...s, hin: mitText ? s.hin : [] }, H), r = rahmenVon(e); return { s, e, r, h: r.maxY - r.minY + 4.5 * H }; }), name = (s) => `${s.nr}  ${s.name}, ${zuschnitt(s).join(' x ')}`, b = Math.max(...teile.map(t => { const k = t.s.kontur.map(p => p[0]), m = (Math.min(...k) + Math.max(...k)) / 2 - (t.r.minX + t.r.maxX) / 2; return Math.max(t.r.maxX - t.r.minX, 2 * Math.abs(m) + name(t.s).length * 0.85 * H); })); // die Unterschrift zählt mit
    const frei = (mitte - teile.reduce((a, t) => a + t.h, 0)) / (teile.length + 1); let y = frei;
    for (const t of teile) {
      const xs = t.s.kontur.map(p => p[0]), dx = x + b / 2 - (t.r.minX + t.r.maxX) / 2, dy = y + 4.5 * H - t.r.minY;
      el.push(...verschoben(t.e, dx, dy), { typ: 'text', ebene: 'TEXT', x: (Math.min(...xs) + Math.max(...xs)) / 2 + dx, y: y + 2.4 * H, text: name(t.s), winkel: 0, hoehe: 1.25 * H });
      y += t.h + frei;
    }
    x += b + 2 * H;
  }
  return el;
}

/** Der Plan als Zeichnung: {elemente, rahmen, cadBleche, ergebnis} in mm. Querformat, so groß wie das Blatt es zulässt */
export function ziegelkaminplan(w) {
  const e = ziegelkaminRechnen(w), b = e.bleche, n = b.length;
  const wahl = e.teil === 'verkleidung' ? [[[b[0]], [b[1]], [b[2]], [b[3]], [b[4]]], [[b[0], b[2]], [b[1], b[3]], [b[4]]], [[b[2], b[0]], [b[4]], [b[3], b[1]]]]
    : e.stoss ? [[[b[0], b[1]], [b[5], b[4]], [b[2], b[3]]], [[b[0]], [b[1]], [b[5], b[4]], [b[2]], [b[3]]]] : [[[b[0]], [b[3], b[2]], [b[1]]], [[b[0]], [b[3]], [b[2]], [b[1]]]];
  let best = null;
  for (const sp of wahl) {
    let H = 20, el, r;
    for (let i = 0; i < 6; i++) { el = anordnen(sp, H, !e.stoss); r = rahmenVon(el); H = Math.max((r.maxX - r.minX) / 2810, (r.maxY - r.minY + 7 * H) / 1690) * 20; } // 2 mm hohe Ziffern auf dem Blatt
    if (!best || H < best.H) best = { H, sp };
  }
  const { H, sp } = best, el = anordnen(sp, H, !e.stoss), r = rahmenVon(el), txt = zeilen(e, w), breit = 2810 * H / 20;
  const mx = (r.minX + r.maxX) / 2, text = (t, i) => { const h = Math.min(1.1 * H, breit / t.length / 0.7); el.push({ typ: 'text', ebene: 'TEXT', x: mx - breit / 2, y: r.minY - (i + 1) * 2.2 * H, text: t, winkel: 0, hoehe: h, links: true }); };
  txt.forEach(text);
  const rahmen = { minX: Math.min(r.minX, mx - breit / 2), maxX: Math.max(r.maxX, mx + breit / 2), minY: r.minY - (txt.length + 0.9) * 2.2 * H, maxY: r.maxY + 0.5 * H };
  return { elemente: el, rahmen, ergebnis: e, werte: w, bleche: b, anzahl: n };
}

const LINIEN = (oben, falte) => `Schwarz schneiden, rot kanten${falte ? ', blau Quetschfalte' : ''}. Durchgezogen zum Betrachter, gestrichelt nach hinten. Blick auf die Außenseite${oben ? ', oben = ' + oben : ''}. Maße in mm, ohne Biegeabzug.`;
/** Seiten im PDF: Bleche groß, darunter Hinweise zur Fertigung */
export function ziegelkaminSeiten(d) {
  const e = d.ergebnis, art = (...t) => e.bleche.filter(s => t.some(x => s.name.startsWith(x))), seite = (name, bleche, text, oben) => (ctx) => blechSeite(ctx, name, bleche, text, LINIEN(oben, bleche.some(s => s.falt.length)), !e.stoss), m = e.m, hin = (t) => e.hinweise.filter(x => t.test(x)).join(' ');
  if (e.teil === 'verkleidung') return [
    seite('Kaminverkleidung: Vorder- und Rückteil', art('Vorder', 'Rück'), `Je 1 Stück. Seitlich 15 nach außen umschlagen, in die 13 vom Seitenteil einhängen. Kiemen je ${kiemen(m.B).n}, 30 breit, 30 Abstand, 12,5 unter der oberen Kantung. ${hin(/Abstand zum/)}`, ''),
    seite('Kaminverkleidung: Seitenteile', art('Seiten'), `Um die Ecke 17, dann 13 zurück. Kiemen je ${kiemen(m.D).n}, 30 breit, 30 Abstand, 12,5 unter der oberen Kantung. Untere Ecken: Länge des schrägen Schnitts auf der Kantlinie gemessen. ${hin(/Kaminfix/)}`, ''),
    seite('Kaminverkleidung: Abdeckung', art('Abdeckung'), 'Ohne Gefälle. 50 nach unten, 15 mit 125° nach innen. Lasche 15 in der Ecke nach innen, je Ecke 1 Niete. Löcher rundum 12 kleiner ausschneiden und aufbördeln, die Maße gelten für das fertige Loch.', 'hinten')];
  const fertig = zeilen(e, d.werte)[1], art2 = e.stoss ? [seite('Kaminverwahrung Ziegeldach: Seitenbleche links', art('Seitenblech links'), `Unteres Blech am Stoß oben 145, oberes 140: Das obere steckt im unteren, Überdeckung ${e.UEB} mm. ${hin(/Stöße/)} Wasserfalz 20 nach oben umlegen.`, 'First'), seite('Kaminverwahrung Ziegeldach: Seitenbleche rechts', art('Seitenblech rechts'), 'Spiegelbildlich zu links.', 'First')]
    : [seite('Kaminverwahrung Ziegeldach: Seitenbleche', art('Seiten'), 'Wasserfalz 20 nach oben umlegen. Vorn 20 nach hinten umschlagen.' + (e.neben ? ' Quetschfalte am Knick nach hinten legen.' : ''), 'First')];
  return [...art2, seite('Kaminverwahrung Ziegeldach: Nackenblech', art('Nacken'), fertig + ' Falz zur Seite 6,5 + 6,5 (liegt oben).', 'First'), seite('Kaminverwahrung Ziegeldach: Brustblech', art('Brust'), `Falz zur Seite 6,5, das Seitenblech liegt mit 13 darüber. ${hin(/Auflage|aufliegen/)} ${hin(/Zwischenlatten/)}`, 'First')];
}

// ---------- 3D: x nach rechts, y zum First, z nach oben. Farbe je Fläche, ohne Farbe = Blech ----------
const STEIN = '#b0a79b', ZIEGEL = '#b5654a', DUNKEL = '#3a3a3a', DAEMM = '#e3cf7a';
const mit = (f, farbe) => Object.assign(f, { farbe });
const quader = (x0, x1, y0, y1, u, o, farbe) => { const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; return [...q.map((a, i) => { const b = q[(i + 1) % 4]; return mit([[...a, u(a[1])], [...b, u(b[1])], [...b, o(b[1])], [...a, o(a[1])]], farbe); }), mit(q.map(a => [...a, o(a[1])]), farbe)]; };

function verwahrungFlaechen(w) {
  const e = verwahrung(w), { A, WB, Av, B, tief, stein, DAE, N, Lu, kk, TS, H, Hv, Hf, tl, tv, R } = e.m, f = [], cB = [Math.cos(WB), Math.sin(WB)], cA = [Math.cos(A), Math.sin(A)];
  // Punkt auf dem Blech: s entlang der Dachlinie ab Kaminvorderkante. Unter dem Knick gilt V2, darüber die Dachneigung
  const P = (s) => { if (kk <= 0) { if (s >= kk) return [s * cA[0], s * cA[1]]; return [kk * cA[0] + (s - kk) * cB[0], kk * cA[1] + (s - kk) * cB[1]]; } if (s <= kk) return [s * cB[0], s * cB[1]]; return [kk * cB[0] + (s - kk) * cA[0], kk * cB[1] + (s - kk) * cA[1]]; };
  // kurze Streifen gehören zum Radius und bekommen keine Kantenlinien
  const band = (x0, x1, linie, farbe, rund) => linie.slice(1).forEach((q, i) => f.push(Object.assign(mit([[x0, ...linie[i]], [x1, ...linie[i]], [x1, ...q], [x0, ...q]], farbe), rund && Math.hypot(q[0] - linie[i][0], q[1] - linie[i][1]) < R / 2 ? { glatt: true } : {}))), a = e.m.a;
  const C = P(TS), oben = C[1] + Hv, vorn = Hf;
  // Brust: Auslauf, Knick, Radius 30, Aufkantung. Nacken ebenso, nach hinten
  const bogen = (m, von, bis) => Array.from({ length: 7 }, (_, i) => [m[0] + R * Math.cos(von + (bis - von) * i / 6), m[1] + R * Math.sin(von + (bis - von) * i / 6)]);
  const pv = P(-tv), pn = P(TS + tl);
  band(0, B, [P(-Lu), ...(kk < 0 ? [P(kk)] : []), pv, ...bogen([pv[0] - R * Math.sin(Av), pv[1] + R * Math.cos(Av)], Av - PI / 2, 0), [0, vorn]], null, true);
  band(0, B, [[tief, oben], ...bogen([pn[0] - R * Math.sin(A), pn[1] + R * Math.cos(A)], PI, 1.5 * PI + A), P(TS + N)], null, true);
  for (const [x0, x1, x] of [[-a, 0, 0], [B, B + a, B]]) {
    band(x0, x1, [P(-Lu), P(kk), P(TS + N)]);
    const k = P(kk), kn = kk > 0 ? [k, [k[0], vorn + k[0] * (oben - vorn) / tief]] : null; // Aufkantung, am Knick in zwei Flächen
    for (const [u, o] of kn ? [[[[0, 0], k], [[0, vorn], kn[1]]], [[k, C], [kn[1], [tief, oben]]]] : [[[[0, 0], C], [[0, vorn], [tief, oben]]]]) f.push([[x, ...u[0]], [x, ...u[1]], [x, ...o[1]], [x, ...o[0]]]);
  }
  const hoch = oben + Math.max(stein[0], stein[1]) * 0.22, sohle = (y) => C[1] * y / tief - 60;
  f.push(...quader(DAE, B - DAE, DAE, tief - DAE, sohle, () => hoch, STEIN), ...quader(1, B - 1, 1, tief - 1, sohle, (y) => vorn + y * (oben - vorn) / tief - 4, DAEMM));
  // Ziegel: links bis an den Wasserlauf, vorne unter dem Brustblech, hinten über dem Nackenblech. Rechts weggelassen, dort sieht man das Blech
  const ende = P(-Lu), t = cA[1] / cA[0], rand = 260, D = (y, h) => ende[1] - 2 + (y - ende[0]) * t + h, platte = (x0, x1, y0, y1, h) => f.push(...quader(x0, x1, y0, y1, (y) => D(y, h - 22), (y) => D(y, h), ZIEGEL));
  const auf = P(Math.max(kk, 0))[1] - D(P(Math.max(kk, 0))[0], 0), y1 = P(TS + N)[0]; // Blechebene über der Ziegelebene vorne
  const h = Math.max(auf + 25, 0), blech = (y) => ende[1] + (y - ende[0]) * cB[1] / cB[0] - 4, xr = B + a + rand * 0.4; // der Ziegel vor der Brust liegt flacher, das Blech darauf
  platte(-a - rand, -40, ende[0] - 160, y1 + 160, h); platte(-40, xr, ende[0] - 160, ende[0], 0);
  f.push(...quader(-40, xr, ende[0], Math.min(P(kk)[0], -5), (y) => blech(y) - 22, blech, ZIEGEL));
  platte(-40, xr, y1 - Math.min(100, N * 0.3), y1 + 160, h);
  return f;
}

function verkleidungFlaechen(w) {
  const e = verkleidung(w), { A, B, D, stein, ZT, kv, kh, ks0, qB, qT } = e.m, t = Math.tan(A), f = [], F = 5, y0 = F, y1 = D - F, V = 2.5;
  const unten = (y) => y * t + ks0, seite = (x) => { f.push([[x, 0, unten(0)], [x, D, unten(D)], [x, D, ZT], [x, 0, ZT]]); };
  f.push([[0, y0, kv], [B, y0, kv], [B, y0, ZT], [0, y0, ZT]], [[0, y1, kh], [B, y1, kh], [B, y1, ZT], [0, y1, ZT]]); seite(0); seite(B);
  // großer Falz der Seitenteile, 17 um die Ecke
  for (const [y, u] of [[0, unten(0)], [D, unten(D)]]) for (const [x, v] of [[0, 1], [B, -1]]) f.push([[x, y, u], [x + v * 17, y, u], [x + v * 17, y, ZT], [x, y, ZT]]);
  // oben 19 nach außen und 46 nach unten, darüber die Abdeckung mit 50
  const ax = (qB - B) / 2, ay = (qT - (D - 2 * F)) / 2 - F, ring = (r, h0, h1) => { const q = [[-r[0], -r[1]], [B + r[0], -r[1]], [B + r[0], D + r[1]], [-r[0], D + r[1]]]; q.forEach((a, i) => { const b = q[(i + 1) % 4]; f.push([[...a, h0], [...b, h0], [...b, h1], [...a, h1]]); }); return q; };
  ring([19, 14], ZT - 46, ZT); const dk = ZT + 2, q = ring([ax, ay], dk - 50, dk); f.push(q.map(p => [...p, dk]));
  const kreis = (x, y, r, n = 20) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(2 * PI * i / n), y + r * Math.sin(2 * PI * i / n)]);
  for (const l of e.bleche[4].loecher) {
    const x = l.x - ax, y = l.y - ay, k = l.r - (l.b ? 0 : 0), rund = l.b ? [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([a, b, n]) => Array.from({ length: 5 }, (_, i) => { const g = PI / 2 * (n + i / 4); return [x + a * (l.b / 2 - k) + k * Math.cos(g), y + b * (l.t / 2 - k) + k * Math.sin(g)]; })) : kreis(x, y, k);
    f.push(mit(rund.map(p => [...p, dk + 1]), DUNKEL)); rund.forEach((a, i) => { const b = rund[(i + 1) % rund.length]; f.push([[...a, dk], [...b, dk], [...b, dk + 12], [...a, dk + 12]]); });
  }
  for (const [b, leg] of [[B, [(u, z) => [u, y0 - V, z], (u, z) => [u, y1 + V, z]]], [D, [(u, z) => [-V, u, z], (u, z) => [B + V, u, z]]]]) {
    const { n, rand } = kiemen(b); // unter der Abdeckung, von schräg unten zu sehen
    for (const g of leg) for (let i = 0; i < n; i++) { const u = rand + 60 * i; f.push(mit([g(u, ZT - 16), g(u + 30, ZT - 16), g(u + 30, ZT - 9), g(u, ZT - 9)], DUNKEL)); }
  }
  const rx = (B - stein[0]) / 2, ry = (D - stein[1]) / 2, um = Math.max(B, D) * 0.45;
  f.push(...quader(rx, B - rx, ry, D - ry, (y) => y * t, () => ZT - 60, STEIN), ...quader(-um, B + um, -um, D + um, (y) => y * t - 25, (y) => y * t, ZIEGEL));
  return f;
}
export const ziegelkaminFlaechen = (w) => (w.teil === 'verkleidung' ? verkleidungFlaechen(w) : verwahrungFlaechen(w));
