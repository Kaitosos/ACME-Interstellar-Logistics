// SaveManager Unit Tests
// Split from test_core.js during #57 cleanup

import assert from 'node:assert/strict';
import { SaveManager } from '../src/storage/SaveManager.js';
import { createTestRunner } from './test-helpers.js';

// --- Minimaler, robuster IndexedDB-Mock für SaveManager-Tests ---
// Leicht generischer gehalten (weniger hart an {name, date, round, data} gekoppelt)
function createMockIndexedDBForTests() {
  const dbs = new Map(); // dbName -> { stores: { [name]: Map }, objectStoreNames: Set }

  function getDBState(dbName) {
    if (!dbs.has(dbName)) {
      dbs.set(dbName, {
        stores: {},
        objectStoreNames: new Set()
      });
    }
    return dbs.get(dbName);
  }

  return {
    open(dbName, version = 1) {
      const request = {
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
        result: null
      };

      queueMicrotask(() => {
        const dbState = getDBState(dbName);
        const db = {
          objectStoreNames: {
            contains: (name) => dbState.objectStoreNames.has(name)
          },
          createObjectStore(name, options = {}) {
            if (!dbState.stores[name]) {
              dbState.stores[name] = new Map();
            }
            dbState.objectStoreNames.add(name);
            return { name };
          },
          transaction(storeNames, mode) {
            const tx = {
              oncomplete: null,
              onerror: null
            };

            tx.objectStore = (storeName) => {
              const storeMap = dbState.stores[storeName] || new Map();
              return {
                put(value) {
                  if (value) {
                    // Leicht generischer Key-Extraktions-Ansatz (nicht nur hart auf .name)
                    const key = value.name ?? 
                                Object.keys(value).find(k => typeof value[k] === 'string' || typeof value[k] === 'number') ?? 
                                'unknown_key';
                    storeMap.set(key, value);
                  }
                  const putReq = { onsuccess: null, onerror: null };
                  queueMicrotask(() => {
                    if (putReq.onsuccess) putReq.onsuccess({ target: putReq });
                    if (tx.oncomplete) tx.oncomplete();
                  });
                  return putReq;
                },
                get(key) {
                  const record = storeMap.get(key) || null;
                  const getReq = { result: record, onsuccess: null, onerror: null };
                  queueMicrotask(() => {
                    if (getReq.onsuccess) getReq.onsuccess({ target: getReq });
                  });
                  return getReq;
                },
                getAll() {
                  const allRecords = Array.from(storeMap.values());
                  const getAllReq = { result: allRecords, onsuccess: null, onerror: null };
                  queueMicrotask(() => {
                    if (getAllReq.onsuccess) getAllReq.onsuccess({ target: getAllReq });
                  });
                  return getAllReq;
                },
                delete(key) {
                  storeMap.delete(key);
                  const delReq = { onsuccess: null, onerror: null };
                  queueMicrotask(() => {
                    if (delReq.onsuccess) delReq.onsuccess({ target: delReq });
                    if (tx.oncomplete) tx.oncomplete();
                  });
                  return delReq;
                }
              };
            };

            return tx;
          }
        };

        if (request.onupgradeneeded) {
          request.onupgradeneeded({ target: { result: db } });
        }

        request.result = db;
        if (request.onsuccess) {
          request.onsuccess({ target: request });
        }
      });

      return request;
    }
  };
}

// Aktiviere Mock vor dem ersten SaveManager-Import (Node hat keine native IndexedDB)
globalThis.indexedDB = createMockIndexedDBForTests();

// --- SaveManager Unit Tests (Issue #38) ---
(async () => {
  console.log('\n=== SaveManager Unit Tests (Issue #38) ===');

  const t = createTestRunner('SaveManager');

  // 1. save() + load() Roundtrip
  await t.asyncTest('save() + load() Roundtrip mit gameState.round', async () => {
    const sm = new SaveManager('test_roundtrip_' + Date.now());
    const gameState = { round: 42, company: { capital: 123456 } };
    await sm.save('slot1', gameState);
    const loaded = await sm.load('slot1');
    assert.ok(loaded, 'loaded should exist');
    assert.strictEqual(loaded.round, 42);
    assert.strictEqual(loaded.company.capital, 123456);
  });

  // 2. load nicht-existierend → null
  await t.asyncTest('load() nicht-existierender Save → null', async () => {
    const sm = new SaveManager('test_nonexist_' + Date.now());
    const loaded = await sm.load('ghost');
    assert.strictEqual(loaded, null);
  });

  // 3. listSaves Sortierung – deterministisch (kein brittle setTimeout mehr)
  await t.asyncTest('listSaves() Sortierung absteigend nach date + Inhalt', async () => {
    // Deterministischer Date-Mock nur für diesen Test (vermeidet Timing-Flakiness)
    const OriginalDate = globalThis.Date;
    let time = 1000000000000; // fester Start
    globalThis.Date = class extends OriginalDate {
      constructor(...args) {
        if (args.length === 0) {
          super(time++);
        } else {
          super(...args);
        }
      }
      static now() { return time++; }
    };

    try {
      const sm = new SaveManager('test_listsort_' + Date.now());
      await sm.save('older', { round: 1 });
      await sm.save('newer', { round: 5 });

      const list = await sm.listSaves();
      assert.strictEqual(list.length, 2);
      assert.strictEqual(list[0].name, 'newer', 'neueste zuerst');
      assert.strictEqual(list[1].name, 'older');
      assert.strictEqual(list[0].round, 5);
      assert.ok(typeof list[0].date === 'string');
    } finally {
      globalThis.Date = OriginalDate; // Restore
    }
  });

  // 4. deleteSave + anschließend nicht mehr vorhanden
  await t.asyncTest('deleteSave() entfernt Save korrekt', async () => {
    const sm = new SaveManager('test_delete_' + Date.now());
    await sm.save('toDelete', { round: 10 });
    await sm.deleteSave('toDelete');
    const loaded = await sm.load('toDelete');
    assert.strictEqual(loaded, null);
    const list = await sm.listSaves();
    assert.strictEqual(list.length, 0);
  });

  // 5. Mehrfacher init() + lazy init
  await t.asyncTest('init() mehrfach + lazy init in save/load', async () => {
    const sm = new SaveManager('test_init_' + Date.now());
    await sm.init();
    await sm.init();
    await sm.save('lazy', { round: 99 });
    const loaded = await sm.load('lazy');
    assert.strictEqual(loaded.round, 99);
  });

  // 6. listSaves auf leerer DB
  await t.asyncTest('listSaves() auf leerer Datenbank → []', async () => {
    const sm = new SaveManager('test_empty_' + Date.now());
    const list = await sm.listSaves();
    assert.ok(Array.isArray(list));
    assert.strictEqual(list.length, 0);
  });

  t.summary();
})();

// Kurze Verzögerung, damit async SaveManager-Tests (Issue #38) zuverlässig abschließen können
setTimeout(() => process.exit(0), 150);
