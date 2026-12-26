/**
 * TACTICAL WARFARE (P5a) — UI Dirty-Flag Event Throttle (`Kritik #7` UI_DIRTY_FLAG_THROTTLE)
 * Source: docs/specs/00_SPEC_CORE_ARCHITECTURE.md §4
 * Coalesces high-frequency eventBus burst updates behind dirty flags and flushes DOM mutations
 * at a capped cadence (default 18 Hz / 15–20 Hz window) instead of per-event or per-rAF thrashing.
 */

import { UI_THROTTLE_CONFIG } from '../config/balanceConfig.js';

export function createUiDirtyThrottle({
  targetHz = UI_THROTTLE_CONFIG.targetHz,
  minIntervalSec = null,
} = {}) {
  const safeHz = Math.max(1, Number(targetHz) || UI_THROTTLE_CONFIG.targetHz);
  const interval = Number.isFinite(minIntervalSec) && minIntervalSec > 0
    ? minIntervalSec
    : (1 / safeHz);

  const dirtyMap = new Map();
  let accumSec = 0;
  let flushes = 0;
  let coalescedEvents = 0;

  function markDirty(channel, payload = true) {
    if (!channel) return;
    if (dirtyMap.has(channel)) {
      coalescedEvents += 1;
    }
    dirtyMap.set(channel, payload);
  }

  function isDirty(channel = null) {
    if (channel !== null && channel !== undefined) {
      return dirtyMap.has(channel);
    }
    return dirtyMap.size > 0;
  }

  function flush(dt = 0, handlers = {}) {
    if (Number.isFinite(dt) && dt > 0) {
      accumSec += dt;
    }
    if (accumSec < interval || dirtyMap.size === 0) {
      return 0;
    }
    accumSec = accumSec % interval;
    const entries = Array.from(dirtyMap.entries());
    dirtyMap.clear();
    let handled = 0;
    for (let i = 0; i < entries.length; i += 1) {
      const [ch, payload] = entries[i];
      const fn = handlers?.[ch];
      if (typeof fn === 'function') {
        fn(payload);
        handled += 1;
      }
    }
    flushes += 1;
    return handled;
  }

  function getStats() {
    return {
      flushes,
      coalescedEvents,
      pendingCount: dirtyMap.size,
      minIntervalSec: interval,
      targetHz: Math.round(1 / interval),
    };
  }

  function reset() {
    dirtyMap.clear();
    accumSec = 0;
    flushes = 0;
    coalescedEvents = 0;
  }

  return {
    markDirty,
    isDirty,
    flush,
    getStats,
    reset,
  };
}

export default createUiDirtyThrottle;
