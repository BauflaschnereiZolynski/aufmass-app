// v85 (Stefan, 01.01.2027): Grundriss der Attika selbst zeichnen. Aus einem freien Strich werden gerade Wände (90° und 45°),
// eine gezeichnete Hauswand macht aus der Attika daran ein Wandanschlussblech oder einen Wandanschluss am Ende.
// Nur Geometrie, keine Oberfläche. Maße in mm, y nach oben, Winkel in Grad gegen den Uhrzeigersinn. Außen liegt links der Laufrichtung.

const GRAD = Math.PI / 180, laenge = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), pos = (x) => Number.isFinite(x) && x > 0;
const norm = (g) => { const x = ((g + 180) % 360 + 360) % 360 - 180; return Math.abs(x + 180) < 1e-9 ? 180 : x; };
const richtung = (g) => { const f = (x) => (Math.abs(x) < 1e-12 ? 0 : x); return [f(Math.cos(g * GRAD)), f(Math.sin(g * GRAD))]; };

function abstand(p, a, b) {
  const l = laenge(a, b) ** 2, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)) : 0;
  return laenge(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
}
function ausduennen(l, eps) { // Douglas-Peucker
  if (l.length < 3) return l;
  let weit = 0, i = 0;
  for (let k = 1; k < l.length - 1; k++) { const d = abstand(l[k], l[0], l[l.length - 1]); if (d > weit) { weit = d; i = k; } }
  return weit <= eps ? [l[0], l[l.length - 1]] : [...ausduennen(l.slice(0, i + 1), eps).slice(0, -1), ...ausduennen(l.slice(i), eps)];
}

/** Freier Strich -> Eckpunkte. je = mm je Bildpunkt, damit Zittern und kurze Haken wegfallen */
export function ecken(punkte, je = 1) {
  const xs = punkte.map(p => p[0]), ys = punkte.map(p => p[1]), diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  let l = ausduennen(punkte, Math.max(9 * je, Math.min(22 * je, diag * 0.045)));
  const kurz = Math.max(28 * je, diag * 0.07);
  for (let i = 0; l.length > 2 && i < l.length - 1;) { // runde Ecken: kurzes Zwischenstück fällt weg
    if (laenge(l[i], l[i + 1]) >= kurz) { i++; continue; }
    if (i === 0) l.splice(1, 1); else if (i === l.length - 2) l.splice(i, 1); else l.splice(i, 2, [(l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2]);
    i = Math.max(0, i - 1);
  }
  return l;
}
/** Freier Strich -> Strecken [{g, l}] in 90° und 45° */
export function begradigen(punkte, je = 1) {
  const l = ecken(punkte, je), aus = [];
  for (let i = 1; i < l.length; i++) {
    const roh = Math.atan2(l[i][1] - l[i - 1][1], l[i][0] - l[i - 1][0]) / GRAD, achse = Math.round(roh / 90) * 90, g = norm(Math.abs(norm(roh - achse)) <= 30 ? achse : Math.round(roh / 45) * 45);
    const s = { g, l: laenge(l[i - 1], l[i]) * Math.cos(norm(roh - g) * GRAD) }, v = aus[aus.length - 1];
    if (v && v.g === s.g) v.l += s.l; else if (v && Math.abs(norm(v.g - s.g)) === 180) { v.l -= s.l; if (v.l < 0) { v.g = s.g; v.l = -v.l; } } else aus.push(s);
  }
  return aus.filter(s => s.l > 8 * je);
}

/** Lage der Wände. Fehlende Längen stehen so da, wie sie gezeichnet sind, im Maßstab der schon eingetragenen */
export function lage(w) {
  const bekannt = w.waende.filter(x => pos(x.l)), mitStrich = bekannt.filter(x => pos(x.sk));
  const faktor = mitStrich.length ? mitStrich.reduce((a, x) => a + x.l, 0) / mitStrich.reduce((a, x) => a + x.sk, 0) : 1;
  const sonst = bekannt.length ? Math.max(...bekannt.map(x => x.l)) * 0.6 : 5000;
  let g = w.richtung || 0;
  const aus = w.waende.map((x) => {
    const e = { g, r: richtung(g), fest: pos(x.l), l: pos(x.l) ? x.l : pos(x.sk) ? x.sk * faktor : sonst, art: x.art || 'attika' };
    e.innen = [e.r[1], -e.r[0]];
    if (x.ecke === 'aussen') g -= 180 - (x.winkel || 90); else if (x.ecke === 'innen') g += 180 - (x.winkel || 90);
    return e;
  });
  if (w.zu) ausgleichen(aus.filter(e => !e.fest), aus);
  let P = [0, 0];
  for (const e of aus) { e.P = P; P = [P[0] + e.r[0] * e.l, P[1] + e.r[1] * e.l]; e.Q = P; }
  aus.faktor = faktor;
  return aus;
}
/** Freie Längen so wenig wie möglich ändern, bis der Umlauf schließt */
function ausgleichen(frei, alle) {
  const sum = (l, f) => l.reduce((a, e) => a + f(e), 0), fx = sum(alle, e => e.r[0] * e.l), fy = sum(alle, e => e.r[1] * e.l);
  const a = sum(frei, e => e.r[0] ** 2), b = sum(frei, e => e.r[0] * e.r[1]), c = sum(frei, e => e.r[1] ** 2), det = a * c - b * b;
  if (Math.abs(det) < 1e-6) return;
  const lx = (c * fx - b * fy) / det, ly = (a * fy - b * fx) / det, neu = frei.map(e => e.l - e.r[0] * lx - e.r[1] * ly);
  if (neu.every(pos)) frei.forEach((e, i) => { e.l = neu[i]; });
}

const ohneEigene = (x) => !['mauer', 'ueber', 'ueberInnen', 'aussen', 'innen'].some(k => x[k] != null); // v86: Wände mit eigenen Maßen nicht verschmelzen
const strecken = (w) => { const l = lage(w); return w.waende.map((x, i) => ({ ...x, g: l[i].g })); };
/** Wände aus Strecken neu aufbauen, Ecken folgen aus den Richtungen */
function aufbauen(w, l, { zu = w.zu, anfang = 'ende', ende = 'ende' } = {}) {
  const aus = [];
  l.forEach((s, i) => {
    const { g, ...x } = s, n = l[i + 1] || (zu ? l[0] : null);
    if (!n) { aus.push({ ...x, ecke: ende, winkel: x.winkel || 90 }); return; }
    const d = norm(n.g - g);
    aus.push({ ...x, ecke: Math.abs(d) < 0.01 ? 'gerade' : d < 0 ? 'aussen' : 'innen', winkel: Math.abs(d) < 0.01 ? 90 : Math.round((180 - Math.abs(d)) * 1000) / 1000 });
  });
  w.waende = aus; w.richtung = l.length ? norm(l[0].g) : 0; w.zu = zu; w.anfang = anfang;
}
const enden = (w) => ({ anfang: w.zu ? 'ende' : w.anfang, ende: w.zu ? 'ende' : w.waende[w.waende.length - 1]?.ecke || 'ende' });
const weg = (v, p) => [v[0] + p[0], v[1] + p[1]];

/** Außen und innen tauschen = andere Laufrichtung. Rückgabe: wo der neue Anfang bisher lag */
export function umkehren(w) {
  if (!w.waende.length) return [0, 0];
  const l = lage(w), e = enden(w), s = strecken(w).map(x => ({ ...x, g: norm(x.g + 180) })).reverse();
  aufbauen(w, s, { anfang: e.ende, ende: e.anfang });
  return l[l.length - 1].Q;
}
/** Dreht die Attika so, dass außen wie üblich liegt: Ecken überwiegend Außenecken, eine einzelne Wand hat außen oben oder links */
export function ausrichten(w) {
  const d = w.waende.reduce((a, x) => a + (x.ecke === 'aussen' ? 1 : x.ecke === 'innen' ? -1 : 0) * (180 - x.winkel), 0), r = richtung(w.richtung || 0);
  return d < 0 || (d === 0 && (r[0] < -1e-9 || (Math.abs(r[0]) < 1e-9 && r[1] < 0))) ? umkehren(w) : [0, 0];
}

/**
 * Strich als Attika übernehmen. punkte in mm (wie lage), nah = Fangabstand in mm, je = mm je Bildpunkt.
 * @returns {{verschoben:number[], text?:string}} verschoben = neuer Nullpunkt in den bisherigen Maßen
 */
export function attikaStrich(w, punkte, nah, je) {
  let s = begradigen(punkte, je);
  const leer = !w.waende.length, nichts = { verschoben: [0, 0] };
  if (!s.length) return nichts;
  if (!leer && w.zu) return { ...nichts, text: 'Der Umlauf ist schon geschlossen. Erst eine Wand wegradieren.' };
  const a = punkte[0], z = punkte[punkte.length - 1];
  if (leer) {
    const zu = s.length >= 3 && laenge(a, z) < Math.max(nah, s.reduce((x, t) => x + t.l, 0) * 0.12);
    if (zu && s[0].g === s[s.length - 1].g) { const l = s.pop(); s[0].l += l.l; return schliessen(w, s, weg(a, richtung(s[0].g).map(v => -v * l.l))); }
    if (zu) return schliessen(w, s, a);
    aufbauen(w, s.map(({ g, l }) => ({ g, l: null, sk: l })), { zu: false });
    return { verschoben: a };
  }
  const l = lage(w), A = l[0].P, Z = l[l.length - 1].Q, f = l.faktor, alt = strecken(w), e = enden(w);
  const kand = [['ende', a, z, Z], ['ende', z, a, Z], ['anfang', a, z, A], ['anfang', z, a, A]].map(([wo, nahe, , P], i) => ({ wo, d: laenge(nahe, P), dreht: i % 2 === 1 })).sort((x, y) => x.d - y.d)[0];
  if (kand.d > nah * 1.6) return { ...nichts, text: 'Bitte an einem Ende der Attika ansetzen. Eine getrennte zweite Attika kommt auf ein eigenes Blatt.' };
  const fern = kand.dreht ? a : z, anderes = kand.wo === 'ende' ? A : Z;
  if (kand.dreht) s = s.map(x => ({ g: norm(x.g + 180), l: x.l })).reverse(); // jetzt vom Ende der Attika weg
  const neu = s.map(x => ({ g: x.g, l: null, sk: x.l / f }));
  const zu = alt.length + neu.length >= 3 && laenge(fern, anderes) < nah;
  let liste, verschoben = [0, 0];
  if (kand.wo === 'ende') {
    const d = Math.abs(norm(neu[0].g - alt[alt.length - 1].g));
    if (d === 180) return { ...nichts, text: 'Der Strich läuft auf der Attika zurück.' };
    if (d < 0.01 && alt[alt.length - 1].l == null && !alt[alt.length - 1].art) { alt[alt.length - 1].sk += neu.shift().sk; }
    liste = [...alt, ...neu];
  } else {
    const vorn = neu.map(x => ({ ...x, g: norm(x.g + 180) })).reverse();
    if (Math.abs(norm(vorn[vorn.length - 1].g - alt[0].g)) === 180) return { ...nichts, text: 'Der Strich läuft auf der Attika zurück.' };
    for (const x of vorn) { const r = richtung(x.g); verschoben = [verschoben[0] - r[0] * x.sk * f, verschoben[1] - r[1] * x.sk * f]; }
    if (Math.abs(norm(vorn[vorn.length - 1].g - alt[0].g)) < 0.01 && alt[0].l == null && !alt[0].art) alt[0].sk += vorn.pop().sk;
    liste = [...vorn, ...alt];
  }
  if (zu) { // läuft die letzte Wand in der ersten weiter, ist es eine Wand
    const v = liste[0], h = liste[liste.length - 1];
    if (Math.abs(norm(v.g - h.g)) < 0.01 && v.l == null && h.l == null && !v.art && !h.art) { const r = richtung(h.g); verschoben = [verschoben[0] - r[0] * h.sk * f, verschoben[1] - r[1] * h.sk * f]; v.sk += h.sk; liste.pop(); }
    if (Math.abs(norm(liste[0].g - liste[liste.length - 1].g)) === 180) return { ...nichts, text: 'So lässt sich der Umlauf nicht schließen.' };
  }
  aufbauen(w, liste, { zu, anfang: kand.wo === 'ende' ? e.anfang : 'ende', ende: kand.wo === 'ende' ? 'ende' : e.ende });
  return { verschoben };
}
function schliessen(w, s, a) {
  if (Math.abs(norm(s[0].g - s[s.length - 1].g)) === 180) { aufbauen(w, s.map(({ g, l }) => ({ g, l: null, sk: l })), { zu: false }); return { verschoben: a }; }
  aufbauen(w, s.map(({ g, l }) => ({ g, l: null, sk: l })), { zu: true });
  lage(w).forEach((e, i) => { w.waende[i].sk = e.l; });
  return { verschoben: a };
}

/** Strich als Hauswand: gerade Stücke [[a, b], ...] an ihrem Platz */
export function hauswandStrich(punkte, je) {
  let P = punkte[0];
  return begradigen(punkte, je).map(s => { const r = richtung(s.g), a = P; P = [P[0] + r[0] * s.l, P[1] + r[1] * s.l]; return [a, P]; });
}
/** Hauswandstück an die Attika anlegen. Rückgabe: Anzahl der Berührungen */
export function hauswandAnlegen(w, [a, b], nah) {
  let treffer = 0;
  const l = lage(w), s = strecken(w), e = enden(w), lang = laenge(a, b), hr = [(b[0] - a[0]) / lang, (b[1] - a[1]) / lang];
  const parallel = (x) => Math.abs(x.r[0] * hr[1] - x.r[1] * hr[0]) < 0.2;
  if (!w.zu && l.length) { // am Ende dagegen gelaufen
    if (!parallel(l[0]) && abstand(l[0].P, a, b) <= nah) { e.anfang = 'wand'; treffer++; }
    if (!parallel(l[l.length - 1]) && abstand(l[l.length - 1].Q, a, b) <= nah) { e.ende = 'wand'; treffer++; }
  }
  const neu = s.flatMap((x, i) => {
    const t = l[i], u = (p) => (p[0] - t.P[0]) * t.r[0] + (p[1] - t.P[1]) * t.r[1], q = (p) => Math.abs((p[0] - t.P[0]) * t.innen[0] + (p[1] - t.P[1]) * t.innen[1]);
    if (!parallel(t) || x.art === 'anschluss' || (q(a) + q(b)) / 2 > nah) return [x];
    let [von, bis] = [u(a), u(b)].sort((m, n) => m - n); von = Math.max(0, von); bis = Math.min(t.l, bis);
    if (bis - von < 0.15 * t.l) return [x];
    if (von < 0.15 * t.l) von = 0;
    if (bis > 0.85 * t.l) bis = t.l;
    treffer++;
    if (von === 0 && bis === t.l) return [{ ...x, art: 'anschluss' }];
    // nur ein Teil liegt an der Hauswand: Wand teilen, die Längen sind neu zu messen
    const teil = (m, n, art) => { const y = { ...x, l: null, sk: (n - m) / l.faktor }; if (art) y.art = art; else delete y.art; return y; };
    return [...(von > 0 ? [teil(0, von)] : []), teil(von, bis, 'anschluss'), ...(bis < t.l ? [teil(bis, t.l)] : [])];
  });
  if (treffer) aufbauen(w, neu, e);
  return treffer;
}
/** Hauswand an Wand i ('anschluss') oder am Ende ('anfang', 'ende') wieder wegnehmen */
export function hauswandWeg(w, wo) {
  const e = enden(w), s = strecken(w);
  if (wo === 'anfang' || wo === 'ende') { e[wo] = 'ende'; aufbauen(w, s, e); return; }
  delete s[wo].art;
  // gleiche Wände in einer Flucht wieder zusammenlegen
  const aus = [];
  for (const x of s) { const v = aus[aus.length - 1]; if (v && Math.abs(norm(v.g - x.g)) < 0.01 && !v.art && !x.art && ohneEigene(v) && ohneEigene(x)) { v.l = pos(v.l) && pos(x.l) ? v.l + x.l : null; v.sk = (v.sk || 0) + (x.sk || 0) || undefined; } else aus.push({ ...x }); }
  aufbauen(w, aus, e);
}
/** Wand i wegradieren. In der Mitte einer offenen Attika bleibt das längere Stück stehen */
export function wandWeg(w, i) {
  const s = strecken(w), l = lage(w), e = enden(w);
  if (w.zu) { aufbauen(w, [...s.slice(i + 1), ...s.slice(0, i)], { zu: false }); return { verschoben: l[i].Q }; }
  const summe = (x) => x.reduce((a, y) => a + y.l, 0), vorn = summe(l.slice(0, i)) >= summe(l.slice(i + 1));
  const weitere = vorn ? s.length - 1 - i : i;
  aufbauen(w, vorn ? s.slice(0, i) : s.slice(i + 1), vorn ? { anfang: e.anfang } : { ende: e.ende });
  return { verschoben: vorn ? [0, 0] : l[i].Q, text: weitere ? `Mit Wand ${i + 1} ${weitere === 1 ? 'ist auch das kurze Stück' : `sind auch ${weitere} Wände`} dahinter weg. Der Knopf "Zurück" holt sie wieder.` : '' };
}
