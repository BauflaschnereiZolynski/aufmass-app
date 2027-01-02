// v89 (Stefan, 02.01.2027): Kamin im Ziegeldach. Zwei Vorlagen: die Verwahrung (Entwurf V14) und die Verkleidung (Entwurf V5).
// Alle Maße hier in mm, Blick auf die Außenseite, y zum First bzw. nach oben. Zuschnitt = Summe der Außenmaße, ohne Biegeabzug.
//
// Verwahrung: Nackenblech einteilig, hinten und vorne Radius 30 über die ganze Breite. Die Naht hinten läuft neben dem Nacken hoch.
// Liegefalz 8: Blech 1 bekommt 1 x Zugabe, Blech 2 (liegt oben) 2 x. Oben kein Wasserfalz, alle Bleche enden auf gleicher Höhe.
// Knick an der Unterkante der ersten Latte, vor der kein Ziegel mehr durchläuft: vor dem Kamin im Brust- und Seitenblech,
// neben dem Kamin nur im Seitenblech, dort mit Quetschfalte in der Aufkantung.
// Verkleidung: Die Seitenteile tragen den großen Falz (17 um die Ecke, 13 zurück), Vorder- und Rückteil hängen mit 15 ein.

import { kurve, lage, blech, gespiegelt, kreuzt } from './kaminblech.js';

const G = Math.PI / 180, PI = Math.PI;
const r_ = (w, l = 1) => [Math.cos(w) * l, Math.sin(w) * l];
const plus = (a, b, f = 1) => [a[0] + b[0] * f, a[1] + b[1] * f];
const zugLaenge = (q) => q.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - q[i][0], p[1] - q[i][1]), 0);
const text1 = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

/** Maße im Fenster: [Schlüssel, Bezeichnung, Einheit, nur bei]. Längen in cm. Ohne Vorgabe im Standard fragt die App das Maß ab. */
export const ZK_MASSE = {
  verwahrung: [
    ['breite', 'Kaminstein Breite', 'cm'], ['tiefe', 'Kaminstein Tiefe, waagrecht', 'cm'], ['neigung', 'Dachneigung', '°'], ['k', 'K: Kaminvorderkante bis Knick', 'cm'],
    ['n1', 'N1: Nackenblech ab Kamin nach oben', 'cm'], ['n2', 'N2: Winkel Nackenblech, leer = wie Dach', '°'],
    ['v1', 'V1: Blech vorne ab Kamin nach unten', 'cm'], ['v2', 'V2: Winkel Brustblech zur Waagrechten', '°'],
    ['daemmung', 'Dämmung, rundum', 'cm'], ['lattweite', 'Lattweite', 'cm'],
  ],
  verkleidung: [
    ['breite', 'Kaminstein Breite', 'cm'], ['tiefe', 'Kaminstein Tiefe', 'cm'], ['neigung', 'Dachneigung', '°'], ['hoehe', 'Höhe Vorderteil, sichtbar', 'cm'],
    ['daemmung', 'Dämmung, rundum', 'cm'], ['streifen', 'Klebestreifen Kaminfix, Dicke', 'cm'],
    ['loch', 'Loch Durchmesser', 'cm', 'rund'], ['loch', 'Löcher Durchmesser', 'cm', 'mehrere'], ['anzahl', 'Anzahl Löcher', 'Stück', 'mehrere'], ['abstand', 'Mitte bis Mitte', 'cm', 'mehrere'],
    ['lochB', 'Loch Breite', 'cm', 'eckig'], ['lochT', 'Loch Tiefe', 'cm', 'eckig'], ['lochR', 'Radius der Ecken', 'cm', 'eckig'],
  ],
};
export const ZK_STANDARD = { verwahrung: { knick: 'vor', daemmung: 2.25, lattweite: 34.5 }, verkleidung: { lochform: 'rund', daemmung: 2, streifen: 2 } };
export const ZK_NAME = { verwahrung: 'Kaminverwahrung Ziegeldach', verkleidung: 'Kaminverkleidung' };
export const KNICK = { vor: 'vor dem Kamin (Richtung Traufe)', neben: 'neben dem Kamin (Richtung First)' };
export const LOCHFORM = { rund: 'rund, ein Loch', mehrere: 'rund, mehrere Löcher', eckig: 'Rechteck, runde Ecken' };
export const zkMasse = (w) => ZK_MASSE[w.teil].filter(([, , , nur]) => !nur || nur === w.lochform);
export const zkFehlt = (w) => zkMasse(w).filter(([k]) => k !== 'n2' && !(Number.isFinite(w[k]) && w[k] > 0)).map(([, name]) => name.split(':')[0].split(',')[0]);

// ---------- Verwahrung ----------
const FREI = 40, DECK = 100, WASSER = 20, AUF = 165, RAD = 30, ZUG = 6.5, EIN = 20, SOHLE = 150, STOSS_AB = 1400; // 20 + 100 + 40 + 165 = Zuschnitt 325
export const ueberdeckung = (neigung) => (neigung >= 22 ? 100 : 150); // Seitenbleche untereinander, Klempnerfachregel 4.9.3.1

/** Vieleck an der Halbebene f(p) >= 0 abschneiden */
const kappen = (q, f) => q.flatMap((p, i) => {
  const b = q[(i + 1) % q.length], u = f(p), v = f(b), aus = u >= -1e-9 ? [p] : [];
  if ((u > 1e-9 && v < -1e-9) || (u < -1e-9 && v > 1e-9)) aus.push([p[0] + (b[0] - p[0]) * u / (u - v), p[1] + (b[1] - p[1]) * u / (u - v)]);
  return aus;
});
/** Offenen Linienzug an f(p) >= 0 abschneiden, liefert die Stücke */
function kappenLinie(q, f) {
  const aus = []; let st = [];
  q.forEach((p, i) => {
    if (i) { const a = q[i - 1], u = f(a), v = f(p); if ((u > 1e-9 && v < -1e-9) || (u < -1e-9 && v > 1e-9)) { st.push([a[0] + (p[0] - a[0]) * u / (u - v), a[1] + (p[1] - a[1]) * u / (u - v)]); if (v < 0) { aus.push(st); st = []; } } }
    if (f(p) >= -1e-9) st.push(p); else if (st.length) { aus.push(st); st = []; }
  });
  if (st.length) aus.push(st);
  return aus.filter(s => s.length > 1 && zugLaenge(s) > 1);
}
const ohneDoppelte = (q) => q.filter((p, i) => { const a = q[(i + q.length - 1) % q.length]; return Math.hypot(p[0] - a[0], p[1] - a[1]) > 1e-4; });

export function verwahrung(w) {
  const A = w.neigung * G, ca = Math.cos(A), sa = Math.sin(A), neben = w.knick === 'neben', stein = [w.breite * 10, w.tiefe * 10], DAE = w.daemmung * 10, B = stein[0] + 2 * DAE, tief = stein[1] + 2 * DAE;
  const N = w.n1 * 10, K = w.k * 10, Lu = w.v1 * 10, WB = w.v2 * G, LW = w.lattweite * 10, a = FREI + DECK, R = RAD, z = ZUG, H = AUF, Hv = H / ca, T = tief / ca;
  if (w.neigung < 7 || w.neigung > 65) throw new Error('Die Dachneigung muss zwischen 7° und 65° liegen.');
  if (w.v2 >= w.neigung) throw new Error('V2 muss kleiner sein als die Dachneigung: Das Blech steigt ab dem Knick auf den Ziegel.');
  if (w.n2 > 0 && Math.abs(w.n2 - w.neigung) > 0.5) throw new Error('N2 weicht von der Dachneigung ab. Dann braucht das Seitenblech hinten einen Knick, den die App noch nicht rechnet.');
  // Am Kamin vorne gilt der Winkel des Brustblechs, wenn der Knick neben dem Kamin liegt
  const Av = neben ? WB : A, om = PI / 2 + Av, Hf = H / Math.cos(Av), tv = R * Math.tan((PI - om) / 2), mv = 2 * tv - R * (PI - om), bogenV = R * (PI - om);
  const tl = R / Math.tan((PI / 2 - A) / 2), bogenH = R * (PI / 2 + A);
  const kk = neben ? K * ca / Math.cos(WB) : -K, TS = neben ? T - K + kk : T; // Knick und Kaminhinterkante im Blech, gemessen ab Kaminvorderkante
  if (!neben && K >= Lu - 20) throw new Error('V1 muss länger sein als K: Das Blech endet erst hinter dem Knick auf dem Ziegel.');
  if (neben && K > T - 50) throw new Error('K ist zu groß: Der Knick liegt hinter dem Kamin.');
  if (Lu < tv + 60) throw new Error(`V1 ist zu kurz, nötig sind mindestens ${text1(Math.ceil(tv + 60) / 10)} cm.`);
  if (N < tl + 30) throw new Error(`N1 ist zu kurz für den Radius 30, nötig sind mindestens ${text1(Math.ceil(tl + 30) / 10)} cm.`);
  const C = [0, TS], W = plus(C, r_(A, Hv)), P3 = r_(Av, Hf), xl = -a - WASSER, yT = TS + N, hinweise = [];

  // ---- Seitenblech links
  const vorn = (b) => lage(kurve(om, b, b, Lu - 10, Hf, R - b), [0, 0], 1.5 * PI, 1);
  const hinten = (b) => { const M = [R, TS + tl], en = [-sa, ca]; return [[b, yT - 4], ...Array.from({ length: 41 }, (_, i) => plus(M, r_(PI + (PI / 2 + A) * i / 40, R - b))), plus(plus(C, r_(A, Hv)), en, b)]; };
  const kurz = (q, v) => { q[q.length - 1] = plus(q[q.length - 1], r_(v), -3); return q; };
  const n0 = hinten(0), n1 = kurz(hinten(z), A), v0 = vorn(0), v1 = kurz(vorn(z), Av), v2 = kurz(vorn(2 * z), Av);
  n1[0] = [z, yT - 10];
  const s = blech('Seitenblech links', 1), rand = (p) => H - p[0];
  s.kontur = ohneDoppelte(kappen([[xl, yT - 4], [xl, -Lu], [-a, -Lu], [-a + 4, -Lu - EIN], [-4, -Lu - EIN], [0, -Lu], [0, -Lu + 4], ...v2, P3, W, ...n1.slice().reverse(), [0, yT - 4], [0, yT], [-4, yT + WASSER], [-a + 4, yT + WASSER], [-a, yT]], rand));
  const kante = (p, h) => kappenLinie(p, rand).map(q => ({ p: q, ...(h ? { hinten: true } : {}) })), knickLinie = kante([[xl, kk], [0, kk]]);
  s.kant = [...kante([[-a, -Lu], [-a, yT]]), ...kante([[0, -tv], [0, TS + tl]]), ...kante([[-a, -Lu], [0, -Lu]], 1), ...kante([[-a, yT], [0, yT]]), ...knickLinie, ...kante(n0), ...kante(v1, 1), ...kante(v0.filter(p => p[1] > -tv - 1e-6), 1)];
  s.hilf = [[[-FREI, -Lu], [-FREI, yT]]];
  let po = 0, falte = 0;
  if (neben) {
    const lam = Math.asin(Math.min(Math.sin((A + WB) / 2), (K * ca - 12) / H)), b0 = WB - lam, de = A - WB;
    if (!(lam > 0)) throw new Error('K ist zu klein: Die Quetschfalte hat neben dem Kamin keinen Platz.');
    po = H * Math.tan(A - lam); falte = H * Math.tan(de / 2);
    s.falt = [{ p: [[0, kk], [H, kk + H * Math.tan(b0 + de / 2)]] }, { p: [[0, kk], [H, kk + H * Math.tan(b0)]], hinten: true }];
  }
  const yu = -Lu - EIN, yo = yT + WASSER, lang = yo - yu, stoss = lang > STOSS_AB, UEB = ueberdeckung(w.neigung);
  const m = (p, q, wert, ab, seit) => ({ a: p, b: q, wert, ab, seit }), hin = (p, q, dx, t, dy = 0) => ({ p, q, dx, dy, t });
  const querMasse = (y, ab) => [m([xl, y], [-a, y], WASSER, ab, -1), m([-a, y], [-FREI, y], DECK, ab), m([-FREI, y], [0, y], FREI, ab), m([0, y], [H, y], H, ab), m([xl, y], [H, y], H - xl, ab + Math.sign(ab) * 3)];
  const bleche = [];
  const winkel = { c: [0, 0], r: 75, von: Av, bis: PI / 2, t: Math.round(90 - Av / G) + '°' };
  if (!stoss) {
    s.mass = [...querMasse(yu, -3), m([xl, yu], [xl, -Lu], EIN, 7, -1), m([xl, -Lu], [xl, 0], Lu, 3.5), ...(neben ? [m([xl, 0], [xl, kk], kk, 7)] : [m([xl, -K], [xl, 0], K, 7)]), m([xl, 0], [xl, TS], TS, 3.5), m([xl, TS], [xl, yT], N, 3.5), m([xl, yT], [xl, yo], WASSER, 7, 1),
      m([H, P3[1]], [H, W[1]], W[1] - P3[1], -3)];
    s.winkel = [winkel];
    s.hin = [hin([H * 0.5, TS * 0.75], [H, TS * 0.75], 6, 'Aufkantung am Kamin'), hin([-FREI / 2, TS * 0.5], [H, TS * 0.5], 6, 'Wasserlauf'), hin([-a + 20, TS * 0.3], [H, TS * 0.3], 6, 'unter den Ziegeln'), hin([-FREI * 2, kk], [H, kk], 6, 'Knick auf der Latte', neben ? -3 : -1), ...(neben ? [hin([H * 0.7, kk + po * 0.6], [H, kk + po], 6, 'Quetschfalte', 1)] : [])];
    bleche.push(s, gespiegelt(s, 'Seitenblech rechts', 2));
  } else {
    // Stoß an der Quetschfalte, sonst an der ersten Latte neben dem Kamin. Über der Aufkantung verläuft er schräg wie die Falte.
    const yS = neben ? kk : LW - K;
    if (yS < 20 || yS + UEB + po > TS - 20) throw new Error('Der Stoß im Seitenblech hat neben dem Kamin keinen Platz. Bitte K und die Lattweite prüfen.');
    const schr = (p) => po * Math.max(0, Math.min(1, p[0] / H)); // Grenze knickt an der Kaminkante
    const mitKnick = (q, zu) => q.flatMap((p, i) => { const b = q[(i + 1) % q.length]; if (!zu && i === q.length - 1) return [p]; const u = p[0], v = b[0]; return u * v < -1e-9 ? [p, [0, p[1] + (b[1] - p[1]) * u / (u - v)]] : [p]; });
    const teil = (name, nr, f, y0) => {
      const t = blech(name, nr);
      t.kontur = ohneDoppelte(kappen(mitKnick(s.kontur, true), f));
      // der Schnitt selbst knickt an der Kaminkante
      t.kontur = t.kontur.flatMap((p, i) => { const b = t.kontur[(i + 1) % t.kontur.length]; return p[0] * b[0] < -1e-9 && Math.abs(f(p)) < 1e-6 && Math.abs(f(b)) < 1e-6 ? [p, [0, y0]] : [p]; });
      t.kant = s.kant.filter(k => !(neben && knickLinie.includes(k))).flatMap(k => kappenLinie(mitKnick(k.p), f).map(p => ({ ...k, p })));
      return t;
    };
    const u = teil('Seitenblech links unten', 1, (p) => yS + UEB + schr(p) - p[1], yS + UEB), o = teil('Seitenblech links oben', 2, (p) => p[1] - yS - schr(p), yS);
    u.kant = u.kant.map(k => (k.p.length === 2 && k.p.every(p => Math.abs(p[0] + a) < 1e-6) ? { ...k, p: [[-a, -Lu], [-a - 5, yS + UEB]] } : k)); // konisch: oben 145 statt 140, das obere Blech steckt darin
    u.hilf = [[[-FREI, -Lu], [-FREI, yS + UEB]], [[xl, yS], [0, yS], [H, yS + po]]]; o.hilf = [[[-FREI, yS], [-FREI, yT]]];
    u.mass = [...querMasse(yu, -3), m([xl, yu], [xl, -Lu], EIN, 7, -1), m([xl, -Lu], [xl, 0], Lu, 3.5), m([xl, 0], [xl, yS + UEB], yS + UEB, 3.5), ...(neben ? [] : [m([xl, -K], [xl, 0], K, 7)]), m([-a - 5, yS + UEB], [0, yS + UEB], a + 5, 2.5), m([H, yS + po], [H, yS + po + UEB], UEB, -3)];
    o.mass = [m([-a, yS], [0, yS], a, -2.5), m([0, yS], [H, yS], H, -2.5), m([xl, yS], [H, yS], H - xl, -5.5), m([xl, yS], [xl, TS], TS - yS, 3.5), m([xl, TS], [xl, yT], N, 3.5), m([xl, yT], [xl, yo], WASSER, 7, 1)];
    u.winkel = [winkel];
    u.hin = [hin([-FREI * 2, yS], [H, yS], 6, 'bis hier reicht das obere Blech', neben ? -1 : -2), ...(neben ? [] : [hin([-FREI * 2, kk], [H, kk], 6, 'Knick auf der Latte', -1)])];
    o.hin = [hin([H * 0.5, TS * 0.8], [H, TS * 0.8], 6, 'Aufkantung am Kamin')];
    bleche.push(u, o, gespiegelt(u, 'Seitenblech rechts unten', 3), gespiegelt(o, 'Seitenblech rechts oben', 4));
  }

  // ---- Nackenblech, y = 0 am Ende des Radius auf dem Dach
  const k = blech('Nackenblech', bleche.length + 1), ko = N - tl, kb = -bogenH, ku = kb - (Hv - tl), re = [[B, ko], [B, ko - 4], [B + 2 * z, ko - 10], [B + 2 * z, ku + 3], [B, ku], [B - 6, ku]], E = B + 2 * z;
  k.kontur = [[4, ko + WASSER], [B - 4, ko + WASSER], ...re, ...re.slice().reverse().map(([x, y]) => [B - x, y])];
  k.kant = [{ p: [[0, ko], [B, ko]] }, { p: [[0, 0], [B, 0]] }, { p: [[0, kb], [B, kb]] }, ...[[0, -1], [B, 1]].flatMap(([x, v]) => [{ p: [[x + v * z, ko - 7], [x + v * z, ku + 3]], hinten: true }, { p: [[x, 0], [x, ku]], hinten: true }])];
  k.hilf = [[[0, ko], [0, 0]], [[B, ko], [B, 0]]];
  k.mass = [m([0, ko + WASSER], [B, ko + WASSER], B, 3), m([B, ko + WASSER], [E, ko + WASSER], 2 * z, 3, 1), m([E, ko], [E, ko + WASSER], WASSER, -6, 1), m([E, 0], [E, ko], ko, -3), m([E, kb], [E, 0], bogenH, -6), m([E, ku], [E, kb], kb - ku, -3), m([E, ku], [E, ko + WASSER], ko + WASSER - ku, -9)];
  k.hin = [hin([B * 0.2, kb / 2], [0, kb / 2], -5, 'Radius 30'), hin([B * 0.12, ko * 0.5], [0, ko * 0.5], -5, 'Dachfläche'), hin([B * 0.12, (ku + kb) / 2], [0, (ku + kb) / 2], -5, 'Aufkantung')];
  // ---- Brustblech
  const b = blech('Brustblech', bleche.length + 2), ho = Hf - mv, rb = [[B - 4, -Lu - EIN], [B, -Lu], [B, -Lu + 4], [B + z, -Lu + 10], [B + z, ho - 3], [B, ho]], xb = B + z;
  b.kontur = [...rb, ...rb.slice().reverse().map(([x, y]) => [B - x, y])];
  b.kant = [{ p: [[0, -Lu], [B, -Lu]], hinten: true }, { p: [[0, -Lu + 4], [0, ho - 3]] }, { p: [[B, -Lu + 4], [B, ho - 3]] }, { p: [[0, -tv], [B, -tv]] }, { p: [[0, bogenV - tv], [B, bogenV - tv]] }, ...(neben ? [] : [{ p: [[-z, -K], [xb, -K]] }])];
  b.mass = [m([0, -Lu - EIN], [B, -Lu - EIN], B, -3), m([-z, -Lu - EIN], [0, -Lu - EIN], z, -3, -1), m([xb, -Lu - EIN], [xb, -Lu], EIN, -6, -1), ...(neben || K <= tv ? [m([xb, -Lu], [xb, -tv], Lu - tv, -3)] : [m([xb, -Lu], [xb, -K], Lu - K, -3), m([xb, -K], [xb, -tv], K - tv, -6)]), m([xb, -tv], [xb, bogenV - tv], bogenV, -3), m([xb, bogenV - tv], [xb, ho], ho - bogenV + tv, -3), m([xb, -Lu - EIN], [xb, ho], ho + Lu + EIN, -9)];
  b.hin = [hin([B * 0.2, bogenV / 2 - tv], [0, bogenV / 2 - tv], -5, 'Radius 30'), hin([B * 0.12, ho * 0.75], [0, ho * 0.75], -5, 'Aufkantung', 1), ...(neben ? [] : [hin([B * 0.12, -K], [0, -K], -5, 'Knick auf der Latte', -1)]), hin([B * 0.12, -Lu * 0.75], [0, -Lu * 0.75], -5, 'auf dem Ziegel')];
  if (!neben && K <= tv + 5) throw new Error(`Der Knick liegt im Radius vor dem Kamin. K muss mehr als ${text1(Math.ceil(tv + 5) / 10)} cm sein, sonst liegt er neben dem Kamin.`);
  bleche.push(k, b);

  // Gegenprobe: gemeinsame Naht auf beiden Blechen gleich lang
  const naht = { vorn: [zugLaenge(v0) + 10, Lu + ho], hinten: [zugLaenge(n0) + 4, ko - ku] };
  for (const q of bleche) if (kreuzt(q.kontur)) throw new Error(`Die Maße passen nicht zusammen: Der Umriss von ${q.name} überschneidet sich.`);
  const mindV = w.neigung >= 22 ? 100 : w.neigung >= 15 ? 150 : 200, sohle = Hv - tl + R;
  if (w.breite > 100) hinweise.push('Kamin über 1 m breit: Die Fachregel verlangt hinten einen Keil oder Sattel. Diese Vorlage hat keinen.');
  if (w.neigung < 15) hinweise.push('Unter 15° Dachneigung die Stöße wasserdicht ausführen.');
  if (sohle < SOHLE) hinweise.push(`Das Nackenblech ist ab der Sohle nur ${Math.floor(sohle)} mm hoch, 150 sind die Vorgabe.`);
  hinweise.push(`Brustblech mindestens ${mindV} mm auf dem Ziegel aufliegen lassen.`, 'Neben dem Kamin Zwischenlatten vorsehen: höchstens 170 mm licht.');
  return { teil: 'verwahrung', bleche, hinweise, naht, neben, stoss, lang, UEB, falte, po,
    biegung: { nacken: 90 + w.neigung, brust: 90 - Av / G, knick: w.neigung - w.v2 }, m: { A, WB, Av, B, tief, stein, DAE, N, K, Lu, kk, T, TS, H, Hv, Hf, tl, tv, a, R, LW } };
}

// ---------- Verkleidung ----------
const FALZ = 5, UM = 17, UM2 = 13, EINHANG = 15, OBEN = 19, OBEN2 = 46, UNTEN = 20, UNTEN2 = 15, W35 = 35 * G, AB_V = 50, AB_H = 70, D_AB = 45, D_TIEF = 50, D_UM = 15, LASCHE = 15, BOERDEL = 12, KIEME = 30;
/** Kiemen: durchgehende Reihe, 30 breit, 30 Abstand, mittig */
export const kiemen = (breit) => { const n = Math.floor((breit - 2 * UM + KIEME) / (2 * KIEME)); return { n, rand: (breit - (2 * n - 1) * KIEME) / 2 }; };

export function verkleidung(w) {
  const A = w.neigung * G, t = Math.tan(A), stein = [w.breite * 10, w.tiefe * 10], mehr = 2 * (w.daemmung + w.streifen) * 10, B = stein[0] + mehr, D = stein[1] + mehr + 2 * FALZ, L1 = w.hoehe * 10, co = UNTEN * Math.cos(W35), si = UNTEN * Math.sin(W35);
  if (w.neigung > 65) throw new Error('Die Dachneigung muss zwischen 0 und 65° liegen.');
  if (Math.min(B, D) < 200) throw new Error('Der Kamin ist zu klein für diese Verkleidung.');
  // Höhen über der Dachfläche an der Außenkante vorne
  const kv = FALZ * t + AB_V + co, ZT = kv + L1, kh = (D - FALZ) * t + AB_H + co, L2 = ZT - kh, ks = (y) => y * t + AB_V + UNTEN / Math.cos(A) * Math.cos(W35); // Kantlinien unten
  const S0 = ZT - ks(0), S1 = ZT - ks(D), bleche = [], hinweise = [];
  if (L2 < 200) throw new Error(`Hinten bleiben nur ${text1(L2 / 10)} cm Höhe. Die Höhe vorne muss größer sein.`);
  const m = (p, q, wert, ab, seit) => ({ a: p, b: q, wert, ab, seit }), hin = (p, q, dx, txt, dy = 0) => ({ p, q, dx, dy, t: txt });
  const oben = (b, L) => [{ p: [[0, L], [b, L]] }, { p: [[0, L + OBEN], [b, L + OBEN]] }], kopf = (x, L) => [m([x, L], [x, L + OBEN], OBEN, -3, 1), m([x, L + OBEN], [x, L + OBEN + OBEN2], OBEN2, -6)];
  const schlitze = (b, L) => { const { n, rand } = kiemen(b); return Array.from({ length: n }, (_, i) => [[rand + 2 * KIEME * i, L - 12.5], [rand + 2 * KIEME * i + KIEME, L - 12.5]]); };
  const flach = (name, nr, L) => {
    const s = blech(name, nr), e = 6, x = B + EINHANG;
    s.kontur = [[e, -UNTEN], [e + 2, -UNTEN - UNTEN2], [B - e - 2, -UNTEN - UNTEN2], [B - e, -UNTEN], [B - e, 0], [B, 0], [x - 2, 2], [x, 6], [x, L - 6], [x - 2, L - 2], [B, L - 2], [B, L + OBEN + OBEN2], [0, L + OBEN + OBEN2], [0, L - 2], [2 - EINHANG, L - 2], [-EINHANG, L - 6], [-EINHANG, 6], [2 - EINHANG, 2], [0, 0], [e, 0]];
    s.kant = [{ p: [[0, 0], [0, L - 2]] }, { p: [[B, 0], [B, L - 2]] }, { p: [[e, 0], [B - e, 0]], hinten: true }, { p: [[e, -UNTEN], [B - e, -UNTEN]], hinten: true }, ...oben(B, L)];
    s.schlitz = schlitze(B, L);
    const yu = -UNTEN - UNTEN2;
    s.mass = [m([0, yu], [B, yu], B, -3), m([-EINHANG, yu], [0, yu], EINHANG, -3, -1), m([-EINHANG, yu], [x, yu], B + 2 * EINHANG, -6), m([x, 0], [x, L], L, -3), m([x, -UNTEN], [x, 0], UNTEN, -6, 1), m([x, yu], [x, -UNTEN], UNTEN2, -3, -1), ...kopf(x, L), m([-EINHANG, yu], [-EINHANG, L + OBEN + OBEN2], L + 100, 3)];
    return s;
  };
  bleche.push(flach('Vorderteil', 1, L1), flach('Rückteil', 2, L2));
  // Seitenteil rechts von außen, vorne links. Höhe 0 = Kantlinie ganz vorne. Die Kantung 20 läuft parallel zum Dach.
  const s = blech('Seitenteil rechts', 3), e = UM + 3, g = (y) => y * t, nn = [Math.sin(A), -Math.cos(A)], lg = [Math.cos(A), Math.sin(A)], A0 = [e, g(e)], A1 = [D - e, g(D - e)], hr = Math.max(g(D) + 2, kh - ks(0) + 1), x0 = -UM - UM2, x1 = D + UM + UM2;
  const um = UNTEN, R0 = plus(A0, nn, um), R1 = plus(A1, nn, um);
  s.kontur = [R0, plus(plus(A0, nn, um + UNTEN2), lg, 2), plus(plus(A1, nn, um + UNTEN2), lg, -2), R1, A1, [D, g(D)], [D, hr], [D + UM, hr], [x1 - 2, hr + 2], [x1, hr + 6], [x1, S0 - 6], [x1 - 2, S0 - 2], [D + UM, S0 - 2], [D, S0 - 2], [D, S0 + OBEN + OBEN2], [0, S0 + OBEN + OBEN2], [0, S0 - 2], [-UM, S0 - 2], [x0 + 2, S0 - 2], [x0, S0 - 6], [x0, 6], [x0 + 2, 2], [-UM, 0], [0, 0], A0];
  s.kant = [[[0, 0], [0, S0 - 2]], [[-UM, 0], [-UM, S0 - 2]], [[D, hr], [D, S0 - 2]], [[D + UM, hr], [D + UM, S0 - 2]], [A0, A1], [R0, R1]].map(p => ({ p, hinten: true })).concat(oben(D, S0));
  s.schlitz = schlitze(D, S0);
  const top = S0 + OBEN + OBEN2, tiefst = Math.min(...s.kontur.map(p => p[1]));
  s.mass = [m([0, top], [D, top], D, 3), m([x0, top], [-UM, top], UM2, 5.5, -1), m([-UM, top], [0, top], UM, 3, -1), m([x0, top], [x1, top], x1 - x0, 8), m([x0, 0], [x0, S0], S0, 3), m([x1, g(D)], [x1, S0], S1, -3), ...kopf(x1, S0), m(A1, R1, UNTEN, 1.2, 1), m([x0, tiefst], [x0, top], top - tiefst, 6.5)];
  s.winkel = [];
  const links = gespiegelt(s, 'Seitenteil links', 4);
  bleche.push(s, links);
  // Abdeckung ohne Gefälle. Ecken mit Lasche nach innen, je eine Niete.
  const d = blech('Abdeckung', 5), qB = B + D_AB, qT = D - 2 * FALZ + D_AB, e5 = 12.3, r = D_TIEF + D_UM;
  const seite = (l, an) => (an ? [[0, 0], [-LASCHE, -3], [-LASCHE, 4 - D_TIEF], [0, 1 - D_TIEF], [0, -D_TIEF], [e5, -r], [l - e5, -r], [l, -D_TIEF], [l, 1 - D_TIEF], [l + LASCHE, 4 - D_TIEF], [l + LASCHE, -3]] : [[0, 0], [0, -D_TIEF], [e5, -r], [l - e5, -r], [l, -D_TIEF]]);
  const legen = [[(x, y) => [x, y], qB, true], [(x, y) => [qB - y, x], qT, false], [(x, y) => [qB - x, qT - y], qB, true], [(x, y) => [y, qT - x], qT, false]];
  d.kontur = legen.flatMap(([f, l, an]) => seite(l, an).map(p => f(...p)));
  d.kant = legen.flatMap(([f, l, an]) => [{ p: [f(0, 0), f(l, 0)], hinten: true }, { p: [f(0, -D_TIEF), f(l, -D_TIEF)], hinten: true }, ...(an ? [0, l].map(x => ({ p: [f(x, -3), f(x, 1 - D_TIEF)], hinten: true })) : [])]);
  d.niete = legen.filter(l => l[2]).flatMap(([f, l]) => [-LASCHE / 2, l + LASCHE / 2].map(x => f(x, -D_TIEF / 2)));
  d.loch = d.niete;
  const mx = qB / 2, my = qT / 2; d.loecher = []; // fertiges Loch und Ausschnitt (rundum 12 kleiner, das Blech wird aufgebördelt)
  const passt = (bx, by) => { if (bx > B - 60 || by > D - 60) throw new Error('Das Loch ist zu groß für die Abdeckung.'); };
  const kreis = (x, y, rr) => { if (rr <= BOERDEL + 5) throw new Error('Das Loch ist zu klein zum Aufbördeln.'); d.loecher.push({ x, y, r: rr }); };
  if (w.lochform === 'eckig') {
    const [lb, lt, lr] = [w.lochB, w.lochT, w.lochR].map(x => x * 10); passt(lb, lt);
    if (lr * 2 > Math.min(lb, lt)) throw new Error('Der Radius der Ecken ist zu groß für das Loch.');
    if (lr <= BOERDEL + 3) throw new Error('Zum Aufbördeln muss der Radius der Ecken mindestens 1,6 cm haben.');
    d.loecher.push({ x: mx, y: my, b: lb, t: lt, r: lr });
  } else {
    const n = w.lochform === 'mehrere' ? w.anzahl : 1, ab = n > 1 ? w.abstand * 10 : 0, rr = w.loch * 5;
    if (!Number.isInteger(n) || n > 6) throw new Error('Anzahl Löcher: eine ganze Zahl bis 6.');
    if (w.lochform === 'mehrere' && n < 2) throw new Error('Für ein einzelnes Loch bitte „rund, ein Loch“ wählen.');
    if (n > 1 && ab < 2 * rr + 30) throw new Error('Die Löcher liegen zu nah beieinander, dazwischen müssen mindestens 3 cm bleiben.');
    const quer = B >= D - 2 * FALZ; passt(quer ? (n - 1) * ab + 2 * rr : 2 * rr, quer ? 2 * rr : (n - 1) * ab + 2 * rr);
    for (let i = 0; i < n; i++) { const v = (i - (n - 1) / 2) * ab; kreis(mx + (quer ? v : 0), my + (quer ? 0 : v), rr); }
  }
  d.mass = [m([-r, 0], [-r, qT], qT, 3), m([0, -r], [qB, -r], qB, -3), m([-r, -r], [qB + r, -r], qB + 2 * r, -6), m([-r, -r], [-r, qT + r], qT + 2 * r, 6), m([qB + r, qT], [qB + r, qT + D_TIEF], D_TIEF, -3), m([qB + r, qT + D_TIEF], [qB + r, qT + r], D_UM, -3, 1)];
  const l1 = d.loecher[0];
  d.hin = [hin([l1.x + (l1.b ? l1.b / 2 : l1.r), l1.y], [qB + r, l1.y], 4, l1.b ? `Loch ${text1(l1.b)} x ${text1(l1.t)}, R ${text1(l1.r)}` : `Loch Ø ${text1(2 * l1.r)}`), hin([l1.x + (l1.b ? l1.b / 2 : l1.r) - BOERDEL, l1.y - 1], [qB + r, l1.y], 4, 'innen 12 kleiner schneiden', -2), hin(d.niete[1], [qB + r, 0], 4, '1 Niete je Ecke')];
  bleche.push(d);
  for (const q of bleche) if (kreuzt(q.kontur)) throw new Error(`Die Maße passen nicht zusammen: Der Umriss von ${q.name} überschneidet sich.`);
  hinweise.push(`Kaminfix je Seite 2 Streifen: 5 cm von den Außenkanten, 5 cm von oben, 15 cm von unten.`, `Kiemen: Vorder- und Rückteil je ${kiemen(B).n}, Seitenteile je ${kiemen(D).n}, 30 breit, 30 Abstand.`, 'Abstand zum Blech: vorne und seitlich 50 mm, hinten 70 mm.');
  return { teil: 'verkleidung', bleche, hinweise, m: { A, B, D, stein, L1, L2, S0, S1, ZT, kv, kh, ks0: ks(0), qB, qT } };
}
export const ziegelkaminRechnen = (w) => {
  const fehlt = zkFehlt(w);
  if (fehlt.length) throw new Error('Es fehlt: ' + fehlt.join(', ') + '.');
  return w.teil === 'verkleidung' ? verkleidung(w) : verwahrung(w);
};
