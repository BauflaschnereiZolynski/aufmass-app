// Lokaler Speicher auf dem Tablet (IndexedDB):
// - Entwurf: die aktuelle Skizze, damit nichts verloren geht (Akku leer, App geschlossen)
// - Warteschlange: fertige Dateien, die ohne Netz nicht hochgeladen werden konnten

const DB_NAME = 'aufmass_app';
let dbPromise = null;

function db() {
  if (!dbPromise) {
    dbPromise = new Promise((ok, fehler) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('kv');
        r.result.createObjectStore('warteschlange', { keyPath: 'id', autoIncrement: true });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => fehler(r.error);
    });
  }
  return dbPromise;
}

async function tx(store, modus, fn) {
  const d = await db();
  return new Promise((ok, fehler) => {
    const t = d.transaction(store, modus);
    const s = t.objectStore(store);
    const r = fn(s);
    t.oncomplete = () => ok(r?.result);
    t.onerror = () => fehler(t.error);
  });
}

export const lesen = (k) => tx('kv', 'readonly', s => s.get(k));
export const schreiben = (k, v) => tx('kv', 'readwrite', s => s.put(v, k));

export const inWarteschlange = (eintrag) => tx('warteschlange', 'readwrite', s => s.add(eintrag));
export const warteschlange = () => tx('warteschlange', 'readonly', s => s.getAll());
export const warteschlangeAktualisieren = (eintrag) => tx('warteschlange', 'readwrite', s => s.put(eintrag));
export const ausWarteschlange = (id) => tx('warteschlange', 'readwrite', s => s.delete(id));
