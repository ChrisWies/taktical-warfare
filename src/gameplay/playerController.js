/**
 * TACTICAL WARFARE (v1.8-stage3) — First-Person 3D Player Controller (P1/P4)
 * Source: docs/specs/02_SPEC_ARENA_WORLD_RENDERER.md §5 & 03_SPEC_GAMEPLAY_POSSESSION.md §1, §3 & §4
 * PointerLock mouse-look, continuous 3D locomotion @ 60 FPS, radius-aware cylinder-grid collision
 * with substeps, Sprint/Crouch/Jump, 1/2/3 weapons, J Uplink (Legacy B), F+1..4 flank,
 * K Drone-Cam (3–50m), T Top-Down snippet, E 2.0s Pedestal channel, <=0.10s Hit-Flash (B2/B5),
 * Live-Crosshair (#16), Dev-Cheats (Ctrl+Alt+C/X).
 */

import { CHASSIS_STATS, COMBAT_FEEDBACK_CONFIG, CROWD_SEPARATION_CONFIG, USER_SETTINGS_DEFAULTS } from '../config/balanceConfig.js';
import { getWeapon, WEAPONS_REGISTRY } from '../config/weaponsRegistry.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { keybindManager as defaultKeybindManager } from '../core/keybindManager.js';
import { state } from '../core/state.js';
import { TILE, TILE_PROPERTIES } from '../world/arenaRegistry.js';
import { environmentSystem } from '../world/environmentSystem.js';
import { getHexMetrics, hexNormDist } from '../world/mazeGenerator.js';
import { computeBotMuzzleOrigin } from '../world/models/unitBuilders.js';
import { modeManager } from './modeManager.js';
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

export const DRONE_MIN_Y = 3.0;
export const DRONE_MAX_Y = 50.0;
export const DRONE_BORDER_MARGIN = 8.0;
const DRONE_BASE_SPEED = 11.5;
const DRONE_BOOST_MULT = 1.85;
const DRONE_ALT_SPEED = 12.0;
const BARREL_EXTEND_CHASSIS = new Set(['siege_tank', 'light_apc']);
const TANK_BARREL_EXTEND = 1.1;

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

export function computeMenuFlyoverCameraPose({ arenaW = 40, arenaH = 40, timeSec = 0 } = {}) {
  const cx = arenaW * 0.5;
  const cz = arenaH * 0.5;
  const maxDim = Math.max(arenaW, arenaH);
  const angle = timeSec * 0.14;
  const orbitR = Math.max(10, maxDim * 0.28);
  const camY = Math.max(18, maxDim * 0.48);
  const camX = cx + Math.sin(angle) * orbitR;
  const camZ = cz + Math.cos(angle) * orbitR;
  const dx = cx - camX;
  const dz = cz - camZ;
  const dy = 0.8 - camY;
  const yaw = Math.atan2(-dx, -dz);
  const pitch = Math.atan2(dy, Math.max(0.001, Math.hypot(dx, dz)));
  return { x: camX, y: camY, z: camZ, yaw, pitch };
}

const DRONE_PICK_FLYING_CHASSIS = new Set(['spotter_drone', 'interceptor_drone', 'cargo_drone', 'CARGO_DRONE']);

export function pickDroneAimedOwnBot({
  camPos,
  camDir,
  bots = [],
  localSlot = 0,
  maxDist = 160,
  coneTan = 0.042,
} = {}) {
  if (!camPos || !camDir || !Array.isArray(bots) || bots.length === 0) return null;
  const fLen = Math.hypot(camDir.x ?? 0, camDir.y ?? 0, camDir.z ?? 0);
  if (fLen < 1e-6) return null;
  const dx = (camDir.x ?? 0) / fLen;
  const dy = (camDir.y ?? 0) / fLen;
  const dz = (camDir.z ?? 0) / fLen;
  const ox = camPos.x ?? 0;
  const oy = camPos.y ?? 0;
  const oz = camPos.z ?? 0;
  const horizDen = dx * dx + dz * dz;

  let best = null;
  let bestDirect = false;
  let bestAngErr = Infinity;
  let bestDist = Infinity;

  for (let i = 0; i < bots.length; i += 1) {
    const b = bots[i];
    if (!b || b.hp <= 0) continue;
    const isOwn = b.ownerSlot === localSlot || (b.ownerSlot === undefined && localSlot === 0 && b.team === 'TEAM_BLUE');
    if (!isOwn) continue;

    const stats = CHASSIS_STATS[b.chassisId];
    const isFlying = DRONE_PICK_FLYING_CHASSIS.has(b.chassisId) || Number(stats?.flightElevation) > 0;
    const baseR = b.radius ?? stats?.radius ?? 0.5;
    const yMin = isFlying ? (b.y ?? 4.0) - 0.55 : (b.y ?? 0);
    const yMax = isFlying ? (b.y ?? 4.0) + 0.55 : yMin + Math.max(1.75, baseR * 2.1);

    let t;
    if (horizDen > 1e-6) {
      const tH = ((b.x - ox) * dx + (b.z - oz) * dz) / horizDen;
      const yClamped = Math.max(yMin, Math.min(yMax, oy + dy * tH));
      t = (b.x - ox) * dx + (yClamped - oy) * dy + (b.z - oz) * dz;
    } else {
      t = ((yMin + yMax) * 0.5 - oy) * dy;
    }
    if (t < 0.5 || t > maxDist) continue;

    const rx = ox + dx * t;
    const ry = oy + dy * t;
    const rz = oz + dz * t;
    const cy = Math.max(yMin, Math.min(yMax, ry));
    const perp = Math.hypot(rx - b.x, ry - cy, rz - b.z);

    const bodyR = Math.max(0.95, baseR * 1.65);
    const coneR = Math.min(4.2, t * coneTan);
    const hitR = Math.max(bodyR, coneR);
    if (perp > hitR) continue;

    const directHit = perp <= bodyR;
    const angErr = perp / Math.max(1.0, t);
    let better = false;
    if (!best) {
      better = true;
    } else if (directHit && !bestDirect) {
      better = true;
    } else if (directHit === bestDirect) {
      if (directHit) {
        better = t < bestDist;
      } else {
        better = angErr < bestAngErr - 1e-5 || (Math.abs(angErr - bestAngErr) <= 1e-5 && t < bestDist);
      }
    }
    if (better) {
      best = b;
      bestDirect = directHit;
      bestAngErr = angErr;
      bestDist = t;
    }
  }

  if (!best) return null;
  return {
    id: best.id,
    name: best.name,
    chassisId: best.chassisId,
    hp: best.hp,
    maxHp: best.maxHp,
    ammoRatio: best.ammoRatio ?? 1,
    activeChipLabel: best.activeChipLabel || '',
    distanceM: Number(bestDist.toFixed(1)),
    directHit: bestDirect,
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
  let onBotDeathCb = null;

  const SCOPED_WEAPON_CONFIG = Object.freeze({
    SNIPER_RIFLE: Object.freeze({ baseFov: 20, minZoom: 2.5, maxZoom: 6.0, defaultZoom: 3.6 }),
    RAILGUN: Object.freeze({ baseFov: 24, minZoom: 2.0, maxZoom: 5.0, defaultZoom: 3.0 }),
    BURST_RIFLE: Object.freeze({ baseFov: 28, minZoom: 2.0, maxZoom: 4.0, defaultZoom: 2.6 }),
  });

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
  let hitMarkerKind = 'hit';
  let damageDirTimer = 0;
  let damageDirAngleRad = 0;
  let crosshairTarget = { state: 'none', distanceM: 0, maxRangeM: 0, targetId: null };
  let interactTimer = 0;
  let footstepTimer = 0;
  let interactTarget = null;
  let pedestalCompleted = false;
  let flankChordActive = false;
  let arrowUpHeld = false;
  let arrowDownHeld = false;
  let mortarCharging = false;
  let mortarRangeOffset = 0;
  let lastMortarPreviewImpact = null;
  let latestBots = [];
  let latestTestMode = false;
  let currentFov = 72;
  let sniperScopeActive = false;
  let scopeZoom = 3.6;
  let lastScopedWeaponId = '';
  let testWeaponToast = '';
  let testWeaponToastTimer = 0;
  let listenersBound = false;

  function isInTestArenaMode() {
    const runMode = state.getSlice?.('meta')?.runState?.mode;
    const sessionMode = modeManager?.getActiveSession?.()?.mode;
    return Boolean(
      latestTestMode
      || sessionMode === 'test_mode'
      || runMode === 'testarena'
      || runMode === 'FIRING_RANGE'
      || runMode === 'test_mode'
      || arena?.id === 'firing_range'
      || arena?.name === 'FIRING_RANGE',
    );
  }

  function isTestAllWeaponsEnabled() {
    if (!isInTestArenaMode()) return false;
    const meta = state.getSlice?.('meta');
    const match = state.getSlice?.('match');
    return Boolean(meta?.runState?.testAllWeapons || meta?.devOverride?.testAllWeapons || match?.testAllWeapons);
  }

  function enforceChassisWeapon(bot) {
    if (!bot || isTestAllWeaponsEnabled()) return;
    const isDrone = isDroneBot(bot);
    const rawDefaults = CHASSIS_STATS[bot.chassisId]?.defaultWeapons;
    const fallbackAllowed = Array.isArray(rawDefaults) && rawDefaults.length > 0
      ? (isDrone ? [...new Set(rawDefaults)] : [...new Set([...rawDefaults, 'CLUB'])])
      : (isDrone ? ['POINT_DEFENSE_LASER'] : ['PISTOL', 'CLUB']);
    const allowed = weapons?.getChassisAllowedWeapons?.(bot) ?? fallbackAllowed;
    if (!allowed.includes(bot.activeWeaponId) && bot.activeWeaponId !== 'EMERGENCY_PISTOL') {
      const fallbackId = allowed[0] ?? (isDrone ? 'POINT_DEFENSE_LASER' : 'PISTOL');
      bot.activeWeaponId = fallbackId;
      bot.usingEmergencyPistol = false;
      weapons?.ensureBotWeapon?.(bot, fallbackId, { allowTestAll: false });
    }
  }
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

  function isDroneBot(bot) {
    if (!bot) return false;
    const cid = bot.chassisId;
    return cid === 'spotter_drone'
      || cid === 'cargo_drone'
      || cid === 'interceptor_drone'
      || Number(CHASSIS_STATS[cid]?.flightElevation ?? CHASSIS_STATS[cid]?.flightAltitude) > 0;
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

    if (BARREL_EXTEND_CHASSIS.has(bot.chassisId)) {
      const bYaw = bot.yaw ?? yaw;
      const fwdX = -Math.sin(bYaw);
      const fwdZ = -Math.cos(bYaw);
      const tipX = x + fwdX * (r + TANK_BARREL_EXTEND);
      const tipZ = z + fwdZ * (r + TANK_BARREL_EXTEND);
      const tGx = Math.floor(tipX);
      const tGz = Math.floor(tipZ);
      if (isCellSolid(tGx, tGz)) {
        const nearestX = Math.max(tGx, Math.min(tGx + 1, tipX));
        const nearestZ = Math.max(tGz, Math.min(tGz + 1, tipZ));
        const dx = tipX - nearestX;
        const dz = tipZ - nearestZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.32) {
          const push = 0.32 - dist;
          if (dist > 1e-6) {
            x += (dx / dist) * push;
            z += (dz / dist) * push;
          } else {
            x -= fwdX * 0.32;
            z -= fwdZ * 0.32;
          }
        }
      }
    }

    bot.x = Math.max(1 + r, Math.min(arena.width - 1 - r, x));
    bot.z = Math.max(1 + r, Math.min(arena.height - 1 - r, z));
  }

  function applySoftBotSeparation(bot, bots, dt = 1 / 60) {
    if (cheats.noclip) return;
    const effDt = Math.max(dt, 1 / 120);
    const maxPush = CROWD_SEPARATION_CONFIG.maxPushSpeedMps * effDt;
    const r = bot.radius ?? CHASSIS_STATS[bot.chassisId]?.radius ?? 0.5;
    const hasBarrel = BARREL_EXTEND_CHASSIS.has(bot.chassisId);
    const fwdX = hasBarrel ? -Math.sin(bot.yaw ?? yaw) : 0;
    const fwdZ = hasBarrel ? -Math.cos(bot.yaw ?? yaw) : 0;
    for (let i = 0; i < bots.length; i += 1) {
      const other = bots[i];
      if (!other || other.id === bot.id || other.hp <= 0) continue;
      if (other.directCommand?.type === 'FOLLOW' || other.directCommand?.type === 'COVER_ME') continue;
      if (Math.abs((bot.y ?? 0) - (other.y ?? 0)) > 2.0) continue;
      let minD = r + (other.radius ?? CHASSIS_STATS[other.chassisId]?.radius ?? 0.5) + 1.0;
      const dx = bot.x - other.x;
      const dz = bot.z - other.z;
      const d = Math.hypot(dx, dz);
      if (hasBarrel && d > 0.001) {
        const dot = ((-dx) * fwdX + (-dz) * fwdZ) / d;
        if (dot > 0.35) minD += TANK_BARREL_EXTEND * dot;
      }
      if (d > 0.001 && d < minD) {
        const push = Math.min(maxPush, (minD - d) * 0.4);
        resolveCylinderGridCollision(bot, bot.x + (dx / d) * push, bot.z + (dz / d) * push);
      }
    }
  }

  function findCrosshairAlly(activeBot, bots, maxDist = 25.0) {
    if (!activeBot || !Array.isArray(bots) || bots.length === 0) return null;
    const originY = isDroneBot(activeBot) ? (activeBot.y ?? 4.0) : (activeBot.y ?? 0) + currentEyeHeight;
    const eyeOrigin = { x: activeBot.x, y: originY, z: activeBot.z };
    const dir = aimDirFromYawPitch(yaw, pitch);
    let best = null;
    let bestT = maxDist;
    for (let i = 0; i < bots.length; i += 1) {
      const b = bots[i];
      if (!b || b.hp <= 0 || b.ownerSlot !== localSlot || b.id === activeBot.id) continue;
      const hit = weapons?.intersectRayCylinder?.(eyeOrigin, dir, b, bestT);
      if (hit && hit.t <= bestT) {
        const targetY = isDroneBot(b) ? (b.y ?? 4.0) : (b.y ?? 0) + 1.0;
        const losOk = !weapons?.checkLineOfSight || weapons.checkLineOfSight(
          eyeOrigin,
          { x: b.x, y: targetY, z: b.z },
          { grid: arena?.grid },
        );
        if (losOk) {
          bestT = hit.t;
          best = b;
        }
      }
    }
    return best;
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
    if (target) {
      possession?.switchTo?.(target.id, localSlot, { testMode: isInTestArenaMode() });
    }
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
    const ok = weapons.ensureBotWeapon(bot, weaponId, {
      enforceChassis: true,
      allowTestAll: isTestAllWeaponsEnabled(),
    });
    if (ok) activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'weapon_switch' });
    return ok;
  }

  function handleMouseMove(evt) {
    if (!pointerLocked || inputSuppressed) return;
    const fovScale = Math.max(0.2, Math.min(1.0, currentFov / 72));
    const sens = 0.0022 * mouseSens * fovScale;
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
    if (pointerLocked) {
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

  function setDroneMode(flag, opts = {}) {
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

    const res = opts?.targetBotId
      ? possession?.switchTo?.(opts.targetBotId, localSlot, {
        instant: true,
        manualSwitch: true,
        testMode: isInTestArenaMode(),
      })
      : possession?.setSpectatorMode?.(false, localSlot);
    if (!res || res.ok) {
      droneMode = false;
      droneFrozen = false;
      droneLmbHeld = false;
      droneRmbHeld = false;
      mortarCharging = false;
      lastMortarPreviewImpact = null;
      activeRouter?.setControlInput?.({ fire: false });
      if (latestFrame) latestFrame = { ...latestFrame, fire: false };
      const bot = getActiveBot();
      if (bot) {
        yaw = bot.yaw ?? yaw;
        pitch = 0;
        bot.yaw = yaw;
        bot.pitch = 0;
      }
      onDroneStateChange?.({ droneMode, droneFrozen });
      return { ok: true, droneMode: false, botId: res?.botId ?? bot?.id ?? '' };
    }
    // Keep drone observer active when cooldown or no living own unit blocks jump
    droneMode = true;
    return {
      ok: false,
      reason: res.reason ?? 'no_living_bots',
      cooldownRemaining: res.cooldownRemaining,
      droneMode: true,
    };
  }

  function issueSquadOrTargetedCommand(cmdType, botsList = latestBots) {
    const activeBot = getActiveBot();
    const aimed = activeBot ? findCrosshairAlly(activeBot, botsList, 25.0) : null;
    const anchor = activeBot
      ? { x: activeBot.x, z: activeBot.z, yaw }
      : { x: dronePos.x, z: dronePos.z, yaw };
    return possession?.command?.(
      cmdType,
      { ...(aimed ? { botId: aimed.id } : {}), anchor },
      localSlot,
    );
  }

  function handleWheel(evt) {
    if (inputSuppressed) return;
    if (evt.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes((evt.target.tagName || '').toUpperCase())) return;
    const activeBot = getActiveBot();
    const delta = evt.deltaY || 0;
    if (Math.abs(delta) < 1e-4) return;

    if (droneMode) {
      evt.preventDefault?.();
      const step = -Math.sign(delta) * Math.max(0.5, Math.min(2.5, Math.abs(delta) * 0.015));
      dronePos = clampDronePosition({ ...dronePos, y: dronePos.y + step }, arena);
      return;
    }

    if (!activeBot || topDownActive) return;
    if (pointerLocked) evt.preventDefault?.();

    const scopeCfg = activeBot.activeWeaponId ? SCOPED_WEAPON_CONFIG[activeBot.activeWeaponId] : null;
    if (sniperScopeActive && scopeCfg) {
      evt.preventDefault?.();
      const nextZoom = scopeZoom - Math.sign(delta) * 0.4;
      scopeZoom = Math.max(scopeCfg.minZoom, Math.min(scopeCfg.maxZoom, Number(nextZoom.toFixed(2))));
      return;
    }

    if (mortarCharging) {
      evt.preventDefault?.();
      mortarRangeOffset = Math.max(-20, Math.min(25, mortarRangeOffset - Math.sign(delta) * 2.0));
      return;
    }

    const allowAllTestWeapons = isTestAllWeaponsEnabled();
    const isDrone = isDroneBot(activeBot);
    const defaultList = CHASSIS_STATS[activeBot.chassisId]?.defaultWeapons;
    const fallbackList = Array.isArray(defaultList) && defaultList.length > 0
      ? (isDrone ? [...new Set(defaultList)] : [...new Set([...defaultList, 'CLUB'])])
      : (isDrone ? ['POINT_DEFENSE_LASER'] : ['PISTOL', 'CLUB']);
    const weaponList = allowAllTestWeapons
      ? Object.keys(WEAPONS_REGISTRY).filter((id) => id !== 'EMERGENCY_PISTOL')
      : (weapons?.getChassisAllowedWeapons?.(activeBot) ?? fallbackList);
    if (weaponList.length <= 1) return;

    const dir = delta > 0 ? 1 : -1;
    const curIdx = weaponList.indexOf(activeBot.activeWeaponId);
    const nextIdx = curIdx >= 0
      ? (curIdx + dir + weaponList.length) % weaponList.length
      : 0;
    const nextId = weaponList[nextIdx];
    selectWeaponById(nextId);
  }

  function handleKeyDown(evt) {
    if (inputSuppressed) return;
    if (evt.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes((evt.target.tagName || '').toUpperCase())) return;

    if (evt.code === 'ArrowUp') {
      arrowUpHeld = true;
      if (droneMode || isDroneBot(getActiveBot())) evt.preventDefault?.();
      return;
    }
    if (evt.code === 'ArrowDown') {
      arrowDownHeld = true;
      if (droneMode || isDroneBot(getActiveBot())) evt.preventDefault?.();
      return;
    }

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

    // Test mode F5 toggle: unlock/lock all weapons in testarena / FIRING_RANGE / test_mode
    if (evt.code === 'F5' && !evt.ctrlKey && !evt.altKey && !evt.metaKey && isInTestArenaMode()) {
      evt.preventDefault();
      if (!evt.repeat) {
        const nextVal = !isTestAllWeaponsEnabled();
        state.updateSlice?.('match', (prev) => ({ ...prev, testAllWeapons: nextVal }), 'test_all_weapons_toggle');
        state.updateSlice?.('meta', (prev) => ({
          ...prev,
          runState: { ...(prev?.runState ?? {}), testAllWeapons: nextVal },
          devOverride: { ...(prev?.devOverride ?? {}), testAllWeapons: nextVal },
        }), 'test_all_weapons_toggle');
        const bot = getActiveBot();
        if (!nextVal && bot) {
          enforceChassisWeapon(bot);
        }
        testWeaponToast = nextVal
          ? 'TEST-WAFFEN: ALLE FREIGESCHALTET [F5]'
          : 'TEST-WAFFEN: NUR CHASSIS-WAFFEN [F5]';
        testWeaponToastTimer = 2.4;
      }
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

    // Flank chord F+1 (Vorne Links), F+2 (Vorne Rechts), F+3 (Hinten Links), F+4 (Hinten Rechts)
    const isLegacy = activeKeybinds?.getPreset?.() === 'LEGACY_CMD';
    if (evt.code === 'KeyF') {
      flankChordActive = true;
      return;
    }
    if (flankChordActive && evt.code === 'Digit1') {
      flankChordActive = false;
      issueSquadOrTargetedCommand('FLANK_FRONT_LEFT');
      return;
    }
    if (flankChordActive && evt.code === 'Digit2') {
      flankChordActive = false;
      issueSquadOrTargetedCommand('FLANK_FRONT_RIGHT');
      return;
    }
    if (flankChordActive && evt.code === 'Digit3') {
      flankChordActive = false;
      issueSquadOrTargetedCommand('FLANK_BACK_LEFT');
      return;
    }
    if (flankChordActive && evt.code === 'Digit4') {
      flankChordActive = false;
      issueSquadOrTargetedCommand('FLANK_BACK_RIGHT');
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

    // Possession Uplink / Bot-Sprung key (Default: KeyJ, Legacy: KeyB)
    if (activeKeybinds?.isActionTriggered?.('POSSESSION_UPLINK', evt.code, 'EGO') || (!isLegacy && evt.code === 'KeyJ')) {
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
    if (evt.code === 'ArrowUp') arrowUpHeld = false;
    if (evt.code === 'ArrowDown') arrowDownHeld = false;
    if (evt.code === 'KeyF') {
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
    window.addEventListener('wheel', handleWheel, { passive: false });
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
    window.removeEventListener('wheel', handleWheel);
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
    if (typeof ctx.onBotDeath === 'function') onBotDeathCb = ctx.onBotDeath;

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
    hitMarkerKind = 'hit';
    damageDirTimer = 0;
    damageDirAngleRad = 0;
    crosshairTarget = { state: 'none', distanceM: 0, maxRangeM: 0, targetId: null, rangefinderM: null };
    mortarCharging = false;
    mortarRangeOffset = 0;
    lastMortarPreviewImpact = null;
    interactTimer = 0;
    pedestalCompleted = false;
    if (ctx.bindDomListeners !== false) bindListeners();
    return api;
  }

  function hasSimpleVoxelLos(from, to) {
    if (!arena?.grid) return true;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.2) return true;
    const steps = Math.max(2, Math.ceil(dist * 2));
    for (let i = 1; i < steps; i += 1) {
      const t = i / steps;
      const gx = Math.floor(from.x + dx * t);
      const gz = Math.floor(from.z + dz * t);
      if (gz < 0 || gz >= arena.height || gx < 0 || gx >= arena.width) return false;
      const tile = arena.grid[gz]?.[gx];
      if (TILE_PROPERTIES[tile]?.blocksLos) return false;
    }
    return true;
  }

  function computeCrosshairTarget(activeBot, eyeOrigin, aimDir, activeWpn, allBots) {
    if (!activeBot || !activeWpn) {
      return { state: 'none', distanceM: 0, maxRangeM: 0, targetId: null, rangefinderM: null };
    }
    const maxRangeM = activeWpn.maxRange ?? activeWpn.optimalRange ?? activeWpn.range ?? 40;
    const scanLimit = Math.max(maxRangeM + 40, 80);
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < (allBots?.length ?? 0); i += 1) {
      const t = allBots[i];
      if (!t || t.hp <= 0 || t.id === activeBot.id || t.team === activeBot.team) continue;
      if (t.cloaked) continue;
      const tx = t.x;
      const tz = t.z;
      const baseR = t.radius ?? CHASSIS_STATS[t.chassisId]?.radius ?? 0.5;
      const bodyH = t.isDrone ? 0.65 : Math.max(1.55, baseR * 2.2);
      const yMin = (t.y ?? 0) + (t.isDrone ? -0.35 : 0.1);
      const yMax = (t.y ?? 0) + bodyH;
      const tCenterY = (yMin + yMax) * 0.5;
      const vx = tx - eyeOrigin.x;
      const vy = tCenterY - eyeOrigin.y;
      const vz = tz - eyeOrigin.z;
      const proj = vx * aimDir.x + vy * aimDir.y + vz * aimDir.z;
      if (proj <= 0.4 || proj > scanLimit || proj >= bestDist) continue;
      const rayY = eyeOrigin.y + aimDir.y * proj;
      const clampedY = Math.max(yMin, Math.min(yMax, rayY));
      const px = (eyeOrigin.x + aimDir.x * proj) - tx;
      const py = rayY - clampedY;
      const pz = (eyeOrigin.z + aimDir.z * proj) - tz;
      const perp = Math.hypot(px, py, pz);
      const hitR = Math.max(0.65, baseR * 1.25);
      if (perp > hitR) continue;
      const losOk = weapons?.checkLineOfSight
        ? weapons.checkLineOfSight(eyeOrigin, { x: tx, y: clampedY, z: tz }, { grid: arena?.grid })
        : hasSimpleVoxelLos(eyeOrigin, { x: tx, y: clampedY, z: tz });
      if (!losOk) continue;
      bestDist = proj;
      best = t;
    }
    if (best) {
      const d = Number(bestDist.toFixed(1));
      return {
        state: bestDist <= maxRangeM ? 'in_range' : 'out_of_range',
        distanceM: d,
        maxRangeM,
        targetId: best.id,
        rangefinderM: d,
      };
    }
    let rangefinderM = null;
    if (weapons?.castVoxelDDA && arena?.grid) {
      const voxHit = weapons.castVoxelDDA(eyeOrigin, aimDir, Math.max(maxRangeM + 60, 120), {
        mode: 'projectile',
        grid: arena.grid,
      });
      if (voxHit?.hit && Number.isFinite(voxHit.t)) {
        rangefinderM = Number(voxHit.t.toFixed(1));
      }
    }
    return { state: 'none', distanceM: 0, maxRangeM, targetId: null, rangefinderM };
  }

  function update(dt = 0, ctx = {}) {
    if (ctx.arena) arena = ctx.arena;
    const allBots = ctx.bots ?? [];
    latestBots = allBots;
    if (typeof ctx.testMode === 'boolean') latestTestMode = ctx.testMode;
    const domes = ctx.domes ?? [];
    const frame = latestFrame ?? activeRouter?.getLatestFrame?.() ?? null;

    if (hitFlashTimer > 0) hitFlashTimer = Math.max(0, hitFlashTimer - dt);
    if (hitMarkerTimer > 0) hitMarkerTimer = Math.max(0, hitMarkerTimer - dt);
    if (damageDirTimer > 0) damageDirTimer = Math.max(0, damageDirTimer - dt);
    if (testWeaponToastTimer > 0) {
      testWeaponToastTimer = Math.max(0, testWeaponToastTimer - dt);
      if (testWeaponToastTimer === 0) testWeaponToast = '';
    }

    const camDt = Number.isFinite(ctx.realDt) ? ctx.realDt : dt;
    const suppressed = inputSuppressed || Boolean(ctx.inputSuppressed) || Boolean(ctx.tabVisorOpen);

    if (droneMode) {
      crosshairTarget = { state: 'none', distanceM: 0, maxRangeM: 0, targetId: null, rangefinderM: null };
      worldRenderer?.setRicochetPreview?.([]);
      worldRenderer?.clearMortarPreview?.();
      mortarCharging = false;
      if (!suppressed) {
        const moveY = frame?.moveVec?.[1] ?? 0;
        const strafe = frame?.moveVec?.[0] ?? 0;
        const boost = Boolean(frame?.sprint) ? DRONE_BOOST_MULT : 1.0;

        // Horizontal movement via WASD only; mouse only pans camera
        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);
        const rightX = Math.cos(yaw);
        const rightZ = -Math.sin(yaw);

        let vx = fwdX * moveY + rightX * strafe;
        let vz = fwdZ * moveY + rightZ * strafe;
        const magH = Math.hypot(vx, vz);
        if (magH > 1) {
          vx /= magH;
          vz /= magH;
        }
        const altDir = (arrowUpHeld ? 1 : 0) - (arrowDownHeld ? 1 : 0);
        const droneWindMult = environmentSystem.getDroneWindMultiplier?.(yaw) ?? 1.0;
        const step = DRONE_BASE_SPEED * boost * droneWindMult * camDt;
        dronePos = clampDronePosition({
          x: dronePos.x + vx * step,
          y: dronePos.y + altDir * DRONE_ALT_SPEED * camDt,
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
    enforceChassisWeapon(bot);

    const botIsDrone = isDroneBot(bot);
    if (botIsDrone && (!Number.isFinite(bot.y) || bot.y < DRONE_MIN_Y)) {
      bot.y = Math.max(DRONE_MIN_Y, Math.min(DRONE_MAX_Y, CHASSIS_STATS[bot.chassisId]?.flightElevation ?? CHASSIS_STATS[bot.chassisId]?.flightAltitude ?? 4.0));
    }

    // Sync cheats onto active bot
    bot.godMode = cheats.godMode;
    bot.infAmmo = cheats.infAmmo;

    if (suppressed) {
      velX = 0;
      velZ = 0;
      footstepTimer = 0;
      bot.isMoving = false;
      bot.forwardSpeed = 0;
      bot.actualSpeed = 0;
      bot.yaw = yaw;
      bot.pitch = pitch;
      mortarCharging = false;
      worldRenderer?.clearMortarPreview?.();
      const eyeOrigin = { x: bot.x, y: botIsDrone ? bot.y : (bot.y ?? 0) + currentEyeHeight, z: bot.z };
      if (topDownActive) {
        applyTopDownCamera();
      } else {
        worldRenderer?.setCameraTransform?.(eyeOrigin.x, eyeOrigin.y, eyeOrigin.z, yaw, pitch);
      }
      return;
    }

    if (frame?.squadCmd) {
      issueSquadOrTargetedCommand(frame.squadCmd, allBots);
    }

    const moveX = frame?.moveVec?.[0] ?? 0;
    const moveY = frame?.moveVec?.[1] ?? 0; // +1 forward (-Z at yaw=0)
    const isSprinting = Boolean(frame?.sprint) && !bot.towCableActive && moveY > 0;
    const isCrouching = Boolean(frame?.crouch);
    bot.isCrouching = isCrouching;
    const isAds = Boolean(frame?.ads);

    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    const chassisSpeed = CHASSIS_STATS[bot.chassisId]?.speed ?? 1.0;
    const envSpeedMult = botIsDrone ? (environmentSystem.getDroneWindMultiplier?.(yaw) ?? 1.0) : (environmentSystem.getSpeedMultiplierAt?.(bot.x, bot.z) ?? 1.0);
    const speedMult = (isSprinting ? SPRINT_MULT : isCrouching ? CROUCH_MULT : 1.0) * (bot.towCableActive ? 0.75 : 1.0) * envSpeedMult;
    const targetSpeed = BASE_SPEED * chassisSpeed * speedMult * Math.max(1.0, globalSpeedScale);

    const wishX = fwdX * moveY + rightX * moveX;
    const wishZ = fwdZ * moveY + rightZ * moveX;
    const wishMag = Math.hypot(wishX, wishZ);
    const nvx = wishMag > 0.001 ? (wishX / wishMag) * targetSpeed : 0;
    const nvz = wishMag > 0.001 ? (wishZ / wishMag) * targetSpeed : 0;

    // Smooth acceleration / braking (reduced traction & higher inertia on ICE, RAIN_HEAVY, BLIZZARD)
    const onIce = !botIsDrone && (environmentSystem.isOnIce?.(bot.x, bot.z) ?? false);
    const weather = environmentSystem.getWeather?.() ?? 'CLEAR';
    const isSlippery = !botIsDrone && (onIce || weather === 'RAIN_HEAVY' || weather === 'BLIZZARD');
    const accel = isSlippery
      ? (wishMag > 0.001 ? (onIce ? 2.4 : 4.5) : (onIce ? 1.4 : 3.2))
      : (wishMag > 0.001 ? 14.0 : 12.0);
    const blend = Math.min(1, accel * dt);
    velX += (nvx - velX) * blend;
    velZ += (nvz - velZ) * blend;

    const prevX = bot.x;
    const prevZ = bot.z;

    // Substepped continuous collision against grid
    const stepX = velX * dt;
    const stepZ = velZ * dt;
    const stepDist = Math.hypot(stepX, stepZ);
    const substeps = Math.max(1, Math.ceil(stepDist / 0.25));
    for (let s = 0; s < substeps; s += 1) {
      if (botIsDrone && (bot.y ?? 4.0) > 3.1) {
        const r = bot.radius ?? 0.5;
        bot.x = Math.max(1 + r, Math.min((arena?.width ?? 40) - 1 - r, bot.x + stepX / substeps));
        bot.z = Math.max(1 + r, Math.min((arena?.height ?? 40) - 1 - r, bot.z + stepZ / substeps));
      } else {
        resolveCylinderGridCollision(bot, bot.x + stepX / substeps, bot.z + stepZ / substeps);
      }
    }
    applySoftBotSeparation(bot, allBots, dt);

    // Jump & gravity (disabled for controlled drones: ArrowUp/ArrowDown + wheel hold altitude fixed)
    if (botIsDrone) {
      const altDir = (arrowUpHeld ? 1 : 0) - (arrowDownHeld ? 1 : 0);
      if (altDir !== 0) {
        bot.y = Math.max(DRONE_MIN_Y, Math.min(DRONE_MAX_Y, bot.y + altDir * DRONE_ALT_SPEED * dt));
      }
      velY = 0;
      onGround = false;
    } else {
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
    }

    const effDt = Math.max(dt, 1e-4);
    const deltaX = bot.x - prevX;
    const deltaZ = bot.z - prevZ;
    const rawFwd = (deltaX * fwdX + deltaZ * fwdZ) / effDt;
    bot.forwardSpeed = Math.abs(rawFwd) > 0.08 ? rawFwd : 0;
    bot.actualSpeed = Math.hypot(deltaX, deltaZ) / effDt;
    bot.yaw = yaw;
    bot.pitch = pitch;
    bot.isMoving = Math.hypot(velX, velZ) > 0.25;
    if (bot.isMoving) {
      bot.walkPhase = (bot.walkPhase ?? 0) + dt * (isSprinting ? 13 : 9);
      if (onGround && !botIsDrone) {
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

    const eyeOrigin = { x: bot.x, y: botIsDrone ? bot.y : (bot.y ?? 0) + currentEyeHeight, z: bot.z };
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

    const activeWpnResolved = weapons?.resolveActiveWeaponDef?.(bot);
    const activeWpn = activeWpnResolved?.def;
    const activeWpnState = activeWpnResolved?.state;
    const isMortarWpn = Boolean(activeWpn?.indirectArc);
    const canFire = Boolean(weapons?.fireWeapon && (pointerLocked || ctx.allowUnlockedFire));
    const scopeCfg = activeWpn?.id ? SCOPED_WEAPON_CONFIG[activeWpn.id] : null;
    if (activeWpn?.id !== lastScopedWeaponId) {
      lastScopedWeaponId = activeWpn?.id ?? '';
      if (scopeCfg) scopeZoom = scopeCfg.defaultZoom;
    }
    const canSniperScope = !botIsDrone
      && !topDownActive
      && Boolean(scopeCfg)
      && isAds
      && !((activeWpnState?.reloadTimer ?? 0) > 0);
    if (canSniperScope && !sniperScopeActive && scopeCfg) {
      scopeZoom = Math.max(scopeCfg.minZoom, Math.min(scopeCfg.maxZoom, scopeZoom || scopeCfg.defaultZoom));
    }
    sniperScopeActive = canSniperScope;
    bot.sniperAiming = Boolean(bot.chassisId === 'ghost' && (isAds || sniperScopeActive || (bot.sniperHoldTimer ?? 0) > 0));
    bot.isSpinningUp = Boolean(frame?.fire && canFire && (activeWpn?.spinUpSec ?? 0) > 0);
    const targetFov = canSniperScope
      ? Math.max(10, Math.min(42, 72 / Math.max(1.5, scopeZoom)))
      : 72;
    currentFov += (targetFov - currentFov) * Math.min(1, dt * 14);
    if (!topDownActive) {
      worldRenderer?.setCameraFov?.(currentFov);
    } else {
      worldRenderer?.setCameraFov?.(72);
    }

    const getMuzzleOrigin = (advance = true) => (
      worldRenderer?.getBotMuzzleOrigin?.(bot, { advance }) ?? computeBotMuzzleOrigin(bot)
    );

    crosshairTarget = computeCrosshairTarget(bot, eyeOrigin, aimDir, activeWpn, allBots);

    // Mortar: hold LMB to preview 3D parabola + distance-dependent scatter ring; release LMB to fire
    if (isMortarWpn && canFire) {
      const minR = activeWpn.minRange ?? 6.0;
      const maxR = weapons?.resolveMortarDeploy?.(bot, activeWpn)?.maxRange ?? activeWpn.maxRange ?? activeWpn.optimalRange ?? 35;
      const pitchT = Math.max(0, Math.min(1, (pitch + 0.55) / 1.1));
      const rangeMeters = Math.max(minR, Math.min(maxR, minR + pitchT * Math.max(minR, maxR - minR) + mortarRangeOffset));
      if (frame?.fire) {
        mortarCharging = true;
        const previewOrigin = topDownActive ? getMuzzleOrigin(false) : eyeOrigin;
        const arc = weapons?.computeMortarArc?.(previewOrigin, aimDir, activeWpn, {
          rangeMeters,
          shooter: bot,
          arena,
          clampToArena: true,
        });
        if (arc) {
          lastMortarPreviewImpact = arc.impactPos ? { ...arc.impactPos } : null;
          const previewColor = worldRenderer?.getTeamColor?.(bot.team)
            ?? (bot.team === 'TEAM_RED' ? '#ff1744' : bot.team === 'TEAM_GOLD' ? '#ffd600' : '#2979ff');
          worldRenderer?.setMortarPreview?.(arc.points, arc.impactPos, arc.scatterRadius ?? arc.splashRadius, previewColor);
        } else {
          lastMortarPreviewImpact = null;
        }
      } else if (mortarCharging) {
        mortarCharging = false;
        worldRenderer?.clearMortarPreview?.();
        const fireOrigin = topDownActive ? getMuzzleOrigin(true) : eyeOrigin;
        const releaseTarget = lastMortarPreviewImpact ? { ...lastMortarPreviewImpact } : null;
        lastMortarPreviewImpact = null;
        const res = weapons.fireWeapon(bot, fireOrigin, aimDir, {
          bots: allBots,
          domes,
          isAds,
          isCrouching,
          rangeMeters,
          targetPos: releaseTarget,
          clampToArena: true,
          onDeath: (dead, killer) => (onBotDeathCb ? onBotDeathCb(dead, killer) : possession?.onBotDeath?.(dead, killer)),
          onBotDamaged: (hitBot, dmg, srcPos) => {
            if (hitBot.id === bot.id) notifyDamaged(dmg, srcPos ?? fireOrigin);
            else {
              hitMarkerKind = 'hit';
              hitMarkerTimer = COMBAT_FEEDBACK_CONFIG.hitMarkerDurationSec;
            }
          },
          onTileChanged: ctx.onTileChanged,
        });
        mortarRangeOffset = 0;
        const hitDur = Math.min(COMBAT_FEEDBACK_CONFIG.hitMarkerDurationSec, 0.10);
        if (res.fired) {
          const botHit = res.hits?.find((h) => h.type === 'bot' || h.type === 'aegis_deflect');
          if (botHit) {
            hitMarkerKind = botHit.killed
              ? 'kill'
              : (botHit.type === 'aegis_deflect' || botHit.shieldAbsorbed)
                ? 'shield'
                : botHit.crit ? 'crit' : 'hit';
            hitMarkerTimer = hitDur;
          } else if (crosshairTarget.state === 'out_of_range') {
            hitMarkerKind = 'out_of_range';
            hitMarkerTimer = hitDur;
          } else {
            hitMarkerKind = 'miss';
            hitMarkerTimer = hitDur * 0.65;
          }
        }
      }
    } else {
      if (mortarCharging) {
        mortarCharging = false;
        mortarRangeOffset = 0;
        lastMortarPreviewImpact = null;
        worldRenderer?.clearMortarPreview?.();
      }
      // Standard Firing via CommandFrame
      if (frame?.fire && canFire) {
        const muzzleOrigin = getMuzzleOrigin(true);
        const fireOrigin = topDownActive ? muzzleOrigin : eyeOrigin;
        const res = weapons.fireWeapon(bot, fireOrigin, aimDir, {
          bots: allBots,
          domes,
          isAds,
          isCrouching,
          outOfRange: crosshairTarget.state === 'out_of_range',
          visualOrigin: topDownActive ? null : muzzleOrigin,
          onDeath: (dead, killer) => (onBotDeathCb ? onBotDeathCb(dead, killer) : possession?.onBotDeath?.(dead, killer)),
          onBotDamaged: (hitBot, dmg, srcPos) => {
            if (hitBot.id === bot.id) notifyDamaged(dmg, srcPos ?? fireOrigin);
            else {
              hitMarkerKind = hitBot.hp <= 0 ? 'kill' : 'hit';
              hitMarkerTimer = Math.min(COMBAT_FEEDBACK_CONFIG.hitMarkerDurationSec, 0.10);
            }
          },
          onTileChanged: ctx.onTileChanged,
        });
        if (res.fired) {
          const hitDur = Math.min(COMBAT_FEEDBACK_CONFIG.hitMarkerDurationSec, 0.10);
          const wDef = getWeapon(res.weaponId);
          if (wDef?.id === 'RAILGUN' || wDef?.id === 'SHOTGUN') {
            worldRenderer?.triggerScreenShake?.(wDef.id === 'RAILGUN' ? 0.12 : 0.08, 0.1);
          }
          const botHit = res.hits?.find((h) => h.type === 'bot' || h.type === 'aegis_deflect');
          if (botHit) {
            hitMarkerKind = botHit.killed
              ? 'kill'
              : (botHit.type === 'aegis_deflect' || botHit.shieldAbsorbed)
                ? 'shield'
                : botHit.crit ? 'crit' : 'hit';
            hitMarkerTimer = hitDur;
          } else if (crosshairTarget.state === 'out_of_range') {
            hitMarkerKind = 'out_of_range';
            hitMarkerTimer = hitDur;
          } else {
            hitMarkerKind = 'miss';
            hitMarkerTimer = hitDur * 0.65;
          }
        }
      }
    }

    if (frame?.reload) weapons?.startReload?.(bot);

    // Live 3x Ricochet preview line when equipping LASER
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

  function notifyDamaged(dmg = 1, attackerPos = null) {
    if (dmg <= 0) return;
    // Epilepsy safety cap: hit flash strictly <= 0.10s (B2 / EPILEPSY_SAFETY_CONFIG)
    hitFlashTimer = Math.min(COMBAT_FEEDBACK_CONFIG.hitFlashDurationSec, 0.10);
    const bot = getActiveBot();
    let directionAngleDeg = null;
    if (bot && attackerPos && Number.isFinite(attackerPos.x) && Number.isFinite(attackerPos.z)) {
      const worldAngle = Math.atan2(-(attackerPos.x - bot.x), -(attackerPos.z - bot.z));
      damageDirAngleRad = worldAngle - yaw;
      directionAngleDeg = Number((((damageDirAngleRad * 180) / Math.PI) % 360).toFixed(1));
      damageDirTimer = COMBAT_FEEDBACK_CONFIG.directionIndicatorSec;
    }
    possession?.onActiveBotDamaged?.(localSlot, dmg);
    const shakeAmp = Math.min(COMBAT_FEEDBACK_CONFIG.screenShakeCap, 0.08 + dmg * 0.004);
    worldRenderer?.triggerScreenShake?.(shakeAmp, 0.14);
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'player_hit' });
    activeBus?.emit(CORE_EVENTS.PLAYER_HIT, {
      slot: localSlot,
      botId: bot?.id ?? null,
      damage: dmg,
      attackerPos: attackerPos && Number.isFinite(attackerPos.x) && Number.isFinite(attackerPos.z)
        ? { x: attackerPos.x, y: attackerPos.y ?? 0, z: attackerPos.z }
        : null,
      directionAngleDeg,
    });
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
      arrowUpHeld = false;
      arrowDownHeld = false;
      mortarCharging = false;
      lastMortarPreviewImpact = null;
      worldRenderer?.clearMortarPreview?.();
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
    setOnBotDeath: (cb) => { onBotDeathCb = typeof cb === 'function' ? cb : null; },
    isPointerLocked: () => pointerLocked,
    isTopDownActive: () => topDownActive,
    getCheats: () => ({ ...cheats }),
    getHudFeedback: () => {
      const bot = getActiveBot();
      const hpRatio = bot && bot.maxHp > 0 ? bot.hp / bot.maxHp : 1;
      const wDef = bot?.activeWeaponId ? getWeapon(bot.activeWeaponId) : null;
      const wState = bot?.weaponStates?.[bot?.activeWeaponId];
      const hasFiniteMag = Boolean(wDef && !wDef.infiniteAmmo && Number.isFinite(wDef.magSize) && wDef.magSize > 0);
      const ammoRatio = hasFiniteMag ? ((wState?.mag ?? wDef.magSize) / wDef.magSize) : 1;
      return {
        hitFlashRatio: Math.min(1, hitFlashTimer / Math.max(0.01, COMBAT_FEEDBACK_CONFIG.hitFlashDurationSec)),
        hitMarkerActive: hitMarkerTimer > 0,
        hitMarkerKind,
        damageDirRatio: Math.min(1, damageDirTimer / Math.max(0.01, COMBAT_FEEDBACK_CONFIG.directionIndicatorSec)),
        damageDirAngleDeg: Number(((damageDirAngleRad * 180) / Math.PI).toFixed(1)),
        crosshairTarget: { ...crosshairTarget },
        lowHp: Boolean(bot && !droneMode && bot.hp > 0 && hpRatio < COMBAT_FEEDBACK_CONFIG.lowHpThreshold),
        lowAmmo: Boolean(bot && !droneMode && hasFiniteMag && ammoRatio < COMBAT_FEEDBACK_CONFIG.lowAmmoThreshold),
        interactProgress: Math.min(1, interactTimer / 2.0),
        interacting: interactTarget !== null,
        pedestalCompleted,
        pointerLocked,
        topDownActive,
        droneMode,
        droneFrozen,
        sniperScoped: sniperScopeActive,
        sniperScopeZoom: sniperScopeActive ? Number(scopeZoom.toFixed(1)) : 1,
        sniperScopeWeaponName: wDef?.name ?? '',
        testWeaponToast: testWeaponToastTimer > 0 ? testWeaponToast : '',
        testAllWeapons: isTestAllWeaponsEnabled(),
        droneAltitude: Number(dronePos.y.toFixed(1)),
        droneMaxAltitude: DRONE_MAX_Y,
      };
    },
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
