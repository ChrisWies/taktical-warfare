/**
 * TACTICAL WARFARE (v1.4-final) — CommandFrame Input Router
 * Source: docs/specs/00_SPEC_CORE_ARCHITECTURE.md §5 & §8
 * Strictly decouples input from world/entity simulation across OFFLINE/HOST/CLIENT/WEGO modes.
 */

import { NET_CONFIG, PERF_CONFIG } from '../config/balanceConfig.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { keybindManager as defaultKeybindManager } from '../core/keybindManager.js';

export const COMMAND_FRAME_KEYS = Object.freeze([
  'tick',
  'slotId',
  'moveVec',
  'viewYawPitch',
  'sprint',
  'crouch',
  'jump',
  'fire',
  'ads',
  'reload',
  'interact',
  'ability',
  'weaponSlot',
  'possessionTargetId',
  'squadCmd',
  'tabOrder',
  'quickChatId',
  'smartPing',
]);

export function normalizeMoveVec(vec = [0, 0]) {
  const x = Number.isFinite(vec?.[0]) ? vec[0] : 0;
  const y = Number.isFinite(vec?.[1]) ? vec[1] : 0;
  const mag = Math.hypot(x, y);
  if (mag > 1) {
    return [x / mag, y / mag];
  }
  return [x, y];
}

export function createCommandFrame(overrides = {}) {
  const moveVec = normalizeMoveVec(overrides.moveVec);
  const rawYaw = Number.isFinite(overrides.viewYawPitch?.[0]) ? overrides.viewYawPitch[0] : 0;
  const rawPitch = Number.isFinite(overrides.viewYawPitch?.[1]) ? overrides.viewYawPitch[1] : 0;

  return {
    tick: Number.isInteger(overrides.tick) && overrides.tick >= 0 ? overrides.tick : 0,
    slotId: Number.isInteger(overrides.slotId) && overrides.slotId >= 0 ? overrides.slotId : 0,
    moveVec,
    viewYawPitch: [rawYaw, rawPitch],
    sprint: Boolean(overrides.sprint),
    crouch: Boolean(overrides.crouch),
    jump: Boolean(overrides.jump),
    fire: Boolean(overrides.fire),
    ads: Boolean(overrides.ads),
    reload: Boolean(overrides.reload),
    interact: Boolean(overrides.interact),
    ability: overrides.ability ?? null,
    weaponSlot: Number.isInteger(overrides.weaponSlot) && overrides.weaponSlot >= 0 ? overrides.weaponSlot : 0,
    possessionTargetId: overrides.possessionTargetId ?? null,
    squadCmd: overrides.squadCmd ?? null,
    tabOrder: overrides.tabOrder ?? null,
    quickChatId: overrides.quickChatId ?? null,
    smartPing: overrides.smartPing ?? null,
  };
}

export function validateCommandFrame(frame) {
  if (!frame || typeof frame !== 'object') {
    return { valid: false, missingKeys: [...COMMAND_FRAME_KEYS], extraKeys: [] };
  }
  const keys = Object.keys(frame);
  const missingKeys = COMMAND_FRAME_KEYS.filter((k) => !(k in frame));
  const extraKeys = keys.filter((k) => !COMMAND_FRAME_KEYS.includes(k));
  const validMove = Array.isArray(frame.moveVec) && frame.moveVec.length === 2;
  const validLook = Array.isArray(frame.viewYawPitch) && frame.viewYawPitch.length === 2;
  return {
    valid: missingKeys.length === 0 && extraKeys.length === 0 && validMove && validLook,
    missingKeys,
    extraKeys,
  };
}

export function createInputRouter({
  bus = defaultEventBus,
  keybinds = defaultKeybindManager,
} = {}) {
  let activeBus = bus;
  let activeKeybinds = keybinds;
  let netMode = 'OFFLINE';
  let localSlot = 0;
  let tick = 0;
  let wegoPhase = 'PLANNING';
  let wegoElapsedSec = 0;
  let activeContext = 'EGO';

  let currentInput = {
    moveVec: [0, 0],
    viewYawPitch: [0, 0],
    sprint: false,
    crouch: false,
    jump: false,
    fire: false,
    ads: false,
    reload: false,
    interact: false,
    weaponSlot: 0,
  };

  let oneShotQueue = {};
  let latestFrame = createCommandFrame();
  let outboundQueue = [];
  let hostRemoteFrames = new Map();
  let interpolationBuffer = [];
  let wegoOrderBatch = [];
  let listenersBound = false;
  const pressedKeys = new Set();
  const frameListeners = new Set();
  const hostBatchListeners = new Set();
  const wegoBatchListeners = new Set();

  function recomputeMoveFromKeys() {
    let x = 0;
    let y = 0;
    const kb = activeKeybinds;
    const fwd = kb?.getBinding('MOVE_FORWARD')?.primary ?? 'KeyW';
    const back = kb?.getBinding('MOVE_BACKWARD')?.primary ?? 'KeyS';
    const left = kb?.getBinding('MOVE_LEFT')?.primary ?? 'KeyA';
    const right = kb?.getBinding('MOVE_RIGHT')?.primary ?? 'KeyD';
    if (pressedKeys.has(fwd)) y += 1;
    if (pressedKeys.has(back)) y -= 1;
    if (pressedKeys.has(left)) x -= 1;
    if (pressedKeys.has(right)) x += 1;
    currentInput.moveVec = normalizeMoveVec([x, y]);
    currentInput.sprint = pressedKeys.has(kb?.getBinding('SPRINT')?.primary ?? 'ShiftLeft');
    currentInput.crouch = pressedKeys.has(kb?.getBinding('CROUCH')?.primary ?? 'ControlLeft');
  }

  function isEditableTarget(target) {
    if (!target || typeof target !== 'object') return false;
    const tag = (target.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
  }

  function resetTransientInput() {
    pressedKeys.clear();
    currentInput.moveVec = [0, 0];
    currentInput.sprint = false;
    currentInput.crouch = false;
    currentInput.jump = false;
    currentInput.fire = false;
    currentInput.ads = false;
    currentInput.reload = false;
    currentInput.interact = false;
  }

  function handleKeyDown(evt) {
    if (isEditableTarget(evt.target)) return;
    if (activeContext !== 'EGO') return;
    pressedKeys.add(evt.code);
    recomputeMoveFromKeys();
    const kb = activeKeybinds;
    if (!kb) return;
    if (kb.isActionTriggered('JUMP', evt.code, activeContext)) queueOneShot({ jump: true });
    if (kb.isActionTriggered('RELOAD', evt.code, activeContext)) queueOneShot({ reload: true });
    if (kb.isActionTriggered('INTERACT', evt.code, activeContext)) queueOneShot({ interact: true });
    if (kb.isActionTriggered('CMD_WAIT', evt.code, activeContext)) queueOneShot({ squadCmd: 'WAIT' });
    if (kb.isActionTriggered('CMD_FOLLOW', evt.code, activeContext)) queueOneShot({ squadCmd: 'FOLLOW' });
    if (kb.isActionTriggered('CMD_COVER_ME', evt.code, activeContext)) queueOneShot({ squadCmd: 'COVER_ME' });
    if (kb.isActionTriggered('CMD_RETREAT', evt.code, activeContext)) queueOneShot({ squadCmd: 'RETREAT' });
  }

  function handleKeyUp(evt) {
    pressedKeys.delete(evt.code);
    recomputeMoveFromKeys();
  }

  function handleMouseDown(evt) {
    if (activeContext !== 'EGO') return;
    if (evt.button === 0) currentInput.fire = true;
    if (evt.button === 2) currentInput.ads = true;
    if (evt.button === 1 && activeKeybinds?.isActionTriggered('SMART_PING', 'MouseMiddle', 'GLOBAL')) {
      queueOneShot({ smartPing: { source: 'MOUSE_MIDDLE' } });
    }
  }

  function handleMouseUp(evt) {
    if (evt.button === 0) currentInput.fire = false;
    if (evt.button === 2) currentInput.ads = false;
  }

  function bindBrowserListeners() {
    if (listenersBound || typeof window === 'undefined') return;
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    listenersBound = true;
  }

  function unbindBrowserListeners() {
    if (!listenersBound || typeof window === 'undefined') return;
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('keyup', handleKeyUp);
    window.removeEventListener('mousedown', handleMouseDown);
    window.removeEventListener('mouseup', handleMouseUp);
    listenersBound = false;
  }

  function setNetMode(mode, slot = localSlot) {
    if (!NET_CONFIG.netModes.includes(mode)) {
      throw new Error(`Unsupported netMode: ${mode}`);
    }
    netMode = mode;
    localSlot = Math.max(0, Math.min(NET_CONFIG.maxClients, Math.floor(slot)));
    if (mode !== 'CLIENT') outboundQueue = [];
    if (mode !== 'HOST') hostRemoteFrames.clear();
  }

  function setActiveContext(ctxName) {
    activeContext = ctxName || 'EGO';
    if (activeContext !== 'EGO') {
      resetTransientInput();
    }
  }

  function setControlInput(partial = {}) {
    if (!partial || typeof partial !== 'object') return;
    if ('moveVec' in partial) currentInput.moveVec = normalizeMoveVec(partial.moveVec);
    if ('viewYawPitch' in partial && Array.isArray(partial.viewYawPitch)) {
      currentInput.viewYawPitch = [partial.viewYawPitch[0] ?? 0, partial.viewYawPitch[1] ?? 0];
    }
    for (const key of ['sprint', 'crouch', 'jump', 'fire', 'ads', 'reload', 'interact']) {
      if (key in partial) currentInput[key] = Boolean(partial[key]);
    }
    if ('weaponSlot' in partial && Number.isInteger(partial.weaponSlot)) {
      currentInput.weaponSlot = partial.weaponSlot;
    }
  }

  function queueOneShot(fields = {}) {
    if (!fields || typeof fields !== 'object') return;
    oneShotQueue = { ...oneShotQueue, ...fields };
  }

  function ingestRemoteFrame(frame) {
    const normalized = createCommandFrame(frame);
    if (normalized.slotId < 0 || normalized.slotId > NET_CONFIG.maxClients) return false;
    hostRemoteFrames.set(normalized.slotId, normalized);
    return true;
  }

  function pushWorldDelta(snapshot, timestampMs = Date.now()) {
    interpolationBuffer.push({ snapshot, timestampMs });
    const cutoff = timestampMs - PERF_CONFIG.interpolationBufferMs * 4;
    while (interpolationBuffer.length > 1 && interpolationBuffer[0].timestampMs < cutoff) {
      interpolationBuffer.shift();
    }
  }

  function drainOutboundQueue() {
    const batch = outboundQueue;
    outboundQueue = [];
    return batch;
  }

  function getInterpolationSnapshot(nowMs = Date.now()) {
    if (interpolationBuffer.length === 0) return null;
    const targetMs = nowMs - PERF_CONFIG.interpolationBufferMs;
    let candidate = interpolationBuffer[0];
    for (const entry of interpolationBuffer) {
      if (entry.timestampMs <= targetMs) candidate = entry;
    }
    return candidate.snapshot;
  }

  function setWegoPhase(nextPhase) {
    if (nextPhase !== 'PLANNING' && nextPhase !== 'EXECUTION') {
      throw new Error(`Invalid WEGO phase: ${nextPhase}`);
    }
    const prevPhase = wegoPhase;
    wegoPhase = nextPhase;
    wegoElapsedSec = 0;

    if (prevPhase === 'PLANNING' && nextPhase === 'EXECUTION') {
      const lockedBatch = wegoOrderBatch.slice();
      wegoOrderBatch = [];
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'wego_lock' });
      for (const listener of Array.from(wegoBatchListeners)) {
        listener(lockedBatch);
      }
      return lockedBatch;
    }
    return [];
  }

  function onCommandFrame(listener) {
    if (typeof listener !== 'function') return () => {};
    frameListeners.add(listener);
    return () => frameListeners.delete(listener);
  }

  function onHostTickBatch(listener) {
    if (typeof listener !== 'function') return () => {};
    hostBatchListeners.add(listener);
    return () => hostBatchListeners.delete(listener);
  }

  function onWegoBatch(listener) {
    if (typeof listener !== 'function') return () => {};
    wegoBatchListeners.add(listener);
    return () => wegoBatchListeners.delete(listener);
  }

  function buildLocalFrame() {
    const frameOverrides = {
      tick,
      slotId: localSlot,
      ...currentInput,
      ...oneShotQueue,
    };
    oneShotQueue = {};

    if (netMode === 'WEGO' && wegoPhase === 'PLANNING') {
      if (frameOverrides.tabOrder !== null && frameOverrides.tabOrder !== undefined) {
        wegoOrderBatch.push({
          tick,
          slotId: localSlot,
          tabOrder: frameOverrides.tabOrder,
        });
      }
      // Lock real-time movement/fire during 45s WEGO planning phase (00_SPEC §8).
      frameOverrides.moveVec = [0, 0];
      frameOverrides.sprint = false;
      frameOverrides.crouch = false;
      frameOverrides.jump = false;
      frameOverrides.fire = false;
      frameOverrides.ads = false;
      frameOverrides.reload = false;
      frameOverrides.interact = false;
    }

    return createCommandFrame(frameOverrides);
  }

  function stepFrame(dt = 0) {
    const frame = buildLocalFrame();
    latestFrame = frame;
    tick += 1;

    if (netMode === 'WEGO') {
      wegoElapsedSec += dt;
      if (wegoPhase === 'PLANNING' && wegoElapsedSec >= NET_CONFIG.wegoPlanSec) {
        setWegoPhase('EXECUTION');
      } else if (wegoPhase === 'EXECUTION' && wegoElapsedSec >= NET_CONFIG.wegoSimSec) {
        setWegoPhase('PLANNING');
      }
      for (const listener of Array.from(frameListeners)) listener(frame);
      return frame;
    }

    if (netMode === 'OFFLINE') {
      // Zero-latency direct pass-through to local simulation.
      for (const listener of Array.from(frameListeners)) listener(frame);
      return frame;
    }

    if (netMode === 'CLIENT') {
      outboundQueue.push(frame);
      for (const listener of Array.from(frameListeners)) listener(frame);
      return frame;
    }

    if (netMode === 'HOST') {
      const slotFrames = new Map(hostRemoteFrames);
      slotFrames.set(localSlot, frame);
      hostRemoteFrames.clear();
      const sorted = Array.from(slotFrames.entries())
        .sort(([a], [b]) => a - b)
        .map(([, f]) => f);
      for (const listener of Array.from(hostBatchListeners)) listener(sorted, tick - 1);
      for (const listener of Array.from(frameListeners)) listener(frame);
      return sorted;
    }

    return frame;
  }

  function init(ctx = {}) {
    if (ctx.eventBus) activeBus = ctx.eventBus;
    if (ctx.keybindManager) activeKeybinds = ctx.keybindManager;
    if (ctx.netMode) setNetMode(ctx.netMode, ctx.localSlot ?? 0);
    if (ctx.bindDomListeners !== false) bindBrowserListeners();
    return api;
  }

  function update(dt = 0) {
    stepFrame(dt);
  }

  function exportState() {
    return {
      netMode,
      localSlot,
      tick,
      wegoPhase,
      wegoElapsedSec,
      latestFrame: createCommandFrame(latestFrame),
      outboundQueueLength: outboundQueue.length,
      wegoOrderBatchLength: wegoOrderBatch.length,
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (saved.netMode && NET_CONFIG.netModes.includes(saved.netMode)) netMode = saved.netMode;
    if (typeof saved.localSlot === 'number') localSlot = saved.localSlot;
    if (typeof saved.tick === 'number') tick = saved.tick;
    if (saved.wegoPhase === 'PLANNING' || saved.wegoPhase === 'EXECUTION') wegoPhase = saved.wegoPhase;
    if (typeof saved.wegoElapsedSec === 'number') wegoElapsedSec = saved.wegoElapsedSec;
    if (saved.latestFrame) latestFrame = createCommandFrame(saved.latestFrame);
  }

  function dispose() {
    unbindBrowserListeners();
    pressedKeys.clear();
    frameListeners.clear();
    hostBatchListeners.clear();
    wegoBatchListeners.clear();
    outboundQueue = [];
    hostRemoteFrames.clear();
    interpolationBuffer = [];
    wegoOrderBatch = [];
    oneShotQueue = {};
    tick = 0;
    wegoPhase = 'PLANNING';
    wegoElapsedSec = 0;
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    setNetMode,
    setActiveContext,
    getActiveContext: () => activeContext,
    resetTransientInput,
    setControlInput,
    queueOneShot,
    ingestRemoteFrame,
    pushWorldDelta,
    drainOutboundQueue,
    getInterpolationSnapshot,
    setWegoPhase,
    onCommandFrame,
    onHostTickBatch,
    onWegoBatch,
    stepFrame,
    getLatestFrame: () => createCommandFrame(latestFrame),
    getNetMode: () => netMode,
    getWegoPhase: () => wegoPhase,
    getWegoOrderBatch: () => wegoOrderBatch.slice(),
    getTick: () => tick,
  };

  return api;
}

export const inputRouter = createInputRouter();

export const init = (ctx) => inputRouter.init(ctx);
export const update = (dt, ctx) => inputRouter.update(dt, ctx);
export const exportState = () => inputRouter.exportState();
export const importState = (s) => inputRouter.importState(s);
export const dispose = () => inputRouter.dispose();

export default inputRouter;
