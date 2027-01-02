// Zeichenfläche der Aufmaß-App.
// Eigenständiger Baustein: kennt weder SharePoint noch Bedienleiste.
// Das spätere Dashboard bindet ihn genauso ein wie die App selbst.

import { formErkennen, endpunkteVon, winkelFangen, zugDicht, kreisDurchDrei, UMSCHLAG_SPALT } from './formen.js';
import { zahlPlatz, hinweisLinie, ueberlappt, schneiden } from './beschriftung.js';
import { zugZuSchenkeln, schenkelZuZug, schenkelSegmente, zuegeVerbinden, zugPutzen, knickAendern, steileKnicke, UMSCHLAG_AB, biegungen, biegewinkelText, PLAN_SPALT, PLAN_GRENZE, umschlagNachMass, strichAmUmschlag } from './winkel.js';
import { schraffurLinien, SCHRAFFUREN } from './schraffur.js';
import { istBauteil, kannBauteil, zuschnitt, zahlText, handGueltig, schenkelListe, schenkelStrecke, bauteilForm, kantliste, ansichtenVon, istUmriss, umrissSumme, meterText, seiteText, abschnitteVon, abschnitteText, laengeText, laengeGesamt, lageZusatz } from './zuschnitt.js';
import { einstellung, stuecke, rechnen, sofort, bericht } from './verschnitt.js';
import { tafelGroesse, tafelTitel, tafelZeichnen } from './tafelbild.js';
import { kantHinweise, dickeHinweis } from './kantpruefung.js';
import { verwahrungVon, verwahrungZeichnen } from './kaminkeil.js';
import { VORLAGE_JE_CM } from './details.js';
import { einteilungSeiten } from './einteilungsbild.js';
import { attikaSeiten } from './attikabild.js';
import { ziegelkaminSeiten } from './ziegelkaminbild.js';
import { CONFIG } from './config.js';

const KANTLISTE_ZEILEN = 6; // Zeilen je Seite (jede Zeile mit Skizze des Teils)
const KANTLISTE_ZEILE = 230; // Zeilenhöhe
const ZUSCHNITT_ZEILE = 52;  // v75: Textzeile auf dem Blatt "Blechzuschnitt"
const ZUSCHNITT_SCHRIFT = { gut: 'bold 40px sans-serif', text: '36px sans-serif', klein: '34px sans-serif' };

const MASSSTAB_MIN = 28; // v68: kürzester gezeichneter Schenkel, wenn die Zeichnung den Maßen folgt (Blatteinheiten)
const HAND_AUSBLENDEN_MS = 5000; // blaue Kontrollwerte so lange nach vollständigem Z sichtbar
const FINGER_TIPP_MS = 300, FINGER_TIPP_PX = 10;
const STIFT_TIPP_MS = 350, STIFT_TIPP_PX = 8;

// Blatt: A4 quer, 1 Einheit = 0,1 mm
export const BLATT_BREITE = 2970;
export const BLATT_HOEHE = 2100;
const RASTER = 50; // 5 mm Kästchen

export const STAERKEN = { duenn: 4, mittel: 8, dick: 16, sehrdick: 28 };
export const TEXTGROESSEN = { duenn: 45, mittel: 65, dick: 95, sehrdick: 130 };

// Blattkopf wie der MemoMeister-Schmierzettel
export const KOPF_HOEHE = 250;
// Seiten liegen untereinander, mit einem Spalt dazwischen
export const SPALT = 160;
export const SEITE = BLATT_HOEHE + SPALT;
const KOPF_FELDER = [['kunde', 'Kunde'], ['baustelle', 'Baustelle'], ['projektNr', 'Projekt-Nr.'], ['datum', 'Datum'], ['ersteller', 'Erstellt von'], ['material', 'Material']];
const logoBild = new Image();
logoBild.src = new URL('../icons/logo.png', import.meta.url).href;
// Blattkopf anderer Bibliotheken (z. B. Gutachten: Kopf des Sachverständigen), Bilder erst bei Bedarf laden
const kopfLogos = {};
function kopfArt(art) {
  const b = art && CONFIG.bibliotheken?.[art];
  if (!b?.kopf) return null;
  if (!kopfLogos[art]) { kopfLogos[art] = new Image(); kopfLogos[art].src = new URL('../' + b.kopf.logo, import.meta.url).href; }
  return { ...b.kopf, felder: b.felder || {}, bild: kopfLogos[art] };
}

function abstandPunktStrecke(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

// Kürzester Abstand zwischen einem Rechteck und der Strecke a-b (0, wenn sie sich berühren)
function abstandRahmenStrecke(r, a, b) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5));
  let d = Infinity;
  for (let k = 0; k <= n; k++) {
    const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n;
    d = Math.min(d, Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minY - y, 0, y - r.maxY)));
  }
  return d;
}
const NEBEN_HOEHEN = 1.2; // v76 (Stefan, 23.12.2026): höchstens 1,2 Ziffernhöhen Abstand zum Schenkel

function pfadLaengeL(p) {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return l;
}

function rechteckAus(a, b) {
  return [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]];
}

function imVieleck(pt, poly) {
  let innen = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi || 1e-9) + xi) innen = !innen;
  }
  return innen;
}

// Bilder und fertige Verwahrungen: ganze Fläche antippbar, der Radierer lässt sie stehen
const istFlaeche = (el) => el.typ === 'bild' || el.typ === 'verwahrung';

// Rahmen eines Elements in Blattkoordinaten
function rahmenVon(el, editor) {
  switch (el.typ) {
    case 'kreis': return { minX: el.cx - el.r, minY: el.cy - el.r, maxX: el.cx + el.r, maxY: el.cy + el.r };
    case 'ellipse': {
      const w = el.winkel || 0, c = Math.cos(w), s = Math.sin(w);
      const hw = Math.hypot(el.rx * c, el.ry * s), hh = Math.hypot(el.rx * s, el.ry * c);
      return { minX: el.cx - hw, minY: el.cy - hh, maxX: el.cx + hw, maxY: el.cy + hh };
    }
    case 'bild': case 'verwahrung': {
      const w = el.winkel || 0, c = Math.abs(Math.cos(w)), s = Math.abs(Math.sin(w));
      const hw = (el.w * c + el.h * s) / 2, hh = (el.w * s + el.h * c) / 2;
      return { minX: el.cx - hw, minY: el.cy - hh, maxX: el.cx + hw, maxY: el.cy + hh };
    }
    case 'text': {
      const m = editor._textMasse(el);
      const w = el.winkel || 0, c = Math.cos(w), s = Math.sin(w);
      const ecken = [[0, 0], [m.w, 0], [0, m.h], [m.w, m.h]].map(([x, y]) => [el.x + x * c - y * s, el.y + x * s + y * c]);
      const xs = ecken.map(q => q[0]), ys = ecken.map(q => q[1]);
      return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
    }
    default: {
      const pts = el.rund?.length ? zugDicht(el.punkte, el.rund) : el.punkte;
      const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
      return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
    }
  }
}

// Element aus seiner Vorlage um (cx, cy) drehen, w im Bogenmaß, im Uhrzeigersinn auf dem Blatt
function gedrehtes(orig, cx, cy, w) {
  const el = JSON.parse(JSON.stringify(orig));
  const c = Math.cos(w), s = Math.sin(w);
  const rot = (x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
  if (el.punkte) for (const q of el.punkte) { const [x, y] = rot(q[0], q[1]); q[0] = x; q[1] = y; }
  if (el.typ === 'kreis' || el.typ === 'ellipse' || el.typ === 'bild' || el.typ === 'verwahrung') [el.cx, el.cy] = rot(el.cx, el.cy);
  if (el.typ === 'ellipse' || el.typ === 'text' || el.typ === 'bild' || el.typ === 'verwahrung') el.winkel = ((el.winkel || 0) + w) % (2 * Math.PI);
  if (el.typ === 'text') [el.x, el.y] = rot(el.x, el.y);
  // v71 (Stefan, 20.12.2026): die Schraffur dreht mit der Fläche
  if (el.schraffur) el.schraffurDreh = ((el.schraffurDreh || 0) + w) % (2 * Math.PI);
  return el;
}

// Element aus seiner Vorlage skalieren, Bezugspunkt (ax, ay)
function skaliertes(orig, ax, ay, sx, sy) {
  const el = JSON.parse(JSON.stringify(orig));
  const tx = (x) => ax + (x - ax) * sx, ty = (y) => ay + (y - ay) * sy;
  if (el.punkte) for (const q of el.punkte) { q[0] = tx(q[0]); q[1] = ty(q[1]); }
  if (el.typ === 'kreis') {
    el.cx = tx(el.cx); el.cy = ty(el.cy);
    if (Math.abs(Math.abs(sx) - Math.abs(sy)) < 1e-6) el.r *= Math.abs(sx);
    else { el.typ = 'ellipse'; el.rx = el.r * Math.abs(sx); el.ry = el.r * Math.abs(sy); delete el.r; }
  } else if (el.typ === 'ellipse') {
    el.cx = tx(el.cx); el.cy = ty(el.cy); el.rx *= Math.abs(sx); el.ry *= Math.abs(sy);
  } else if (el.typ === 'bild' || el.typ === 'verwahrung') {
    el.cx = tx(el.cx); el.cy = ty(el.cy); el.w *= Math.abs(sx); el.h *= Math.abs(sy);
  } else if (el.typ === 'text') {
    el.x = tx(el.x); el.y = ty(el.y);
    el.groesse = Math.max(10, el.groesse * Math.sqrt(Math.abs(sx * sy)));
  }
  return el;
}

function verschieben(el, dx, dy) {
  if (el.punkte) for (const q of el.punkte) { q[0] += dx; q[1] += dy; }
  if ('cx' in el) { el.cx += dx; el.cy += dy; }
  if (el.typ === 'text') { el.x += dx; el.y += dy; }
}

const ansichtSchluessel = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// Seitenknopf am Stift (buttons 2) oder Radierer-Ende des Stifts (buttons 32, button 5)
function stiftKnopf(e) {
  return e.pointerType === 'pen' && (((e.buttons || 0) & 34) !== 0 || e.button === 5 || e.button === 2);
}

// Ecken eines Kantteils mit Biegewinkel (ohne Rundungen und Umschlag-Verbinder)
// alle (v67): auch rechte Winkel (90) und Umschläge (180, Scheibe am Verbinder; umschlag: true, i = Anfang des Verbinders)
function bauteilBiegungen(el, alle = false) {
  const f = bauteilForm(el);
  if (!f.punkte || f.punkte.length < 3) return [];
  const ohne = [];
  for (const r of f.rund || []) ohne.push(r - 1, r, r + 1);
  for (const j of f.ohneMass || []) ohne.push(j, j + 1);
  const liste = biegungen(f.punkte, ohne, alle);
  if (alle && !(f.rund || []).length) {
    const P = f.punkte;
    for (const j of f.ohneMass || []) {
      if (j < 1 || j + 2 > P.length - 1) continue;
      const a = P[j - 1], b = P[j], c = P[j + 1], d = P[j + 2];
      const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(d[0] - c[0], d[1] - c[1]);
      if (l1 < 1e-6 || l2 < 1e-6) continue;
      const r1 = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], r2 = [(d[0] - c[0]) / l2, (d[1] - c[1]) / l2];
      if (r1[0] * r2[0] + r1[1] * r2[1] > -0.96) continue; // kein Umschlag (läuft nicht gegenläufig zurück)
      liste.push({ p: [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], grad: 180, u: r1, v: r1, i: j, umschlag: true, weg: r1, plan: Math.hypot(c[0] - b[0], c[1] - b[1]) < PLAN_GRENZE });
    }
  }
  return liste;
}
const istStandardWinkel = (b) => b.umschlag || Math.abs(b.grad - 90) < 1;

// Biegewinkel als Zahl mit ° in grauer Scheibe innen an der Ecke (Darstellung wie an der Variobend).
// winkelPlaetze legt nur die Lage fest (T: Umrechnung Blatt -> Ziel, r: Radius im Ziel, belegt: schon gesetzte Scheiben,
// zahlen: Rahmen der Maßzahlen). Seit v48 haben die Zahlen Vorrang: Die Scheibe sitzt innen in der Ecke; liegt dort
// eine Zahl, eine andere Scheibe oder ein Schenkel, rückt sie auf die Außenseite der Ecke, sonst weiter weg.
// Von Hand verschoben: el.wOff[ecke] = Lage der Scheibenmitte relativ zur Ecke.
function winkelPlaetze(el, T, r, belegt = [], zahlen = [], art = 'schief') {
  const liste = [];
  const f = bauteilForm(el), linien = (f.punkte || []).map(T);
  const aufRahmen = (x, y, q, m) => { const dx = Math.max(q.minX - x, 0, x - q.maxX), dy = Math.max(q.minY - y, 0, y - q.maxY); return Math.hypot(dx, dy) < m; };
  const aufLinie = (cx, cy) => {
    for (let k = 0; k < linien.length - 1; k++) {
      const a = linien[k], b = linien[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((cx - a[0]) * dx + (cy - a[1]) * dy) / l2));
      if (Math.hypot(cx - a[0] - t * dx, cy - a[1] - t * dy) < r * 1.3) return true; // v70: Abstand zum Blech, damit der Tipp auf einen kurzen Schenkel nicht die Scheibe trifft
    }
    return false;
  };
  // Plätze in wachsenden Kreisen um (x, y), je Kreis zuerst in Richtung w0
  const ringsum = (x, y, ab, w0) => {
    const l = [];
    for (let k = 0; k < 12; k++) for (const g of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8]) { const w = w0 + g * Math.PI / 8, d = (ab + k * 0.6) * r; l.push([x + Math.cos(w) * d, y + Math.sin(w) * d]); }
    return l;
  };
  const frei = (cx, cy, px, py, strich, ueberLinie = false) => {
    if ([...belegt, ...liste].some(l => Math.hypot((l.minX + l.maxX) / 2 - cx, (l.minY + l.maxY) / 2 - cy) < l.r + r + 4)) return false;
    if (zahlen.some(q => aufRahmen(cx, cy, q, r + 5))) return false;
    if (!ueberLinie && aufLinie(cx, cy)) return false;
    if (strich) {
      // der Hilfsstrich zur Ecke darf keine Zahl und keine andere Scheibe kreuzen
      const n = Math.max(2, Math.ceil(Math.hypot(cx - px, cy - py) / 8));
      for (let t = 1; t < n; t++) {
        const x = px + (cx - px) * t / n, y = py + (cy - py) * t / n;
        if (zahlen.some(q => aufRahmen(x, y, q, 5))) return false;
        if ([...belegt, ...liste].some(l => Math.hypot((l.minX + l.maxX) / 2 - x, (l.minY + l.maxY) / 2 - y) < l.r + 3)) return false;
      }
    }
    return true;
  };
  // art: 'schief' = nur Winkel, die nicht 90 oder 180 sind (wie bis v66); 'standard' = nur 90 und 180 (v67, kleiner und heller)
  // v81: von Hand gesetzte Scheiben zuerst, die anderen weichen ihnen aus
  for (const b of bauteilBiegungen(el, art === 'standard').sort((x, y) => !!el.wOff?.[y.i] - !!el.wOff?.[x.i])) {
    if ((art === 'standard') !== istStandardWinkel(b)) continue;
    let wx = b.u[0] + b.v[0], wy = b.u[1] + b.v[1];
    if (b.umschlag) { const t0 = T([0, 0]), t1 = T(b.weg); wx = t1[0] - t0[0]; wy = t1[1] - t0[1]; }
    const wl = Math.hypot(wx, wy);
    if (wl < 1e-6) continue;
    wx /= wl; wy /= wl;
    const halb = b.umschlag ? Math.PI / 2 : Math.acos(Math.max(-1, Math.min(1, b.u[0] * b.v[0] + b.u[1] * b.v[1]))) / 2;
    // v70 (Stefan, 20.12.2026): Scheiben weiter von der Zeichnung weg (vorher 1,35 r und 1,15 r)
    const d = b.umschlag ? r * 1.9 : (r * 1.65) / Math.max(Math.sin(halb), 0.2);
    const [px, py] = T(b.p);
    const hand = el.wOff?.[b.i];
    let cx, cy, strich;
    if (Array.isArray(hand)) {
      const p0 = T([0, 0]), p1 = T([1, 0]), fk = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
      cx = px + hand[0] * fk; cy = py + hand[1] * fk;
      if (!frei(cx, cy, px, py, false, true)) { // v81: liegt dort inzwischen eine Zahl oder Scheibe: nächster freier Platz daneben
        const neben = ringsum(cx, cy, 0.7, 0).find(([x, y]) => frei(x, y, px, py, false, true));
        if (neben) [cx, cy] = neben;
      }
      strich = Math.hypot(cx - px, cy - py) > r * 1.6;
    } else {
      // innen in der Ecke, außen an der Ecke, dann jeweils weiter weg (ab dem dritten Platz mit Hilfsstrich)
      const spitz = d > r * 2.6 && !b.umschlag; // v81: spitze Ecke: innen erst weit weg Platz, darum zuerst außen und nie ohne Hilfsstrich
      const wahl = spitz ? [[-(r * 1.9), false], [d, true], [-(r * 2.9), true], [d + 1.2 * r, true], [-(r * 3.7), true]] : b.umschlag ? [[d, false], [d + 1.2 * r, true], [d + 2.4 * r, true], [d + 3.6 * r, true]]
        : [[d, false], [-(r * 1.9), false], [d + 1.2 * r, true], [-(r * 2.9), true], [d + 2.4 * r, true], [-(r * 3.7), true], [d + 3.6 * r, true], [-(r * 4.9), true]];
      const klar = (x, y) => { const ax = px + (x - px) * 0.08, ay = py + (y - py) * 0.08; return !linien.some((q, k) => k && schneiden([ax, ay], [x, y], linien[k - 1], q)); }; // Hilfsstrich kreuzt kein Blech
      const w = wahl.find(([x, st]) => frei(px + wx * x, py + wy * x, px, py, st) && klar(px + wx * x, py + wy * x));
      // v81 (Stefan, 27.12.2026): nichts frei auf der Winkelhalbierenden: ringsum suchen, damit sich nie etwas überdeckt
      const neben = w ? null : ringsum(px, py, 2.2, Math.atan2(wy, wx)).filter(([x, y]) => frei(x, y, px, py, true)).sort(([x, y], [u, v]) => klar(u, v) - klar(x, y))[0];
      if (neben) { [cx, cy] = neben; strich = true; }
      else { const v = w || wahl[0]; cx = px + wx * v[0]; cy = py + wy * v[0]; strich = v[1]; }
    }
    liste.push({ minX: cx - r, maxX: cx + r, minY: cy - r, maxY: cy + r, el, ecke: b.i, grad: b.grad, px, py, r, strich, ...(art === 'standard' ? { standard: true } : {}), ...(b.umschlag ? { umschlag: true } : {}), ...(b.plan ? { plan: true } : {}) });
  }
  return liste;
}
function winkelScheibenZeichnen(ctx, liste) {
  for (const l of liste) {
    const r = l.r, cx = (l.minX + l.maxX) / 2, cy = (l.minY + l.maxY) / 2;
    ctx.save();
    // weggerückte Scheibe: dünner Strich zur Ecke, damit klar bleibt, wohin sie gehört
    if (l.strich) {
      ctx.strokeStyle = '#aab0b9'; ctx.lineWidth = Math.max(1, r * 0.08);
      ctx.beginPath(); ctx.moveTo(l.px, l.py); ctx.lineTo(cx, cy); ctx.stroke();
    }
    ctx.fillStyle = l.standard ? '#eef0f3' : '#d9dde3';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = l.standard ? '#6b7280' : '#222222'; ctx.font = `bold ${Math.round(r * 0.78)}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (l.plan) {
      // v68: Umschlag liegt plan auf (ohne Spalt): Wort unter der Zahl
      ctx.font = `bold ${Math.round(r * 0.6)}px sans-serif`; ctx.fillText(biegewinkelText(l.grad), cx, cy - r * 0.26);
      ctx.font = `${Math.round(r * 0.36)}px sans-serif`; ctx.fillText('zugedrückt', cx, cy + r * 0.36); // v70: heißt zugedrückt statt plan
    } else ctx.fillText(biegewinkelText(l.grad), cx, cy + r * 0.04);
    ctx.restore();
  }
}

// Radius der Winkelscheibe auf dem Blatt (v48: zwei Drittel der früheren 54)
const WINKEL_R = 36;
const WINKEL_R_KLEIN = 27; // v67: Scheiben für 90 und 180

// Roter Stempel KONISCH (Tropfbleche: konisch kanten, damit die Stöße überlappen). Gibt die Breite zurück.
function stempelKonisch(ctx, x, y, gr) {
  ctx.save();
  ctx.font = `bold ${gr}px sans-serif`;
  const t = 'KONISCH', tw = ctx.measureText(t).width, pad = gr * 0.3, h = gr * 1.35;
  ctx.strokeStyle = '#c62828'; ctx.lineWidth = Math.max(2, gr / 9);
  ctx.strokeRect(x, y, tw + 2 * pad, h);
  ctx.fillStyle = '#c62828'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(t, x + pad, y + h / 2 + gr * 0.04);
  ctx.restore();
  return tw + 2 * pad;
}
export const KONISCH_TEXT = 'KONISCH';
// Infoknopf rechts unter dem Blattkopf (Blatteinheiten)
export const INFO_KNOPF = { x: BLATT_BREITE - 90, y: KOPF_HOEHE + 70, r: 40 };

export class Editor {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} hooks onAenderung(), onTextAnfrage({x,y,element}), onZustand()
   */
  constructor(canvas, hooks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hooks = hooks;
    this.elemente = [];
    this.verlauf = [];
    this.zukunft = [];
    this.werkzeug = 'stift';
    this.farbe = '#111111';
    this.staerke = 'mittel';
    this.raster = true;
    this.grundriss = false; // v52: Zeichenmodus Grundriss: neue Linien gelten als Grundriss mit Seitenlängen in Metern
    this.fingerZeichnet = true; // false: Finger verschieben/zoomen nur, Stift zeichnet (Handballen stört nicht)
    this.view = { s: 1, ox: 0, oy: 0 };
    this.zeiger = new Map();    // aktive Pointer
    this.aktuell = null;        // Strich in Arbeit
    this.geste = null;          // Zwei-Finger-Zoom
    this.stiftGesehen = false;
    this._geplant = false;
    this.auswahl = [];          // markierte Elemente (Werkzeug "auswahl")
    this.bilder = {};           // Bild-Id -> data-URL (nicht im Rückgängig-Verlauf)
    this.messen = null;         // v70: Maßstab zum Messen im Plan { proMeter, text }
    this._bildCache = new Map();
    this._handSicht = new WeakMap();
    this._rahmenCache = new WeakMap();
    this._textCache = new WeakMap();
    this._schicht = null; this._vollMs = 0;
    this.formTyp = 'rechteck';  // Werkzeug "form": rechteck, kreis, bogen, pfeil
    this.kopf = { kunde: '', baustelle: '', projektNr: '', datum: '', ersteller: '', material: '' };
    logoBild.addEventListener('load', () => this.zeichnen());

    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', e => this._down(e));
    canvas.addEventListener('pointermove', e => this._move(e));
    canvas.addEventListener('pointerup', e => this._up(e));
    canvas.addEventListener('pointercancel', e => this._up(e, true));
    canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') this._up(e); });
    canvas.addEventListener('wheel', e => this._wheel(e), { passive: false });
    canvas.addEventListener('contextmenu', e => this._kontextmenu(e));
    new ResizeObserver(() => this.groesseAnpassen()).observe(canvas);
    this.groesseAnpassen();
    this.einpassen();
  }

  // ---------- Ansicht ----------
  groesseAnpassen() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(r.width * dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * dpr));
    this.dpr = dpr;
    if (!this._eingepasst) this.einpassen();
    this.zeichnen();
  }

  einpassen() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const rand = 16;
    const s = Math.min((r.width - 2 * rand) / BLATT_BREITE, (r.height - 2 * rand) / BLATT_HOEHE);
    this.view = { s, ox: (r.width - BLATT_BREITE * s) / 2, oy: (r.height - BLATT_HOEHE * s) / 2 };
    this._eingepasst = true;
    this.zeichnen();
  }

  _zuDok(e) {
    const r = this.canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    return [(x - this.view.ox) / this.view.s, (y - this.view.oy) / this.view.s];
  }

  _zoomUm(sx, sy, faktor) {
    const v = this.view;
    const neu = Math.min(Math.max(v.s * faktor, 0.05), 8);
    const f = neu / v.s;
    v.ox = sx - (sx - v.ox) * f;
    v.oy = sy - (sy - v.oy) * f;
    v.s = neu;
    this.zeichnen();
  }

  _wheel(e) {
    e.preventDefault();
    const r = this.canvas.getBoundingClientRect();
    if (e.ctrlKey || !e.shiftKey) this._zoomUm(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
  }

  // ---------- Eingabe ----------
  _istGeste(e) {
    if (this.werkzeug === 'hand') return true;
    if (e.pointerType !== 'touch') return false;
    return !this.fingerZeichnet || this._fingerAnzahl() > 1;
  }

  _down(e) {
    if (e.pointerType === 'pen') { this._stiftZeit = Date.now(); this._fingerTipp = null; }
    if (e.pointerType === 'pen' && !this.stiftGesehen) {
      // erster Stiftkontakt: ab jetzt zeichnet nur der Stift, Finger verschieben
      this.stiftGesehen = true;
      this.fingerZeichnet = false;
      this.hooks.onZustand?.();
    }
    this.canvas.setPointerCapture?.(e.pointerId);
    this.zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY, typ: e.pointerType });
    // Knopf am Stift gedrückt: Der Stift radiert, egal welches Werkzeug gewählt ist. Loslassen = Werkzeug wie vorher.
    if ((stiftKnopf(e) || (this.halteRadieren && e.pointerType === 'pen')) && !this.aktuell && !this.geste) {
      this._fingerTipp = null;
      this.aktuell = { id: e.pointerId, radieren: true, geloescht: false, start: this._zuDok(e), bewegt: false, knopf: true };
      this.stiftRadiert = true;
      this.hooks.onZustand?.();
      this.zeichnen();
      return;
    }

    // zweiter Finger: laufenden Fingerstrich verwerfen, Zoom beginnen
    if (e.pointerType === 'touch' && this._fingerAnzahl() === 2) {
      this._fingerTipp = null;
      if (this.aktuell && this.aktuell.typFinger) this.aktuell = null;
      this._gesteStarten();
      return;
    }
    // Handballen, während der Stift zeichnet: ignorieren
    if (e.pointerType === 'touch' && this.aktuell && !this.aktuell.typFinger) return;
    // Finger auf der Zuschnittsanzeige (Z, L): antippen oder an eine andere Stelle ziehen, statt das Blatt zu schieben
    if (e.pointerType === 'touch' && this._istGeste(e) && this._fingerAnzahl() === 1 && !this.aktuell && this.werkzeug !== 'hand' && this.werkzeug !== 'radierer') {
      const pz = this._zuDok(e), zz = this._tippZiel(pz);
      if (zz && (zz.zTipp || zz.lTipp || zz.sTipp || zz.wTipp)) {
        this._fingerTipp = null;
        this.aktuell = { id: e.pointerId, ...zz, start: pz, typFinger: true };
        return;
      }
      // v64: Finger auf einer gedruckten Maßzahl: antippen (Maßfenster) oder an eine andere Stelle ziehen
      const mz = zz ? null : this._massZahlBei(pz);
      if (mz) {
        this._fingerTipp = null;
        this.aktuell = { id: e.pointerId, mTipp: mz, start: pz, typFinger: true };
        return;
      }
    }
    if (this._istGeste(e)) {
      // kurzer Fingertipp ohne Bewegung = Antippen (Kopf, blaue Werte, Z); nur ein Finger, Stift nicht auf dem Blatt
      this._fingerTipp = e.pointerType === 'touch' && this._fingerAnzahl() === 1 && !this.aktuell
        ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now() } : null;
      this._gesteStarten();
      return;
    }
    if (this.aktuell) return; // es zeichnet schon jemand

    const p = this._zuDok(e);
    const druck = e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5;
    // Tippen in den Blattkopf: Felder bearbeiten (dort wird nicht gezeichnet)
    const yS = ((p[1] % SEITE) + SEITE) % SEITE;
    if (p[1] >= 0 && Math.floor(p[1] / SEITE) < this.anzeigeSeiten() && yS < KOPF_HOEHE && p[0] >= 0 && p[0] <= BLATT_BREITE && this.werkzeug !== 'hand'
        && !(this.werkzeug === 'auswahl' && this.auswahl.length)) {
      this.aktuell = { id: e.pointerId, kopfTipp: true };
      return;
    }
    let ziel = this.werkzeug !== 'hand' && this.werkzeug !== 'radierer' ? this._tippZiel(p) : null;
    // v52: Schreiben hat Vorrang. Mitten in einer geschriebenen Zahl zählt eine Anzeige unter der Stiftspitze nicht als Ziel,
    // und mit dem Stift im Freihand-Werkzeug wird eine Anzeige nur angetippt, nicht gezogen (Ziehen wird zum Strich).
    const stiftSchreibt = e.pointerType === 'pen' && this.werkzeug === 'stift';
    if (ziel && stiftSchreibt && (ziel.pTipp || ziel.zTipp || ziel.lTipp || ziel.sTipp) && this.hooks.schreibtBei?.(p)) ziel = null;
    if (ziel && (ziel.infoTipp || ziel.pTipp || ziel.handLabel || ziel.wTipp || ziel.zTipp || ziel.lTipp || ziel.sTipp)) {
      this.aktuell = { id: e.pointerId, ...ziel, start: p };
      // v58: Das Positionskästchen (Zeile Pos./Z und die Längenzeilen) lässt sich auch mit dem Stift verschieben.
      // Nur über der Summen-Anzeige am Grundriss bleibt Ziehen mit dem Stift Schrift.
      if (stiftSchreibt && ziel.sTipp) this.aktuell.schreiben = { druck, t0: Date.now(), sx: e.clientX, sy: e.clientY };
      return;
    }
    // v64: im Werkzeug Auswahl zieht auch der Stift eine gedruckte Maßzahl (im Freihand schreibt er weiter)
    if (this.werkzeug === 'auswahl' && !this._anfasserBei(p)) {
      const mz = this._massZahlBei(p);
      if (mz) { this.aktuell = { id: e.pointerId, mTipp: mz, start: p }; return; }
    }
    // v68: Markierung aus einem Tipp (Menü des Teils) endet, sobald weitergezeichnet wird
    if (this._teilWahl && this.werkzeug !== 'auswahl' && this.auswahl.length) { this._teilWahl = false; this.auswahl = []; this._auswahlMelden(); }
    if (this.werkzeug === 'form') {
      this.aktuell = { id: e.pointerId, form: true, a: p, b: p };
    } else if (this.werkzeug === 'stift' || this.werkzeug === 'korrektur') {
      this.aktuell = { id: e.pointerId, punkte: [[p[0], p[1], druck]], typFinger: e.pointerType === 'touch', stift: e.pointerType === 'pen', t0: Date.now(), sx: e.clientX, sy: e.clientY };
    } else if (this.werkzeug === 'radierer') {
      // Tippen löscht das ganze Element, Reiben radiert bei Freihandstrichen nur die berührte Stelle
      this.aktuell = { id: e.pointerId, radieren: true, geloescht: false, start: p, bewegt: false };
    } else if (this.werkzeug === 'text') {
      this.aktuell = { id: e.pointerId, textTipp: p };
    } else if (this.werkzeug === 'auswahl') {
      const r = this.auswahlRahmen();
      const tol = 14 / this.view.s;
      const anf = this._anfasserBei(p);
      const dg = this._drehGriff();
      if (dg && Math.hypot(p[0] - dg.x, p[1] - dg.y) < 22 / this.view.s) {
        const mitte = [(r.minX + r.maxX) / 2, (r.minY + r.maxY) / 2];
        this.aktuell = { id: e.pointerId, drehen: true, mitte, start: Math.atan2(p[1] - mitte[1], p[0] - mitte[0]), orig: this.auswahl.map(x => JSON.parse(JSON.stringify(x))), gesichert: false };
      } else if (anf) {
        this.aktuell = { id: e.pointerId, skalieren: anf, start: p, rahmen: r, orig: this.auswahl.map(x => JSON.parse(JSON.stringify(x))), gesichert: false };
      } else if (r && p[0] > r.minX - tol && p[0] < r.maxX + tol && p[1] > r.minY - tol && p[1] < r.maxY + tol) {
        this.aktuell = { id: e.pointerId, ziehen: true, letzter: p, gesichert: false, start: p, sx: e.clientX, sy: e.clientY, t0: Date.now() };
      } else {
        this.aktuell = { id: e.pointerId, lasso: [p] };
      }
    }
    this.zeichnen();
  }

  _move(e) {
    const z = this.zeiger.get(e.pointerId);
    if (!z) return;
    z.x = e.clientX; z.y = e.clientY;
    const ft = this._fingerTipp;
    if (ft && ft.id === e.pointerId && Math.hypot(e.clientX - ft.x, e.clientY - ft.y) > FINGER_TIPP_PX) this._fingerTipp = null;
    const a = this.aktuell;
    if (this.geste && (!a || a.id !== e.pointerId)) { this._gesteBewegen(); return; }
    if (!a || a.id !== e.pointerId) return;
    const evts = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (a.punkte) {
      for (const ce of evts.length ? evts : [e]) {
        const p = this._zuDok(ce);
        a.punkte.push([p[0], p[1], ce.pointerType === 'pen' ? (ce.pressure || 0.5) : 0.5]);
      }
      this._planen();
    } else if (a.radieren) {
      const p = this._zuDok(e);
      if (!a.bewegt && Math.hypot(p[0] - a.start[0], p[1] - a.start[1]) > 10 / this.view.s) { a.bewegt = true; this._radieren(a.start, true); }
      if (a.bewegt) this._radieren(p, true);
    } else if (a.lasso) {
      a.lasso.push(this._zuDok(e));
      this._planen();
    } else if (a.form) {
      a.b = this._zuDok(e);
      this._planen();
    } else if (a.drehen) {
      if (!a.gesichert) { this._sichern(); a.gesichert = true; }
      const q = this._zuDok(e);
      const w = Math.atan2(q[1] - a.mitte[1], q[0] - a.mitte[0]) - a.start; // stufenlos
      a.winkel = w;
      a.orig.forEach((o, i) => {
        const el = this.auswahl[i];
        for (const k of Object.keys(el)) delete el[k];
        Object.assign(el, gedrehtes(o, a.mitte[0], a.mitte[1], w));
      });
      this._auswahlMelden();
      this._planen();
    } else if (a.skalieren) {
      if (!a.gesichert) { this._sichern(); a.gesichert = true; }
      this._skalieren(a, this._zuDok(e));
      this._auswahlMelden();
      this._planen();
    } else if (a.wTipp) {
      // Winkelscheibe von Hand verschieben: Lage relativ zur Ecke, wandert mit dem Teil mit
      const p = this._zuDok(e), l = a.wTipp;
      if (!a.zGezogen && a.start && Math.hypot(p[0] - a.start[0], p[1] - a.start[1]) > 12 / this.view.s) {
        this._sichern();
        a.zGezogen = true;
        a.zBasis = [(l.minX + l.maxX) / 2 - l.px, (l.minY + l.maxY) / 2 - l.py];
      }
      if (a.zGezogen) {
        l.el.wOff = { ...(l.el.wOff || {}), [l.ecke]: [Math.round(a.zBasis[0] + p[0] - a.start[0]), Math.round(a.zBasis[1] + p[1] - a.start[1])] };
        this._planen();
      }
    } else if (a.mTipp) {
      // v64: Maßzahl von Hand verschieben: Lage relativ zur Mitte des Schenkels, wandert mit dem Teil mit
      const p = this._zuDok(e), l = a.mTipp;
      if (!a.zGezogen && a.start && Math.hypot(p[0] - a.start[0], p[1] - a.start[1]) > 12 / this.view.s) {
        const m = schenkelStrecke(l.el, l.i)?.m;
        if (m) {
          this._sichern();
          a.zGezogen = true;
          a.zBasis = [(l.minX + l.maxX) / 2 - m[0], (l.minY + l.maxY) / 2 - m[1]];
        }
      }
      if (a.zGezogen) {
        l.el.mOff = { ...(l.el.mOff || {}), [l.i]: [Math.round(a.zBasis[0] + p[0] - a.start[0]), Math.round(a.zBasis[1] + p[1] - a.start[1])] };
        this._planen();
      }
    } else if ((a.zTipp || a.lTipp || a.sTipp) && a.schreiben) {
      // v52: Stift zieht über eine Anzeige: das ist Schrift, kein Verschieben
      const p = this._zuDok(e);
      if (Math.hypot(p[0] - a.start[0], p[1] - a.start[1]) > 12 / this.view.s) {
        const w = a.schreiben;
        this.aktuell = { id: a.id, punkte: [[a.start[0], a.start[1], w.druck], [p[0], p[1], e.pressure || 0.5]], typFinger: false, stift: true, t0: w.t0, sx: w.sx, sy: w.sy };
        this._planen();
      }
    } else if (a.zTipp || a.lTipp || a.sTipp) {
      // Zuschnittsanzeige verschieben: Lage relativ zum Rahmen des Teils, wandert mit dem Teil mit
      const p = this._zuDok(e), l = a.zTipp || a.lTipp || a.sTipp;
      if (!a.zGezogen && a.start && Math.hypot(p[0] - a.start[0], p[1] - a.start[1]) > 12 / this.view.s) {
        this._sichern();
        a.zGezogen = true;
        const r = rahmenVon(l.el, this);
        a.zBasis = [l.zx - r.minX, l.zy - r.minY];
      }
      if (a.zGezogen) {
        l.el.zOff = [Math.round(a.zBasis[0] + p[0] - a.start[0]), Math.round(a.zBasis[1] + p[1] - a.start[1])];
        this._planen();
      }
    } else if (a.ziehen) {
      if (!a.gesichert && Math.hypot(e.clientX - a.sx, e.clientY - a.sy) <= STIFT_TIPP_PX) return; // v81: noch ein Tipp
      const p = this._zuDok(e);
      const dx = p[0] - a.letzter[0], dy = p[1] - a.letzter[1];
      if (!a.gesichert) { this._sichern(); a.gesichert = true; }
      for (const el of this.auswahl) verschieben(el, dx, dy);
      a.letzter = p;
      this._auswahlMelden();
      this._planen();
    }
  }

  // v50: Manche Tablets melden den Knopf am Stift nicht als Taste, sondern nur als Menü-Befehl (contextmenu).
  // Dann schaltet Knopf plus Tipp zwischen Radierer und dem Werkzeug davor um.
  _kontextmenu(e) {
    e.preventDefault();
    const typ = e.pointerType;
    const jetzt = Date.now();
    // v53: Manche Tablets kennzeichnen den Befehl als Maus oder Finger. Er zählt, wenn der Stift eben auf dem Blatt war und kein Finger aufliegt.
    if (typ !== 'pen' && (jetzt - (this._stiftZeit || 0) > 1500 || this._fingerAnzahl() > 0)) return;
    if (this.stiftRadiert || jetzt - (this._knopfZeit || 0) < 400) return;
    // v72 (Stefan, 20.12.2026): Wer einen Anfasser hält und zieht (Größe, Drehen, Verschieben), löst am Tablet durch das lange
    // Drücken denselben Menü-Befehl aus. Das ist kein Knopf am Stift: das Werkzeug bleibt, wie es ist.
    const griff = this.aktuell;
    if (griff && (griff.skalieren || griff.drehen || griff.ziehen)) return;
    this._knopfZeit = jetzt;
    // laufenden Stiftstrich verwerfen, der Tipp gehört zum Knopf
    const a = this.aktuell;
    if (a && this.zeiger.get(a.id)?.typ === 'pen') this._up({ pointerId: a.id, clientX: 0, clientY: 0 }, true);
    // der Tipp hat schon einen Punkt gesetzt oder etwas radiert: zurücknehmen
    const k = this._knopfTipp;
    this._knopfTipp = null;
    if (k && jetzt - k.t < 900 && k.anzahl === this.elemente.length) this.rueckgaengig();
    this.stiftUmschalten();
  }

  // v53: Haltefeld "Radieren" am Rand. Solange ein Finger darauf liegt, radiert der Stift; ein laufender Radierstrich läuft zu Ende.
  halteRadierenSetzen(an) {
    this.halteRadieren = !!an;
    this.hooks.onZustand?.();
  }

  stiftUmschalten() {
    if (this.werkzeug === 'radierer') this.werkzeug = this._vorRadierer || 'stift';
    else { this._vorRadierer = this.werkzeug; this.werkzeug = 'radierer'; this.auswahlAufheben(); }
    this.hooks.onZustand?.();
    this.hooks.onStiftKnopf?.(this.werkzeug === 'radierer');
    this.zeichnen();
  }

  _up(e, abbruch = false) {
    this.zeiger.delete(e.pointerId);
    this._tippOrt = { x: e.clientX, y: e.clientY, t: Date.now() }; // v69: das Menü darf nicht unter dem Finger aufgehen
    const ft = this._fingerTipp;
    if (ft && ft.id === e.pointerId) {
      this._fingerTipp = null;
      const kurz = Date.now() - ft.t < FINGER_TIPP_MS;
      const stiftDazwischen = (this._stiftZeit || 0) >= ft.t;
      if (!abbruch && kurz && !stiftDazwischen && !this.aktuell && this._fingerAnzahl() === 0
          && Math.hypot(e.clientX - ft.x, e.clientY - ft.y) <= FINGER_TIPP_PX) {
        const pt = this._zuDok(e), ziel = this._tippZiel(pt);
        if (ziel) setTimeout(() => this._tippAusfuehren(ziel), 0);
        else if (this.werkzeug !== 'hand' && this.werkzeug !== 'radierer') {
          const u = this._massZahlBei(pt) || this._seiteBei(pt);
          if (u) setTimeout(() => this._massFragen(u), 0);
          else if (this._lWahl) this.laengeWaehlen(null);
        }
      }
    }
    const a = this.aktuell;
    if (this.stiftRadiert && a && a.knopf && a.id === e.pointerId) { this.stiftRadiert = false; setTimeout(() => this.hooks.onZustand?.(), 0); }
    if (this.geste && (!a || a.id !== e.pointerId)) {
      if (this._gestenZeiger().length === 0) { this.geste = null; this.zeichnen(); }
      else this._gesteStarten();
      return;
    }
    if (!a || a.id !== e.pointerId) return;
    this.aktuell = null;
    if (abbruch) { this.zeichnen(); return; }

    // Kurzer Tipp mit Stift (oder zeichnendem Finger) auf einen Schenkel: Maß eingeben statt Punkt setzen
    // v52: nicht mitten in einer geschriebenen Zahl (Komma oder Punkt dicht an einer Linie ist Schrift)
    if (a.punkte && a.punkte.length && Date.now() - a.t0 < STIFT_TIPP_MS && !this.hooks.schreibtBei?.(a.punkte[0])
        && Math.hypot(e.clientX - a.sx, e.clientY - a.sy) <= STIFT_TIPP_PX && this._tippWeg(a.punkte) <= STIFT_TIPP_PX / this.view.s) {
      // v66: Tipp direkt auf die gedruckte Maßzahl öffnet sofort das Maßfenster (wie bei der Winkelscheibe)
      const mz = this._massZahlBei(a.punkte[0]);
      if (mz) { this._massFragen(mz); this.zeichnen(); return; }
      const t = this._schenkelBei(a.punkte[0]);
      if (t) {
        // erster Tipp wählt den Schenkel (er leuchtet, die nächste geschriebene Zahl geht dorthin),
        // zweiter Tipp auf denselben Schenkel öffnet das Maßfenster
        const w = this.gewaehlterSchenkel();
        if (w && w.el === t.el && w.i === t.i) this.hooks.onMassAnfrage?.({ bauteil: t.el, index: t.i, wert: t.el.masse?.[t.i], hand: t.el.masseHand?.[t.i] });
        else this.schenkelWaehlen(t.el, t.i);
        this.zeichnen();
        return;
      }
      // Seite eines Umrisses mit Gesamtlänge oder eine gedruckte Maßzahl: Maßfenster
      const u = this._seiteBei(a.punkte[0]) || this._massZahlBei(a.punkte[0]);
      if (u) { this._massFragen(u); this.zeichnen(); return; }
      // Tipp auf eine freie Stelle beendet die Auswahl für die Länge (kein Punkt auf dem Blatt)
      if (this._lWahl) { this.laengeWaehlen(null); return; }
    }
    if (a.punkte && a.punkte.length) {
      const st = STAERKEN[this.staerke];
      if (this.werkzeug === 'korrektur') {
        const endp = this.elemente.flatMap(endpunkteVon);
        const form = formErkennen(a.punkte.map(q => [q[0], q[1]]), endp, this.view.s, !!this.raster);
        const alt = this._knickOrte(this.elemente);
        let neu = this._ansetzen(form);
        if (!neu) this._hinzu(neu = { ...form, farbe: this.farbe, breite: st });
        this._steileKnicke([neu], alt);
      } else {
        const pts = a.punkte.length === 1 ? [a.punkte[0], [a.punkte[0][0] + 0.1, a.punkte[0][1], a.punkte[0][2]]] : a.punkte;
        const strich = { typ: 'strich', punkte: pts.map(q => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10, Math.round(q[2] * 100) / 100]), farbe: this.farbe, breite: st, druck: !!a.stift };
        this._hinzu(strich);
        // kurzer Stifttipp: merken, falls gleich darauf der Stiftknopf als Menü-Befehl ankommt
        if (a.stift && Date.now() - a.t0 < 700 && this._tippWeg(a.punkte) <= STIFT_TIPP_PX / this.view.s) this._knopfTipp = { t: Date.now(), anzahl: this.elemente.length };
        this.hooks.onStrichFertig?.(strich);
      }
    } else if (a.radieren) {
      if (!a.bewegt) this._radieren(a.start, false, a);
      if (a.geloescht) this._geaendert();
      if (!a.bewegt && a.geloescht && !a.knopf) this._knopfTipp = { t: Date.now(), anzahl: this.elemente.length };
    } else if (a.textTipp) {
      const treffer = this._trefferText(a.textTipp);
      this.hooks.onTextAnfrage?.({ x: a.textTipp[0], y: a.textTipp[1], element: treffer });
    } else if (a.lasso) {
      this._lassoAuswerten(a.lasso);
    } else if (a.ziehen && !a.gesichert && Date.now() - a.t0 < STIFT_TIPP_MS) {
      // v81 (Stefan, 27.12.2026): Tipp auf eine Seite der markierten Skizze: Maßfenster, auch mit dem Stift im Werkzeug Auswahl
      const u = this._seiteBei(a.start);
      if (u && this.auswahl.includes(u.el)) this._massFragen(u);
    } else if (a.ziehen || a.skalieren || a.drehen) {
      if (a.gesichert && a.skalieren) { this._spaltHalten(a.orig); this.auswahl.forEach(el => this._umschlagSpalt(el)); } // v71: Spalt folgt dem neuen Maßstab
      if (a.gesichert) this._geaendert();
    } else if (a.form) {
      const el = this._formElement(a.a, a.b);
      if (el) {
        this._hinzu(el);
        if (el.gemessen) this.hooks.onGemessen?.(el);
        else if (el.typ === 'mass') this.hooks.onMassAnfrage?.({ element: el });
      } else if (this.formTyp === 'mass') {
        // Antippen eines Schenkels: Maß direkt eingeben
        const t = this._schenkelBei(a.a);
        if (t) this.hooks.onMassAnfrage?.({ bauteil: t.el, index: t.i, wert: t.el.masse?.[t.i], hand: t.el.masseHand?.[t.i] });
        else { const u = this._seiteBei(a.a); if (u) this._massFragen(u); }
      }
    } else if (a.zGezogen) {
      this._geaendert();
    } else if (a.mTipp) {
      // nicht gezogen: Maßfenster (v66: auch mit dem Stift im Werkzeug Auswahl)
      this._massFragen(a.mTipp);
    } else if (a.infoTipp || a.pTipp || a.handLabel || a.wTipp || a.zTipp || a.lTipp || a.sTipp || a.kopfTipp) {
      this._tippAusfuehren(a);
    }
    this.zeichnen();
  }

  // Was liegt unter p zum Antippen? (Blattkopf, blauer Kontrollwert, Z)
  _tippZiel(p) {
    const yS = ((p[1] % SEITE) + SEITE) % SEITE;
    if (Math.hypot(p[0] - INFO_KNOPF.x, p[1] - INFO_KNOPF.y) <= INFO_KNOPF.r + 14 / this.view.s) return { infoTipp: true };
    if (p[1] >= 0 && Math.floor(p[1] / SEITE) < this.anzeigeSeiten() && yS < KOPF_HOEHE && p[0] >= 0 && p[0] <= BLATT_BREITE) return { kopfTipp: true };
    const tol = 8 / this.view.s;
    const imRahmen = (l) => p[0] > l.minX - tol && p[0] < l.maxX + tol && p[1] > l.minY - tol && p[1] < l.maxY + tol;
    const hl = (this._handLabels || []).find(imRahmen);
    if (hl) return { handLabel: hl };
    // v70: die Scheibe zählt nur auf ihrer Kreisfläche, nicht im Rechteck darum (kurze Kantungen daneben bleiben antippbar)
    const wl = (this._wLabels || []).find(l => l.el && Math.hypot(p[0] - (l.minX + l.maxX) / 2, p[1] - (l.minY + l.maxY) / 2) <= l.r + 4 / this.view.s);
    if (wl) return { wTipp: wl };
    const pl = (this._pLabels || []).find(imRahmen);
    if (pl) return { pTipp: pl };
    const ll = (this._lLabels || []).find(imRahmen);
    if (ll) return { lTipp: ll };
    const zl = (this._zLabels || []).find(imRahmen);
    if (zl) return { zTipp: zl };
    const sl = (this._sLabels || []).find(imRahmen);
    if (sl) return { sTipp: sl };
    return null;
  }
  // Gedruckte Maßzahl unter p (Schenkel eines Kantteils oder Seite eines Umrisses)
  _massZahlBei(p) {
    const tol = 8 / this.view.s;
    // v68: das "?" eines Schenkels ohne Maß zählt nur genau auf dem Zeichen, damit ein Tipp auf die Linie weiter den Schenkel wählt
    return (this._mLabels || []).find(l => { const t = l.offen ? 0 : tol; return p[0] > l.minX - t && p[0] < l.maxX + t && p[1] > l.minY - t && p[1] < l.maxY + t; }) || null;
  }
  // Seite eines Umrisses mit Gesamtlänge unter p
  _seiteBei(p) {
    const tol = Math.max(20 / this.view.s, 10);
    const t = this.seiteNahe(p, tol + 10);
    return t ? { el: t.el, i: t.i, seite: true } : null;
  }
  /** Nächste Seite eines Umrisses mit eingeschalteter Gesamtlänge */
  seiteNahe(p, maxAbstand, neben = null) {
    let best = null;
    for (const el of this.elemente) {
      if (!istUmriss(el)) continue; // v67: auch ohne Gesamtlänge (Blechzuschnitt): Seiten lassen sich bemaßen
      for (const i of schenkelListe(el)) {
        const d = this._schenkelAbstand(el, i, p);
        if (neben ? !this._stehtNeben(el, i, neben) : d >= maxAbstand) continue;
        const st = schenkelStrecke(el, i);
        const dm = st?.m ? Math.hypot(p[0] - st.m[0], p[1] - st.m[1]) : d;
        const wertung = (d + 0.5 * dm) * (el.seiten?.[i] != null ? 1.15 : 1);
        if (!best || wertung < best.wertung) best = { el, i, d, wertung };
      }
    }
    return best;
  }
  /** v68: Tipp auf eine Maßzahl oder ins Positionsfenster markiert das Teil: das Menü mit allen Knöpfen erscheint, in jedem Werkzeug */
  teilWaehlen(el) {
    if (!el || !this.elemente.includes(el)) return;
    if (this.auswahl.length === 1 && this.auswahl[0] === el) { this._auswahlMelden(); return; }
    this.auswahl = [el];
    this._teilWahl = this.werkzeug !== 'auswahl';
    this._auswahlMelden();
    this.zeichnen();
  }
  _massFragen(t) {
    this.teilWaehlen(t.el);
    if (t.seite) this.hooks.onMassAnfrage?.({ seite: t.el, index: t.i, wert: t.el.seiten?.[t.i], hand: t.el.seitenHand?.[t.i] });
    else this.hooks.onMassAnfrage?.({ bauteil: t.el, index: t.i, wert: t.el.masse?.[t.i], hand: t.el.masseHand?.[t.i] });
  }
  _tippAusfuehren(a) {
    if (a.handLabel) {
      const { el, i, versteckt, seite } = a.handLabel;
      if (seite) this._massFragen({ el, i, seite });
      else if (versteckt) this.handWerteZeigen(el);
      else this.hooks.onMassAnfrage?.({ bauteil: el, index: i, wert: el.masse?.[i], hand: el.masseHand?.[i] });
    } else if (a.wTipp) {
      if (this.winkelAenderbar(a.wTipp.el)) this.hooks.onMassAnfrage?.({ winkelVon: a.wTipp.el, ecke: a.wTipp.ecke, wert: Math.ceil(a.wTipp.grad - 0.05), plan: !!a.wTipp.plan });
    } else if (a.lTipp) {
      this.hooks.onMassAnfrage?.({ laengeVon: a.lTipp.el, wert: a.lTipp.el.laenge });
    } else if (a.zTipp) {
      // erster Tipp wählt das Teil für die Länge (die nächste geschriebene Zahl wird L), zweiter zeigt die Handmaße
      this.teilWaehlen(a.zTipp.el); // v68: volles Menü des Kantteils
      if (this.laengeGewaehlt() === a.zTipp.el) this.handWerteZeigen(a.zTipp.el);
      else this.laengeWaehlen(a.zTipp.el);
    } else if (a.sTipp) {
      this.hooks.onSummeAntippen?.(a.sTipp.el);
    } else if (a.pTipp) {
      this.hooks.onHinweisAntippen?.(a.pTipp.texte, a.pTipp.el);
    } else if (a.infoTipp) {
      this.hooks.onInfoAntippen?.();
    } else if (a.kopfTipp) {
      this.hooks.onKopfAntippen?.();
    }
  }

  // ---------- Standardformen ----------
  _formElement(a, b, vorschau = false) {
    const farbe = this.farbe, breite = STAERKEN[this.staerke];
    const min = 6 / this.view.s;
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < min) return null;
    switch (this.formTyp) {
      case 'rechteck': {
        const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
        return { typ: 'vieleck', punkte: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], farbe, breite };
      }
      case 'kreis':
        return { typ: 'kreis', cx: a[0], cy: a[1], r: Math.hypot(b[0] - a[0], b[1] - a[1]), farbe, breite };
      case 'bogen': {
        // Halbkreis über der Strecke a-b; Wölbung links der Zugrichtung (links nach rechts = nach oben)
        const z = winkelFangen(a, b);
        const cx = (a[0] + z[0]) / 2, cy = (a[1] + z[1]) / 2, r = Math.hypot(z[0] - a[0], z[1] - a[1]) / 2;
        const w0 = Math.atan2(a[1] - cy, a[0] - cx);
        const punkte = [];
        for (let i = 0; i <= 48; i++) {
          const w = w0 + Math.PI * i / 48;
          punkte.push([cx + r * Math.cos(w), cy + r * Math.sin(w)]);
        }
        return { typ: 'linienzug', punkte, farbe, breite, bogen: true };
      }
      case 'mass':
        return { typ: 'mass', punkte: [a, winkelFangen(a, b)], text: '', farbe, breite: Math.min(breite, 8), groesse: TEXTGROESSEN[this.staerke] };
      case 'messen': // v70: Strecke im Plan abnehmen, die Länge rechnet der Maßstab
        return { typ: 'mass', gemessen: true, punkte: [a, b], text: this.messText(Math.hypot(b[0] - a[0], b[1] - a[1])), farbe, breite: Math.min(breite, 6), groesse: TEXTGROESSEN[this.staerke] };
      case 'pfeil':
        return { typ: 'pfeil', punkte: [a, winkelFangen(a, b)], farbe, breite };
      default: {
        // v68: Schraffur (Unterkategorie der Formen): Rechteck mit Linien der gewählten Art
        const art = String(this.formTyp).startsWith('schraffur-') ? this.formTyp.slice(10) : '';
        if (!SCHRAFFUREN[art]) return null;
        const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
        return { typ: 'vieleck', punkte: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], farbe, breite: Math.min(breite, 4), schraffur: art };
      }
    }
    return null;
  }

  // ---------- Größe ändern ----------
  _anfasser() {
    const r = this.auswahlRahmen();
    if (!r) return [];
    const rand = 10 / this.view.s;
    const x0 = r.minX - rand, x1 = r.maxX + rand, y0 = r.minY - rand, y1 = r.maxY + rand, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
    return [
      { n: 'nw', x: x0, y: y0 }, { n: 'n', x: xm, y: y0 }, { n: 'ne', x: x1, y: y0 }, { n: 'e', x: x1, y: ym },
      { n: 'se', x: x1, y: y1 }, { n: 's', x: xm, y: y1 }, { n: 'sw', x: x0, y: y1 }, { n: 'w', x: x0, y: ym },
    ];
  }

  _drehGriff() {
    const r = this.auswahlRahmen();
    if (!r) return null;
    const rand = 10 / this.view.s;
    return { x: (r.minX + r.maxX) / 2, y: r.minY - rand - 42 / this.view.s, y0: r.minY - rand };
  }

  // Auswahl um ihre Mitte drehen (Grad, im Uhrzeigersinn)
  auswahlDrehen(grad) {
    const r = this.auswahlRahmen();
    if (!r) return;
    this._sichern();
    const cx = (r.minX + r.maxX) / 2, cy = (r.minY + r.maxY) / 2;
    for (const el of this.auswahl) {
      const neu = gedrehtes(el, cx, cy, grad * Math.PI / 180);
      for (const k of Object.keys(el)) delete el[k];
      Object.assign(el, neu);
    }
    this._geaendert();
  }

  _anfasserBei(p) {
    const tol = 18 / this.view.s;
    for (const h of this._anfasser()) if (Math.abs(p[0] - h.x) < tol && Math.abs(p[1] - h.y) < tol) return h.n;
    return null;
  }

  _skalieren(a, p) {
    const r = a.rahmen, n = a.skalieren;
    // Bezugspunkt ist die gegenüberliegende Seite oder Ecke
    const ax = n.includes('w') ? r.maxX : n.includes('e') ? r.minX : (r.minX + r.maxX) / 2;
    const ay = n.includes('n') ? r.maxY : n.includes('s') ? r.minY : (r.minY + r.maxY) / 2;
    const w = (r.maxX - r.minX) || 1, h = (r.maxY - r.minY) || 1;
    let sx = 1, sy = 1;
    if (n.includes('e')) sx = (p[0] - r.minX) / w;
    if (n.includes('w')) sx = (r.maxX - p[0]) / w;
    if (n.includes('s')) sy = (p[1] - r.minY) / h;
    if (n.includes('n')) sy = (r.maxY - p[1]) / h;
    if (n.length === 2) { const s = Math.max(sx, sy); sx = s; sy = s; } // Ecke: gleiches Verhältnis
    // v68 (Stefan, 20.12.2026): Kantteile und bemaßte Umrisse wachsen auch an den Seitenpunkten als Ganzes, Winkel und Maße bleiben
    else if (this.auswahl.some(el => el.typ === 'verwahrung' || istBauteil(el) || (istUmriss(el) && (el.summe || (el.seiten && Object.keys(el.seiten).length))))) { const s = n === 'e' || n === 'w' ? sx : sy; sx = s; sy = s; }
    sx = Math.max(sx, 0.05); sy = Math.max(sy, 0.05);
    a.orig.forEach((o, i) => {
      const el = this.auswahl[i];
      for (const k of Object.keys(el)) delete el[k];
      Object.assign(el, skaliertes(o, ax, ay, sx, sy));
    });
  }

  // ---------- Blattkopf ----------
  kopfSetzen(werte) {
    this.kopf = { ...this.kopf, ...werte };
    this.hooks.onAenderung?.();
    this.zeichnen();
  }

  /** Art des Blattkopfs: '' = Bauflaschnerei, sonst Schlüssel aus CONFIG.bibliotheken */
  kopfArtSetzen(art) {
    if ((this.kopf.art || '') === (art || '')) return;
    this.kopf = { ...this.kopf, art: art || '' };
    const ka = kopfArt(art);
    if (ka && !ka.bild.complete) ka.bild.addEventListener('load', () => this.zeichnen(), { once: true });
    this.zeichnen();
  }

  _kopfZeichnen(ctx, seite = 0, gesamt = 1, bildschirm = false) {
    const k = this.kopf;
    const ka = kopfArt(k.art);
    ctx.save();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, BLATT_BREITE, KOPF_HOEHE);
    // Logo links
    if (ka) { // Kopf des Sachverständigen: Logo, darunter die Bestellung
      if (ka.bild.complete && ka.bild.naturalWidth) {
        const h = 120, w = h * ka.bild.naturalWidth / ka.bild.naturalHeight;
        ctx.drawImage(ka.bild, 60, 16, w, h);
      }
      ctx.fillStyle = '#303F70'; ctx.font = '24px sans-serif'; ctx.textBaseline = 'top';
      (ka.zeilen || []).forEach((t, i) => ctx.fillText(t, 60, 146 + i * 28));
    } else if (logoBild.complete && logoBild.naturalWidth) {
      const h = 150, w = h * logoBild.naturalWidth / logoBild.naturalHeight;
      ctx.drawImage(logoBild, 60, (KOPF_HOEHE - h) / 2, w, h);
    } else {
      ctx.fillStyle = '#1f3a5f'; ctx.font = 'bold 90px sans-serif'; ctx.textBaseline = 'middle';
      ctx.fillText('ZOLYNSKI', 60, KOPF_HOEHE / 2);
    }
    // Felder rechts, zweispaltig
    const x0 = 1000, spalte = 985, zeile = 72, y0 = 30;
    ctx.textBaseline = 'top';
    KOPF_FELDER.forEach(([key, name], i) => {
      const sp = i < 3 ? 0 : 1, ze = i < 3 ? i : i - 3;
      const x = x0 + sp * spalte, y = y0 + ze * zeile;
      ctx.fillStyle = '#6b7380'; ctx.font = '34px sans-serif';
      ctx.fillText(ka?.felder[key] || name, x, y + 12);
      ctx.fillStyle = '#111111'; ctx.font = '44px sans-serif';
      let t = key === 'material' ? this.materialText() : k[key] || '';
      if (bildschirm && !t && ['kunde', 'baustelle', 'projektNr', 'material'].includes(key)) {
        // nur am Bildschirm: leeres Feld zum Ausfüllen kennzeichnen
        ctx.fillStyle = '#e8f0fb'; ctx.fillRect(x + 235, y - 2, spalte - 265, 60);
        ctx.fillStyle = '#8a96a6'; ctx.font = 'italic 34px sans-serif';
        ctx.fillText('antippen', x + 250, y + 12);
        ctx.fillStyle = '#111111'; ctx.font = '44px sans-serif';
      }
      while (t && ctx.measureText(t).width > spalte - 260) t = t.slice(0, -2) + '…';
      ctx.fillText(t, x + 240, y + 6);
      ctx.strokeStyle = '#c9d1db'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + 235, y + 60); ctx.lineTo(x + spalte - 30, y + 60); ctx.stroke();
    });
    if (gesamt > 1) {
      ctx.fillStyle = '#6b7380'; ctx.font = '32px sans-serif'; ctx.textBaseline = 'bottom';
      ctx.fillText(`Seite ${seite + 1} von ${gesamt}`, 520, KOPF_HOEHE - 16);
    }
    if (bildschirm) {
      // nur am Bildschirm: zeigt, dass der Kopf antippbar ist
      ctx.fillStyle = '#1f6feb'; ctx.font = '56px sans-serif'; ctx.textBaseline = 'top'; ctx.textAlign = 'right';
      ctx.fillText('✎', BLATT_BREITE - 30, 22);
      ctx.textAlign = 'left';
    }
    ctx.strokeStyle = '#1f3a5f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(40, KOPF_HOEHE - 4); ctx.lineTo(BLATT_BREITE - 40, KOPF_HOEHE - 4); ctx.stroke();
    if (seite === 0 && (bildschirm || this.infosText())) this._infoKnopfZeichnen(ctx, !!this.infosText());
    ctx.restore();
  }
  /** Material mit Blechdicke (v78), z. B. "Zink 0,7 mm" */
  materialText() { return [this.kopf.material, this.kopf.blechdicke > 0 ? zahlText(this.kopf.blechdicke) + ' mm' : ''].filter(Boolean).join(' '); }
  /** Infos zur Zeichnung (Freitext hinter dem i-Knopf, nicht in der Zeichnung) */
  infosText() { return (this.kopf.infos || '').trim(); }
  _infoKnopfZeichnen(ctx, voll) {
    const { x, y, r } = INFO_KNOPF;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (voll) { ctx.fillStyle = '#303F70'; ctx.fill(); } else { ctx.strokeStyle = '#9aa6b8'; ctx.lineWidth = 4; ctx.stroke(); }
    ctx.fillStyle = voll ? '#ffffff' : '#9aa6b8';
    ctx.font = `italic bold ${Math.round(r * 1.3)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('i', x, y + r * 0.05);
    ctx.restore();
  }

  // ---------- Auswahl ----------
  _lassoAuswerten(lasso) {
    const lang = pfadLaengeL(lasso) > 30 / this.view.s;
    if (!lang) {
      // Antippen: oberstes Element unter dem Stift
      const p = lasso[0];
      const tol = Math.max(14 / this.view.s, 8);
      const rueck = [...this.elemente].reverse();
      const el = rueck.find(x => !istFlaeche(x) && this._trifft(x, p, tol)) || rueck.find(x => istFlaeche(x) && this._trifft(x, p, tol));
      this.auswahl = el ? [el] : [];
    } else {
      // Rahmen oder Lasso: kurzer, fast gerader Zug = Rechteck aus Anfang und Ende
      const zu = Math.hypot(lasso[lasso.length - 1][0] - lasso[0][0], lasso[lasso.length - 1][1] - lasso[0][1]);
      const poly = zu > 0.5 * pfadLaengeL(lasso) ? rechteckAus(lasso[0], lasso[lasso.length - 1]) : lasso;
      this.auswahl = this.elemente.filter(el => {
        const b = rahmenVon(el, this);
        return imVieleck([(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2], poly);
      });
    }
    this._auswahlMelden();
  }

  auswahlRahmen() {
    if (!this.auswahl.length) return null;
    const r = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    for (const el of this.auswahl) {
      const b = rahmenVon(el, this);
      r.minX = Math.min(r.minX, b.minX); r.minY = Math.min(r.minY, b.minY);
      r.maxX = Math.max(r.maxX, b.maxX); r.maxY = Math.max(r.maxY, b.maxY);
    }
    return r;
  }

  // Bildschirmrechteck der Auswahl (für die Knöpfe der App)
  _auswahlMelden() {
    const r = this.auswahlRahmen();
    if (!r) { this.hooks.onAuswahl?.(null); return; }
    const v = this.view;
    const tipp = this._tippOrt && Date.now() - this._tippOrt.t < 700 ? this._tippOrt : null;
    this.hooks.onAuswahl?.({ tipp, x: r.minX * v.s + v.ox, y: r.minY * v.s + v.oy, w: (r.maxX - r.minX) * v.s, h: (r.maxY - r.minY) * v.s, anzahl: this.auswahl.length, verwahrung: this.auswahl.length === 1 && this.auswahl[0].typ === 'verwahrung', drei: this.auswahl3d(),
      kantteil: this.auswahlKantteil(), konisch: this.auswahlKonisch(), summe: this.auswahlSumme(), tabelle: this.auswahl.length === 1 && !!this.schenkelTabelle(this.auswahl[0]), ansicht: this.auswahlAnsicht(), grundriss: this.auswahlGrundriss(), verbindbar: this.auswahlVerbindbar().length >= 2 });
  }

  auswahlAufheben() {
    if (!this.auswahl.length) return;
    this.auswahl = [];
    this._auswahlMelden();
    this.zeichnen();
  }

  auswahlLoeschen() {
    if (!this.auswahl.length) return;
    this._sichern();
    this.elemente = this.elemente.filter(el => !this.auswahl.includes(el));
    this.auswahl = [];
    this._auswahlMelden();
    this._geaendert();
  }

  auswahlKopieren() {
    if (!this.auswahl.length) return;
    this._sichern();
    const kopien = this.auswahl.map(el => JSON.parse(JSON.stringify(el)));
    // v54: ein kopiertes Blech mit zweiter Ansicht bleibt ein eigenes Paar; eine allein kopierte Ansicht wird ein freies Teil
    const neuKey = new Map();
    for (const k of kopien) if (k.ansichtKey) { const n = ansichtSchluessel(); neuKey.set(k.ansichtKey, n); k.ansichtKey = n; }
    for (const k of kopien) if (k.ansichtVon) { if (neuKey.has(k.ansichtVon)) k.ansichtVon = neuKey.get(k.ansichtVon); else delete k.ansichtVon; }
    // kopierter Grundriss mit seinen Profilen: eigenes Gespann. Allein kopiertes Profil hängt weiter am selben Grundriss.
    const neuG = new Map();
    for (const k of kopien) if (k.grundrissKey) { if (!neuG.has(k.grundrissKey)) neuG.set(k.grundrissKey, ansichtSchluessel()); k.grundrissKey = neuG.get(k.grundrissKey); } // v75: mehrere Linien teilen sich einen Schlüssel
    for (const k of kopien) if (k.laengenVon && neuG.has(k.laengenVon)) k.laengenVon = neuG.get(k.laengenVon);
    // v81: Skizze, Kantteil und seine abweichenden Teile: gemeinsam kopiert ein eigenes Gespann, sonst freie Teile
    const neuId = new Map();
    for (const k of kopien) for (const f of ['gid', 'vid']) if (k[f]) { const n = ansichtSchluessel(); neuId.set(k[f], n); k[f] = n; }
    for (const k of kopien) if (k.varianteVon) {
      if (neuId.has(k.varianteVon)) k.varianteVon = neuId.get(k.varianteVon); else delete k.varianteVon;
      if (k.abw) { if (k.varianteVon && neuId.has(k.abw.q)) k.abw = { ...k.abw, q: neuId.get(k.abw.q) }; else delete k.abw; }
    }
    for (const k of kopien) verschieben(k, 60, 60);
    this.elemente.push(...kopien);
    this.auswahl = kopien;
    this._auswahlMelden();
    this._geaendert();
  }

  auswahlStilSetzen() {
    if (!this.auswahl.length) return;
    this._sichern();
    for (const el of this.auswahl) {
      el.farbe = this.farbe;
      if (el.typ === 'text') el.groesse = TEXTGROESSEN[this.staerke];
      else el.breite = STAERKEN[this.staerke];
    }
    this._auswahlMelden();
    this._geaendert();
  }

  _fingerAnzahl() {
    let n = 0;
    for (const z of this.zeiger.values()) if (z.typ === 'touch') n++;
    return n;
  }

  _gestenZeiger() {
    const out = [];
    for (const [id, z] of this.zeiger) if (!this.aktuell || this.aktuell.id !== id) out.push(z);
    return out;
  }

  _gesteStarten() {
    const pts = this._gestenZeiger();
    const r = this.canvas.getBoundingClientRect();
    if (pts.length >= 2) {
      const [a, b] = pts;
      this.geste = { mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, zwei: true };
    } else if (pts.length === 1) {
      this.geste = { mx: pts[0].x - r.left, my: pts[0].y - r.top, zwei: false };
    }
  }

  _gesteBewegen() {
    const g = this.geste;
    const pts = this._gestenZeiger();
    const r = this.canvas.getBoundingClientRect();
    if (g.zwei && pts.length >= 2) {
      const [a, b] = pts;
      const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      this.view.ox += mx - g.mx; this.view.oy += my - g.my;
      this._zoomUm(mx, my, d / g.d);
      g.mx = mx; g.my = my; g.d = d;
    } else if (pts.length >= 1) {
      const mx = pts[0].x - r.left, my = pts[0].y - r.top;
      this.view.ox += mx - g.mx; this.view.oy += my - g.my;
      g.mx = mx; g.my = my;
      this.zeichnen();
    }
  }

  // ---------- Elemente ----------
  // Stand für Zurück/Vor: je Element ein Text. Freihandstriche machen die Masse aus und ändern
  // sich selten, ihr Text wird deshalb gemerkt und von allen Ständen geteilt (schnell, wenig Speicher).
  _stand() {
    return this.elemente.map((el) => {
      if (el.typ !== 'strich') return JSON.stringify(el);
      const p = el.punkte, n = p.length;
      const sig = n + ':' + p[0][0] + ',' + p[0][1] + ':' + p[n >> 1][0] + ',' + p[n >> 1][1] + ':' + p[n - 1][0] + ',' + p[n - 1][1]
        + '|' + JSON.stringify(el, (k, v) => (v === p ? undefined : v)); // v81: alle Angaben außer den Punkten
      let c = this._textCache.get(el);
      if (!c || c.sig !== sig) { c = { sig, text: JSON.stringify(el) }; this._textCache.set(el, c); }
      return c.text;
    });
  }
  _standLaden(stand) { this.elemente = stand.map(t => JSON.parse(t)); }
  _sichern() {
    this.verlauf.push(this._stand());
    if (this.verlauf.length > 200) this.verlauf.shift();
    this.zukunft = [];
  }

  _geaendert() {
    this._grundrissLaengen();
    this.hooks.onAenderung?.();
    this.hooks.onZustand?.();
    this.zeichnen();
  }

  // ---------- Seiten ----------
  // Rahmen eines Elements; für Freihandstriche gemerkt (sie ändern sich nur beim Verschieben/Drehen)
  _rahmen(el) {
    if (el.typ !== 'strich') return rahmenVon(el, this);
    const p = el.punkte, n = p.length;
    const sig = n + ':' + p[0][0] + ',' + p[0][1] + ':' + p[n >> 1][0] + ',' + p[n >> 1][1] + ':' + p[n - 1][0] + ',' + p[n - 1][1];
    let c = this._rahmenCache.get(el);
    if (!c || c.sig !== sig) { c = { sig, r: rahmenVon(el, this) }; this._rahmenCache.set(el, c); }
    return c.r;
  }
  benutzteSeiten() {
    let maxY = 0;
    for (const el of this.elemente) maxY = Math.max(maxY, this._rahmen(el).maxY);
    return Math.max(1, Math.floor(Math.max(0, maxY - 1) / SEITE) + 1);
  }
  anzeigeSeiten() { return this.benutzteSeiten() + 1; } // immer eine leere Seite zum Weiterzeichnen

  // ---------- Bilder ----------
  bildEinfuegen(url, breite, hoehe) {
    const id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    this.bilder[id] = url;
    const f = Math.min(1600 / breite, 1000 / hoehe);
    this.einfuegen([{ typ: 'bild', bild: id, cx: 0, cy: 0, w: breite * f, h: hoehe * f, winkel: 0 }]);
  }
  /**
   * v67: Bilder (Foto, Seiten eines PDFs) als Hintergrund auf die Blätter legen, eines je Blatt, unter allem anderen.
   * @param {Array<{url:string, w:number, h:number}>} bilder
   */
  hintergrundSetzen(bilder) {
    if (!bilder.length) return;
    this._sichern();
    const maxW = BLATT_BREITE - 120, maxH = BLATT_HOEHE - KOPF_HOEHE - 120;
    const neu = bilder.map((b, k) => {
      const id = 'b' + Date.now().toString(36) + k + Math.random().toString(36).slice(2, 6);
      this.bilder[id] = b.url;
      const f = Math.min(maxW / b.w, maxH / b.h);
      return { typ: 'bild', bild: id, cx: BLATT_BREITE / 2, cy: k * SEITE + KOPF_HOEHE + (BLATT_HOEHE - KOPF_HOEHE) / 2, w: b.w * f, h: b.h * f, winkel: 0, ...(b.papier > 0 ? { papier: b.papier } : {}) };
    });
    this.elemente.unshift(...neu);
    this._geaendert();
    this.einpassen();
    this.zeichnen();
  }
  /**
   * v77: Verwahrung (Kaminkeil) aus ihren Maßen aufs Blatt. Neu: groß in die Mitte des ersten leeren Blatts.
   * Vorhanden (alt): gleicher Platz und gleicher Maßstab, neue Maße. Ein Zurück-Schritt.
   */
  verwahrungSetzen(werte, alt = null, art = 'kaminkeil', teile = null) {
    const el = { typ: 'verwahrung', art: alt?.art || art, werte: JSON.parse(JSON.stringify(werte)), winkel: 0 };
    const gr = (e) => { const r = verwahrungVon(e).rahmen; return [r.maxX - r.minX, r.maxY - r.minY]; };
    const [b, h] = gr(el);
    this._sichern();
    const ziel = alt && this.elemente.includes(alt) ? alt : null;
    if (ziel) {
      let f = ziel.w / gr(ziel)[0];
      if (['einteilung', 'attika', 'ziegelkamin'].includes(ziel.art)) f = Math.min((BLATT_BREITE - 160) / b, (BLATT_HOEHE - KOPF_HOEHE - 160) / h); // v80: neue Dachgröße passt wieder aufs Blatt
      Object.assign(ziel, { werte: el.werte, w: b * f, h: h * f });
    } else {
      const platz = BLATT_HOEHE - KOPF_HOEHE, f = Math.min((BLATT_BREITE - 160) / b, (platz - 160) / h);
      let nr = 0;
      while (this.elemente.some(x => { const r = this._rahmen(x); return r.maxY > nr * SEITE && r.minY < nr * SEITE + BLATT_HOEHE; })) nr++;
      Object.assign(el, { cx: BLATT_BREITE / 2, cy: nr * SEITE + KOPF_HOEHE + platz / 2 - 20, w: b * f, h: h * f });
      this.elemente.push(el);
      const v = this.view, r = this.canvas.getBoundingClientRect();
      v.ox = r.width / 2 - el.cx * v.s; v.oy = r.height / 2 - el.cy * v.s;
    }
    if (teile) this._kantteileZu(ziel || el, teile);
    this.auswahl = [ziel || el];
    this._geaendert();
    this._auswahlMelden();
    return ziel || el;
  }
  /** v83: Kantteile einer Vorlage auf die nächste freie Seite, damit sie in der Kantliste stehen. Beim Ändern werden sie ersetzt und bleiben an ihrem Platz. */
  _kantteileZu(el, teile) {
    el.teileKey ||= 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const mitte = (r) => [(r.minX + r.maxX) / 2, (r.minY + r.maxY) / 2], alt = new Map(this.elemente.filter(x => x.teilVon === el.teileKey).map(x => [x.teilRolle, x]));
    const orte = new Map([...alt].map(([k, x]) => [k, mitte(this._rahmen(x))]));
    this.elemente = this.elemente.filter(x => x.teilVon !== el.teileKey);
    let nr = 0;
    while (this.elemente.some(x => { const r = this._rahmen(x); return r.maxY > nr * SEITE && r.minY < nr * SEITE + BLATT_HOEHE; })) nr++;
    // v86: bei ungleichen Wänden stehen mehrere Profile links und die Leisten rechts, was nicht passt, kommt auf die nächste Seite
    const viele = teile.some(t => t.rolle.includes('-')), klein = !teile.some(t => t.art); // klein: nur kleine Profile (Fassade), beide Spalten nutzen
    const platz = (t) => { // erster Platz, an dem nichts steht, auch auf den folgenden Seiten
      for (let k = 0; ; k++) {
        const [x0, x1, x, y, hoch] = t.art ? [0, 0.56, 0.28, (nr + (k >> 1)) * SEITE + KOPF_HOEHE + 330 + (k % 2) * 820, 300] : klein && !(k & 1) ? [0, 0.5, 0.25, (nr + (k >> 3)) * SEITE + KOPF_HOEHE + 270 + ((k >> 1) % 4) * 400, 195] : klein ? [0.5, 1, 0.75, (nr + (k >> 3)) * SEITE + KOPF_HOEHE + 270 + ((k >> 1) % 4) * 400, 195] : [0.56, 1, 0.78, (nr + (k >> 2)) * SEITE + KOPF_HOEHE + 230 + (k % 4) * 400, 195];
        if (!this.elemente.some(e => { const r = this._rahmen(e); return r.maxX > x0 * BLATT_BREITE && r.minX < x1 * BLATT_BREITE && r.maxY > y - hoch && r.minY < y + hoch; })) return [BLATT_BREITE * x, y];
      }
    };
    const folge = teile.map(t => t.rolle), vorher = this.elemente.length;
    if (viele) teile = [...teile.filter(t => orte.has(t.rolle)), ...teile.filter(t => !orte.has(t.rolle))]; // wer schon einen Platz hat, behält ihn
    teile.forEach((t, i) => {
      // v87: 1 cm Blech = 3,5 mm auf dem Blatt, höchstens so groß wie der Platz auf der Seite
      const bauen = (f) => t.schenkel.map(([l, biege, umschlag], k) => ({ laenge: l * f, umschlag: !!umschlag, ohne: false, seite: biege < 0 ? -1 : 1, ...(k ? { winkel: umschlag ? 0 : 180 - Math.abs(biege) } : { richtung: t.richtung }) })), r1 = rahmenVon({ typ: 'linienzug', punkte: schenkelZuZug([0, 0], bauen(1)).punkte, ohneMass: [] }, this);
      const schenkel = bauen(Math.min(VORLAGE_JE_CM / 10, (viele ? 1200 : i ? 1000 : 1500) / (r1.maxX - r1.minX || 1), (viele ? 380 : i ? 300 : 1100) / (r1.maxY - r1.minY || 1))), seg = schenkelSegmente(schenkel), z = schenkelZuZug([0, 0], schenkel);
      const neu = { typ: 'linienzug', punkte: z.punkte, ohneMass: z.ohneMass, masse: Object.fromEntries(t.schenkel.map(([l], k) => [seg[k], Math.round(l) / 10])), farbe: this.farbe, breite: STAERKEN[this.staerke], name: t.name, teilVon: el.teileKey, teilRolle: t.rolle };
      if (t.abschnitte.length > 1) neu.abschnitte = t.abschnitte; else { const a = t.abschnitte[0]; neu.laenge = a.laenge; if (a.stueck > 1) neu.stueck = a.stueck; if (a.lage) neu.lage = a.lage; }
      this._umschlagSpalt(neu);
      const m = mitte(rahmenVon(neu, this)), ziel = orte.get(t.rolle) || (viele ? platz(t) : i ? [BLATT_BREITE * 0.78, nr * SEITE + KOPF_HOEHE + 330 + (i - 1) * 420] : [BLATT_BREITE * 0.3, nr * SEITE + KOPF_HOEHE + 700]);
      verschieben(neu, ziel[0] - m[0], ziel[1] - m[1]);
      this.elemente.push(neu);
    });
    this.elemente.push(...this.elemente.splice(vorher).sort((a, b) => folge.indexOf(a.teilRolle) - folge.indexOf(b.teilRolle))); // Reihenfolge der Kantliste bleibt
  }
  /** v80: Seiten, die eine Einteilung im PDF hinten anhängt (Scharenliste, Haftenplan) */
  _einteilungSeiten() {
    return this.verwahrungen().filter(el => ['einteilung', 'attika', 'ziegelkamin'].includes(el.art)).flatMap(el => { try { const d = verwahrungVon(el); return el.art === 'ziegelkamin' ? ziegelkaminSeiten(d) : el.art === 'attika' ? attikaSeiten(d, verwahrungZeichnen) : einteilungSeiten(d); } catch { return []; } });
  }
  verwahrungen() { return this.elemente.filter(el => el.typ === 'verwahrung'); }

  /** Wartet, bis alle eingefügten Bilder geladen sind (vor dem Export) */
  async bilderBereit() {
    const ids = new Set(this.elemente.filter(e => e.typ === 'bild').map(e => e.bild));
    await Promise.all([...ids].map(id => {
      const img = this._bild(id);
      if (!img) return null;
      return img.decode ? img.decode().catch(() => {}) : null;
    }));
  }
  _bild(id) {
    let img = this._bildCache.get(id);
    if (!img && this.bilder[id]) {
      img = new Image();
      img.onload = () => this.zeichnen();
      img.src = this.bilder[id];
      this._bildCache.set(id, img);
    }
    return img;
  }

  // ---------- Maße und Zuschnitt ----------
  // Abstand von p zu Schenkel i (beim Bogen zum Bogen)
  _schenkelAbstand(el, i, p) {
    const s = schenkelStrecke(el, i);
    const pts = s.bogen ? zugDicht([s.a, s.m, s.b], [1]) : [s.a, s.b];
    let d = Infinity;
    for (let k = 1; k < pts.length; k++) d = Math.min(d, abstandPunktStrecke(p, pts[k - 1], pts[k]));
    return d;
  }
  /**
   * v76 (Stefan, 23.12.2026): Steht eine geschriebene Zahl (rahmen, Ziffernhöhe hoehe) direkt neben Schenkel i? Höchstens
   * 1,2 Ziffernhöhen Abstand vom Rand der Zahl zum Schenkel, und die Mitte der Zahl liegt nicht über sein Ende hinaus.
   */
  _stehtNeben(el, i, { rahmen: r, hoehe }) {
    const s = schenkelStrecke(el, i);
    if (!s?.a || !s?.b) return false;
    const pts = s.bogen ? zugDicht([s.a, s.m, s.b], [1]) : [s.a, s.b];
    let abstand = Infinity;
    for (let k = 1; k < pts.length; k++) abstand = Math.min(abstand, abstandRahmenStrecke(r, pts[k - 1], pts[k]));
    if (abstand > NEBEN_HOEHEN * hoehe) return false;
    if (s.bogen) return true;
    const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
    const t = ((r.minX + r.maxX) / 2 - s.a[0]) * ux + ((r.minY + r.maxY) / 2 - s.a[1]) * uy;
    // sehr kurze Schenkel sind schmaler als die Zahl: ein Stück der Zahl darf überstehen
    const ueber = Math.max(20, 0.3 * (Math.abs(ux) * (r.maxX - r.minX) + Math.abs(uy) * (r.maxY - r.minY)));
    return t >= -ueber && t <= l + ueber;
  }
  _tippWeg(punkte) {
    let w = 0;
    for (const q of punkte) w = Math.max(w, Math.hypot(q[0] - punkte[0][0], q[1] - punkte[0][1]));
    return w;
  }
  // Schenkel unter p: der nächstliegende innerhalb der Tipp-Toleranz (oberstes Bauteil zuerst)
  _schenkelBei(p) {
    const tol = Math.max(20 / this.view.s, 10);
    for (let k = this.elemente.length - 1; k >= 0; k--) {
      const el = this.elemente[k];
      if (!istBauteil(el)) continue;
      let best = null;
      for (const i of schenkelListe(el)) {
        const d = this._schenkelAbstand(el, i, p);
        if (d < tol + el.breite / 2 && (!best || d < best.d)) best = { el, i, d };
      }
      if (best) return best;
    }
    return null;
  }
  // Schenkel, zu dem eine daneben geschriebene Zahl gehört: der nächstliegende. Bei fast gleichem
  // Abstand (kleine Profile, Umschlag) entscheidet die Nähe zur Schenkelmitte; ein schon bemaßter
  // Schenkel verliert nur bei annähernd gleicher Lage gegen einen freien.
  // v76: neben = { rahmen, hoehe } der geschriebenen Zahl: es zählen nur Schenkel, neben denen sie direkt steht (_stehtNeben)
  schenkelNahe(p, maxAbstand, neben = null) {
    let best = null;
    for (const el of this.elemente) {
      if (!istBauteil(el)) continue;
      for (const i of schenkelListe(el)) {
        const d = this._schenkelAbstand(el, i, p);
        if (neben ? !this._stehtNeben(el, i, neben) : d >= maxAbstand) continue;
        const st = schenkelStrecke(el, i);
        const dm = st?.m ? Math.hypot(p[0] - st.m[0], p[1] - st.m[1]) : d;
        const wertung = (d + 0.5 * dm) * (el.masse?.[i] != null ? 1.15 : 1);
        if (!best || wertung < best.wertung) best = { el, i, d, wertung };
      }
    }
    return best;
  }
  // nächstes Bauteil zu p (für die geschriebene Länge)
  bauteilNahe(p, maxAbstand) {
    return this.schenkelNahe(p, maxAbstand)?.el || null;
  }

  // Schenkel hervorheben (nur am Bildschirm): dauerhaft, solange das Maßfenster offen ist, oder kurz als Blinken
  schenkelMarkieren(el, i, ms = 0) {
    clearTimeout(this._markTimer);
    this._mark = el ? { el, i } : null;
    if (el && ms) this._markTimer = setTimeout(() => { this._mark = null; this.zeichnen(); }, ms);
    this.zeichnen();
  }
  // Gewählter Schenkel: leuchtet, bis eine Zahl für ihn erkannt ist oder ein anderer gewählt wird
  schenkelWaehlen(el, i) {
    this._wahl = el ? { el, i } : null;
    if (el) this._lWahl = null;
    this.schenkelMarkieren(el || null, i);
  }
  // Für die Länge gewähltes Teil (Tipp auf "Pos. n  Z = …"): die nächste geschriebene Zahl wird seine Länge in Metern
  laengeWaehlen(el) {
    this._lWahl = el || null;
    if (el && this._wahl) { this._wahl = null; this._mark = null; }
    this.zeichnen();
  }
  laengeGewaehlt() {
    return this._lWahl && this.elemente.includes(this._lWahl) ? this._lWahl : null;
  }
  gewaehlterSchenkel() {
    const w = this._wahl;
    return w && this.elemente.includes(w.el) && schenkelListe(w.el).includes(w.i) ? w : null;
  }
  _markZeichnen(ctx) {
    const m = this._mark;
    if (!m || !this.elemente.includes(m.el)) return;
    const s = schenkelStrecke(m.el, m.i);
    if (!s?.a || !s?.b) return;
    const pts = s.bogen ? zugDicht([s.a, s.m, s.b], [1]) : [s.a, s.b];
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,145,0,0.55)';
    ctx.lineWidth = m.el.breite + Math.max(14, 14 / this.view.s);
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (const q of pts.slice(1)) ctx.lineTo(q[0], q[1]);
    ctx.stroke();
    ctx.strokeStyle = '#ff6d00';
    ctx.lineWidth = m.el.breite;
    ctx.stroke();
    ctx.restore();
  }
  // Lage eines Schenkels auf dem Bildschirm (für die Platzierung des Maßfensters)
  schenkelAmBildschirm(el, i) {
    const s = schenkelStrecke(el, i);
    if (!s?.m) return null;
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + s.m[0] * this.view.s + this.view.ox, y: r.top + s.m[1] * this.view.s + this.view.oy };
  }
  schenkelVon(el) { return schenkelListe(el); }

  /** Angaben eines Kantteils für die Kantliste: {name, stueck, laenge (m)} */
  bauteilAngabeSetzen(el, angabe) {
    this._sichern();
    if ('laenge' in angabe) { delete el.abschnitte; if (!('zugabe' in angabe)) delete el.zugabe; } // eine einzelne Länge ersetzt die Abschnitte, die Zugabe gehört zur Länge
    for (const [k, v] of Object.entries(angabe)) {
      if (v == null || v === '') delete el[k]; else el[k] = v;
    }
    this._geaendert();
  }

  /** Abschnitte eines Kantteils setzen: [{stueck, laenge}]; einer wird zu laenge/stueck, keiner entfernt die Länge */
  abschnitteSetzen(el, liste) {
    const l = (liste || []).filter(a => a && a.laenge > 0).map(a => ({ stueck: a.stueck > 0 ? Math.round(a.stueck) : 1, laenge: Math.round(a.laenge * 1000) / 1000, ...(a.zugabe > 0 ? { zugabe: Math.round(a.zugabe * 100) / 100 } : {}), ...(a.lage && String(a.lage).trim() ? { lage: String(a.lage).trim().slice(0, 40) } : {}) }));
    this._sichern();
    delete el.abschnitte; delete el.zugabe; delete el.lage;
    if (!l.length) { delete el.laenge; }
    else if (l.length === 1) { el.laenge = l[0].laenge; if (l[0].stueck > 1) el.stueck = l[0].stueck; else delete el.stueck; if (l[0].zugabe) el.zugabe = l[0].zugabe; if (l[0].lage) el.lage = l[0].lage; }
    else { el.abschnitte = l; delete el.laenge; delete el.stueck; }
    this._geaendert();
  }
  abschnitte(el) { return abschnitteVon(el); }
  kantliste() { return kantliste(this.elemente); }
  /** Biegewinkel eines Kantteils als Text (z. B. ['55°', '135°']), wie sie am Blatt in den Scheiben stehen */
  biegewinkelListe(el) { return [...bauteilBiegungen(el).map(b => biegewinkelText(b.grad)), ...bauteilBiegungen(el, true).filter(b => b.plan).map(() => 'Umschlag zugedrückt')]; }

  /**
   * v78: Hinweise der Kantprüfung je Zeile der Kantliste: Map(el -> [Text]). Nur Teile, an denen etwas auffällt.
   * Geteilte Bleche zählen mit ihren einzelnen Stücken.
   */
  kantPruefung() {
    const liste = this.kantliste(), map = new Map();
    if (!liste.length) return map;
    const { stk } = this._verschnittAnsatz();
    const winkelVon = (el) => bauteilBiegungen(el).map(b => b.grad);
    const schenkelVon = (el, werte) => {
      const f = bauteilForm(el), um = new Set();
      for (const b of bauteilBiegungen(el, true)) if (b.umschlag) { um.add(b.i - 1); um.add(b.i + 1); }
      return schenkelListe(el).map((i, n) => (um.has(i) || f.rund?.includes(i + 1) ? null : werte[n])).filter(w => w > 0);
    };
    for (const k of liste) {
      const geteilt = stk.zeilen.filter(z => z.pos === k.pos).flatMap(z => z.stuecke);
      const laengen = geteilt.length ? geteilt : (k.abschnitte || (k.laenge > 0 ? [k] : [])).map(laengeGesamt);
      const h = kantHinweise({
        laengen, z: k.z,
        winkel: [...winkelVon(k.el), ...(k.ansicht ? winkelVon(k.ansicht.el) : [])],
        schenkel: [...schenkelVon(k.el, k.schenkel), ...(k.ansicht ? schenkelVon(k.ansicht.el, k.ansicht.schenkel) : [])],
      });
      if (h.length) map.set(k.el, h);
    }
    return map;
  }
  dickeHinweis() { return dickeHinweis(this.kopf.material, this.kopf.blechdicke); }

  /**
   * Kleine Abbildung eines Kantteils mit den Maßen an den Schenkeln, eingepasst in das Feld
   * (x, y, w, h). Für die Kantliste im PDF (Canvas- oder PDF-Kontext) und im Fenster.
   */
  skizzeZeichnen(ctx, el, x, y, w, h, schrift = 30) {
    const f = bauteilForm(el);
    const pts = f.rund?.length ? zugDicht(f.punkte, f.rund) : f.punkte;
    if (!pts || pts.length < 2) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const q of pts) { minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]); minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]); }
    const rand = schrift * 1.9; // Platz für die Maße rundherum
    const k = Math.min((w - 2 * rand) / Math.max(1, maxX - minX), (h - 2 * rand) / Math.max(1, maxY - minY));
    const ox = x + w / 2 - (minX + maxX) / 2 * k, oy = y + h / 2 - (minY + maxY) / 2 * k;
    const T = (q) => [ox + q[0] * k, oy + q[1] * k];
    ctx.save();
    ctx.strokeStyle = '#111111'; ctx.lineWidth = Math.max(2, schrift / 8); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((q, i) => { const t = T(q); if (i) ctx.lineTo(t[0], t[1]); else ctx.moveTo(t[0], t[1]); });
    ctx.stroke();
    // Maße: neben der Schenkelmitte, nach außen (weg von der Mitte des Teils) versetzt
    const z = zuschnitt(el, this.elemente);
    const mitte = [x + w / 2, y + h / 2];
    ctx.fillStyle = '#1f3a5f'; ctx.font = `${schrift}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // v65: Maße dürfen sich nicht überdecken (Umschlag neben seinem Schenkel, kurze Endschenkel).
    // Lange Schenkel zuerst an ihren besten Platz, kurze weichen aus: weiter außen, am freien Ende, sonst innen.
    // v81: gleiche Regeln wie auf dem Blatt (beschriftung.js)
    const liste = schenkelListe(el), gesetzt = [], linie = pts.map(T), rund = !!f.rund?.length;
    const ausserhalb = [[x - 1e4, x, y - 1e4, y + 1e4], [x + w, x + 1e4, y - 1e4, y + 1e4], [x - 1e4, x + 1e4, y - 1e4, y], [x - 1e4, x + 1e4, y + h, y + 1e4]].map(([minX, maxX, minY, maxY]) => ({ minX, maxX, minY, maxY })); // die Zahlen bleiben im Feld
    const reihe = liste.filter(i => z.werte[i] != null).map(i => ({ i, st: schenkelStrecke(el, i) })).filter(q => q.st?.a && q.st?.b)
      .map(q => ({ ...q, lang: Math.hypot(q.st.b[0] - q.st.a[0], q.st.b[1] - q.st.a[1]) })).sort((p, q) => q.lang - p.lang);
    const dicke = ctx.lineWidth;
    for (const { i, st } of reihe) {
      const a = T(st.a), b = T(st.b), m = T(st.m);
      let nx = -(b[1] - a[1]), ny = b[0] - a[0];
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      if ((m[0] - mitte[0]) * nx + (m[1] - mitte[1]) * ny < 0) { nx = -nx; ny = -ny; }
      const text = zahlText(z.werte[i]), kurz = l < schrift * 2.4;
      const ende = !kurz || liste.length < 2 ? null : i === liste[0] ? [a, b] : (i === liste[liste.length - 1] ? [b, a] : null);
      const p = zahlPlatz({ a, b, m }, {
        hw: ctx.measureText(text).width / 2, hh: schrift * 0.42, gr: schrift, ab: dicke / 2 + schrift * 0.2, rand: dicke / 2 + schrift * 0.06,
        aussen: [nx, ny], frei: ende?.[0] || null, fest: ende?.[1] || null, kurz, hand: null, innenKostet: schrift * 0.5,
        linien: linie.slice(1).map((q, j) => ({ a: linie[j], b: q, j, eigen: !rund && !f.ohneMass?.includes(j) })).filter(q => rund || q.j !== i),
        belegt: [...gesetzt, ...ausserhalb],
      });
      if (p.strich) {
        const [v, n] = hinweisLinie({ m }, p, schrift * 0.08);
        ctx.save(); ctx.strokeStyle = '#8a919c'; ctx.lineWidth = Math.max(1, schrift / 16);
        ctx.beginPath(); ctx.moveTo(v[0], v[1]); ctx.lineTo(n[0], n[1]); ctx.stroke(); ctx.restore();
      }
      gesetzt.push(p);
      ctx.fillText(text, p.mx, p.my);
    }
    ctx.restore();
  }
  /** Skizze als kleines Bild (Canvas) für das Kantliste-Fenster */
  skizzeBild(el, breite = 190, hoehe = 130) { // v65: größer (vorher 116 x 92)
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const c = document.createElement('canvas');
    c.width = breite * dpr; c.height = hoehe * dpr;
    c.style.width = breite + 'px'; c.style.height = hoehe + 'px';
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    this.skizzeZeichnen(ctx, el, 0, 0, breite, hoehe, 13);
    return c;
  }
  // ---------- v75 (Stefan, 22.12.2026): Bleche teilen, Bandbreiten, Verschnitt ----------
  /** Einstellung der Zeichnung, sonst die des Tablets */
  zuschnittEinstellung() { return einstellung(this.kopf.zuschnitt || this.zuschnittVorgabe); }
  _verschnittAnsatz() {
    const e = this.zuschnittEinstellung(), liste = this.kantliste();
    const abschnitte = (k) => (k.abschnitte
      ? k.abschnitte.map(a => ({ stueck: a.stueck, laenge: laengeGesamt(a) }))
      : [{ stueck: k.stueck, laenge: k.laenge == null ? 0 : laengeGesamt(k) }]);
    const stk = stuecke(liste, abschnitte, e);
    return { e, stk, sig: JSON.stringify([e, stk]), rechnung: () => rechnen(liste, abschnitte, e) };
  }
  _verschnittMerken({ e, sig }, r) { return (this._verschnitt = { sig, e, ...r, ...bericht(r, e) }); }
  /** Fertiges Ergebnis { e, stk, erg, kopf, fuss }, rechnet wenn nötig sofort zu Ende */
  verschnitt() {
    const a = this._verschnittAnsatz();
    return this._verschnitt?.sig === a.sig ? this._verschnitt : this._verschnittMerken(a, sofort(a.rechnung()));
  }
  /** Ohne Wartezeit: das fertige Ergebnis oder { e, stk, offen: true } mit der einfachen Teilung */
  verschnittStand() {
    const a = this._verschnittAnsatz();
    return this._verschnitt?.sig === a.sig ? this._verschnitt : { e: a.e, stk: a.stk, offen: true };
  }
  /** In kleinen Schritten rechnen, damit das Fenster bedienbar bleibt; true, wenn fertig und noch aktuell */
  async verschnittRechnen() {
    const lauf = (this._verschnittLauf = {});
    const a = this._verschnittAnsatz();
    if (this._verschnitt?.sig === a.sig) return true;
    const g = a.rechnung();
    for (;;) {
      const bis = performance.now() + 25;
      while (performance.now() < bis) {
        const r = g.next();
        if (r.done) { this._verschnittMerken(a, r.value); return true; }
      }
      await new Promise(ok => setTimeout(ok));
      if (this._verschnittLauf !== lauf) return false; // inzwischen geändert, eine neuere Rechnung läuft
    }
  }
  /** Zuschnitt auf Blätter verteilt: [[{ art, text, y } | { tafel, nr, x, y, s }]] */
  _zuschnittBlaetter() {
    if (!this.kantliste().length) return [];
    const v = this.verschnitt();
    if (!v.kopf.length) return [];
    if (v.blaetter) return v.blaetter;
    const ctx = (this._messCtx ||= document.createElement('canvas').getContext('2d'));
    const links = 90, breite = BLATT_BREITE - 180, oben = KOPF_HOEHE + 60, unten = BLATT_HOEHE - 90;
    const blaetter = [[]];
    let y = oben + 90;
    const platz = (h) => { if (y + h > unten) { blaetter.push([]); y = oben + 90; } };
    const zeilen = (liste) => {
      for (const z of liste) { // am Wort umbrechen
        ctx.font = ZUSCHNITT_SCHRIFT[z.art];
        let t = '';
        const raus = () => { platz(ZUSCHNITT_ZEILE); blaetter.at(-1).push({ art: z.art, text: t, y }); y += ZUSCHNITT_ZEILE; };
        for (const w of z.text.split(' ')) {
          const neu = t ? t + ' ' + w : w;
          if (t && ctx.measureText(neu).width > breite) { raus(); t = w; } else t = neu;
        }
        raus();
      }
    };
    zeilen(v.kopf);
    y += 24;
    // alle Tafeln im gleichen Maßstab, zwei 4 m lange passen nebeneinander; bei langen Tafeln eine je Reihe
    const tafeln = v.erg.empfehlung?.tafeln || [];
    const lang = Math.max(3, ...tafeln.map(t => t.laenge)), s = lang <= 6 ? (breite - 60) / 2 / lang : breite / lang;
    let reihe = [], rx = 0;
    const reiheRaus = () => {
      if (!reihe.length) return;
      const h = 64 + Math.max(...reihe.map(r => tafelGroesse(r.tafel, s).h)) + 36;
      platz(h);
      for (const r of reihe) blaetter.at(-1).push({ ...r, y });
      y += h; reihe = []; rx = 0;
    };
    tafeln.forEach((tafel, i) => {
      ctx.font = '34px sans-serif';
      const w = Math.max(tafelGroesse(tafel, s).w, 74 + ctx.measureText(tafelTitel(tafel)).width);
      if (reihe.length && rx + w > breite + 1) reiheRaus();
      reihe.push({ tafel, nr: i + 1, x: links + rx, s });
      rx += w + 60;
    });
    reiheRaus();
    platz(v.fuss.length * ZUSCHNITT_ZEILE); // der Schluss bleibt zusammen
    zeilen(v.fuss);
    return (v.blaetter = blaetter);
  }
  _zuschnittBlattZeichnen(ctx, blatt) {
    ctx.save();
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    ctx.fillStyle = '#1f3a5f'; ctx.font = 'bold 64px sans-serif';
    ctx.fillText('Blechzuschnitt', 90, KOPF_HOEHE + 60);
    ctx.fillStyle = '#6b7380'; ctx.font = '34px sans-serif'; ctx.textAlign = 'right';
    ctx.fillText('Zuschnitt in cm × Länge in m, schraffiert = Rest', BLATT_BREITE - 90, KOPF_HOEHE + 86);
    for (const z of blatt) {
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      if (z.tafel) {
        ctx.fillStyle = '#1f3a5f'; ctx.font = 'bold 44px sans-serif'; ctx.fillText(String(z.nr), z.x, z.y);
        ctx.fillStyle = '#111111'; ctx.font = '34px sans-serif'; ctx.fillText(tafelTitel(z.tafel), z.x + 74, z.y + 9);
        tafelZeichnen(ctx, z.tafel, z.x, z.y + 58, z.s, 34);
      } else {
        ctx.font = ZUSCHNITT_SCHRIFT[z.art];
        ctx.fillStyle = z.art === 'gut' ? '#1b7a3a' : z.art === 'klein' ? '#555b66' : '#111111';
        ctx.fillText(z.text, 90, z.y);
      }
    }
    ctx.restore();
  }

  // Erst die Tabelle, danach der Blechzuschnitt auf eigenen Blättern
  kantlisteSeiten() { return Math.ceil(this.kantliste().length / KANTLISTE_ZEILEN) + this._zuschnittBlaetter().length; }

  // Eine Seite der Kantliste (Tabelle) zeichnen; nr ab 0
  _kantlisteZeichnen(ctx, nr) {
    const liste = this.kantliste();
    const tabellen = Math.ceil(liste.length / KANTLISTE_ZEILEN);
    if (nr >= tabellen) { const b = this._zuschnittBlaetter()[nr - tabellen]; if (b) this._zuschnittBlattZeichnen(ctx, b); return; }
    const zeilen = liste.slice(nr * KANTLISTE_ZEILEN, (nr + 1) * KANTLISTE_ZEILEN);
    const X = { pos: 90, skizze: 190, name: 560, schenkel: 1010, z: 1960, stueck: 2190, laenge: 2470, flaeche: 2880 };
    let y = KOPF_HOEHE + 60;
    ctx.save();
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    ctx.fillStyle = '#1f3a5f'; ctx.font = 'bold 64px sans-serif';
    ctx.fillText('Kantliste', X.pos, y);
    if (this.materialText()) { ctx.fillStyle = '#111111'; ctx.font = '44px sans-serif'; ctx.fillText('Material: ' + this.materialText(), 520, y + 16); }
    y += 120;
    const kopfzeile = (t, x, rechts) => { ctx.textAlign = rechts ? 'right' : 'left'; ctx.fillText(t, x, y); };
    ctx.fillStyle = '#6b7380'; ctx.font = 'bold 36px sans-serif';
    kopfzeile('Pos.', X.pos); kopfzeile('Skizze', X.skizze); kopfzeile('Bezeichnung', X.name); kopfzeile('Schenkel in cm', X.schenkel);
    kopfzeile('Zuschnitt cm', X.z, true); kopfzeile('Stück', X.stueck, true); kopfzeile('Länge m', X.laenge, true); kopfzeile('Fläche m²', X.flaeche, true);
    y += 56;
    const linie = (staerke, farbe) => { ctx.strokeStyle = farbe; ctx.lineWidth = staerke; ctx.beginPath(); ctx.moveTo(70, y); ctx.lineTo(BLATT_BREITE - 70, y); ctx.stroke(); };
    linie(4, '#1f3a5f');
    const kuerzen = (t, breite) => { while (t && ctx.measureText(t).width > breite) t = t.slice(0, -2) + '…'; return t; };
    ctx.font = '44px sans-serif';
    for (const k of zeilen) {
      const oben = y;
      if (k.ansicht) {
        // v54: Querschnitt und Seitenansicht nebeneinander
        const halb = (X.name - X.skizze - 40) / 2;
        this.skizzeZeichnen(ctx, k.el, X.skizze, oben + 10, halb, KANTLISTE_ZEILE - 20, 24);
        this.skizzeZeichnen(ctx, k.ansicht.el, X.skizze + halb, oben + 10, halb, KANTLISTE_ZEILE - 20, 24);
      } else this.skizzeZeichnen(ctx, k.el, X.skizze, oben + 10, X.name - X.skizze - 40, KANTLISTE_ZEILE - 20);
      ctx.font = '44px sans-serif'; ctx.textBaseline = 'top';
      y += (KANTLISTE_ZEILE - 44) / 2;
      ctx.fillStyle = '#111111'; ctx.textAlign = 'left';
      ctx.fillText(String(k.pos), X.pos, y);
      ctx.fillText(kuerzen(k.name || 'Kantteil', X.schenkel - X.name - 30), X.name, y);
      if (k.el.konisch) {
        const sb = stempelKonisch(ctx, X.name, y + 62, 34), ende = this.konischEnde(k.el);
        if (ende) { ctx.font = '30px sans-serif'; ctx.textBaseline = 'top'; ctx.fillStyle = '#c62828'; ctx.textAlign = 'left'; ctx.fillText(kuerzen('Ende 2: ' + ende.map(zahlText).join(' / '), X.schenkel - X.name - sb - 40), X.name + sb + 14, y + 70); } // v78
        ctx.font = '44px sans-serif'; ctx.textBaseline = 'top'; ctx.fillStyle = '#111111'; ctx.textAlign = 'left'; }
      ctx.fillText(kuerzen(k.schenkel.map(w => (w == null ? '?' : zahlText(w))).join(' / '), X.z - 330 - X.schenkel), X.schenkel, y);
      const wl = this.biegewinkelListe(k.el);
      // zweite Zeile: Biegewinkel, bei einem Blech mit zweiter Ansicht (v54) dahinter die Schenkel der Seitenansicht
      const zusatz = [wl.length ? 'Winkel ' + wl.join(' / ') : '', k.ansicht ? 'Ansicht ' + k.ansicht.schenkel.map(w => (w == null ? '?' : zahlText(w))).join(' / ') : ''].filter(Boolean).join('   ');
      if (zusatz) { ctx.fillStyle = '#555b66'; ctx.font = '36px sans-serif'; ctx.fillText(kuerzen(zusatz, X.z - 330 - X.schenkel), X.schenkel, y + 62); ctx.font = '44px sans-serif'; ctx.fillStyle = '#111111'; }
      ctx.textAlign = 'right';
      ctx.fillText(k.ansicht ? `${k.z == null ? '?' : zahlText(k.z)} × ${k.ansicht.laengeCm == null ? '?' : zahlText(k.ansicht.laengeCm)}` : (k.z == null ? '?' : zahlText(k.z)), X.z, y);
      if (k.abschnitte) {
        // mehrere Abschnitte: je Abschnitt eine Zeile mit Stück und Länge, darunter die Summe der Meter
        const zeigen = k.abschnitte.length > 4 ? k.abschnitte.slice(0, 3) : k.abschnitte;
        const zh = 40, n = zeigen.length + (zeigen.length < k.abschnitte.length ? 1 : 0) + 1;
        let yy = oben + (KANTLISTE_ZEILE - n * zh) / 2;
        ctx.font = '36px sans-serif';
        for (const a of zeigen) { ctx.fillText(String(a.stueck), X.stueck, yy); ctx.fillText(meterText(a.laenge) + (a.zugabe > 0 ? ` + ${zahlText(a.zugabe)} cm` : '') + lageZusatz(a), X.laenge, yy); yy += zh; }
        if (zeigen.length < k.abschnitte.length) { ctx.fillText(`und ${k.abschnitte.length - zeigen.length} weitere`, X.laenge, yy); yy += zh; }
        ctx.fillStyle = '#555b66'; ctx.font = 'bold 34px sans-serif';
        ctx.fillText(`gesamt ${k.stueck} Stück, ${meterText(k.meter)} m`, X.laenge, yy + 4);
        ctx.fillStyle = '#111111'; ctx.font = '44px sans-serif';
      } else {
        ctx.fillText(String(k.stueck), X.stueck, y);
        ctx.fillText(k.laenge == null ? '' : zahlText(k.laenge) + (k.zugabe > 0 ? ` + ${zahlText(k.zugabe)} cm` : ''), X.laenge, y);
        if (k.lage && k.laenge != null) { ctx.fillStyle = '#555b66'; ctx.font = '34px sans-serif'; ctx.fillText(kuerzen(k.lage, X.laenge - X.stueck + 60), X.laenge, y + 54); ctx.fillStyle = '#111111'; ctx.font = '44px sans-serif'; } // v81
      }
      ctx.fillText(k.flaeche == null ? '' : zahlText(k.flaeche.toFixed(2)), X.flaeche, y);
      y = oben + KANTLISTE_ZEILE;
      linie(2, '#c9d1db');
    }
    if ((nr + 1) * KANTLISTE_ZEILEN >= liste.length) {
      // Summe auf der letzten Seite: nur Zeilen mit Länge zählen
      const mit = liste.filter(k => k.flaeche != null);
      if (mit.length) {
        y += 24;
        ctx.font = 'bold 44px sans-serif'; ctx.fillStyle = '#111111'; ctx.textAlign = 'right';
        const summe = mit.reduce((a, k) => a + k.flaeche, 0);
        ctx.fillText('Blech gesamt', X.laenge, y);
        ctx.fillText(zahlText(summe.toFixed(2)), X.flaeche, y);
        if (mit.length < liste.length) {
          ctx.font = '32px sans-serif'; ctx.fillStyle = '#6b7380';
          ctx.fillText(`ohne ${liste.length - mit.length} Position(en), bei denen Maß oder Länge fehlt`, X.flaeche, y + 60);
        }
      }
    }
    ctx.restore();
  }

  // ohneVerlauf: handschriftliches Maß gehört zum letzten Strich seiner Zahl (kein eigener Zurück-Schritt)
  schenkelMassSetzen(el, i, wert, hand = false, ohneVerlauf = false) {
    if (!ohneVerlauf) this._sichern();
    el.masse = { ...(el.masse || {}) };
    el.masseHand = { ...(el.masseHand || {}) };
    if (wert == null || wert === '') { delete el.masse[i]; delete el.masseHand[i]; }
    else { el.masse[i] = wert; if (hand) el.masseHand[i] = hand; else delete el.masseHand[i]; }
    if (!(hand && ohneVerlauf)) this._massstab(el); // gerade geschrieben: erst nach einer Pause, siehe massstabHand
    this._geaendert();
  }
  // ---------- Umriss mit Gesamtlänge (Meter) ----------
  seiteMassSetzen(el, i, wert, hand = false, ohneVerlauf = false) {
    if (!ohneVerlauf) this._sichern();
    el.seiten = { ...(el.seiten || {}) };
    el.seitenHand = { ...(el.seitenHand || {}) };
    if (wert == null || wert === '') { delete el.seiten[i]; delete el.seitenHand[i]; }
    else { el.seiten[i] = wert; if (hand) el.seitenHand[i] = hand; else delete el.seitenHand[i]; }
    this._geaendert();
  }
  /** Seite zählt (nicht) zur Summe */
  seiteAusSetzen(el, i, aus) {
    const s = new Set(el.seitenAus || []);
    if (!!aus === s.has(i)) return;
    this._sichern();
    if (aus) s.add(i); else s.delete(i);
    el.seitenAus = [...s].sort((a, b) => a - b);
    this._geaendert();
  }
  /** true: alle markierten Umrisse zeigen die Gesamtlänge, false: mindestens einer nicht, null: kein Umriss markiert */
  auswahlSumme() {
    const k = this.auswahl.filter(istUmriss);
    return k.length ? k.every(el => !!el.summe) : null;
  }
  auswahlSummeSetzen(ja) {
    const k = this.auswahl.filter(istUmriss);
    if (!k.length) return;
    this._sichern();
    for (const el of k) { if (ja) el.summe = true; else delete el.summe; } // die Maße bleiben
    this._auswahlMelden();
    this._geaendert();
  }
  seitenVon(el) { return schenkelListe(el); }
  umrissSumme(el) { return umrissSumme(el, this.elemente); }
  zuschnittVon(el) { return zuschnitt(el, this.elemente); }
  /** Kantteile des Blatts für die Zuweisung der Summe als Länge */
  kantteile() {
    const liste = kantliste(this.elemente), pos = new Map(liste.map(k => [k.el, k.pos]));
    return this.elemente.filter(istBauteil).map(el => ({ el, pos: pos.get(el) || null, name: el.name || '', laenge: el.laenge > 0 ? el.laenge : null, abschnitte: abschnitteVon(el) }));
  }

  // ---------- Handschrift durch Druckschrift ersetzen ----------
  /** Alle gültigen handgeschriebenen Maße: [{ el, i, feld: 'masse' | 'seiten', striche }] */
  handMasse() {
    const alle = new Map(this.elemente.filter(x => x.sid).map(x => [x.sid, x]));
    const liste = [];
    for (const el of this.elemente) {
      for (const [feld, hand] of [['masse', 'masseHand'], ['seiten', 'seitenHand']]) {
        for (const [i, sids] of Object.entries(el[hand] || {})) {
          if (!Array.isArray(sids) || !sids.length || el[feld]?.[i] == null) continue;
          const striche = sids.map(id => alle.get(id));
          if (striche.every(Boolean)) liste.push({ el, i: +i, feld, striche });
        }
      }
    }
    return liste;
  }
  /**
   * Geschriebene Zahlen vom Blatt nehmen, ihr Maß bleibt als Druckschrift am Schenkel.
   * Ein Zurück-Schritt: "Zurück" bringt die Handschrift wieder. Gibt die Anzahl zurück.
   */
  handErsetzen(liste = this.handMasse()) {
    const gueltig = liste.filter(h => {
      const sids = h.el[h.feld === 'masse' ? 'masseHand' : 'seitenHand']?.[h.i];
      return this.elemente.includes(h.el) && Array.isArray(sids) && h.striche.every(s => this.elemente.includes(s) && sids.includes(s.sid));
    });
    if (!gueltig.length) return 0;
    this._sichern();
    const weg = new Set(gueltig.flatMap(h => h.striche));
    for (const h of gueltig) {
      const hand = h.feld === 'masse' ? 'masseHand' : 'seitenHand';
      h.el[hand] = { ...h.el[hand] };
      delete h.el[hand][h.i];
    }
    this.elemente = this.elemente.filter(x => !weg.has(x));
    this.auswahl = this.auswahl.filter(x => !weg.has(x));
    for (const el of new Set(gueltig.filter(h => h.feld === 'masse').map(h => h.el))) this._massstab(el); // v68: jetzt gedruckt, die Zeichnung folgt den Maßen
    this._geaendert();
    return gueltig.length;
  }
  /** Striche vom Blatt nehmen (z. B. die geschriebene Länge mit m), ein Zurück-Schritt */
  stricheEntfernen(striche) {
    const weg = new Set(striche.filter(s => this.elemente.includes(s)));
    if (!weg.size) return 0;
    this._sichern();
    this.elemente = this.elemente.filter(x => !weg.has(x));
    this._geaendert();
    return weg.size;
  }
  /** Zeichnet gerade jemand? (dann wartet das Ersetzen) */
  get beschaeftigt() { return !!this.aktuell || !!this.geste; }

  massTextSetzen(el, text) {
    this._sichern();
    el.text = String(text || '').trim();
    this._geaendert();
  }

  _massLinieZeichnen(ctx, el) {
    const [a, b] = el.punkte;
    const w = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const nx = -Math.sin(w), ny = Math.cos(w);
    const t = Math.max(22, el.groesse * 0.4);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    for (const q of [a, b]) {
      ctx.moveTo(q[0] + nx * t, q[1] + ny * t); ctx.lineTo(q[0] - nx * t, q[1] - ny * t);
      // Schrägstrich wie in Bauzeichnungen
      ctx.moveTo(q[0] - Math.cos(w + Math.PI / 4) * t * 0.8, q[1] - Math.sin(w + Math.PI / 4) * t * 0.8);
      ctx.lineTo(q[0] + Math.cos(w + Math.PI / 4) * t * 0.8, q[1] + Math.sin(w + Math.PI / 4) * t * 0.8);
    }
    ctx.stroke();
    if (el.text) { // Text immer waagrecht (v45), damit 6 und 9 nicht verwechselt werden; neben der Linie, nach oben bzw. rechts
      ctx.save();
      ctx.font = `${el.groesse}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      let ox = nx, oy = ny;
      if (oy > 0.01 || (Math.abs(oy) <= 0.01 && ox < 0)) { ox = -ox; oy = -oy; }
      const breit = ctx.measureText(el.text).width;
      const ab = el.groesse * 0.2 + Math.abs(ox) * breit / 2 + Math.abs(oy) * el.groesse / 2;
      ctx.fillText(el.text, (a[0] + b[0]) / 2 + ox * ab, (a[1] + b[1]) / 2 + oy * ab);
      ctx.restore();
    }
  }

  // Freien Platz für die Z-Beschriftung suchen: rechts oben am Teil, sonst rechts unten, darunter,
  // darüber, links. Frei heißt: auf dem Blatt, nicht über anderer Zeichnung und nicht über einer
  // schon gesetzten Beschriftung. Passt nichts, bleibt es bei rechts oben.
  _zPlatz(el, r, tw, th, darunter = false) {
    const seite = Math.max(0, Math.floor(r.minY / SEITE));
    const oben = seite * SEITE + KOPF_HOEHE + 10, unten = seite * SEITE + BLATT_HOEHE - 70;
    // v51: Kästchen eines Kantteils: fester Platz unter dem Teil, links bündig; nur wenn dort etwas steht, weicht es aus.
    // Die Summe eines Umrisses bleibt rechts oben (unter dem Umriss wird oft geschrieben).
    const plaetze = !darunter ? [
      [r.maxX + 50, r.minY], [r.maxX + 50, r.maxY - th], [r.minX, r.maxY + 40], [r.minX, r.minY - th - 40], [r.minX - tw - 50, r.minY],
      [r.maxX + 50, (r.minY + r.maxY) / 2 - th / 2], [r.minX - tw - 50, r.maxY - th],
    ] : [
      [r.minX, r.maxY + 50], [r.minX, r.maxY + 130], [r.maxX - tw, r.maxY + 50], [r.minX, r.maxY + 220],
      [r.maxX + 50, r.maxY - th], [r.maxX + 50, r.minY], [r.minX, r.minY - th - 50], [r.minX - tw - 50, r.maxY - th], [r.minX - tw - 50, r.minY],
      [r.maxX + 50, (r.minY + r.maxY) / 2 - th / 2], [r.maxX + 140, r.maxY - th], [r.minX, r.minY - th - 140], [r.minX, r.maxY + 320],
    ];
    const eigene = new Set([...Object.values(el.masseHand || {}), ...Object.values(el.seitenHand || {})].flat());
    const andere = [];
    for (const x of this.elemente) {
      if (x === el || (x.sid && eigene.has(x.sid))) continue; // die eigenen geschriebenen Maße stehen ohnehin am Teil
      const q = this._rahmen(x);
      if (q.maxY >= r.minY - 400 && q.minY <= r.maxY + 400) andere.push(q);
    }
    const frei = ([x, y]) => {
      if (x < 20 || x + tw > BLATT_BREITE - 20 || y < oben || y + th > unten) return false;
      const m = 16;
      const trifft = (q) => q.maxX + m >= x && q.minX - m <= x + tw && q.maxY + m >= y && q.minY - m <= y + th;
      return !andere.some(trifft) && !this._zLabels.some(l => trifft(l.kasten || l)) && !(this._sLabels || []).some(trifft) && !(this._wLabels || []).some(trifft) && !(this._mLabels || []).some(trifft);
    };
    const klemmen = ([x, y]) => [Math.min(Math.max(x, 20), Math.max(20, BLATT_BREITE - 20 - tw)), Math.min(Math.max(y, oben), Math.max(oben, unten - th))]; // v68: nie über den Blattrand
    const erster = plaetze.find(frei);
    if (erster || !darunter) return erster || klemmen(plaetze[0]);
    // v51: nichts frei am Teil: in wachsendem Abstand ringsum suchen, damit das Kästchen nie auf etwas liegt
    for (let k = 1; k <= 8; k++) {
      const d = k * 90;
      const ring = [[r.minX + d, r.maxY + 50], [r.minX - d, r.maxY + 50], [r.minX, r.maxY + 50 + d], [r.maxX + 50 + d, r.maxY - th], [r.minX - tw - 50 - d, r.maxY - th], [r.minX, r.minY - th - 50 - d], [r.maxX + 50 + d, r.minY], [r.minX + d, r.maxY + 50 + d], [r.minX - d, r.maxY + 50 + d]];
      const treffer = ring.find(frei);
      if (treffer) return treffer;
    }
    return klemmen(plaetze[0]);
  }

  // Eingetippte Maße an den Schenkeln und Z neben dem Bauteil
  _zuschnittZeichnen(ctx) {
    this._zLabels = [];
    this._pLabels = [];
    this._lLabels = [];
    this._sLabels = [];
    this._mLabels = [];
    this._wLabels = [];
    // Maßzahl in Druckschrift mittig am Schenkel, merkt sich ihre Lage zum Antippen
    // Strecken aller Teile und Umrisse, einmal je Bild (v81)
    let alleStrecken = null;
    const strecken = () => (alleStrecken ||= this.elemente.filter(kannBauteil).flatMap(el => {
      const f = bauteilForm(el), l = [], ohne = new Set(f.ohneMass);
      const pts = f.rund.length ? zugDicht(f.punkte, f.rund) : f.punkte;
      for (let j = 0; j < pts.length - 1; j++) {
        const a = pts[j], b = pts[j + 1];
        l.push({ el, i: f.rund.length ? -1 : j, a, b, verbinder: !f.rund.length && ohne.has(j), minX: Math.min(a[0], b[0]), maxX: Math.max(a[0], b[0]), minY: Math.min(a[1], b[1]), maxY: Math.max(a[1], b[1]) });
      }
      return l;
    }));
    // lange Schenkel zuerst an ihren besten Platz, kurze weichen aus; von Hand gesetzte Zahlen gehen vor
    const reihenfolge = (el, liste) => liste.map(i => { const q = schenkelStrecke(el, +i); return { i, l: (el.mOff?.[+i] ? 1e6 : 0) + (q?.a && q?.b ? Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) : 0) }; }).sort((x, y) => y.l - x.l).map(x => x.i);
    const zahlAmSchenkel = (el, i, text, gr, seite, offen = false, unter = '') => {
      const st = schenkelStrecke(el, +i);
      const a = st.a, b = st.b;
      if (!a || !b) return;
      const w = Math.atan2(b[1] - a[1], b[0] - a[0]);
      let tw = w; if (tw > Math.PI / 2 || tw <= -Math.PI / 2) tw += Math.PI;
      // Kantteil: Zahl auf die Außenseite (weg von der Mitte des Teils), damit sie nicht zwischen zwei Schenkeln steht
      let aussen = 1;
      if (!seite) {
        const r = rahmenVon(el, this), cx = (r.minX + r.maxX) / 2, cy = (r.minY + r.maxY) / 2;
        if ((st.m[0] - cx) * Math.sin(tw) - (st.m[1] - cy) * Math.cos(tw) < 0) aussen = -1;
      }
      // Zahl immer waagrecht (v45: 6 und 9 sind sonst verwechselbar). Platz: außen neben der Schenkelmitte;
      // liegt dort eine Linie des Teils oder eine andere Zahl, dann innen, sonst weiter außen bzw. innen.
      const breit = ctx.measureText(text).width, hw = breit / 2, hh = gr * 0.42;
      // v81 (Stefan, 27.12.2026): Platz ohne Berührung mit Linien und anderen Zahlen, siehe beschriftung.js
      const kurz = Math.hypot(b[0] - a[0], b[1] - a[1]) < gr * 2.4, liste = schenkelListe(el);
      const ende = !seite && kurz && liste.length >= 2 ? (+i === liste[0] ? [a, b] : (+i === liste[liste.length - 1] ? [b, a] : null)) : null;
      const klein = Math.round(gr * 0.7), r0 = rahmenVon(el, this);
      if (unter) { ctx.save(); ctx.font = `${klein}px sans-serif`; }
      const breitUnter = unter ? ctx.measureText(unter).width : 0;
      if (unter) ctx.restore();
      const hand = el.mOff?.[+i]; // v64: von Hand verschoben (relativ zur Schenkelmitte)
      const k = zahlPlatz(st, {
        hw: Math.max(hw, breitUnter / 2), hh: hh + (unter ? klein * 0.55 : 0), gr, ab: el.breite / 2 + 10, rand: el.breite / 2 + 3,
        aussen: [aussen * Math.sin(tw), -aussen * Math.cos(tw)], frei: ende?.[0] || null, fest: ende?.[1] || null, kurz: kurz && !seite,
        hand: Array.isArray(hand) ? [st.m[0] + hand[0], st.m[1] + hand[1]] : null, innenKostet: seite ? gr * 0.2 : gr * 0.5,
        linien: strecken().filter(x => (x.el !== el || x.i !== +i) && ueberlappt(x, r0, 400)).map(x => ({ a: x.a, b: x.b, eigen: x.el === el && x.i >= 0 && !x.verbinder })),
        belegt: [...this._mLabels, ...this._wLabels],
      });
      ctx.save();
      // Hinweislinie, wenn die Zahl nicht eindeutig an ihrem Schenkel steht
      if (k.strich) {
        const [p, q] = hinweisLinie(st, k);
        ctx.strokeStyle = '#8a919c'; ctx.fillStyle = '#8a919c'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
        ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, Math.PI * 2); ctx.fill();
        ctx.restore(); ctx.save();
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, k.mx, k.my - (unter ? klein * 0.55 : 0));
      if (unter) { ctx.font = `${klein}px sans-serif`; ctx.fillStyle = '#1f3a5f'; ctx.fillText(unter, k.mx, k.my + hh); }
      ctx.restore();
      this._mLabels.push({ minX: k.minX, maxX: k.maxX, minY: k.minY, maxY: k.maxY, el, i: +i, seite, ...(offen ? { offen: true } : {}) });
    };
    // Umrisse mit eingeschalteter Gesamtlänge: Seitenmaße in Metern und die Summe daneben
    const posNr = new Map(this.elemente.some(el => el.abw) ? kantliste(this.elemente).map(k => [k.el, k.pos]) : []);
    for (const el of this.elemente) {
      if (!istUmriss(el)) continue;
      // v81 (Stefan, 27.12.2026): markierte Skizze: jede Seite ohne Maß zeigt am Bildschirm ein "?" zum Antippen
      const offeneSeiten = this._amBildschirm && this.auswahl.includes(el);
      if (!(offeneSeiten || el.summe || (el.seiten && Object.keys(el.seiten).length))) continue;
      const u = umrissSumme(el, this.elemente);
      const gr = 50, aus = new Set(el.seitenAus || []);
      ctx.save();
      ctx.font = `${gr}px sans-serif`;
      for (const i of reihenfolge(el, schenkelListe(el))) {
        const wert = u.werte[i], hand = el.seitenHand?.[i] && wert != null; // die geschriebene Zahl steht noch da
        const unter = [el.seitenName?.[i] || '', ...this.variantenAn(el, i).map(v => posNr.get(v)).filter(Boolean).map(n => `Pos. ${n}`)].filter(Boolean).join(', ');
        const offen = wert == null && offeneSeiten;
        if ((wert == null && !offen) || hand) { if (unter) { ctx.fillStyle = '#1f3a5f'; ctx.font = '35px sans-serif'; zahlAmSchenkel(el, i, unter, 35, true, false); ctx.font = `${gr}px sans-serif`; } continue; }
        ctx.fillStyle = offen ? '#c62828' : aus.has(+i) ? '#8a8f98' : el.farbe;
        zahlAmSchenkel(el, i, offen ? '?' : aus.has(+i) && el.summe ? `(${seiteText(el, wert)})` : seiteText(el, wert), gr, true, offen, unter);
      }
      if (el.grundrissKey && schenkelListe(el).length < 2) { ctx.restore(); continue; } // v75: einzelne Linie einer verknüpften Skizze: nur ihr Maß
      if (!el.summe) { ctx.restore(); continue; } // v67: Zuschnitt ohne Gesamtlänge: nur die Seitenmaße (cm), keine Summe
      const r = rahmenVon(el, this);
      ctx.font = `bold ${gr + 6}px sans-serif`;
      ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      const text = u.anzahl ? `Summe = ${meterText(u.summe)} m (${u.anzahl} von ${u.gesamt} Seiten)` : `Summe = ? (0 von ${u.gesamt} Seiten)`;
      const tw = ctx.measureText(text).width;
      const [zx, zy] = Array.isArray(el.zOff) ? [r.minX + el.zOff[0], r.minY + el.zOff[1]] : this._zPlatz(el, r, tw, gr + 6);
      ctx.fillStyle = u.anzahl < u.gesamt ? '#8a8f98' : el.farbe;
      ctx.fillText(text, zx, zy);
      const lab = { minX: zx - 10, maxX: zx + 10 + tw, minY: zy - 10, maxY: zy + gr + 16, el, zx, zy };
      this._sLabels.push(lab);
      ctx.restore();
    }
    // v48: erst die Maßzahlen aller Teile (sie stehen an ihrem Schenkel), danach suchen sich die Winkelscheiben ihren Platz
    const mitMass = this.elemente.filter(el => istBauteil(el) && Object.keys(zuschnitt(el, this.elemente).werte).length);
    for (const el of mitMass) {
      ctx.save();
      ctx.fillStyle = el.farbe;
      ctx.font = '50px sans-serif';
      for (const i of reihenfolge(el, Object.keys(el.masse || {}))) {
        if (el.masseHand?.[i]) continue; // die geschriebene Zahl steht noch da
        zahlAmSchenkel(el, i, zahlText(el.masse[i]), 50, false);
      }
      ctx.restore();
    }
    // v68 (Stefan, 20.12.2026): Jeder Schenkel zeigt von Haus aus sein Maß. Fehlt es, steht am Bildschirm ein "?" zum Antippen
    // (bei Profilen ab zwei Schenkeln auch ganz ohne Maß; nicht im Druck).
    const zeigtAlles = (el) => this._amBildschirm && istBauteil(el) && (bemasstSet.has(el) || (el.typ !== 'strich' && schenkelListe(el).length >= 2));
    const bemasstSet = new Set(mitMass);
    if (this._amBildschirm) for (const el of this.elemente) {
      if (!zeigtAlles(el)) continue;
      const werte = zuschnitt(el, this.elemente).werte;
      ctx.save();
      ctx.fillStyle = '#c62828';
      ctx.font = '50px sans-serif';
      for (const i of schenkelListe(el)) if (werte[i] == null && !el.masseHand?.[i]) zahlAmSchenkel(el, i, '?', 50, false, true);
      ctx.restore();
    }
    for (const el of mitMass) {
      const scheiben = winkelPlaetze(el, (q) => q, WINKEL_R, this._wLabels, this._mLabels);
      this._wLabels.push(...scheiben);
      winkelScheibenZeichnen(ctx, scheiben);
    }
    // v67 (Stefan, 18.12.2026): Winkel grundsätzlich angeben, auch 90 (rechter Winkel) und 180 (Umschlag): kleiner und heller,
    // antippbar wie die anderen. Bei allen geraden Kantteilen, bei frei gezeichneten erst mit Maßen.
    const bemasst = new Set(mitMass);
    for (const el of this.elemente) {
      if (!istBauteil(el) || (el.typ === 'strich' && !bemasst.has(el))) continue;
      const scheiben = winkelPlaetze(el, (q) => q, WINKEL_R_KLEIN, this._wLabels, this._mLabels, 'standard');
      this._wLabels.push(...scheiben);
      winkelScheibenZeichnen(ctx, scheiben);
    }
    // Positionsnummern wie in der Kantliste, sobald es mehr als ein bemaßtes Teil gibt
    const liste = kantliste(this.elemente);
    const pos = new Map(liste.length > 1 ? liste.map(k => [k.el, k.pos]) : []);
    const auffaellig = this._amBildschirm ? this.kantPruefung() : new Map(); // v78: nur am Bildschirm, nicht im PDF
    // v54: zweite Ansicht. Die Seitenansicht trägt die Position ihres Blechs und zeigt die Zuschnittlänge.
    const paare = ansichtenVon(this.elemente), blechVon = new Map([...paare].map(([h, sa]) => [sa, h]));
    const zeileVon = new Map(liste.map(k => [k.el, k]));
    for (const [sa, h] of blechVon) if (pos.has(h)) pos.set(sa, pos.get(h));
    for (const el of this.elemente) {
      if (!istBauteil(el)) continue;
      const z = zuschnitt(el, this.elemente);
      const anzahl = Object.keys(z.werte).length;
      if (!anzahl && !zeigtAlles(el)) continue;
      const istSeite = blechVon.has(el), hatSeite = paare.has(el), kz = zeileVon.get(el);
      const fehltRot = () => {
        if (!(z.fehlend && this._amBildschirm)) return;
        ctx.save();
        ctx.strokeStyle = '#c62828'; ctx.lineWidth = Math.max(5, 3 / this.view.s); ctx.setLineDash([18, 14]); ctx.lineCap = 'butt';
        for (const i of schenkelListe(el)) {
          if (z.werte[i] != null) continue;
          const st = schenkelStrecke(el, i);
          if (!st?.a || !st?.b) continue;
          ctx.beginPath(); ctx.moveTo(st.a[0], st.a[1]); ctx.lineTo(st.b[0], st.b[1]); ctx.stroke();
        }
        ctx.restore();
      };
      // v67 (Stefan, 18.12.2026): Profil und zweite Ansicht teilen sich ein Infofenster (am Profil). Die Ansicht trägt nur ein kleines graues Wort.
      if (istSeite) {
        fehltRot();
        const r0 = rahmenVon(el, this), g0 = 36;
        ctx.save();
        ctx.font = `${g0}px sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        const wort = pos.has(el) ? `Ansicht Pos. ${pos.get(el)}` : 'Ansicht', w0 = ctx.measureText(wort).width;
        const [ax, ay] = Array.isArray(el.zOff) ? [r0.minX + el.zOff[0], r0.minY + el.zOff[1]] : this._zPlatz(el, r0, w0 + 12, g0 + 12, true).map(v => v + 6);
        ctx.fillStyle = '#6b7280'; ctx.fillText(wort, ax, ay);
        ctx.restore();
        this._zLabels.push({ minX: ax - 8, maxX: ax + w0 + 8, minY: ay - 8, maxY: ay + g0 + 8, el, zx: ax, zy: ay, ansicht: true, kasten: { minX: ax - 8, minY: ay - 8, maxX: ax + w0 + 8, maxY: ay + g0 + 8 } });
        continue;
      }
      // v51: Kästchen unter dem Teil. Oben "Pos. n  Z = …", darunter jede Länge in einer eigenen Zeile.
      const gr = 46, klein = 40, zh = klein + 14, pad = 14;
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const r = rahmenVon(el, this);
      const fett = `bold ${gr}px sans-serif`, normal = `${klein}px sans-serif`;
      ctx.font = fett;
      const text = (pos.has(el) ? `Pos. ${pos.get(el)}   ` : '') + (istSeite ? (z.fehlend ? 'Ansicht   L = ?' : `Ansicht   L = ${zahlText(z.summe)} cm`) : (z.fehlend ? 'Z = ?' : `Z = ${zahlText(z.summe)} cm`));
      // Längen des Teils in Metern (zählen nicht zum Zuschnitt)
      const paar = istSeite || hatSeite;
      const lGewaehlt = !paar && this._lWahl === el && this._amBildschirm;
      const abschn = abschnitteVon(el);
      let zeilen;
      ctx.font = normal;
      const einzug = '\u00a0'.repeat(Math.round(ctx.measureText('L = ').width / ctx.measureText('\u00a0').width)); // weitere Längen stehen unter der ersten
      ctx.font = fett;
      if (istSeite) zeilen = []; // Stück und Länge stehen am Blech
      else if (hatSeite) zeilen = kz ? [kz.laenge == null ? `L = ${kz.stueck} × ?` : `L = ${kz.stueck} × ${meterText(kz.laenge)} m`, kz.z != null && kz.ansicht.laengeCm != null ? `Zuschnitt ${zahlText(kz.z)} × ${zahlText(kz.ansicht.laengeCm)} cm` : 'Zuschnitt ?'] : [];
      else zeilen = abschn.length === 1 && abschn[0].stueck === 1 ? [`L = ${laengeText(abschn[0])}${lageZusatz(abschn[0])}`]
        : abschn.map((a, i) => `${i ? einzug : 'L = '}${a.stueck} × ${laengeText(a)}${lageZusatz(a)}`); // v76: "L =" auch bei mehreren Längen (z. B. aus der Skizze)
      if (lGewaehlt) zeilen.push(abschn.length ? `${einzug}+ ?` : 'L = ?');
      const zw = ctx.measureText(text).width;
      const stempelAb = el.konisch ? ctx.measureText('  ').width : 0, stempelBreit = el.konisch ? gr * 4.6 : 0;
      ctx.font = normal;
      // v70 (Stefan, 20.12.2026): lange Zeilen (Lage, viele Angaben) brechen am Wort um, das Fenster wird nicht beliebig breit
      {
        const grenze = Math.max(zw + stempelAb + stempelBreit, gr * 12);
        const neu = [];
        for (const t of zeilen) {
          if (ctx.measureText(t).width <= grenze) { neu.push(t); continue; }
          let zeile = '';
          for (const wort of t.split(' ')) {
            const probe = zeile ? zeile + ' ' + wort : wort;
            if (zeile && ctx.measureText(probe).width > grenze) { neu.push(zeile); zeile = '   ' + wort; } else zeile = probe;
          }
          if (zeile) neu.push(zeile);
        }
        zeilen = neu;
      }
      const lw = Math.max(0, ...zeilen.map(t => ctx.measureText(t).width));
      const tw = Math.max(zw + stempelAb + stempelBreit, lw), th = gr + 6 + zeilen.length * zh;
      // von Hand verschoben (el.zOff, relativ zum Rahmen des Teils) oder freier Platz am Teil, zuerst darunter
      let [zx, zy] = Array.isArray(el.zOff) ? [r.minX + el.zOff[0], r.minY + el.zOff[1]] : this._zPlatz(el, r, tw + 2 * pad, th + 2 * pad, true).map(v => v + pad);
      if (Array.isArray(el.zOff)) {
        // v68 (Stefan, 20.12.2026): hängt das verschobene Fenster über den Blattrand, sucht es sich wieder selbst einen freien Platz (nicht in der Bemaßung)
        const s0 = Math.max(0, Math.floor(r.minY / SEITE)) * SEITE;
        if (zx - pad < 0 || zx + tw + pad > BLATT_BREITE || zy - pad < s0 + KOPF_HOEHE || zy + th + pad > s0 + BLATT_HOEHE) [zx, zy] = this._zPlatz(el, r, tw + 2 * pad, th + 2 * pad, true).map(v => v + pad);
      }
      ctx.save();
      ctx.fillStyle = lGewaehlt ? 'rgba(227,239,252,0.96)' : 'rgba(255,255,255,0.92)';
      ctx.strokeStyle = lGewaehlt ? '#1565c0' : (z.fehlend ? '#c62828' : '#b9bfc9');
      ctx.lineWidth = lGewaehlt ? 4 : 2.5;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(zx - pad, zy - pad, tw + 2 * pad, th + 2 * pad, 12); else ctx.rect(zx - pad, zy - pad, tw + 2 * pad, th + 2 * pad);
      ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.font = fett;
      ctx.fillStyle = z.fehlend ? '#c62828' : el.farbe;
      ctx.fillText(text, zx, zy);
      this._zLabels.push({ minX: zx - pad, maxX: zx + tw + pad, minY: zy - pad, maxY: zy + gr + 8, el, zx, zy, kasten: { minX: zx - pad, minY: zy - pad, maxX: zx + tw + pad, maxY: zy + th + pad } });
      if (zeilen.length) {
        ctx.font = normal;
        zeilen.forEach((t, i) => {
          ctx.fillStyle = lGewaehlt && i === zeilen.length - 1 ? '#1565c0' : el.farbe;
          ctx.fillText(t, zx, zy + gr + 12 + i * zh);
        });
        if (!paar) this._lLabels.push({ minX: zx - pad, maxX: zx + tw + pad, minY: zy + gr + 8, maxY: zy + th + pad, el, zx, zy });
      }
      // v78: gelbes Dreieck an der Ecke des Fensters, wenn die Kantprüfung etwas meldet; Antippen zeigt den Text
      if (auffaellig.has(el)) {
        const g = 30, mx = zx + tw + pad, my = zy - pad;
        ctx.save();
        ctx.fillStyle = '#ffc400'; ctx.strokeStyle = '#7a5b00'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(mx, my - g); ctx.lineTo(mx + g * 1.1, my + g * 0.8); ctx.lineTo(mx - g * 1.1, my + g * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#3d2e00'; ctx.font = 'bold 38px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', mx, my + g * 0.2);
        ctx.restore();
        this._pLabels.push({ minX: mx - g * 1.1, maxX: mx + g * 1.1, minY: my - g, maxY: my + g * 0.8, el, texte: auffaellig.get(el) });
      }
      // Schenkel ohne Maß: am Bildschirm rot gestrichelt
      if (z.fehlend && this._amBildschirm) {
        ctx.save();
        ctx.strokeStyle = '#c62828'; ctx.lineWidth = Math.max(5, 3 / this.view.s); ctx.setLineDash([18, 14]); ctx.lineCap = 'butt';
        for (const i of schenkelListe(el)) {
          if (z.werte[i] != null) continue;
          const st = schenkelStrecke(el, i);
          if (!st?.a || !st?.b) continue;
          ctx.beginPath(); ctx.moveTo(st.a[0], st.a[1]); ctx.lineTo(st.b[0], st.b[1]); ctx.stroke();
        }
        ctx.restore();
      }
      if (el.konisch) stempelKonisch(ctx, zx + zw + stempelAb, zy - gr * 0.12, gr * 0.82);
      ctx.restore();
    }
    // v51: Grundrisse (Skizzen aus mehreren Seiten) sind als solche gekennzeichnet, damit sie nicht wie ein Profil wirken
    for (const el of this.elemente) {
      if (!istUmriss(el) || !el.summe || (bauteilForm(el).punkte || []).length < 4) continue; // v67: nur mit Gesamtlänge, ein Blechzuschnitt ist kein Grundriss
      const r = rahmenVon(el, this), gr = 36;
      ctx.save();
      ctx.font = `${gr}px sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      const tw = ctx.measureText('Grundriss').width, x = r.minX, y = r.minY - gr - 60;
      const trifft = (q) => q.maxX + 8 >= x && q.minX - 8 <= x + tw && q.maxY + 8 >= y && q.minY - 8 <= y + gr;
      const belegt = this.elemente.some(o => o !== el && trifft(this._rahmen(o))) || [...this._zLabels.map(l => l.kasten), ...this._sLabels, ...this._mLabels, ...this._wLabels].some(trifft);
      if (!belegt && y > Math.floor(r.minY / SEITE) * SEITE + KOPF_HOEHE) { ctx.fillStyle = '#6b7280'; ctx.fillText('Grundriss', x, y); }
      ctx.restore();
    }
  }

  // v51: Kantteile sauber in Reihen stellen. Grundriss, Text, Bilder und freie Handschrift bleiben stehen,
  // die Teile weichen ihnen aus. Geschriebene Maße wandern mit ihrem Teil. Ein Zurück-Schritt.
  ordnen() {
    const teile = this.elemente.filter(el => istBauteil(el));
    if (!teile.length) return { bewegt: 0, uebrig: 0 };
    const nachSid = new Map(this.elemente.filter(x => x.sid).map(x => [x.sid, x]));
    const gruppen = teile.map(el => {
      const hand = [...new Set(Object.values(el.masseHand || {}).flat())].map(id => nachSid.get(id)).filter(Boolean);
      const r = rahmenVon(el, this);
      for (const h of hand) { const q = this._rahmen(h); r.minX = Math.min(r.minX, q.minX); r.minY = Math.min(r.minY, q.minY); r.maxX = Math.max(r.maxX, q.maxX); r.maxY = Math.max(r.maxY, q.maxY); }
      const zeilen = abschnitteVon(el).length;
      // Platz für Maßzahlen und Winkelscheiben ringsum, darunter das Kästchen
      const rand = 90, kasten = 50 + 28 + 52 + zeilen * 54 + 30;
      return { el, hand, r, b: Math.max(r.maxX - r.minX + 2 * rand, 420), h: r.maxY - r.minY + 2 * rand + kasten, rand };
    });
    const fest = new Set(gruppen.flatMap(g => [g.el, ...g.hand]));
    const hindernisse = this.elemente.filter(x => !fest.has(x)).map(x => this._rahmen(x));
    const trifft = (x, y, b, h, q, m = 30) => q.maxX + m > x && q.minX - m < x + b && q.maxY + m > y && q.minY - m < y + h;
    const jeSeite = new Map();
    for (const g of gruppen) { const sn = Math.max(0, Math.floor(g.r.minY / SEITE)); if (!jeSeite.has(sn)) jeSeite.set(sn, []); jeSeite.get(sn).push(g); }
    const plan = [];
    let uebrig = 0;
    for (const [sn, liste] of jeSeite) {
      const links = 40, rechts = BLATT_BREITE - 40, oben = sn * SEITE + KOPF_HOEHE + 30, unten = sn * SEITE + BLATT_HOEHE - 80;
      const gesetzt = [];
      const hier = hindernisse.filter(q => q.maxY > oben && q.minY < unten);
      for (const g of liste) {
        let ort = null;
        for (let y = oben; y + g.h <= unten && !ort; y += 40) {
          for (let x = links; x + g.b <= rechts; x += 40) {
            if (hier.some(q => trifft(x, y, g.b, g.h, q)) || gesetzt.some(q => trifft(x, y, g.b, g.h, q, 0))) continue;
            ort = [x, y]; break;
          }
        }
        if (!ort) { uebrig++; gesetzt.push({ minX: g.r.minX - g.rand, minY: g.r.minY - g.rand, maxX: g.r.maxX + g.rand, maxY: g.r.maxY + g.rand }); continue; }
        gesetzt.push({ minX: ort[0], minY: ort[1], maxX: ort[0] + g.b, maxY: ort[1] + g.h });
        plan.push({ g, dx: Math.round(ort[0] + g.rand - g.r.minX), dy: Math.round(ort[1] + g.rand - g.r.minY) });
      }
    }
    const aendern = plan.filter(q => q.dx || q.dy || q.g.el.zOff || q.g.el.mOff);
    if (!aendern.length) return { bewegt: 0, uebrig };
    this._sichern();
    this.auswahl = []; this._auswahlMelden();
    for (const { g, dx, dy } of aendern) {
      for (const x of [g.el, ...g.hand]) verschieben(x, dx, dy);
      delete g.el.zOff;
      delete g.el.mOff; // v64: verschobene Maßzahlen zurück an ihre Linie
    }
    this._rahmenCache = new WeakMap();
    this._geaendert();
    this.zeichnen();
    return { bewegt: aendern.length, uebrig };
  }

  // Nach dem Vergrößern oder Verkleinern: Der Spalt eines Umschlags bleibt so breit wie vorher (er ist kein Maß des Teils)
  _spaltHalten(orig) {
    this.auswahl.forEach((el, i) => {
      const vor = orig[i] && this.schenkelTabelle(orig[i]), jetzt = this.schenkelTabelle(el);
      if (!vor || !jetzt || vor.schenkel.length !== jetzt.schenkel.length || !vor.schenkel.some(s => s.umschlag)) return;
      jetzt.schenkel.forEach((s, k) => { if (s.umschlag && vor.schenkel[k].umschlag) s.spalt = vor.schenkel[k].spalt; });
      const z = schenkelZuZug(el.punkte[0], jetzt.schenkel);
      if (z.punkte.length === el.punkte.length) el.punkte = z.punkte;
    });
  }

  // Markierte gerade Linien, die sich an den Enden berühren oder dort übereinander liegen, zu einem Kantteil verschmelzen.
  // Gibt zurück, wie viele Linien dabei aufgegangen sind (0 = nichts hängt zusammen).
  auswahlVerbindbar() {
    return this.auswahl.filter(el => (el.typ === 'linienzug' || el.typ === 'linie') && !el.bogen && !el.rund?.length && el.punkte?.length >= 2);
  }
  auswahlVerbinden() {
    const k = this.auswahlVerbindbar();
    if (k.length < 2) return 0;
    const neu = zuegeVerbinden(k.map(el => ({ punkte: el.punkte, ohneMass: el.ohneMass, masse: el.masse, masseHand: el.masseHand })), 20);
    const weg = k.length - neu.length;
    if (!weg) return 0;
    this._sichern();
    const alt = this._knickOrte(k);
    const raus = new Set(), bleibt = [];
    for (const z of neu) {
      if (z.quellen.length < 2) continue;
      // das Teil mit Namen oder Maßen gibt Farbe, Bezeichnung, Stück und Länge vor
      const teile = z.quellen.map(i => k[i]);
      const haupt = teile.find(el => el.name) || teile.find(el => el.masse && Object.keys(el.masse).length) || teile[0];
      Object.assign(haupt, { typ: 'linienzug', punkte: z.punkte, ohneMass: z.ohneMass, masse: z.masse, masseHand: z.masseHand });
      delete haupt.zOff; delete haupt.detail; delete haupt.mOff; delete haupt.wOff; // v81: die Nummern der Schenkel sind neu
      for (const el of teile) if (el !== haupt) raus.add(el);
      bleibt.push(haupt);
    }
    this.elemente = this.elemente.filter(el => !raus.has(el));
    this.auswahl = this.auswahl.filter(el => !raus.has(el));
    this._auswahlMelden();
    this._geaendert();
    this._steileKnicke(bleibt, alt); // v81
    return weg;
  }

  // ---------- Kantteil oder Skizze, Schenkel als Tabelle ----------
  /** true: alle markierten Linien sind Kantteile, false: mindestens eine ist Skizze, null: nichts Passendes markiert */
  auswahlKantteil() {
    const k = this.auswahl.filter(kannBauteil);
    return k.length ? k.every(istBauteil) : null;
  }
  auswahlKantteilSetzen(ja) {
    const k = this.auswahl.filter(kannBauteil);
    if (!k.length) return;
    this._sichern();
    for (const el of k) {
      const war = istBauteil(el);
      el.kantteil = !!ja;
      if (war === !!ja) continue;
      // v81 (Stefan, 27.12.2026): die Maße wandern mit: Kantteil in cm, Skizze in Metern
      const [von, nach, f] = ja ? [['seiten', 'seitenHand'], ['masse', 'masseHand'], 100] : [['masse', 'masseHand'], ['seiten', 'seitenHand'], 0.01];
      if (el[von[0]] && Object.keys(el[von[0]]).length) {
        el[nach[0]] = { ...(el[nach[0]] || {}), ...Object.fromEntries(Object.entries(el[von[0]]).map(([i, w]) => [i, Math.round(w * f * 1e5) / 1e5])) };
        el[nach[1]] = { ...(el[nach[1]] || {}), ...(el[von[1]] || {}) };
      }
      delete el[von[0]]; delete el[von[1]];
      if (ja) this._massstab(el);
    }
    this._auswahlMelden();
    this._geaendert();
  }
  /** v78: Lässt sich die Markierung in 3D zeigen? Eine Verwahrung oder genau ein konisches Kantteil. */
  auswahl3d() {
    const el = this.auswahl.length === 1 ? this.auswahl[0] : null;
    return !!el && ((el.typ === 'verwahrung' && el.art !== 'falz' && el.art !== 'einteilung' && el.art !== 'attika') || (istBauteil(el) && !!el.konisch));
  }
  /**
   * v78: Querschnitt eines Kantteils in echten Maßen: je Strecke die Richtung auf dem Blatt und die Länge in cm.
   * schenkel = Nummer in der Schenkel-Liste (null bei Verbindern ohne Maß). null, solange ein Maß fehlt oder ein Bogen dabei ist.
   */
  profilEcht(el) {
    if (!el || !istBauteil(el)) return null;
    const f = bauteilForm(el), z = zuschnitt(el, this.elemente), mit = schenkelListe(el);
    if (f.rund.length || z.fehlend || !mit.length || mit.some(i => !(z.werte[i] > 0))) return null;
    const teile = [];
    for (let i = 0; i < f.punkte.length - 1; i++) {
      const a = f.punkte[i], b = f.punkte[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!l) continue;
      const nr = mit.indexOf(i);
      teile.push({ i, schenkel: nr < 0 ? null : nr, d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l], mass: nr < 0 ? Math.min(l / 100, 0.3) : z.werte[i] });
    }
    return teile;
  }
  /** v78: Maße der Schenkel am zweiten Ende eines konischen Kantteils (cm, in der Reihenfolge der Schenkel); null, wenn sie fehlen oder nicht mehr zur Form passen */
  konischEnde(el) {
    const n = el && istBauteil(el) ? schenkelListe(el).length : 0, m = el?.konischMasse;
    return el?.konisch && Array.isArray(m) && m.length === n && m.every(x => x > 0) ? m : null;
  }
  konischEndeSetzen(el, masse) {
    if (!this.elemente.includes(el)) return;
    this._sichern();
    el.konisch = true; el.konischMasse = masse.map(Number);
    this._auswahlMelden();
    this._geaendert();
  }
  /** true: alle markierten Kantteile sind konisch, false: nicht alle, null: kein Kantteil markiert */
  auswahlKonisch() {
    const k = this.auswahl.filter(istBauteil);
    return k.length ? k.every(el => !!el.konisch) : null;
  }
  auswahlKonischSetzen(ja) {
    const k = this.auswahl.filter(istBauteil);
    if (!k.length) return;
    this._sichern();
    for (const el of k) { if (ja) el.konisch = true; else { delete el.konisch; delete el.konischMasse; } }
    this._auswahlMelden();
    this._geaendert();
  }
  /** Schenkel eines geraden Kantteils (Länge, Winkel, Umschlag); null bei Rundungen und anderen Formen */
  schenkelTabelle(el) {
    if (!el || (el.typ !== 'linienzug' && el.typ !== 'linie') || el.bogen || el.rund?.length || !(el.punkte?.length >= 2)) return null;
    return zugZuSchenkeln(el.punkte, el.ohneMass || []);
  }
  /** Geänderte Schenkel übernehmen. Die Maße bleiben an ihren Schenkeln (Reihenfolge), auch wenn ein Umschlag dazukommt. */
  // v76: massFeld ('masse' in cm, 'seiten' in m): die Werte s.mass der Tabelle werden als Maße gesetzt
  schenkelTabelleSetzen(el, schenkel, ohneSichern = false, ankerEnde = false, massFeld = null) {
    if (!this.schenkelTabelle(el) || !schenkel?.length) return false;
    const alt = schenkelListe(el);
    const z = schenkelZuZug(el.punkte[0], schenkel);
    if (ankerEnde) { // v61: das Ende des Teils bleibt, wo es war (der kürzere Anfang hat gedreht)
      const a = el.punkte[el.punkte.length - 1], n = z.punkte[z.punkte.length - 1], dx = a[0] - n[0], dy = a[1] - n[1];
      z.punkte = z.punkte.map(q => [Math.round((q[0] + dx) * 10) / 10, Math.round((q[1] + dy) * 10) / 10]);
    }
    if (!ohneSichern) this._sichern();
    el.punkte = z.punkte; el.ohneMass = z.ohneMass;
    delete el.mOff; // v64: die Form ist neu, von Hand verschobene Maßzahlen stehen wieder an ihrer Linie
    el.typ = z.punkte.length > 2 ? 'linienzug' : 'linie';
    const neu = schenkelListe(el);
    // v54: Zeilen wurden hinzugefügt oder entfernt (quelleAb = Segment vor der Änderung): Maße folgen ihrer Zeile
    const mitQuelle = schenkel.some(x => 'quelleAb' in x), seg = schenkelSegmente(schenkel);
    for (const feld of ['masse', 'masseHand', 'seiten', 'seitenHand', 'seitenName']) {
      if (!el[feld]) continue;
      const m = {};
      if (mitQuelle) schenkel.forEach((x, k) => { if (x.quelleAb != null && el[feld][x.quelleAb] != null) m[seg[k]] = el[feld][x.quelleAb]; });
      else alt.forEach((i, k) => { if (el[feld][i] != null && neu[k] != null) m[neu[k]] = el[feld][i]; });
      el[feld] = m;
    }
    if (el.gid) for (const v of this.elemente) { // v81: abweichende Maße bleiben an ihrer Seite
      if (v.abw?.q !== el.gid) continue;
      const k = mitQuelle ? schenkel.findIndex(x => x.quelleAb === v.abw.i) : alt.indexOf(v.abw.i), i = mitQuelle ? seg[k] : neu[k];
      if (k < 0 || i == null) delete v.abw; else v.abw = { ...v.abw, i };
    }
    if (massFeld) {
      let neuesMass = false;
      schenkel.forEach((x, k) => {
        const i = seg[k], alt = el[massFeld]?.[i] ?? null, wert = x.mass ?? null;
        if (x.ohne || wert === alt) return;
        neuesMass = true;
        el[massFeld] = { ...(el[massFeld] || {}) };
        if (wert != null) { el[massFeld][i] = wert; return; }
        delete el[massFeld][i];
        const hand = massFeld + 'Hand';
        if (el[hand]) { el[hand] = { ...el[hand] }; delete el[hand][i]; }
      });
      if (neuesMass && massFeld === 'masse') this._massstab(el); // die Zeichnung folgt den Maßen
    }
    this._auswahlMelden();
    this._geaendert();
    return true;
  }

  // ---------- Längen eines Profils aus einem Grundriss (v54) ----------
  // Der Grundriss trägt el.grundrissKey, das Profil el.laengenVon mit demselben Wert. Jede zählende Seite des
  // Grundrisses ist ein Abschnitt des Profils, gleiche Längen zusammengefasst. Wird bei jeder Änderung nachgeführt.
  _grundrissLaengen() {
    const quellen = new Map();
    // v75: die Skizze darf aus mehreren einzelnen Linien bestehen, alle tragen denselben Schlüssel
    for (const el of this.elemente) if (el.grundrissKey && istUmriss(el)) quellen.set(el.grundrissKey, [...(quellen.get(el.grundrissKey) || []), el]);
    // v81: genau eine Länge oder mehrere Abschnitte eintragen, mit dem Namen der Seite als Lage
    const eintragen = (el, l) => {
      delete el.abschnitte; delete el.laenge; delete el.stueck; delete el.zugabe;
      if (el.lageVonSeite) { delete el.lage; delete el.lageVonSeite; }
      if (l.length === 1) {
        el.laenge = l[0].laenge;
        if (l[0].stueck > 1) el.stueck = l[0].stueck;
        if (l[0].lage) { el.lage = l[0].lage; el.lageVonSeite = true; }
      } else if (l.length > 1) el.abschnitte = l;
    };
    for (const el of this.elemente) {
      if (!el.laengenVon) continue;
      const g = quellen.get(el.laengenVon);
      if (!g || !istBauteil(el)) { delete el.laengenVon; continue; } // Grundriss weg: die Längen bleiben als normale Abschnitte stehen
      const gruppen = new Map();
      for (const q of g) {
        const u = umrissSumme(q, this.elemente), aus = new Set(q.seitenAus || []);
        for (const i of schenkelListe(q)) {
          let w = u.werte[i];
          if (w == null || aus.has(i)) continue;
          for (const v of this.variantenAn(q, i, el)) w -= v.abw.laenge > 0 ? v.abw.laenge : w; // v81: dieser Teil der Seite hat andere Maße
          const laenge = Math.round(w * 1000) / 1000, lage = q.seitenName?.[i] || '';
          if (!(laenge > 0)) continue;
          const k = laenge + '|' + lage;
          if (gruppen.has(k)) gruppen.get(k).stueck++; else gruppen.set(k, { stueck: 1, laenge, ...(lage ? { lage } : {}) });
        }
      }
      eintragen(el, [...gruppen.values()]);
    }
    for (const v of this.elemente) {
      if (!v.abw) continue;
      const q = this.elemente.find(x => x.gid === v.abw.q && istUmriss(x));
      if (!q || !istBauteil(v)) { delete v.abw; continue; }
      const w = umrissSumme(q, this.elemente).werte[v.abw.i], lage = q.seitenName?.[v.abw.i];
      const laenge = w > 0 ? Math.min(w, v.abw.laenge > 0 ? v.abw.laenge : w) : 0;
      eintragen(v, laenge > 0 ? [{ stueck: 1, laenge, ...(lage ? { lage } : {}) }] : []);
    }
  }
  // ---------- v81 (Stefan, 27.12.2026): Namen und abweichende Maße je Seite ----------
  /** Name einer Seite (z. B. OG, Traufe links); er wandert als Lage mit der Länge an das Kantteil */
  seiteNameSetzen(el, i, name) {
    const neu = String(name || '').trim().slice(0, 40);
    if ((el.seitenName?.[i] || '') === neu) return;
    this._sichern();
    el.seitenName = { ...(el.seitenName || {}) };
    if (neu) el.seitenName[i] = neu; else delete el.seitenName[i];
    this._geaendert();
  }
  /** Kantteile, die ihre Längen aus dieser Skizze bekommen */
  profileAn(q) { return q.grundrissKey ? this.elemente.filter(el => el.laengenVon === q.grundrissKey && istBauteil(el)) : []; }
  /**
   * Teile mit anderen Maßen auf Seite i der Skizze q (haupt: nur die zu diesem Kantteil).
   * Sie tragen varianteVon (= vid des Kantteils, für die Nummer 3a) und abw { q: gid der Skizze, i: Seite, laenge: m oder null = ganze Seite }.
   */
  variantenAn(q, i, haupt = null) {
    return q.gid ? this.elemente.filter(v => v.abw?.q === q.gid && v.abw.i === +i && (!haupt || (haupt.vid && v.varianteVon === haupt.vid))) : [];
  }
  /** Andere Maße (cm je Schenkelnummer des Kantteils) auf Seite i: neues Teil anlegen oder das vorhandene ändern. laenge: m oder null = ganze Seite */
  varianteSetzen(q, i, haupt, masse, laenge = null) {
    if (!this.elemente.includes(q) || !this.elemente.includes(haupt)) return null;
    let v = this.variantenAn(q, i, haupt)[0];
    this._sichern();
    if (v) {
      const l = schenkelListe(v), lh = schenkelListe(haupt);
      v.masse = Object.fromEntries(lh.map((n, k) => [l[k], masse[n]]).filter(([n, x]) => n != null && x > 0));
      delete v.masseHand;
      v.abw = { ...v.abw, laenge };
    } else {
      q.gid ||= ansichtSchluessel(); haupt.vid ||= ansichtSchluessel();
      v = JSON.parse(JSON.stringify(haupt));
      if (v.typ === 'strich') { const f = bauteilForm(haupt); Object.assign(v, { typ: 'linienzug', punkte: f.punkte.map(x => [x[0], x[1]]), rund: [...f.rund], ohneMass: [] }); if (!v.rund.length) delete v.rund; delete v.druck; }
      for (const k of ['vid', 'laengenVon', 'ansichtKey', 'ansichtVon', 'masseHand', 'zOff', 'mOff', 'wOff', 'teilung', 'konischMasse', 'detail', 'lage', 'lageVonSeite']) delete v[k];
      Object.assign(v, { kantteil: true, masse: { ...masse }, varianteVon: haupt.vid, abw: { q: q.gid, i: +i, laenge } });
      this.elemente.push(v);
    }
    this._massstab(v);
    this._rahmenCache = new WeakMap();
    this._geaendert(); // Längen eintragen und zeichnen, danach steht fest, was belegt ist
    if (!v.gestellt) this._freiStellen(v, haupt);
    return v;
  }
  /** Neues Teil an den nächsten freien Platz neben seinem Kantteil stellen, sonst auf das nächste Blatt */
  _freiStellen(v, haupt) {
    v.gestellt = true;
    const r = rahmenVon(v, this), h = rahmenVon(haupt, this), rand = 90, b = Math.max(r.maxX - r.minX + 2 * rand, 420), ho = r.maxY - r.minY + 2 * rand + 230;
    const fremd = (l) => l.el !== v;
    const voll = [...this.elemente.filter(x => x !== v && x.typ !== 'bild').map(x => this._rahmen(x)), ...this._mLabels.filter(fremd), ...this._wLabels.filter(fremd), ...this._sLabels, ...this._zLabels.filter(fremd).map(l => l.kasten || l)];
    const sn = Math.max(0, Math.floor(h.minY / SEITE));
    for (let s = sn; s <= sn + 3; s++) {
      let best = null;
      for (let y = s * SEITE + KOPF_HOEHE + 20; y + ho <= s * SEITE + BLATT_HOEHE - 60; y += 40) for (let x = 30; x + b <= BLATT_BREITE - 30; x += 40) {
        const d = Math.hypot(x + rand - h.minX, y + rand - h.minY);
        if ((best && d >= best.d) || voll.some(q => ueberlappt(q, { minX: x, maxX: x + b, minY: y, maxY: y + ho }, 20))) continue;
        best = { x, y, d };
      }
      if (!best) continue;
      verschieben(v, Math.round(best.x + rand - r.minX), Math.round(best.y + rand - r.minY));
      break;
    }
    this._rahmenCache = new WeakMap();
    this._geaendert();
  }
  // v75: Markierung aufteilen in Skizze (auch mehrere Linien) und Kantteile. Einzelne gerade Linien neben einem
  // Kantteil mit mehreren Schenkeln gehören zur Skizze, auch wenn sie nicht eigens als Skizze gekennzeichnet sind.
  _skizzeUndTeile() {
    const g = this.auswahl.filter(istUmriss);
    let teile = this.auswahl.filter(istBauteil);
    if (g.length + teile.length !== this.auswahl.length) return null;
    const linien = teile.filter(el => schenkelListe(el).length === 1 && !el.name && !el.konisch && !(el.laenge > 0) && !el.abschnitte);
    if (linien.length && teile.some(el => schenkelListe(el).length > 1)) { g.push(...linien); teile = teile.filter(el => !linien.includes(el)); }
    return g.length && teile.length ? { g, teile } : null;
  }
  /** 'moeglich': Skizze (eine oder mehrere Linien) und mindestens ein freies Kantteil markiert. 'verbunden': Markierung enthält eine Zuordnung. */
  auswahlGrundriss() {
    const keys = new Set(this.elemente.filter(el => el.grundrissKey && istUmriss(el)).map(el => el.grundrissKey));
    const benutzt = new Set(this.elemente.filter(el => el.laengenVon && keys.has(el.laengenVon)).map(el => el.laengenVon));
    if (this.auswahl.some(el => (el.laengenVon && keys.has(el.laengenVon)) || (el.grundrissKey && benutzt.has(el.grundrissKey)))) return 'verbunden';
    return this._skizzeUndTeile() ? 'moeglich' : null;
  }
  /** ja: die markierten Kantteile bekommen ihre Längen aus dem markierten Grundriss. nein: Zuordnungen der Markierung lösen. Anzahl Teile. */
  auswahlGrundrissSetzen(ja) {
    if (!ja) {
      const keys = new Set(this.auswahl.map(el => el.grundrissKey).filter(Boolean));
      const teile = this.elemente.filter(el => el.laengenVon && (this.auswahl.includes(el) || keys.has(el.laengenVon)));
      if (!teile.length) return 0;
      this._sichern();
      for (const el of teile) delete el.laengenVon;
      for (const v of this.elemente) if (v.abw && teile.some(el => el.vid && el.vid === v.varianteVon)) delete v.abw; // v81: die Längen bleiben stehen
      this._auswahlMelden(); this._geaendert();
      return teile.length;
    }
    if (this.auswahlGrundriss() !== 'moeglich') return 0;
    const { g, teile } = this._skizzeUndTeile();
    this._sichern();
    const key = g.find(el => el.grundrissKey)?.grundrissKey || ansichtSchluessel();
    for (const el of g) {
      if (istBauteil(el)) {
        // bisher als Kantteil gezählte Linie: ihr Maß wird Seitenlänge, ohne Komma Zentimeter, mit Komma Meter (wie bei Längen üblich)
        const w = el.masse || {}, hand = el.masseHand || {};
        el.kantteil = false;
        delete el.masse; delete el.masseHand;
        el.seiten = { ...(el.seiten || {}) }; el.seitenHand = { ...(el.seitenHand || {}) };
        for (const [i, x] of Object.entries(w)) { el.seiten[i] = Number.isInteger(x) ? x / 100 : x; if (hand[i]) el.seitenHand[i] = hand[i]; }
      }
      el.summe = true; // Seitenmaße in Metern gehören dazu
      el.grundrissKey = key;
    }
    for (const el of teile) el.laengenVon = key;
    this._auswahlMelden(); this._geaendert();
    return teile.length;
  }

  /**
   * v54: Frei geschriebene Zahl (gehört zu keinem Teil) durch Druckschrift ersetzen: die Striche gehen, ein Text mit der
   * Zahl steht an ihrer Stelle. Ein Zurück-Schritt bringt die Handschrift wieder.
   */
  zahlAlsText(striche, text) {
    if (!striche.length || !striche.every(s => this.elemente.includes(s))) return false;
    let minX = Infinity, minY = Infinity, maxY = -Infinity;
    for (const s of striche) for (const q of s.punkte) { minX = Math.min(minX, q[0]); minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]); }
    const weg = new Set(striche);
    this._sichern();
    this.elemente = this.elemente.filter(x => !weg.has(x));
    this.elemente.push({ typ: 'text', x: minX, y: minY, text: String(text), farbe: striche[0].farbe || this.farbe, groesse: Math.round(Math.min(130, Math.max(45, (maxY - minY) * 0.9))) });
    this._geaendert();
    return true;
  }

  // ---------- Zweite Ansicht eines Blechs (v54) ----------
  /** 'moeglich': zwei freie Kantteile markiert. 'verbunden': ein Teil der Markierung gehört zu einem Paar. Sonst null. */
  auswahlAnsicht() {
    const paare = ansichtenVon(this.elemente), seiten = new Set(paare.values());
    if (this.auswahl.some(el => paare.has(el) || seiten.has(el))) return 'verbunden';
    const teile = this.auswahl.filter(istBauteil);
    return teile.length === 2 && this.auswahl.length === 2 ? 'moeglich' : null;
  }
  /**
   * ja: die zwei markierten Kantteile werden ein Blech. Querschnitt ist das Teil mit mehr Schenkeln (bei Gleichstand das
   * zuerst gezeichnete), das andere die Seitenansicht. nein: Paare der Markierung lösen. Gibt den Querschnitt zurück.
   */
  auswahlAnsichtSetzen(ja) {
    const paare = ansichtenVon(this.elemente);
    if (!ja) {
      const betroffen = [...paare].filter(([h, sa]) => this.auswahl.includes(h) || this.auswahl.includes(sa));
      if (!betroffen.length) return null;
      this._sichern();
      for (const [h, sa] of betroffen) { delete h.ansichtKey; delete sa.ansichtVon; }
      this._auswahlMelden(); this._geaendert();
      return betroffen[0][0];
    }
    if (this.auswahlAnsicht() !== 'moeglich') return null;
    const [a, b] = [...this.auswahl].sort((x, y) => this.elemente.indexOf(x) - this.elemente.indexOf(y));
    const [haupt, seite] = schenkelListe(b).length > schenkelListe(a).length ? [b, a] : [a, b];
    this._sichern();
    delete haupt.ansichtVon; delete seite.ansichtKey;
    haupt.ansichtKey = ansichtSchluessel(); seite.ansichtVon = haupt.ansichtKey;
    this._auswahlMelden(); this._geaendert();
    return haupt;
  }
  /** Querschnitt und Seitenansicht eines Paars tauschen (Markierung enthält ein Paar) */
  auswahlAnsichtTauschen() {
    const paar = [...ansichtenVon(this.elemente)].find(([h, sa]) => this.auswahl.includes(h) || this.auswahl.includes(sa));
    if (!paar) return false;
    const [h, sa] = paar;
    this._sichern();
    sa.ansichtKey = h.ansichtKey; delete sa.ansichtVon; h.ansichtVon = sa.ansichtKey; delete h.ansichtKey;
    this._auswahlMelden(); this._geaendert();
    return true;
  }

  // ---------- Biegewinkel an der grauen Scheibe ändern (v45) ----------
  /** Lässt sich an diesem Teil ein Winkel setzen? Gerade Züge immer, Freihand-Teile ohne Rundung auch (sie werden dabei gerade). */
  winkelAenderbar(el) {
    if (this.schenkelTabelle(el)) return true;
    if (!el || !istBauteil(el)) return false;
    // v52: auch Teile mit runder Biegung (frei gezeichnet oder Vorlage): die spitzen Ecken lassen sich ändern
    const f = bauteilForm(el);
    if (el.typ !== 'strich' && !(f.rund?.length)) return false;
    return f.punkte?.length >= 3;
  }
  /** Biegewinkel (0 = gerade, 90 = rechter Winkel, 180 = Umschlag, v60) an der Ecke setzen. Alles hinter der Ecke dreht mit, die Maße bleiben. */
  biegewinkelSetzen(el, ecke, grad) {
    if (!this.elemente.includes(el) || !this.winkelAenderbar(el) || !(grad >= 1 && grad <= 180)) return false;
    const steil = grad > UMSCHLAG_AB && grad < 180 && !bauteilForm(el).rund?.length; // v81: das kann die Maschine nur als Umschlag
    if (steil) grad = 180;
    if (grad >= 180 && bauteilForm(el).rund?.length) return false; // Umschlag nur bei geraden Zügen
    this._sichern();
    const form = bauteilForm(el);
    if (form.rund?.length) {
      // v52: Teil mit runder Biegung: alles hinter der Ecke dreht starr um die Ecke mit (Bögen bleiben, wie sie sind)
      const pts = form.punkte.map(q => [q[0], q[1]]);
      const a = pts[ecke - 1], c = pts[ecke], b = pts[ecke + 1];
      const gesperrt = form.rund.some(r => ecke >= r - 1 && ecke <= r + 1);
      if (!a || !b || gesperrt) { this._geaendert(); return false; }
      const d1 = [c[0] - a[0], c[1] - a[1]], d2 = [b[0] - c[0], b[1] - c[1]];
      const jetzt = Math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1[0] * d2[0] + d1[1] * d2[1]);
      const dreh = (jetzt < 0 ? -1 : 1) * grad * Math.PI / 180 - jetzt, co = Math.cos(dreh), si = Math.sin(dreh);
      // v61: die Seite mit mehr Blech bleibt liegen, die kürzere dreht um die Ecke
      const lang = (von, bis) => { let l = 0; for (let k = von; k < bis; k++) l += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]); return l; };
      if (lang(ecke, pts.length - 1) > lang(0, ecke) + 0.5) {
        for (let k = 0; k < ecke; k++) {
          const x = pts[k][0] - c[0], y = pts[k][1] - c[1];
          pts[k] = [Math.round((c[0] + x * co + y * si) * 10) / 10, Math.round((c[1] - x * si + y * co) * 10) / 10];
        }
      } else for (let k = ecke + 1; k < pts.length; k++) {
        const x = pts[k][0] - c[0], y = pts[k][1] - c[1];
        pts[k] = [Math.round((c[0] + x * co - y * si) * 10) / 10, Math.round((c[1] + x * si + y * co) * 10) / 10];
      }
      if (el.typ === 'strich') { el.typ = 'linienzug'; el.rund = [...form.rund]; el.ohneMass = []; }
      el.punkte = pts;
      this._rahmenCache = new WeakMap();
      this._geaendert();
      this.zeichnen();
      return true;
    }
    if (el.typ === 'strich') { // Freihand-Teil: zum geraden Zug machen, Schenkel und Maße bleiben an ihrer Stelle
      const f = bauteilForm(el);
      el.punkte = f.punkte.map(q => [q[0], q[1]]);
      el.typ = 'linienzug'; el.ohneMass = [];
      delete el.rund;
    }
    const t = this.schenkelTabelle(el);
    const s = t?.schenkel.find(x => x.ab === ecke && !x.umschlag && x.winkel != null)
      || t?.schenkel.find(x => x.umschlag && x.ab === ecke + 1 && (el.ohneMass || []).includes(ecke)); // v67: Scheibe 180 am Umschlag
    if (!s) { this._geaendert(); return false; }
    const ende = knickAendern(t.schenkel, t.schenkel.indexOf(s), () => { if (grad >= 180) { s.umschlag = true; s.winkel = 0; } else { s.umschlag = false; delete s.spalt; s.winkel = 180 - grad; } });
    return this.schenkelTabelleSetzen(el, t.schenkel, true, ende) && (steil ? 'umschlag' : true);
  }
  /** v68: Umschlag an der Scheibe (ecke = Anfang des Verbinders) plan aufliegend (ohne Spalt) oder offen setzen */
  umschlagPlanSetzen(el, ecke, plan) {
    const t = this.elemente.includes(el) ? this.schenkelTabelle(el) : null;
    const s = t?.schenkel.find(x => x.umschlag && x.ab === ecke + 1);
    if (!s || (s.spalt < PLAN_GRENZE) === !!plan) return false;
    s.spalt = plan ? PLAN_SPALT : UMSCHLAG_SPALT;
    const mOff = el.mOff;
    const ok = this.schenkelTabelleSetzen(el, t.schenkel);
    if (ok && !plan) this._umschlagSpalt(el); // v71
    if (ok && mOff) el.mOff = mOff;
    return ok;
  }
  /**
   * v68 (Stefan, 20.12.2026): Die Zeichnung folgt den Maßen. Haben mindestens zwei Schenkel ein gedrucktes Maß, bekommen sie
   * Längen im Verhältnis ihrer Maße; Winkel und Gesamtgröße bleiben, das Teil bleibt an seiner Stelle (Mitte).
   * Sehr kurze Schenkel bleiben sichtbar (MASSSTAB_MIN). Stehen geschriebene Zahlen am Teil, nur wenn die Handschrift stehen
   * bleiben soll (handFolgt, Schalter "Druck" aus, v81): dann wandern sie mit ihrem Schenkel.
   */
  _massstab(el) {
    if (!el) return false;
    const hand = Object.entries(el.masseHand || {}).filter(([, sids]) => Array.isArray(sids) && sids.length);
    const vor = hand.map(([i]) => schenkelStrecke(el, +i)?.m), segVor = hand.length ? schenkelListe(el) : null;
    const a = this._massstabLaengen(el), b = this._umschlagSpalt(el);
    if ((a || b) && hand.length && schenkelListe(el).length === segVor.length) hand.forEach(([i, sids], n) => {
      const m = schenkelStrecke(el, +i)?.m;
      if (!m || !vor[n]) return;
      const dx = Math.round((m[0] - vor[n][0]) * 10) / 10, dy = Math.round((m[1] - vor[n][1]) * 10) / 10;
      for (const s of this.elemente) if (s.sid && sids.includes(s.sid)) verschieben(s, dx, dy);
    });
    return a || b;
  }
  /** v81 (Stefan, 27.12.2026): Zeichnung an die Maße anpassen, auch wenn die Handschrift stehen bleibt. Ein Zurück-Schritt. */
  massstabHand(el) {
    if (!this.elemente.includes(el) || zuschnitt(el, this.elemente).fehlend) return false; // erst wenn alle Maße da sind, sonst rückt das Teil beim Schreiben weg
    const vor = this._stand();
    if (!this._massstab(el)) return false;
    this.verlauf.push(vor); this.zukunft = [];
    this._rahmenCache = new WeakMap();
    this._geaendert();
    return true;
  }
  _handSperrt(el) { return !this.handFolgt && Object.keys(el.masseHand || {}).length > 0; }
  /** v71 (Stefan, 20.12.2026): offener Umschlag mit 3 mm Spalt im Maßstab des Teils (siehe winkel.js umschlagNachMass) */
  _umschlagSpalt(el) {
    if (!el || el.kantteil === false || !el.ohneMass?.length || this._handSperrt(el) || !this.schenkelTabelle(el)) return false;
    const z = umschlagNachMass(el.punkte, el.ohneMass, el.masse);
    if (!z) return false;
    el.punkte = z.punkte; el.ohneMass = z.ohneMass;
    return true;
  }
  _massstabLaengen(el) {
    if (!el || el.kantteil === false || this._handSperrt(el)) return false;
    const t = this.schenkelTabelle(el);
    if (!t) return false;
    const seg = schenkelSegmente(t.schenkel);
    const paare = t.schenkel.map((s, k) => ({ s, m: el.masse?.[seg[k]] })).filter(x => x.m > 0 && !x.s.ohne && x.s.laenge > 0);
    if (paare.length < 2) return false;
    const frei = paare.filter(x => x.s.laenge > MASSSTAB_MIN + 0.5), basis = frei.length ? frei : paare;
    const k = basis.reduce((a, x) => a + x.s.laenge, 0) / basis.reduce((a, x) => a + x.m, 0);
    let neu = false;
    for (const x of paare) {
      const l = Math.max(MASSSTAB_MIN, Math.round(x.m * k * 10) / 10);
      x.soll = l;
    }
    // v81: kurzer Umschlag (1 an 2): der kleinere Schenkel bleibt auch gezeichnet kürzer, sonst ragt er über den Nachbarn hinaus
    for (const x of paare) {
      const v = x.s.umschlag ? paare.find(y => y.s === t.schenkel[t.schenkel.indexOf(x.s) - 1]) : null;
      if (!v || x.m === v.m) continue;
      const [kl, gr] = x.m < v.m ? [x, v] : [v, x];
      if (kl.soll <= MASSSTAB_MIN) kl.soll = Math.min(kl.soll, Math.round(gr.soll * Math.max(0.5, kl.m / gr.m) * 10) / 10);
    }
    for (const x of paare) if (Math.abs(x.soll - x.s.laenge) > 1) { x.s.laenge = x.soll; neu = true; }
    if (!neu) return false;
    const z = schenkelZuZug(el.punkte[0], t.schenkel);
    if (z.punkte.length !== el.punkte.length) return false;
    const mitte = (P) => { const xs = P.map(q => q[0]), ys = P.map(q => q[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; };
    const a = mitte(el.punkte), b = mitte(z.punkte), dx = a[0] - b[0], dy = a[1] - b[1];
    el.punkte = z.punkte.map(q => [Math.round((q[0] + dx) * 10) / 10, Math.round((q[1] + dy) * 10) / 10]);
    el.ohneMass = z.ohneMass;
    return true;
  }
  /** Nächste Winkelscheibe zu p (für den geschriebenen Winkel) */
  winkelNahe(p, maxAbstand) {
    let best = null;
    for (const l of this._wLabels || []) {
      if (!l.el || !this.winkelAenderbar(l.el)) continue;
      const d = Math.hypot(p[0] - (l.minX + l.maxX) / 2, p[1] - (l.minY + l.maxY) / 2);
      if (d < maxAbstand && (!best || d < best.d)) best = { el: l.el, ecke: l.ecke, grad: l.grad, d };
    }
    return best;
  }

  // Fertige Elemente (z. B. Standarddetail) in die Mitte der Ansicht setzen und markieren
  einfuegen(elemente) {
    if (!elemente.length) return;
    elemente.forEach(el => this._umschlagSpalt(el)); // v71
    const r = this.canvas.getBoundingClientRect(), v = this.view;
    let mx = (r.width / 2 - v.ox) / v.s, my = (r.height / 2 - v.oy) / v.s;
    mx = Math.min(Math.max(mx, 300), BLATT_BREITE - 300);
    const seite = Math.max(0, Math.floor(my / SEITE));
    my = Math.min(Math.max(my, seite * SEITE + KOPF_HOEHE + 300), seite * SEITE + BLATT_HOEHE - 300);
    const rahmen = elemente.map(el => rahmenVon(el, this)).reduce((a, b) => ({ minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) }));
    const dx = mx - (rahmen.minX + rahmen.maxX) / 2, dy = my - (rahmen.minY + rahmen.maxY) / 2;
    elemente.forEach(el => verschieben(el, dx, dy));
    this._sichern();
    this.elemente.push(...elemente);
    this.auswahl = [...elemente];
    this._geaendert();
  }

  /**
   * v67 (Stefan, 18.12.2026): Korrekturstift setzt am Ende eines vorhandenen geraden Profils an: Der neue Strich wird
   * sofort ein Teil dieses Profils (ein Zurück-Schritt). Nicht im Grundriss-Modus und nicht an Grundrissen.
   * @returns {object|null} das Profil, an das der Strich angehängt wurde
   */
  _ansetzen(form) {
    const gerade = (x) => (x.typ === 'linienzug' || x.typ === 'linie') && !x.bogen && !x.rund?.length && x.punkte?.length >= 2;
    if (this.grundriss || !gerade(form)) return null;
    const tol = Math.min(60, Math.max(20, 16 / this.view.s));
    const enden = (x) => [x.punkte[0], x.punkte[x.punkte.length - 1]];
    const nah = (x, y) => enden(x).some(p => enden(y).some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) <= tol));
    const als = (x) => ({ punkte: x.punkte, ohneMass: x.ohneMass, masse: x.masse, masseHand: x.masseHand });
    let haupt = null, stand = { punkte: form.punkte.map(q => [q[0], q[1]]), ohneMass: form.ohneMass || [] };
    const raus = new Set();
    for (const el of [...this.elemente].reverse()) {
      if (!gerade(el) || el.summe || el.kantteil === false || !istBauteil(el) || !nah(el, stand)) continue;
      const z = zuegeVerbinden([als(el), als(stand)], tol);
      if (z.length !== 1) continue;
      if (!haupt) this._sichern();
      const ziel = haupt || el;
      Object.assign(ziel, { typ: 'linienzug', punkte: z[0].punkte, ohneMass: z[0].ohneMass, masse: z[0].masse, masseHand: z[0].masseHand });
      delete ziel.mOff; delete ziel.wOff; delete ziel.detail;
      if (haupt) raus.add(el); else haupt = el;
      stand = haupt;
    }
    if (!haupt) return null;
    if (raus.size) { this.elemente = this.elemente.filter(x => !raus.has(x)); this.auswahl = this.auswahl.filter(x => !raus.has(x)); }
    this._lWahl = null;
    this._rahmenCache = new WeakMap();
    this._geaendert();
    return haupt;
  }

  /** Ecken aller Kantteile: an diesen Stellen gibt es die Biegung schon (für _steileKnicke) */
  _knickOrte(elemente) {
    return elemente.filter(el => kannBauteil(el) && el.typ !== 'strich').flatMap(el => el.punkte.slice(1, -1));
  }
  /**
   * v81 (Stefan, 27.12.2026): Neu gezeichnete Biegungen, die die Maschine nicht schafft: über 140 Grad (v83, vorher 145)
   * wird ein Umschlag. Ecken aus alt bleiben unberührt. Eigener Zurück-Schritt: "Zurück" bringt nur die gezeichnete Form wieder.
   */
  _steileKnicke(teile, alt) {
    const bekannt = (q) => alt.some(a => Math.hypot(a[0] - q[0], a[1] - q[1]) < 3);
    const arbeit = [];
    for (const el of teile) {
      const t = this.elemente.includes(el) && istBauteil(el) ? this.schenkelTabelle(el) : null;
      if (!t) continue;
      const n = steileKnicke(t.schenkel, (s) => !bekannt(el.punkte[s.ab]));
      if (n.umschlag || n.winkel) arbeit.push({ el, t, n });
    }
    if (!arbeit.length) return;
    this._sichern();
    for (const { el, t, n } of arbeit) { delete el.wOff; this.schenkelTabelleSetzen(el, t.schenkel, true, n.ankerEnde); this._umschlagSpalt(el); }
    this.hooks.onSteil?.({ umschlag: arbeit.reduce((a, x) => a + x.n.umschlag, 0), winkel: arbeit.reduce((a, x) => a + x.n.winkel, 0) });
  }
  /** Anzahl der Biegungen über 140 Grad an diesem Kantteil. setzen: sie werden Umschläge (Knopf am gelben Dreieck). */
  alsUmschlag(el, setzen = false) {
    const t = this.elemente.includes(el) && istBauteil(el) ? this.schenkelTabelle(el) : null;
    const n = t ? steileKnicke(t.schenkel, () => true, true) : null;
    if (!n?.umschlag) return 0;
    if (setzen) { this._sichern(); delete el.wOff; this.schenkelTabelleSetzen(el, t.schenkel, true, n.ankerEnde); this._umschlagSpalt(el); this.zeichnen(); }
    return n.umschlag;
  }

  _hinzu(el) {
    if (el.typ !== 'strich') this._lWahl = null; // neues Teil gezeichnet: Auswahl für die Länge endet
    // v52: Zeichenmodus Grundriss: neue Linien sind Grundriss (kein Kantteil), Seitenlängen in Metern
    if (this.grundriss && el.kantteil == null && kannBauteil(el)) { el.kantteil = false; el.summe = true; }
    this._sichern();
    this.elemente.push(el);
    this._geaendert();
  }

  textSetzen(x, y, text, vorhandenes = null) {
    const t = (text || '').replace(/\s+$/, '');
    if (vorhandenes) {
      this._sichern();
      const i = this.elemente.indexOf(vorhandenes);
      if (i >= 0) {
        if (t) this.elemente[i] = { ...vorhandenes, text: t };
        else this.elemente.splice(i, 1);
      }
      this._geaendert();
    } else if (t) {
      this._hinzu({ typ: 'text', x, y, text: t, farbe: this.farbe, groesse: TEXTGROESSEN[this.staerke] });
    }
  }

  rueckgaengig() {
    if (!this.verlauf.length) return;
    this.auswahl = []; this._auswahlMelden();
    this.zukunft.push(this._stand());
    this._standLaden(this.verlauf.pop());
    this._geaendert();
  }

  wiederholen() {
    if (!this.zukunft.length) return;
    this.auswahl = []; this._auswahlMelden();
    this.verlauf.push(this._stand());
    this._standLaden(this.zukunft.pop());
    this._geaendert();
  }

  leeren() {
    if (!this.elemente.length) return;
    this.auswahl = []; this._auswahlMelden();
    this._sichern();
    this.elemente = [];
    this.messen = null;
    this._geaendert();
  }

  laden(daten) {
    this.auswahl = []; this._auswahlMelden();
    this.elemente = Array.isArray(daten?.elemente) ? daten.elemente : [];
    // v62: versteckte Mini-Schenkel aus älteren Zeichnungen entfernen (siehe zugPutzen)
    for (const el of this.elemente) if (el.typ === 'linienzug' && !el.bogen && !el.rund?.length && el.kantteil !== false) zugPutzen(el);
    delete this.kopf.zuschnitt; delete this.kopf.blechdicke; // v75, v78: gehören zur Zeichnung, nicht zur vorigen
    if (daten?.kopf) this.kopf = { ...this.kopf, ...daten.kopf };
    this.bilder = { ...(daten?.bilder || {}) };
    this.messen = daten?.messen?.proMeter > 0 ? { proMeter: daten.messen.proMeter, text: String(daten.messen.text || '') } : null;
    this._bildCache.clear();
    this.verlauf = []; this.zukunft = [];
    this.hooks.onZustand?.();
    this.zeichnen();
  }

  // ---------- v70 (Stefan, 20.12.2026): Messen im Plan ----------
  /** Länge auf dem Blatt als Text in Metern; ohne Maßstab leer */
  messText(l) {
    const pm = this.messen?.proMeter;
    if (!(pm > 0)) return '';
    return (l / pm).toFixed(2).replace('.', ',') + ' m';
  }
  /** Maßstab setzen: proMeter = Blatt-Einheiten je Meter in der Wirklichkeit. Alle gemessenen Strecken rechnen neu. */
  massstabSetzen(proMeter, text = '') {
    if (!(proMeter > 0)) return false;
    this._sichern();
    this.messen = { proMeter, text };
    for (const el of this.elemente) if (el.gemessen) el.text = this.messText(Math.hypot(el.punkte[1][0] - el.punkte[0][0], el.punkte[1][1] - el.punkte[0][1]));
    this._geaendert();
    this.zeichnen();
    return true;
  }
  gemessene() { return this.elemente.filter(el => el.gemessen); }
  /** Summe der gemessenen Strecken in Metern (ohne Maßstab null) */
  messSumme(ohne = null) {
    const pm = this.messen?.proMeter;
    if (!(pm > 0)) return null;
    const teile = this.gemessene().filter(el => !ohne?.has(el));
    return { anzahl: teile.length, meter: teile.reduce((s, el) => s + Math.hypot(el.punkte[1][0] - el.punkte[0][0], el.punkte[1][1] - el.punkte[0][1]) / pm, 0) };
  }
  /** Plan mit bekannter Papiergröße (aus einem PDF): Blatt-Einheiten je Meter Papier */
  planPapier() {
    const b = this.elemente.find(el => el.typ === 'bild' && el.papier > 0);
    return b ? b.w / b.papier : null;
  }

  daten() {
    const genutzt = new Set(this.elemente.filter(e => e.typ === 'bild').map(e => e.bild));
    // auch Bilder aus dem Rückgängig-Verlauf behalten, solange die App offen ist
    const bilder = {};
    for (const id of genutzt) if (this.bilder[id]) bilder[id] = this.bilder[id];
    // v75: die Einstellung zum Zuschnitt geht mit, damit die Zeichnung auf jedem Gerät gleich rechnet
    const kopf = this.elemente.some(istBauteil) ? { ...this.kopf, zuschnitt: this.zuschnittEinstellung() } : this.kopf;
    return { version: 2, blatt: [BLATT_BREITE, BLATT_HOEHE], kopf, bilder, elemente: this.elemente, ...(this.messen ? { messen: this.messen } : {}) };
  }

  istLeer() { return this.elemente.length === 0; }

  // teil = true (Reiben): Freihandstriche nur an der berührten Stelle auftrennen
  _radieren(p, teil = false, akt = this.aktuell) {
    const tol = Math.max(12 / this.view.s, 8);
    for (let i = this.elemente.length - 1; i >= 0; i--) {
      if (!istFlaeche(this.elemente[i]) && this._trifft(this.elemente[i], p, tol)) {
        if (!akt.geloescht) { this._sichern(); akt.geloescht = true; }
        const el = this.elemente[i];
        const reste = teil ? this._strichTeilen(el, p, tol * 1.3) : null;
        if (reste) this.elemente.splice(i, 1, ...reste);
        else this.elemente.splice(i, 1);
        this.zeichnen();
        return;
      }
    }
  }

  // Freihandstrich um p herum auftrennen. Ergebnis: die Reststücke, oder null = ganzes Element löschen.
  // Geschriebene Zahlen (sid) und bemaßte Teile bleiben ganz, sonst hinge das Maß an einem Rest.
  _strichTeilen(el, p, r) {
    if (el.typ !== 'strich' || el.sid || Object.keys(el.masse || {}).length) return null;
    // Punkte so dicht setzen, dass der Schnitt sauber wird
    const dicht = [el.punkte[0]];
    for (let k = 1; k < el.punkte.length; k++) {
      const a = el.punkte[k - 1], b = el.punkte[k];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (r / 3)));
      for (let j = 1; j <= n; j++) dicht.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n, (a[2] ?? 0.5) + ((b[2] ?? 0.5) - (a[2] ?? 0.5)) * j / n]);
    }
    const stuecke = [];
    let lauf = [];
    for (const q of dicht) {
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) <= r) { if (lauf.length) stuecke.push(lauf); lauf = []; }
      else lauf.push(q);
    }
    if (lauf.length) stuecke.push(lauf);
    const lang = (pts) => { let l = 0; for (let k = 1; k < pts.length; k++) l += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); return l; };
    const rund = (q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10, Math.round((q[2] ?? 0.5) * 100) / 100];
    // Krümel unter einer Strichbreite fallen weg
    return stuecke.filter(st => st.length >= 2 && lang(st) > Math.max(el.breite, 6)).map(st => {
      const { masse, masseHand, ...rest } = el;
      return { ...rest, punkte: st.map(rund) };
    });
  }

  _trefferText(p) {
    for (let i = this.elemente.length - 1; i >= 0; i--) {
      const el = this.elemente[i];
      if ((el.typ === 'text' || el.typ === 'mass') && this._trifft(el, p, 10 / this.view.s)) return el;
    }
    return null;
  }

  _textMasse(el) {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `${el.groesse}px sans-serif`;
    const zeilen = el.text.split('\n');
    const w = Math.max(...zeilen.map(z => ctx.measureText(z).width));
    ctx.restore();
    return { w, h: zeilen.length * el.groesse * 1.2 };
  }

  _trifft(el, p, tol) {
    const t = tol + (el.breite || 0) / 2;
    switch (el.typ) {
      case 'bild': case 'verwahrung': {
        const w = -(el.winkel || 0), dx = p[0] - el.cx, dy = p[1] - el.cy;
        const lx = dx * Math.cos(w) - dy * Math.sin(w), ly = dx * Math.sin(w) + dy * Math.cos(w);
        return Math.abs(lx) < el.w / 2 + tol && Math.abs(ly) < el.h / 2 + tol;
      }
      case 'strich': case 'linie': case 'linienzug': case 'vieleck': case 'pfeil': case 'mass': {
        const pts = el.rund?.length ? zugDicht(el.punkte, el.rund) : el.punkte;
        if (pts.length === 1) return Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) < t;
        for (let i = 1; i < pts.length; i++) if (abstandPunktStrecke(p, pts[i - 1], pts[i]) < t) return true;
        if (el.typ === 'vieleck' && abstandPunktStrecke(p, pts[pts.length - 1], pts[0]) < t) return true;
        return false;
      }
      case 'kreis':
        return Math.abs(Math.hypot(p[0] - el.cx, p[1] - el.cy) - el.r) < t;
      case 'ellipse': {
        const w = -(el.winkel || 0), dx = p[0] - el.cx, dy = p[1] - el.cy;
        const lx = dx * Math.cos(w) - dy * Math.sin(w), ly = dx * Math.sin(w) + dy * Math.cos(w);
        const nx = lx / (el.rx || 1), ny = ly / (el.ry || 1);
        const d = Math.hypot(nx, ny);
        return Math.abs(d - 1) * Math.min(el.rx, el.ry) < t;
      }
      case 'text': {
        const m = this._textMasse(el);
        const w = -(el.winkel || 0), dx = p[0] - el.x, dy = p[1] - el.y;
        const lx = dx * Math.cos(w) - dy * Math.sin(w), ly = dx * Math.sin(w) + dy * Math.cos(w);
        return lx > -tol && lx < m.w + tol && ly > -tol && ly < m.h + tol;
      }
    }
    return false;
  }

  // ---------- Zeichnen ----------
  _planen() {
    if (this._geplant) return;
    this._geplant = true;
    requestAnimationFrame(() => { this._geplant = false; this.zeichnen(); });
  }

  /**
   * Zeichnet die Fläche. Tempo: Während eines Strichs (auch Lasso, Form) ändert sich am Bestand
   * nichts, deshalb wird er einmal als Bild abgelegt und je Bewegung nur der neue Strich darüber
   * gezeichnet. Beim Verschieben/Zoomen voller Blätter wird das Bild mitbewegt und der Bestand
   * nur alle 200 ms frisch gezeichnet.
   */
  zeichnen() {
    const ctx = this.ctx, v = this.view, dpr = this.dpr || 1;
    const a = this.aktuell;
    const live = a && (a.punkte || a.lasso || a.form) ? a : null;
    const jetzt = performance.now();
    const sch = this._schicht;
    const passt = sch && sch.w === this.canvas.width && sch.h === this.canvas.height;
    if (live && passt && sch.fuer === live && sch.s === v.s && sch.ox === v.ox && sch.oy === v.oy) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(sch.bild, 0, 0);
    } else if (this.geste && !live && passt && sch.fuer === 'geste' && this._vollMs > 14 && jetzt - sch.zeit < 200) {
      // Bestand als Bild mitbewegen, gleich danach frisch zeichnen
      const k = v.s / sch.s;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#d9dde3';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.setTransform(k, 0, 0, k, (v.ox - sch.ox * k) * dpr, (v.oy - sch.oy * k) * dpr);
      ctx.drawImage(sch.bild, 0, 0);
      this._spaeterZeichnen(220 - (jetzt - sch.zeit));
      return;
    } else {
      this._bestandZeichnen(ctx);
      this._vollMs = performance.now() - jetzt;
      if (live || (this.geste && this._vollMs > 14)) this._schichtAblegen(live || 'geste');
      else if (sch) sch.fuer = null;
    }
    ctx.setTransform(v.s * dpr, 0, 0, v.s * dpr, v.ox * dpr, v.oy * dpr);
    if (a && a.lasso && a.lasso.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#2f6fb3'; ctx.lineWidth = 2 / v.s; ctx.setLineDash([6 / v.s, 5 / v.s]);
      ctx.beginPath();
      ctx.moveTo(a.lasso[0][0], a.lasso[0][1]);
      for (const q of a.lasso.slice(1)) ctx.lineTo(q[0], q[1]);
      ctx.stroke();
      ctx.restore();
    }
    if (a && a.form) {
      const vor = this._formElement(a.a, a.b, true);
      if (vor) { ctx.save(); ctx.globalAlpha = 0.6; this._element(ctx, vor); ctx.restore(); }
    }
    if (a && a.punkte) {
      if (this.werkzeug === 'korrektur') {
        this._strich(ctx, { punkte: a.punkte, farbe: this.farbe, breite: STAERKEN[this.staerke], druck: false }, 0.45);
      } else {
        this._strich(ctx, { punkte: a.punkte, farbe: this.farbe, breite: STAERKEN[this.staerke], druck: a.stift });
      }
    }
  }

  _schichtAblegen(fuer) {
    const v = this.view;
    let sch = this._schicht;
    if (!sch) sch = this._schicht = { bild: document.createElement('canvas') };
    if (sch.bild.width !== this.canvas.width || sch.bild.height !== this.canvas.height) { sch.bild.width = this.canvas.width; sch.bild.height = this.canvas.height; }
    const c = sch.bild.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.canvas, 0, 0);
    Object.assign(sch, { fuer, s: v.s, ox: v.ox, oy: v.oy, w: this.canvas.width, h: this.canvas.height, zeit: performance.now() });
  }

  // Alles außer dem gerade entstehenden Strich
  _bestandZeichnen(ctx) {
    const v = this.view, dpr = this.dpr || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#d9dde3';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(v.s * dpr, 0, 0, v.s * dpr, v.ox * dpr, v.oy * dpr);
    const seiten = this.anzeigeSeiten(), benutzt = this.benutzteSeiten();
    for (let i = 0; i < seiten; i++) {
      ctx.save();
      ctx.translate(0, i * SEITE);
      ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 12;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, BLATT_BREITE, BLATT_HOEHE);
      ctx.shadowBlur = 0;
      if (this.raster) this._rasterZeichnen(ctx, v.s);
      this._kopfZeichnen(ctx, i, Math.max(benutzt, i + 1), true);
      if (i > 0) {
        ctx.fillStyle = '#5b6470'; ctx.font = 'bold 60px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(`Seite ${i + 1}`, BLATT_BREITE / 2, -SPALT / 2);
      }
      ctx.restore();
    }
    // nur zeichnen, was im Fenster liegt
    const rand = 150;
    this._alleElemente(ctx, true, { minX: -v.ox / v.s - rand, minY: -v.oy / v.s - rand, maxX: (this.canvas.width / dpr - v.ox) / v.s + rand, maxY: (this.canvas.height / dpr - v.oy) / v.s + rand });
    if (this.hinweis && this.elemente.includes(this.hinweis.el)) {
      const { el, i } = this.hinweis;
      const q0 = el.punkte[i], q1 = el.punkte[i + 1];
      ctx.save();
      ctx.strokeStyle = 'rgba(47,111,179,0.45)'; ctx.lineWidth = el.breite + 16 / v.s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.stroke();
      ctx.restore();
    }
    const ar = this.auswahlRahmen();
    if (ar) {
      const rand = 10 / v.s;
      ctx.save();
      ctx.strokeStyle = '#2f6fb3'; ctx.lineWidth = 2 / v.s; ctx.setLineDash([8 / v.s, 6 / v.s]);
      ctx.fillStyle = 'rgba(47,111,179,0.06)';
      ctx.fillRect(ar.minX - rand, ar.minY - rand, ar.maxX - ar.minX + 2 * rand, ar.maxY - ar.minY + 2 * rand);
      ctx.strokeRect(ar.minX - rand, ar.minY - rand, ar.maxX - ar.minX + 2 * rand, ar.maxY - ar.minY + 2 * rand);
      ctx.setLineDash([]);
      const hs = 7 / v.s;
      for (const h of this._anfasser()) {
        ctx.fillStyle = '#ffffff'; ctx.fillRect(h.x - hs, h.y - hs, 2 * hs, 2 * hs);
        ctx.strokeRect(h.x - hs, h.y - hs, 2 * hs, 2 * hs);
      }
      const dg = this._drehGriff();
      ctx.beginPath(); ctx.moveTo(dg.x, dg.y0); ctx.lineTo(dg.x, dg.y + 9 / v.s); ctx.stroke();
      ctx.beginPath(); ctx.arc(dg.x, dg.y, 9 / v.s, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(dg.x, dg.y, 4.5 / v.s, -Math.PI * 0.9, Math.PI * 0.5); ctx.stroke();
      ctx.restore();
    }
    if (ar) this._auswahlMelden(); // Knöpfe folgen Zoom und Verschieben
  }

  _rasterZeichnen(ctx, s) {
    ctx.save();
    ctx.lineWidth = 1 / Math.max(s, 0.3) * 0.6;
    ctx.strokeStyle = '#dde6f0';
    ctx.beginPath();
    for (let x = RASTER; x < BLATT_BREITE; x += RASTER) { ctx.moveTo(x, 0); ctx.lineTo(x, BLATT_HOEHE); }
    for (let y = RASTER; y < BLATT_HOEHE; y += RASTER) { ctx.moveTo(0, y); ctx.lineTo(BLATT_BREITE, y); }
    ctx.stroke();
    ctx.restore();
  }

  _strich(ctx, el, alpha = 1) {
    const p = el.punkte;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = el.farbe;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (!el.druck) {
      ctx.lineWidth = el.breite;
      ctx.beginPath();
      ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < p.length - 1; i++) {
        const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
        ctx.quadraticCurveTo(p[i][0], p[i][1], mx, my);
      }
      if (p.length > 1) ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
      ctx.stroke();
    } else {
      // Stiftdruck: Breite je Abschnitt
      for (let i = 1; i < p.length; i++) {
        const dr = (p[i - 1][2] + p[i][2]) / 2;
        ctx.lineWidth = el.breite * (0.45 + dr * 1.1);
        ctx.beginPath();
        ctx.moveTo(p[i - 1][0], p[i - 1][1]);
        ctx.lineTo(p[i][0], p[i][1]);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Bilder zuerst (Hintergrund), dann alles andere, dann Zuschnitt
  _alleElemente(ctx, bildschirm = false, sicht = null) {
    const drin = (el) => {
      if (!sicht) return true;
      const r = this._rahmen(el), m = (el.breite || 0) + 4;
      return r.maxX + m >= sicht.minX && r.minX - m <= sicht.maxX && r.maxY + m >= sicht.minY && r.minY - m <= sicht.maxY;
    };
    for (const el of this.elemente) if (el.typ === 'bild' && drin(el)) this._element(ctx, el);
    for (const el of this.elemente) if (el.typ !== 'bild' && drin(el)) this._element(ctx, el);
    this._amBildschirm = !!bildschirm;
    this._zuschnittZeichnen(ctx);
    if (bildschirm) { this._handWerteZeichnen(ctx); this._markZeichnen(ctx); }
  }

  // Kontrolle: gelesenen Wert klein in Blau neben die Handschrift (nur auf dem Bildschirm)
  _spaeterZeichnen(ms) {
    if (this._spaeterTimer && this._spaeterZeit <= Date.now() + ms) return;
    clearTimeout(this._spaeterTimer);
    this._spaeterZeit = Date.now() + ms;
    this._spaeterTimer = setTimeout(() => { this._spaeterTimer = null; if (this._schicht && this._schicht.fuer === 'geste') this._schicht.zeit = -1e9; this.zeichnen(); }, Math.max(0, ms));
  }
  /** Blaue Kontrollwerte eines Bauteils wieder 5 s zeigen */
  handWerteZeigen(el) {
    const st = this._handSicht.get(el);
    if (st) st.zeigenBis = Date.now() + HAND_AUSBLENDEN_MS;
    this.zeichnen();
  }
  _handWerteZeichnen(ctx) {
    this._handLabels = [];
    const striche = new Map(this.elemente.filter(x => x.sid).map(x => [x.sid, x]));
    const gr = 15 / this.view.s;
    ctx.save();
    ctx.font = `bold ${gr}px sans-serif`; ctx.textBaseline = 'bottom';
    const jetzt = Date.now();
    for (const el of this.elemente) {
      if (!istBauteil(el)) continue;
      if (!Object.keys(el.masseHand || {}).length) continue;
      // nach vollständigem Z blenden die Werte nach 5 s aus; Antippen zeigt sie wieder
      const z = zuschnitt(el, this.elemente);
      const sig = JSON.stringify(el.masse || {}) + '|' + z.fehlend;
      let st = this._handSicht.get(el);
      if (!st || st.sig !== sig) { st = { sig, seit: jetzt, zeigenBis: 0 }; this._handSicht.set(el, st); }
      let versteckt = false;
      if (!z.fehlend) {
        const bis = Math.max(st.seit + HAND_AUSBLENDEN_MS, st.zeigenBis);
        if (this.handFolgt) versteckt = false; // v81: Schalter Druck aus: die gelesene Zahl bleibt daneben stehen
        else if (jetzt >= bis) versteckt = true;
        else this._spaeterZeichnen(bis - jetzt + 30);
      }
      for (const [i, quelle] of Object.entries(el.masseHand || {})) {
        if (!Array.isArray(quelle) || el.masse?.[i] == null) continue;
        const st = quelle.map(id => striche.get(id)).filter(Boolean);
        if (!st.length) continue;
        let maxX = -Infinity, minY = Infinity;
        for (const s of st) for (const q of s.punkte) { maxX = Math.max(maxX, q[0]); minY = Math.min(minY, q[1]); }
        const t = zahlText(el.masse[i]);
        const w = ctx.measureText(t).width, pad = 4 / this.view.s;
        const x = maxX + 6 / this.view.s, y = minY;
        if (versteckt) {
          // unsichtbar, aber antippbar: zeigt die Werte wieder
          this._handLabels.push({ minX: x - pad, maxX: x + w + pad, minY: y - gr - pad, maxY: y + pad, el, i: +i, versteckt: true });
          continue;
        }
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(x - pad, y - gr - pad, w + 2 * pad, gr + 2 * pad);
        ctx.fillStyle = '#1565c0';
        ctx.fillText(t, x, y);
        this._handLabels.push({ minX: x - pad, maxX: x + w + pad, minY: y - gr - pad, maxY: y + pad, el, i: +i });
      }
    }
    // geschriebene Seitenmaße eines Umrisses (Meter): Kontrollwert bleibt stehen
    for (const el of this.elemente) {
      if (!istUmriss(el)) continue;
      for (const [i, quelle] of Object.entries(el.seitenHand || {})) {
        if (!Array.isArray(quelle) || el.seiten?.[i] == null) continue;
        const st = quelle.map(id => striche.get(id)).filter(Boolean);
        if (st.length !== quelle.length) continue;
        let maxX = -Infinity, minY = Infinity;
        for (const s of st) for (const q of s.punkte) { maxX = Math.max(maxX, q[0]); minY = Math.min(minY, q[1]); }
        const t = seiteText(el, el.seiten[i], true);
        const w = ctx.measureText(t).width, pad = 4 / this.view.s;
        const x = maxX + 6 / this.view.s, y = minY;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(x - pad, y - gr - pad, w + 2 * pad, gr + 2 * pad);
        ctx.fillStyle = '#1565c0';
        ctx.fillText(t, x, y);
        this._handLabels.push({ minX: x - pad, maxX: x + w + pad, minY: y - gr - pad, maxY: y + pad, el, i: +i, seite: true });
      }
    }
    ctx.restore();
  }

  _element(ctx, el) {
    if (el.typ === 'strich') return this._strich(ctx, el);
    if (el.typ === 'bild') {
      const img = this._bild(el.bild);
      ctx.save();
      ctx.translate(el.cx, el.cy);
      if (el.winkel) ctx.rotate(el.winkel);
      if (img && img.complete && img.naturalWidth) ctx.drawImage(img, -el.w / 2, -el.h / 2, el.w, el.h);
      else { ctx.strokeStyle = '#aab'; ctx.lineWidth = 4; ctx.strokeRect(-el.w / 2, -el.h / 2, el.w, el.h); }
      ctx.restore();
      return;
    }
    if (el.typ === 'verwahrung') {
      ctx.save();
      ctx.translate(el.cx, el.cy);
      if (el.winkel) ctx.rotate(el.winkel);
      try { const d = verwahrungVon(el); verwahrungZeichnen(ctx, d, el.w / (d.rahmen.maxX - d.rahmen.minX)); }
      catch { ctx.strokeStyle = '#aab'; ctx.lineWidth = 4; ctx.strokeRect(-el.w / 2, -el.h / 2, el.w, el.h); }
      ctx.restore();
      return;
    }
    if (el.typ === 'mass') {
      ctx.save();
      ctx.strokeStyle = el.farbe; ctx.fillStyle = el.farbe; ctx.lineWidth = el.breite; ctx.lineCap = 'round';
      this._massLinieZeichnen(ctx, el);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.strokeStyle = el.farbe; ctx.fillStyle = el.farbe;
    ctx.lineWidth = el.typ === 'linienzug' ? strichAmUmschlag(el.breite, el.punkte, el.ohneMass) : el.breite; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; // v71
    ctx.beginPath();
    switch (el.typ) {
      case 'linie': case 'linienzug': case 'vieleck':
        ctx.moveTo(el.punkte[0][0], el.punkte[0][1]);
        for (let i = 1; i < el.punkte.length; i++) {
          const a = el.punkte[i - 1], q = el.punkte[i];
          const l = Math.hypot(q[0] - a[0], q[1] - a[1]);
          if (el.rund?.includes(i) && el.punkte[i + 1]) {
            // Rundung: Kreisbogen durch Anfang, Mitte und Ende
            const k = kreisDurchDrei(a, q, el.punkte[i + 1]);
            if (k) ctx.arc(k.cx, k.cy, k.r, k.wa, k.wb, k.gegen);
            else { ctx.lineTo(q[0], q[1]); ctx.lineTo(el.punkte[i + 1][0], el.punkte[i + 1][1]); }
            i++;
          } else if (i >= 2 && el.ohneMass?.includes(i - 1) && l < 80) {
            // 180°-Biegung rund zeichnen, Wölbung in Richtung des vorigen Schenkels
            const v = el.punkte[i - 2];
            const dl = Math.hypot(a[0] - v[0], a[1] - v[1]) || 1;
            const d = [(a[0] - v[0]) / dl, (a[1] - v[1]) / dl];
            const cx = (a[0] + q[0]) / 2, cy = (a[1] + q[1]) / 2, r = l / 2;
            const w0 = Math.atan2(a[1] - cy, a[0] - cx);
            const vor = Math.cos(w0 + Math.PI / 2) * d[0] + Math.sin(w0 + Math.PI / 2) * d[1] > 0;
            ctx.arc(cx, cy, r, w0, vor ? w0 + Math.PI : w0 - Math.PI, !vor);
          } else ctx.lineTo(q[0], q[1]);
        }
        if (el.typ === 'vieleck') ctx.closePath();
        // v70: farbige Hinterlegung der Schraffur nach üblicher Planlegende
        if (el.typ === 'vieleck' && SCHRAFFUREN[el.schraffur]?.farbe) { ctx.fillStyle = SCHRAFFUREN[el.schraffur].farbe; ctx.fill(); ctx.fillStyle = el.farbe; }
        ctx.stroke();
        if (el.typ === 'vieleck' && el.schraffur) {
          ctx.lineWidth = Math.max(2, Math.min(el.breite, 4) * 0.75); ctx.lineCap = 'butt';
          for (const l of schraffurLinien(el.punkte, el.schraffur, el.schraffurDreh)) { ctx.setLineDash(l.strich ? [26, 16] : []); ctx.beginPath(); ctx.moveTo(l.a[0], l.a[1]); ctx.lineTo(l.b[0], l.b[1]); ctx.stroke(); }
          ctx.setLineDash([]);
        }
        break;
      case 'kreis':
        ctx.arc(el.cx, el.cy, el.r, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'pfeil': {
        const [a, b] = el.punkte;
        const w = Math.atan2(b[1] - a[1], b[0] - a[0]);
        const spitze = Math.max(50, el.breite * 4.5);
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0] - Math.cos(w) * spitze * 0.6, b[1] - Math.sin(w) * spitze * 0.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(b[0], b[1]);
        ctx.lineTo(b[0] - spitze * Math.cos(w - 0.42), b[1] - spitze * Math.sin(w - 0.42));
        ctx.lineTo(b[0] - spitze * Math.cos(w + 0.42), b[1] - spitze * Math.sin(w + 0.42));
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'ellipse':
        ctx.ellipse(el.cx, el.cy, Math.abs(el.rx), Math.abs(el.ry), el.winkel || 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'text':
        ctx.font = `${el.groesse}px sans-serif`;
        ctx.textBaseline = 'top';
        ctx.translate(el.x, el.y);
        if (el.winkel) ctx.rotate(el.winkel);
        el.text.split('\n').forEach((z, i) => ctx.fillText(z, 0, i * el.groesse * 1.2));
        break;
    }
    ctx.restore();
  }

  /**
   * Bild des Blattes zum Speichern.
   * @param {number} breitePx Pixelbreite des Ergebnisses
   * @param {object} opt {raster:boolean, fusszeile:string}
   */
  // Alle benutzten Seiten als Bilder; opt.kantliste hängt die Kantliste als eigene Seite(n) an
  exportSeiten(breitePx = 3508, opt = {}) {
    const n = this.exportAnzahl(opt);
    return Array.from({ length: n }, (_, i) => this.exportCanvas(breitePx, opt, i, n));
  }

  exportAnzahl(opt = {}) { return this.benutzteSeiten() + (opt.kantliste ? this.kantlisteSeiten() : 0) + this._einteilungSeiten().length; }

  /**
   * Inhalt einer Exportseite zeichnen (Blatt oder Kantliste), in Blatteinheiten ab (0, 0).
   * ctx: Canvas-Kontext oder der PDF-Kontext aus pdfvektor.js (gleiche Befehle).
   */
  seiteZeichnen(ctx, opt = {}, seite = 0, gesamt = this.exportAnzahl(opt)) {
    const blaetter = this.benutzteSeiten();
    if (seite < blaetter) {
      if (opt.raster) this._rasterZeichnen(ctx, 1);
      this._kopfZeichnen(ctx, seite, gesamt);
      ctx.save();
      ctx.translate(0, -seite * SEITE);
      // nur was auf dieser Seite liegt (spart im PDF Platz)
      this._alleElemente(ctx, false, { minX: -1e6, maxX: 1e6, minY: seite * SEITE - 400, maxY: seite * SEITE + BLATT_HOEHE + 400 });
      ctx.restore();
    } else {
      this._kopfZeichnen(ctx, seite, gesamt);
      const liste = opt.kantliste ? this.kantlisteSeiten() : 0;
      if (seite - blaetter < liste) this._kantlisteZeichnen(ctx, seite - blaetter);
      else { ctx.save(); ctx.translate(0, KOPF_HOEHE); this._einteilungSeiten()[seite - blaetter - liste]?.(ctx); ctx.restore(); }
    }
    if (opt.fusszeile) {
      ctx.fillStyle = '#666666';
      ctx.font = '32px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(gesamt > 1 ? `${opt.fusszeile}  |  Seite ${seite + 1}/${gesamt}` : opt.fusszeile, 40, BLATT_HOEHE - 20);
    }
  }

  /** v84: PDF zu einer DXF: Kopf wie im Aufmaß, darunter inhalt(ctx) ab der Unterkante des Kopfes */
  anhangZeichnen(ctx, inhalt, seite, gesamt) {
    this._kopfZeichnen(ctx, seite, gesamt);
    ctx.save(); ctx.translate(0, KOPF_HOEHE); inhalt(ctx); ctx.restore();
  }
  /** v84: dieselbe Zeichnung wie in der DXF, so groß wie das Blatt sie zulässt */
  detailSeite(ctx, d) {
    const r = d.rahmen, hoch = BLATT_HOEHE - KOPF_HOEHE;
    ctx.save(); ctx.translate(BLATT_BREITE / 2, hoch / 2);
    verwahrungZeichnen(ctx, d, Math.min((BLATT_BREITE - 200) / (r.maxX - r.minX), (hoch - 120) / (r.maxY - r.minY)));
    ctx.restore();
  }

  exportCanvas(breitePx = 3508, opt = {}, seite = 0, gesamt = this.exportAnzahl(opt)) {
    const f = breitePx / BLATT_BREITE;
    const c = document.createElement('canvas');
    c.width = Math.round(BLATT_BREITE * f);
    c.height = Math.round(BLATT_HOEHE * f);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.setTransform(f, 0, 0, f, 0, 0);
    this.seiteZeichnen(ctx, opt, seite, gesamt);
    return c;
  }
}
