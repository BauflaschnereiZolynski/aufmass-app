// Warteschlange für Uploads ohne Netz (IndexedDB auf dem Gerät).
// Fotos und Notizen bleiben hier liegen, bis wieder Netz da ist.

import { CONFIG } from './config.js';

// Je App eine eigene Warteschlange: Baustellen und Gutachten liegen unter derselben Adresse, aber in verschiedenen Bibliotheken.
const DB = CONFIG.warteDb || 'baustellen-dashboard', LAGER = 'uploads';

function db() {
  return new Promise((ok, fehler) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LAGER, { keyPath: 'id', autoIncrement: true });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fehler(r.error);
  });
}

async function tx(modus, fn) {
  const d = await db();
  return new Promise((ok, fehler) => {
    const t = d.transaction(LAGER, modus);
    const r = fn(t.objectStore(LAGER));
    t.oncomplete = () => { d.close(); ok(r.result); };
    t.onerror = () => { d.close(); fehler(t.error); };
  });
}

export const merken = (auftrag) => tx('readwrite', s => s.add({ ...auftrag, seit: Date.now() }));
export const alle = () => tx('readonly', s => s.getAll());
/** Auftrag mit geändertem Stand zurückschreiben (z. B. Fehler des letzten Versuchs) */
export const aendern = (auftrag) => tx('readwrite', s => s.put(auftrag));
export const entfernen = (id) => tx('readwrite', s => s.delete(id));
