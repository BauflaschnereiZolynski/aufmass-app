// v80 (Stefan, 24.12.2026): Anschlussbleche am Kamin im Stehfalzdach: Brust, Seiten, Nacken flach oder mit Gefällekeil.
// Aufbau nach den Rheinzink-Falzmustern (Lernvideo 9, 10, 11). Vorgaben Stefan: Die Quetschfalten liegen am Kamin, der Falz läuft
// ohne Falte rund um die Ecke. Radius am Falz 90 mm, nie unter 80 (das Material reißt). Hinten bevorzugt mit Gefällekeil zu beiden Seiten.
//
// Alle Maße in mm, Blick auf die Oberseite, y zum First. Ursprung jedes Blechs ist die Kaminecke (Brust Mitte: der linke Falz).
// Biegeabzug wie Schröder POS3000, je Kantung v/2 auf beiden Seiten. Bemaßt ist immer das Maß am Bau.
//
// Quetschfalte: Was ein Blech an der Ecke flach mehr hat als im Raum, liegt doppelt. Faltlinien: Kaminkante, Mitte, Beginn des Falzes.
// Querfalz über dem Nacken (Stefan): schon ab 7° einfacher Einhangfalz mit Zusatzfalz (Rheinzink nennt ihn ab 10°), ab 25° ohne.
// Der Zusatzhaftstreifen sitzt am Ende der oberen Schar, das Nackenblech läuft darunter rund 250 mm weiter und endet im Wasserfalz.
// Querfalz unter dem Kamin (Stefan, 24.12.2026): Die Brustbleche sind eigene Teile, unten nach hinten umgeschlagen. Die Scharen darunter laufen
// so weit unter die Brust wie das Nackenblech unter die Scharen darüber. Sie müssen unter der Naht zur Seite enden, daraus folgt der Abstand.
// Gefällekeil: jede Hälfte wie die Vorlage Kaminkeil, alle Kanten laufen in eine Ecke. Der Falz zur Seite fällt dafür etwas nach außen.

import { FALZE } from './falze.js';
import { biegeabzug } from './kaminkeil.js';

const G = Math.PI / 180, PI = Math.PI;
export const RADIUS_MIN = 80;
export const HINTEN = { keil: 'Mit Gefällekeil zu beiden Seiten', flach: 'Hinten flach', ohne: 'Keine Bleche zeichnen' };
// [Schlüssel, Bezeichnung, nur bei]. Ohne Vorgabe in KAMIN_STANDARD wird das Maß bei jedem Kamin abgefragt.
export const KAMIN_MASSE = [
  ['auf', 'Anschlusshöhe'], ['keilhoehe', 'Keilhöhe in Kaminmitte', 'keil'], ['keiltiefe', 'Keiltiefe auf dem Dach', 'keil'], ['nacken', 'Kamin bis Querfalz oben'], ['vorne', 'Kamin bis Querfalz unten'], ['ueber', 'Überlappung am Querfalz', 'zusatz'],
  ['abfall', 'Abfall der Naht vorne'], ['wasserfalz', 'Wasserfalz oben'], ['einhang', 'Umschlag nach vorne am Querfalz'], ['umschlag', 'Umschlag nach hinten am Querfalz'], ['radius', 'Radius am Falz'],
];
export const KAMIN_STANDARD = { hinten: 'keil', auf: 150, keilhoehe: null, keiltiefe: null, nacken: null, vorne: null, ueber: 250, abfall: 150, wasserfalz: 20, einhang: 50, umschlag: FALZE.traufe.standard.traufe, radius: 90 };
const LUFT = 20; // so weit enden die unteren Scharen vor der Naht zur Seite
const F = FALZE.wand.standard, UNTER = F.falz + F.unter, OBER = F.falz + F.um1 + F.um2, U_KNICK = [F.falz], O_KNICK = [F.falz, F.falz + F.um1];

const r_ = (w) => [Math.cos(w), Math.sin(w)];
const plus = (a, b, f = 1) => a.map((x, i) => x + b[i] * f);
const mal = (a, f) => a.map(x => x * f);
const punkt = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const lang = (a) => Math.hypot(...a);
const zwischen = (a, b) => Math.acos(Math.max(-1, Math.min(1, punkt(a, b) / lang(a) / lang(b))));
const spiegeln = ([x, y]) => [-x, y];
/** Schnitt der Geraden p + s d und q + t e, liefert [s, t] */
const schnitt = (p, d, q, e) => { const n = d[1] * e[0] - d[0] * e[1], x = q[0] - p[0], y = q[1] - p[1]; return [(y * e[0] - x * e[1]) / n, (d[0] * y - d[1] * x) / n]; };

/** Art des Querfalzes nach Dachneigung */
export const querfalz = (neigung) => (neigung < 7 ? 'dicht' : neigung < 25 ? 'zusatz' : 'einfach');
export const QUERFALZ = { dicht: 'wasserdichter Querstoß', zusatz: 'Einhangfalz mit Zusatzfalz', einfach: 'einfacher Einhangfalz' };
/** Die Maße, die für diesen Kamin gelten */
export const kaminMasse = (k, neigung) => KAMIN_MASSE.filter(([, , nur]) => !nur || nur === k.hinten || nur === querfalz(neigung));
/** So weit liegen die Bleche am Querfalz übereinander */
export const ueberlappung = (k, neigung) => (querfalz(neigung) === 'zusatz' ? k.ueber : k.einhang);
/** Leere Querfalz-Abstände ergänzen: 300 mm (Skizze Stefan), mehr, wenn Überlappung oder Keil es brauchen */
export function kaminVoll(k0, neigung) {
  const k = { ...KAMIN_STANDARD, ...k0 }, auf10 = (x) => Math.ceil(x / 10) * 10;
  k.vorne ??= Math.max(300, auf10(k.abfall + ueberlappung(k, neigung) + LUFT) || 0);
  k.nacken ??= Math.max(300, k.hinten === 'keil' && k.keiltiefe ? auf10(k.keiltiefe + 100) : 0);
  return k;
}
export const kaminFehlt = (k, neigung) => kaminMasse(k, neigung).filter(([s]) => !(Number.isFinite(k[s]) && k[s] > 0)).map(([, name]) => name);

/** Freie Falzkante im gefalzten Zustand: Strahl 1 bei 0, Strahl 2 bei om, Breiten w1 und w2, Längen l1 und l2, innen gerundet */
export function kurve(om, w1, w2, l1, l2, rad) {
  const d2 = r_(om), n2 = [Math.sin(om), -Math.cos(om)], my = w1 + rad, mx = (w2 + rad - my * n2[1]) / n2[0], m = [mx, my];
  const t2 = plus(m, n2, -rad), von = -PI / 2;
  let bis = Math.atan2(-n2[1], -n2[0]);
  while (bis > von) bis -= 2 * PI;
  if (mx >= l1) throw new Error(`Der Längsfalz liegt zu nah am Kamin: Für Radius ${Math.round(rad)} mm sind an der Naht ${Math.ceil(mx)} mm nötig, vorhanden sind ${Math.floor(l1)} mm.`);
  if (punkt(t2, d2) >= l2) throw new Error(`Die Anschlusshöhe ist zu niedrig für den Radius am Falz: Nötig sind rund ${Math.ceil(punkt(t2, d2) + 5)} mm.`);
  return [[l1, w1], ...Array.from({ length: 41 }, (_, i) => plus(m, r_(von + (bis - von) * i / 40), rad)), plus(mal(d2, l2), n2, w2)];
}
/** Zug um c legen: Strahl 1 zeigt in Richtung w, sinn -1 spiegelt */
export const lage = (punkte, c, w, sinn) => punkte.map(([x, y]) => { const a = w + sinn * Math.atan2(y, x), l = Math.hypot(x, y); return [c[0] + l * Math.cos(a), c[1] + l * Math.sin(a)]; });
/** Offener Linienzug, um w nach rechts versetzt, auf Gehrung */
function versatz(q, w) {
  const n = q.slice(1).map((p, i) => { const d = plus(p, q[i], -1), l = lang(d); return [d[1] / l, -d[0] / l]; });
  return q.map((p, i) => { if (!i || i === q.length - 1) return plus(p, n[i ? i - 1 : 0], w); const m = plus(n[i - 1], n[i]); return plus(p, m, 2 * w / punkt(m, m)); });
}
function trifft(p, w, zug) { // Strahl aus p in Richtung w bis zum Linienzug
  const d = r_(w);
  for (let i = 1; i < zug.length; i++) { const [s, t] = schnitt(p, d, zug[i - 1], plus(zug[i], zug[i - 1], -1)); if (s > 0 && t >= -1e-9 && t <= 1 + 1e-9) return plus(p, d, s); }
  throw new Error('Keilhöhe und Keiltiefe passen nicht zusammen.');
}

/** Winkel am halben Gefällekeil (Kaminecke im Ursprung, b = halbe Kaminbreite). ds = Gefälle des Falzes nach außen, F = Winkel im Falz */
export function keilWinkel(A, b, h, t) {
  if (!h) return { ds: 0, F: PI / 2 };
  const u = [0, Math.cos(A), Math.sin(A)], M = [b, 0, h], R = [b, t * u[1], t * u[2]], O = [0, 0, 0];
  const be = Math.atan2(h, b), psi = Math.atan2(t, b), W = zwischen(M, R), P = PI / 2 - be, falz = (ds) => Math.acos(-Math.sin(ds) * Math.sin(A));
  const f = (ds) => falz(ds) + PI + ds - psi + P + W - 2 * PI;
  let lo = 0, hi = 1;
  if (f(lo) > 1e-9 || f(hi) < 0) throw new Error('Keilhöhe und Keiltiefe passen nicht zusammen.');
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; }
  const im = PI / 2 + be + zwischen(plus(O, M, -1), plus(R, M, -1)), ir = zwischen(plus(O, R, -1), plus(M, R, -1)) + PI / 2 + psi;
  return { ds: lo, F: falz(lo), W, P, psi, be, OM: Math.hypot(b, h), MR: lang(plus(R, M, -1)),
    em: 2 * PI - im - zwischen([0, 0, 1], plus(R, M, -1)), er: 2 * PI - ir - zwischen(plus(M, R, -1), u), // Falten im Mittelfalz am Kamin und an der Keilspitze
    kehle: Math.asin(t * u[2] / lang(R)) };
}

export const blech = (name, nr) => ({ name, nr, kontur: [], kant: [], falt: [], schlitz: [], loch: [], hilf: [], mass: [], text: [], winkel: [] });
export function gespiegelt(s, name, nr) {
  const z = (l) => l.map(e => ({ ...e, p: e.p.map(spiegeln) }));
  return { ...s, name, nr, kontur: s.kontur.map(spiegeln), kant: z(s.kant), falt: z(s.falt), schlitz: s.schlitz.map(q => q.map(spiegeln)), loch: s.loch.map(spiegeln), hilf: s.hilf.map(q => q.map(spiegeln)),
    mass: s.mass.map(m => ({ ...m, a: spiegeln(m.a), b: spiegeln(m.b), ab: -m.ab })), text: s.text.map(t => ({ ...t, p: spiegeln(t.p), w: -t.w })),
    winkel: s.winkel.map(w => ({ ...w, c: spiegeln(w.c), von: PI - w.bis, bis: PI - w.von })), ...(s.hin ? { hin: s.hin.map(h => ({ ...h, p: spiegeln(h.p), q: spiegeln(h.q), dx: -h.dx })) } : {}) };
}

/**
 * Alle Bleche eines Kamins.
 * @param p {neigung, breite, tiefe (in der Dachfläche), links, rechts (Abstand Kamin zum Längsfalz), falze (Falze unter dem Kamin, ab der linken Kaminkante), dicke, und die Maße aus KAMIN_MASSE}
 */
export function kaminbleche(p0) {
  const p = kaminVoll(p0, p0.neigung);
  const fehlt = kaminFehlt(p, p.neigung);
  if (fehlt.length) throw new Error('Es fehlt: ' + fehlt.join(', ') + '.');
  if (p.radius < RADIUS_MIN) throw new Error(`Der Radius am Falz muss mindestens ${RADIUS_MIN} mm haben, sonst reißt das Material.`);
  const mitKeil = p.hinten === 'keil', quer = querfalz(p.neigung), UE = quer === 'zusatz' ? p.ueber : 0, A = p.neigung * G, ca = Math.cos(A), R = p.radius, WF0 = p.wasserfalz, v = biegeabzug(90, p.dicke);
  if (mitKeil && p.keiltiefe > p.nacken - 40) throw new Error('Die Keiltiefe muss mindestens 40 mm kleiner sein als der Abstand Kamin bis Querfalz.');
  const mind = p.abfall + ueberlappung(p, p.neigung) + LUFT;
  if (p.vorne < mind) throw new Error(`Der Querfalz unter dem Kamin braucht mindestens ${Math.ceil(mind)} mm Abstand, sonst stößt die untere Schar an die Naht zur Seite.`);
  // Maße mit Biegeabzug: an jeder Kantung geht auf beiden Seiten v/2 weg
  const T = p.tiefe - v, H = p.auf - v, Hv = H / ca, WF = WF0 - v / 2, ab = p.abfall, hoch0 = p.auf / ca;
  const ab_ = (w, knicke) => w - v * (0.5 + knicke.filter(k => k < w).length + (knicke.includes(w) ? 0.5 : 0));
  const u25 = ab_(F.falz, U_KNICK), u35 = ab_(UNTER, U_KNICK), o25 = ab_(F.falz, O_KNICK), o37 = ab_(O_KNICK[1], O_KNICK), o45 = ab_(OBER, O_KNICK);
  const K = keilWinkel(A, p.breite / 2, mitKeil ? p.keilhoehe : 0, p.keiltiefe), aus = [];

  // ---------- Brust ----------
  // Linker Rand eines Brustblechs von unten nach oben, Bezug x = 0. ecke: Blech geht um die Kaminecke, sonst Falz mit Quetschfalz.
  const y0 = -(p.vorne - v), yE = y0 - (p.umschlag - v / 2);
  // Fuß am Querfalz: Umschlag nach hinten, der Falz ist davor schräg gekürzt. xf = Fuß des Falzes, xa = Außenkante
  const KURZ = 18, fuss = (xf, xa) => [[xf + 3, yE], [xf, y0], [xa, y0 + KURZ]], hoeher = (z, w) => y0 + KURZ * z / w;
  const randEcke = (a0) => {
    const a = a0 - v, sig = Math.atan2(ab, a0), LS = a / Math.cos(sig), om = Math.acos(-Math.sin(sig) * Math.sin(A)), de = (PI / 2 + sig - om) / 2, b1 = PI + sig, xl = -a - u35;
    const L2 = mal(r_(PI / 2 + 2 * de), Hv), q = (x, w) => [x, x * Math.tan(sig) + w / Math.cos(sig)], nah = (z) => z.filter(c => c[0] > -a + 1);
    const flug = (w, rad) => nah(lage(kurve(om, w, w, LS, Hv, rad), [0, 0], b1, -1));
    return {
      punkte: [...fuss(-a, xl), q(xl, 0), q(-a - 20, u35), ...flug(u35, R + 10), L2, [-Hv * Math.tan(de), Hv], [0, Hv], [0, Hv + WF]],
      kant: [{ p: [[-a, y0], q(-a, u35)] }, { p: [[-a - u25, hoeher(u25, u35)], q(-a - u25, u35 * 0.5)] }, { p: [q(xl, 0), [0, 0]] }, { p: [[0, 0], L2] }, { p: flug(u25, R + 20) }],
      falt: [{ p: [[0, 0], [0, Hv]], hinten: true }, { p: [[0, 0], [-Hv * Math.tan(de), Hv]] }], schlitz: [], loch: [],
      mass: [{ a: [xl, yE], b: [-a, yE], wert: UNTER, ab: -3.2 }, { a: [-a, yE], b: [0, yE], wert: a0, ab: -3.2 }, { a: [xl, 0], b: [xl, q(-a, 0)[1]], wert: ab, ab: -4 }],
      winkel: [{ c: [0, 0], r: Hv * 0.75, von: PI / 2, bis: PI / 2 + 2 * de, t: `2 x ${grad(de)}`, aussen: Hv * 1.32 }], links: xl, fuss: -a,
    };
  };
  const randFalz = (ober) => {
    const e = ober ? o45 : u35, f = ober ? o25 : u25, steig = Math.tan((PI / 2 - A) / 2);
    const gemein = { kant: [{ p: [[0, y0], [0, Hv]] }, ...(ober ? [o25, o37] : [u25]).map(x => ({ p: [[-x, hoeher(x, e)], [-x, Hv]], hinten: ober }))],
      falt: [{ p: [[0, 0], [-f, 0]] }, { p: [[0, 0], [-e, e * steig + (ober ? -3 : 3)]], hinten: true }], mass: [{ a: [-e, yE], b: [0, yE], wert: ober ? OBER : UNTER, ab: -3.2 }], winkel: [], links: -e, fuss: 0 };
    return ober ? { ...gemein, punkte: [...fuss(0, -e), [-e, -5], [-o37, -1], [-f, -1], [-f, 1], [-e, 1], [-e, Hv], [-f, Hv], [-f, Hv + WF]], schlitz: [[[0, Hv], [-f, Hv]]], loch: [[-f - 1.5, 0], [0, Hv]] }
      : { ...gemein, punkte: [...fuss(0, -e), [-e, -5], [-f, 0], [-e, 5], [-e, Hv], [0, Hv], [0, Hv + WF]], schlitz: [], loch: [[-f, 0]] };
  };
  const falze = p.falze, n = falze.length + 1;
  // Am letzten Falz liegt der Oberfalz rechts, sonst links. So hat das mittlere Blech beidseits Unterfalz.
  const oberLinks = (i) => (n >= 3 && i === n - 2 ? false : true);
  for (let i = 0; i < n; i++) {
    const erste = i === 0, letzte = i === n - 1, breit = (letzte ? p.breite : falze[i]) - (erste ? 0 : falze[i - 1]);
    if (breit < 60) throw new Error('Ein Falz unter dem Kamin liegt zu nah an der Kaminecke.');
    const W = breit - (erste ? 0 : v / 2) - (letzte ? 0 : v / 2), l = erste ? randEcke(p.links) : randFalz(!oberLinks(i - 1)), r = letzte ? randEcke(p.rechts) : randFalz(oberLinks(i));
    const hin = ([x, y]) => [W - x, y], s = blech(n === 1 ? 'Brust' : erste ? 'Brust außen links' : letzte ? 'Brust außen rechts' : 'Brust Mitte' + (n > 3 ? ' ' + i : ''), i + 1);
    s.kontur = [...l.punkte, ...r.punkte.map(hin).reverse()];
    s.kant = [...l.kant, ...r.kant.map(k => ({ ...k, p: k.p.map(hin) })), { p: [[0, 0], [W, 0]] }, { p: [[0, Hv], [W, Hv]] }, { p: [[l.fuss, y0], [W - r.fuss, y0]], hinten: true }];
    s.falt = [...l.falt, ...r.falt.map(k => ({ ...k, p: k.p.map(hin) }))];
    s.schlitz = [...l.schlitz, ...r.schlitz.map(q => q.map(hin))]; s.loch = [...l.loch, ...r.loch.map(hin)];
    s.winkel = [...l.winkel, ...r.winkel.map(w => ({ ...w, c: hin(w.c), von: PI - w.bis, bis: PI - w.von }))];
    const re = W - r.links;
    s.mass = [...l.mass, ...r.mass.map(m => ({ ...m, a: hin(m.a), b: hin(m.b), ab: -m.ab })), { a: [0, yE], b: [W, yE], wert: breit, ab: -3.2 },
      { a: [re, yE], b: [re, y0], wert: p.umschlag, ab: letzte ? -7 : -4 }, { a: [re, y0], b: [re, 0], wert: p.vorne, ab: letzte ? -7 : -4 },
      { a: [re, 0], b: [re, Hv], wert: hoch0, ab: letzte ? -7 : -4 }, { a: [re, Hv], b: [re, Hv + WF], wert: WF0, ab: letzte ? -7 : -4 }];
    s.text = [{ t: 'Dachfläche', p: [W / 2, y0 * 0.55], w: 0 }, { t: 'Brust am Kamin', p: [W / 2, Hv * 0.55], w: 0 }];
    aus.push(s);
  }

  // ---------- Seite, gezeichnet für links ----------
  const seite = (a0) => {
    const s = blech('', 0), a = a0 - v, xl = -a - u35, X = H + WF, sig = Math.atan2(ab, a0), LS = a / Math.cos(sig), om = Math.acos(-Math.sin(sig) * Math.sin(A)), b1 = PI + sig, b3 = b1 + om, b2 = 2 * PI + A, bm = (b3 + b2) / 2;
    const vorn = (w, rad) => lage(kurve(om, w, w, LS, Hv, rad), [0, 0], b1, 1), q = (x, w) => [x, x * Math.tan(sig) - w / Math.cos(sig)];
    const P3 = mal(r_(b3), Hv), n3 = r_(b3 + PI / 2), beiX = (x) => plus(P3, n3, (x - P3[0]) / n3[0]);
    const { ds, F: Fw } = K, C = [0, T], Lh = a / Math.cos(ds), wl = PI + ds - Fw, dr = (wl - A) / 2, hz = (x, w) => T + x * Math.tan(ds) + w / Math.cos(ds);
    const h30 = 30 - v / 2, h20 = 20 - v / 2, W = plus(C, r_(A), Hv), L5 = plus(C, r_(wl), Hv), [sm] = schnitt(C, r_(A + dr), W, r_(PI / 2 + 2 * A)), mi = plus(C, r_(A + dr), sm);
    const hint = lage(kurve(Fw, h30, h20, Lh, Hv, R), C, PI + ds, -1).filter(c => c[0] > -a - 1);
    s.kontur = [[xl, hz(xl, 0)], [xl, q(xl, o45)[1] + 3], q(xl + 16, o45), ...vorn(o45, R).slice(1), P3, beiX(X), [X, W[1] - WF / 2], W, mi, L5, ...hint.reverse(), [xl + 13.5, hz(xl + 13.5, h30)]];
    const f2 = [H, H * Math.tan(A)], lm = X / Math.cos(bm);
    s.schlitz = [[f2, [X, f2[1] - 1.55 * WF]]];
    s.kant = [{ p: [q(-a, o45), [-a, hz(-a, h30)]] }, { p: [q(-a - u25, o45), [-a - u25, hz(-a - u25, h30)]] }, { p: [q(xl, 0), [0, 0]] }, { p: [[0, 0], C] }, { p: [[xl, hz(xl, 0)], C] }, { p: [C, L5] }, { p: [beiX(H), W] }, { p: [[0, 0], P3] },
      ...[[o25, R + 20], [o37, R + 8]].map(([w, rad]) => ({ p: [q(xl, w), ...vorn(w, rad)], hinten: true }))];
    s.falt = [{ p: [[0, 0], mal(r_(bm), lm > 0 && lm * Math.sin(bm) > beiX(X)[1] ? lm : Hv)] }, { p: [[0, 0], f2], hinten: true }, { p: [C, mi] }, { p: [C, W], hinten: true }];
    s.text = [{ t: 'Dachfläche', p: [-a / 2, T / 2], w: PI / 2 }, { t: 'Seite am Kamin', p: [H / 2, T * 0.55], w: PI / 2 }];
    const y = T * 0.75, m = (x1, x2, wert) => ({ a: [x1, y], b: [x2, y], wert, ab: 0 });
    s.mass = [{ a: [xl, 0], b: [xl, T], wert: p.tiefe, ab: 4 }, { a: [xl, q(-a, 0)[1]], b: [xl, 0], wert: ab, ab: 4 }, m(0, H, p.auf), m(H, X, WF0), m(-a, 0, a0), m(xl, -a, UNTER)];
    const r = Hv * 0.45;
    s.winkel = [{ c: [0, 0], r, von: PI / 2, bis: b1, t: `1: ${grad(PI / 2 + sig)}` }, { c: [0, 0], r, von: A, bis: PI / 2, t: `2: ${grad(PI / 2 - A)}` }, { c: [0, 0], r, von: b1, bis: b3, t: `3: ${grad(om)}` },
      { c: [0, 0], r: Hv * 0.6, von: b3 - 2 * PI, bis: A, t: `2 x ${grad((b2 - b3) / 2)}`, aussen: Math.max(X + 45, Hv * 1.35) }, { c: C, r: Hv * 0.6, von: A, bis: wl, t: `2 x ${grad(dr)}`, aussen: Math.max(sm + 35, Hv * 1.35) }];
    return s;
  };
  const sl = seite(p.links); sl.name = 'Seitenblech links'; sl.nr = n + 1;
  aus.push(sl, gespiegelt(seite(p.rechts), 'Seitenblech rechts', n + 2));

  // ---------- Nacken ----------
  const LAP = ueberlappung(p, p.neigung), N = p.nacken + LAP - v, Q = p.nacken - v / 2, EH = p.einhang - v / 2, oben = N + EH, n30 = ab_(30, [30]), n40 = ab_(40, [30]), n20 = ab_(20, [20]), n30k = ab_(30, [20]);
  const ecke = (a, w1, w2, rad) => lage(kurve(K.F, w1, w2, a / Math.cos(K.ds), Hv, rad), [0, 0], PI + K.ds, 1).filter(c => c[0] > -a - 1);
  const streifen = ([x, y]) => ({ t: 'Zusatzhaftstreifen, Ende der oberen Schar', p: [x, y + UE * 0.14], w: 0 });
  const schraeg = EH + 18; // so weit sind die Falze am Querfalz schräg gekürzt
  if (!mitKeil) {
    const s = blech('Nackenblech', n + 3), B = p.breite, r = (a0, hin) => {
      const a = a0 - v, xl = -a - u35, z = (...q) => q.map(hin);
      s.kant.push({ p: z([-a, -n40], [-a, oben]) }, { p: z([-a - u25, -15], [-a - u25, oben - schraeg * u25 / u35]) }, { p: z(...ecke(a, n30, n20, R)), hinten: true });
      s.schlitz.push(z([0, -Hv], [-n30k, -Hv])); s.loch.push(hin([0, -Hv]));
      return z([-a, oben], [xl, oben - schraeg], [xl, 0], [xl + 12, -n40], ...ecke(a, n40, n30k, R - 10), [-n30k, -Hv - WF]);
    };
    const rechts = ([x, y]) => [B - x, y], l = r(p.links, q => q), re = r(p.rechts, rechts), xl = l[1][0], xr = re[1][0];
    s.kontur = [...l, ...re.reverse()];
    s.kant.push({ p: [[xl, 0], [xr, 0]] }, { p: [[0, -Hv], [B, -Hv]] }, { p: [[l[0][0] - 9, N], [re[re.length - 1][0] + 9, N]] });
    s.text = [{ t: 'Dachfläche', p: [B / 2, N * 0.5], w: 0 }, { t: 'Nacken am Kamin', p: [B / 2, -Hv * 0.5], w: 0 }, { t: UE ? 'Wasserfalz' : 'Umschlag Querfalz', p: [B / 2, N + EH / 2], w: 0 }];
    s.mass = [{ a: l[0], b: [0, oben], wert: p.links, ab: 4 }, { a: [0, oben], b: [B, oben], wert: B, ab: 4 }, { a: [B, oben], b: [B + p.rechts - v, oben], wert: p.rechts, ab: 4 },
      { a: [xl, 0], b: [xl, Q], wert: p.nacken, ab: 4 }, { a: [xl, Q], b: [xl, N], wert: LAP, ab: 4 }, { a: [xr, 0], b: [xr, N], wert: p.nacken + LAP, ab: -4 }, { a: [xr, N], b: [xr, oben], wert: p.einhang, ab: -4 }, { a: [xr, -Hv], b: [xr, 0], wert: hoch0, ab: -4 }, { a: [xr, -Hv - WF], b: [xr, -Hv], wert: WF0, ab: -4 }];
    if (UE) s.hilf.push([[xl, Q], [xr, Q]]), s.text.push(streifen([B / 2, Q]));
    aus.push(s);
  } else {
    const halb = (a0, ober) => {
      const s = blech('', 0), a = a0 - v, b0 = p.breite / 2, f = (b0 - v / 2) / b0, b = b0 * f, w = ober ? o45 : u35, { ds } = K, xl = -a - u35, hz = (x, z) => x * Math.tan(ds) - z / Math.cos(ds);
      const O = [0, 0], S = [b, p.keiltiefe * f], wm = K.psi - K.W, M = mal(r_(wm), K.OM * f), ev = r_(wm - K.P), T0 = mal(ev, Hv), TM = plus(M, ev, Hv), top = [b, oben], mitte = [TM, M, S, top], au = versatz(mitte, w);
      s.kontur = [[xl, hz(xl, 0)], [xl + 12, hz(xl + 12, n40)], ...ecke(a, n40, n30k, R - 10), T0, plus(T0, ev, WF), plus(TM, ev, WF), TM, ...au.slice(0, -1), [b + w, oben - schraeg], top, [-a, oben], [xl, oben - schraeg]];
      s.kant = [{ p: [[-a, hz(-a, n40)], [-a, oben]] }, { p: [[-a - u25, hz(-a - u25, n30)], [-a - u25, oben - schraeg * u25 / u35]] }, { p: [[xl, hz(xl, 0)], O] }, { p: [O, T0], hinten: true }, { p: ecke(a, n30, n20, R), hinten: true },
        { p: [O, M] }, { p: [O, S] }, { p: [T0, TM] }, { p: mitte }, { p: [[-a - 9, N], [b + 9, N]] },
        ...(ober ? [o25, o37] : [u25]).map(z => ({ p: [...versatz(mitte, z).slice(0, -1), [b + z, oben - schraeg * z / w]], hinten: ober }))];
      let bi = Math.atan2(...[...plus(mal(plus(M, S, -1), 1 / lang(plus(M, S, -1))), [0, 1])].reverse()) + PI; if (Math.cos(bi) < 0) bi += PI; // Winkelhalbierende an der Keilspitze
      s.falt = [{ p: [M, trifft(M, wm, au)] }, { p: [M, trifft(M, wm + K.em / 2, au)], hinten: true }, { p: [S, trifft(S, bi - K.er / 2, au)], hinten: true }, { p: [S, trifft(S, bi, au)] }];
      s.text = [{ t: 'Dachfläche', p: [b * 0.22, S[1] * 0.62 + Q * 0.36], w: 0 }, { t: 'Gefällekeil', p: plus(mal(plus(M, S), 1 / 3), [b * 0.06, 0]), w: 0 }, { t: 'Nacken am Kamin', p: mal(plus(T0, M), 0.5), w: wm }, { t: UE ? 'Wasserfalz' : 'Umschlag Querfalz', p: [b * 0.3, N + EH / 2], w: 0 }];
      s.mass = [{ a: [-a, oben], b: [0, oben], wert: a0, ab: 4 }, { a: [0, oben], b: [b, oben], wert: b0, ab: 4 }, { a: [b + w, S[1]], b: [b + w, N], wert: p.nacken + LAP - p.keiltiefe, ab: -4 }, { a: [b + w, N], b: [b + w, oben], wert: p.einhang, ab: -4 },
        { a: [xl, 0], b: [xl, Q], wert: p.nacken, ab: 4 }, { a: [xl, Q], b: [xl, N], wert: LAP, ab: 4 }, { a: [xl, hz(-a, 0)], b: [xl, 0], wert: a0 * Math.tan(ds), ab: 4 }, { a: T0, b: TM, wert: K.OM, ab: -5 }, { a: M, b: S, wert: K.MR, ab: -(4 + w / 11) }, { a: O, b: T0, wert: hoch0, ab: -6 }];
      s.winkel = [{ c: O, r: Hv * 0.5, von: K.psi, bis: PI + ds, t: grad(PI + ds - K.psi) }, { c: O, r: Hv * 1.1, von: wm, bis: K.psi, t: grad(K.W) }, { c: O, r: Hv * 0.5, von: wm - K.P, bis: wm, t: grad(K.P) }];
      if (UE) s.hilf.push([[xl, Q], [b + w, Q]]), s.text.push(streifen([b * 0.3, Q]));
      return s;
    };
    const l = halb(p.links, false); l.name = 'Nacken links'; l.nr = n + 3;
    aus.push(l, gespiegelt(halb(p.rechts, true), 'Nacken rechts', n + 4));
  }
  for (const s of aus) { sauber(s); if (kreuzt(s.kontur)) throw new Error(`Die Maße passen nicht zusammen: Der Umriss von ${s.name} überschneidet sich.`); }
  const hinweise = [];
  if (mitKeil && p.keilhoehe < p.keiltiefe * Math.sin(A)) hinweise.push(`Der Keil fällt zum Kamin hin. Höher als ${Math.ceil(p.keiltiefe * Math.sin(A))} mm oder weniger tief wählen, dann läuft das Wasser vom Kamin weg.`);
  if (!mitKeil && p.breite > 1000) hinweise.push('Kamin über 1 m breit: hinten einen Gefällekeil vorsehen.');
  if (p.auf < (p.neigung < 5 ? 150 : p.neigung < 22 ? 100 : 80)) hinweise.push('Die Anschlusshöhe ist für diese Dachneigung zu niedrig.');
  if (quer === 'dicht') hinweise.push('Unter 7° den Querstoß über und unter dem Kamin wasserdicht ausführen oder eine Gefällestufe einbauen.');
  if (UE && p.neigung < 10) hinweise.push('Rheinzink nennt den Einhangfalz mit Zusatzfalz ab 10°. Zwischen 7° und 10° ist es unsere eigene Ausführung.');
  return { bleche: aus, K, abzug: v, hinweise, werte: p, quer };
}
export const grad = (w) => Math.round(w / G) + '°';

function sauber(s) { s.kontur = s.kontur.filter((q, i, a) => { const z = a[(i + a.length - 1) % a.length]; return Math.hypot(q[0] - z[0], q[1] - z[1]) > 1e-4; }); }
/** Überschneidet sich der geschlossene Zug? */
export function kreuzt(k) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), n = k.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (!i && j === n - 1) continue;
    const a = k[i], b = k[i + 1], c = k[j], d = k[(j + 1) % n];
    if (o(a, b, c) * o(a, b, d) < -1e-6 && o(c, d, a) * o(c, d, b) < -1e-6) return true;
  }
  return false;
}

/**
 * Das Feld der Anschlussbleche um Kamin nr: vom Längsfalz links bis rechts, vom Querfalz unten bis oben. null = keine Bleche gewünscht.
 * @returns {{nr, fehlt} | {nr, fehler} | {nr, ergebnis, x, y, b, h, o, unterlage, einhang, umschlag}}
 */
export function kaminFeld(w, falze, umriss, nr) {
  const o = w.oeffnungen[nr], k0 = o.bleche, R = o.x + o.b;
  if (o.art !== 'kamin' || !k0 || k0.hinten === 'ohne') return null;
  const k = kaminVoll(k0, w.neigung), fehlt = kaminFehlt(k, w.neigung);
  if (fehlt.length) return { nr, fehlt };
  try {
    if (falze.some(x => Math.abs(x - o.x) <= 1 || Math.abs(x - R) <= 1)) throw new Error('Ein Falz liegt auf der Kaminkante. Bitte die Einteilung ändern.');
    const innen = falze.slice(1, -1), l = Math.max(...innen.filter(x => x < o.x)), r = Math.min(...innen.filter(x => x > R));
    if (!Number.isFinite(l) || !Number.isFinite(r)) throw new Error('Neben dem Kamin läuft auf einer Seite kein Falz durch. Für Kamine am Rand gibt es noch keine Bleche.');
    const ergebnis = kaminbleche({ ...k, neigung: w.neigung, breite: o.b, tiefe: o.h, links: o.x - l, rechts: r - R, falze: innen.filter(x => x > o.x && x < R).map(x => x - o.x), dicke: w.dicke });
    const lage_ = ueberlappung(k, w.neigung), y = o.y - k.vorne, oben = o.y + o.h + k.nacken, ganz = oben + lage_;
    const drin = (px, py) => umriss.reduce((s, a, i) => { const b = umriss[(i + 1) % umriss.length]; return (a[1] > py) !== (b[1] > py) && px < a[0] + (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1]) ? !s : s; }, false);
    const ecken = (py) => drin(l + 1, py) && drin(r - 1, py);
    if (!ecken(y - 50)) throw new Error('Unter dem Kamin ist zu wenig Dach für die Anschlussbleche.');
    if (!ecken(ganz + 50) || umriss.some(q => q[0] > l && q[0] < r && q[1] > y && q[1] < ganz)) throw new Error('Über dem Kamin ist zu wenig Dach für die Anschlussbleche.');
    if (w.oeffnungen.some((q, i) => i !== nr && q.x < r && q.x + q.b > l && q.y < ganz && q.y + q.h > y - 50)) throw new Error('Ein anderer Einbau liegt im Bereich der Anschlussbleche.');
    return { nr, ergebnis, o, x: l, y, b: r - l, h: oben - y, unterlage: lage_, einhang: k.einhang, umschlag: k.umschlag };
  } catch (f) { return { nr, fehler: f.message }; }
}

/** Ein Blech als Elemente wie bei kaminkeil.js. h = Schrifthöhe in mm am Blech, daran hängen auch die Maßabstände. */
export function blechElemente(s, h) {
  const el = [], linie = (p, ebene, mehr) => el.push({ typ: 'linie', ebene, punkte: p, ...mehr });
  const text = (t, p, winkel = 0, ebene = 'TEXT', hoehe = h) => el.push({ typ: 'text', ebene, x: p[0], y: p[1], text: t, winkel, hoehe });
  const lesbar = (w) => { let g = w % PI; if (g > PI / 2 + 1e-6) g -= PI; if (g <= -PI / 2 + 1e-6) g += PI; return g; };
  el.push({ typ: 'zug', ebene: 'SCHNITT', punkte: s.kontur.map(q => [...q]) });
  for (const q of s.schlitz) linie(q, 'SCHNITT');
  for (const q of s.hilf) linie(q, 'HILFSLINIE');
  for (const [x, y] of s.loch) for (const von of [0, PI]) el.push({ typ: 'bogen', ebene: 'SCHNITT', x, y, r: 1.5, von, bis: von + PI });
  for (const o of s.loecher || []) { // v89: Loch mit Aufbördelung, geschnitten wird rundum 12 kleiner
    const ring = (ebene, k, mehr) => {
      if (!o.b) { for (const von of [0, PI]) el.push({ typ: 'bogen', ebene, x: o.x, y: o.y, r: o.r - k, von, bis: von + PI, ...mehr }); return; }
      const u = o.b / 2, v = o.t / 2, rr = o.r;
      for (const [a, b] of [[[rr - u, k - v], [u - rr, k - v]], [[rr - u, v - k], [u - rr, v - k]], [[k - u, rr - v], [k - u, v - rr]], [[u - k, rr - v], [u - k, v - rr]]]) linie([[o.x + a[0], o.y + a[1]], [o.x + b[0], o.y + b[1]]], ebene, mehr);
      [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([a, b], i) => el.push({ typ: 'bogen', ebene, x: o.x + a * (u - rr), y: o.y + b * (v - rr), r: rr - k, von: PI / 2 * i, bis: PI / 2 * (i + 1), ...mehr }));
    };
    ring('SCHNITT', 12); ring('KANTEN', 0, { vorn: true });
  }
  for (const [liste, mehr] of [[s.kant, {}], [s.falt, { falte: true }]]) for (const { p, hinten } of liste) linie(p, 'KANTEN', { ...mehr, ...(hinten ? { hinten: true } : { vorn: true }) });
  for (const m of s.mass) {
    const l = lang(plus(m.b, m.a, -1)), r = mal(plus(m.b, m.a, -1), 1 / l), z = (m.ab || r[0]) < 0 ? -1 : 1, nn = [-r[1] * z, r[0] * z], d = Math.abs(m.ab) * h, a = plus(m.a, nn, d), b = plus(m.b, nn, d);
    if (d) for (const [g, g1] of [[m.a, a], [m.b, b]]) linie([plus(g, nn, 0.4 * h), plus(g1, nn, 0.5 * h)], 'MASSE');
    linie([a, b], 'MASSE');
    for (const g of [a, b]) { const q = mal(plus(r, nn), 0.35 * h); linie([plus(g, q, -1), plus(g, q)], 'MASSE'); }
    if (m.seit) text(Math.round(m.wert * 10) / 10 + '', plus(m.seit > 0 ? b : a, r, m.seit * (0.7 + 0.35 * String(Math.round(m.wert * 10) / 10).length) * h), lesbar(Math.atan2(r[1], r[0])), 'MASSE'); // v89: kurzes Maß neben der Maßlinie, hinter b (1) oder vor a (-1)
    else text(Math.round(m.wert * 10) / 10 + '', plus(mal(plus(a, b), 0.5), nn, (l < 2.6 * h ? 1.5 : 0.9) * h), lesbar(Math.atan2(r[1], r[0])), 'MASSE'); // kurze Maße weiter außen, sonst stehen sie auf den Strichen
  }
  for (const w of s.winkel) {
    const m = 2 * PI, von = ((w.von % m) + m) % m;
    el.push({ typ: 'bogen', ebene: 'MASSE', x: w.c[0], y: w.c[1], r: w.r, von, bis: von + w.bis - w.von });
    text(w.t, plus(w.c, r_((w.von + w.bis) / 2), w.aussen ? w.aussen + 1.6 * h : w.r + 1.9 * h), 0, 'MASSE', h * 0.9);
  }
  for (const t of s.text) text(t.t, t.p, lesbar(t.w));
  // v89: Bezeichnung neben dem Blech mit Hinweislinie. q = Ort der Schrift, dx und dy in Schrifthöhen
  for (const t of s.hin || []) {
    const q = [t.q[0] + t.dx * h, t.q[1] + (t.dy || 0) * h], re = t.dx >= 0;
    el.push({ typ: 'linie', ebene: 'HILFSLINIE', punkte: [t.p, q], hinweis: true });
    for (const von of [0, PI]) el.push({ typ: 'bogen', ebene: 'HILFSLINIE', x: t.p[0], y: t.p[1], r: 0.12 * h, von, bis: von + PI });
    text(t.t, [q[0] + (re ? 1 : -1) * (0.4 * h + t.t.length * 0.33 * h), q[1]]);
  }
  for (const e of el) if (e.typ === 'text' && e.ebene === 'MASSE') e.text = e.text.replace('.', ',');
  return el;
}
export function rahmenVon(el) {
  const r = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }, fasse = (x, y) => { r.minX = Math.min(r.minX, x); r.maxX = Math.max(r.maxX, x); r.minY = Math.min(r.minY, y); r.maxY = Math.max(r.maxY, y); };
  for (const e of el) { e.punkte?.forEach(q => fasse(q[0], q[1])); if (e.typ === 'text') { const b = e.text.length * e.hoehe * 0.4, c = Math.abs(Math.cos(e.winkel)), s = Math.abs(Math.sin(e.winkel)); fasse(e.x - b * c - e.hoehe * s, e.y - b * s - e.hoehe * c); fasse(e.x + b * c + e.hoehe * s, e.y + b * s + e.hoehe * c); } }
  return r;
}
/** Elemente verschieben */
export const verschoben = (el, dx, dy) => el.map(e => ({ ...e, ...(e.punkte ? { punkte: e.punkte.map(([x, y]) => [x + dx, y + dy]) } : { x: e.x + dx, y: e.y + dy }) }));

/** Alle Bleche in 1:1 nebeneinander für die DXF. Nach hinten gelegte Linien als einzelne Striche, Linienzüge als Strecken. */
export function kaminCad(k) {
  let x = 0;
  const aus = [];
  for (const s of k.bleche) {
    const el = blechElemente(s, 12), r = rahmenVon(el), kx = Math.min(...s.kontur.map(q => q[0]));
    aus.push(...verschoben(el, x - r.minX, -r.minY), { typ: 'text', ebene: 'TEXT', x: x - r.minX + kx, y: -30, text: `${s.nr} ${s.name}`, winkel: 0, hoehe: 18, links: true });
    x += r.maxX - r.minX + 80;
  }
  return aus.flatMap(e => {
    if (e.typ !== 'linie') return [e];
    const { punkte, ...rest } = e, stuecke = [];
    let lage_ = 0; // Strich 12, Lücke 6, über die Knicke hinweg gezählt
    for (let i = 1; i < punkte.length; i++) {
      const a = punkte[i - 1], b = punkte[i], l = lang(plus(b, a, -1)), P = (t) => plus(a, plus(b, a, -1), t / l);
      if (!e.hinten) { if (l > 1e-6) stuecke.push([a, b]); continue; }
      for (let t = 0; t < l - 1e-6;) { const rest_ = lage_ < 12 ? 12 - lage_ : 18 - lage_, bis = Math.min(l, t + rest_); if (lage_ < 12) stuecke.push([P(t), P(bis)]); lage_ = (lage_ + bis - t) % 18; if (18 - lage_ < 1e-6) lage_ = 0; t = bis; }
    }
    return stuecke.map(q => ({ ...rest, punkte: q }));
  });
}
