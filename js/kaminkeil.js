// Verwahrung "Kaminkeil" (Gefällekeil hinter dem Kamin, ein Blech, alle vier Kanten laufen in eine Ecke).
// Rechnet aus den Maßen am Bau die Abwicklung und liefert sie als Linien, Bögen und Texte in mm (y nach oben).
// Dieselben Elemente gehen aufs Blatt, ins PDF und in die DXF. Rechenweg geprüft gegen die Excel "Multilang"
// (Winkel) und ein 3D-Modell (23.12.2026). Keine Standardmaße: Jedes Maß wird bei jedem Detail abgefragt (Stefan, 23.12.2026).

import { fensterbank } from './fensterbank.js';
import { falzvorlage } from './falze.js';
import { einteilungsplan } from './einteilungsbild.js';
import { attikaplan } from './attikabild.js';
import { ziegelkaminplan } from './ziegelkaminbild.js';

const GRAD = Math.PI / 180;
const zahl = (w, stellen = 1) => w.toFixed(stellen).replace('.', ',');
const cm = (mm) => zahl(mm / 10);
export const ZUGABEN = [['oben', 'Oben an der Aufkantung'], ['seite', 'Außenseite Kamin, Keil, Dach'], ['dach', 'Oberer Dachrand'], ['rand', 'Seitlicher Dachrand']];
// [Schlüssel, Bezeichnung, nur bei dieser Eingabeart]. Längen in cm, Winkel in Grad, Blechdicke in mm
export const MASSE = [
  ['neigung', 'Dachneigung'], ['breite', 'Kaminbreite'],
  ['keilhoehe', 'Keilhöhe', 'cm'], ['keiltiefe', 'Keiltiefe', 'cm'],
  ['keilwinkel', 'Winkel Keil', 'winkel'], ['rueckwinkel', 'Winkel Kaminrückseite', 'winkel'],
  ['aufkantung', 'Aufkantung am Kamin'], ['dachblech', 'Blech auf dem Dach'], ['ueberstand', 'Seitlicher Überstand'],
  ['frei', 'Breite freie Fläche'], ['radius', 'Radius Innenecke'], ['blech', 'Blechdicke'],
];

const r2 = (w) => [Math.cos(w), Math.sin(w)];
const plus = (a, b, f = 1) => [a[0] + b[0] * f, a[1] + b[1] * f];
const mal = (a, f) => [a[0] * f, a[1] * f];
const laenge = (a) => Math.hypot(...a);
const winkelZwischen = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.reduce((s, x, i) => s + x * b[i], 0) / laenge(a) / laenge(b))));
const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punkt3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// löst [[a,b],[c,d]] * x = e
const loese = (a, b, c, d, e) => { const n = a * d - b * c; return [(e[0] * d - b * e[1]) / n, (a * e[1] - e[0] * c) / n]; };

/** Was noch fehlt, als Liste der Bezeichnungen (leer = vollständig). */
export function fehlendeAngaben(w) {
  const fehlt = [];
  if (w.ecke !== 'links' && w.ecke !== 'rechts') fehlt.push('Kaminecke');
  for (const [k, name, nur] of MASSE) {
    if (nur && nur !== (w.modus || 'cm')) continue;
    if (!Number.isFinite(w[k]) || w[k] < 0 || (w[k] === 0 && k !== 'radius')) fehlt.push(name);
  }
  for (const [k, name] of ZUGABEN) {
    const z = w.zugabe?.[k];
    if (!z?.art) fehlt.push('Zugabe ' + name); else if (z.art !== 'ohne' && !(z.mass > 0)) fehlt.push('Zugabe ' + name + ' in cm');
  }
  return fehlt;
}

// Schröder POS3000, r = s, K = 0,335. "auf" misst außen, "ab" innen.
export function biegeabzug(grad, s) {
  const w = Math.abs(grad) * GRAD, r = s;
  const aus = Math.abs(grad) <= 90 ? 2 * (r + s) * Math.tan(w / 2) : 2 * (r + s);
  return (grad > 0 ? aus : 2 * r * Math.tan(w / 2)) - w * (r + 0.335 * s);
}

/** Winkel und Kantungen des Keils. Wirft einen Fehler mit Klartext, wenn es die Form nicht gibt. */
export function kaminkeilWinkel(w) {
  const A = w.neigung * GRAD, B = w.breite * 10;
  if (!(w.neigung < 85)) throw new Error('Die Dachneigung muss unter 85° liegen.');
  let h, t;
  if (w.modus === 'winkel') {
    const P = w.rueckwinkel * GRAD, W = w.keilwinkel * GRAD;
    if (!(w.rueckwinkel < 90)) throw new Error('Der Winkel Kaminrückseite muss unter 90° liegen.');
    const a = Math.sin(P), b = Math.cos(P) * Math.sin(A), v = Math.cos(W) / Math.hypot(a, b);
    if (Math.abs(v) > 1) {
      throw new Error(`Diese Winkel gibt es bei ${zahl(w.neigung).replace(',0', '')}° Dachneigung nicht: Der Winkel Keil muss mindestens ${Math.ceil(Math.acos(Math.hypot(a, b)) / GRAD)}° haben.`);
    }
    // zwei Winkel passen rechnerisch; wie in der Excel gilt der größere (tieferer Keil), der kleinere nur, wenn es den anderen nicht gibt
    const tief = [1, -1].map(z => Math.atan2(b, a) + z * Math.acos(v)).find(x => x > 0.001 && x < Math.PI / 2 - 0.001);
    if (tief == null) throw new Error('Mit diesen Winkeln entsteht kein Keil auf der Dachfläche. Bitte Winkel Keil und Winkel Kaminrückseite prüfen.');
    h = B / Math.tan(P); t = B * Math.tan(tief);
  } else { h = w.keilhoehe * 10; t = w.keiltiefe * 10; }
  const x = [1, 0, 0], e = [0, 0, 1], u = [0, Math.cos(A), Math.sin(A)];
  const P = Math.atan2(B, h), psi = Math.atan2(t, B);
  const Q3 = [B, 0, h], R3 = [B, t * u[1], t * u[2]];
  const W = winkelZwischen(Q3, R3);
  const d4 = (g) => [Math.cos(psi + g), Math.sin(psi + g) * u[1], Math.sin(psi + g) * u[2]];
  const f = (g) => winkelZwischen(e, d4(g)) + g + P + W - 2 * Math.PI;
  let lo = null, hi = null;
  for (let i = 0; i < 2000 && lo == null; i++) {
    const a = (100 + i * 0.07) * GRAD, b = a + 0.07 * GRAD;
    if (f(a) * f(b) <= 0) { lo = a; hi = b; }
  }
  if (lo == null) throw new Error('Mit diesen Maßen lässt sich das Blech nicht aus einem Stück kanten. Bitte Dachneigung, Keilhöhe und Keiltiefe prüfen.');
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (f(lo) * f(m) <= 0) hi = m; else lo = m; }
  const G = lo, F = 2 * Math.PI - P - W - G;
  const richt = [e, Q3, R3, d4(G)].map(v => v.map(c => c / laenge(v)));
  const n = [kreuz(richt[0], richt[1]), kreuz(richt[1], richt[2]), kreuz(x, u), kreuz(richt[3], richt[0])].map(v => v.map(c => c / laenge(v)));
  const kante = (a, b, l) => Math.atan2(punkt3(kreuz(a, b), l), punkt3(a, b)) / GRAD;
  const biegung = [kante(n[3], n[0], richt[0]), kante(n[0], n[1], richt[1]), kante(n[1], n[2], richt[2]), kante(n[2], n[3], richt[3])];
  return { A, B, h, t, P, W, G, F, psi, biegung, richt, n }; // richt, n: Kantlinien und Flächennormalen im Raum (für die 3D-Ansicht)
}

const schneidet = (a, b, c, d) => {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < -1e-6 && o(c, d, a) * o(c, d, b) < -1e-6;
};

/**
 * Fertige Abwicklung.
 * @returns {{elemente:Array, winkel:Object, rahmen:Object, korrektur:boolean, kontur:Array}} elemente in mm
 */
export function kaminkeil(w) {
  const fehlt = fehlendeAngaben(w);
  if (fehlt.length) throw new Error('Es fehlt: ' + fehlt.join(', ') + '.');
  const k = kaminkeilWinkel(w), { B, h, t, P, W, G, psi } = k;
  const AUF = w.aufkantung * 10, DACH = w.dachblech * 10, UEB = w.ueberstand * 10, FL = w.frei * 10, R = w.radius * 10, s = w.blech;
  const wl = [Math.PI / 2, Math.PI / 2 + P, Math.PI / 2 + P + W, Math.PI / 2 + P + W + G], [w1, w2, w3, w4] = wl;
  const wx = w3 - psi, D = (X, U) => plus(mal(r2(wx), X), r2(wx + Math.PI / 2), U);
  const s4 = psi + G;
  if (Math.cos(s4) > -0.05) throw new Error('Die Kante zur freien Fläche läuft nicht unter den Überstand. Bitte Dachneigung, Keilhöhe und Keiltiefe prüfen.');
  let kt = [0, h + AUF], kl = [-B, h + AUF], Q = [-B, h], Rf = D(B, t), Dl = D(B, t + DACH), Dr = D(-UEB, t + DACH), F = mal(r2(w4), UEB / Math.abs(Math.cos(s4)));
  let fl1 = FL, fl4 = FL;

  // Biegekorrektur: Kantlinie = Biegemitte, je Seite v/2. Zählt erst ab 1 mm Wirkung (Stefan, 23.12.2026).
  const v = k.biegung.map(b => biegeabzug(b, s));
  const tau = (i) => { // Verschiebung einer Fläche zwischen zwei Kantlinien, gedämpft bei fast gestreckten Flächen
    const a = r2(wl[i] + Math.PI / 2), b = mal(r2(wl[(i + 1) % 4] + Math.PI / 2), -1), z = [-v[i] / 2, -v[(i + 1) % 4] / 2];
    return loese(a[0] * a[0] + b[0] * b[0] + 0.05, a[0] * a[1] + b[0] * b[1], a[0] * a[1] + b[0] * b[1], a[1] * a[1] + b[1] * b[1] + 0.05,
      [a[0] * z[0] + b[0] * z[1], a[1] * z[0] + b[1] * z[1]]);
  };
  const auf = (p, d, ww) => { const q = r2(ww); return mal(q, loese(q[0], -d[0], q[1], -d[1], p)[0]); };
  const mitte = (a, b) => mal(plus(a, b), 0.5);
  const [tg, tr, td, tb] = [0, 1, 2, 3].map(tau);
  const neu = [
    mitte(auf(plus(kt, tg), [1, 0], w1), auf(plus(kt, tb), [1, 0], w1)), plus(kl, tg),
    mitte(auf(plus(Q, tg), [0, 1], w2), auf(plus(Q, tr), plus(Rf, Q, -1), w2)),
    mitte(auf(plus(Rf, tr), plus(Rf, Q, -1), w3), auf(plus(Rf, td), plus(Dl, Rf, -1), w3)),
    plus(Dl, td), plus(Dr, td),
    mitte(auf(plus(F, td), plus(Dr, F, -1), w4), auf(plus(F, tb), r2(w4 + Math.PI / 2), w4)),
  ];
  const korrektur = Math.max(...[kt, kl, Q, Rf, Dl, Dr, F].map((p, i) => laenge(plus(neu[i], p, -1)))) >= 1;
  if (korrektur) { [kt, kl, Q, Rf, Dl, Dr, F] = neu; fl1 -= v[0] / 2; fl4 -= v[3] / 2; }

  // freie Fläche: Streifen an K1 und K4, Innenecke gerundet
  const n4 = r2(w4 + Math.PI / 2), q4 = r2(w4), Fo = plus(F, n4, fl4), k2 = plus(kt, [fl1, 0]);
  const S = loese(q4[0], 0, q4[1], -1, plus([fl1, 0], n4, -fl4)), ecke = plus(mal(n4, fl4), q4, S[0]);
  const tl = R / Math.tan(k.F / 2), T4 = plus(ecke, q4, tl), T1 = plus(ecke, [0, tl]);
  if (S[0] + tl >= laenge(F) || T1[1] >= kt[1]) throw new Error('Freie Fläche oder Radius Innenecke ist zu groß für Überstand und Aufkantung.');

  // Kontur gegen den Uhrzeigersinn, Zugaben als Streifen mit Gehrung an den Knicken
  const aussen = (punkte, d) => punkte.map((p, i) => {
    const ns = [[i - 1, i], [i, i + 1]].filter(([a, b]) => a >= 0 && b < punkte.length).map(([a, b]) => { const q = plus(punkte[b], punkte[a], -1), l = laenge(q); return [q[1] / l, -q[0] / l]; });
    if (ns.length === 1) return plus(p, ns[0], d);
    const b = plus(ns[0], ns[1]); return plus(p, b, 2 * d / (b[0] * b[0] + b[1] * b[1]));
  });
  const kontur = [], zugLinien = [];
  const dazu = (p, bauch = 0) => { const l = kontur[kontur.length - 1]; if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) > 1e-6) kontur.push([p[0], p[1], bauch]); };
  for (const [name, punkte] of [['oben', [kt, kl]], ['seite', [kl, Q, Rf, Dl]], ['dach', [Dl, Dr]], ['rand', [Dr, F]]]) {
    const z = w.zugabe[name], d = z.art === 'ohne' ? 0 : z.mass * 10;
    if (d) {
      const a = aussen(punkte, d);
      for (let i = 1; i < punkte.length; i++) {
        const q = plus(punkte[i], punkte[i - 1], -1), g = plus(a[i], a[i - 1], -1);
        if (q[0] * g[0] + q[1] * g[1] <= 0) throw new Error(`Die Zugabe „${ZUGABEN.find(x => x[0] === name)[1]}“ ist zu groß.`);
        zugLinien.push([punkte[i - 1], punkte[i]]);
      }
      dazu(punkte[0]); a.forEach(p => dazu(p)); dazu(punkte[punkte.length - 1]);
    } else punkte.forEach(p => dazu(p));
  }
  dazu(Fo);
  if (R > 0) { dazu(T4, -Math.tan((Math.PI - k.F) / 4)); dazu(T1); } else dazu(ecke);
  dazu(k2);
  for (let i = 0; i < kontur.length; i++) for (let j = i + 2; j < kontur.length; j++) {
    if (i === 0 && j === kontur.length - 1) continue;
    if (schneidet(kontur[i], kontur[i + 1], kontur[j], kontur[(j + 1) % kontur.length])) throw new Error('Die Maße passen nicht zusammen: Der Umriss überschneidet sich.');
  }

  // Zeichnung. Schrift und Maßabstände wachsen mit dem Blech.
  const xs = kontur.map(p => p[0]), ys = kontur.map(p => p[1]);
  const gross = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), H = Math.max(6, gross / 48);
  const el = [{ typ: 'zug', ebene: 'SCHNITT', punkte: kontur }];
  const linie = (a, b, ebene) => el.push({ typ: 'linie', ebene, punkte: [a, b] });
  const text = (t_, p, winkel = 0, ebene = 'TEXT', hoehe = H) => el.push({ typ: 'text', ebene, x: p[0], y: p[1], text: t_, winkel, hoehe });
  const lesbar = (ww) => { let g = ww % Math.PI; if (g > Math.PI / 2 + 1e-6) g -= Math.PI; if (g <= -Math.PI / 2 + 1e-6) g += Math.PI; return g; };
  for (const p of [kt, Q, Rf, F]) linie([0, 0], p, 'KANTEN');
  for (const [a, b] of zugLinien) linie(a, b, 'ZUGABE');
  linie([0, 0], D(0, t + DACH), 'HILFSLINIE');
  const mass = (p, q, wert, ab) => {
    const l = laenge(plus(q, p, -1)), d = mal(plus(q, p, -1), 1 / l), n = [-d[1] * Math.sign(ab), d[0] * Math.sign(ab)], a = Math.abs(ab);
    const p1 = plus(p, n, a), q1 = plus(q, n, a);
    linie(p, plus(p, n, a * 1.15), 'MASSE'); linie(q, plus(q, n, a * 1.15), 'MASSE'); linie(p1, q1, 'MASSE');
    for (const g of [p1, q1]) { const z = mal(plus(d, n), H * 0.43); linie(plus(g, z, -1), plus(g, z), 'MASSE'); }
    text(cm(wert), plus(mitte(p1, q1), n, H), lesbar(Math.atan2(d[1], d[0])), 'MASSE');
  };
  const zug = (n) => (w.zugabe[n].art === 'ohne' ? 0 : w.zugabe[n].mass * 10), ab = 2.9 * H;
  mass(kl, kt, B, zug('oben') + ab); mass(k2, [k2[0], 0], h + AUF, 3 * H + ab);
  mass(kl, Q, AUF, -zug('seite') - ab); mass(Q, Rf, laenge(plus(D(B, t), [-B, h], -1)), -zug('seite') - ab); mass(Rf, Dl, DACH, -zug('seite') - ab);
  mass(Dl, Dr, B + UEB, -zug('dach') - ab); mass(Dr, F, laenge(plus(Dr, F, -1)), -zug('rand') - ab); mass(F, Fo, FL, -ab); mass(kt, k2, FL, zug('oben') + ab);
  const r0 = Math.min(laenge(Q), laenge(Rf), laenge(F), h + AUF);
  for (const [a, b, r] of [[w1, w2, 0.45], [w2, w3, 0.7], [w3, w4, 0.33], [w4, w1 + 2 * Math.PI, 0.45]].map(([a, b, f]) => [a, b, r0 * f])) {
    el.push({ typ: 'bogen', ebene: 'MASSE', x: 0, y: 0, r, von: a % (2 * Math.PI), bis: b % (2 * Math.PI) });
    // Winkel der schmalen freien Fläche außen vor die Innenecke, sonst steht er auf den Kantlinien
    const wo = a === w4 ? plus(ecke, r2((a + b) / 2), R * 0.42 + 2.2 * H) : mal(r2((a + b) / 2 + (a === w3 ? 0.3 : 0)), r + 2.4 * H);
    text(Math.round((b - a) / GRAD) + '°', wo, 0, 'MASSE');
  }
  text('Kaminrückseite', [-B * 0.62, h + AUF * 0.5]);
  text('Keil', mal(r2((w2 + w3) / 2), Math.min(laenge(Q), laenge(Rf)) * 0.9), lesbar((w2 + w3) / 2));
  text('Dachfläche', D(B * 0.45, t + DACH * 0.45));
  [kt, Q, Rf, F].forEach((p, i) => {
    const l = laenge(p), d = mal(p, 1 / l), n = [-d[1], d[0]], b = k.biegung[i];
    text(`K${i + 1} ${Math.ceil(Math.abs(b) - 0.15)}° ${b > 0 ? 'auf' : 'ab'}`, plus(mal(d, Math.min(l * (i ? 0.62 : 0.72), l - 4.6 * H)), n, (i % 2 ? -1.07 : 1.07) * H), lesbar(Math.atan2(d[1], d[0])), 'TEXT', H * 0.86);
  });
  if (w.ecke === 'links') { // spiegeln, Schrift bleibt lesbar
    for (const e of el) {
      if (e.punkte) e.punkte = e.punkte.map(p => (p.length > 2 ? [-p[0], p[1], -p[2]] : [-p[0], p[1]]));
      if (e.typ === 'text') { e.x = -e.x; e.winkel = lesbar(-e.winkel); }
      if (e.typ === 'bogen') { const m = (g) => (3 * Math.PI - g) % (2 * Math.PI); [e.von, e.bis] = [m(e.bis), m(e.von)]; }
    }
  }
  const rahmen = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const fasse = (x, y) => { rahmen.minX = Math.min(rahmen.minX, x); rahmen.maxX = Math.max(rahmen.maxX, x); rahmen.minY = Math.min(rahmen.minY, y); rahmen.maxY = Math.max(rahmen.maxY, y); };
  for (const e of el) {
    if (e.punkte) e.punkte.forEach(p => fasse(p[0], p[1]));
    if (e.typ === 'text') { const b = e.text.length * e.hoehe * 0.42, c = Math.abs(Math.cos(e.winkel)), q = Math.abs(Math.sin(e.winkel)); fasse(e.x - b * c - H / 2, e.y - b * q - H / 2); fasse(e.x + b * c + H / 2, e.y + b * q + H / 2); }
  }
  const angaben = `Dachneigung ${zahl(w.neigung).replace(',0', '')}°, Kaminbreite ${cm(B)}, Keilhöhe ${cm(h)}, Keiltiefe ${cm(t)}, Aufkantung ${cm(AUF)}, Dachblech ${cm(DACH)}, Überstand ${cm(UEB)}, freie Fläche ${cm(FL)}, Radius ${cm(R)}`;
  const zugText = ZUGABEN.filter(([n]) => zug(n)).map(([n, name]) => `${name} ${w.zugabe[n].art} ${cm(zug(n))}`);
  const zeilen = [`Kaminverwahrung Blechdach, Kaminecke ${w.ecke}, Sichtseite. Maße in cm am Bau, Zeichnung in mm. auf = zur Sichtseite`, angaben,
    'Zugaben: ' + (zugText.join(', ') || 'keine'),
    `Blech ${zahl(s)} mm, ` + (korrektur ? 'Umriss mit Biegekorrektur (Schröder POS3000), Kantlinie = Biegemitte' : 'ohne Biegekorrektur (unter 1 mm)')];
  const unten = rahmen.minY - 2.5 * H, links = rahmen.minX;
  zeilen.forEach((z, i) => { el.push({ typ: 'text', ebene: 'TEXT', x: links, y: unten - i * 2 * H, text: z, winkel: 0, hoehe: H, links: true }); fasse(links + z.length * H * 0.66, unten - i * 2 * H - H / 2); });
  return { elemente: el, winkel: k, rahmen, korrektur, kontur: el[0].punkte };
}

const fertig = new Map();
/** Abwicklung zu einem Element des Blatts, gemerkt, damit das Zeichnen flüssig bleibt. art: 'kaminkeil' (auch ohne Angabe) 'fensterbank' (v78), 'falz' (v79) 'einteilung' (v80), 'attika' (v83) oder 'ziegelkamin' (v89). */
export function verwahrungVon(el) {
  const rechnen = { fensterbank, falz: falzvorlage, einteilung: einteilungsplan, attika: attikaplan, ziegelkamin: ziegelkaminplan }[el.art] || kaminkeil, k = (el.art || '') + JSON.stringify(el.werte);
  if (!fertig.has(k)) { if (fertig.size > 40) fertig.clear(); fertig.set(k, rechnen(el.werte)); }
  return fertig.get(k);
}

const FARBEN = { SCHNITT: '#111111', KANTEN: '#c62828', ZUGABE: '#1565c0', HILFSLINIE: '#8a8f98', MASSE: '#2e7d32', TEXT: '#111111' };
// Falze (v79): vorn = durchgezogen, hinten = gestrichelt. Ohne Angabe: Kantlinie gestrichelt, Falte durchgezogen
const gestrichelt = (e) => e.ebene === 'KANTEN' && !e.vorn && (!e.falte || !!e.hinten);
/** Auf Blatt oder PDF zeichnen: Mitte des Details im Ursprung, f = Blatteinheiten je mm, strich = Faktor für die Strichstärke. */
export function verwahrungZeichnen(ctx, d, f, strich = 1) {
  const mx = (d.rahmen.minX + d.rahmen.maxX) / 2, my = (d.rahmen.minY + d.rahmen.maxY) / 2;
  const X = (x) => (x - mx) * f, Y = (y) => (my - y) * f;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const e of d.elemente) {
    ctx.strokeStyle = ctx.fillStyle = e.falte || e.zange ? FARBEN.ZUGABE : FARBEN[e.ebene]; // zugedrückte Falte: blau
    ctx.lineWidth = strich * (e.ebene === 'SCHNITT' ? 7 : e.ebene === 'KANTEN' ? 4.5 : 2.5);
    if (e.typ === 'text') {
      ctx.save(); ctx.translate(X(e.x), Y(e.y)); if (e.winkel) ctx.rotate(-e.winkel);
      ctx.font = `${e.hoehe * f * 1.3}px sans-serif`; ctx.textAlign = e.links ? 'left' : 'center';
      if (e.frei && ctx.strokeText) { ctx.setLineDash([]); const farbe = ctx.strokeStyle; ctx.strokeStyle = '#fff'; ctx.lineWidth = e.hoehe * f * 0.45; ctx.strokeText(e.text, 0, 0); ctx.strokeStyle = farbe; } // v87: Zahl bleibt auch über Kantlinien lesbar
      ctx.fillText(e.text, 0, 0); ctx.restore();
      continue;
    }
    ctx.setLineDash(gestrichelt(e) ? [28, 12] : e.zange ? [3, 9] : e.ebene === 'HILFSLINIE' ? [10, 12] : []);
    ctx.beginPath();
    if (e.typ === 'bogen') ctx.arc(X(e.x), Y(e.y), e.r * f, -e.von, -e.bis, true);
    else bogenPunkte(e.punkte).forEach((p, i) => (i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1]))));
    if (e.typ === 'zug') ctx.closePath();
    ctx.stroke();
  }
  ctx.setLineDash([]);
}
// Kontur mit aufgelösten Bögen (Ausbauchung = tan(Winkel/4))
export function bogenPunkte(punkte) {
  return punkte.flatMap((p, i) => {
    if (!p[2]) return [p];
    const q = punkte[(i + 1) % punkte.length], w = 4 * Math.atan(p[2]), dx = q[0] - p[0], dy = q[1] - p[1], c = 1 / Math.tan(w / 2) / 2;
    const m = [(p[0] + q[0]) / 2 - dy * c, (p[1] + q[1]) / 2 + dx * c];
    return Array.from({ length: 24 }, (_, n) => { const g = w * n / 24, a = p[0] - m[0], b = p[1] - m[1]; return [m[0] + a * Math.cos(g) - b * Math.sin(g), m[1] + a * Math.sin(g) + b * Math.cos(g)]; });
  });
}

/** Dieselben Elemente als DXF-Text (R2000-Elemente im einfachen Aufbau R12, Windows-1252). */
export function dxfSchreiben(elemente) {
  const z = [], g = (code, wert) => z.push(String(code), typeof wert === 'number' && !Number.isInteger(wert) ? String(+wert.toFixed(9)) : String(wert));
  const farbe = { SCHNITT: 7, KANTEN: 1, ZUGABE: 5, HILFSLINIE: 8, MASSE: 3, TEXT: 7 };
  g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$DWGCODEPAGE'); g(3, 'ANSI_1252'); g(9, '$INSUNITS'); g(70, 4); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'TABLES'); g(0, 'TABLE'); g(2, 'LAYER'); g(70, 6);
  for (const [n, f] of Object.entries(farbe)) { g(0, 'LAYER'); g(2, n); g(70, 0); g(62, f); g(6, 'CONTINUOUS'); }
  g(0, 'ENDTAB'); g(0, 'ENDSEC'); g(0, 'SECTION'); g(2, 'ENTITIES');
  const kopf = (art, e) => { g(0, art); g(8, e.ebene); };
  for (const e of elemente) {
    if (e.typ === 'linie') { kopf('LINE', e); g(10, e.punkte[0][0]); g(20, e.punkte[0][1]); g(11, e.punkte[1][0]); g(21, e.punkte[1][1]); }
    if (e.typ === 'bogen') { kopf('ARC', e); g(10, e.x); g(20, e.y); g(40, e.r); g(50, e.von / GRAD); g(51, e.bis / GRAD); }
    if (e.typ === 'zug') {
      kopf('POLYLINE', e); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, 1);
      for (const p of e.punkte) { kopf('VERTEX', e); g(10, p[0]); g(20, p[1]); if (p[2]) g(42, p[2]); }
      kopf('SEQEND', e);
    }
    if (e.typ === 'text') {
      kopf('TEXT', e); g(10, e.x); g(20, e.y); g(40, e.hoehe); g(1, e.text.replace(/°/g, '%%d')); g(50, e.winkel / GRAD);
      if (!e.links) { g(72, 1); g(73, 2); g(11, e.x); g(21, e.y); }
    }
  }
  g(0, 'ENDSEC'); g(0, 'EOF');
  return Uint8Array.from([...(z.join('\r\n') + '\r\n')], c => (c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63));
}
