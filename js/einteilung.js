// v80 (Stefan, 24.12.2026): Einteilung von Dachflächen (Doppelstehfalz) und Fassaden (Winkelstehfalz).
// Reine Rechnung ohne Oberfläche. Alle Maße in mm in der Blechfläche gemessen, x entlang der Traufe, y nach oben. Falze laufen immer in y.
//
// Vorgaben Stefan: Scharbreite Dach = Band - 73, Fassade = Band - 80. Schmale Scharen außen, breite in der Mitte, Randschar nicht viel
// unter 300, eher 400. Ab 70° Neigung Fassade, nur Winkelstehfalz. Dach ab 3°. Jedes Dach ist für PV ausgelegt, Haften von Schatzer.

import { FALZE, falzvorlage } from './falze.js';
import { kaminFeld } from './kaminblech.js';
import { FASSADE, fassadeFuer, fassadeVorschlag } from './fassadendetails.js';

const GRAD = Math.PI / 180, EPS = 0.5;
export const BAENDER = [500, 600, 650, 670];
export const ABZUG = { dach: 73, fassade: 80 };
export const EBEN_AB = 70; // ab dieser Neigung ist es Fassade
export const FORMEN = { rechteck: 'Rechteck', trapez: 'Trapez', dreieck: 'Dreieck', frei: 'Freie Form' };
export const LAGEN = { symmetrisch: 'Symmetrisch, schmale Scharen außen', links: 'Von links', rechts: 'Von rechts', gleich: 'Alle Scharen gleich breit', laibung: 'Falz auf den Kanten der Einbauten', linie: 'Falz auf fester Linie', kamin: 'Falze nach dem Kamin, 20 bis 30 cm Abstand' };
export const EINBAUTEN = { kamin: 'Kamin', fenster: 'Fenster', gaube: 'Gaube', tuer: 'Tür', sonst: 'Aussparung' };
// Längste Schar und Mindestdicke: Klempnerfachregel ZVSHK. dichte in kg/dm³
export const MATERIAL = {
  alu: { name: 'Aluminium', max: 10000, dicke: 0.7, dichte: 2.7 }, zink: { name: 'Titanzink', max: 10000, dicke: 0.7, dichte: 7.2 },
  kupfer: { name: 'Kupfer', max: 10000, dicke: 0.6, dichte: 8.9 }, edelstahl: { name: 'Edelstahl', max: 14000, dicke: 0.5, dichte: 7.9 },
  stahl: { name: 'Stahl verzinkt', max: 14000, dicke: 0.6, dichte: 7.85 },
};
export const STANDARD = {
  neigung: null, form: 'rechteck', b: null, h: null, oben: null, versatz: 0, spitze: null, punkte: [[0, 0], [8000, 0], [8000, 5000], [0, 5000]],
  oeffnungen: [], band: 600, baender: [...BAENDER], randBand: false, lage: 'symmetrisch', linie: null, minRand: 300, falzAbstand: null,
  zugUnten: 0, zugOben: 0, material: 'alu', dicke: 0.7, details: {}, laibung: false,
  ort: '', zone: null, gebHoehe: null, gebLaenge: null, gebBreite: null, dachform: 'sattel', untergrund: 'holz', haftlast: 1600, haftMax: null, fest: 3000,
};
// Abstand Falz zu Einbau. Dach: mindestens 20 cm, lieber 30 (Stefan, 24.12.2026; Fachregel rund 200)
export const falzAbstand = (w) => w.falzAbstand ?? (istFassade(w) ? 100 : 200);
const WUNSCH = 300;
// v82 (Stefan, 27.12.2026): An der Fassade endet der Falz immer auf der Laibung von Fenstern und Türen, bei jeder Einteilung.
// Schalter laibung, damit vorher gespeicherte Einteilungen bleiben, wie sie sind.
export const laibungen = (w) => (w.laibung && istFassade(w) ? w.oeffnungen.filter(o => o.art === 'fenster' || o.art === 'tuer').flatMap(o => [o.x, o.x + o.b]) : []);
export const istFassade = (w) => w.neigung >= EBEN_AB;
export const scharbreite = (w, band = w.band) => band - ABZUG[istFassade(w) ? 'fassade' : 'dach'];
const zahl = (x, n = 0) => x.toFixed(n).replace('.', ',');
export const meter = (x) => zahl(x / 1000, 2);

/** Was für die Einteilung noch fehlt (leer = vollständig) */
export function einteilungFehlt(w) {
  const pos = (x) => Number.isFinite(x) && x > 0, f = [];
  if (!Number.isFinite(w.neigung)) f.push('Neigung');
  if (w.form !== 'frei') {
    if (!pos(w.b)) f.push(w.form === 'rechteck' ? 'Breite' : 'Breite unten');
    if (!pos(w.h)) f.push('Höhe');
    if (w.form === 'trapez' && !pos(w.oben)) f.push('Breite oben');
  }
  if (!pos(w.band)) f.push('Band');
  if (w.lage === 'linie' && !Number.isFinite(w.linie)) f.push('Lage der festen Linie');
  if (w.zeichnen && !w.skizze) return [...f, 'Umriss'];
  if (w.skizze) for (const i of w.skizze.offen || []) f.push(`Maß an Kante ${i + 1}`);
  (w.oeffnungen || []).forEach((o, i) => { if (![o.x, o.y].every(Number.isFinite) || !pos(o.b) || !pos(o.h)) f.push(`Maße von ${EINBAUTEN[o.art]} ${i + 1}`); });
  return f;
}

/** Umriss als Punkte gegen den Uhrzeigersinn */
export function umriss(w) {
  if (w.form === 'rechteck') return [[0, 0], [w.b, 0], [w.b, w.h], [0, w.h]];
  if (w.form === 'trapez') return [[0, 0], [w.b, 0], [(w.versatz || 0) + w.oben, w.h], [w.versatz || 0, w.h]];
  if (w.form === 'dreieck') return [[0, 0], [w.b, 0], [Number.isFinite(w.spitze) ? w.spitze : w.b / 2, w.h]];
  const p = w.punkte.filter((q, i, a) => { const v = a[(i + a.length - 1) % a.length]; return Math.hypot(q[0] - v[0], q[1] - v[1]) > 1; });
  const fl = p.reduce((s, q, i) => { const n = p[(i + 1) % p.length]; return s + q[0] * n[1] - n[0] * q[1]; }, 0);
  return fl < 0 ? p.reverse() : p;
}
/** Ränder der Fläche und Unterkanten der Einbauten: {key, p, q, art: unten|oben|seite|schraeg, name, oeffnung} */
export function raender(w) {
  const pts = umriss(w), fassade = istFassade(w);
  const liste = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dy = q[1] - p[1];
    const art = Math.abs(dy) <= Math.abs(dx) * 0.01 ? (dx > 0 ? 'unten' : 'oben') : Math.abs(dx) <= Math.abs(dy) * 0.01 ? 'seite' : 'schraeg';
    const name = { unten: fassade ? (w.ansicht === 'gaube' ? 'Unterkante' : 'Sockel') : 'Traufe', oben: fassade ? 'Oberkante' : 'First', seite: fassade ? 'Seitenrand' : 'Ortgang', schraeg: 'Schräger Rand' }[art];
    return { key: 'k' + i, p, q, art, name };
  });
  // Am Kamin mit Anschlussblechen gibt es unten keinen eigenen Wandanschluss mehr
  (w.oeffnungen || []).forEach((o, i) => !(o.art === 'kamin' && !fassade && o.bleche && o.bleche.hinten !== 'ohne') && liste.push({ key: `o${i}u`, p: [o.x + o.b, o.y], q: [o.x, o.y], art: 'oben', name: `${EINBAUTEN[o.art]} ${i + 1}, Unterkante`, oeffnung: true }));
  return liste;
}
export const detailName = (d) => (FALZE[d] || FASSADE[d]).name;
/** "Traufe: Traufabschlüsse", aber nicht "First: First, ..." */
export const randName = (r, d) => (!d ? r.name : detailName(d).startsWith(r.name) ? detailName(d) : `${r.name}: ${detailName(d)}`);
const grat = (r) => r.art === 'schraeg' && r.q[0] < r.p[0]; // die Fläche liegt unter dem schrägen Rand
/** Details, die an diesem Rand möglich sind. v88: Fassade nach den geprüften Entwürfen, Grat am schrägen Rand */
export function detailsFuer(rand, w) {
  if (istFassade(w)) return fassadeFuer(rand);
  return rand.oeffnung ? ['wand'] : rand.art === 'unten' ? ['traufe'] : rand.art === 'oben' ? ['vorgekantet', 'einlaufend', 'wand'] : grat(rand) ? ['grat'] : [];
}
/** v88 (Stefan, 01.01.2027): Die App vergibt die Details an den Rändern selbst. Was er antippt und ändert, steht in w.eigen und bleibt. */
export function detailsVorschlagen(w) {
  if (!w.auto) return;
  const xs = umriss(w).map(p => p[0]), L = Math.min(...xs), R = Math.max(...xs);
  for (const r of raender(w)) {
    if (w.eigen?.[r.key]) continue;
    const aussen = Math.abs(r.p[0] - L) < 1 || Math.abs(r.p[0] - R) < 1;
    const d = istFassade(w) ? fassadeVorschlag(r, w, aussen) : r.oeffnung ? (w.oeffnungen[parseInt(r.key.slice(1))].art === 'fenster' ? '' : 'wand') : { unten: 'traufe', oben: 'vorgekantet', schraeg: grat(r) && geht('grat', w, r) ? 'grat' : '' }[r.art] || '';
    if (d) w.details[r.key] = d; else delete w.details[r.key];
  }
}
/** Gibt es dieses Falzdetail an diesem Rand bei dieser Neigung? Sonst wird es nicht vorgeschlagen */
const geht = (form, w, r) => { try { detailWerte(form, w.neigung, r); return true; } catch { return false; } };
/** Grat zur Traufe im Grundriss aus dem Winkel des Randes in der Dachfläche */
const gratBeta = (r, neigung) => Math.round(Math.atan(Math.abs((r.q[1] - r.p[1]) / (r.q[0] - r.p[0])) * Math.cos(neigung * GRAD)) / GRAD * 10) / 10;
/** Alle Falzdetails einer Dachfläche mit ihren Maßen, jedes einmal */
export function detailListe(w) {
  const m = new Map();
  if (!istFassade(w)) for (const r of raender(w)) { const form = w.details?.[r.key]; if (FALZE[form]) try { const v = detailWerte(form, w.neigung, r); m.set(JSON.stringify(v), v); } catch { /* Neigung für dieses Detail nicht möglich */ } }
  return [...m.values()];
}
/** Maße für falzvorlage(): Standard, die Neigung der Fläche und eine Aufkantung, die für diese Neigung hoch genug ist */
export function detailWerte(form, neigung, rand = null) {
  const werte = { form, ...FALZE[form].standard, ...(form === 'traufe' ? {} : { neigung }), ...(form === 'grat' && rand ? { beta: gratBeta(rand, neigung) } : {}) };
  for (;;) {
    try { falzvorlage(werte); return werte; } catch (e) { if (!/zu niedrig/.test(e.message) || werte.auf >= 400) throw e; werte.auf += 10; }
  }
}
// Zugabe in der Scharlänge, die das Detail braucht
function detailZugabe(form, w, rand) {
  if (FASSADE[form]) return FASSADE[form].zugabe;
  try { const d = detailWerte(form, w.neigung, rand); return form === 'traufe' ? d.traufe : d.auf + (d.rueck || 0); } catch { return 0; }
}

const schneiden = (a, b, c, d) => { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < -1e-6 && s(c, d, a) * s(c, d, b) < -1e-6; };
function pruefen(w) {
  const fehlt = einteilungFehlt(w);
  if (fehlt.length) throw new Error('Es fehlt: ' + fehlt.join(', ') + '.');
  if (w.neigung < 3) throw new Error('Unter 3° Neigung ist Stehfalz technisch nicht möglich.');
  if (w.neigung > 90) throw new Error('Die Neigung geht nur bis 90°.');
  const p = umriss(w), n = p.length;
  if (n < 3) throw new Error('Die Fläche braucht mindestens drei Ecken.');
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (schneiden(p[i], p[i + 1], p[j], p[(j + 1) % n])) throw new Error('Der Umriss überschneidet sich.');
  const xs = p.map(q => q[0]), breit = Math.max(...xs) - Math.min(...xs);
  if (scharbreite(w) < 100) throw new Error('Das Band ist zu schmal.');
  if (breit < 100 || breit > 200000 || Math.max(...p.map(q => q[1])) - Math.min(...p.map(q => q[1])) > 100000) throw new Error('Die Größe der Fläche passt nicht. Alle Maße in Metern eingeben.');
  if (w.lage === 'linie' && (w.linie < Math.min(...xs) || w.linie > Math.max(...xs))) throw new Error('Die feste Linie liegt außerhalb der Fläche.');
}

/** Breiten von innen nach außen: volle Scharen, außen so wenige schmalere wie nötig, damit keine unter min fällt */
export function nachAussen(breite, D, min) {
  const n = Math.floor((breite + EPS) / D), rest = breite - n * D;
  if (rest <= EPS) return Array(n).fill(breite / n);
  let k = 1;
  while (k <= n && ((k - 1) * D + rest) / k < min) k++;
  if (k > n + 1) k = n + 1;
  return [...Array(n + 1 - k).fill(D), ...Array(k).fill(((k - 1) * D + rest) / k)];
}
function symmetrisch(W, D, min) {
  const wahl = [0, 1].filter(c => c === 0 || W >= D - EPS).map(c => {
    const r = W - c * D > EPS ? nachAussen((W - c * D) / 2, D, min) : [], aussen = r[r.length - 1] ?? D;
    const schmal = r.filter(x => x < D - EPS).length;
    return { breiten: [...[...r].reverse(), ...(c ? [D] : []), ...r], note: (aussen < min - EPS ? 100 : 0) + (aussen < Math.min(400, D) - EPS ? 1.5 : 0) + schmal + r.length * 0.01 };
  });
  if (W <= D + EPS) return [W];
  return wahl.sort((a, b) => a.note - b.note)[0].breiten;
}
// Feste Falze neben und unter jedem Kamin: außen möglichst 300 mm Abstand, unter dem Kamin mindestens 200 mm von den Ecken
function nachKamin(w, L, R, D, min, gleich, summe) {
  const klein = falzAbstand(w), fest = [];
  for (const o of w.oeffnungen.filter(o => o.art === 'kamin').sort((a, b) => a.x - b.x)) {
    let best = null;
    for (let a = Math.max(WUNSCH, klein); a >= klein; a -= 10) for (const n of [2, 3, 4, 5, 6, 7, 8]) for (let c = n === 2 ? o.b / 2 : klein; c <= (n === 2 ? o.b / 2 : D - a); c += 10) {
      const innen = n === 2 ? null : (o.b - 2 * c) / (n - 2);
      if (a + c > D + EPS || innen != null && (innen > D + EPS || innen < Math.min(min, 200))) continue;
      const note = Math.max(0, klein - c) * 10 + (WUNSCH - a) + n * 40 + (innen != null && innen < min ? 100 : 0) + Math.abs((innen ?? a + c) - a - c) * 0.3;
      if (!best || note < best.note) best = { note, a, c, innen, n };
    }
    const f = best ? [o.x - best.a, o.x + best.c, ...Array.from({ length: Math.max(0, best.n - 3) }, (_, i) => o.x + best.c + best.innen * (i + 1)), ...(best.n > 2 ? [o.x + o.b - best.c] : []), o.x + o.b + best.a] : summe(o.x - klein, gleich(o.x - klein, o.x + o.b + klein));
    fest.push(...f.filter(x => x > L + 100 && x < R - 100 && x > (fest[fest.length - 1] ?? -Infinity) + 100));
  }
  if (!fest.length) return summe(L, symmetrisch(R - L, D, min));
  const x = summe(L, nachAussen(fest[0] - L, D, min).reverse());
  for (let i = 1; i < fest.length; i++) x.push(...summe(fest[i - 1], gleich(fest[i - 1], fest[i])).slice(1));
  return [...x, ...summe(fest[fest.length - 1], nachAussen(R - fest[fest.length - 1], D, min)).slice(1)];
}
/** x-Lagen aller Falze samt beiden Rändern, aufsteigend */
export function falzlagen(w) {
  const xs = umriss(w).map(p => p[0]), L = Math.min(...xs), R = Math.max(...xs), W = R - L, D = scharbreite(w), min = Math.min(w.minRand, D);
  const summe = (ab, breiten) => breiten.reduce((a, b) => [...a, a[a.length - 1] + b], [ab]);
  const gleich = (von, bis) => { const n = Math.max(1, Math.ceil((bis - von - EPS) / D)); return Array(n).fill((bis - von) / n); };
  const ecken = (l) => [...new Set(l.map(v => Math.round(v * 10) / 10))].filter(v => v > L + 1 && v < R - 1).sort((a, b) => a - b);
  let x;
  const kanten = w.lage === 'laibung' ? [] : ecken([...laibungen(w), ...(w.lage === 'linie' && laibungen(w).length ? [w.linie] : [])]);
  if (kanten.length) { // zwischen den Laibungen gleich breit, links und rechts davon nach der gewählten Einteilung
    const seite = (breite, links) => { const voll = nachAussen(breite, D, min); return w.lage === 'links' ? voll : w.lage === 'rechts' ? voll.reverse() : links ? voll.reverse() : voll; };
    const n = kanten.length - 1, rand = (von, bis, links) => (w.lage === 'gleich' ? gleich(von, bis) : seite(bis - von, links));
    x = summe(L, rand(L, kanten[0], true));
    for (let i = 1; i <= n; i++) x.push(...summe(kanten[i - 1], gleich(kanten[i - 1], kanten[i])).slice(1));
    x.push(...summe(kanten[n], rand(kanten[n], R, false)).slice(1));
    // genau auf der Kante, ohne Rundungsrest
    x = x.map(v => kanten.find(k => Math.abs(k - v) < 1e-6) ?? v);
  } else if (w.lage === 'links') x = summe(L, nachAussen(W, D, min));
  else if (w.lage === 'rechts') x = summe(L, nachAussen(W, D, min).reverse());
  else if (w.lage === 'gleich') x = summe(L, gleich(L, R));
  else if (w.lage === 'laibung' || w.lage === 'linie') {
    const fest = ecken(w.lage === 'linie' ? [w.linie] : w.oeffnungen.flatMap(o => [o.x, o.x + o.b]));
    if (!fest.length) x = summe(L, symmetrisch(W, D, min));
    else {
      x = summe(L, nachAussen(fest[0] - L, D, min).reverse());
      for (let i = 1; i < fest.length; i++) x = [...x, ...summe(fest[i - 1], gleich(fest[i - 1], fest[i])).slice(1)];
      x = [...x, ...summe(fest[fest.length - 1], nachAussen(R - fest[fest.length - 1], D, min)).slice(1)];
    }
  } else if (w.lage === 'kamin') x = nachKamin(w, L, R, D, min, gleich, summe);
  else x = summe(L, symmetrisch(W, D, min));
  x[x.length - 1] = R;
  return x;
}

// Fläche in senkrechte Streifen ohne Knick zerlegen. Zelle: {a, b, u: [ya, yb], o: [ya, yb], uk, ok}, uk und ok nennen den Rand
function zellen(w, falze, einbauten = w.oeffnungen) {
  const p = umriss(w), n = p.length, xs = [...falze, ...p.map(q => q[0])];
  const rand = p.map((q, i) => [q, p[(i + 1) % n], 'k' + i]).filter(([a, b]) => Math.abs(a[0] - b[0]) > 1e-6);
  const yBei = ([a, b], x) => a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
  for (const o of einbauten) {
    xs.push(o.x, o.x + o.b);
    for (const [a, b] of rand) for (const y of [o.y, o.y + o.h]) if ((a[1] - y) * (b[1] - y) < 0) xs.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]));
  }
  const L = falze[0], R = falze[falze.length - 1], x = xs.filter(v => v >= L - 1e-6 && v <= R + 1e-6).sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > 1e-3);
  const z = [];
  for (let i = 1; i < x.length; i++) {
    const a = x[i - 1], b = x[i], m = (a + b) / 2;
    const k = rand.filter(([c, d]) => (c[0] - m) * (d[0] - m) < 0).map(r => ({ y: yBei(r, m), l: [yBei(r, a), yBei(r, b)], key: r[2] })).sort((c, d) => c.y - d.y);
    let teile = [];
    for (let j = 0; j + 1 < k.length; j += 2) teile.push([k[j], k[j + 1]]);
    einbauten.forEach((o, nr) => {
      if (o.x > m || o.x + o.b < m) return;
      const key = (o.unterlage ? 'q' : 'o') + nr, u = { y: o.y, l: [o.y, o.y], key: key + 'u' }, h = { y: o.y + o.h, l: [o.y + o.h, o.y + o.h], key: key + 'o' };
      teile = teile.flatMap(([c, d]) => (h.y <= c.y || u.y >= d.y ? [[c, d]] : [...(u.y > c.y ? [[c, u]] : []), ...(h.y < d.y ? [[h, d]] : [])]));
    });
    for (const [c, d] of teile) if (d.y - c.y > 0.5) z.push({ a, b, u: c.l, o: d.l, uk: c.key, ok: d.key });
  }
  return z;
}

/** Vollständige Einteilung: Scharen mit Längen, Falze, Bandbedarf, Hinweise */
export function einteilen(w0) {
  const w = { ...STANDARD, ...w0 };
  pruefen(w);
  const fassade = istFassade(w), abzug = ABZUG[fassade ? 'fassade' : 'dach'], falze = falzlagen(w), rand = raender(w), pts = umriss(w);
  // Anschlussbleche am Kamin: Dort enden die Scharen am Querfalz, das Feld dazwischen gehört den Blechen
  const kamine = fassade ? [] : w.oeffnungen.map((_, i) => kaminFeld(w, falze, pts, i)).filter(Boolean), felder = kamine.filter(k => k.ergebnis);
  felder.forEach((f, i) => { if (felder.some((g, j) => j < i && !g.fehler && g.x < f.x + f.b - 1 && g.x + g.b > f.x + 1 && g.y < f.y + f.h + f.unterlage && g.y + g.h + g.unterlage > f.y)) { f.fehler = 'Die Anschlussbleche überschneiden sich mit dem Kamin daneben.'; delete f.ergebnis; } });
  const einbauten = w.oeffnungen.map((o, i) => felder.find(f => f.nr === i && f.ergebnis) || o), z = zellen(w, falze, einbauten), zFalz = zellen(w, falze);
  const ys = pts.map(p => p[1]), U = Math.min(...ys), O = Math.max(...ys);
  const winkel = Object.fromEntries(rand.map(r => [r.key, Math.abs(Math.atan((r.q[1] - r.p[1]) / ((r.q[0] - r.p[0]) || 1e-9)))]));
  const zugaben = new Map(), zugabe = (key, oben) => { const k = key + oben; if (!zugaben.has(k)) zugaben.set(k, zugabeRechnen(key, oben)); return zugaben.get(k); };
  const zugabeRechnen = (key, oben) => {
    if (key[0] === 'q') { const f = einbauten[parseInt(key.slice(1))]; return oben ? f.unterlage + f.einhang : f.umschlag; }
    const form = w.details[key]; return (form ? detailZugabe(form, w, rand.find(r => r.key === key)) : (oben ? w.zugOben : w.zugUnten) || 0) / Math.max(0.2, Math.cos(winkel[key] || 0)); };
  // zusammenhängende Zellen eines Streifens sind eine Schar
  const scharen = [];
  for (let i = 1; i < falze.length; i++) {
    const c = z.filter(q => q.a >= falze[i - 1] - 1e-3 && q.b <= falze[i] + 1e-3), gruppe = c.map((_, k) => k);
    const wurzel = (k) => (gruppe[k] === k ? k : wurzel(gruppe[k]));
    c.forEach((p, k) => c.forEach((q, l) => { if (Math.abs(p.b - q.a) < 1e-3 && Math.min(p.o[1], q.o[0]) - Math.max(p.u[1], q.u[0]) > 1) gruppe[wurzel(l)] = wurzel(k); }));
    const teile = [...new Set(c.map((_, k) => wurzel(k)))].map(k => c.filter((_, l) => wurzel(l) === k)).sort((p, q) => p[0].u[0] - q[0].u[0]);
    teile.forEach((t, k) => {
      const unten = Math.min(...t.flatMap(q => q.u)), oben = Math.max(...t.flatMap(q => q.o)), breite = falze[i] - falze[i - 1], zuschnitt = breite + abzug;
      const zu = Math.max(0, ...t.map(q => zugabe(q.uk, false))), zo = Math.max(0, ...t.map(q => zugabe(q.ok, true)));
      const flaeche = t.reduce((s, q) => s + (q.b - q.a) * (q.o[0] - q.u[0] + q.o[1] - q.u[1]) / 2, 0);
      const l = t[0], r = t[t.length - 1], band = w.randBand ? [...w.baender, w.band].sort((x, y) => x - y).find(x => x >= zuschnitt - EPS) || w.band : w.band;
      const links = l.o[0] - l.u[0], rechts = r.o[1] - r.u[1], voll = (oben - unten) * breite;
      const ausschnitt = t.some((q, m) => m && (Math.abs(q.u[0] - t[m - 1].u[1]) > 1 || Math.abs(q.o[0] - t[m - 1].o[1]) > 1));
      scharen.push({ nr: i + (teile.length > 1 ? 'abcdefgh'[k] || '+' : ''), streifen: i, a: falze[i - 1], b: falze[i], unten, oben, breite, zuschnitt, band, laenge: oben - unten + zu + zo, links, rechts, schraeg: !ausschnitt && voll - flaeche > voll * 0.002, ausschnitt, flaeche, zellen: t,
        nutz: flaeche + abzug * flaeche / breite + (zu + zo) * zuschnitt });
    });
  }
  // Falzstücke: dort, wo links und rechts Blech liegt
  const falzStuecke = [];
  falze.slice(1, -1).forEach((x, i) => {
    let s = [];
    for (const l of zFalz.filter(q => Math.abs(q.b - x) < 1e-3)) for (const r of zFalz.filter(q => Math.abs(q.a - x) < 1e-3)) { const u = Math.max(l.u[1], r.u[0]), o = Math.min(l.o[1], r.o[0]); if (o - u > 1) s.push([u, o]); }
    s = s.sort((a, b) => a[0] - b[0]).reduce((a, q) => { const v = a[a.length - 1]; if (v && q[0] - v[1] < 1) v[1] = Math.max(v[1], q[1]); else a.push([...q]); return a; }, []);
    // Über dem Kamin ersetzt das Nackenblech die Falze bis zum Querfalz
    for (const f of einbauten) if (f.ergebnis && x > f.x + 1 && x < f.x + f.b - 1) for (const q of s) if (Math.abs(q[0] - f.o.y - f.o.h) < 1) q[0] = f.y + f.h;
    for (const [u, o] of s) {
      const bei = (streifen) => scharen.find(q => q.streifen === streifen && q.zellen.some(c => (streifen === i + 1 ? Math.abs(c.b - x) < 1e-3 && c.u[1] < o - 0.5 && c.o[1] > u + 0.5 : Math.abs(c.a - x) < 1e-3 && c.u[0] < o - 0.5 && c.o[0] > u + 0.5)));
      falzStuecke.push({ x, unten: u, oben: o, breite: (falze[i + 2] - falze[i]) / 2, links: bei(i + 1), rechts: bei(i + 2) });
    }
  });
  const flaeche = scharen.reduce((s, q) => s + q.flaeche, 0) + einbauten.reduce((s, f) => s + (f.ergebnis ? f.b * f.h - f.o.b * f.o.h : 0), 0), baender = new Map();
  for (const s of scharen) { const b = baender.get(s.band) || { band: s.band, laenge: 0, stueck: 0 }; b.laenge += s.laenge; b.stueck++; baender.set(s.band, b); }
  const bedarf = [...baender.values()].sort((a, b) => b.band - a.band).map(b => ({ ...b, flaeche: b.laenge * b.band, kg: b.laenge * b.band * w.dicke * MATERIAL[w.material].dichte / 1e6 }));
  const brutto = bedarf.reduce((s, b) => s + b.flaeche, 0), nutz = scharen.reduce((s, q) => s + q.nutz, 0);
  const erg = { w, fassade, abzug, D: scharbreite(w), falze, scharen, falzStuecke, raender: rand, umriss: pts, kamine: kamine.map(k => ({ ...k, nr: k.nr + 1 })), unten: U, oben: O, flaeche, bedarf, brutto, verschnitt: Math.max(0, 1 - nutz / brutto), falzLaenge: falzStuecke.reduce((s, f) => s + f.oben - f.unten, 0) };
  erg.hinweise = hinweise(erg);
  return erg;
}

function hinweise(e) {
  const { w, fassade, falze, scharen } = e, h = [], M = MATERIAL[w.material], n = falze.length - 1;
  const dazu = (art, text, mehr) => h.push({ art, text, ...mehr });
  if (!fassade && w.neigung < 7) dazu('warnung', `${zahl(w.neigung, 1).replace(',0', '')}° Neigung: Unter 7° braucht der Doppelstehfalz Zusatzmaßnahmen, z. B. Falzdichtband.`);
  // Randscharen
  const schmal = [...new Set([falze[1] - falze[0], falze[n] - falze[n - 1]].map(Math.round))].filter(b => b < w.minRand - 1);
  if (schmal.length) dazu('warnung', `Randschar nur ${schmal.join(' und ')} mm breit, gewünscht sind mindestens ${w.minRand} mm.`);
  const innen = falze.slice(1).map((x, i) => x - falze[i]).slice(1, -1).filter(b => b < w.minRand - 1);
  if (innen.length) dazu('warnung', `${innen.length} ${innen.length === 1 ? 'Schar' : 'Scharen'} zwischen den Einbauten schmaler als ${w.minRand} mm.`);
  // Falz neben Einbauten
  w.oeffnungen.forEach((o, i) => {
    const p = umriss(w), xs = p.map(q => q[0]), name = `${EINBAUTEN[o.art]} ${i + 1}`;
    if (o.x + o.b <= Math.min(...xs) || o.x >= Math.max(...xs) || o.y >= e.oben || o.y + o.h <= e.unten) { dazu('warnung', `${name} liegt außerhalb der Fläche.`); return; }
    const nah = falzAbstand(w), kamin = o.art === 'kamin' && !fassade;
    for (const [x, seite] of [[o.x, 'links'], [o.x + o.b, 'rechts']]) {
      const ab = e.falzStuecke.filter(s => s.unten < o.y + o.h + 1 && s.oben > o.y - 1).map(s => Math.abs(s.x - x)), d = Math.min(...ab.filter(a => a > 1));
      if (kamin && ab.some(a => a <= 1)) dazu('warnung', `Falz liegt auf der Kante von ${name} ${seite}. Am Kamin sind mindestens ${nah} mm Abstand nötig.`, { konflikt: true });
      if (d < nah - EPS) dazu('warnung', `Falz nur ${Math.round(d)} mm neben der Kante von ${name} ${seite}, gewünscht sind ${nah} mm.`, { konflikt: true });
      const aussen = Math.min(...e.falzStuecke.filter(s => s.unten < o.y + o.h && s.oben > o.y && (seite === 'links' ? s.x < x - 1 : s.x > x + 1)).map(s => Math.abs(s.x - x)));
      if (kamin && aussen >= nah - EPS && aussen < WUNSCH - EPS) dazu('hinweis', `Längsfalz ${Math.round(aussen)} mm neben der Kante von ${name} ${seite}, besser sind ${WUNSCH} mm.`, { knapp: true });
    }
  });
  // Längen
  const lang = scharen.filter(s => s.laenge > M.max + 1);
  if (lang.length) dazu('warnung', `${lang.length} ${lang.length === 1 ? 'Schar ist' : 'Scharen sind'} länger als ${zahl(M.max / 1000)} m (Grenze für ${M.name}). Möglich: ${fassade ? 'Querstoß' : w.neigung < 7 ? 'Gefällestufe' : w.neigung < 25 ? 'Einhangfalz mit Zusatzfalz, Gefällestufe' : 'einfacher Einhangfalz, Gefällestufe'} oder Langschiebehaften mit Nachweis.`);
  if (fassade && scharen.some(s => s.laenge > 6000 && s.laenge <= M.max + 1)) dazu('hinweis', 'Scharen über 6 m sind an der Fassade schwer zu handhaben.');
  // Breite und Dicke. Die Profiliermaschine macht rund 10 mm breitere Scharen als in der Fachregel genannt.
  const breit = Math.max(...scharen.map(s => s.breite)), hoch = w.gebHoehe > 20;
  if (breit > 630 && ['alu', 'zink', 'kupfer'].includes(w.material)) dazu('warnung', `Scharbreite ${zahl(breit)} mm ist für ${M.name} nicht zulässig.`);
  else if (breit > 600 && hoch) dazu('warnung', `Scharbreite ${zahl(breit)} mm ist über 20 m Gebäudehöhe nicht zulässig.`);
  const dick = w.material === 'alu' && breit > 600 ? 0.8 : M.dicke;
  if (w.dicke < dick - 0.001) dazu('warnung', `Blechdicke ${zahl(w.dicke, 2)} mm ist zu dünn, nötig sind ${zahl(dick, 1)} mm.`);
  if (scharen.some(s => s.laenge > M.max + 1) === false && !fassade && e.raender.some(r => r.art === 'schraeg')) dazu('hinweis', 'Schräge Kanten: Die Reste der schräg geschnittenen Scharen zählen als Verschnitt.');
  return h;
}

/** Alle Bänder und Lagen im Vergleich, beste zuerst. Damit schlägt die App Lösungen vor. */
export function vergleich(w0, baender = w0.baender || BAENDER) {
  const w = { ...STANDARD, ...w0 }, liste = [];
  const fest = laibungen(w).length > 0;
  const lagen = ['symmetrisch', 'links', 'rechts', ...(fest ? ['gleich'] : w.oeffnungen.length ? ['laibung'] : []), ...(!istFassade(w) && w.oeffnungen.some(o => o.art === 'kamin') ? ['kamin'] : []), ...(w.lage === 'linie' ? ['linie'] : [])];
  for (const band of new Set([...baender, w.band])) for (const lage of new Set([...lagen, w.lage])) {
    let e;
    try { e = einteilen({ ...w, band, lage }); } catch { continue; }
    const rand = Math.min(e.falze[1] - e.falze[0], e.falze[e.falze.length - 1] - e.falze[e.falze.length - 2]), warn = e.hinweise.filter(h => h.art === 'warnung').length;
    liste.push({ band, lage, scharen: e.scharen.length, rand, warn, verschnitt: e.verschnitt, note: warn * 10 + (rand < Math.min(400, e.D) - 1 ? 1 : 0) + (['symmetrisch', 'laibung', 'kamin', ...(fest ? ['gleich'] : [])].includes(lage) ? 0 : 0.5) + e.hinweise.filter(h => h.knapp).length * 0.3 + e.verschnitt * 10 });
  }
  return liste.sort((a, b) => a.note - b.note);
}
