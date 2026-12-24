// v78 (Stefan, 24.12.2026): Preis je Kantteil, nur für das Büro. Rechenweg wie im Fertigungskalkulator:
// Zuschnitt x Materialpreis je m² plus Kantzeit je Meter. Die Preise stehen NICHT im Code, sondern in einer Datei in
// SharePoint (CONFIG.preisDatei), die nur das Büro lesen darf. Sie bleiben im Arbeitsspeicher und kommen nie aufs Blatt oder ins PDF.

import { CONFIG } from './config.js';
import * as sp from './graph.js';

let preise = null;

/** Datei prüfen und auf das Nötige kürzen; null, wenn sie nicht brauchbar ist */
export function preiseLesen(text) {
  let j;
  try { j = JSON.parse(text); } catch { return null; }
  const material = (Array.isArray(j?.material) ? j.material : []).filter(m => m?.name && m.dicke > 0 && m.ek > 0 && m.kgm2 > 0 && m.zuschlag > 0);
  return material.length && j.satz > 0 && j.minJeMeter >= 0 ? { stand: String(j.stand || ''), satz: j.satz, minJeMeter: j.minJeMeter, material } : null;
}

/** Preise holen; null ohne Anmeldung, ohne Netz oder ohne Recht (dann gibt es keinen Knopf). Rechte werden je Aufruf neu geprüft. */
export async function preiseLaden() {
  if (!sp.istEingerichtet() || !sp.angemeldet() || !navigator.onLine || !CONFIG.preisDatei) return (preise = null);
  try { const t = await sp.textLesen(CONFIG.preisDatei); preise = t ? preiseLesen(t) : null; } catch { preise = null; }
  return preise;
}

export const jeQm = (m) => m.ek * m.kgm2 * m.zuschlag;

/** Material zum Blattkopf suchen: Nummer in der Liste oder -1. Die Dicke entscheidet, wenn sie angegeben ist. */
export function materialWaehlen(p, material, dicke) {
  const name = (material || '').trim().toLowerCase();
  if (!name) return -1;
  const passt = (m) => [m.name, ...(m.passt || [])].some(t => t.toLowerCase() === name);
  return p.material.findIndex(m => passt(m) && (!(dicke > 0) || Math.abs(m.dicke - dicke) < 0.01));
}

/** Zeilen der Kantliste mit Preis netto: [{ pos, name, stueck, meter, jeMeter, summe }], fehlende Werte null */
export function preisZeilen(liste, p, m) {
  return liste.map(k => {
    const jeMeter = k.z > 0 ? k.z / 100 * jeQm(m) + p.minJeMeter / 60 * p.satz : null;
    return { pos: k.pos, name: k.name, stueck: k.stueck, meter: k.meter, jeMeter, summe: jeMeter != null && k.meter > 0 ? Math.round(jeMeter * k.meter * 100) / 100 : null };
  });
}
