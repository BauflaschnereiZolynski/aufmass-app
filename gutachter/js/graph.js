// SharePoint-Anbindung über Microsoft Graph (Anmeldung wie in der Aufmaß-App).
// Jeder meldet sich mit dem eigenen Microsoft-Konto an und sieht nur, was SharePoint ihm erlaubt.

import { CONFIG } from './config.js';

let msalApp = null;
let konto = null;

export class SpFehler extends Error {
  constructor(status, text) { super(`SharePoint meldet ${status}${text ? ': ' + text : ''}`); this.status = status; }
}

export async function anmeldungStarten() {
  if (!window.msal) throw new Error('Anmeldebaustein (MSAL) fehlt');
  msalApp = new window.msal.PublicClientApplication({
    auth: {
      clientId: CONFIG.clientId,
      authority: `https://login.microsoftonline.com/${CONFIG.tenant}`,
      redirectUri: new URL('./', location.href).href,
    },
    // Merker der laufenden Anmeldung auch in localStorage: Microsoft schickt am Tablet manchmal in ein anderes Fenster zurück
    // (Chrome statt installierter App oder umgekehrt). Mit sessionStorage endete das in "state_mismatch" (Stefan, 21.12.2026).
    cache: { cacheLocation: 'localStorage', temporaryCacheLocation: 'localStorage' },
  });
  await msalApp.initialize();
  let antwort = null;
  try { antwort = await msalApp.handleRedirectPromise(); } catch (e) {
    // Rückkehr von Microsoft passt nicht zu einer hier begonnenen Anmeldung (alter Link, anderes Fenster): Antwort aus der
    // Adresse nehmen und normal weitermachen. Wer schon angemeldet ist, bleibt es, sonst erscheint der Anmeldeknopf.
    console.warn('Anmeldung: Rückkehr verworfen', e?.errorCode || e);
  }
  // Reste der Antwort aus der Adresse nehmen, sonst scheitert jedes Neuladen wieder daran
  if (/[#&](code|error|state)=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  if (antwort?.account) konto = antwort.account;
  if (!konto) konto = msalApp.getAllAccounts()[0] || null;
  if (konto) msalApp.setActiveAccount(konto);
  return konto;
}

export const angemeldet = () => konto;
// Hängt von einem abgebrochenen Versuch noch der Merker "Anmeldung läuft", wird er entfernt und einmal neu begonnen.
export const anmelden = async () => {
  const los = () => msalApp.loginRedirect({ scopes: CONFIG.scopes, prompt: 'select_account' });
  try { await los(); } catch (e) {
    if (e?.errorCode !== 'interaction_in_progress') throw e;
    for (const k of Object.keys(localStorage)) if (k.startsWith('msal.') && k.includes('interaction.status')) localStorage.removeItem(k);
    await los();
  }
};
export const abmelden = () => msalApp.logoutRedirect({ account: konto });

async function token() {
  if (!konto) throw new Error('Nicht angemeldet');
  try {
    return (await msalApp.acquireTokenSilent({ scopes: CONFIG.scopes, account: konto })).accessToken;
  } catch (e) {
    if (e instanceof window.msal.InteractionRequiredAuthError) {
      await msalApp.acquireTokenRedirect({ scopes: CONFIG.scopes, account: konto });
    }
    throw e;
  }
}

const BASIS = 'https://graph.microsoft.com/v1.0';

async function graph(pfad, opt = {}) {
  const t = await token();
  const r = await fetch(pfad.startsWith('http') ? pfad : BASIS + pfad, {
    ...opt, headers: { Authorization: 'Bearer ' + t, ...(opt.headers || {}) },
  });
  if (!r.ok) {
    let text = '';
    try { text = (await r.json()).error?.message || ''; } catch { /* leer */ }
    throw new SpFehler(r.status, text);
  }
  return r.status === 204 ? null : r.json();
}

const kodieren = (p) => p.split('/').map(encodeURIComponent).join('/');
const wurzel = (pfad) => `/drives/${CONFIG.driveId}/root:/${kodieren(pfad)}`;
const fehlt = (e) => e instanceof SpFehler && e.status === 404;
export const gesperrt = (e) => e instanceof SpFehler && (e.status === 403 || e.status === 401);

function eintrag(el) {
  return {
    id: el.id, name: el.name, ordner: !!el.folder, groesse: el.size || 0,
    anzahl: el.folder ? el.folder.childCount ?? null : null,
    geaendert: el.lastModifiedDateTime, url: el.webUrl,
    bild: el.thumbnails?.[0]?.medium?.url || null,
    pfad: decodeURIComponent((el.parentReference?.path || '').split('root:/')[1] || ''),
  };
}

/** Inhalt eines Ordners per Pfad. Gibt es den Ordner noch nicht: leere Liste. */
export async function inhalt(pfad) {
  const liste = [];
  let url = `${wurzel(pfad)}:/children?$top=200&$expand=thumbnails($select=medium)&$select=id,name,folder,file,size,lastModifiedDateTime,webUrl`;
  try {
    for (let seite = 0; url && seite < 25; seite++) {
      const r = await graph(url);
      for (const el of r.value || []) liste.push(eintrag(el));
      url = r['@odata.nextLink'] || null;
    }
  } catch (e) {
    if (fehlt(e)) return [];
    throw e;
  }
  return liste;
}

/** Suche unterhalb eines Ordners (Dateiname und Inhalt). Fehlt der Ordner: leere Liste. */
export async function suchen(pfad, begriff) {
  const q = begriff.replace(/'/g, "''");
  try {
    const r = await graph(`${wurzel(pfad)}:/search(q='${encodeURIComponent(q)}')?$top=50&$select=id,name,folder,file,size,lastModifiedDateTime,webUrl,parentReference`);
    return (r.value || []).filter(el => el.file).map(eintrag);
  } catch (e) {
    if (fehlt(e)) return [];
    throw e;
  }
}

/** Datei per Pfad hochladen. Fehlende Ordner legt SharePoint dabei an. Gleicher Name: "Name 1.jpg". */
export async function hochladen(ordnerPfad, dateiname, blob) {
  const ziel = `${wurzel(ordnerPfad + '/' + dateiname)}`;
  if (blob.size < 3.5 * 1024 * 1024) {
    return graph(`${ziel}:/content?@microsoft.graph.conflictBehavior=rename`, {
      method: 'PUT', headers: { 'Content-Type': blob.type || 'application/octet-stream' }, body: blob,
    });
  }
  const s = await graph(`${ziel}:/createUploadSession`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': 'rename' } }),
  });
  const stueck = 320 * 1024 * 10;
  let ergebnis = null;
  for (let start = 0; start < blob.size; start += stueck) {
    const ende = Math.min(start + stueck, blob.size);
    const r = await fetch(s.uploadUrl, {
      method: 'PUT', headers: { 'Content-Range': `bytes ${start}-${ende - 1}/${blob.size}` }, body: blob.slice(start, ende),
    });
    if (!r.ok && r.status !== 202) throw new SpFehler(r.status, 'Upload abgebrochen');
    if (r.status === 200 || r.status === 201) ergebnis = await r.json();
  }
  return ergebnis;
}

/** JSON-Datei aus dem persönlichen OneDrive des Benutzers lesen; null, wenn es sie nicht gibt oder kein Zugriff besteht. */
export async function eigeneJson(pfad) {
  let el;
  try {
    el = await graph(`/me/drive/root:/${kodieren(pfad)}`);
  } catch (e) {
    if (e instanceof SpFehler) return null;
    throw e;
  }
  const r = await fetch(el['@microsoft.graph.downloadUrl'], { cache: 'no-store' });
  if (!r.ok) return null;
  return r.json();
}

/** Prüft, ob der Benutzer einen Ordner lesen darf (für die Büro-Ansichten). */
export async function darfLesen(pfad) {
  try { await graph(`${wurzel(pfad)}?$select=id`); return true; } catch (e) {
    if (e instanceof SpFehler) return false;
    throw e;
  }
}

/** QuickXorHash (Microsoft, für OneDrive/SharePoint), Ergebnis Base64. Wie in der Aufmaß-App. */
export async function quickXorHash(blob) {
  const daten = new Uint8Array(await blob.arrayBuffer());
  const ring = new Uint8Array(20);
  let bit = 0;
  for (let i = 0; i < daten.length; i++) {
    const b = daten[i], idx = bit >> 3, off = bit & 7;
    ring[idx] ^= (b << off) & 0xff;
    if (off) ring[(idx + 1) % 20] ^= b >> (8 - off);
    bit = (bit + 11) % 160;
  }
  let laenge = daten.length;
  for (let k = 0; k < 8; k++) { ring[12 + k] ^= laenge & 0xff; laenge = Math.floor(laenge / 256); }
  return btoa(String.fromCharCode(...ring));
}

/**
 * Ist dieser Inhalt seit dem ersten Upload-Versuch schon im Ordner angekommen (Antwort ging verloren)?
 * Auch unter dem Namen, den SharePoint bei gleichem Namen vergibt ("Name 1.jpg").
 * Erkannt am Inhalt (QuickXorHash), nicht nur an Name und Größe. seit: Zeitpunkt des Versuchs.
 */
export async function schonDa(ordnerPfad, dateiname, blob, seit = 0) {
  const punkt = dateiname.lastIndexOf('.');
  const stamm = punkt > 0 ? dateiname.slice(0, punkt) : dateiname;
  const endung = punkt > 0 ? dateiname.slice(punkt) : '';
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const muster = new RegExp('^' + esc(stamm) + '( \\d+)?' + esc(endung) + '$', 'i');
  let hash = null;
  let url = `${wurzel(ordnerPfad)}:/children?$top=200&$select=id,name,size,createdDateTime,file`;
  try {
    for (let seite = 0; url && seite < 25; seite++) {
      const r = await graph(url);
      for (const el of r.value || []) {
        if (!el.file || !muster.test(el.name) || el.size !== blob.size) continue;
        if (seit && Date.parse(el.createdDateTime) < seit - 120000) continue;
        hash = hash || await quickXorHash(blob);
        if (el.file.hashes?.quickXorHash === hash) return true;
      }
      url = r['@odata.nextLink'] || null;
    }
  } catch (e) {
    if (fehlt(e)) return false;
    throw e;
  }
  return false;
}

const JSON_KOPF = { 'Content-Type': 'application/json' };

/** Datei löschen. Sie liegt danach im Papierkorb der SharePoint-Website und lässt sich dort zurückholen. */
export const loeschen = (id) => graph(`/drives/${CONFIG.driveId}/items/${id}`, { method: 'DELETE' });

/** v32: Inhalt einer Datei ersetzen (gedrehtes Foto). SharePoint hebt die Fassung davor im Versionsverlauf auf. */
export const ersetzen = (id, blob) => graph(`/drives/${CONFIG.driveId}/items/${id}/content`, { method: 'PUT', headers: { 'Content-Type': blob.type || 'application/octet-stream' }, body: blob });

/** Adresse eines Bildes in Bildschirmgröße (für den Betrachter). Ohne Vorschaubild: die Datei selbst. */
export async function bildGross(id) {
  try {
    const r = await graph(`/drives/${CONFIG.driveId}/items/${id}/thumbnails/0/c1600x1600`);
    if (r?.url) return r.url;
  } catch (e) { if (!(e instanceof SpFehler)) throw e; }
  try {
    const r = await graph(`/drives/${CONFIG.driveId}/items/${id}/thumbnails/0/large`);
    if (r?.url) return r.url;
  } catch (e) { if (!(e instanceof SpFehler)) throw e; }
  return '';
}

/** Adresse der Originaldatei (volle Qualität), kurz gültig */
export async function bildOriginal(id) {
  return (await graph(`/drives/${CONFIG.driveId}/items/${id}`))['@microsoft.graph.downloadUrl'] || '';
}

/** Zahl der Einträge direkt in einem Ordner (für die Abfrage vor dem Löschen) */
export async function anzahl(id) {
  return (await graph(`/drives/${CONFIG.driveId}/items/${id}?$select=id,folder`)).folder?.childCount ?? 0;
}

/** Ordner per Pfad sicherstellen (fehlende Ebenen entstehen). Gibt die ID des Ordners zurück. */
export async function ordnerSichern(pfad) {
  try { return (await graph(`${wurzel(pfad)}?$select=id`)).id; } catch (e) { if (!fehlt(e)) throw e; }
  const teile = pfad.split('/');
  const name = teile.pop();
  if (!teile.length) throw new SpFehler(404, 'Ordner fehlt');
  const eltern = await ordnerSichern(teile.join('/'));
  try {
    return (await graph(`/drives/${CONFIG.driveId}/items/${eltern}/children`, {
      method: 'POST', headers: JSON_KOPF, body: JSON.stringify({ name, folder: {}, '@microsoft.graph.conflictBehavior': 'fail' }),
    })).id;
  } catch (e) {
    if (e instanceof SpFehler && e.status === 409) return (await graph(`${wurzel(pfad)}?$select=id`)).id; // inzwischen angelegt
    throw e;
  }
}

/**
 * Datei in einen anderen Ordner der Bibliothek verschieben und dabei umbenennen.
 * nameFn(n) liefert den Namen für den n-ten Versuch (n ab 1), falls der Name dort schon vergeben ist.
 */
export async function verschieben(id, zielPfad, nameFn) {
  const ziel = await ordnerSichern(zielPfad);
  for (let n = 1; n <= 20; n++) {
    try {
      return await graph(`/drives/${CONFIG.driveId}/items/${id}`, {
        method: 'PATCH', headers: JSON_KOPF, body: JSON.stringify({ parentReference: { id: ziel }, name: nameFn(n) }),
      });
    } catch (e) {
      if (!(e instanceof SpFehler && e.status === 409)) throw e;
    }
  }
  throw new SpFehler(409, 'Name im Zielordner schon vergeben');
}

/** Ganze Mappe (Ordner) in einen anderen Bereich schieben. Gibt es den Namen dort schon: Fehler 409. */
export async function mappeVerschieben(pfad, zielPfad) {
  const id = (await graph(`${wurzel(pfad)}?$select=id`)).id;
  const ziel = await ordnerSichern(zielPfad);
  return graph(`/drives/${CONFIG.driveId}/items/${id}`, {
    method: 'PATCH', headers: JSON_KOPF,
    body: JSON.stringify({ parentReference: { id: ziel }, '@microsoft.graph.conflictBehavior': 'fail' }),
  });
}

/** Textdatei aus der Bibliothek lesen (Notizen); null, wenn es sie nicht gibt oder kein Zugriff besteht. */
export async function textLesen(pfad) {
  let el;
  try {
    el = await graph(wurzel(pfad));
  } catch (e) {
    if (e instanceof SpFehler) return null;
    throw e;
  }
  const r = await fetch(el['@microsoft.graph.downloadUrl'], { cache: 'no-store' });
  return r.ok ? r.text() : null;
}

/** JSON-Datei aus der Bibliothek lesen; null, wenn es sie nicht gibt oder kein Zugriff besteht. */
export async function jsonLesen(pfad) {
  let el;
  try {
    el = await graph(wurzel(pfad)); // ohne $select: sonst fehlt die Download-Adresse und die Datei gilt als nicht vorhanden
  } catch (e) {
    if (e instanceof SpFehler) return null;
    throw e;
  }
  const r = await fetch(el['@microsoft.graph.downloadUrl'], { cache: 'no-store' });
  if (!r.ok) return null;
  try { return await r.json(); } catch { return null; }
}

/** JSON-Datei in die Bibliothek schreiben (ersetzt die vorhandene). Fehlende Ordner legt SharePoint an. */
export async function jsonSchreiben(pfad, daten) {
  return graph(`${wurzel(pfad)}:/content?@microsoft.graph.conflictBehavior=replace`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(daten, null, 1),
  });
}
