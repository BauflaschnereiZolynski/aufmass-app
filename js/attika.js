// v83 (Stefan, 30.12.2026): Vorlage "Attika / Mauerabdeckung". Wände der Reihe nach eingeben, die App teilt Bleche, Schiebleisten und Halter ein.
// Alle Maße in mm. Die Wände laufen im Uhrzeigersinn, die Außenseite liegt links der Laufrichtung (im Plan der ersten Wand oben).
// Profil von außen nach innen: Rückkantung, Umschlag, Schenkel außen, Kopf, Schenkel innen, Umschlag, Rückkantung.
// Ecken (Stefan, 30.12.2026): Die Kantung der Gehrung läuft bis auf den Punkt außen, der Umschlag für die Schiebleiste ist 25 breit,
// Laschen 20 an beiden Schenkeln. Am Eck ist keine Luft, die Leiste bleibt dort 60 breit. Am geraden Stoß kommt die Luft dazu.

import { windsog } from './haften.js';

const GRAD = Math.PI / 180, W40 = Math.sin(40 * GRAD);
export const UMSCHLAG_GRAD = 140, LASCHE = 20, LEISTE_UM = 20, SPIEL = 10, MASCHINE = 6400; // SPIEL: Toleranz der Leiste, 5 je Seite
export const ATTIKA_STANDARD = { mauer: null, ueber: 20, ueberInnen: null, aussen: 80, innen: 80, um: 25, rueck: 15, gef: 5, leiste: 25, luft: 10, anschluss: null, max: 5500, maxEck: 4000, anfang: 'ende', zu: false, richtung: 0,
  waende: [{ l: null, ecke: 'ende', winkel: 90 }], halter: 'alu', last: null, ort: '', zone: null, gebHoehe: null, gebLaenge: null, gebBreite: null, material: 'alu' };
export const ENDEN = { aussen: 'Außenecke', innen: 'Innenecke', gerade: 'gerade weiter', ende: 'freies Ende, Endstück', wand: 'Hauswand' };
/** v85 (Stefan, 01.01.2027): Wand entlang einer Hauswand = Wandanschlussblech: außen hochgekantet statt Schenkel, innen wie die Attika */
export const ARTEN = { attika: 'Attika', anschluss: 'Wandanschlussblech' };
export const KAPPLEISTE = { ueberdeckung: 30, abstand: 250 }; // Richtlinie Metallanschlüsse an Putz und WDVS
const istAnschluss = (x) => x?.art === 'anschluss';
/** Anschlusshöhe nach Klempnerfachregel, Tabelle 16, seitlicher Anschluss, rechtwinklig zum Kopf gemessen. Nie gerundet */
export const anschlussSoll = (w) => (!(w.gef >= 5) ? 150 : w.gef < 22 ? 100 : 80);
export const anschlussHoehe = (w) => w.anschluss ?? anschlussSoll(w);
export const mitHauswand = (w) => w.waende.some(istAnschluss) || (!w.zu && (w.anfang === 'wand' || w.waende[w.waende.length - 1]?.ecke === 'wand'));
/**
 * Halter. Durchgehendes Einhangblech: last = Haltekraft in kN je Meter ohne Sicherheitsbeiwert. Einzelne Halter: kraft = kN je Halter, je nach Schenkelhöhe.
 * Werte gelten für die vordere Schraube 20 mm hinter der Außenkante (Herstellerangabe, Herkunft steht hinter dem i-Knopf).
 */
export const HALTER = {
  alu: { name: 'Einhangblech Alu 1,0 mm, durchgehend', last: 0.45 },
  stahl: { name: 'Einhangblech Stahl verzinkt 1,0 mm, durchgehend', last: 1.44 },
  lang: { name: 'Halter Stahl 70 x 2 mm mit Langlöchern', kraft: [[100, 0.69], [150, 0.42]], hoechst: 1000 },
};
const DEHNUNG = { alu: 24, zink: 22, kupfer: 17, stahl: 12, edelstahl: 16 }; // 1e-6 je K
const pos = (x) => Number.isFinite(x) && x > 0, null0 = (x) => Number.isFinite(x) && x >= 0;
const istEck = (e) => e === 'aussen' || e === 'innen';
const zahl = (x, n = 0) => x.toFixed(n).replace('.', ',');
export const laenge = (mm) => (mm / 1000).toFixed(3).replace('.', ',').replace(/0$/, '');

/** v84 (Stefan, 30.12.2026): Überstand innen. Ohne eigene Angabe wie außen */
export const ueberInnen = (w) => w.ueberInnen ?? w.ueber;

export function attikaFehlt(w) {
  const f = [];
  for (const [k, name] of [['mauer', 'Mauerdicke'], ['aussen', 'Schenkel außen'], ['innen', 'Schenkel innen'], ['um', 'Umschlag'], ['leiste', 'Umschlag für die Schiebleiste'], ['max', 'größte Blechlänge'], ['maxEck', 'größtes Eckblech']]) if (!pos(w[k])) f.push(name);
  for (const [k, name] of [['ueber', 'Überstand außen'], ['rueck', 'Rückkantung'], ['gef', 'Gefälle'], ['luft', 'Luft am geraden Stoß']]) if (!null0(w[k])) f.push(name);
  if (w.ueberInnen != null && !null0(w.ueberInnen)) f.push('Überstand innen');
  if (w.anschluss != null && !pos(w.anschluss)) f.push('Anschlusshöhe an der Hauswand');
  if (!w.waende.length) f.push('Grundriss');
  w.waende.forEach((x, i) => { if (!pos(x.l)) f.push(`Länge Wand ${i + 1}`); if (istEck(x.ecke) && !(x.winkel >= 30 && x.winkel < 180)) f.push(`Winkel nach Wand ${i + 1} (30 bis unter 180°)`); });
  return f;
}

/** Abmessungen des Querschnitts. S = Abwicklung je Kante, d = Abstand jeder Kante zur Außenkante (waagrecht) */
export function attikaProfil(w, art = 'attika') {
  const an = art === 'anschluss', o = an ? 0 : w.ueber, D = w.mauer + o + ueberInnen(w), kopf = D / Math.cos(w.gef * GRAD), { um, rueck } = w;
  if (rueck > um) throw new Error('Die Rückkantung darf nicht länger sein als der Umschlag.');
  if (w.gef > 30) throw new Error('Das Gefälle muss zwischen 0 und 30° liegen.');
  const auf = Math.ceil(anschlussHoehe(w) / Math.cos(w.gef * GRAD) - 1e-9); // die Wand steht senkrecht, gemessen wird rechtwinklig zum Kopf
  const teile = [...(an ? [0, 0, auf] : [rueck, um, w.aussen]), kopf, w.innen, um, rueck], S = [0];
  for (const t of teile) S.push(S[S.length - 1] + t);
  const k = um * W40, k1 = (um - rueck) * W40;
  return { D, kopf, teile, S, d: [an ? 0 : k1, an ? 0 : k, 0, 0, D, D, D - k, D - k1], zuschnitt: S[7], k, k1, o, an };
}

const plus = (a, b, f = 1) => [a[0] + b[0] * f, a[1] + b[1] * f], mal = (a, b) => a[0] * b[0] + a[1] * b[1], einheit = (a) => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l]; };
/**
 * Rechtes Ende eines Blechs in der Abwicklung: x = 0 an der Außenkante des Kopfs, y nach oben negativ (oben = außen).
 * @returns {{rand:number[][], x:number[], kanten:Array}} rand von oben nach unten, x = Ende jeder Kantlinie, kanten = [p, q, vorn, falte]
 */
function endrand(p, w, { art: ende, k = 0, laschen = false, flach = false, uebergang = false }) {
  const y = p.S.map(s => -s), kanten = [], zick = (x) => [[x[0], y[0]], [x[1], y[1]]], zack = (x) => [[x[6], y[6]], [x[7], y[7]]];
  if (istEck(ende)) {
    // flach: Die Ecke liegt an der Hauswand. Der Überstand endet stumpf an ihr, die Gehrung beginnt an der Mauer
    const ab = flach ? p.o : 0, x = p.d.map(d => k * Math.max(0, d - ab)), A = [x[3], y[3] - ab / Math.cos(w.gef * GRAD)], B = [x[4], y[4]], t = einheit([B[0] - A[0], B[1] - A[1]]), n = t[1] < 0 ? [-t[1], t[0]] : [t[1], -t[0]];
    const las = (xx, o, u, mit = laschen) => (mit ? [[xx, y[o] - 2], [xx + LASCHE, y[o] - 6], [xx + LASCHE, y[u] + 6], [xx, y[u] + 2]] : []);
    const a = plus(A, n, w.leiste), b = plus(B, n, w.leiste); // Außenkante des Umschlags, an den Schenkeln und am Kopfrand gekappt
    const beiX = (q, xx) => plus(q, t, (xx - q[0]) / t[0]), beiY = (q, yy) => plus(q, t, (yy - q[1]) / t[1]);
    const F = k < 0 ? [beiX(a, A[0]), beiY(b, B[1])] : [beiY(a, A[1]), beiX(b, B[0])];
    if (F[0][1] <= F[1][1]) throw new Error('Der Kopf ist zu schmal für den Umschlag der Schiebleiste an der Ecke.');
    kanten.push([A, B, true]);
    const vorne = laschen && !flach && !p.an;
    if (vorne) kanten.push([[x[3], y[2] - 2], [x[3], y[3] + 2], k > 0]);
    if (laschen) kanten.push([[x[4], y[4] - 2], [x[4], y[5] + 2], k < 0]);
    return { rand: [...zick(x), [x[2], y[2]], ...las(x[2], 2, 3, vorne), [x[3], y[3]], A, ...F, B, ...las(x[5], 4, 5), [x[5], y[5]], ...zack(x)], x, kanten };
  }
  const x = p.S.map(() => 0);
  if (ende === 'stoss') {
    const L = w.leiste, r = [[0, y[0]], [0, y[2]]];
    // Übergang zwischen Attika und Wandanschlussblech: nur Kopf ab der Mauer und Schenkel innen liegen an beiden Blechen
    for (const i of uebergang ? [3, 4] : [2, 3, 4]) { const a = y[i] - (uebergang && i === 3 ? p.o / Math.cos(w.gef * GRAD) : 0); r.push([0, a - 1], [L, a - 2], [L, y[i + 1] + 2], [0, y[i + 1] + 1]); kanten.push([[0, a - 1], [0, y[i + 1] + 1], true]); }
    return { rand: [...r, [0, y[5]], [0, y[7]]], x, kanten };
  }
  if (ende === 'wand') { // v85: an der Hauswand hochgekantet
    const h = anschlussHoehe(w);
    if (!p.an) return { rand: [[0, y[0]], [0, y[3]], [0, y[3] - 2], [h, y[3] - 2], [h, y[4] + 2], [0, y[4] + 2], [0, y[7]]], x, kanten: [[[0, y[3] - 2], [0, y[4] + 2], true]] };
    // Hausecke: beide Aufkantungen in einem Stück, Ecke gefaltet
    return { rand: [[0, y[2]], [h, y[2]], [h, y[4] + 2], [0, y[4] + 2], [0, y[7]]], x, kanten: [[[0, y[3]], [0, y[4] + 2], true], [[0, y[2]], [0, y[3]], true], [[0, y[3]], [h, y[3]], true], [[0, y[3]], [h, y[2]], false, true]] };
  }
  // Endstück: Kopfende umgekantet, Ecken gefaltet (Quetschfalte hinter den Schenkeln), Stirn mit demselben Umschlag
  const g = w.gef * GRAD, v = [Math.cos(g), -Math.sin(g)], O1 = [0, y[3]], O2 = [0, y[4]], luft = Math.min(18, w.aussen / 4, w.innen / 4), vorn = p.an ? w.innen : w.aussen;
  const ecke = (O, dl, h) => { const om = Math.acos(mal(dl, v)), m = einheit(plus(dl, v)), hf = h - luft; return { p: [plus(O, dl, hf), plus(O, m, hf / Math.cos(om / 2)), plus(O, v, hf)], grad: om / 2 / GRAD }; };
  const E1 = p.an ? null : ecke(O1, [0, 1], w.aussen), E2 = ecke(O2, [0, -1], w.innen), a1 = plus(O1, v, vorn), a2 = plus(O2, v, w.innen), u = einheit([a2[0] - a1[0], a2[1] - a1[1]]), n = [-u[1], u[0]], { k: kk, k1 } = p;
  const s1 = plus(plus(a1, n, w.um), u, kk + 1), s2 = plus(plus(a2, n, w.um), u, -kk - 1), r1 = plus(plus(a1, n, w.um + w.rueck), u, k1 + 1), r2 = plus(plus(a2, n, w.um + w.rueck), u, -k1 - 1);
  const xe = [...(p.an ? [0, 0, 0] : [-k1 - 1, -kk - 1, -1]), 0, 0, -1, -kk - 1, -k1 - 1];
  kanten.push([O1, O2], [a1, a2], ...(E1 ? [[O1, E1.p[2]]] : []), [O2, E2.p[2]], [s1, s2], ...(E1 ? [[O1, E1.p[0], false, true]] : []), [O2, E2.p[0], false, true], ...(E1 ? [[O1, E1.p[1], true, true]] : []), [O2, E2.p[1], true, true]);
  return { rand: [...zick(xe), [xe[2], y[2]], ...(E1 ? E1.p : [O1]), a1, s1, ...(w.rueck > 0 ? [r1, r2] : []), s2, a2, ...[...E2.p].reverse(), [xe[5], y[5]], ...zack(xe)], x: xe, kanten, falten: [(E1 || E2).grad, E2.grad] };
}

const ohneDoppelte = (l) => l.filter((q, i) => { const v = l[(i + l.length - 1) % l.length]; return Math.hypot(q[0] - v[0], q[1] - v[1]) > 1e-6; });
/** Abwicklung eines Blechs, Blick auf die Oberseite. b = {L, art, links:{art,k}, rechts:{art,k,laschen}}; L = Länge an der Außenkante */
export function attikaBlech(w, b, L = b.L) {
  const p = attikaProfil(w, b.art), re = endrand(p, w, b.rechts), li = endrand(p, w, b.links);
  const R = (q) => [L + q[0], q[1]], M = (q) => [-q[0], q[1]];
  for (let i = 0; i < 8; i++) if (L + re.x[i] + li.x[i] < 20) throw new Error('Eine Wand ist zu kurz für die beiden Ecken.');
  const kanten = [];
  for (let i = 1; i < 7; i++) if (p.S[i] > p.S[i - 1] && p.S[i] < p.S[i + 1]) kanten.push([[-li.x[i], -p.S[i]], [L + re.x[i], -p.S[i]], p.an && i === 3]);
  kanten.push(...re.kanten.map(([a, c, ...m]) => [R(a), R(c), ...m]), ...li.kanten.map(([a, c, ...m]) => [M(a), M(c), ...m]));
  const kontur = ohneDoppelte([...li.rand.map(M).reverse(), ...re.rand.map(R)]), xs = kontur.map(q => q[0]);
  return { kontur, kanten, p, L, innen: L + re.x[4] + li.x[4], breit: Math.max(...xs) - Math.min(...xs), falten: re.falten || li.falten };
}

// ---------- Schiebleisten ----------
/** Knabberkeil: halbrund R 1,5, beginnt 3 mm vor der Ecke c, Richtung g, halber Öffnungswinkel h. Trifft die Gerade [p, r] links und [q, s] rechts davon */
function knabber(c, g, h, links, rechts) {
  const d = [Math.cos(g), Math.sin(g)], m = plus(c, d, 4.5), P = (w) => [m[0] + 1.5 * Math.cos(w), m[1] + 1.5 * Math.sin(w)];
  const treffer = (von, w, [q, s]) => { const e = [Math.cos(w), Math.sin(w)], det = e[0] * -s[1] + e[1] * s[0], v = [q[0] - von[0], q[1] - von[1]]; return plus(von, e, (v[0] * -s[1] + v[1] * s[0]) / det); };
  const a = P(g + Math.PI / 2 + h), b = P(g - Math.PI / 2 - h), bogen = Array.from({ length: 9 }, (_, i) => P(g + Math.PI / 2 + h + (Math.PI - 2 * h) * i / 8));
  return [treffer(a, g + h, links), ...bogen, treffer(b, g - h, rechts)];
}
/** Leiste für eine 90°-Ecke in einem Stück, 60 breit. x = 0 am vorspringenden, Lm am zurückspringenden Eck */
export function eckleiste(w, art) {
  const p = attikaProfil(w), breite = 2 * w.leiste + SPIEL, b = breite / 2, f = p.kopf, Lm = Math.hypot(p.D, f), phi = Math.acos(p.D / Lm), H = art === 'aussen' ? w.innen : w.aussen, h = LEISTE_UM, r = Math.SQRT1_2, AB = 18, la = 10, E = 30;
  const d = [Math.cos(phi), Math.sin(phi)], n = [-d[1], d[0]], ww = b / Math.tan(phi), X1 = Lm + b, X2 = X1 + H, W = X2 + b, q = (l, s) => plus(plus([0, 0], n, s), d, l);
  const oben = [[plus([0, 0], n, AB), d], [[0, b + h], [1, 0]], [plus([X2, b], [r, r], E), [r, -r]]]; // Außenkanten: Abkantung, Umschlag, Einhang
  const halb = [...knabber([ww, b], (phi + Math.PI / 2) / 2 + Math.PI / 4, phi / 2 + 4 * GRAD, oben[0], oben[1]), ...knabber([X1, b], Math.PI / 2, 14 * GRAD, oben[1], oben[1]), ...knabber([X2, b], 67.5 * GRAD, 26.5 * GRAD, oben[1], oben[2]), plus([W, 0], [r, r], E)];
  const kontur = [[0, 0], q(-la, 2), q(-la, AB - 2), q(0, AB), ...halb, [W, 0], ...[...halb].reverse().map(([x, y]) => [x, -y]), [n[0] * AB, -n[1] * AB]];
  const mitte = 2 * Math.asin(Math.sin(w.gef * GRAD) * Math.SQRT1_2) / GRAD, kanten = [];
  if (mitte > 0.5) kanten.push([[0, 0], [X1, 0], art === 'aussen']);
  for (const z of [1, -1]) kanten.push([[0, 0], [ww, z * b]], [[ww + 3, z * b], [X1 - 3, z * b]], [[X1 + 3, z * b], [X2 - 3, z * b]], [[X2, z * b], [W, 0]]);
  kanten.push([[X1, -b], [X1, b]], [[X2, -b], [X2, b]], [[0, 0], q(0, AB)]);
  const xs = kontur.map(c => c[0]), ys = kontur.map(c => c[1]);
  return { kontur, kanten, breite, Lm, X1, X2, laenge: Math.max(...xs) - Math.min(...xs), quer: 90 + (art === 'aussen' ? -1 : 1) * Math.asin(Math.sin(w.gef * GRAD) * Math.SQRT1_2) / GRAD, mitte, hoch: Math.max(...ys) - Math.min(...ys) };
}
/** Leiste für den geraden Stoß: Breite = 2 Umschläge + Luft + Spiel */
export function querleiste(w, art = 'attika') {
  const breite = 2 * w.leiste + w.luft + SPIEL, b = breite / 2, h = LEISTE_UM, U = 10, p = attikaProfil(w, art), a = p.teile[2], U0 = p.an ? 0.01 : U, Y = [0, U0, U0 + a, U0 + a + p.kopf, U0 + a + p.kopf + w.innen, U0 + a + p.kopf + w.innen + U].map(y => -y);
  const seite = [[[b + h, 0], [0, -1]], [[b + h, 0], [0, -1]]]; // Außenkante des Umschlags
  const rechts = [[b - 3, Y[0]], [b, Y[1]], [b + h, Y[1]], ...[2, 3].flatMap(i => knabber([b, Y[i]], 0, 14 * GRAD, ...seite)), [b + h, Y[4]], [b, Y[4]], [b - 3, Y[5]]], kanten = [];
  for (const z of [1, -1]) for (const i of [1, 2, 3]) kanten.push([[z * b, Y[i] - (i === 1 ? 0 : 3)], [z * b, Y[i + 1] + (i === 3 ? 0 : 3)]]);
  for (const i of p.an ? [2, 3, 4] : [1, 2, 3, 4]) kanten.push([[-b, Y[i]], [b, Y[i]], p.an && i === 2]);
  return { kontur: [...rechts, ...[...rechts].reverse().map(([x, y]) => [-x, y])], kanten, breite, laenge: -Y[5], hoch: breite + 2 * h, kette: p.an ? [0, ...Y.slice(2).map(y => -y)] : Y.map(y => -y) };
}

// ---------- Einteilung ----------
/** Wand der Länge L in Bleche teilen: am Eck höchstens maxEck, sonst max, möglichst gleich lang */
export function teilen(L, ecken, w) {
  for (let n = 1; n < 400; n++) {
    const cap = Array.from({ length: n }, (_, i) => (i === 0 && ecken[0] != null) || (i === n - 1 && ecken[1] != null) ? Math.min(w.max, w.maxEck) - Math.max(i === 0 ? ecken[0] || 0 : 0, i === n - 1 ? ecken[1] || 0 : 0) : w.max);
    const soll = L - (n - 1) * w.luft;
    if (cap.some(c => c <= 0) || cap.reduce((a, b) => a + b, 0) < soll - 1e-6) continue;
    const aus = Array(n).fill(null);
    for (let rest = soll, offen = n; ;) {
      const je = rest / offen, voll = aus.map((x, i) => (x == null && cap[i] < je - 1e-9 ? i : -1)).filter(i => i >= 0);
      if (!voll.length) { aus.forEach((x, i) => { if (x == null) aus[i] = je; }); break; }
      for (const i of voll) { aus[i] = cap[i]; rest -= cap[i]; offen--; }
    }
    const rund = aus.map(Math.round); // ganze mm, der Rest kommt ins längste Blech
    const lang = rund.indexOf(Math.max(...rund)); rund[lang] += soll - rund.reduce((a, b) => a + b, 0);
    return rund;
  }
  throw new Error('Die Wand lässt sich so nicht teilen, bitte Blechlängen prüfen.');
}

/** Alles zusammen: Bleche, Leisten, Halter, Hinweise */
export function attikaRechnen(w) {
  const fehlt = attikaFehlt(w);
  if (fehlt.length) throw new Error('Es fehlt: ' + fehlt.join(', ') + '.');
  const p = attikaProfil(w), n = w.waende.length, hinweise = [], warn = (text) => hinweise.push({ art: 'warnung', text }), info = (text) => hinweise.push({ art: 'hinweis', text });
  const nach = (i) => (i < n - 1 ? i + 1 : w.zu ? 0 : -1);
  // Ecke nach Wand i, gesehen von Wand "von" (i oder die danach). k < 0: Blech wird nach innen kürzer
  const ecke = (i, von) => {
    const x = w.waende[i], andere = w.waende[von === i ? nach(i) : i], haus = istAnschluss(x) || istAnschluss(w.waende[nach(i)]);
    if (x.ecke === 'gerade') return { art: 'stoss', k: 0, dreh: 0, gerade: true, uebergang: istAnschluss(x) !== istAnschluss(w.waende[nach(i)]) };
    const g = (180 - x.winkel) * (x.ecke === 'aussen' ? 1 : -1);
    return { art: x.ecke, winkel: x.winkel, dreh: g, k: -Math.tan(g / 2 * GRAD), haus, flach: !istAnschluss(w.waende[von]) && istAnschluss(andere) };
  };
  const istLetzte = (i) => !w.zu && i === n - 1, ende = (i) => (istLetzte(i) ? { art: w.waende[i].ecke, k: 0 } : ecke(i, i));
  if (w.zu && n < 3) throw new Error('Ein geschlossener Umlauf braucht mindestens drei Wände.');
  w.waende.forEach((x, i) => { const weiter = istEck(x.ecke) || x.ecke === 'gerade'; if (!istLetzte(i) && !weiter) throw new Error(`Nach Wand ${i + 1} fehlt die Ecke.`); if (istLetzte(i) && weiter) throw new Error('Nach der letzten Wand kommt ein Ende oder der Umlauf ist geschlossen.'); });
  // so weit steht das Blech über die Wandecke hinaus
  const halb = (e, o) => (istEck(e.art) ? (e.flach ? 0 : -o * e.k) : e.gerade ? -w.luft / 2 : e.art === 'ende' ? w.ueber : 0);
  const istLetzteZu = (i) => w.zu && i === n - 1, waende = [], bleche = [], stoesse = [];
  const start = (w.richtung || 0) * GRAD;
  let P = [0, 0], r = [Math.cos(start), Math.sin(start)], summe = 0;
  w.waende.forEach((x, i) => {
    const art = istAnschluss(x) ? 'anschluss' : 'attika', p = attikaProfil(w, art);
    const li = i ? ecke(i - 1, i) : w.zu ? ecke(n - 1, 0) : { art: w.anfang, k: 0 }, re = ende(i), innen = [r[1], -r[0]];
    const v = halb(li, p.o), h = halb(re, p.o), L = x.l + v + h, cap = (e) => (istEck(e.art) ? Math.max(0, e.k * (p.D - (e.flach ? p.o : 0))) : null);
    const teile = teilen(L, [cap(li), cap(re)], w), wand = { nr: i + 1, art, p, l: x.l, L, v, P, r, innen, li, re, bleche: [], Q: plus(P, r, x.l) };
    let a = -v;
    teile.forEach((t, j) => {
      const b = { nr: bleche.length + 1, wand: i + 1, art, L: t, a, links: j ? { art: 'stoss', k: 0 } : { ...li }, rechts: j < teile.length - 1 ? { art: 'stoss', k: 0 } : { ...re, laschen: istEck(re.art) } };
      Object.assign(b, attikaBlech(w, b)); bleche.push(b); wand.bleche.push(b);
      a += t;
      if (j < teile.length - 1) { stoesse.push({ wand, s: a + w.luft / 2, bleche: [bleche.length - 1, bleche.length] }); a += w.luft; }
    });
    waende.push(wand);
    P = wand.Q;
    if (re.gerade) stoesse.push({ wand, s: x.l, bleche: [bleche.length - 1, istLetzteZu(i) ? 0 : bleche.length], uebergang: re.uebergang });
    if (istEck(re.art)) { const g = -re.dreh * GRAD; summe += re.dreh; r = [r[0] * Math.cos(g) - r[1] * Math.sin(g), r[0] * Math.sin(g) + r[1] * Math.cos(g)]; }
  });
  if (w.zu) {
    if (Math.abs(Math.abs(summe) - 360) > 0.05) throw new Error(`Der Umlauf schließt nicht: Die Ecken ergeben ${zahl(Math.abs(summe), 1)}°, nötig sind 360°.`);
    const ab = Math.hypot(...P);
    if (ab > 20) warn(`Der Umlauf schließt nicht: Am Ende fehlen ${zahl(ab / 10, 1)} cm. Bitte die Wandlängen prüfen.`);
  }
  // Gleiche Bleche zusammenfassen
  const gruppen = new Map(), art = (e) => [e.art, Math.round(e.k * 1e4), !!e.laschen, !!e.flach, !!e.uebergang].join();
  for (const b of bleche) { const k = [b.art, Math.round(b.L * 10), art(b.links), art(b.rechts)].join('|'); if (!gruppen.has(k)) gruppen.set(k, { ...b, nummern: [] }); gruppen.get(k).nummern.push(b.nr); }
  const ecken = waende.map(x => x.re).filter(e => istEck(e.art));
  const leisten = [];
  for (const a of ['aussen', 'innen']) {
    const frei = ecken.filter(e => e.art === a && !e.haus), z = frei.filter(e => Math.abs(e.winkel - 90) < 0.01).length, andere = frei.length - z;
    if (z) leisten.push({ name: `Schiebleiste ${ENDEN[a]}`, art: a, stueck: z, ...eckleiste(w, a) });
    if (andere) warn(`${andere} ${andere === 1 ? 'Ecke ist' : 'Ecken sind'} nicht 90°. Die Schiebleiste dafür zeichnet die App noch nicht.`);
  }
  const gerade = stoesse.filter(x => !x.uebergang), amHaus = gerade.filter(x => x.wand.art === 'anschluss').length;
  if (gerade.length > amHaus) leisten.push({ name: 'Schiebleiste gerader Stoß', art: 'stoss', stueck: gerade.length - amHaus, ...querleiste(w) });
  if (amHaus) leisten.push({ name: 'Schiebleiste Stoß Wandanschluss', art: 'stossWand', stueck: amHaus, ...querleiste(w, 'anschluss') });
  const sonder = ecken.filter(e => e.haus).length + stoesse.length - gerade.length;
  if (sonder) warn(`${sonder} ${sonder === 1 ? 'Schiebleiste' : 'Schiebleisten'} an der Hauswand (Ecke oder Übergang zum Wandanschlussblech) zeichnet die App noch nicht.`);
  if (ecken.some((e, i) => e.haus && e.flach && e.art === 'innen')) warn('An einer Innenecke trifft die Attika auf ein Wandanschlussblech. Bitte die Hauswand prüfen.');
  // Hinweise zu Maßen
  const hoch = w.gebHoehe, min = !pos(hoch) ? 0 : hoch <= 8 ? 50 : hoch <= 20 ? 80 : 100;
  if (Math.min(w.aussen, w.innen) < min) warn(`Schenkel mindestens ${min / 10} cm bei ${zahl(hoch, 1).replace(',0', '')} m Gebäudehöhe (Klempnerfachregel, Tabelle 18).`);
  if (w.mauer < 100) warn('Die Mauerdicke ist unter 10 cm. Eingabe ist in mm.');
  if (Math.min(w.ueber, ueberInnen(w)) < 20) warn('Die Tropfkante muss mindestens 2 cm vor der Wand liegen (Klempnerfachregel, Tabelle 18).');
  if (w.maxEck > 4000) warn('Ab einer Ecke sind höchstens 4 m bis zum ersten Stoß erlaubt (Klempnerfachregel, Tabelle 19).');
  if (w.max > 8000) warn('Zwischen zwei Stößen sind höchstens 8 m erlaubt (Klempnerfachregel, Tabelle 19).');
  if (bleche.some(b => b.breit > MASCHINE)) warn('Mindestens ein Blech ist länger als 6,40 m, die Maschine kantet das nicht.');
  // Ausdehnung am Stoß: Einbau bei 10 °C, Blech bis 80 °C. Ein Eckblech schiebt ganz zum Stoß hin, ein Blech dazwischen je zur Hälfte
  const dehn = Math.max(0, ...stoesse.map(s => s.bleche.reduce((a, i) => { const b = bleche[i]; return a + b.L * (istEck(b.links.art) || istEck(b.rechts.art) ? 1 : 0.5); }, 0) * (DEHNUNG[w.material] || 24) * 70e-6));
  if (Math.round(dehn) > w.luft) warn(`Am Stoß dehnen sich die Bleche um bis zu ${zahl(dehn, 1)} mm (Einbau bei 10°, Blech bis 80°). Die Luft ist ${zahl(w.luft)} mm: kürzer teilen oder mehr Luft geben.`);
  // v85: Anschluss an die Hauswand
  let anschluss = null;
  if (mitHauswand(w)) {
    const hoehe = anschlussHoehe(w), soll = anschlussSoll(w), strecken = [...waende.filter(istAnschluss).map(x => x.l), ...waende.flatMap(x => [x.li, x.re].filter(en => en.art === 'wand').map(() => x.p.D))];
    anschluss = { hoehe, soll, lang: waende.filter(istAnschluss).reduce((a, x) => a + x.l, 0), enden: waende.reduce((a, x) => a + (x.li.art === 'wand') + (x.re.art === 'wand'), 0), kapp: strecken.reduce((a, l) => a + l, 0), schrauben: strecken.reduce((a, l) => a + Math.ceil(l / KAPPLEISTE.abstand - 1e-9) + 1, 0) };
    if (hoehe < soll) warn(`Die Anschlusshöhe an der Hauswand ist ${zahl(hoehe)} mm, nötig sind mindestens ${soll} mm bei ${zahl(w.gef, 1).replace(',0', '')}° Gefälle (Klempnerfachregel, Tabelle 16).`);
    hinweise.push({ art: 'gut', text: `Hauswand: ${zahl(hoehe)} mm hochgekantet. Kappleiste ${laenge(anschluss.kapp)} m, überdeckt mindestens ${KAPPLEISTE.ueberdeckung} mm, befestigt alle ${KAPPLEISTE.abstand} mm (${anschluss.schrauben} Stück).` });
  }
  const e = { w, p, anschluss, waende, bleche, gruppen: [...gruppen.values()], stoesse, ecken, leisten, hinweise, dehn, meter: waende.reduce((a, x) => a + x.L, 0) };
  e.halter = halter(e, warn, info);
  if (anschluss?.lang) info('Die Halter sind nur für die Attika gerechnet, nicht für das Wandanschlussblech.');
  return e;
}

const haltekraft = (w) => HALTER[w.halter].kraft.find(([s]) => Math.max(w.aussen, w.innen) <= s);
/** Haltekraft in kN ohne eigene Angabe, null wenn es für die Schenkelhöhe keinen Wert gibt */
export const haltekraftStandard = (w) => HALTER[w.halter].last ?? haltekraft(w)?.[1] ?? null;
/** Halter aus Windsog und Haltekraft: Abstand = Kraft / (Sog x Zuschnitt). Eckbereich e/4 enger, je Ecke, Ende und Stoß ein Halter */
function halter(e, warn, info) {
  const { w, waende, stoesse } = e, h = HALTER[w.halter], eigen = pos(w.last) ? w.last : null, attiken = waende.filter(x => x.art !== 'anschluss'), aus = { ...h, art: w.halter, meter: attiken.reduce((a, x) => a + x.L, 0) };
  let l = w.gebLaenge, b = w.gebBreite;
  if (w.zu && !pos(l) && !pos(b)) { const xs = waende.map(x => x.P[0]), ys = waende.map(x => x.P[1]); l = Math.max(...xs) - Math.min(...xs); b = Math.max(...ys) - Math.min(...ys); }
  const fehlt = [[w.zone, 'Windzone'], [pos(w.gebHoehe), 'Gebäudehöhe'], [pos(l), 'Gebäudelänge'], [pos(b), 'Gebäudebreite']].filter(([x]) => !x).map(([, x]) => x);
  if (fehlt.length) { info(`Für die Halter fehlt noch: ${fehlt.join(', ')}.`); return { ...aus, fehlt }; }
  let sog;
  try { sog = windsog({ zone: w.zone, gebHoehe: w.gebHoehe, neigung: 0 }); } catch (f) { warn(f.message); return { ...aus, fehlt: [] }; }
  const Z = e.p.zuschnitt / 1000, ez = Math.min(Math.max(l, b), 2000 * w.gebHoehe), eck = ez / 4;
  Object.assign(aus, { sog: { eck: sog.F, rand: sog.G }, eckbereich: eck });
  if (w.zone === 4) warn('Windzone 4: Küste und Inseln haben höhere Lasten. Nur mit Nachweis vom Statiker.');
  if (h.last) {
    aus.auslastung = sog.F / 1.5 * Z / (eigen || h.last); // Herstellerwert gilt gegen die Last ohne Sicherheitsbeiwert
    const pr = Math.round(aus.auslastung * 100), t = `${h.name.replace(', durchgehend', '')} ist bei Zuschnitt ${zahl(e.p.zuschnitt / 10, 1)} cm im Eckbereich zu ${pr} % ausgelastet`;
    if (pr >= 100) warn(`${t}: überlastet, stärkeres Blech oder Halter nehmen.`); else if (pr >= 80) info(`${t}: Grenzbereich.`); else hinweisGut(e, `${t}.`);
    return aus;
  }
  const wert = eigen ? [0, eigen] : haltekraft(w);
  if (!wert) { warn('Für Schenkel über 15 cm gibt es keinen Wert für den Halter.'); return aus; }
  const ab = (s) => Math.min(h.hoechst, wert[1] / (s * Z) * 1000);
  Object.assign(aus, { kraft: wert[1], abstandEck: ab(sog.F), abstandRand: ab(sog.G), punkte: [], maxEck: 0, maxRand: 0 });
  const setzen = (wand, s, eckig) => aus.punkte.push({ wand: wand.nr, s, eck: eckig, x: plus(wand.P, wand.r, s) });
  for (const x of attiken) {
    const v = -x.v, z = x.l + x.L - x.l - x.v, art = (en) => en.art === 'aussen' || en.art === 'ende', nahe = (s) => (art(x.li) && s - v < eck - 1e-6) || (art(x.re) && z - s < eck - 1e-6);
    const fest = [v, ...stoesse.filter(s => s.wand === x).map(s => s.s), z], grenzen = [...(art(x.li) ? [v + eck] : []), ...(art(x.re) ? [z - eck] : [])];
    const marken = [...new Set([...fest, ...grenzen.filter(g => g > v + 1 && g < z - 1)])].sort((a, c) => a - c);
    if (x.nr === 1 || x.li.art !== 'aussen' && x.li.art !== 'innen') setzen(x, v, nahe(v)); // an Ecken zählt der Halter der Wand davor
    for (let i = 1; i < marken.length; i++) {
      const a = marken[i - 1], c = marken[i], eckig = nahe((a + c) / 2), stk = Math.max(1, Math.ceil((c - a) / (eckig ? aus.abstandEck : aus.abstandRand) - 1e-9)), je = (c - a) / stk;
      aus[eckig ? 'maxEck' : 'maxRand'] = Math.max(aus[eckig ? 'maxEck' : 'maxRand'], je);
      for (let j = 1; j <= stk; j++) if (!(w.zu && x === waende[waende.length - 1] && i === marken.length - 1 && j === stk)) setzen(x, a + je * j, eckig);
    }
  }
  hinweisGut(e, `${aus.punkte.length} Halter 70 x 2: im Eckbereich (${laenge(eck)} m ab der Ecke) höchstens ${zahl(aus.abstandEck / 10)} cm, sonst höchstens ${zahl(aus.abstandRand / 10)} cm Abstand.`);
  return aus;
}
const hinweisGut = (e, text) => e.hinweise.push({ art: 'gut', text });

// ---------- Kantteile für die Kantliste ----------
/** Schenkel [cm, Biegewinkel davor, Umschlag] je Kantteil, dazu die Stücke. Länge = über alles, also samt Gehrung und Laschen, auf ganze cm aufgerundet (so zeigt sie die Kantliste) */
export function attikaKantteile(e) {
  const { w } = e, rand = w.rueck > 0, teile = [];
  const stuecke = (art) => {
    const lagen = new Map();
    for (const g of e.gruppen.filter(g => g.art === art)) { const l = Math.ceil(g.breit / 10 - 1e-6) / 100; lagen.set(l, [...(lagen.get(l) || []), ...g.nummern]); }
    return [...lagen].map(([l, n]) => ({ laenge: l, stueck: n.length, lage: `Blech ${n.sort((a, b) => a - b).join(', ')}` }));
  };
  const innen = [[w.innen, 90 - w.gef], [w.um, 140], ...(rand ? [[w.rueck, 0, true]] : [])], attika = stuecke('attika'), haus = stuecke('anschluss');
  if (attika.length) teile.push({ rolle: 'profil', name: 'Attika Abdeckung', richtung: rand ? -50 : 130, schenkel: [...(rand ? [[w.rueck], [w.um, 0, true]] : [[w.um]]), [w.aussen, 140], [e.p.kopf, 90 + w.gef], ...innen], abschnitte: attika });
  // Aufkantung und Schenkel innen stehen auf verschiedenen Seiten des Kopfs: die Kantung an der Wand geht in die andere Richtung
  if (haus.length) { const p = attikaProfil(w, 'anschluss'); teile.push({ rolle: 'anschluss', name: 'Wandanschlussblech', richtung: 90, schenkel: [[p.teile[2]], [p.kopf, -(90 - w.gef)], ...innen], abschnitte: haus }); }
  for (const l of e.leisten) teile.push({ rolle: l.art, name: l.name.replace('Schiebleiste', 'Leiste').replace('gerader ', ''), richtung: 180, schenkel: [[LEISTE_UM], [l.breite, 0, true], [LEISTE_UM, 0, true]], abschnitte: [{ laenge: Math.ceil(l.laenge / 10 - 1e-6) / 100, stueck: l.stueck }] });
  return teile;
}
