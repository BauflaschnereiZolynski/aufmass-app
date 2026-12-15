// SharePoint-Anbindung über Microsoft Graph (übernommen aus dem Baustellen-Dashboard, gekürzt).
// Das Tablet meldet sich einmal mit einem Firmenkonto an. Die Mitarbeiter wählen danach nur Namen und Passwort.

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
    cache: { cacheLocation: 'localStorage' },
  });
  await msalApp.initialize();
  const antwort = await msalApp.handleRedirectPromise();
  if (antwort?.account) konto = antwort.account;
  if (!konto) konto = msalApp.getAllAccounts()[0] || null;
  if (konto) msalApp.setActiveAccount(konto);
  return konto;
}

export const angemeldet = () => konto;
export const anmelden = () => msalApp.loginRedirect({ scopes: CONFIG.scopes, prompt: 'select_account' });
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

/** Datei per Pfad hochladen. Fehlende Ordner legt SharePoint dabei an. Gleicher Name: "Name 1.pdf". */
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

const JSON_KOPF = { 'Content-Type': 'application/json' };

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

/** JSON-Datei aus der Bibliothek lesen. Gibt es sie nicht: null. Jeder andere Fehler wird gemeldet,
 *  damit nie eine Datei überschrieben wird, die nur gerade nicht lesbar war. */
export async function jsonLesen(pfad) {
  let el;
  try {
    el = await graph(wurzel(pfad)); // ohne $select: sonst fehlt die Download-Adresse
  } catch (e) {
    if (fehlt(e)) return null;
    throw e;
  }
  const r = await fetch(el['@microsoft.graph.downloadUrl'], { cache: 'no-store' });
  if (!r.ok) throw new SpFehler(r.status, 'Datei nicht lesbar');
  return r.json();
}

/** JSON-Datei in die Bibliothek schreiben (ersetzt die vorhandene). Fehlende Ordner legt SharePoint an. */
export async function jsonSchreiben(pfad, daten) {
  return graph(`${wurzel(pfad)}:/content?@microsoft.graph.conflictBehavior=replace`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(daten, null, 1),
  });
}

/** Datei-Adresse in SharePoint zum Öffnen (Nachweis ansehen) */
export async function webAdresse(pfad) {
  try { return (await graph(`${wurzel(pfad)}?$select=webUrl`)).webUrl; } catch (e) { if (e instanceof SpFehler) return ''; throw e; }
}
