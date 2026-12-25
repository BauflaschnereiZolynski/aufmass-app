// v80 (Stefan, 24.12.2026): Haften für eine Einteilung. Vorbemessung, ersetzt keinen Standsicherheitsnachweis.
// Windsog nach DIN EN 1991-1-4 mit Nationalem Anhang, Binnenland, Lasteinzugsfläche 1 m², Teilsicherheitsbeiwert 1,5.
// Haften von Schatzer (LFHU/LSHU): Rechenwert 1600 N je Haft, höchstens 250 mm Abstand auf dem Dach (PV immer eingeplant), 300 mm
// an der Fassade. Den Rechenwert muss Schatzer mit dem Prüfbericht bestätigen, deshalb ist er änderbar.

import { istFassade } from './einteilung.js';

const QB = { 1: 0.32, 2: 0.39, 3: 0.47, 4: 0.56 }; // Basisgeschwindigkeitsdruck kN/m²
export const HAFT_MAX = { dach: 250, fassade: 300 };
export const BEREICH = { Fh: 'Ecke First', F: 'Ecke', G: 'Rand', J: 'First', H: 'Feld', A: 'Rand', B: 'Feld' };

/** Was für die Haftenberechnung fehlt */
export function haftenFehlt(w) {
  const pos = (x) => Number.isFinite(x) && x > 0;
  return [[QB[w.zone], 'Windzone'], [pos(w.gebHoehe), 'Gebäudehöhe'], [pos(w.gebLaenge), 'Gebäudelänge'], [pos(w.gebBreite), 'Gebäudebreite'], [pos(w.haftlast), 'Last je Haft']].filter(([gut]) => !gut).map(([, name]) => name);
}

/** Geschwindigkeitsdruck in kN/m². Gestuft nach Gebäudehöhe (10, 20, 50, 100 m), damit auf der sicheren Seite */
export function winddruck(zone, hoehe) {
  if (hoehe > 100) throw new Error('Über 100 m Gebäudehöhe rechnet die App nicht.');
  const h = [10, 20, 50, 100].find(x => hoehe <= x);
  return QB[zone] * (h <= 50 ? 1.7 * (h / 10) ** 0.37 : 2.1 * (h / 10) ** 0.24);
}
/** Bemessungssog je Bereich in kN/m² */
export function windsog(w) {
  const q = winddruck(w.zone, w.gebHoehe) * 1.5;
  // Ab 75° gelten die Beiwerte der Wand, darunter die vom Dach
  const c = w.neigung >= 75 ? { A: Math.min(1.7, Math.max(1.4, 1.4 + 0.3 * (w.gebHoehe / Math.min(w.gebLaenge, w.gebBreite) - 1) / 4)), B: 1.1 }
    : w.neigung <= 30 ? { Fh: 2.9, F: 2.5, G: 2, J: 1.5, H: 1.2 } : { Fh: 2.4, F: 1.5, G: 2, J: 1.3, H: 1.2 };
  return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v * q]));
}

const abstandStrecke = ([x, y], p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - p[0] - t * dx, y - p[1] - t * dy); };

/** Haften zu einer fertigen Einteilung (Ergebnis von einteilen) */
export function haften(e) {
  const { w } = e, fehlt = haftenFehlt(w);
  if (fehlt.length) throw new Error('Für die Haften fehlt: ' + fehlt.join(', ') + '.');
  const sog = windsog(w), wand = w.neigung >= 75, last = w.haftlast * (w.untergrund === 'osb' ? 0.6 : 1) / 1000;
  const max = w.haftMax || HAFT_MAX[istFassade(w) ? 'fassade' : 'dach'];
  const ez = Math.min(Math.max(w.gebLaenge, w.gebBreite), 2 * w.gebHoehe * 1000), schraeg = wand ? 1 : 1 / Math.cos(w.neigung * Math.PI / 180);
  const kanten = e.raender.filter(r => !r.oeffnung), nah = (art, p) => Math.min(Infinity, ...kanten.filter(r => art.includes(r.art)).map(r => abstandStrecke(p, r.p, r.q)));
  const bereich = (p) => {
    const ort = nah(['seite', 'schraeg'], p);
    if (wand) return ort < ez / 5 ? 'A' : 'B';
    const rand = ez / 10, ecke = ez / 4, tr = nah(['unten'], p) / schraeg, fi = nah(['oben'], p) / schraeg;
    if ((tr < rand && ort < ecke) || (ort < rand && tr < ecke)) return 'F';
    if (w.dachform === 'pult' && ((fi < rand && ort < ecke) || (ort < rand && fi < ecke))) return 'Fh';
    if (ort < rand || tr < rand || (w.dachform === 'pult' && fi < rand)) return 'G';
    return fi < rand ? 'J' : 'H';
  };
  // je Bereich: Bedarf nur aus Wind und der Abstand, der wirklich gilt. Bemessen wird mit der breitesten Schar.
  const breit = Math.max(0, ...e.falzStuecke.map(f => f.breite)) || e.D, zeilen = {};
  for (const [k, s] of Object.entries(sog)) {
    const windN = s / last, frei = 1e6 / (windN * breit), abstand = Math.min(max, Math.floor(frei / 10) * 10);
    zeilen[k] = { bereich: k, name: BEREICH[k], sog: s, windN, abstand, jeM2: 1e6 / (abstand * breit), kraft: s * abstand * breit / 1e6, massgebend: frei < max ? 'Wind' : 'Höchstabstand', anzahl: 0 };
  }
  // Festhaftbereich: Lage im Falz nach der Neigung (Anteil von unten), an steilen Flächen ganz oben
  const lage = w.neigung <= 3 ? 0.5 : w.neigung <= 10 ? 2 / 3 : w.neigung <= 30 ? 0.75 : 1;
  // Zwei Scharen teilen sich einen Falz. Es gilt der Bereich der längeren, sonst wäre sie an zwei Stellen fest und könnte sich nicht dehnen.
  const zone = (c) => { const l = c.oben - c.unten, fl = Math.min(w.fest, l), ab = c.unten + Math.max(0, Math.min(l - fl, lage * l - (lage === 1 ? fl : fl / 2))); return [ab, ab + fl]; };
  const punkte = [], mitFest = new Set();
  for (const f of e.falzStuecke) {
    const l = f.oben - f.unten, schar = f.rechts.oben - f.rechts.unten > f.links.oben - f.links.unten ? f.rechts : f.links, [ab, bis] = zone(schar);
    for (let y = f.unten + Math.min(100, l / 2); y <= f.oben;) {
      const b = bereich([f.x, y]), fest = y >= ab && y <= bis;
      if (fest) mitFest.add(f.links).add(f.rechts);
      punkte.push({ x: f.x, y, fest, bereich: b }); zeilen[b].anzahl++;
      if (punkte.length > 60000) throw new Error('Zu viele Haften, bitte Maße prüfen.');
      y += zeilen[b].abstand;
    }
  }
  const fest = punkte.filter(p => p.fest).length, hinweise = [], ohne = e.scharen.filter(c => !mitFest.has(c)).map(c => c.nr);
  const festStuecke = e.scharen.filter(c => mitFest.has(c)).map(c => ({ schar: c, von: zone(c) }));
  if (ohne.length && e.scharen.length > 1) hinweise.push(`${ohne.length === 1 ? 'Schar' : 'Scharen'} ${ohne.join(', ')} ${ohne.length === 1 ? 'hat' : 'haben'} keine Festhaften im Falz, weil die Nachbarschar länger ist. Einzeln oben am Anschluss fest machen.`);
  if (w.zone === 4) hinweise.push('Windzone 4: Küste und Inseln haben höhere Lasten. Nur mit Nachweis vom Statiker.');
  if (Object.values(zeilen).some(z => z.massgebend === 'Wind' && z.anzahl)) hinweise.push('In mindestens einem Bereich ist der Wind maßgebend, der Abstand ist dort enger.');
  if (Object.values(zeilen).some(z => z.abstand < 50)) hinweise.push('Der Abstand wird unter 50 mm klein: schmalere Scharen oder Nachweis.');
  return { zeilen: Object.values(zeilen).filter(z => z.anzahl), punkte, festStuecke, fest, schiebe: punkte.length - fest, last, max, zone: w.zone, e: ez, lage, breit, hinweise };
}
export const lageText = (n) => (n <= 3 ? 'in der Mitte der Schar' : n <= 10 ? 'im oberen Drittel' : n <= 30 ? 'im oberen Viertel' : 'ganz oben');
