/**
 * TACTICAL WARFARE (v1.4-final) — Typed Synchronous Pub/Sub Event Bus
 * Source: docs/specs/00_SPEC_CORE_ARCHITECTURE.md §5 & §7
 */

export const CORE_EVENTS = Object.freeze({
  AUDIO_PLAY: 'audio:play',
  AUDIO_MUSIC_THREAT: 'audio:musicThreat',
  COMBAT_SHOT: 'combat:shot',
  COMBAT_HIT: 'combat:hit',
  COMBAT_MISS: 'combat:miss',
  COMBAT_KILL: 'combat:kill',
  COMBAT_RICOCHET: 'combat:ricochet',
  COMBAT_COOKOFF: 'combat:cookoff',
  COMBAT_SCORCH: 'combat:scorch',
  PLAYER_HIT: 'player:hit',
  POSSESSION_START: 'possession:start',
  POSSESSION_CANCEL: 'possession:cancel',
  POSSESSION_SWITCH: 'possession:switch',
  POSSESSION_EJECT: 'possession:eject',
  POSSESSION_REBOOT: 'possession:reboot',
  COMMAND_GO_CODE: 'command:goCode',
  COMMAND_STANCE: 'command:stance',
  COMMAND_OVERRIDE: 'command:override',
  COMMAND_GHOST_PING: 'command:ghostPing',
  COMMAND_SMART_PING: 'command:smartPing',
  COMMAND_SKETCH: 'command:sketch',
  COMMAND_QUICK_CHAT: 'command:quickChat',
  ENV_PHASE_CHANGE: 'env:phaseChange',
  ENV_WEATHER_CHANGE: 'env:weatherChange',
  ENV_AIR_EVENT: 'env:airEvent',
  ENV_GROUND_EVENT: 'env:groundEvent',
  SAPPER_BURROW: 'sapper:burrow',
  SAPPER_FORCED_SURFACE: 'sapper:forcedSurface',
  SAPPER_C4_PLANT: 'sapper:c4Plant',
  SAPPER_C4_DEFUSE: 'sapper:c4Defuse',
  META_SCRAP_CHANGE: 'meta:scrapChange',
  META_XP_GAIN: 'meta:xpGain',
  META_RANK_UP: 'meta:rankUp',
  META_CONTRACT_DONE: 'meta:contractDone',
  META_TROPHY_UNLOCKED: 'meta:trophyUnlocked',
  NET_PEER_DISCONNECT: 'net:peerDisconnect',
  NET_PEER_RECONNECT: 'net:peerReconnect',
  NET_CEASEFIRE: 'net:ceasefire',
  UI_TOOLTIP: 'ui:tooltip',
  STATE_APP: 'state:app',
  STATE_MATCH: 'state:match',
  STATE_ENTITIES: 'state:entities',
  STATE_COMMAND: 'state:command',
  STATE_META: 'state:meta',
  STATE_NET: 'state:net',
});

export function createEventBus() {
  const listeners = new Map();
  let emittedCount = 0;
  let lastEvent = null;

  function on(event, handler) {
    if (typeof handler !== 'function') return () => {};
    let bucket = listeners.get(event);
    if (!bucket) {
      bucket = new Set();
      listeners.set(event, bucket);
    }
    bucket.add(handler);
    return () => off(event, handler);
  }

  function once(event, handler) {
    if (typeof handler !== 'function') return () => {};
    const wrapper = (payload) => {
      off(event, wrapper);
      handler(payload);
    };
    return on(event, wrapper);
  }

  function off(event, handler) {
    const bucket = listeners.get(event);
    if (!bucket) return;
    bucket.delete(handler);
    if (bucket.size === 0) {
      listeners.delete(event);
    }
  }

  function emit(event, payload) {
    emittedCount += 1;
    lastEvent = event;
    const bucket = listeners.get(event);
    if (!bucket || bucket.size === 0) return 0;
    const snapshot = Array.from(bucket);
    for (const fn of snapshot) {
      fn(payload);
    }
    return snapshot.length;
  }

  function clear(event) {
    if (event !== undefined) {
      listeners.delete(event);
    } else {
      listeners.clear();
    }
  }

  function listenerCount(event) {
    if (event !== undefined) {
      return listeners.get(event)?.size ?? 0;
    }
    let total = 0;
    for (const bucket of listeners.values()) {
      total += bucket.size;
    }
    return total;
  }

  function init() {
    return api;
  }

  function update() {
    // Synchronous bus requires no per-tick work.
  }

  function exportState() {
    return {
      emittedCount,
      lastEvent,
      channels: Array.from(listeners.keys()),
      listenerTotal: listenerCount(),
    };
  }

  function importState(saved) {
    if (saved && typeof saved === 'object') {
      if (typeof saved.emittedCount === 'number') emittedCount = saved.emittedCount;
      if (typeof saved.lastEvent === 'string' || saved.lastEvent === null) lastEvent = saved.lastEvent;
    }
  }

  function dispose() {
    clear();
    emittedCount = 0;
    lastEvent = null;
  }

  const api = {
    on,
    once,
    off,
    emit,
    clear,
    listenerCount,
    init,
    update,
    exportState,
    importState,
    dispose,
  };

  return api;
}

export const eventBus = createEventBus();

export const on = (...args) => eventBus.on(...args);
export const once = (...args) => eventBus.once(...args);
export const off = (...args) => eventBus.off(...args);
export const emit = (...args) => eventBus.emit(...args);
export const clear = (...args) => eventBus.clear(...args);
export const listenerCount = (...args) => eventBus.listenerCount(...args);
export const init = (...args) => eventBus.init(...args);
export const update = (...args) => eventBus.update(...args);
export const exportState = (...args) => eventBus.exportState(...args);
export const importState = (...args) => eventBus.importState(...args);
export const dispose = (...args) => eventBus.dispose(...args);

export default eventBus;
