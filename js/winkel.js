// Schenkel eines Kantteils als Tabelle: Länge, Winkel zum Schenkel davor, Umschlag.
// Hin: zugZuSchenkeln(punkte, ohneMass). Zurück: schenkelZuZug(start, schenkel).
// Winkel in der Tabelle = Winkel zwischen den beiden Schenkeln (90 = rechter Winkel, 180 = gerade weiter).
// Ein Umschlag (180° umgelegt) liegt parallel zum Schenkel davor, mit kleinem Spalt.

import { UMSCHLAG_SPALT, umschlagLuft } from './formen.js';

const GRAD = 180 / Math.PI;

// v68 (Stefan, 20.12.2026): Umschlag, der plan auf dem Schenkel davor aufliegt (zugedrückt, ohne Spalt). Er ist am kleinen
// Verbinder zu erkennen: Spalt PLAN_SPALT statt UMSCHLAG_SPALT. So wandert die Angabe bei jedem Umbau der Form von selbst mit.
export const PLAN_SPALT = 4, PLAN_GRENZE = 9;

// v68: Meterstabwinkel. Der Meterstab (Glieder 20 cm) wird am zweiten Gelenk geknickt und die Spitze an den Stab gelegt;
// die Zahl, an der die Spitze liegt, steht für den Winkel. Werte nach der Umrechnungstabelle "Winkel in Meter - Grad"
// (GABS, PG.0523.d): ab 50 cm in Schritten von 0,25 cm der Öffnungswinkel in Grad. 80 cm = gestreckt (180).
const METERSTAB = [31, 32, 33, 33, 34, 35, 36, 36, 37, 38, 38, 39, 40, 41, 42, 43, 43, 44, 45, 46, 46, 47, 48, 49, 50, 50, 51, 52, 52, 53, 54, 55, 56, 57, 58, 58, 59, 60, 61, 62,
  63, 64, 64, 65, 66, 67, 67, 68, 69, 70, 71, 72, 73, 74, 75, 75, 76, 77, 78, 79, 80, 81, 82, 83, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98,
  100, 101, 102, 103, 104, 105, 106, 107, 108, 110, 111, 112, 113, 115, 116, 117, 119, 120, 121, 123, 124, 126, 127, 129, 130, 132, 134, 136, 137, 140, 142, 144, 146, 148, 150, 154, 157, 160, 164, 169, 180];
/** Meterstab (cm, 50 bis 80) -> Öffnungswinkel zwischen den Schenkeln in Grad, zwischen den Tabellenwerten gemittelt; sonst null */
export function meterstabZuGrad(cm) {
  if (!(cm >= 50 && cm <= 80)) return null;
  const x = (cm - 50) * 4, i = Math.min(Math.floor(x), METERSTAB.length - 2), t = x - i;
  return Math.round((METERSTAB[i] + (METERSTAB[i + 1] - METERSTAB[i]) * t) * 10) / 10;
}
/** Öffnungswinkel in Grad -> Meterstab in cm (auf 0,25 cm), null außerhalb der Tabelle */
export function gradZuMeterstab(grad) {
  if (!(grad >= METERSTAB[0] && grad <= 180)) return null;
  let best = 0;
  for (let i = 1; i < METERSTAB.length; i++) if (Math.abs(METERSTAB[i] - grad) < Math.abs(METERSTAB[best] - grad)) best = i;
  return 50 + best / 4;
}
const norm = (w) => { let x = ((w + 180) % 360 + 360) % 360 - 180; if (x === -180) x = 180; return x; };

/**
 * @returns {{start:number[], schenkel:Array<{laenge:number, richtung?:number, winkel?:number, seite:number, umschlag:boolean, ohne:boolean}>}}
 * richtung (nur erster Schenkel): Grad auf dem Blatt, 0 = nach rechts, 90 = nach unten.
 * seite: +1 = Knick im Uhrzeigersinn (auf dem Blatt), -1 = dagegen.
 */
export function zugZuSchenkeln(punkte, ohneMass = []) {
  const ohne = new Set(ohneMass);
  const seg = (i) => {
    const dx = punkte[i + 1][0] - punkte[i][0], dy = punkte[i + 1][1] - punkte[i][1];
    return { laenge: Math.hypot(dx, dy), r: Math.atan2(dy, dx) * GRAD };
  };
  const schenkel = [];
  let vor = null; // Richtung des letzten Schenkels
  for (let i = 0; i < punkte.length - 1; i++) {
    const s = seg(i);
    // Verbinder eines Umschlags: kurzes Stück ohne Maß, danach läuft der Schenkel gegenläufig zurück
    if (ohne.has(i) && vor != null && i + 1 < punkte.length - 1) {
      const n = seg(i + 1);
      if (Math.abs(norm(n.r - vor)) > 165) {
        schenkel.push({ laenge: n.laenge, winkel: 0, seite: norm(s.r - vor) >= 0 ? 1 : -1, umschlag: true, spalt: s.laenge, ohne: ohne.has(i + 1), ab: i + 1 });
        vor = n.r; i++;
        continue;
      }
    }
    if (vor == null) schenkel.push({ laenge: s.laenge, richtung: s.r, seite: 1, umschlag: false, ohne: ohne.has(i), ab: i });
    else {
      const dreh = norm(s.r - vor);
      schenkel.push({ laenge: s.laenge, winkel: 180 - Math.abs(dreh), seite: dreh >= 0 ? 1 : -1, umschlag: false, ohne: ohne.has(i), ab: i }); // ab: Ecke, an der der Schenkel beginnt
    }
    vor = s.r;
  }
  return { start: [punkte[0][0], punkte[0][1]], schenkel };
}

/**
 * v61 (Stefan, 18.12.2026): Knick an Zeile k ändern (aendern() setzt Winkel, Seite oder Umschlag). Die Seite der Biegung
 * mit mehr Blechlänge gibt die Lage vor und bleibt liegen, die kürzere dreht. Liegt hinter der Biegung mehr Blech,
 * gleicht die Richtung des ersten Schenkels die Drehung aus.
 * @returns {boolean} true: das Ende des Teils bleibt liegen (der Anfang dreht), false: wie bisher der Anfang
 */
export function knickAendern(schenkel, k, aendern) {
  const s = schenkel[k];
  const dreh = () => s.umschlag ? 180 : (s.seite < 0 ? -1 : 1) * (180 - s.winkel);
  const alt = dreh();
  if (aendern() === false) return false;
  if (k < 1) return false;
  const summe = (von, bis) => schenkel.slice(von, bis).reduce((a, x) => a + (x.laenge || 0), 0);
  if (!(summe(k) > summe(0, k) + 0.5)) return false;
  schenkel[0].richtung = Math.round(norm((schenkel[0].richtung || 0) - (dreh() - alt)) * 10) / 10;
  return true;
}

/**
 * v81 (Stefan, 27.12.2026), v83 (30.12.2026): Die Variobend kantet bis 140 Grad, danach beginnt der Bereich zum Zudrücken von Umschlägen. Ein Knick über UMSCHLAG_AB wird ein Umschlag, ein gezeichneter
 * Knick zwischen WINKEL_MAX und UMSCHLAG_AB wird WINKEL_MAX. gilt(s): nur diese Zeilen der Tabelle prüfen.
 * Ändert schenkel an Ort und Stelle. @returns {{umschlag:number, winkel:number, ankerEnde:boolean}} Anzahl der Änderungen
 */
export const UMSCHLAG_AB = 140, WINKEL_MAX = 140;
export function steileKnicke(schenkel, gilt = () => true, nurUmschlag = false) {
  const n = { umschlag: 0, winkel: 0, ankerEnde: false };
  schenkel.forEach((s, k) => {
    if (!k || s.umschlag || s.ohne || s.winkel == null || !gilt(s)) return;
    const biege = Math.round((180 - s.winkel) * 10) / 10;
    if (biege > UMSCHLAG_AB + 0.5) { n.umschlag++; n.ankerEnde = knickAendern(schenkel, k, () => { s.umschlag = true; s.winkel = 0; }); }
    else if (!nurUmschlag && biege > WINKEL_MAX + 0.5) { n.winkel++; n.ankerEnde = knickAendern(schenkel, k, () => { s.winkel = 180 - WINKEL_MAX; }); }
  });
  return n;
}

/** @returns {{punkte:number[][], ohneMass:number[]}} */
export function schenkelZuZug(start, schenkel, spalt = UMSCHLAG_SPALT) {
  const punkte = [[start[0], start[1]]], ohneMass = [];
  let r = 0;
  schenkel.forEach((s, k) => {
    const q = punkte[punkte.length - 1];
    if (k === 0) r = s.richtung || 0;
    else if (s.umschlag) {
      const n = (r + 90 * (s.seite < 0 ? -1 : 1)) / GRAD;
      ohneMass.push(punkte.length - 1);
      const sp = s.spalt > 0 ? s.spalt : spalt;
      punkte.push([q[0] + Math.cos(n) * sp, q[1] + Math.sin(n) * sp]);
      r = norm(r + 180);
    } else r = norm(r + (s.seite < 0 ? -1 : 1) * (180 - s.winkel));
    const p = punkte[punkte.length - 1];
    if (s.ohne) ohneMass.push(punkte.length - 1);
    punkte.push([p[0] + Math.cos(r / GRAD) * s.laenge, p[1] + Math.sin(r / GRAD) * s.laenge]);
  });
  return { punkte: umschlagLuft(punkte, ohneMass).map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]), ohneMass };
}

/** Nummer des Segments im Zug (schenkelZuZug) für jede Zeile der Tabelle; der Verbinder eines Umschlags zählt als Segment mit. */
export function schenkelSegmente(schenkel) {
  let n = 0;
  return schenkel.map((s, k) => { if (k > 0 && s.umschlag) n++; return n++; });
}

// ---------- Linien zu einem Kantteil verbinden ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const umdrehen = (z) => {
  const n = z.punkte.length, um = (o) => Object.fromEntries(Object.entries(o || {}).map(([i, w]) => [n - 2 - i, w]));
  return { ...z, punkte: [...z.punkte].reverse(), ohneMass: (z.ohneMass || []).map(i => n - 2 - i), masse: um(z.masse), masseHand: um(z.masseHand) };
};
// B an das Ende von A hängen. versatz: Segment-Nummern von B verschieben sich um diesen Wert.
function anhaengen(A, B, punkteB, versatz) {
  const schieben = (o) => Object.fromEntries(Object.entries(o || {}).map(([i, w]) => [+i + versatz, w]));
  return {
    ...A, punkte: [...A.punkte, ...punkteB],
    ohneMass: [...new Set([...(A.ohneMass || []), ...(B.ohneMass || []).map(i => i + versatz)])].sort((x, y) => x - y),
    masse: { ...schieben(B.masse), ...(A.masse || {}) }, masseHand: { ...schieben(B.masseHand), ...(A.masseHand || {}) },
    quellen: [...A.quellen, ...B.quellen],
  };
}
/**
 * Ende von A mit Anfang von B verbinden, wenn sie sich berühren oder die beiden Schenkel dort
 * in gleicher Richtung übereinander liegen. Sonst null.
 */
function fuegen(A, B, tol) {
  const n = A.punkte.length, a0 = A.punkte[n - 2], a1 = A.punkte[n - 1], b0 = B.punkte[0], b1 = B.punkte[1];
  const la = dist(a0, a1) || 1, lb = dist(b0, b1) || 1;
  const da = [(a1[0] - a0[0]) / la, (a1[1] - a0[1]) / la], db = [(b1[0] - b0[0]) / lb, (b1[1] - b0[1]) / lb];
  const gleich = da[0] * db[0] + da[1] * db[1] > Math.cos(6 * Math.PI / 180);
  const frei = !(A.ohneMass || []).includes(n - 2) && !(B.ohneMass || []).includes(0); // Verbinder eines Umschlags nie verschmelzen
  if (gleich && frei) {
    // in einer Flucht: B beginnt auf dem letzten Schenkel von A (oder kurz dahinter) und läuft in dessen Richtung weiter
    const t = (b0[0] - a0[0]) * da[0] + (b0[1] - a0[1]) * da[1];
    const quer = (b0[0] - a0[0]) * -da[1] + (b0[1] - a0[1]) * da[0];
    const tEnde = (b1[0] - a0[0]) * da[0] + (b1[1] - a0[1]) * da[1];
    if (Math.abs(quer) <= tol && t >= -tol && t <= la + tol && tEnde > la - tol) {
      // B quer auf die Linie von A rücken, damit der gemeinsame Schenkel gerade bleibt
      const v = [quer * da[1], -quer * da[0]];
      return anhaengen({ ...A, punkte: A.punkte.slice(0, -1) }, B, B.punkte.slice(1).map(p => [p[0] + v[0], p[1] + v[1]]), n - 2);
    }
  }
  if (dist(a1, b0) <= tol) return anhaengen(A, B, B.punkte.slice(1), n - 1); // Knick an der Berührstelle
  return null;
}
/**
 * Zusammenhängende gerade Linienzüge verschmelzen.
 * @param {Array<{punkte, ohneMass?, masse?, masseHand?}>} zuege
 * @returns {Array<{punkte, ohneMass, masse, masseHand, quellen:number[]}>} quellen = Nummern der Ausgangszüge
 */
export function zuegeVerbinden(zuege, tol = 20) {
  let liste = zuege.map((z, i) => ({ punkte: z.punkte.map(p => [p[0], p[1]]), ohneMass: [...(z.ohneMass || [])], masse: { ...(z.masse || {}) }, masseHand: { ...(z.masseHand || {}) }, quellen: [i] }));
  for (let weiter = true; weiter;) {
    weiter = false;
    suche: for (let i = 0; i < liste.length; i++) for (let j = 0; j < liste.length; j++) {
      if (i === j) continue;
      for (const [A, B] of [[liste[i], liste[j]], [liste[i], umdrehen(liste[j])], [umdrehen(liste[i]), liste[j]]]) {
        const neu = fuegen(A, B, tol);
        if (!neu) continue;
        liste = liste.filter((_, k) => k !== i && k !== j);
        liste.push(neu);
        weiter = true;
        break suche;
      }
    }
  }
  return liste.map(z => { const r = { ...z, punkte: z.punkte.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]) }; zugPutzen(r); return r; });
}

/**
 * v62 (Stefan, 18.12.2026): Versteckte Mini-Schenkel entfernen. Beim Ansetzen mit dem Stift entstehen manchmal Schenkel,
 * die man nicht sieht und nicht bemaßen kann; dann bleibt der Zuschnitt auf "Z = ?".
 * - Schenkel am Anfang oder Ende, der genau auf dem Nachbarn zurückläuft: beide werden ein Schenkel.
 * - Schenkel kürzer als MINI (ein halber Millimeter auf dem Blatt), ohne Maß und kein Umschlag-Verbinder: entfällt.
 * Maße, Verbinder und verschobene Winkelscheiben (wOff) rücken mit. Ändert z an Ort und Stelle.
 * @param {{punkte:number[][], ohneMass?:number[], masse?:object, masseHand?:object, wOff?:object}} z
 * @returns {boolean} true, wenn etwas entfernt wurde
 */
export const MINI = 5;
export function zugPutzen(z) {
  const P = z.punkte;
  if (!Array.isArray(P) || P.length < 4) return false;
  let geaendert = false;
  const lang = (i) => Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
  const hat = (i) => (z.ohneMass || []).includes(i) || z.masse?.[i] != null || z.masseHand?.[i] != null;
  // Punkt r entfällt, Schenkel s entfällt: alle Nummern dahinter rücken um eins vor
  const weg = (r, s) => {
    P.splice(r, 1);
    if (z.ohneMass) z.ohneMass = z.ohneMass.filter(i => i !== s).map(i => i > s ? i - 1 : i);
    for (const feld of ['masse', 'masseHand', 'mOff']) {
      if (!z[feld]) continue;
      const m = {};
      for (const [k, v] of Object.entries(z[feld])) { const i = +k; if (i !== s) m[i > s ? i - 1 : i] = v; }
      z[feld] = m;
    }
    if (z.wOff) {
      const m = {};
      for (const [k, v] of Object.entries(z.wOff)) { const i = +k; if (i !== r) m[i > r ? i - 1 : i] = v; }
      z.wOff = m;
    }
    geaendert = true;
  };
  const nah = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 2;
  // doppelt gezogener Schenkel am Anfang und am Ende
  // v63 (Stefan, 18.12.2026): auch wenn einer der beiden schon ein Maß hat (oder beide dasselbe); das Maß bleibt am Schenkel.
  // geht = keiner ist Umschlag-Verbinder und die Maße widersprechen sich nicht; das Maß von Schenkel a wandert auf b (b bleibt).
  const verb = (i) => (z.ohneMass || []).includes(i);
  const geht = (a, b) => !verb(a) && !verb(b) && ['masse', 'masseHand'].every(f => z[f]?.[a] == null || z[f]?.[b] == null || z[f][a] === z[f][b]);
  const mit = (a, b) => { for (const f of ['masse', 'masseHand']) if (z[f]?.[a] != null && z[f][b] == null) z[f][b] = z[f][a]; };
  if (P.length >= 4 && nah(P[0], P[2]) && lang(0) >= MINI && geht(0, 1)) { mit(0, 1); weg(0, 0); }
  if (P.length >= 4) { const n = P.length - 1; if (nah(P[n], P[n - 2]) && lang(n - 1) >= MINI && geht(n - 1, n - 2)) { mit(n - 1, n - 2); weg(n, n - 1); } }
  // Stummel
  for (let i = 0; i < P.length - 1 && P.length > 2;) {
    if (lang(i) < MINI && !hat(i)) weg(i === P.length - 2 ? i + 1 : i === 0 ? 0 : i + 1, i);
    else i++;
  }
  return geaendert;
}

// ---------- Biegewinkel für die Anzeige (wie an der Variobend) ----------
// Biegewinkel = wie weit das Blech aus der Geraden gebogen wird: 0 = gerade, 90 = rechter Winkel, 180 = Umschlag.
// Angezeigt wird er in ganzen Grad, aufgerundet (Stefan 16.12.2026). Rechte Winkel, Umschläge und
// gerundete Ecken bekommen keine Zahl, sie sind in der Zeichnung klar.
export function biegewinkelText(grad) { return `${Math.ceil(grad - 0.15)}°`; }

/**
 * @param punkte Ecken des Linienzugs
 * @param ohne Indizes der Ecken ohne Winkel (Rundungen, Umschlag-Verbinder)
 * @returns {Array<{p:number[], grad:number, u:number[], v:number[]}>} u, v: Einheitsvektoren von der Ecke zu den Nachbarn
 */
export function biegungen(punkte, ohne = [], alle = false) {
  const aus = new Set(ohne), liste = [];
  for (let i = 1; i < punkte.length - 1; i++) {
    if (aus.has(i)) continue;
    const p = punkte[i], a = punkte[i - 1], b = punkte[i + 1];
    const ul = Math.hypot(a[0] - p[0], a[1] - p[1]), vl = Math.hypot(b[0] - p[0], b[1] - p[1]);
    if (ul < 1e-6 || vl < 1e-6) continue;
    const u = [(a[0] - p[0]) / ul, (a[1] - p[1]) / ul], v = [(b[0] - p[0]) / vl, (b[1] - p[1]) / vl];
    const innen = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) * GRAD;
    const grad = 180 - innen;
    if (grad < 1 || grad > 175 || (!alle && Math.abs(grad - 90) < 1)) continue;
    liste.push({ p, grad, u, v, i });
  }
  return liste;
}

// v71 (Stefan, 20.12.2026): Der offene Umschlag steht im Verhältnis zum Teil. Bisher war der Spalt fest 18 Blatteinheiten,
// an kleinen Teilen (Steckleiste) sah der Biegeradius wie 1 cm aus. Jetzt: Spalt 3 mm im Maßstab des Teils (aus den Maßen
// der Schenkel, Maße in cm). Untergrenze SPALT_MIN, damit ein offener Umschlag nie als zugedrückt gilt (PLAN_GRENZE).
export const SPALT_MM = 3, SPALT_MIN = 10;
/** Soll-Spalt in Blatteinheiten oder null, wenn kein Schenkel ein Maß hat */
export function umschlagSpaltSoll(schenkel, masse) {
  const seg = schenkelSegmente(schenkel);
  let l = 0, m = 0;
  schenkel.forEach((s, k) => { const w = Number(masse?.[seg[k]]); if (w > 0 && !s.ohne && s.laenge > 0) { l += s.laenge; m += w; } });
  if (!(m > 0)) return null;
  return Math.max(SPALT_MIN, Math.round(SPALT_MM / 10 * l / m * 10) / 10);
}
/** Zug mit angepasstem Spalt der offenen Umschläge (Mitte bleibt), oder null, wenn nichts zu ändern ist */
export function umschlagNachMass(punkte, ohneMass, masse) {
  if (!Array.isArray(punkte) || punkte.length < 4 || !ohneMass?.length) return null;
  const { schenkel } = zugZuSchenkeln(punkte, ohneMass);
  const soll = umschlagSpaltSoll(schenkel, masse);
  if (soll == null) return null;
  let neu = false;
  for (const s of schenkel) if (s.umschlag && s.spalt >= PLAN_GRENZE && Math.abs(s.spalt - soll) > 0.5) { s.spalt = soll; neu = true; }
  if (!neu) return null;
  const z = schenkelZuZug(punkte[0], schenkel);
  if (z.punkte.length !== punkte.length) return null;
  const mitte = (P) => { const xs = P.map(q => q[0]), ys = P.map(q => q[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; };
  const a = mitte(punkte), b = mitte(z.punkte), dx = a[0] - b[0], dy = a[1] - b[1];
  return { punkte: z.punkte.map(q => [Math.round((q[0] + dx) * 10) / 10, Math.round((q[1] + dy) * 10) / 10]), ohneMass: z.ohneMass };
}
/** Schmalster offener Spalt eines Zugs (Blatteinheiten) oder null: der Strich wird dort dünner, damit zwei Bleche zu sehen sind */
export function engsterSpalt(punkte, ohneMass) {
  let eng = null;
  for (const i of ohneMass || []) {
    if (!punkte[i + 2] || i < 1) continue;
    const l = Math.hypot(punkte[i + 1][0] - punkte[i][0], punkte[i + 1][1] - punkte[i][1]);
    if (l >= PLAN_GRENZE && l < 40 && (eng == null || l < eng)) eng = l;
  }
  return eng;
}
/** Strichstärke eines Teils: an einem engen offenen Umschlag höchstens 45 % des Spalts, mindestens 3 */
export function strichAmUmschlag(breite, punkte, ohneMass) {
  if (!ohneMass?.length) return breite;
  const eng = engsterSpalt(punkte, ohneMass);
  return eng == null ? breite : Math.min(breite, Math.max(3, eng * 0.45));
}
