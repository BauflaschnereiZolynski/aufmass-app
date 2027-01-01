// SharePoint-Anbindung über Microsoft Graph.
// Gemeinsamer Baustein für Aufmaß-App und späteres Dashboard:
// Anmeldung, Ordner lesen, Datei hochladen.

import { CONFIG } from './config.js';

let msalApp = null;
let konto = null;

export function istEingerichtet() {
  return CONFIG.clientId && !CONFIG.clientId.startsWith('HIER-');
}

export async function anmeldungStarten() {
  if (!istEingerichtet()) return null;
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

export function angemeldet() { return konto; }

export async function anmelden() {
  if (!msalApp) throw new Error('SharePoint ist noch nicht eingerichtet (Client-ID fehlt).');
  await msalApp.loginRedirect({ scopes: CONFIG.scopes, prompt: 'select_account' });
}

export async function abmelden() {
  if (msalApp && konto) await msalApp.logoutRedirect({ account: konto });
}

/** v84: Anmeldung noch gültig? Ohne Umleitung, damit das Speichern zwischendurch nie vom Blatt wegführt */
export async function ohneUmleitung() {
  try { await msalApp.acquireTokenSilent({ scopes: CONFIG.scopes, account: konto }); return true; } catch { return false; }
}

async function token() {
  if (!konto) throw new Error('Nicht angemeldet');
  try {
    const r = await msalApp.acquireTokenSilent({ scopes: CONFIG.scopes, account: konto });
    return r.accessToken;
  } catch (e) {
    if (e instanceof window.msal.InteractionRequiredAuthError) {
      await msalApp.acquireTokenRedirect({ scopes: CONFIG.scopes, account: konto });
    }
    throw e;
  }
}

async function graph(pfad, opt = {}) {
  const t = await token();
  const r = await fetch('https://graph.microsoft.com/v1.0' + pfad, {
    ...opt,
    headers: { Authorization: 'Bearer ' + t, ...(opt.headers || {}) },
  });
  if (!r.ok) {
    let text = '';
    try { text = (await r.json()).error?.message || ''; } catch { /* leer */ }
    const f = new Error(`SharePoint meldet ${r.status}${text ? ': ' + text : ''}`);
    f.status = r.status; // für die Einordnung: vorübergehend oder dauerhaft
    throw f;
  }
  return r.status === 204 ? null : r.json();
}

const pfadKodieren = (p) => p.split('/').map(encodeURIComponent).join('/');

/** Ordner per Pfad holen ('' = Wurzel der Bibliothek) */
// lw: Laufwerk (Bibliothek) für diesen Aufruf; ohne Angabe die Bibliothek aus CONFIG.driveId
export async function ordnerPerPfad(pfad, lw) {
  const d = lw || CONFIG.driveId;
  const el = pfad ? await graph(`/drives/${d}/root:/${pfadKodieren(pfad)}`) : await graph(`/drives/${d}/root`);
  return { id: el.id, name: el.name || 'Dokumente', pfad };
}

/** Ordner per Pfad holen; fehlende Ordner der Reihe nach anlegen (z. B. "04 Aufmaß" einer neuen Baustelle) */
export async function ordnerSicherstellen(pfad, lw) {
  try { return await ordnerPerPfad(pfad, lw); } catch (e) { if (e.status !== 404) throw e; }
  const d = lw || CONFIG.driveId;
  const teile = pfad.split('/').filter(Boolean);
  let eltern = await ordnerPerPfad('', lw);
  for (let i = 0; i < teile.length; i++) {
    const bis = teile.slice(0, i + 1).join('/');
    try { eltern = await ordnerPerPfad(bis, lw); continue; } catch (e) { if (e.status !== 404) throw e; }
    try {
      const neu = await graph(`/drives/${d}/items/${eltern.id}/children`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: teile[i], folder: {}, '@microsoft.graph.conflictBehavior': 'fail' }),
      });
      eltern = { id: neu.id, name: neu.name, pfad: bis };
    } catch (e) {
      if (e.status !== 409) throw e; // inzwischen von jemand anderem angelegt
      eltern = await ordnerPerPfad(bis, lw);
    }
  }
  return eltern;
}

/** Unterordner eines Ordners, alphabetisch */
/** Unterordner eines Ordners per Name; null, wenn es ihn nicht gibt */
export async function unterordnerHolen(elternId, name, lw) {
  try {
    const el = await graph(`/drives/${lw || CONFIG.driveId}/items/${elternId}:/${encodeURIComponent(name)}`);
    return el.folder ? { id: el.id, name: el.name } : null;
  } catch (e) { if (e.status === 404) return null; throw e; }
}

/** Unterordner holen oder anlegen */
export async function unterordnerSicherstellen(elternId, name, lw) {
  const da = await unterordnerHolen(elternId, name, lw);
  if (da) return da;
  try {
    const neu = await graph(`/drives/${lw || CONFIG.driveId}/items/${elternId}/children`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, folder: {}, '@microsoft.graph.conflictBehavior': 'fail' }),
    });
    return { id: neu.id, name: neu.name };
  } catch (e) {
    if (e.status !== 409) throw e; // inzwischen von jemand anderem angelegt
    return unterordnerHolen(elternId, name, lw);
  }
}

export async function unterordner(ordnerId) {
  const d = CONFIG.driveId;
  let url = `/drives/${d}/items/${ordnerId}/children?$select=id,name,folder,lastModifiedDateTime&$top=999`;
  const liste = [];
  while (url) {
    const r = await graph(url.replace('https://graph.microsoft.com/v1.0', ''));
    for (const el of r.value) if (el.folder) liste.push({ id: el.id, name: el.name, geaendert: el.lastModifiedDateTime });
    url = r['@odata.nextLink'] || null;
  }
  return liste.sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

/** Liegt die Datei schon mit gleicher Größe im Ordner? (Schutz vor Doppelten beim Nachladen) */
/**
 * QuickXorHash (Microsoft, für OneDrive/SharePoint): 160-Bit-Ring, jedes Byte 11 Bit weiter
 * hineingeXORt, am Ende die Länge (64 Bit) in die letzten 8 Byte. Ergebnis Base64.
 */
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
 * Ist dieser Inhalt seit unserem Upload-Versuch schon im Ordner angekommen? Auch unter dem
 * Namen, den SharePoint bei gleichem Namen vergibt ("Name 1.pdf"). Erkannt wird die Datei
 * am Inhalt (QuickXorHash), nicht nur an Name und Größe.
 * seit: Zeitpunkt unseres Upload-Versuchs (2 Min. Toleranz für Uhren).
 */
export async function dateiVorhanden(ordnerId, dateiname, blob, seit = 0, lw) {
  const d = lw || CONFIG.driveId;
  const punkt = dateiname.lastIndexOf('.');
  const stamm = punkt > 0 ? dateiname.slice(0, punkt) : dateiname;
  const endung = punkt > 0 ? dateiname.slice(punkt) : '';
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const muster = new RegExp('^' + esc(stamm) + '( \\d+)?' + esc(endung) + '$', 'i');
  let hash = null;
  let url = `/drives/${d}/items/${ordnerId}/children?$select=id,name,size,createdDateTime,file&$top=200`;
  for (let seite = 0; url && seite < 20; seite++) {
    const r = await graph(url);
    for (const el of r.value || []) {
      if (!el.file || !muster.test(el.name) || el.size !== blob.size) continue;
      if (seit && Date.parse(el.createdDateTime) < seit - 120000) continue;
      hash = hash || await quickXorHash(blob);
      if (el.file.hashes?.quickXorHash === hash) return true;
    }
    url = r['@odata.nextLink'] ? r['@odata.nextLink'].replace('https://graph.microsoft.com/v1.0', '') : null;
  }
  return false;
}

/**
 * Datei in Ordner hochladen; bei gleichem Namen legt SharePoint "Name 1.pdf" an.
 * ersetzen: die vorhandene Datei gleichen Namens wird überschrieben (SharePoint behält den alten Stand im Versionsverlauf).
 */
export async function hochladen(ordnerId, dateiname, blob, lw, ersetzen = false) {
  const d = lw || CONFIG.driveId;
  const konflikt = ersetzen ? 'replace' : 'rename';
  const pfad = `/drives/${d}/items/${ordnerId}:/${encodeURIComponent(dateiname)}:/content?@microsoft.graph.conflictBehavior=${konflikt}`;
  if (blob.size < 3.5 * 1024 * 1024) {
    return graph(pfad, { method: 'PUT', headers: { 'Content-Type': blob.type || 'application/octet-stream' }, body: blob });
  }
  // große Dateien: Upload-Sitzung in Stücken
  const s = await graph(`/drives/${d}/items/${ordnerId}:/${encodeURIComponent(dateiname)}:/createUploadSession`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': konflikt } }),
  });
  const stueck = 320 * 1024 * 10;
  let ergebnis = null;
  for (let start = 0; start < blob.size; start += stueck) {
    const ende = Math.min(start + stueck, blob.size);
    const r = await fetch(s.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Range': `bytes ${start}-${ende - 1}/${blob.size}` },
      body: blob.slice(start, ende),
    });
    if (!r.ok && r.status !== 202) { const f = new Error(`Upload abgebrochen (${r.status})`); f.status = r.status; throw f; }
    if (r.status === 200 || r.status === 201) ergebnis = await r.json();
  }
  return ergebnis;
}

/** v84: Datei umbenennen; gibt es den Namen schon, meldet SharePoint 409 */
export async function umbenennen(dateiId, name, lw) {
  return graph(`/drives/${lw || CONFIG.driveId}/items/${dateiId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
}

/** Dateien eines Ordners mit bestimmter Endung, neueste zuerst */
export async function dateienImOrdner(ordnerId, endung, lw) {
  const liste = [];
  let url = `/drives/${lw || CONFIG.driveId}/items/${ordnerId}/children?$select=id,name,size,file,lastModifiedDateTime&$top=200`;
  for (let seite = 0; url && seite < 20; seite++) {
    const r = await graph(url);
    for (const el of r.value || []) {
      if (el.file && el.name.toLowerCase().endsWith(endung.toLowerCase())) liste.push({ id: el.id, name: el.name, groesse: el.size, geaendert: el.lastModifiedDateTime });
    }
    url = r['@odata.nextLink'] ? r['@odata.nextLink'].replace('https://graph.microsoft.com/v1.0', '') : null;
  }
  return liste.sort((a, b) => Date.parse(b.geaendert) - Date.parse(a.geaendert));
}

/** Inhalt einer Datei als Text (per Datei-ID) */
export async function dateiText(dateiId, lw) {
  const el = await graph(`/drives/${lw || CONFIG.driveId}/items/${dateiId}`);
  const r = await fetch(el['@microsoft.graph.downloadUrl'], { cache: 'no-store' });
  if (!r.ok) { const f = new Error(`SharePoint meldet ${r.status}`); f.status = r.status; throw f; }
  return r.text();
}

/** Textdatei per Pfad lesen; null, wenn es sie noch nicht gibt */
export async function textLesen(pfad, mitStand = false) {
  let el;
  try {
    el = await graph(`/drives/${CONFIG.driveId}/root:/${pfadKodieren(pfad)}`);
  } catch (e) {
    if (/ 404/.test(e.message)) return null;
    throw e;
  }
  const url = el['@microsoft.graph.downloadUrl'];
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`SharePoint meldet ${r.status}`);
  const text = await r.text();
  return mitStand ? { text, eTag: el.eTag } : text;
}

/** Kleine Textdatei per Pfad schreiben (fehlende Ordner legt SharePoint an) */
// stand: eTag beim Lesen (nur schreiben, wenn unverändert), null = Datei darf noch nicht existieren,
// undefined = ohne Prüfung. Bei Konflikt wirft SharePoint 412.
export async function textSchreiben(pfad, text, typ = 'application/json', stand) {
  const pruefen = stand === undefined ? {} : stand === null ? { 'If-None-Match': '*' } : { 'If-Match': stand };
  return graph(`/drives/${CONFIG.driveId}/root:/${pfadKodieren(pfad)}:/content`, {
    method: 'PUT',
    headers: { 'Content-Type': typ, ...pruefen },
    body: new Blob([text], { type: typ }),
  });
}


// ---------- v67: Versionsverlauf (SharePoint hebt bei jedem Überschreiben die alte Fassung auf) ----------
/** Fassungen einer Datei, neueste zuerst: [{id, zeit, von, groesse}]. Die erste ist die aktuelle. */
export async function versionen(dateiId, lw) {
  const r = await graph(`/drives/${lw || CONFIG.driveId}/items/${dateiId}/versions?$top=100`);
  return (r.value || []).map(v => ({ id: v.id, zeit: v.lastModifiedDateTime, von: v.lastModifiedBy?.user?.displayName || '', groesse: v.size }))
    .sort((a, b) => Date.parse(b.zeit) - Date.parse(a.zeit));
}
/** Inhalt einer früheren Fassung als Text */
export async function versionText(dateiId, versionId, lw) {
  const t = await token();
  const r = await fetch(`https://graph.microsoft.com/v1.0/drives/${lw || CONFIG.driveId}/items/${dateiId}/versions/${encodeURIComponent(versionId)}/content`, { headers: { Authorization: 'Bearer ' + t }, cache: 'no-store' });
  if (!r.ok) { const f = new Error(`SharePoint meldet ${r.status}`); f.status = r.status; throw f; }
  return r.text();
}
/** v67: Inhalt einer Datei (per Datei-ID) als Blob, z. B. ein Plan zum Einzeichnen */
export async function dateiBlob(dateiId, lw) {
  const el = await graph(`/drives/${lw || CONFIG.driveId}/items/${dateiId}`);
  const r = await fetch(el['@microsoft.graph.downloadUrl'], { cache: 'no-store' });
  if (!r.ok) { const f = new Error(`SharePoint meldet ${r.status}`); f.status = r.status; throw f; }
  return r.blob();
}
