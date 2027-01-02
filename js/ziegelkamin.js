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

/** Maße im Fenster: [Schlüssel, Bezeichnung, Einheit, Gruppe]. Längen in cm. Ohne Vorgabe im Standard fragt die App das Maß ab.
 *  v91 (Stefan, 02.01.2027): offen = am Bau messen, ergebnis = rechnet die App aus der Lattung, änderbar, fest = zugeklappt. */
export const ZK_MASSE = {
  verwahrung: [
    ['breite', 'Kaminstein Breite', 'cm', 'offen'], ['tiefe', 'Kaminstein Tiefe, waagrecht', 'cm', 'offen'], ['neigung', 'Dachneigung', '°', 'offen'], ['lattweite', 'Lattweite', 'cm', 'offen'],
    ['lv', 'A: Kaminstein vorne bis Unterkante Latte', 'cm', 'offen'], ['lh', 'B: Kaminstein hinten bis Oberkante Latte (gerechnet, bitte prüfen)', 'cm', 'offen'],
    ['k', 'K: Kaminvorderkante bis Knick', 'cm', 'ergebnis'], ['n1', 'N1: Nackenblech ab Kamin nach oben', 'cm', 'ergebnis'], ['n2', 'N2: Winkel Nackenblech zur Waagrechten', '°', 'ergebnis'],
    ['v1', 'V1: Blech vorne ab Kamin nach unten', 'cm', 'ergebnis'], ['v2', 'V2: Winkel Brustblech zur Waagrechten', '°', 'ergebnis'],
    ['daemmung', 'Dämmung, rundum', 'cm', 'fest'], ['zugabe', 'Zugabe je Seite, mit Dämmung', 'cm', 'fest'],
  ],
  verkleidung: [
    ['breite', 'Kaminstein Breite', 'cm', 'offen'], ['tiefe', 'Kaminstein Tiefe', 'cm', 'offen'], ['neigung', 'Dachneigung', '°', 'offen'], ['gemessen', 'Höhe vorne: Knick bis Oberkante Kamin', 'cm', 'offen'],
    ['daemmung', 'Dämmung, rundum', 'cm', 'fest'], ['streifen', 'Klebestreifen Kaminfix, Dicke', 'cm', 'fest'],
  ],
};
export const ZK_STANDARD = { verwahrung: { knick: 'vor', daemmung: 2, zugabe: 2.25, lattweite: 34.5 }, verkleidung: { daemmung: 2, streifen: 2 } };
export const ZK_NAME = { verwahrung: 'Kaminverwahrung Ziegeldach', verkleidung: 'Kaminverkleidung' };
export const zkMasse = (w) => ZK_MASSE[w.teil];
const da = (x) => Number.isFinite(x) && x > 0;
export function zkFehlt(w) {
  const erg = ZK_MASSE.verwahrung.filter(([, , , g]) => g === 'ergebnis').map(([k]) => k).filter(k => k !== 'n2'), rechenbar = !erg.every(k => da(w[k])) && !da(w.lv);
  return ZK_MASSE[w.teil].filter(([k]) => {
    if (da(w[k]) || k === 'n2' || k === 'lh' || k === 'zugabe') return false;
    if (k === 'gemessen') return !da(w.hoehe); // Zeichnungen bis v90 haben die sichtbare Höhe vom Vorderteil
    if (w.teil === 'verwahrung' && (k === 'lv' || erg.includes(k))) return k === 'lv' ? rechenbar : !rechenbar;
    return true;
  }).map(([, name]) => name.replace(/^(\S+): .*$/, (t, a) => (/^[AB]$/.test(a) ? `${t} (Maß ${a})`.replace(/^[AB]: /, '') : a)).split(',')[0]);
}

// ---------- v91: Lattung. Aus der Lage der Latten ergeben sich Knick, N1, V1 und V2 ----------
const LATTE = 50, KOPF = 36, AUFLAGE = 141, ZIEGEL = 420, EINGRIFF = 47, AB_KAMIN = 100; // Traglatte, Ziegelkopf über Oberkante Latte, Auflage auf dem Ziegel (Entwurf V14), Ziegellänge, Überdeckung, Ziegel ab Kaminstein (4.9.4)
const zugabeVon = (w) => (w.zugabe > 0 ? w.zugabe : w.daemmung) * 10, rund1 = (mm) => Math.round(mm) / 10;
/** Passt auf die Latte vor dem Kamin noch ein Ziegel? Ja, wenn sein Kopf vor dem Blech endet. Vorschlag, im Fenster änderbar */
export const ziegelVorne = (w) => w.lv * 10 - zugabeVon(w) / Math.cos(w.neigung * G) >= LATTE + KOPF;
/** Maß B aus Maß A, Kamintiefe und Lattweite: erste Latte hinter dem Radius vom Nackenblech */
export function latteHinten(w) {
  const A = w.neigung * G, ca = Math.cos(A), z = zugabeVon(w) / ca, L = w.lattweite * 10, T = w.tiefe * 10 / ca, tl = RAD / Math.tan((PI / 2 - A) / 2);
  let u = -w.lv * 10 + LATTE; while (u < T + z + tl) u += L;
  return rund1(u - T);
}
/** w mit lv, lh (fehlt: aus der Lattweite), lattweite, neigung, tiefe, ziegel true/false. Liefert knick, k, n1, v1, v2 in cm und die Lage der Stützlatte */
export function ausLattung(w) {
  const A = w.neigung * G, ca = Math.cos(A), z = zugabeVon(w) / ca, L = w.lattweite * 10, neben = !!w.ziegel, vorn = w.lv * 10 - z, hinweise = [];
  if (!neben && vorn < 20) throw new Error('Die Latte liegt zu nah am Kamin für den Knick. Ohne Ziegel auf dieser Latte muss Maß A mindestens ' + text1(Math.ceil(z + 20) / 10) + ' cm sein.');
  if (w.lv > w.lattweite) throw new Error('Maß A ist größer als die Lattweite. Bitte bis zur nächsten Latte Richtung Traufe messen.');
  const k = neben ? L - vorn : vorn, v2 = Math.max(1, Math.round(w.neigung - 9)), kk = neben ? k * ca / Math.cos(v2 * G) : -k;
  const auf = Math.max(AUFLAGE, w.neigung < 15 ? 200 : w.neigung < 22 ? 150 : 0), v1 = L - LATTE - KOPF + auf - kk;
  let hoch = (w.lh > 0 ? w.lh : latteHinten(w)) * 10, stuetz = null; const tl = RAD / Math.tan((PI / 2 - A) / 2);
  while (hoch < z + tl) hoch += L;
  const rest = hoch + KOPF - AB_KAMIN; let n1 = hoch - z;
  if (rest < ZIEGEL / 2) { stuetz = hoch - EINGRIFF + ZIEGEL / 2; n1 = stuetz - z; hinweise.push(`Zusätzliche Stützlatte: Oberkante ${text1(rund1(stuetz))} cm ab Kaminstein hinten. Der Ziegel dort hätte nur noch ${text1(rund1(rest))} cm, deshalb liegt das Nackenblech länger.`); } else if (rest < ZIEGEL) hinweise.push(`Ziegel hinter dem Kamin auf ${text1(rund1(rest))} cm kürzen, 10 cm ab Kaminstein.`);
  return { knick: neben ? 'neben' : 'vor', k: rund1(k), n1: rund1(n1), v1: rund1(v1), v2, stuetz: stuetz && rund1(stuetz), hoch: rund1(hoch), hinweise };
}
/** Alte Zeichnung (bis v90) ins neue Fenster: Maß A aus K zurückrechnen, Dämmung und Zugabe trennen, Löcher als Liste */
export function zkNeu(w) {
  const q = { ...w };
  if (w.teil === 'verwahrung') {
    if (!(w.zugabe > 0)) { q.zugabe = w.daemmung; q.daemmung = 2; }
    if (!(w.lv > 0) && w.k > 0) { q.ziegel = w.knick === 'neben'; q.lv = rund1((q.ziegel ? w.lattweite - w.k : w.k) * 10 + zugabeVon(q) / Math.cos(w.neigung * G)); }
  } else {
    q.loecher = loecherVon(w); if (!(w.gemessen > 0) && w.hoehe > 0) q.gemessen = rund1(verkleidung(w).m.gemessen);
    for (const k of ['hoehe', 'lochform', 'loch', 'anzahl', 'abstand', 'lochB', 'lochT', 'lochR']) delete q[k];
  }
  return q;
}
/** Löcher der Abdeckung: [{art: 'rund', d} oder {art: 'eckig', b, t, r}, x, y] in cm, Mitte ab Kaminstein links und vorne (Traufe) */
export function loecherVon(w) {
  if (Array.isArray(w.loecher)) return w.loecher;
  const x = w.breite / 2, y = w.tiefe / 2;
  if (w.lochform === 'eckig') return [{ art: 'eckig', b: w.lochB, t: w.lochT, r: w.lochR, x, y }];
  const n = w.lochform === 'mehrere' ? w.anzahl : 1, quer = w.breite >= w.tiefe, d = w.loch;
  if (!w.lochform) return [];
  return Array.from({ length: n }, (_, i) => { const v = n > 1 ? (i - (n - 1) / 2) * w.abstand : 0; return { art: 'rund', d, x: x + (quer ? v : 0), y: y + (quer ? 0 : v) }; });
}
export const lochName = (l) => (l.art === 'eckig' ? `${text1(l.b * 10)} x ${text1(l.t * 10)}, R ${text1(l.r * 10)}` : `Ø ${text1(l.d * 10)}`);
const halb = (l) => (l.art === 'eckig' ? [l.b / 2, l.t / 2, l.r] : [l.d / 2, l.d / 2, l.d / 2]); // halbe Breite, halbe Tiefe, Radius
/** Was an den Löchern nicht passt. Liefert die Meldung oder '' */
export function lochFehler(loecher, breite, tiefe) {
  if (loecher.length > 6) return 'Höchstens 6 Löcher.';
  for (const [i, l] of loecher.entries()) {
    const nr = loecher.length > 1 ? `Loch ${i + 1}` : 'Das Loch', [hb, ht, r] = halb(l);
    if (![l.x, l.y, hb, ht, r].every(v => Number.isFinite(v)) || !(hb > 0) || !(ht > 0)) return `${nr}: Es fehlt ein Maß.`;
    if (l.art === 'eckig' && r > Math.min(hb, ht)) return `${nr}: Der Radius der Ecken ist zu groß.`;
    if (r < (BOERDEL + 4) / 10 - 1e-9) return l.art === 'eckig' ? `${nr}: Zum Aufbördeln muss der Radius der Ecken mindestens 1,6 cm haben.` : `${nr} ist zu klein zum Aufbördeln.`;
    if (Math.min(l.x - hb, l.y - ht, breite - l.x - hb, tiefe - l.y - ht) < -1e-9) return `${nr} geht über den Rand vom Kaminstein.`;
    for (const [j, m] of loecher.slice(0, i).entries()) {
      const [mb, mt, mr] = halb(m), dx = Math.max(0, Math.abs(l.x - m.x) - (hb - r) - (mb - mr)), dy = Math.max(0, Math.abs(l.y - m.y) - (ht - r) - (mt - mr));
      if (Math.hypot(dx, dy) - r - mr < 3 - 1e-9) return `Loch ${j + 1} und Loch ${i + 1} liegen zu nah beieinander, dazwischen müssen mindestens 3 cm bleiben.`;
    }
  }
  return '';
}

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
  const A = w.neigung * G, ca = Math.cos(A), sa = Math.sin(A), neben = w.knick === 'neben', stein = [w.breite * 10, w.tiefe * 10], DAE = zugabeVon(w), B = stein[0] + 2 * DAE, tief = stein[1] + 2 * DAE;
  const N = w.n1 * 10, K = w.k * 10, Lu = w.v1 * 10, WB = w.v2 * G, LW = w.lattweite * 10, a = FREI + DECK, R = RAD, z = ZUG, H = AUF, Hv = H / ca, T = tief / ca;
  if (w.neigung < 7 || w.neigung > 65) throw new Error('Die Dachneigung muss zwischen 7° und 65° liegen.');
  if (w.v2 >= w.neigung) throw new Error('V2 muss kleiner sein als die Dachneigung: Das Blech steigt ab dem Knick auf den Ziegel.');
  if (w.n2 > 0 && Math.abs(w.n2 - w.neigung) > 0.5) throw new Error('N2 weicht von der Dachneigung ab. Das ist ein Sonderfall mit anderen Maßen und Details, den rechnet die App nicht.');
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

/** v91 (Stefan, 02.01.2027 14:33): Schnitte an den unteren Ecken der Seitenteile, Länge auf der Kantlinie in mm.
 *  Traufe: 85 wie in seiner Skizze bei 35°, bei flachem Dach länger, bis Seitenteil und Vorderteil sich um höchstens 1 mm berühren.
 *  First: in der Abwicklung immer fast senkrecht, sonst steht das Blech bei steilem Dach hinten über. */
export function eckSchnitte(neigung, D) {
  const A = neigung * G, ca = Math.cos(A), sa = Math.sin(A), z0 = Math.max(0, FALZ * sa / ca - UNTEN * Math.cos(W35) * (1 / ca - 1)), auf5 = (x) => Math.round(x / 5) * 5, tief = UNTEN + UNTEN2;
  const beruehrt = (b) => { let t = 0; for (let e = 0; e <= UNTEN; e += 0.125) { const y = FALZ + Math.sin(W35) * e, z = z0 - Math.cos(W35) * e, d = (y * sa - z * ca) / Math.cos(W35); if (d > 0 && d <= UNTEN && d / Math.tan(b) < y * ca + z * sa) t = Math.max(t, Math.sin(W35) * d); } return t; };
  let b = Math.atan(tief / 85); while (beruehrt(b) > 1 && b > 10 * G) b -= 0.1 * G;
  const first = auf5(tief / Math.tan((90 - neigung - 11.5) * G));
  return { traufe: Math.min(auf5(tief / Math.tan(b)), auf5(D / ca - first - 50)), first };
}

export function verkleidung(w) {
  const A = w.neigung * G, t = Math.tan(A), stein = [w.breite * 10, w.tiefe * 10], mehr = 2 * (w.daemmung + w.streifen) * 10, B = stein[0] + mehr, D = stein[1] + mehr + 2 * FALZ, co = UNTEN * Math.cos(W35), si = UNTEN * Math.sin(W35);
  if (w.neigung > 65) throw new Error('Die Dachneigung muss zwischen 0 und 65° liegen.');
  if (Math.min(B, D) < 200) throw new Error('Der Kamin ist zu klein für diese Verkleidung.');
  // Höhen über der Dachfläche an der Außenkante vorne
  const ks = (y) => y * t + AB_V + UNTEN / Math.cos(A) * Math.cos(W35), kv = Math.max(FALZ * t + AB_V + co, ks(0)), nullpunkt = ((D - stein[1]) / 2 - 22.5) * t, ZT = w.gemessen > 0 ? nullpunkt + w.gemessen * 10 : kv + w.hoehe * 10, L1 = ZT - kv, kh = Math.max((D - FALZ) * t + AB_H + co, ks(D)), L2 = ZT - kh; // Kantlinien unten. v91: bei steilem Dach auf Höhe der Ecken vom Seitenteil. Gemessen wird am Knick vom Brustblech, 22,5 vor dem Stein, bis Oberkante Kamin. Dort liegt die Abdeckung auf
  const S0 = ZT - ks(0), S1 = ZT - ks(D), bleche = [], hinweise = [];
  if (L1 < 200) throw new Error(`Das Vorderteil wäre nur ${text1(L1 / 10)} cm hoch. Die Höhe vorne muss größer sein.`);
  if (L2 < 200) throw new Error(`Hinten bleiben nur ${text1(L2 / 10)} cm Höhe. Die Höhe vorne muss größer sein.`);
  const m = (p, q, wert, ab, seit) => ({ a: p, b: q, wert, ab, seit }), hin = (p, q, dx, txt, dy = 0) => ({ p, q, dx, dy, t: txt });
  const oben = (b, L) => [{ p: [[0, L], [b, L]] }, { p: [[0, L + OBEN], [b, L + OBEN]] }], kopf = (x, L) => [m([x, L], [x, L + OBEN], OBEN, -3, 1), m([x, L + OBEN], [x, L + OBEN + OBEN2], OBEN2, -6)];
  const schlitze = (b, L) => { const { n, rand } = kiemen(b); return Array.from({ length: n }, (_, i) => [[rand + 2 * KIEME * i, L - 12.5], [rand + 2 * KIEME * i + KIEME, L - 12.5]]); };
  const flach = (name, nr, L) => {
    const s = blech(name, nr), x = B + EINHANG; // v91: untere Ecken 45° durch den Kreuzungspunkt der Kantlinien
    s.kontur = [[UNTEN2, -UNTEN - UNTEN2], [B - UNTEN2, -UNTEN - UNTEN2], [x, EINHANG - UNTEN], [x, L - 6], [x - 2, L - 2], [B, L - 2], [B, L + OBEN + OBEN2], [0, L + OBEN + OBEN2], [0, L - 2], [2 - EINHANG, L - 2], [-EINHANG, L - 6], [-EINHANG, EINHANG - UNTEN]];
    s.kant = [{ p: [[0, -UNTEN], [0, L - 2]] }, { p: [[B, -UNTEN], [B, L - 2]] }, { p: [[-EINHANG, 0], [x, 0]], hinten: true }, { p: [[0, -UNTEN], [B, -UNTEN]], hinten: true }, ...oben(B, L)];
    s.schlitz = schlitze(B, L);
    const yu = -UNTEN - UNTEN2;
    s.mass = [m([0, yu], [B, yu], B, -3), m([-EINHANG, yu], [0, yu], EINHANG, -3, -1), m([-EINHANG, yu], [x, yu], B + 2 * EINHANG, -6), m([x, 0], [x, L], L, -3), m([x, -UNTEN], [x, 0], UNTEN, -6, 1), m([x, yu], [x, -UNTEN], UNTEN2, -3, -1), ...kopf(x, L), m([-EINHANG, yu], [-EINHANG, L + OBEN + OBEN2], L + 100, 3)];
    s.hin = [hin([B, -UNTEN], [x, -UNTEN], 9, '45°, 30 x 30', -4)];
    return s;
  };
  bleche.push(flach('Vorderteil', 1, L1), flach('Rückteil', 2, L2));
  // Seitenteil rechts von außen, vorne links. Höhe 0 = Kantlinie ganz vorne. Die Kantung 20 läuft parallel zum Dach.
  const s = blech('Seitenteil rechts', 3), g = (y) => y * t, nn = [Math.sin(A), -Math.cos(A)], lg = [Math.cos(A), Math.sin(A)], x0 = -UM - UM2, x1 = D + UM + UM2, lang = D / Math.cos(A), ecke = eckSchnitte(w.neigung, D), RAND = 6;
  const auf = (l, tief) => plus(plus([0, 0], lg, l), nn, tief), T0 = auf(ecke.traufe, UNTEN + UNTEN2), T1 = auf(lang - ecke.first, UNTEN + UNTEN2), R0 = auf(ecke.traufe * UNTEN / (UNTEN + UNTEN2), UNTEN), R1 = auf(lang - ecke.first * UNTEN / (UNTEN + UNTEN2), UNTEN), E = [D, g(D)];
  s.kontur = [[0, 0], T0, T1, E, [x1, g(D) + RAND], [x1, S0 - 6], [x1 - 2, S0 - 2], [D, S0 - 2], [D, S0 + OBEN + OBEN2], [0, S0 + OBEN + OBEN2], [0, S0 - 2], [x0 + 2, S0 - 2], [x0, S0 - 6], [x0, 6], [x0 + 2, 2], [-UM, 0]];
  s.kant = [[[0, 0], [0, S0 - 2]], [[-UM, 0], [-UM, S0 - 2]], [E, [D, S0 - 2]], [[D + UM, g(D) + RAND * UM / (UM + UM2)], [D + UM, S0 - 2]], [[0, 0], E], [R0, R1]].map(p => ({ p, hinten: true })).concat(oben(D, S0));
  s.schlitz = schlitze(D, S0);
  const top = S0 + OBEN + OBEN2, tiefst = Math.min(...s.kontur.map(p => p[1]));
  s.mass = [m([0, top], [D, top], D, 3), m([x0, top], [-UM, top], UM2, 5.5, -1), m([-UM, top], [0, top], UM, 3, -1), m([x0, top], [x1, top], x1 - x0, 8), m([x0, 0], [x0, S0], S0, 3), m([x1, g(D)], [x1, S0], S1, -3), ...kopf(x1, S0), m([x0, tiefst], [x0, top], top - tiefst, 6.5)];
  const mitte = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c0 = mitte([0, 0], T0), c1 = mitte(E, T1);
  s.hin = [hin(c1, [x1, c1[1]], 3, `Ecke First ${ecke.first}`, -2), hin(c0, [x1, c0[1]], 3, `Ecke Traufe ${ecke.traufe}`)];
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
  // fertiges Loch und Ausschnitt (rundum 12 kleiner, das Blech wird aufgebördelt). Mitte ab Kantlinie links und vorne
  const loecher = loecherVon(w), f0 = lochFehler(loecher, w.breite, w.tiefe), sx = (qB - stein[0]) / 2, sy = (qT - stein[1]) / 2;
  if (f0) throw new Error(f0);
  d.loecher = loecher.map(l => ({ x: sx + l.x * 10, y: sy + l.y * 10, ...(l.art === 'eckig' ? { b: l.b * 10, t: l.t * 10, r: l.r * 10 } : { r: l.d * 5 }) }));
  const reihe = (i) => d.loecher.map(l => l[i]).sort((a, b) => a - b).filter((v, n, a) => !n || v - a[n - 1] > 0.5), rx = reihe('x'), ry = reihe('y'), ab = (n) => 3 + 3 * n;
  d.mass = [...rx.map((v, n) => m([0, qT + r], [v, qT + r], v, ab(n))), ...ry.map((v, n) => m([-r, 0], [-r, v], v, ab(n))),
    m([-r, 0], [-r, qT], qT, ab(ry.length)), m([0, -r], [qB, -r], qB, -3), m([-r, -r], [qB + r, -r], qB + 2 * r, -6), m([-r, -r], [-r, qT + r], qT + 2 * r, ab(ry.length + 1)), m([qB + r, qT], [qB + r, qT + D_TIEF], D_TIEF, -3), m([qB + r, qT + D_TIEF], [qB + r, qT + r], D_UM, -3, 1)];
  d.hin = [...d.loecher.map((l, n) => ({ l, n })).sort((a, b) => b.l.y - a.l.y || a.l.x - b.l.x).map(({ l, n }, i, a) => hin([l.x + (l.b ? l.b / 2 : l.r), l.y], [qB + r, qT / 2], 4, `${a.length > 1 ? `Loch ${n + 1}: ` : 'Loch '}${lochName(loecher[n])}`, a.length - 1 - 2 * i)), hin(d.niete[1], [qB + r, 0], 4, '1 Niete je Ecke')];
  if (!loecher.length) hinweise.push('Abdeckung ohne Loch.');
  bleche.push(d);
  for (const q of bleche) if (kreuzt(q.kontur)) throw new Error(`Die Maße passen nicht zusammen: Der Umriss von ${q.name} überschneidet sich.`);
  hinweise.push(`Kaminfix je Seite 2 Streifen: 5 cm von den Außenkanten, 5 cm von oben, 15 cm von unten.`, `Kiemen: Vorder- und Rückteil je ${kiemen(B).n}, Seitenteile je ${kiemen(D).n}, 30 breit, 30 Abstand.`, 'Abstand zum Blech: vorne und seitlich 50 mm, hinten 70 mm.');
  return { teil: 'verkleidung', bleche, hinweise, m: { A, B, D, stein, gemessen: ZT - nullpunkt, L1, L2, S0, S1, ZT, kv, kh, ks0: ks(0), qB, qT } };
}
export const ziegelkaminRechnen = (w) => {
  const fehlt = zkFehlt(w);
  if (fehlt.length) throw new Error('Es fehlt: ' + fehlt.join(', ') + '.');
  return w.teil === 'verkleidung' ? verkleidung(w) : verwahrung(w);
};
