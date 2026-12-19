// Storage layer: IndexedDB implementation.
// Every storage implementation must offer the same methods:
//   init(), getAll(store), get(store, key), put(store, value), putMany(store, values),
//   delete(store, key), clear(store), requestPersistence(), persistenceStatus(), stores
// A Capacitor version later only needs to implement these same methods.

const DB_NAME = 'ieradumu-varonis';
const DB_VERSION = 1;

// keyPath = the field that uniquely identifies each record.
const STORES = {
  habits: { keyPath: 'id' },
  logs:   { keyPath: 'id', indexes: ['date', 'habitId'] }, // one record per completion
  xpLog:  { keyPath: 'id', indexes: ['date'] },            // every XP change (feeds the leaderboard later)
  meta:   { keyPath: 'key' },                              // profile, settings and other single records
  outbox: { keyPath: 'id' },                               // queued sync messages (Phase 2)
};

function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function createIndexedDBStorage() {
  let db = null;

  function tx(store, mode = 'readonly') {
    return db.transaction(store, mode).objectStore(store);
  }

  return {
    stores: Object.keys(STORES),

    async init() {
      if (db) return;
      db = await new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const database = req.result;
          for (const [name, def] of Object.entries(STORES)) {
            if (database.objectStoreNames.contains(name)) continue;
            const os = database.createObjectStore(name, { keyPath: def.keyPath });
            for (const idx of def.indexes || []) os.createIndex(idx, idx);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        req.onblocked = () => reject(new Error('Database blocked: close other tabs of the app.'));
      });
    },

    getAll(store) { return promisify(tx(store).getAll()); },
    get(store, key) { return promisify(tx(store).get(key)); },
    put(store, value) { return promisify(tx(store, 'readwrite').put(value)); },
    delete(store, key) { return promisify(tx(store, 'readwrite').delete(key)); },
    clear(store) { return promisify(tx(store, 'readwrite').clear()); },

    putMany(store, values) {
      return new Promise((resolve, reject) => {
        const t = db.transaction(store, 'readwrite');
        const os = t.objectStore(store);
        for (const v of values) os.put(v);
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
      });
    },

    /** Ask the browser not to delete our data when the device runs low on space. */
    async requestPersistence() {
      if (!navigator.storage?.persist) return false;
      if (await navigator.storage.persisted()) return true;
      return navigator.storage.persist();
    },

    async persistenceStatus() {
      if (!navigator.storage?.persisted) return 'unsupported';
      return (await navigator.storage.persisted()) ? 'persistent' : 'best-effort';
    },
  };
}
