// v84 (Stefan, 31.12.2026): Eigene Standardmaße der Templates ("Als meinen Standard speichern").
// Liegen in SharePoint (für alle Geräte), Kopie auf dem Gerät (offline). Je Template gilt die neuere Fassung.
// Gespeicherte Zeichnungen behalten ihre Maße, der eigene Standard gilt nur für neue.

import { CONFIG } from './config.js';
import * as sp from './graph.js';
import * as speicher from './speicher.js';

const PFAD = () => CONFIG.standardDatei || '10_Vorlagen/Aufmass_App/Eigene_Standards.json';
let standards = {}; // { Schlüssel: { werte: {Feld: Wert}, geaendert } }

const objekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
/** Nur einfache Werte übernehmen: Zahlen ab 0, Texte, Haken. So kann eine fremde Datei kein Fenster unbrauchbar machen. */
const sauber = (w) => (objekt(w) ? Object.fromEntries(Object.entries(w).filter(([, x]) => (typeof x === 'number' ? Number.isFinite(x) && x >= 0 : typeof x === 'boolean' || (typeof x === 'string' && x.length < 40)))) : {});
const zusammen = (a, b) => {
  const aus = {};
  for (const quelle of [a, b]) for (const [k, s] of Object.entries(quelle || {})) if (objekt(s) && (!aus[k] || (s.geaendert || 0) > (aus[k].geaendert || 0))) aus[k] = { werte: sauber(s.werte), geaendert: s.geaendert || 0 };
  return aus;
};
const gleich = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

/** Eigene Werte eines Templates, leer = Werkszustand */
export const eigene = (schluessel) => ({ ...(standards[schluessel]?.werte || {}) });
export const hatEigene = (schluessel) => Object.keys(standards[schluessel]?.werte || {}).length > 0;

export async function laden() { standards = zusammen({}, await speicher.lesen('eigeneStandards')); }

/** Mit SharePoint abgleichen (nur angemeldet). true = hat geklappt */
export async function abgleichen() {
  if (!sp.istEingerichtet() || !sp.angemeldet() || !navigator.onLine) return false;
  for (let versuch = 0; ; versuch++) {
    const gelesen = await sp.textLesen(PFAD(), true);
    let fern = {};
    if (gelesen) { // unlesbare Datei nie überschreiben
      let j;
      try { j = JSON.parse(gelesen.text); } catch { throw new Error('Eigene_Standards.json ist nicht lesbar, Abgleich abgebrochen'); }
      if (!objekt(j?.standards)) throw new Error('Eigene_Standards.json hat ein unbekanntes Format, Abgleich abgebrochen');
      fern = j.standards;
    }
    const neu = zusammen(fern, standards);
    if (!gleich(neu, fern)) {
      try { await sp.textSchreiben(PFAD(), JSON.stringify({ hinweis: 'Eigene Standardmaße der Templates in der Aufmass-App', standards: neu }, null, 1), 'application/json', gelesen ? gelesen.eTag : null); } catch (e) {
        if (!/ 412| 409/.test(e.message) || versuch >= 4) throw e;
        continue; // ein anderes Gerät war schneller: neu lesen
      }
    }
    standards = zusammen(neu, standards);
    await speicher.schreiben('eigeneStandards', standards).catch(() => {}); // v85: in SharePoint steht es, die Kopie auf dem Gerät folgt beim nächsten Abgleich
    return true;
  }
}

/** Werte zum eigenen Standard machen; werte = {} stellt den Werkszustand wieder her. true = auch in SharePoint */
export async function sichern(schluessel, werte) {
  try { await abgleichen(); } catch { /* ohne Netz */ } // erst den Stand der anderen Geräte holen: danach ist diese Fassung die neueste, auch wenn eine Uhr falsch geht
  const vorher = standards[schluessel];
  standards[schluessel] = { werte: sauber(werte), geaendert: Math.max(Date.now(), (vorher?.geaendert || 0) + 1) };
  let lokal = true;
  try { await speicher.schreiben('eigeneStandards', standards); } catch { lokal = false; }
  let fern = false;
  try { fern = await abgleichen(); } catch { /* SharePoint folgt beim nächsten Start */ }
  if (!lokal && !fern) { if (vorher) standards[schluessel] = vorher; else delete standards[schluessel]; throw new Error('Nirgends gespeichert'); }
  return fern;
}
