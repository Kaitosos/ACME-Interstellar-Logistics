/**
 * SaveManager - IndexedDB Wrapper für Save/Load.
 */
export class SaveManager {
  constructor(dbName = 'acme_interstellar_saves') {
    this.dbName = dbName;
    this.db = null;
  }

  async init() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(this.dbName, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('saves')) {
          db.createObjectStore('saves', { keyPath: 'name' });
        }
      };
      req.onsuccess = (e) => { this.db = e.target.result; resolve(); };
      req.onerror = reject;
    });
  }

  async save(saveName, gameStateData) {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('saves', 'readwrite');
      const store = tx.objectStore('saves');
      store.put({ name: saveName, date: new Date().toISOString(), round: gameStateData.round, data: gameStateData });
      tx.oncomplete = () => resolve();
      tx.onerror = reject;
    });
  }

  async load(saveName) {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('saves', 'readonly');
      const store = tx.objectStore('saves');
      const req = store.get(saveName);
      req.onsuccess = () => resolve(req.result ? req.result.data : null);
      req.onerror = reject;
    });
  }

  async listSaves() {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('saves', 'readonly');
      const store = tx.objectStore('saves');
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result.map(s => ({ name: s.name, date: s.date, round: s.round })).sort((a,b) => b.date.localeCompare(a.date)));
      req.onerror = reject;
    });
  }

  async deleteSave(saveName) {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('saves', 'readwrite');
      tx.objectStore('saves').delete(saveName);
      tx.oncomplete = () => resolve();
      tx.onerror = reject;
    });
  }
}