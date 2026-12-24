// v78 (Stefan, 24.12.2026): Kantprüfung. Vergleicht ein Kantteil mit den Grenzen der Schwenkbiegemaschine (Variobend EB 6.2).
// Nur Hinweise, nie eine Sperre. Eine Kollision mit den Wangen lässt sich ohne deren Kontur nicht prüfen.
// Quellen: Maschinendaten und Datenblatt. ZUSCHNITT_CM (größter Anschlag) und SCHENKEL_CM sind Annahmen.

export const LAENGE_M = 6.4, ZUSCHNITT_CM = 125, WINKEL_GRAD = 135, SCHENKEL_CM = 1;
// Größte Blechdicke in mm. Reihenfolge zählt: Edelstahl steht vor Stahl. Für Zink gibt es keinen Wert der Maschine.
const DICKEN = [
  [/edelstahl|nirosta|\bva\b|v2a|v4a|ugitop|uginox/i, 'Edelstahl', 1],
  [/stahl|corten/i, 'Stahl', 2],
  [/alu|prefa/i, 'Alu', 3],
  [/kupfer/i, 'Kupfer', 3],
];
const zahl = (w, stellen) => (stellen == null ? String(Math.round(w * 100) / 100) : w.toFixed(stellen)).replace('.', ',');

/** Hinweis zur Blechdicke im Blattkopf oder '' */
export function dickeHinweis(material, dicke) {
  if (!(dicke > 0)) return '';
  const d = DICKEN.find(([muster]) => muster.test(material || ''));
  return d && dicke > d[2] ? `${d[1]} ${zahl(dicke)} mm: Die Maschine kantet höchstens ${zahl(d[2])} mm` : '';
}

/**
 * Hinweise zu einem Kantteil als kurze Texte (leer = nichts auffällig).
 * @param {{laengen: number[], z: number|null, winkel: number[], schenkel: number[]}} t
 *   laengen: Stücke in m, wie sie gekantet werden (geteilte Bleche einzeln). winkel: Biegewinkel ohne Umschläge.
 *   schenkel: Maße in cm ohne Schenkel, die zu einem Umschlag gehören.
 */
export function kantHinweise(t) {
  const h = [];
  const lang = Math.max(0, ...t.laengen);
  if (lang > LAENGE_M + 1e-6) h.push(`Länge ${zahl(lang, 2)} m: Die Maschine kantet höchstens ${zahl(LAENGE_M, 2)} m`);
  if (t.z > ZUSCHNITT_CM) h.push(`Zuschnitt ${zahl(t.z)} cm: Der Anschlag reicht bis ${ZUSCHNITT_CM} cm`);
  const spitz = Math.max(0, ...t.winkel);
  if (Math.round(spitz) > WINKEL_GRAD) h.push(`Biegewinkel ${Math.round(spitz)}°: Die Maschine biegt bis ${WINKEL_GRAD}°`);
  const kurz = Math.min(...t.schenkel);
  if (kurz < SCHENKEL_CM) h.push(`Schenkel ${zahl(kurz)} cm: unter ${SCHENKEL_CM} cm schwer zu greifen`);
  return h;
}
