// Eigene Standardprofile: in SharePoint (für alle Geräte), Kopie auf dem Gerät (offline).
// Entfernte Profile bleiben in der Datei als "geloescht" stehen (nichts wird endgültig gelöscht).

import { CONFIG } from './config.js';
import * as sp from './graph.js';
import * as speicher from './speicher.js';

const PFAD = () => CONFIG.profilDatei || '10_Vorlagen/Aufmass_App/Eigene_Profile.json';
let profile = []; // [{id, name, typ, punkte, ohneMass, masse, standard, geaendert, von, geloescht}]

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

export async function anlegen({ name, typ, punkte, ohneMass, rund, masse, teile, groesse, von, standard }) {
  const jetzt = Date.now();
  const id = 'p' + jetzt.toString(36) + Math.random().toString(36).slice(2, 6);
  const p = { id, name, typ, punkte, ohneMass: ohneMass || [], erstellt: jetzt, geaendert: jetzt, von: von || '' };
  if (rund?.length) p.rund = rund;
  if (masse && Object.keys(masse).length) p.masse = masse; // v54: Standardmaße je Schenkel (cm), beim Einfügen gesetzt
  if (standard) p.standard = standard; // v54: geänderte Fassung eines festen Standarddetails (ersetzt es in der Liste)
  if (groesse > 0) p.groesse = Math.round(groesse * 10) / 10; // Größe auf dem Blatt beim Speichern: so kommt die Vorlage wieder
  if (teile?.length > 1) p.teile = teile; // Baugruppe: punkte/ohneMass oben sind das erste Teil (für ältere App-Stände)
  profile.push(p);
  return sichern();
}

/**
 * Form einer Vorlage ersetzen: Die alte Fassung bleibt in der Datei stehen (geloescht, ersetztDurch),
 * die neue bekommt eine eigene Kennung und steht an derselben Stelle der Liste.
 */
export async function formErsetzen(id, form) {
  const alt = profile.find(x => x.id === id);
  if (!alt) return false;
  const jetzt = Date.now();
  const neu = { ...alt, id: 'p' + jetzt.toString(36) + Math.random().toString(36).slice(2, 6), geaendert: jetzt, ersetzt: id };
  delete neu.teile; delete neu.rund; delete neu.groesse; delete neu.masse;
  if (form.masse && Object.keys(form.masse).length) neu.masse = form.masse;
  if (form.groesse > 0) neu.groesse = Math.round(form.groesse * 10) / 10;
  neu.punkte = form.punkte; neu.ohneMass = form.ohneMass || [];
  if (form.rund?.length) neu.rund = form.rund;
  if (form.teile?.length > 1) neu.teile = form.teile;
  Object.assign(alt, { geloescht: true, ersetztDurch: neu.id, geaendert: jetzt });
  profile.push(neu);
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
  return teileNormieren([{ punkte: pts }])[0].punkte;
}

/** Mehrere Teile gemeinsam normieren: Lage und Größe zueinander bleiben erhalten. */
export function teileNormieren(teile) {
  const alle = teile.flatMap(t => t.punkte);
  const xs = alle.map(p => p[0]), ys = alle.map(p => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const gross = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1;
  const f = 300 / gross;
  return teile.map(t => ({
    punkte: t.punkte.map(p => [Math.round((p[0] - minX) * f * 10) / 10, Math.round((p[1] - minY) * f * 10) / 10]),
    ohneMass: [...(t.ohneMass || [])], rund: [...(t.rund || [])],
    ...(t.masse && Object.keys(t.masse).length ? { masse: { ...t.masse } } : {}),
  }));
}

/** Größte Ausdehnung mehrerer Teile (Blatteinheiten) */
export function teileGroesse(teile) {
  const alle = teile.flatMap(t => t.punkte);
  const xs = alle.map(p => p[0]), ys = alle.map(p => p[1]);
  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
}
