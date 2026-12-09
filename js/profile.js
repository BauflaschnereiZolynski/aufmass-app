// Eigene Standardprofile: in SharePoint (für alle Geräte), Kopie auf dem Gerät (offline).
// Entfernte Profile bleiben in der Datei als "geloescht" stehen (nichts wird endgültig gelöscht).

import { CONFIG } from './config.js';
import * as sp from './graph.js';
import * as speicher from './speicher.js';

const PFAD = () => CONFIG.profilDatei || '10_Vorlagen/Aufmass_App/Eigene_Profile.json';
let profile = []; // [{id, name, typ, punkte, ohneMass, geaendert, von, geloescht}]

export function sichtbare() { return profile.filter(p => !p.geloescht); }

function zusammenfuehren(a, b) {
  const m = new Map();
  for (const p of [...a, ...b]) {
    const alt = m.get(p.id);
    if (!alt || (p.geaendert || 0) > (alt.geaendert || 0)) m.set(p.id, p);
  }
  return [...m.values()].sort((x, y) => (x.erstellt || 0) - (y.erstellt || 0));
}

export async function laden() {
  profile = (await speicher.lesen('eigeneProfile')) || [];
  return sichtbare();
}

// Mit SharePoint abgleichen (nur angemeldet). Gibt true zurück, wenn es geklappt hat.
export async function abgleichen() {
  if (!sp.istEingerichtet() || !sp.angemeldet() || !navigator.onLine) return false;
  // Gleichzeitiger Abgleich zweier Geräte: nur schreiben, wenn die Datei seit dem Lesen
  // unverändert ist (eTag). Sonst neu lesen, neu zusammenführen, erneut schreiben.
  let neu;
  for (let versuch = 0; ; versuch++) {
    const gelesen = await sp.textLesen(PFAD(), true);
    let fern = [];
    if (gelesen) {
      // Unlesbare Datei nie überschreiben: sonst gingen Profile anderer Geräte verloren
      let j;
      try { j = JSON.parse(gelesen.text); } catch { throw new Error('Eigene_Profile.json ist nicht lesbar, Abgleich abgebrochen'); }
      if (!j || !Array.isArray(j.profile)) throw new Error('Eigene_Profile.json hat ein unbekanntes Format, Abgleich abgebrochen');
      fern = j.profile;
    }
    neu = zusammenfuehren(fern, profile);
    if (JSON.stringify(neu) === JSON.stringify(fern)) break;
    try {
      await sp.textSchreiben(PFAD(), JSON.stringify({ hinweis: 'Eigene Standardprofile der Aufmass-App', profile: neu }, null, 1), 'application/json', gelesen ? gelesen.eTag : null);
      break;
    } catch (e) {
      if (!/ 412| 409/.test(e.message) || versuch >= 4) throw e;
    }
  }
  profile = neu;
  await speicher.schreiben('eigeneProfile', profile);
  return true;
}

async function sichern() {
  await speicher.schreiben('eigeneProfile', profile);
  try { return await abgleichen(); } catch { return false; }
}

export async function anlegen({ name, typ, punkte, ohneMass, von }) {
  const jetzt = Date.now();
  profile.push({ id: 'p' + jetzt.toString(36) + Math.random().toString(36).slice(2, 6), name, typ, punkte, ohneMass: ohneMass || [], erstellt: jetzt, geaendert: jetzt, von: von || '' });
  return sichern();
}

export async function aendern(id, werte) {
  const p = profile.find(x => x.id === id);
  if (!p) return false;
  Object.assign(p, werte, { geaendert: Date.now() });
  return sichern();
}

export async function entfernen(id) {
  return aendern(id, { geloescht: true });
}

// Punkte eines gezeichneten Bauteils auf etwa 300 Einheiten Größe bringen
export function punkteNormieren(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const gross = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1;
  const f = 300 / gross;
  return pts.map(p => [Math.round((p[0] - minX) * f * 10) / 10, Math.round((p[1] - minY) * f * 10) / 10]);
}
