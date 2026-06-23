// SaveManager Unit Tests
// Split from test_core.js during #57 cleanup

import assert from 'node:assert/strict';
import { SaveManager } from '../src/storage/SaveManager.js';
import { createTestRunner } from './test-helpers.js';

function createMockIndexedDBForTests() {
  const dbs = new Map();
  function getDBState(dbName) {
    if (!dbs.has(dbName)) dbs.set(dbName, { stores: {}, objectStoreNames: new Set() });
    return dbs.get(dbName);
  }
  return {
    open(dbName, version = 1) {
      const request = { onupgradeneeded: null, onsuccess: null, onerror: null, result: null };
      queueMicrotask(() => {
        const dbState = getDBState(dbName);
        const db = {
          objectStoreNames: { contains: (name) => dbState.objectStoreNames.has(name) },
          createObjectStore(name) {
            if (!dbState.stores[name]) dbState.stores[name] = new Map();
            dbState.objectStoreNames.add(name);
            return { name };
          },
          transaction() {
            const tx = { oncomplete: null, onerror: null };
            tx.objectStore = (storeName) => {
              const storeMap = dbState.stores[storeName] || new Map();
              return {
                put(value) {
                  const key = value?.name ?? 'unknown';
                  storeMap.set(key, value);
                  const putReq = { onsuccess: null };
                  queueMicrotask(() => putReq.onsuccess?.({ target: putReq }));
                  return putReq;
                },
                get(key) {
                  const getReq = { result: storeMap.get(key) || null, onsuccess: null };
                  queueMicrotask(() => getReq.onsuccess?.({ target: getReq }));
                  return getReq;
                },
                getAll() {
                  const getAllReq = { result: Array.from(storeMap.values()), onsuccess: null };
                  queueMicrotask(() => getAllReq.onsuccess?.({ target: getAllReq }));
                  return getAllReq;
                },
                delete(key) {
                  storeMap.delete(key);
                  const delReq = { onsuccess: null };
                  queueMicrotask(() => delReq.onsuccess?.({ target: delReq }));
                  return delReq;
                }
              };
            };
            return tx;
          }
        };
        if (request.onupgradeneeded) request.onupgradeneeded({ target: { result: db } });
        request.result = db;
        if (request.onsuccess) request.onsuccess({ target: request });
      });
      return request;
    }
  };
}

globalThis.indexedDB = createMockIndexedDBForTests();

export async function runTests() {
  const t = createTestRunner('SaveManager');

  console.log('\n=== SaveManager Unit Tests (Issue #38) ===');

  await t.asyncTest('save() + load() Roundtrip', async () => {
    const sm = new SaveManager('test_rt_' + Date.now());
    await sm.save('slot1', { round: 42 });
    const loaded = await sm.load('slot1');
    assert.strictEqual(loaded?.round, 42);
  });

  await t.asyncTest('load() nicht-existierender Save → null', async () => {
    const sm = new SaveManager('test_non_' + Date.now());
    assert.strictEqual(await sm.load('ghost'), null);
  });

  await t.asyncTest('listSaves() Sortierung + deleteSave()', async () => {
    const sm = new SaveManager('test_list_' + Date.now());
    await sm.save('a', { round: 1 });
    await sm.save('b', { round: 5 });
    const list = await sm.listSaves();
    assert.strictEqual(list.length, 2);
    assert.strictEqual(list[0].round, 5);
    await sm.deleteSave('a');
    assert.strictEqual((await sm.listSaves()).length, 1);
  });

  return t.summary();
}
