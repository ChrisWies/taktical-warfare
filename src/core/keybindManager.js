/**
 * TACTICAL WARFARE (v1.4-final) — Context-Aware Keybind Manager
 * Source: docs/specs/00_SPEC_CORE_ARCHITECTURE.md §9 & 01_SPEC_BALANCE_DATA.md §11.3
 */

import {
  DEFAULT_KEYBINDS_TABLE,
  KEYBIND_PRESETS,
  RESERVED_GLOBAL_KEYS,
  STORAGE_KEYS,
} from '../config/balanceConfig.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from './eventBus.js';
import { state as defaultState } from './state.js';

function getLocalStorageSafe() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function normalizeCombo(combo) {
  if (!combo || typeof combo !== 'string') return '';
  return combo.trim();
}

function formatKeyToken(token) {
  if (!token) return '';
  const map = {
    MouseLeft: 'LMB',
    MouseRight: 'RMB',
    MouseMiddle: 'MMB',
    ShiftLeft: 'SHIFT',
    ShiftRight: 'SHIFT',
    ControlLeft: 'CTRL',
    ControlRight: 'CTRL',
    AltLeft: 'ALT',
    AltRight: 'ALT',
    Space: 'SPACE',
    Escape: 'ESC',
    Tab: 'TAB',
  };
  if (map[token]) return map[token];
  if (token.startsWith('Key')) return token.slice(3).toUpperCase();
  if (token.startsWith('Digit')) return token.slice(5);
  return token.toUpperCase();
}

export function formatComboLabel(combo) {
  if (!combo) return '—';
  return combo.split('+').map(formatKeyToken).join('+');
}

function contextsOverlap(ctxA = [], ctxB = []) {
  if (ctxA.includes('GLOBAL') || ctxB.includes('GLOBAL')) return true;
  return ctxA.some((c) => ctxB.includes(c));
}

function cloneBindingsFromPreset(presetName) {
  const source = KEYBIND_PRESETS[presetName] || DEFAULT_KEYBINDS_TABLE;
  const out = {};
  for (const [actionId, spec] of Object.entries(source)) {
    out[actionId] = {
      primary: spec.primary,
      secondary: spec.secondary ?? null,
      contexts: [...spec.contexts],
    };
  }
  return out;
}

export function createKeybindManager({ stateStore = defaultState, bus = defaultEventBus } = {}) {
  let store = stateStore;
  let activeBus = bus;
  let presetName = 'DEFAULT';
  let touchpadMode = false;
  let customOverrides = {};
  let resolvedBindings = cloneBindingsFromPreset('DEFAULT');

  function rebuildResolved() {
    resolvedBindings = cloneBindingsFromPreset(presetName);

    // Apply touchpad override for SMART_PING (00_SPEC §9)
    if (resolvedBindings.SMART_PING) {
      resolvedBindings.SMART_PING.primary = touchpadMode ? 'KeyY' : 'MouseMiddle';
      resolvedBindings.SMART_PING.secondary = touchpadMode ? 'MouseMiddle' : 'KeyY';
    }

    for (const [actionId, override] of Object.entries(customOverrides)) {
      if (!resolvedBindings[actionId]) continue;
      if (typeof override === 'string') {
        resolvedBindings[actionId].primary = normalizeCombo(override);
      } else if (override && typeof override === 'object') {
        if ('primary' in override) resolvedBindings[actionId].primary = normalizeCombo(override.primary) || null;
        if ('secondary' in override) resolvedBindings[actionId].secondary = normalizeCombo(override.secondary) || null;
      }
    }
  }

  function persist() {
    const controlsPatch = {
      keybindPreset: presetName,
      touchpadMode,
      keybinds: { ...customOverrides },
    };

    if (store) {
      const meta = store.getSlice('meta');
      if (meta && meta.userSettings) {
        store.updateSlice(
          'meta',
          {
            ...meta,
            userSettings: {
              ...meta.userSettings,
              controls: {
                ...meta.userSettings.controls,
                ...controlsPatch,
              },
            },
          },
          'keybinds',
        );
      }
    }

    const ls = getLocalStorageSafe();
    if (ls) {
      try {
        const existingRaw = ls.getItem(STORAGE_KEYS.SETTINGS_KEY);
        const existing = existingRaw ? JSON.parse(existingRaw) : {};
        existing.controls = { ...(existing.controls || {}), ...controlsPatch };
        ls.setItem(STORAGE_KEYS.SETTINGS_KEY, JSON.stringify(existing));
      } catch {
        // Ignore storage quota/serialization errors in restricted environments.
      }
    }
  }

  function loadFromSources() {
    const metaControls = store?.getSlice('meta')?.userSettings?.controls;
    let saved = metaControls ? { ...metaControls } : {};

    const ls = getLocalStorageSafe();
    if (ls) {
      try {
        const raw = ls.getItem(STORAGE_KEYS.SETTINGS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.controls === 'object') {
            saved = { ...saved, ...parsed.controls };
          }
        }
      } catch {
        // Ignore malformed localStorage cache.
      }
    }

    presetName = KEYBIND_PRESETS[saved.keybindPreset] ? saved.keybindPreset : 'DEFAULT';
    touchpadMode = Boolean(saved.touchpadMode);
    customOverrides =
      saved.keybinds && typeof saved.keybinds === 'object' && !Array.isArray(saved.keybinds)
        ? { ...saved.keybinds }
        : {};
    rebuildResolved();
  }

  function checkConflict(actionId, keyCombo, slot = 'primary') {
    const normalized = normalizeCombo(keyCombo);
    const target = resolvedBindings[actionId];
    if (!target || !normalized) {
      return { hasConflict: false, conflicts: [] };
    }

    const conflicts = [];

    if (
      RESERVED_GLOBAL_KEYS.includes(normalized) &&
      target.primary !== normalized &&
      target.secondary !== normalized
    ) {
      conflicts.push({ actionId: 'RESERVED_GLOBAL', key: normalized, reason: 'reserved' });
    }

    for (const [otherId, other] of Object.entries(resolvedBindings)) {
      if (otherId === actionId) continue;
      if (!contextsOverlap(target.contexts, other.contexts)) continue;
      const otherKeys = [other.primary, other.secondary].filter(Boolean);
      if (otherKeys.includes(normalized)) {
        conflicts.push({
          actionId: otherId,
          key: normalized,
          slot,
          sharedContexts: target.contexts.filter(
            (c) => other.contexts.includes(c) || c === 'GLOBAL' || other.contexts.includes('GLOBAL'),
          ),
        });
      }
    }

    return { hasConflict: conflicts.length > 0, conflicts };
  }

  function rebind(actionId, keyCombo, slot = 'primary') {
    if (!resolvedBindings[actionId]) {
      return { ok: false, reason: 'UNKNOWN_ACTION', conflicts: [] };
    }
    const normalized = normalizeCombo(keyCombo);
    if (!normalized) {
      return { ok: false, reason: 'EMPTY_KEY', conflicts: [] };
    }
    const conflictResult = checkConflict(actionId, normalized, slot);
    if (conflictResult.hasConflict) {
      return { ok: false, reason: 'CONFLICT', conflicts: conflictResult.conflicts };
    }

    const prevOverride = customOverrides[actionId];
    const nextEntry =
      prevOverride && typeof prevOverride === 'object'
        ? { ...prevOverride }
        : { primary: resolvedBindings[actionId].primary, secondary: resolvedBindings[actionId].secondary };

    nextEntry[slot === 'secondary' ? 'secondary' : 'primary'] = normalized;
    customOverrides[actionId] = nextEntry;
    rebuildResolved();
    persist();
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'ui_setting_tick' });

    return { ok: true, binding: { ...resolvedBindings[actionId] } };
  }

  function applyPreset(nextPreset) {
    if (!KEYBIND_PRESETS[nextPreset]) {
      return { ok: false, reason: 'UNKNOWN_PRESET' };
    }
    presetName = nextPreset;
    customOverrides = {};
    rebuildResolved();
    persist();
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'ui_setting_tick' });
    return { ok: true, preset: presetName };
  }

  function setTouchpadMode(enabled) {
    touchpadMode = Boolean(enabled);
    // Clear any manual override only when switching mode so primary updates cleanly.
    delete customOverrides.SMART_PING;
    rebuildResolved();
    persist();
    return { ok: true, touchpadMode, smartPing: { ...resolvedBindings.SMART_PING } };
  }

  function resetToDefault() {
    presetName = 'DEFAULT';
    touchpadMode = false;
    customOverrides = {};
    rebuildResolved();
    persist();
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'ui_setting_tick' });
    return { ok: true, preset: presetName };
  }

  function getBinding(actionId) {
    const entry = resolvedBindings[actionId];
    return entry ? { primary: entry.primary, secondary: entry.secondary, contexts: [...entry.contexts] } : null;
  }

  function getLabel(actionId) {
    const entry = resolvedBindings[actionId];
    if (!entry) return '';
    return formatComboLabel(entry.primary || entry.secondary || '');
  }

  function getAllBindings() {
    const out = {};
    for (const [id, entry] of Object.entries(resolvedBindings)) {
      out[id] = { primary: entry.primary, secondary: entry.secondary, contexts: [...entry.contexts] };
    }
    return out;
  }

  function isActionTriggered(actionId, codeWithMods, activeContext = 'GLOBAL') {
    const entry = resolvedBindings[actionId];
    if (!entry) return false;
    if (activeContext && !entry.contexts.includes('GLOBAL') && !entry.contexts.includes(activeContext)) {
      return false;
    }
    const normalized = normalizeCombo(codeWithMods);
    return entry.primary === normalized || entry.secondary === normalized;
  }

  function findPresetConflicts(name = presetName) {
    const table = KEYBIND_PRESETS[name] || resolvedBindings;
    const ids = Object.keys(table);
    const conflicts = [];
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        const aId = ids[i];
        const bId = ids[j];
        const a = table[aId];
        const b = table[bId];
        if (!contextsOverlap(a.contexts, b.contexts)) continue;
        const aKeys = [a.primary, a.secondary].filter(Boolean);
        const bKeys = [b.primary, b.secondary].filter(Boolean);
        for (const key of aKeys) {
          if (bKeys.includes(key)) {
            conflicts.push({ aId, bId, key });
          }
        }
      }
    }
    return conflicts;
  }

  function init(ctx = {}) {
    if (ctx.state) store = ctx.state;
    if (ctx.eventBus) activeBus = ctx.eventBus;
    loadFromSources();
    return api;
  }

  function update() {
    // Event-driven module; no per-tick work required.
  }

  function exportState() {
    return {
      presetName,
      touchpadMode,
      customOverrides: { ...customOverrides },
      bindings: getAllBindings(),
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (KEYBIND_PRESETS[saved.presetName]) presetName = saved.presetName;
    if (typeof saved.touchpadMode === 'boolean') touchpadMode = saved.touchpadMode;
    if (saved.customOverrides && typeof saved.customOverrides === 'object') {
      customOverrides = { ...saved.customOverrides };
    }
    rebuildResolved();
  }

  function dispose() {
    customOverrides = {};
    presetName = 'DEFAULT';
    touchpadMode = false;
    rebuildResolved();
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    checkConflict,
    rebind,
    applyPreset,
    setTouchpadMode,
    resetToDefault,
    getBinding,
    getLabel,
    getAllBindings,
    isActionTriggered,
    findPresetConflicts,
    getPreset: () => presetName,
    isTouchpadMode: () => touchpadMode,
  };

  return api;
}

export const keybindManager = createKeybindManager();

export const init = (ctx) => keybindManager.init(ctx);
export const update = (dt, ctx) => keybindManager.update(dt, ctx);
export const exportState = () => keybindManager.exportState();
export const importState = (s) => keybindManager.importState(s);
export const dispose = () => keybindManager.dispose();

export default keybindManager;
