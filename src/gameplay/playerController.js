/**
 * TACTICAL WARFARE (v1.4-final) — First-Person 3D Player Controller (P1)
 * Source: docs/specs/02_SPEC_ARENA_WORLD_RENDERER.md §5 & 03_SPEC_GAMEPLAY_POSSESSION.md §1, §3 & §4
 * PointerLock mouse-look, continuous 3D locomotion @ 60 FPS, radius-aware cylinder-grid collision
 * with substeps, Sprint/Crouch/Jump, 1/2/3 weapons, 4 Frag Grenade, F Uplink, J+1/J+2 flank,
 * T Top-Down snippet (16m), E 2.0s Pedestal channel, 0.52s Hit-Flash, Dev-Cheats (Ctrl+Alt+C/X).
 */

import { CHASSIS_STATS, USER_SETTINGS_DEFAULTS } from '../config/balanceConfig.js';
import { getWeapon } from '../config/weaponsRegistry.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { keybindManager as defaultKeybindManager } from '../core/keybindManager.js';
import { TILE, TILE_PROPERTIES } from '../world/arenaRegistry.js';
import { getHexMetrics, hexNormDist } from '../world/mazeGenerator.js';
import { aimDirFromYawPitch } from './weapons.js';
import { inputRouter as defaultInputRouter } from './inputRouter.js';

const BASE_SPEED = 5.4;
const SPRINT_MULT = 1.35;
const CROUCH_MULT = 0.6;
const EYE_STAND = 1.55;
const EYE_CROUCH = 0.98;
const GRAVITY = 18.0;
const JUMP_VEL = 6.3;
const PITCH_LIMIT = 1.43;
const TOPDOWN_WALL_TOP_Y = 3.2;

export const DRONE_MIN_Y = 0.8;
export const DRONE_MAX_Y = 10.0;
export const DRONE_BORDER_MARGIN = 8.0;
const DRONE_BASE_SPEED = 11.5;
const DRONE_BOOST_MULT = 1.85;

export function clampDronePosition(pos, arena) {
  const arenaW = arena?.width ?? 40;
  const arenaH = arena?.height ?? 40;
  let x = Number.isFinite(pos?.x) ? pos.x : arenaW * 0.5;
  let y = Number.isFinite(pos?.y) ? pos.y : 7.0;
  let z = Number.isFinite(pos?.z) ? pos.z : arenaH * 0.5;

  y = Math.max(DRONE_MIN_Y, Math.min(DRONE_MAX_Y, y));

  if (arena?.shape === 'hex' || arena?.hexVoidMask) {
    const { cx, cz, rxOuter, rzOuter } = getHexMetrics(arenaW, arenaH);
    const rxLim = rxOuter + DRONE_BORDER_MARGIN;
    const rzLim = rzOuter + DRONE_BORDER_MARGIN;
    const d = hexNormDist(x, z, cx, cz, rxLim, rzLim);
    if (d > 1.0) {
      x = cx + (x - cx) / d;
      z = cz + (z - cz) / d;
    }
  } else {
    x = Math.max(-DRONE_BORDER_MARGIN, Math.min(arenaW + DRONE_BORDER_MARGIN, x));
    z = Math.max(-DRONE_BORDER_MARGIN, Math.min(arenaH + DRONE_BORDER_MARGIN, z));
  }

  return { x, y, z };
}

export function computeTopDownCameraPose({ arenaW = 40, arenaH = 40, vpW = 1280, vpH = 720, fovDeg = 72 } = {}) {
  const safeVpW = Math.max(1, vpW);
  const safeVpH = Math.max(1, vpH);
  const aspect = Math.max(0.5, safeVpW / safeVpH);
  const tanHalfFov = Math.tan((fovDeg * Math.PI) / 360);

  const topFrac = Math.min(0.22, Math.max(0.11, 86 / safeVpH));
  const bottomFrac = Math.min(0.16, Math.max(0.08, 60 / safeVpH));
  const sideFrac = Math.min(0.18, Math.max(0.10, 128 / safeVpW));
  const usableV = Math.max(0.45, 1 - topFrac - bottomFrac);
  const usableH = Math.max(0.45, 1 - sideFrac * 2);

  const dForZ = (arenaH * 1.06) / (2 * tanHalfFov * usableV);
  const dForX = (arenaW * 1.06) / (2 * tanHalfFov * aspect * usableH);
  const camY = Math.max(28, TOPDOWN_WALL_TOP_Y + Math.max(dForZ, dForX));

  const visHAtWalls = 2 * (camY - TOPDOWN_WALL_TOP_Y) * tanHalfFov;
  const camZ = arenaH * 0.5 - ((topFrac - bottomFrac) * 0.5) * visHAtWalls;

  return {
    x: arenaW * 0.5,
    y: camY,
    z: camZ,
    yaw: 0,
    pitch: -Math.PI * 0.5 + 0.001,
  };
}

export function createPlayerController({
  bus = defaultEventBus,
  router = defaultInputRouter,
  keybinds = defaultKeybindManager,
} = {}) {
  let activeBus = bus;
  let activeRouter = router;
  let activeKeybinds = keybinds;
  let canvasEl = null;
  let arena = null;
  let worldRenderer = null;
  let weapons = null;
  let items = null;
  let possession = null;
  let localSlot = 0;

  // Camera & input state
  let yaw = 0;
  let pitch = 0;
  let mouseSens = USER_SETTINGS_DEFAULTS.controls.mouseSens;
  let invertY = USER_SETTINGS_DEFAULTS.controls.invertY;
  let globalSpeedScale = 1.0;
  let pointerLocked = false;
  let inputSuppressed = false;
  let topDownActive = false;
  let droneMode = false;
  let droneFrozen = false;
  let dronePos = { x: 20, y: 7.0, z: 25 };
  let droneLmbHeld = false;
  let droneRmbHeld = false;
  let programmaticUnlockPending = false;
  let onUserPointerUnlock = null;
  let onDroneStateChange = null;

  function applyTopDownCamera() {
    const arenaW = arena?.width ?? 40;
    const arenaH = arena?.height ?? 40;
    const vpW = canvasEl?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const vpH = canvasEl?.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 720);
    const pose = computeTopDownCameraPose({ arenaW, arenaH, vpW, vpH, fovDeg: 72 });
    worldRenderer?.setCameraTransform?.(pose.x, pose.y, pose.z, pose.yaw, pose.pitch);
  }
  let currentEyeHeight = EYE_STAND;
  let velX = 0;
  let velY = 0;
  let velZ = 0;
  let onGround = true;

  // Timers & feedback
  let hitFlashTimer = 0;
  let hitMarkerTimer = 0;
  let interactTimer = 0;
  let footstepTimer = 0;
  let interactTarget = null;
  let pedestalCompleted = false;
  let flankChordActive = false;
  let listenersBound = false;
  let unsubFrame = null;
  let latestFrame = null;

  // Dev cheats
  const cheats = {
    godMode: false,
    infAmmo: false,
    noclip: false,
  };

  function getActiveBot() {
    return possession?.getActive?.(localSlot) ?? null;
  }

  function isCellSolid(gx, gz) {
    if (!arena?.grid) return false;
    if (gz < 0 || gz >= arena.height || gx < 0 || gx >= arena.width) return true;
    return !TILE_PROPERTIES[arena.grid[gz][gx]]?.walkable;
  }

  function resolveCylinderGridCollision(bot, nextX, nextZ) {
    if (cheats.noclip || !arena?.grid) {
      bot.x = Math.max(0.5, Math.min((arena?.width ?? 40) - 0.5, nextX));
      bot.z = Math.max(0.5, Math.min((arena?.height ?? 40) - 0.5, nextZ));
      return;
    }

    const r = bot.radius ?? CHASSIS_STATS[bot.chassisId]?.radius ?? 0.5;
    let x = Math.max(1 + r, Math.min(arena.width - 1 - r, nextX));
    let z = Math.max(1 + r, Math.min(arena.height - 1 - r, nextZ));

    const minGx = Math.max(0, Math.floor(x - r - 0.1));
    const maxGx = Math.min(arena.width - 1, Math.floor(x + r + 0.1));
    const minGz = Math.max(0, Math.floor(z - r - 0.1));
    const maxGz = Math.min(arena.height - 1, Math.floor(z + r + 0.1));

    for (let gz = minGz; gz <= maxGz; gz += 1) {
      for (let gx = minGx; gx <= maxGx; gx += 1) {
        if (!isCellSolid(gx, gz)) continue;
        const nearestX = Math.max(gx, Math.min(gx + 1, x));
        const nearestZ = Math.max(gz, Math.min(gz + 1, z));
        const dx = x - nearestX;
        const dz = z - nearestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < r * r) {
          const dist = Math.sqrt(distSq);
          if (dist > 1e-6) {
            const push = r - dist;
            x += (dx / dist) * push;
            z += (dz / dist) * push;
          } else {
            // Inside cell fallback: push out along smallest overlap axis
            const ox = Math.min(x - gx, gx + 1 - x);
            const oz = Math.min(z - gz, gz + 1 - z);
            if (ox < oz) x = x - gx < gx + 1 - x ? gx - r : gx + 1 + r;
            else z = z - gz < gz + 1 - z ? gz - r : gz + 1 + r;
          }
        }
      }
    }

    bot.x = Math.max(1 + r, Math.min(arena.width - 1 - r, x));
    bot.z = Math.max(1 + r, Math.min(arena.height - 1 - r, z));
  }

  function applySoftBotSeparation(bot, bots) {
    if (cheats.noclip) return;
    const r = bot.radius ?? 0.5;
    for (let i = 0; i < bots.length; i += 1) {
      const other = bots[i];
      if (!other || other.id === bot.id || other.hp <= 0) continue;
      const minD = r + (other.radius ?? 0.5);
      const dx = bot.x - other.x;
      const dz = bot.z - other.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.001 && d < minD) {
        const push = (minD - d) * 0.35;
        resolveCylinderGridCollision(bot, bot.x + (dx / d) * push, bot.z + (dz / d) * push);
      }
    }
  }

  function findAimedAlly(activeBot, bots) {
    const dir = aimDirFromYawPitch(yaw, pitch);
    let best = null;
    let bestScore = 0.85;
    const candidates = bots.filter((b) => b.ownerSlot === localSlot && b.hp > 0 && b.id !== activeBot.id);
    for (const c of candidates) {
      const dx = c.x - activeBot.x;
      const dz = c.z - activeBot.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.1 || dist > 45) continue;
      const dot = (dx * dir.x + dz * dir.z) / dist;
      if (dot > bestScore) {
        bestScore = dot;
        best = c;
      }
    }
    if (best) return best;
    // Fallback: cycle to next own living bot
    const idx = candidates.findIndex((b) => b.id !== activeBot.id);
    return idx >= 0 ? candidates[0] : null;
  }

  function triggerUplinkAction(bots) {
    const activeBot = getActiveBot();
    if (!activeBot) return;
    const target = findAimedAlly(activeBot, bots);
    if (target) possession?.switchTo?.(target.id, localSlot);
  }

  function findNearbyPedestal(bot) {
    if (!arena?.grid || !bot) return null;
    const bx = Math.floor(bot.x);
    const bz = Math.floor(bot.z);
    for (let dz = -2; dz <= 2; dz += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        const gx = bx + dx;
        const gz = bz + dz;
        if (gz < 0 || gz >= arena.height || gx < 0 || gx >= arena.width) continue;
        if (arena.grid[gz][gx] === TILE.PEDESTAL) {
          if (Math.hypot(bot.x - (gx + 0.5), bot.z - (gz + 0.5)) <= 2.4) {
            return { x: gx, z: gz };
          }
        }
      }
    }
    return null;
  }

  function switchWeaponSlot(slotIdx) {
    const bot = getActiveBot();
    if (!bot?.weaponLoadout) return;
    const targetWeapon = bot.weaponLoadout[slotIdx];
    if (targetWeapon && bot.weaponStates?.[targetWeapon]) {
      bot.activeWeaponId = targetWeapon;
      bot.usingEmergencyPistol = false;
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'weapon_switch' });
    }
  }

  function selectWeaponById(weaponId) {
    const bot = getActiveBot();
    if (!bot || !weapons?.ensureBotWeapon) return false;
    const ok = weapons.ensureBotWeapon(bot, weaponId);
    if (ok) activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'weapon_switch' });
    return ok;
  }

  function handleMouseMove(evt) {
    if (!pointerLocked || inputSuppressed) return;
    const sens = 0.0022 * mouseSens;
    yaw -= (evt.movementX || 0) * sens;
    const dy = (evt.movementY || 0) * sens * (invertY ? -1 : 1);
    pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch - dy));
    const bot = getActiveBot();
    if (bot) {
      bot.yaw = yaw;
      bot.pitch = pitch;
    }
    activeRouter?.setControlInput?.({ viewYawPitch: [yaw, pitch] });
  }

  function releasePointerLockProgrammatically() {
    if (typeof document !== 'undefined' && document.pointerLockElement && (!canvasEl || document.pointerLockElement === canvasEl)) {
      programmaticUnlockPending = true;
      try {
        document.exitPointerLock?.();
      } catch {
        programmaticUnlockPending = false;
      }
    }
  }

  function handlePointerLockChange() {
    const nextLocked = typeof document !== 'undefined' && document.pointerLockElement === canvasEl;
    const userUnlocked = pointerLocked && !nextLocked && !programmaticUnlockPending;
    programmaticUnlockPending = false;
    pointerLocked = nextLocked;
    if (!pointerLocked) {
      droneLmbHeld = false;
      droneRmbHeld = false;
      activeRouter?.setControlInput?.({ fire: false, ads: false });
    }
    if (userUnlocked && !inputSuppressed && (typeof document === 'undefined' || !document.hidden)) {
      onUserPointerUnlock?.();
    }
  }

  function handleMouseDown(evt) {
    if (!droneMode || inputSuppressed || !pointerLocked) return;
    if (evt.button === 0) droneLmbHeld = true;
    if (evt.button === 2) droneRmbHeld = true;
  }

  function handleMouseUp(evt) {
    if (evt.button === 0) droneLmbHeld = false;
    if (evt.button === 2) droneRmbHeld = false;
  }

  function handleContextMenu(evt) {
    if (pointerLocked && droneMode) {
      evt.preventDefault();
    }
  }

  function handleCanvasClick() {
    if (inputSuppressed) return;
    if (canvasEl?.requestPointerLock && !pointerLocked) {
      try {
        canvasEl.requestPointerLock();
      } catch {
        // Ignore headless / blocked pointer lock rejections.
      }
    }
  }

  function setDroneFrozen(flag) {
    const next = droneMode ? Boolean(flag) : false;
    if (droneFrozen === next) return droneFrozen;
    droneFrozen = next;
    onDroneStateChange?.({ droneMode, droneFrozen });
    return droneFrozen;
  }

  function setDroneMode(flag) {
    const next = Boolean(flag);
    if (next) {
      if (!droneMode) {
        const activeBot = getActiveBot();
        if (activeBot) {
          dronePos = clampDronePosition({
            x: activeBot.x,
            y: Math.min(DRONE_MAX_Y, 7.0),
            z: activeBot.z + 3.0,
          }, arena);
          yaw = activeBot.yaw ?? yaw;
          pitch = -0.45;
        } else {
          dronePos = clampDronePosition({
            x: arena?.startZone?.cx ?? (arena?.width ?? 40) * 0.5,
            y: Math.min(DRONE_MAX_Y, 7.5),
            z: arena?.startZone?.cz ?? (arena?.height ?? 40) * 0.7,
          }, arena);
          yaw = 0;
          pitch = -0.48;
        }
      }
      droneMode = true;
      droneLmbHeld = false;
      droneRmbHeld = false;
      possession?.setSpectatorMode?.(true, localSlot);
      onDroneStateChange?.({ droneMode, droneFrozen });
      return { ok: true, droneMode: true };
    }

    const res = possession?.setSpectatorMode?.(false, localSlot);
    if (!res || res.ok) {
      droneMode = false;
      droneFrozen = false;
      droneLmbHeld = false;
      droneRmbHeld = false;
      const bot = getActiveBot();
      if (bot) {
        yaw = bot.yaw ?? yaw;
        pitch = 0;
      }
      onDroneStateChange?.({ droneMode, droneFrozen });
      return { ok: true, droneMode: false, botId: res?.botId ?? bot?.id ?? '' };
    }
    // Keep drone observer active when no living own unit is available to enter
    droneMode = true;
    return { ok: false, reason: res.reason ?? 'no_living_bots', droneMode: true };
  }

  function handleKeyDown(evt) {
    if (inputSuppressed) return;
    if (evt.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes((evt.target.tagName || '').toUpperCase())) return;

    // Toggle Commander/Drone Observer mode (KeyC)
    if (evt.code === 'KeyC' && !evt.ctrlKey && !evt.altKey && !evt.metaKey) {
      if (!evt.repeat) setDroneMode(!droneMode);
      return;
    }

    // Drone Mode: Spacebar freezes/unfreezes combat while drone stays flyable
    if (evt.code === 'Space' && droneMode) {
      evt.preventDefault();
      if (!evt.repeat) setDroneFrozen(!droneFrozen);
      return;
    }

    // Top-Down snippet (Default: KeyT, Legacy: KeyV) works in BOTH Robot and Drone mode
    if (activeKeybinds?.isActionTriggered?.('TOP_DOWN_SNIPPET', evt.code, 'EGO')) {
      topDownActive = !topDownActive;
      worldRenderer?.setTopDownMode?.(topDownActive);
      return;
    }

    // Skip robot-only controls while in Drone Observer mode
    if (droneMode) return;

    // Dev-Cheats: Ctrl+Alt+C (GodMode + InfAmmo), Ctrl+Alt+X (Active bot self-destruct test)
    if (evt.ctrlKey && evt.altKey && evt.code === 'KeyC') {
      evt.preventDefault();
      cheats.godMode = !cheats.godMode;
      cheats.infAmmo = !cheats.infAmmo;
      const bot = getActiveBot();
      if (bot) {
        bot.godMode = cheats.godMode;
        bot.infAmmo = cheats.infAmmo;
      }
      return;
    }
    if (evt.ctrlKey && evt.altKey && evt.code === 'KeyX') {
      evt.preventDefault();
      const bot = getActiveBot();
      if (bot && bot.hp > 0) {
        bot.godMode = false;
        bot.hp = 0;
        possession?.onBotDeath?.(bot, null);
      }
      return;
    }

    const slotState = possession?.getSlotState?.(localSlot);
    // Re-Boot selection (keys 1..6)
    if (slotState?.phase === 'REBOOTING' && /^Digit[1-6]$/.test(evt.code)) {
      const idx = parseInt(evt.code.slice(5), 10) - 1;
      possession.selectRebootTarget(idx, localSlot);
      return;
    }

    // Flank chord J+1 / J+2 (or legacy F+1 / F+2)
    const isLegacy = activeKeybinds?.getPreset?.() === 'LEGACY_CMD';
    if (evt.code === 'KeyJ' || (isLegacy && evt.code === 'KeyF')) {
      flankChordActive = true;
      return;
    }
    if (flankChordActive && evt.code === 'Digit1') {
      flankChordActive = false;
      possession?.command?.('FLANK_LEFT', {}, localSlot);
      return;
    }
    if (flankChordActive && evt.code === 'Digit2') {
      flankChordActive = false;
      possession?.command?.('FLANK_RIGHT', {}, localSlot);
      return;
    }

    // Weapon slots 1/2/3 & Frag Grenade 4
    if (evt.code === 'Digit1') switchWeaponSlot(0);
    if (evt.code === 'Digit2') switchWeaponSlot(1);
    if (evt.code === 'Digit3') switchWeaponSlot(2);
    if (evt.code === 'Digit4') {
      const bot = getActiveBot();
      if (bot && items?.throwFragGrenade) {
        items.throwFragGrenade(bot, aimDirFromYawPitch(yaw, pitch + 0.16));
      }
    }

    // Possession Uplink key (Default: KeyF, Legacy: KeyB)
    if (activeKeybinds?.isActionTriggered?.('POSSESSION_UPLINK', evt.code, 'EGO') || evt.code === 'KeyF') {
      if (!isLegacy || evt.code === 'KeyB') {
        const bots = possession?.getOwnLivingBots?.(localSlot) ?? [];
        triggerUplinkAction(bots);
      }
    }

    // Reload R
    if (evt.code === 'KeyR') {
      const bot = getActiveBot();
      if (bot) weapons?.startReload?.(bot);
    }

    // Spacebar: Accept Alarm-Jump if active
    if (evt.code === 'Space' && slotState?.alertOffer) {
      possession?.acceptAlertJump?.(localSlot);
    }
  }

  function handleKeyUp(evt) {
    if (evt.code === 'KeyJ' || evt.code === 'KeyF') {
      flankChordActive = false;
    }
  }

  function bindListeners() {
    if (listenersBound || typeof window === 'undefined') return;
    document.addEventListener('pointerlockchange', handlePointerLockChange);
    document.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    canvasEl?.addEventListener?.('click', handleCanvasClick);
    canvasEl?.addEventListener?.('contextmenu', handleContextMenu);
    unsubFrame = activeRouter?.onCommandFrame?.((frame) => {
      latestFrame = frame;
    });
    listenersBound = true;
  }

  function unbindListeners() {
    if (!listenersBound || typeof window === 'undefined') return;
    document.removeEventListener('pointerlockchange', handlePointerLockChange);
    document.removeEventListener('mousemove', handleMouseMove);
    window.removeEventListener('mousedown', handleMouseDown);
    window.removeEventListener('mouseup', handleMouseUp);
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('keyup', handleKeyUp);
    canvasEl?.removeEventListener?.('click', handleCanvasClick);
    canvasEl?.removeEventListener?.('contextmenu', handleContextMenu);
    unsubFrame?.();
    unsubFrame = null;
    listenersBound = false;
  }

  function init(ctx = {}) {
    if (ctx.eventBus) activeBus = ctx.eventBus;
    if (ctx.inputRouter) activeRouter = ctx.inputRouter;
    if (ctx.keybindManager) activeKeybinds = ctx.keybindManager;
    if (ctx.canvas) canvasEl = ctx.canvas;
    if (ctx.arena) arena = ctx.arena;
    if (ctx.worldRenderer) worldRenderer = ctx.worldRenderer;
    if (ctx.weaponsSystem) weapons = ctx.weaponsSystem;
    if (ctx.itemsSystem) items = ctx.itemsSystem;
    if (ctx.possessionController) possession = ctx.possessionController;
    if (typeof ctx.localSlot === 'number') localSlot = ctx.localSlot;
    if (typeof ctx.globalSpeedScale === 'number') {
      globalSpeedScale = Math.max(1.0, ctx.globalSpeedScale);
    }
    if (typeof ctx.onUserPointerUnlock === 'function') onUserPointerUnlock = ctx.onUserPointerUnlock;
    if (typeof ctx.onDroneStateChange === 'function') onDroneStateChange = ctx.onDroneStateChange;

    const active = getActiveBot();
    yaw = active?.yaw ?? 0;
    pitch = 0;
    topDownActive = false;
    droneMode = false;
    droneFrozen = false;
    droneLmbHeld = false;
    droneRmbHeld = false;
    programmaticUnlockPending = false;
    dronePos = clampDronePosition({
      x: arena?.startZone?.cx ?? (arena?.width ?? 40) * 0.5,
      y: Math.min(DRONE_MAX_Y, 7.0),
      z: arena?.startZone?.cz ?? (arena?.height ?? 40) * 0.7,
    }, arena);
    hitFlashTimer = 0;
    hitMarkerTimer = 0;
    interactTimer = 0;
    pedestalCompleted = false;
    if (ctx.bindDomListeners !== false) bindListeners();
    return api;
  }

  function update(dt = 0, ctx = {}) {
    if (ctx.arena) arena = ctx.arena;
    const allBots = ctx.bots ?? [];
    const domes = ctx.domes ?? [];
    const frame = latestFrame ?? activeRouter?.getLatestFrame?.() ?? null;

    if (hitFlashTimer > 0) hitFlashTimer = Math.max(0, hitFlashTimer - dt);
    if (hitMarkerTimer > 0) hitMarkerTimer = Math.max(0, hitMarkerTimer - dt);

    const camDt = Number.isFinite(ctx.realDt) ? ctx.realDt : dt;
    const suppressed = inputSuppressed || Boolean(ctx.inputSuppressed);

    if (droneMode) {
      worldRenderer?.setRicochetPreview?.([]);
      if (!suppressed) {
        const flyFwd = (droneLmbHeld && (pointerLocked || ctx.allowUnlockedDroneMove))
          || (Boolean(frame?.fire) && Boolean(ctx.allowUnlockedDroneMove))
          || ((frame?.moveVec?.[1] ?? 0) > 0);
        const flyBack = (droneRmbHeld && (pointerLocked || ctx.allowUnlockedDroneMove))
          || ((frame?.moveVec?.[1] ?? 0) < 0);
        const strafe = frame?.moveVec?.[0] ?? 0;
        const boost = Boolean(frame?.sprint) ? DRONE_BOOST_MULT : 1.0;

        const aimDir = aimDirFromYawPitch(yaw, pitch);
        const rightX = Math.cos(yaw);
        const rightZ = -Math.sin(yaw);
        const fwdSign = (flyFwd ? 1 : 0) - (flyBack ? 1 : 0);

        let vx = aimDir.x * fwdSign + rightX * strafe;
        let vy = aimDir.y * fwdSign;
        let vz = aimDir.z * fwdSign + rightZ * strafe;
        const mag = Math.hypot(vx, vy, vz);
        if (mag > 1) {
          vx /= mag;
          vy /= mag;
          vz /= mag;
        }
        const step = DRONE_BASE_SPEED * boost * camDt;
        dronePos = clampDronePosition({
          x: dronePos.x + vx * step,
          y: dronePos.y + vy * step,
          z: dronePos.z + vz * step,
        }, arena);
      }
      if (topDownActive) {
        applyTopDownCamera();
      } else {
        worldRenderer?.setCameraTransform?.(dronePos.x, dronePos.y, dronePos.z, yaw, pitch);
      }
      return;
    }

    const slotState = possession?.getSlotState?.(localSlot);
    if (slotState?.phase === 'EJECTING' && slotState.ejectFromPos) {
      const t = 1 - Math.max(0, slotState.ejectTimer / 0.8);
      const nextBot = allBots.find((b) => b.id === slotState.ejectTargetId);
      const tx = nextBot?.x ?? slotState.ejectFromPos.x;
      const tz = nextBot?.z ?? slotState.ejectFromPos.z;
      const cx = slotState.ejectFromPos.x + (tx - slotState.ejectFromPos.x) * t;
      const cz = slotState.ejectFromPos.z + (tz - slotState.ejectFromPos.z) * t;
      const arcY = slotState.ejectFromPos.y + Math.sin(t * Math.PI) * 11.0;
      worldRenderer?.setCameraTransform?.(cx, arcY, cz, yaw, -0.85 * Math.sin(t * Math.PI));
      return;
    }

    const bot = getActiveBot();
    if (!bot) return;

    // Sync cheats onto active bot
    bot.godMode = cheats.godMode;
    bot.infAmmo = cheats.infAmmo;

    if (suppressed) {
      velX = 0;
      velZ = 0;
      footstepTimer = 0;
      bot.isMoving = false;
      bot.yaw = yaw;
      bot.pitch = pitch;
      const eyeOrigin = { x: bot.x, y: (bot.y ?? 0) + currentEyeHeight, z: bot.z };
      if (topDownActive) {
        applyTopDownCamera();
      } else {
        worldRenderer?.setCameraTransform?.(eyeOrigin.x, eyeOrigin.y, eyeOrigin.z, yaw, pitch);
      }
      return;
    }

    if (frame?.squadCmd) {
      possession?.command?.(frame.squadCmd, {}, localSlot);
    }

    const moveX = frame?.moveVec?.[0] ?? 0;
    const moveY = frame?.moveVec?.[1] ?? 0; // +1 forward (-Z at yaw=0)
    const isSprinting = Boolean(frame?.sprint) && !bot.towCableActive && moveY > 0;
    const isCrouching = Boolean(frame?.crouch);
    const isAds = Boolean(frame?.ads);

    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    const chassisSpeed = CHASSIS_STATS[bot.chassisId]?.speed ?? 1.0;
    const speedMult = (isSprinting ? SPRINT_MULT : isCrouching ? CROUCH_MULT : 1.0) * (bot.towCableActive ? 0.75 : 1.0);
    const targetSpeed = BASE_SPEED * chassisSpeed * speedMult * Math.max(1.0, globalSpeedScale);

    const wishX = fwdX * moveY + rightX * moveX;
    const wishZ = fwdZ * moveY + rightZ * moveX;
    const wishMag = Math.hypot(wishX, wishZ);
    const nvx = wishMag > 0.001 ? (wishX / wishMag) * targetSpeed : 0;
    const nvz = wishMag > 0.001 ? (wishZ / wishMag) * targetSpeed : 0;

    // Smooth acceleration / braking
    const accel = wishMag > 0.001 ? 14.0 : 12.0;
    const blend = Math.min(1, accel * dt);
    velX += (nvx - velX) * blend;
    velZ += (nvz - velZ) * blend;

    // Substepped continuous collision against grid
    const stepX = velX * dt;
    const stepZ = velZ * dt;
    const stepDist = Math.hypot(stepX, stepZ);
    const substeps = Math.max(1, Math.ceil(stepDist / 0.25));
    for (let s = 0; s < substeps; s += 1) {
      resolveCylinderGridCollision(bot, bot.x + stepX / substeps, bot.z + stepZ / substeps);
    }
    applySoftBotSeparation(bot, allBots);

    // Jump & gravity
    if (frame?.jump && onGround && !slotState?.alertOffer) {
      velY = JUMP_VEL;
      onGround = false;
    }
    if (!onGround || cheats.noclip) {
      if (cheats.noclip) {
        velY = 0;
        onGround = true;
      } else {
        velY -= GRAVITY * dt;
        bot.y = (bot.y ?? 0) + velY * dt;
        if (bot.y <= 0) {
          bot.y = 0;
          velY = 0;
          onGround = true;
        }
      }
    }

    bot.yaw = yaw;
    bot.pitch = pitch;
    bot.isMoving = Math.hypot(velX, velZ) > 0.25;
    if (bot.isMoving) {
      bot.walkPhase = (bot.walkPhase ?? 0) + dt * (isSprinting ? 13 : 9);
      if (onGround) {
        footstepTimer -= dt;
        if (footstepTimer <= 0) {
          activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'step_player' });
          footstepTimer = isSprinting ? 0.30 : 0.44;
        }
      }
    } else {
      footstepTimer = 0;
    }

    const targetEye = isCrouching ? EYE_CROUCH : EYE_STAND;
    currentEyeHeight += (targetEye - currentEyeHeight) * Math.min(1, dt * 12);

    const eyeOrigin = { x: bot.x, y: (bot.y ?? 0) + currentEyeHeight, z: bot.z };
    const aimDir = aimDirFromYawPitch(yaw, pitch);

    // Interact [E] -> 2.0s Pedestal channel
    if (frame?.interact) {
      const ped = findNearbyPedestal(bot);
      if (ped) {
        interactTarget = ped;
        interactTimer += dt;
        if (interactTimer >= TILE_PROPERTIES[TILE.PEDESTAL].interactSec) {
          pedestalCompleted = true;
          interactTimer = 0;
          activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'relay_capture' });
          items?.spawnDrop?.('UPLINK_BOOSTER', ped.x + 0.5, ped.z + 1.4, 1);
        }
      }
    } else {
      interactTimer = Math.max(0, interactTimer - dt * 2.0);
      if (interactTimer === 0) interactTarget = null;
    }

    // Firing via CommandFrame (only while pointer locked OR explicitly injected in tests)
    if (frame?.fire && weapons?.fireWeapon && (pointerLocked || ctx.allowUnlockedFire)) {
      const res = weapons.fireWeapon(bot, eyeOrigin, aimDir, {
        bots: allBots,
        domes,
        isAds,
        isCrouching,
        onDeath: (dead, killer) => possession?.onBotDeath?.(dead, killer),
        onBotDamaged: (hitBot, dmg) => {
          if (hitBot.id === bot.id) notifyDamaged(dmg);
          else hitMarkerTimer = 0.14;
        },
        onTileChanged: ctx.onTileChanged,
      });
      if (res.fired) {
        const wDef = getWeapon(res.weaponId);
        if (wDef?.id === 'RAILGUN' || wDef?.id === 'SHOTGUN') {
          worldRenderer?.triggerScreenShake?.(wDef.id === 'RAILGUN' ? 0.12 : 0.08, 0.1);
        }
        if (res.hits?.some((h) => h.type === 'bot' || h.type === 'aegis_deflect')) {
          hitMarkerTimer = 0.16;
        }
      }
    }

    if (frame?.reload) weapons?.startReload?.(bot);

    // Live 3x Ricochet preview line when equipping LASER
    const activeWpn = weapons?.resolveActiveWeaponDef?.(bot)?.def;
    if (activeWpn && (activeWpn.bounces ?? 0) > 0 && !topDownActive && weapons?.computeRicochetPath) {
      const preview = weapons.computeRicochetPath(eyeOrigin, aimDir, activeWpn.optimalRange, activeWpn.bounces);
      worldRenderer?.setRicochetPreview?.(preview.points);
    } else {
      worldRenderer?.setRicochetPreview?.([]);
    }

    // Position camera (Ego vs Top-Down full-arena overview)
    if (topDownActive) {
      applyTopDownCamera();
    } else {
      worldRenderer?.setCameraTransform?.(eyeOrigin.x, eyeOrigin.y, eyeOrigin.z, yaw, pitch);
    }
  }

  function notifyDamaged(dmg = 1) {
    if (dmg <= 0) return;
    hitFlashTimer = 0.52;
    possession?.onActiveBotDamaged?.(localSlot, dmg);
    worldRenderer?.triggerScreenShake?.(0.14, 0.16);
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'player_hit' });
  }

  function exportState() {
    return {
      yaw,
      pitch,
      mouseSens,
      invertY,
      globalSpeedScale,
      topDownActive,
      pointerLocked,
      inputSuppressed,
      hitFlashTimer,
      interactTimer,
      pedestalCompleted,
      cheats: { ...cheats },
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.yaw === 'number') yaw = saved.yaw;
    if (typeof saved.pitch === 'number') pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, saved.pitch));
    if (typeof saved.mouseSens === 'number') mouseSens = saved.mouseSens;
    if (typeof saved.invertY === 'boolean') invertY = saved.invertY;
    if (typeof saved.globalSpeedScale === 'number') globalSpeedScale = Math.max(1.0, saved.globalSpeedScale);
    if (typeof saved.topDownActive === 'boolean') {
      topDownActive = saved.topDownActive;
      worldRenderer?.setTopDownMode?.(topDownActive);
    }
    if (saved.cheats && typeof saved.cheats === 'object') {
      cheats.godMode = Boolean(saved.cheats.godMode);
      cheats.infAmmo = Boolean(saved.cheats.infAmmo);
      cheats.noclip = Boolean(saved.cheats.noclip);
    }
  }

  function dispose() {
    unbindListeners();
    arena = null;
    worldRenderer = null;
    weapons = null;
    items = null;
    possession = null;
    latestFrame = null;
  }

  function setInputSuppressed(flag) {
    inputSuppressed = Boolean(flag);
    if (inputSuppressed) {
      velX = 0;
      velZ = 0;
      droneLmbHeld = false;
      droneRmbHeld = false;
      flankChordActive = false;
      interactTimer = 0;
      activeRouter?.resetTransientInput?.();
      releasePointerLockProgrammatically();
    }
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    notifyDamaged,
    selectWeaponById,
    switchWeaponSlot,
    setInputSuppressed,
    isInputSuppressed: () => inputSuppressed,
    releasePointerLockProgrammatically,
    setTopDownActive: (flag) => {
      topDownActive = Boolean(flag);
      worldRenderer?.setTopDownMode?.(topDownActive);
    },
    setDroneMode,
    isDroneMode: () => droneMode,
    setDroneFrozen,
    isDroneFrozen: () => droneFrozen,
    getDronePos: () => ({ ...dronePos }),
    setDronePos: (p) => { dronePos = clampDronePosition(p, arena); },
    setLookAngles: (nextYaw, nextPitch) => {
      yaw = nextYaw;
      pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, nextPitch));
      const bot = getActiveBot();
      if (bot) {
        bot.yaw = yaw;
        bot.pitch = pitch;
      }
    },
    setCheat: (name, value) => {
      if (name in cheats) {
        cheats[name] = Boolean(value);
        const bot = getActiveBot();
        if (bot) {
          bot.godMode = cheats.godMode;
          bot.infAmmo = cheats.infAmmo;
        }
      }
    },
    setArena: (nextArena) => {
      arena = nextArena;
      dronePos = clampDronePosition(dronePos, arena);
    },
    isPointerLocked: () => pointerLocked,
    isTopDownActive: () => topDownActive,
    getCheats: () => ({ ...cheats }),
    getHudFeedback: () => ({
      hitFlashRatio: Math.min(1, hitFlashTimer / 0.52),
      hitMarkerActive: hitMarkerTimer > 0,
      interactProgress: Math.min(1, interactTimer / 2.0),
      interacting: interactTarget !== null,
      pedestalCompleted,
      pointerLocked,
      topDownActive,
      droneMode,
      droneFrozen,
      droneAltitude: Number(dronePos.y.toFixed(1)),
      droneMaxAltitude: DRONE_MAX_Y,
    }),
  };
  return api;
}

export const playerController = createPlayerController();

export const init = (ctx) => playerController.init(ctx);
export const update = (dt, ctx) => playerController.update(dt, ctx);
export const exportState = () => playerController.exportState();
export const importState = (s) => playerController.importState(s);
export const dispose = () => playerController.dispose();

export default playerController;
