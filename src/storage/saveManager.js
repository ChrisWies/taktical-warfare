/**
 * TACTICAL WARFARE (v1.4-final) — IndexedDB Save Manager & Migration Chain
 * Source: docs/specs/00_SPEC_CORE_ARCHITECTURE.md §1, §5 & §10
 */

import {
  PERF_CONFIG,
  STARTER_UNLOCKED_UNITS,
  STORAGE_KEYS,
} from '../config/balanceConfig.js';
import { createDefaultProfileData } from '../core/state.js';

const BOOTCAMP_STAGE_COUNT = 10;
const BASELINE_ARENA_RATING = 1000;

function cloneDeep(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(cloneDeep);
  const out = {};
  for (const [k, v] of Object.entries(value)) out[k] = cloneDeep(v);
  return out;
}

function mergeDefaults(defaults, incoming) {
  if (incoming === undefined || incoming === null) return cloneDeep(defaults);
  if (Array.isArray(defaults)) {
    return Array.isArray(incoming) ? cloneDeep(incoming) : cloneDeep(defaults);
  }
  if (typeof defaults === 'object' && defaults !== null) {
    if (typeof incoming !== 'object' || Array.isArray(incoming)) return cloneDeep(defaults);
    const out = {};
    for (const key of Object.keys(defaults)) {
      out[key] = mergeDefaults(defaults[key], incoming[key]);
    }
    for (const key of Object.keys(incoming)) {
      if (!(key in out)) out[key] = cloneDeep(incoming[key]);
    }
    return out;
  }
  return typeof incoming === typeof defaults ? incoming : defaults;
}

export function createDefaultProfile() {
  return createDefaultProfileData(Date.now());
}

export function migrateSave(rawData) {
  const defaults = createDefaultProfileData(0);
  if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
    return createDefaultProfile();
  }

  const incomingVersion = typeof rawData.schemaVersion === 'string' ? rawData.schemaVersion : '';
  const isLegacyVersion = incomingVersion !== STORAGE_KEYS.SCHEMA_VERSION;
  const migrated = mergeDefaults(defaults, rawData);

  // Normalize bootcampCompleted array from legacy 6-step (or shorter) saves to 10 steps.
  const rawBootcamp = Array.isArray(rawData.onboardingState?.bootcampCompleted)
    ? rawData.onboardingState.bootcampCompleted
    : [];
  const expandedBootcamp = [];
  for (let i = 0; i < BOOTCAMP_STAGE_COUNT; i += 1) {
    expandedBootcamp.push(Boolean(rawBootcamp[i]));
  }
  migrated.onboardingState.bootcampCompleted = expandedBootcamp;

  // Legacy saves with existing progression skip bootcamp automatically (00_SPEC §10).
  const hasProgression =
    (Number(migrated.squadState?.arenaRating) || 0) > BASELINE_ARENA_RATING ||
    (Number(migrated.squadState?.scrap) || 0) > 0;
  if (isLegacyVersion && hasProgression) {
    migrated.onboardingState.bootcampSkipped = true;
  }

  // Ensure starter units are always unlocked.
  const unlocked = new Set(Array.isArray(migrated.squadState?.unlockedUnits) ? migrated.squadState.unlockedUnits : []);
  for (const unitId of STARTER_UNLOCKED_UNITS) {
    unlocked.add(unitId);
  }
  migrated.squadState.unlockedUnits = Array.from(unlocked);

  // Ensure final schema version tag.
  migrated.schemaVersion = STORAGE_KEYS.SCHEMA_VERSION;
  return migrated;
}

export function formatExportFilename(kind, name = 'export', date = new Date()) {
  const safeName = String(name || 'export').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const pad = (n) => String(n).padStart(2, '0');
  const y = date.getUTCFullYear();
  const m = pad(date.getUTCMonth() + 1);
  const d = pad(date.getUTCDate());
  const hh = pad(date.getUTCHours());
  const mm = pad(date.getUTCMinutes());

  if (kind === 'replay') return `TW_REPLAY_${y}${m}${d}_${hh}${mm}${STORAGE_KEYS.EXPORT_EXTENSIONS.replay}`;
  if (kind === 'rank') return `TW_RANK_${safeName}${STORAGE_KEYS.EXPORT_EXTENSIONS.rank}`;
  if (kind === 'dispatch') return `TW_DISPATCH_${y}${m}${d}_${hh}${mm}${STORAGE_KEYS.EXPORT_EXTENSIONS.dispatch}`;

  const ext = STORAGE_KEYS.EXPORT_EXTENSIONS[kind];
  if (!ext) throw new Error(`Unknown export kind: ${kind}`);
  return `${safeName}${ext}`;
}

function createMemoryDriver() {
  const stores = new Map();
  for (const name of STORAGE_KEYS.OBJECT_STORES) {
    stores.set(name, new Map());
  }

  return {
    isIndexedDb: false,
    async get(storeName, key) {
      const val = stores.get(storeName)?.get(key);
      return val !== undefined ? cloneDeep(val) : undefined;
    },
    async put(storeName, key, value) {
      stores.get(storeName)?.set(key, cloneDeep(value));
      return key;
    },
    async delete(storeName, key) {
      stores.get(storeName)?.delete(key);
    },
    async getAllEntries(storeName) {
      const bucket = stores.get(storeName);
      if (!bucket) return [];
      return Array.from(bucket.entries()).map(([k, v]) => [k, cloneDeep(v)]);
    },
    async clearAllAndWrite(payloadByStore) {
      for (const storeName of STORAGE_KEYS.OBJECT_STORES) {
        const bucket = stores.get(storeName);
        bucket.clear();
        const entries = payloadByStore[storeName];
        if (Array.isArray(entries)) {
          for (const [key, value] of entries) {
            bucket.set(key, cloneDeep(value));
          }
        }
      }
    },
    close() {},
  };
}

function openIndexedDbDriver() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(STORAGE_KEYS.INDEXEDDB_NAME, STORAGE_KEYS.INDEXEDDB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      for (const storeName of STORAGE_KEYS.OBJECT_STORES) {
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName);
        }
      }
    };

    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));

    req.onsuccess = () => {
      const db = req.result;

      function runTx(storeName, mode, operation) {
        return new Promise((res, rej) => {
          const tx = db.transaction(storeName, mode);
          const store = tx.objectStore(storeName);
          let out;
          const r = operation(store);
          if (r && typeof r === 'object' && 'onsuccess' in r) {
            r.onsuccess = () => {
              out = r.result;
            };
            r.onerror = () => rej(r.error);
          }
          tx.oncomplete = () => res(out);
          tx.onerror = () => rej(tx.error || new Error(`IndexedDB tx error on ${storeName}`));
        });
      }

      resolve({
        isIndexedDb: true,
        get(storeName, key) {
          return runTx(storeName, 'readonly', (s) => s.get(key));
        },
        put(storeName, key, value) {
          return runTx(storeName, 'readwrite', (s) => s.put(value, key));
        },
        delete(storeName, key) {
          return runTx(storeName, 'readwrite', (s) => s.delete(key));
        },
        getAllEntries(storeName) {
          return new Promise((res, rej) => {
            const tx = db.transaction(storeName, 'readonly');
            const store = tx.objectStore(storeName);
            const entries = [];
            const cursorReq = store.openCursor();
            cursorReq.onsuccess = () => {
              const cursor = cursorReq.result;
              if (cursor) {
                entries.push([cursor.key, cursor.value]);
                cursor.continue();
              }
            };
            cursorReq.onerror = () => rej(cursorReq.error);
            tx.oncomplete = () => res(entries);
            tx.onerror = () => rej(tx.error);
          });
        },
        clearAllAndWrite(payloadByStore) {
          return new Promise((res, rej) => {
            const tx = db.transaction([...STORAGE_KEYS.OBJECT_STORES], 'readwrite');
            for (const storeName of STORAGE_KEYS.OBJECT_STORES) {
              const store = tx.objectStore(storeName);
              store.clear();
              const entries = payloadByStore[storeName];
              if (Array.isArray(entries)) {
                for (const [key, value] of entries) {
                  store.put(value, key);
                }
              }
            }
            tx.oncomplete = () => res();
            tx.onerror = () => rej(tx.error || new Error('Atomic restore transaction failed'));
          });
        },
        close() {
          db.close();
        },
      });
    };
  });
}

export function createSaveManager() {
  let driver = createMemoryDriver();
  let readyPromise = null;
  let initialized = false;
  let seqCounter = 0;

  function nextId(prefix) {
    seqCounter += 1;
    return `${prefix}_${Date.now()}_${seqCounter}`;
  }

  async function ensureDriver() {
    if (readyPromise) return readyPromise;
    readyPromise = (async () => {
      if (typeof indexedDB !== 'undefined') {
        try {
          driver = await openIndexedDbDriver();
        } catch {
          driver = createMemoryDriver();
        }
      } else {
        driver = createMemoryDriver();
      }
      initialized = true;
      return driver;
    })();
    return readyPromise;
  }

  async function loadProfile() {
    const drv = await ensureDriver();
    const raw = await drv.get('profile', STORAGE_KEYS.PROFILE_SINGLETON_KEY);
    if (!raw) {
      const fresh = createDefaultProfile();
      await drv.put('profile', STORAGE_KEYS.PROFILE_SINGLETON_KEY, fresh);
      return fresh;
    }
    const migrated = migrateSave(raw);
    if (raw.schemaVersion !== STORAGE_KEYS.SCHEMA_VERSION) {
      await drv.put('profile', STORAGE_KEYS.PROFILE_SINGLETON_KEY, migrated);
    }
    return migrated;
  }

  async function saveProfile(profile) {
    const drv = await ensureDriver();
    const migrated = migrateSave(profile);
    await drv.put('profile', STORAGE_KEYS.PROFILE_SINGLETON_KEY, migrated);
    return migrated;
  }

  async function enforceRingBuffer(storeName, maxEntries) {
    const drv = await ensureDriver();
    const entries = await drv.getAllEntries(storeName);
    if (entries.length <= maxEntries) return;
    entries.sort(([, a], [, b]) => (a?.savedAt ?? 0) - (b?.savedAt ?? 0));
    const overflow = entries.length - maxEntries;
    for (let i = 0; i < overflow; i += 1) {
      await drv.delete(storeName, entries[i][0]);
    }
  }

  async function saveReplay(replay) {
    const drv = await ensureDriver();
    const id = replay?.id || nextId('replay');
    const record = { ...cloneDeep(replay), id, savedAt: replay?.savedAt ?? Date.now(), seq: (seqCounter += 1) };
    await drv.put('replays', id, record);
    await enforceRingBuffer('replays', PERF_CONFIG.maxSavedReplays);
    return record;
  }

  async function listReplays() {
    const drv = await ensureDriver();
    const entries = await drv.getAllEntries('replays');
    return entries.map(([, v]) => v).sort((a, b) => (a?.savedAt ?? 0) - (b?.savedAt ?? 0) || (a?.seq ?? 0) - (b?.seq ?? 0));
  }

  async function appendBattleLog(entry) {
    const drv = await ensureDriver();
    const id = entry?.id || nextId('log');
    const record = { ...cloneDeep(entry), id, savedAt: entry?.savedAt ?? Date.now(), seq: (seqCounter += 1) };
    await drv.put('battleLogs', id, record);
    await enforceRingBuffer('battleLogs', PERF_CONFIG.maxBattleLogs);
    return record;
  }

  async function listBattleLogs() {
    const drv = await ensureDriver();
    const entries = await drv.getAllEntries('battleLogs');
    return entries.map(([, v]) => v).sort((a, b) => (a?.savedAt ?? 0) - (b?.savedAt ?? 0) || (a?.seq ?? 0) - (b?.seq ?? 0));
  }

  async function appendStatsRun(botInstanceId, run) {
    const drv = await ensureDriver();
    const key = botInstanceId || 'global';
    const existing = (await drv.get('statsRuns', key)) || [];
    const next = [...existing, { ...cloneDeep(run), savedAt: run?.savedAt ?? Date.now() }];
    const trimmed =
      next.length > PERF_CONFIG.maxStatsRunsPerBot
        ? next.slice(next.length - PERF_CONFIG.maxStatsRunsPerBot)
        : next;
    await drv.put('statsRuns', key, trimmed);
    return trimmed;
  }

  async function saveCustomMap(mapDoc) {
    const drv = await ensureDriver();
    const id = mapDoc?.id || nextId('map');
    const record = { ...cloneDeep(mapDoc), id, savedAt: mapDoc?.savedAt ?? Date.now() };
    await drv.put('customMaps', id, record);
    return record;
  }

  async function listCustomMaps() {
    const drv = await ensureDriver();
    const entries = await drv.getAllEntries('customMaps');
    return entries.map(([, v]) => v);
  }

  async function exportAllStores() {
    const drv = await ensureDriver();
    const out = {};
    for (const storeName of STORAGE_KEYS.OBJECT_STORES) {
      out[storeName] = await drv.getAllEntries(storeName);
    }
    return out;
  }

  async function overwriteAllStoresAtomic(storesPayload) {
    const drv = await ensureDriver();
    const normalized = {};
    for (const storeName of STORAGE_KEYS.OBJECT_STORES) {
      const entries = Array.isArray(storesPayload?.[storeName]) ? storesPayload[storeName] : [];
      if (storeName === 'profile') {
        const profileEntry = entries.find(([k]) => k === STORAGE_KEYS.PROFILE_SINGLETON_KEY);
        const migrated = migrateSave(profileEntry ? profileEntry[1] : null);
        normalized.profile = [[STORAGE_KEYS.PROFILE_SINGLETON_KEY, migrated]];
      } else {
        normalized[storeName] = cloneDeep(entries);
      }
    }
    await drv.clearAllAndWrite(normalized);
    return normalized.profile[0][1];
  }

  async function resetProfile(confirmFirst, confirmSecond) {
    if (confirmFirst !== true || confirmSecond !== STORAGE_KEYS.RESET_CONFIRM_TOKEN) {
      return { ok: false, reason: 'DOUBLE_CONFIRM_REQUIRED' };
    }
    const fresh = createDefaultProfile();
    const emptyStores = {};
    for (const storeName of STORAGE_KEYS.OBJECT_STORES) {
      emptyStores[storeName] = storeName === 'profile' ? [[STORAGE_KEYS.PROFILE_SINGLETON_KEY, fresh]] : [];
    }
    const drv = await ensureDriver();
    await drv.clearAllAndWrite(emptyStores);
    return { ok: true, profile: fresh };
  }

  function init() {
    initialized = true;
    // Kick off driver open cleanly when called in browser or tests.
    void ensureDriver();
    return api;
  }

  function update() {
    // Storage operations are explicit/async.
  }

  function exportState() {
    return {
      dbName: STORAGE_KEYS.INDEXEDDB_NAME,
      schemaVersion: STORAGE_KEYS.SCHEMA_VERSION,
      initialized,
      isIndexedDb: driver.isIndexedDb,
      stores: [...STORAGE_KEYS.OBJECT_STORES],
    };
  }

  function importState(saved) {
    if (saved && typeof saved.initialized === 'boolean') {
      initialized = saved.initialized;
    }
  }

  function dispose() {
    driver?.close?.();
    readyPromise = null;
    driver = createMemoryDriver();
    initialized = false;
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    ensureDriver,
    loadProfile,
    saveProfile,
    saveReplay,
    listReplays,
    appendBattleLog,
    listBattleLogs,
    appendStatsRun,
    saveCustomMap,
    listCustomMaps,
    exportAllStores,
    overwriteAllStoresAtomic,
    resetProfile,
    migrateSave,
    createDefaultProfile,
    formatExportFilename,
    getDbName: () => STORAGE_KEYS.INDEXEDDB_NAME,
    getSchemaVersion: () => STORAGE_KEYS.SCHEMA_VERSION,
  };

  return api;
}

export const saveManager = createSaveManager();

export const init = (ctx) => saveManager.init(ctx);
export const update = (dt, ctx) => saveManager.update(dt, ctx);
export const exportState = () => saveManager.exportState();
export const importState = (s) => saveManager.importState(s);
export const dispose = () => saveManager.dispose();

export default saveManager;
