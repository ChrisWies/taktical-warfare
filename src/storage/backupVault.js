/**
 * TACTICAL WARFARE (v1.4-final) — 1-Click Full Backup Vault (.twarfare.bak)
 * Source: docs/specs/00_SPEC_CORE_ARCHITECTURE.md §1, §5 & §11
 */

import { STORAGE_KEYS } from '../config/balanceConfig.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { state as defaultState } from '../core/state.js';
import { saveManager as defaultSaveManager } from './saveManager.js';

const GZIP_MAGIC_0 = 0x1f;
const GZIP_MAGIC_1 = 0x8b;
const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

function getLocalStorageSafe() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function getBackupFilename(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const y = date.getUTCFullYear();
  const m = pad(date.getUTCMonth() + 1);
  const d = pad(date.getUTCDate());
  return `${STORAGE_KEYS.BACKUP_FILE_PREFIX}${y}-${m}-${d}${STORAGE_KEYS.BACKUP_PRIMARY_EXTENSION}`;
}

export function hasValidBackupExtension(filename) {
  if (!filename || typeof filename !== 'string') return false;
  const lower = filename.toLowerCase();
  return STORAGE_KEYS.BACKUP_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function fnv1aHex(str) {
  let hash = FNV_OFFSET_BASIS;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return `fnv1a:${hash.toString(16).padStart(8, '0')}`;
}

export async function computeChecksum(jsonString) {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    try {
      const encoded = new TextEncoder().encode(jsonString);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
      const bytes = new Uint8Array(digest);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `sha256:${hex}`;
    } catch {
      return fnv1aHex(jsonString);
    }
  }
  return fnv1aHex(jsonString);
}

async function gzipBytes(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  const stream = new CompressionStream('gzip');
  const writer = stream.writable.getWriter();
  await writer.write(bytes);
  await writer.close();
  const reader = stream.readable.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

async function gunzipBytes(bytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Gzip decompression unavailable in this environment');
  }
  const stream = new DecompressionStream('gzip');
  const writer = stream.writable.getWriter();
  await writer.write(bytes);
  await writer.close();
  const reader = stream.readable.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function collectLocalStorageSnapshot() {
  const ls = getLocalStorageSafe();
  const snapshot = {};
  if (!ls) return snapshot;
  for (let i = 0; i < ls.length; i += 1) {
    const key = ls.key(i);
    if (key && key.startsWith(STORAGE_KEYS.LOCALSTORAGE_PREFIX)) {
      snapshot[key] = ls.getItem(key);
    }
  }
  return snapshot;
}

function applyLocalStorageSnapshot(snapshot) {
  const ls = getLocalStorageSafe();
  if (!ls || !snapshot || typeof snapshot !== 'object') return;
  for (const [key, value] of Object.entries(snapshot)) {
    if (key.startsWith(STORAGE_KEYS.LOCALSTORAGE_PREFIX) && typeof value === 'string') {
      ls.setItem(key, value);
    }
  }
}

export function createBackupVault({
  saves = defaultSaveManager,
  stateStore = defaultState,
  bus = defaultEventBus,
} = {}) {
  let activeSaves = saves;
  let activeState = stateStore;
  let activeBus = bus;
  let lastBackupAt = 0;
  let lastRestoreAt = 0;

  async function createBackup({ compress = true, date = new Date() } = {}) {
    const stores = await activeSaves.exportAllStores();
    const localStorageData = collectLocalStorageSnapshot();
    const payload = {
      schemaVersion: STORAGE_KEYS.SCHEMA_VERSION,
      dbName: STORAGE_KEYS.INDEXEDDB_NAME,
      exportedAt: date.toISOString(),
      stores,
      localStorage: localStorageData,
    };

    const payloadJson = JSON.stringify(payload);
    const checksum = await computeChecksum(payloadJson);
    const envelope = {
      schemaVersion: STORAGE_KEYS.SCHEMA_VERSION,
      dbName: STORAGE_KEYS.INDEXEDDB_NAME,
      checksum,
      payload,
    };

    const rawBytes = new TextEncoder().encode(JSON.stringify(envelope));
    const compressed = compress ? await gzipBytes(rawBytes) : null;
    const bytes = compressed || rawBytes;
    const filename = getBackupFilename(date);

    lastBackupAt = date.getTime();
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'backup_complete_chime' });

    return {
      filename,
      bytes,
      compressed: Boolean(compressed),
      envelope,
    };
  }

  async function restoreBackup(inputBytesOrText, filename = `restore${STORAGE_KEYS.BACKUP_PRIMARY_EXTENSION}`) {
    if (!hasValidBackupExtension(filename)) {
      throw new Error(`Unsupported backup extension: ${filename}`);
    }

    let text;
    if (typeof inputBytesOrText === 'string') {
      text = inputBytesOrText;
    } else if (inputBytesOrText instanceof Uint8Array) {
      const isGzip =
        inputBytesOrText.length >= 2 &&
        inputBytesOrText[0] === GZIP_MAGIC_0 &&
        inputBytesOrText[1] === GZIP_MAGIC_1;
      const decodedBytes = isGzip ? await gunzipBytes(inputBytesOrText) : inputBytesOrText;
      text = new TextDecoder().decode(decodedBytes);
    } else if (inputBytesOrText instanceof ArrayBuffer) {
      return restoreBackup(new Uint8Array(inputBytesOrText), filename);
    } else {
      throw new Error('Invalid backup input format');
    }

    const envelope = JSON.parse(text);
    if (!envelope || typeof envelope !== 'object' || !envelope.payload) {
      throw new Error('Malformed backup envelope');
    }

    const { payload, checksum } = envelope;
    if (payload.dbName && !STORAGE_KEYS.LEGACY_DB_NAMES.includes(payload.dbName)) {
      throw new Error(`Unsupported database name in backup: ${payload.dbName}`);
    }

    const expectedChecksum = await computeChecksum(JSON.stringify(payload));
    if (!checksum || checksum !== expectedChecksum) {
      throw new Error('Backup integrity checksum mismatch');
    }

    const migratedProfile = await activeSaves.overwriteAllStoresAtomic(payload.stores || {});
    applyLocalStorageSnapshot(payload.localStorage);
    activeState?.updateSlice('meta', migratedProfile, 'backup_restore');
    lastRestoreAt = Date.now();
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'backup_complete_chime' });

    return {
      ok: true,
      filename,
      profile: migratedProfile,
      checksumVerified: true,
      schemaVersion: migratedProfile.schemaVersion,
    };
  }

  function init(ctx = {}) {
    if (ctx.saveManager) activeSaves = ctx.saveManager;
    if (ctx.state) activeState = ctx.state;
    if (ctx.eventBus) activeBus = ctx.eventBus;
    return api;
  }

  function update() {
    // Backup operations are user/event triggered.
  }

  function exportState() {
    return {
      lastBackupAt,
      lastRestoreAt,
      acceptedExtensions: [...STORAGE_KEYS.BACKUP_EXTENSIONS],
      primaryExtension: STORAGE_KEYS.BACKUP_PRIMARY_EXTENSION,
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.lastBackupAt === 'number') lastBackupAt = saved.lastBackupAt;
    if (typeof saved.lastRestoreAt === 'number') lastRestoreAt = saved.lastRestoreAt;
  }

  function dispose() {
    lastBackupAt = 0;
    lastRestoreAt = 0;
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    createBackup,
    restoreBackup,
    getBackupFilename,
    computeChecksum,
    hasValidBackupExtension,
  };

  return api;
}

export const backupVault = createBackupVault();

export const init = (ctx) => backupVault.init(ctx);
export const update = (dt, ctx) => backupVault.update(dt, ctx);
export const exportState = () => backupVault.exportState();
export const importState = (s) => backupVault.importState(s);
export const dispose = () => backupVault.dispose();

export default backupVault;
