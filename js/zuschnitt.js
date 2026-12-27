// Zuschnitt (Z) für Kantteile: Summe aller Schenkelmaße, Umschläge und Falze voll,
// kein Abzug, kein K-Faktor, keine Rundung (Regel Stefan, 08.12.2026).
// Alle Maße in Zentimetern (Stefan, 08.12.2026), Z in cm mit Nachkommastelle.
//
// Ein Bauteil ist ein Linienzug oder eine Linie (Korrekturstift, Standarddetail) oder ein großer Freihandstrich.
// Maße kommen aus
//  - el.masse[i]: per Antippen eingegeben oder aus Handschrift bestätigt
//  - einer Maßlinie (typ 'mass') parallel und nah am Schenkel

import { zugAnalysieren } from './formen.js';

// Freihandstriche ab dieser Größe (Blatteinheiten) gelten als Teil, kleinere sind Schrift
export const FREIHAND_TEIL_MIN = 450;

const formCache = new WeakMap();
/**
 * Schenkelgeometrie eines Bauteils: {punkte, rund, ohneMass}.
 * Korrekturstift/Details: direkt am Element. Freihandstrich: Ecken und Rundungen werden
 * aus dem Strich gesucht, die Zeichnung selbst bleibt unverändert.
 */
export function bauteilForm(el) {
  if (el.typ !== 'strich') return { punkte: el.punkte, rund: el.rund || [], ohneMass: el.ohneMass || [] };
  const pts = el.punkte, n = pts.length;
  const sig = n + ':' + pts[0] + ':' + pts[n >> 1] + ':' + pts[n - 1];
  let c = formCache.get(el);
  if (!c || c.sig !== sig) {
    const z = zugAnalysieren(pts.map(q => [q[0], q[1]]), 1);
    c = { sig, punkte: z.punkte, rund: z.rund, ohneMass: [] };
    formCache.set(el, c);
  }
  return c;
}

function strichGross(el) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const q of el.punkte) { minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]); minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]); }
  return Math.max(maxX - minX, maxY - minY) >= FREIHAND_TEIL_MIN;
}

/** Kann dieses Element überhaupt ein Kantteil sein? (Form passt) */
export function kannBauteil(el) {
  if (el.typ === 'strich') return !el.sid && el.punkte?.length >= 3 && strichGross(el);
  return (el.typ === 'linienzug' || el.typ === 'linie') && !el.bogen && el.punkte?.length >= 2;
}

// Geschlossener Umriss (Ende trifft auf Anfang): eine Fläche, kein Kantteil
export function istGeschlossen(el) {
  const pts = el.punkte;
  if (!pts || pts.length < 4) return false;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const q of pts) { minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]); minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]); }
  const diag = Math.hypot(maxX - minX, maxY - minY) || 1;
  const a = pts[0], b = pts[pts.length - 1];
  return Math.hypot(a[0] - b[0], a[1] - b[1]) < (el.typ === 'strich' ? 0.12 : 0.06) * diag;
}

/**
 * Kantteil oder nur Skizze? el.kantteil (true/false) ist die Wahl von Hand (Schalter in der Markierung).
 * Ohne Wahl: geschlossene Umrisse sind Skizze (Grundfläche), außer sie tragen schon Maße.
 */
export function istBauteil(el) {
  if (!kannBauteil(el)) return false;
  if (el.kantteil === false) return false;
  if (el.kantteil === true) return true;
  if (el.masse && Object.keys(el.masse).length) return true;
  return !istGeschlossen(el);
}

// Schenkel, die ein Maß brauchen (Falzversatz bei Details zählt nicht; ein Bogen ist ein Schenkel)
export function schenkelListe(el) {
  const f = bauteilForm(el);
  const ohne = new Set([...f.ohneMass, ...f.rund]); // Segment Bogenmitte -> Bogenende gehört zum Bogen davor
  const s = [];
  for (let i = 0; i < f.punkte.length - 1; i++) if (!ohne.has(i)) s.push(i);
  return s;
}

/** Anfang, Ende und Mitte von Schenkel i (beim Bogen: Mitte auf dem Bogen) */
export function schenkelStrecke(el, i) {
  const f = bauteilForm(el);
  const a = f.punkte[i];
  if (f.rund.includes(i + 1)) return { a, b: f.punkte[i + 2], m: f.punkte[i + 1], bogen: true };
  const b = f.punkte[i + 1];
  return { a, b, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], bogen: false };
}

// streng: der ganze Text muss eine Zahl sein (optional "cm"), sonst null. Für die Maßeingabe,
// damit z. B. "15-20" nicht still als 15 gilt. Ohne streng: erste Zahl im Text (Maßlinien "15 cm").
export function zahlAus(text, streng = false) {
  const roh = String(text || '').replace(/\s/g, '');
  if (streng && !/^\d+(?:[.,]\d+)?(?:cm)?$/i.test(roh)) return null;
  const m = roh.match(/\d+(?:[.,]\d+)?/);
  if (!m) return null;
  let t = m[0];
  // "1.250" als Tausenderpunkt lesen, "12,5" als Komma
  if (/^\d{1,3}\.\d{3}$/.test(t)) t = t.replace('.', '');
  return parseFloat(t.replace(',', '.'));
}

/**
 * v68 (Stefan, 19.12.2026): Schenkelmaß mit Plus zusammenrechnen: "15 + 2,5" ergibt 17,5. Jeder Teil muss für sich eine Zahl sein.
 * Ohne Plus wie zahlAus(text, true). (Bei der Länge eines Teils bleibt "3,0 + 5" die Zugabe, siehe laengeAus.)
 */
export function summeAus(text) {
  const roh = String(text || '').replace(/\s/g, '').replace(/−/g, '-').replace(/cm$/i, '');
  if (!/[+-]/.test(roh)) return zahlAus(roh, true);
  // v70: auch Minus ("15 - 2,5" ergibt 12,5); das Ergebnis muss größer als null bleiben
  const teile = roh.split(/(?=[+-])/);
  if (teile.length > 6 || /^[+-]/.test(teile[0])) return null;
  let summe = 0;
  for (const [i, t] of teile.entries()) {
    const z = zahlAus(i ? t.slice(1) : t, true);
    if (z == null) return null;
    summe += i && t[0] === '-' ? -z : z;
  }
  summe = Math.round(summe * 100) / 100;
  return summe > 0 ? summe : null;
}

function abstandPunktStrecke(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return { d: Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy), t };
}

// Maßlinie, die zu Schenkel i gehört
function massliniFuer(el, i, massLinien) {
  const { a, b } = schenkelStrecke(el, i);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ws = Math.atan2(b[1] - a[1], b[0] - a[0]);
  let best = null, bestD = Infinity;
  for (const m of massLinien) {
    const [p, q] = m.punkte;
    let dw = Math.abs(Math.atan2(q[1] - p[1], q[0] - p[0]) - ws) % Math.PI;
    if (dw > Math.PI / 2) dw = Math.PI - dw;
    if (dw > 0.26) continue; // nicht parallel (15°)
    const mitte = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const { d, t } = abstandPunktStrecke(mitte, a, b);
    if (t <= 0.02 || t >= 0.98) continue;
    if (d > Math.max(250, 0.6 * len)) continue;
    if (d < bestD) { bestD = d; best = m; }
  }
  return best;
}

// { werte: {i: zahl}, fehlend: Anzahl, summe }
// Handschriftliches Maß gilt nur, solange seine Striche noch auf dem Blatt sind
export function handGueltig(el, i, sids) {
  const quelle = el.masseHand?.[i];
  if (!Array.isArray(quelle)) return true;
  return quelle.length > 0 && quelle.every(id => sids.has(id)); // ein Strich radiert = Maß weg
}

export function zuschnitt(el, elemente) {
  const massLinien = elemente.filter(x => x.typ === 'mass' && !x.gemessen && zahlAus(x.text) != null);
  const sids = new Set(elemente.filter(x => x.sid).map(x => x.sid));
  const werte = {};
  let fehlend = 0, summe = 0;
  for (const i of schenkelListe(el)) {
    let w = el.masse?.[i];
    if (w != null && !handGueltig(el, i, sids)) w = null;
    if (w == null) {
      const m = massliniFuer(el, i, massLinien);
      if (m) w = zahlAus(m.text);
    }
    if (w == null) fehlend++;
    else { werte[i] = w; summe += w; }
  }
  return { werte, fehlend, summe: Math.round(summe * 1000) / 1000 };
}

export function zahlText(z) {
  return String(z).replace('.', ',');
}

/**
 * Abschnitte eines Kantteils: [{stueck, laenge (m)}]. Ein Teil mit einer Länge hat einen Abschnitt (el.laenge, el.stueck),
 * mehrere stehen in el.abschnitte (v49: z. B. 1 x 1 m, 1 x 2 m, 4 x 4 m vom selben Profil).
 */
export function abschnitteVon(el) {
  if (Array.isArray(el.abschnitte)) {
    const l = el.abschnitte.filter(a => a && a.laenge > 0).map(a => ({ stueck: a.stueck > 0 ? Math.round(a.stueck) : 1, laenge: a.laenge, ...(a.zugabe > 0 ? { zugabe: a.zugabe } : {}), ...(a.lage ? { lage: String(a.lage) } : {}) }));
    if (l.length) return l;
  }
  return el.laenge > 0 ? [{ stueck: el.stueck > 0 ? el.stueck : 1, laenge: el.laenge, ...(el.zugabe > 0 ? { zugabe: el.zugabe } : {}), ...(el.lage ? { lage: String(el.lage) } : {}) }] : [];
}
/** v59: Zugabe (cm) je Länge, z. B. 3,0 + 5: Das Teil wird 5 cm länger gelassen. Sie steht getrennt da und zählt zu Metern und Fläche. */
export function laengeGesamt(a) { return a.laenge + (a.zugabe > 0 ? a.zugabe / 100 : 0); }
export function laengeText(a) { return `${meterText(a.laenge)} m` + (a.zugabe > 0 ? ` + ${zahlText(a.zugabe)} cm` : ''); }
/** v68: Lage eines Abschnitts (z. B. Traufe Nord, Ortgang links), hinter der Länge */
export const lageZusatz = (a) => a.lage ? `  ${a.lage}` : '';
/** Länge für ein Eingabefeld: Meter immer mit Komma (3,0), damit sie beim Übernehmen Meter bleibt */
export function laengeEingabe(laenge, zugabe) {
  let t = String(Math.round(laenge * 1000) / 1000).replace('.', ',');
  if (!t.includes(',')) t += ',0';
  return t + (zugabe > 0 ? ` + ${zahlText(zugabe)}` : '');
}
/**
 * v59 (Stefan, 18.12.2026): Länge aus einer Eingabe. Ohne Komma sind Zentimeter gemeint (20 = 0,20 m, 164 = 1,64 m),
 * mit Komma Meter (20,0 = 20 m). "m" oder "cm" dahinter gilt ausdrücklich. "3,0 + 5" = 3 m plus 5 cm Zugabe.
 */
export function laengeAus(text) {
  const roh = String(text || '').replace(/\s/g, '').toLowerCase();
  const m = roh.match(/^(\d+(?:[.,]\d*)?)(cm|m)?(?:\+(\d+(?:[.,]\d+)?)(?:cm)?)?$/);
  if (!m) return null;
  const zahl = parseFloat(m[1].replace(',', '.'));
  if (!(zahl > 0)) return null;
  const meter = m[2] === 'm' || (m[2] !== 'cm' && /[.,]/.test(m[1]));
  const zugabe = m[3] ? parseFloat(m[3].replace(',', '.')) : 0;
  return { laenge: meter ? zahl : Math.round(zahl * 10) / 1000, zugabe: zugabe > 0 ? zugabe : 0 };
}
/** Längenangabe als Text: "6,35 m" oder "1 × 1,00 + 4 × 4,00 m"; mit Zugabe "2 × 3,00 m + 5 cm; 1 × 1,00 m" */
export function abschnitteText(liste) {
  if (!liste.length) return '';
  if (liste.some(a => a.zugabe > 0)) return liste.length === 1 && liste[0].stueck === 1 ? laengeText(liste[0]) : liste.map(a => `${a.stueck} × ${laengeText(a)}`).join('; ');
  if (liste.length === 1 && liste[0].stueck === 1) return `${meterText(liste[0].laenge)} m`;
  return liste.map(a => `${a.stueck} × ${meterText(a.laenge)}`).join(' + ') + ' m';
}

/**
 * Kantliste: alle Kantteile mit mindestens einem Maß, in Zeichenreihenfolge.
 * z in cm (null, solange Maße fehlen), laenge in m, flaeche in m² (Z x Länge x Stück).
 */
export function kantliste(elemente) {
  const liste = [];
  const ansichten = ansichtenVon(elemente);
  const seiten = new Set(ansichten.values());
  for (const el of elemente) {
    if (!istBauteil(el) || seiten.has(el)) continue; // die Seitenansicht steht in der Zeile ihres Blechs
    const z = zuschnitt(el, elemente);
    if (!Object.keys(z.werte).length) continue;
    const summe = z.fehlend ? null : z.summe;
    const sa = ansichten.get(el);
    if (sa) {
      // v54: Blech mit zweiter Ansicht. Länge = Summe der Schenkel der Seitenansicht (mit Kopf- und Fußkantung),
      // Stück vom Blech selbst, sonst aus der Angabe an der Seitenansicht.
      const zs = zuschnitt(sa, elemente);
      const lcm = Object.keys(zs.werte).length && !zs.fehlend ? zs.summe : null;
      const abS = abschnitteVon(sa);
      const stueck = el.stueck > 0 ? el.stueck : (abS.length ? abS.reduce((a, x) => a + x.stueck, 0) : (sa.stueck > 0 ? sa.stueck : 1));
      const laenge = lcm == null ? null : Math.round(lcm * 10) / 1000;
      const meter = laenge == null ? null : Math.round(laenge * stueck * 1000) / 1000;
      liste.push({
        pos: liste.length + 1, el, name: el.name || '',
        schenkel: schenkelListe(el).map(i => z.werte[i] ?? null),
        z: summe, fehlend: z.fehlend, stueck, laenge, meter, abschnitte: null,
        ansicht: { el: sa, laengeCm: lcm, fehlend: zs.fehlend, schenkel: schenkelListe(sa).map(i => zs.werte[i] ?? null) },
        flaeche: summe != null && meter != null ? Math.round(summe / 100 * meter * 1000) / 1000 : null,
      });
      continue;
    }
    const ab = abschnitteVon(el), mehrere = ab.length > 1;
    const stueck = mehrere ? ab.reduce((a, x) => a + x.stueck, 0) : (el.stueck > 0 ? el.stueck : 1);
    const laenge = mehrere ? null : (el.laenge > 0 ? el.laenge : null);
    const meter = ab.length ? Math.round(ab.reduce((a, x) => a + x.stueck * laengeGesamt(x), 0) * 1000) / 1000 : null;
    liste.push({
      pos: liste.length + 1, el, name: el.name || '',
      schenkel: schenkelListe(el).map(i => z.werte[i] ?? null),
      z: summe, fehlend: z.fehlend, stueck, laenge, zugabe: !mehrere && ab[0]?.zugabe > 0 ? ab[0].zugabe : null, lage: !mehrere && ab[0]?.lage ? ab[0].lage : '', meter, abschnitte: mehrere ? ab : null,
      flaeche: summe != null && meter != null ? Math.round(summe / 100 * meter * 1000) / 1000 : null,
    });
  }
  return variantenEinreihen(liste);
}
/**
 * v81 (Stefan, 27.12.2026): Teile mit abweichenden Maßen auf einer Länge (el.varianteVon = el.vid des Kantteils) stehen direkt
 * hinter ihrem Kantteil und heißen 3a, 3b. Fehlt das Kantteil, zählen sie als eigene Position.
 */
function variantenEinreihen(liste) {
  const haupt = new Map(liste.filter(k => k.el.vid).map(k => [k.el.vid, k]));
  const zu = (k) => { const h = k.el.varianteVon && haupt.get(k.el.varianteVon); return h && h !== k && !h.el.varianteVon ? h : null; };
  if (!liste.some(zu)) return liste;
  const neu = [];
  let pos = 0;
  for (const k of liste) {
    if (zu(k)) continue;
    k.pos = ++pos; neu.push(k);
    liste.filter(v => zu(v) === k).forEach((v, n) => { v.pos = pos + 'abcdefghijklmnopqrstuvwxyz'[n % 26]; neu.push(v); });
  }
  return neu;
}
/** Reihenfolge von Positionsnummern: 3 vor 3a vor 4 */
export const posWert = (pos) => (typeof pos === 'number' ? pos : parseInt(pos, 10) + (/[a-z]$/.test(pos) ? (pos.charCodeAt(pos.length - 1) - 96) / 100 : 0));

/**
 * v54: Zweite Ansicht. Das Blech (Querschnitt) trägt el.ansichtKey, seine Seitenansicht el.ansichtVon mit demselben Wert.
 * @returns {Map} Blech -> Seitenansicht (nur Paare, bei denen beide noch Kantteile sind)
 */
export function ansichtenVon(elemente) {
  const haupt = new Map(), paare = new Map();
  for (const el of elemente) if (el.ansichtKey && istBauteil(el) && !haupt.has(el.ansichtKey)) haupt.set(el.ansichtKey, el);
  for (const el of elemente) {
    const h = el.ansichtVon && istBauteil(el) ? haupt.get(el.ansichtVon) : null;
    if (h && h !== el && !paare.has(h)) paare.set(h, el);
  }
  return paare;
}

// ---------- Umriss (Skizze, Grundriss) mit Gesamtlänge ----------
// Nur auf Wunsch (el.summe, Schalter in der Markierung): Seitenmaße in Metern, Summe für die Abrechnung.
// el.seiten[i] Meter, el.seitenHand[i] Striche der geschriebenen Zahl, el.seitenAus Seiten, die nicht mitzählen.

/** Linie, die als Kantteil in Frage käme, aber als Skizze gilt */
export function istUmriss(el) {
  return kannBauteil(el) && !istBauteil(el);
}

/** { werte: {i: Meter}, anzahl: Seiten mit Maß, gesamt: zählende Seiten, summe } */
export function umrissSumme(el, elemente) {
  const sids = new Set(elemente.filter(x => x.sid).map(x => x.sid));
  const aus = new Set(el.seitenAus || []);
  const werte = {};
  let anzahl = 0, gesamt = 0, summe = 0;
  for (const i of schenkelListe(el)) {
    let w = el.seiten?.[i];
    const q = el.seitenHand?.[i];
    if (w != null && Array.isArray(q) && !(q.length && q.every(id => sids.has(id)))) w = null; // Zahl radiert = Maß weg
    if (w != null) werte[i] = w;
    if (aus.has(i)) continue;
    gesamt++;
    if (w != null) { anzahl++; summe += w; }
  }
  return { werte, anzahl, gesamt, summe: Math.round(summe * 1000) / 1000 };
}

/** v67: Seitenmaß eines Umrisses als Text. Mit Gesamtlänge (Grundriss) in Metern, sonst (Blechzuschnitt, Skizze) in Zentimetern. */
export function seiteText(el, wert, einheit = false) {
  if (el?.summe) return meterText(wert) + (einheit ? ' m' : '');
  return zahlText(Math.round(wert * 1000) / 10) + (einheit ? ' cm' : '');
}

export function meterText(z) {
  return (Math.round(z * 100) / 100).toFixed(2).replace('.', ',');
}

/**
 * Eingabe einer Länge (Seite am Grundriss). v59: ohne Komma Zentimeter, mit Komma Meter, siehe laengeAus.
 * VERALTET: Rückfrage ab 100 (frage ist immer false). Ungültig: null.
 */
export function meterAus(text) {
  // v81 (Stefan, 27.12.2026): Plus und Minus auch an Seiten. Jede Zahl für sich gelesen: 3,50 + 2,20 = 5,70 m, 3,0 + 5 = 3,05 m
  const teile = String(text || '').replace(/\s/g, '').replace(/−/g, '-').split(/(?=[+-])/);
  if (teile.length > 6 || /^[+-]/.test(teile[0])) return null;
  let summe = 0;
  for (const [i, t] of teile.entries()) {
    const l = laengeAus(i ? t.slice(1) : t);
    if (!l) return null;
    summe += i && t[0] === '-' ? -l.laenge : l.laenge;
  }
  summe = Math.round(summe * 1000) / 1000;
  return summe > 0 ? { wert: summe, frage: false } : null;
}
