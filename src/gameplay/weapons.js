/**
 * TACTICAL WARFARE (v1.4-final) — Voxel-DDA Ballistics, Prefilter, Ricochet & Weapons (P1)
 * Source: docs/specs/02_SPEC_ARENA_WORLD_RENDERER.md §7 & 03_SPEC_GAMEPLAY_POSSESSION.md §1–§2
 * Implements 7 Basis-Waffen (CLUB..RAILGUN) + SHOTGUN + EMERGENCY_PISTOL fallback,
 * Distance+Cone Prefilter, Amanatides & Woo Voxel-DDA, 3x Ricochet + Preview + Self-Hit,
 * analytical DOME_SHIELD ray-sphere cut (0 mesh raycasts), Aegis 110° cone deflection,
 * WINDOW -> SILL shatter, CRATE break + loot, COLUMN_SPAWN -> RESUPPLY.
 */

import {
  AEGIS_SHIELD_CONFIG,
  CHASSIS_STATS,
  COVER_PROTECTION_CONFIG,
  DOME_SHIELD_CONFIG,
  MORTAR_BALLISTICS_CONFIG,
  PERF_CONFIG,
  SMOKE_CONFIG,
  WEAPON_RANGE_CONFIG,
} from '../config/balanceConfig.js';
import { getWeapon } from '../config/weaponsRegistry.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { simRng } from '../core/rng.js';
import { state } from '../core/state.js';
import { TILE, TILE_PROPERTIES } from '../world/arenaRegistry.js';
import { environmentSystem } from '../world/environmentSystem.js';
import { getHexMetrics, hexNormDist } from '../world/mazeGenerator.js';
import { computeBotMuzzleOrigin } from '../world/models/unitBuilders.js';

export const P1_BASIS_WEAPONS = Object.freeze([
  'CLUB',
  'PISTOL',
  'SMG',
  'BURST_RIFLE',
  'MG',
  'LASER',
  'RAILGUN',
]);

export const P1_AVAILABLE_WEAPONS = Object.freeze([
  ...P1_BASIS_WEAPONS,
  'SHOTGUN',
]);

const AEGIS_CONE_COS = Math.cos((AEGIS_SHIELD_CONFIG.arcDeg * 0.5 * Math.PI) / 180);
const BOT_HEIGHT = 1.75;
const CEILING_Y = 3.0;

export function isPointInsidePlayableArena(targetArena, x, z, inset = 0.45) {
  if (!targetArena?.grid?.length) return true;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const w = targetArena.width ?? targetArena.grid[0]?.length ?? 0;
  const h = targetArena.height ?? targetArena.grid.length ?? 0;
  if (w <= 2 || h <= 2) return false;
  const safeInset = Math.max(0.05, Math.min(inset, Math.min(w, h) * 0.25));
  if (x < 1 + safeInset || x > w - 1 - safeInset || z < 1 + safeInset || z > h - 1 - safeInset) {
    return false;
  }
  const isHex = targetArena.shape === 'hex' || targetArena.mode === 'hex' || Boolean(targetArena.hexVoidMask);
  if (isHex) {
    const { cx, cz, rxInner, rzInner } = getHexMetrics(w, h);
    const rx = Math.max(1.2, rxInner - safeInset);
    const rz = Math.max(1.2, rzInner - safeInset);
    if (hexNormDist(x, z, cx, cz, rx, rz) > 1.0) return false;
    const gx = Math.floor(x);
    const gz = Math.floor(z);
    if (targetArena.hexVoidMask?.[gz]?.[gx] === 1) return false;
  }
  return true;
}

export function getMortarSurfaceY(targetArena, x, z) {
  if (!targetArena?.grid?.length) return 0;
  const w = targetArena.width ?? targetArena.grid[0]?.length ?? 0;
  const h = targetArena.height ?? targetArena.grid.length ?? 0;
  if (w <= 0 || h <= 0) return 0;
  const gx = Math.max(0, Math.min(w - 1, Math.floor(x)));
  const gz = Math.max(0, Math.min(h - 1, Math.floor(z)));
  const tile = targetArena.grid[gz]?.[gx];
  const hasCeil = targetArena.ceilingMask?.[gz]?.[gx] === 1 || tile === TILE.CEILING;
  if (hasCeil) return CEILING_Y;
  if (tile === TILE.WALL || tile === TILE.HIGH_WALL || tile === TILE.CORE_WALL || tile === TILE.BREACH_WALL) {
    return TILE_PROPERTIES[tile]?.height ?? CEILING_Y;
  }
  return 0;
}

export function clampMortarTargetToArena(origin, targetPos, targetArena, { inset = 0.45, snapSurfaceY = true } = {}) {
  if (!targetPos) return targetPos;
  if (!targetArena?.grid?.length) {
    return {
      x: targetPos.x,
      y: snapSurfaceY ? 0 : Math.max(0, targetPos.y ?? 0),
      z: targetPos.z,
      clamped: false,
    };
  }
  const w = targetArena.width ?? targetArena.grid[0]?.length ?? 40;
  const h = targetArena.height ?? targetArena.grid.length ?? 40;
  let ox = Number.isFinite(origin?.x) ? origin.x : w * 0.5;
  let oz = Number.isFinite(origin?.z) ? origin.z : h * 0.5;
  if (!isPointInsidePlayableArena(targetArena, ox, oz, inset)) {
    ox = w * 0.5;
    oz = h * 0.5;
  }
  if (isPointInsidePlayableArena(targetArena, targetPos.x, targetPos.z, inset)) {
    const sy = snapSurfaceY ? getMortarSurfaceY(targetArena, targetPos.x, targetPos.z) : Math.max(0, targetPos.y ?? 0);
    return { x: targetPos.x, y: sy, z: targetPos.z, clamped: false };
  }
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 22; i += 1) {
    const mid = (lo + hi) * 0.5;
    const px = ox + (targetPos.x - ox) * mid;
    const pz = oz + (targetPos.z - oz) * mid;
    if (isPointInsidePlayableArena(targetArena, px, pz, inset)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const bestX = ox + (targetPos.x - ox) * lo;
  const bestZ = oz + (targetPos.z - oz) * lo;
  const sy = snapSurfaceY ? getMortarSurfaceY(targetArena, bestX, bestZ) : Math.max(0, targetPos.y ?? 0);
  return { x: bestX, y: sy, z: bestZ, clamped: true };
}

export function computeFalloffFactor(weaponDef, dist) {
  if (!weaponDef) return 1.0;
  const optRange = weaponDef.optimalRange ?? 18;
  const maxRange = weaponDef.maxRange ?? optRange;
  if (dist > maxRange) return 0;
  const mode = weaponDef.falloff?.mode ?? 'none';
  if (mode === 'none') return 1.0;
  const minFactor = weaponDef.falloff?.minFactor ?? WEAPON_RANGE_CONFIG.defaultFalloffMin;
  if (dist <= optRange) return 1.0;
  if (mode === 'step') return minFactor;
  if (mode === 'linear' && maxRange > optRange) {
    const t = Math.min(1, Math.max(0, (dist - optRange) / (maxRange - optRange)));
    return 1 - t * (1 - minFactor);
  }
  return 1.0;
}

export function aimDirFromYawPitch(yaw = 0, pitch = 0) {
  const cp = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cp,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cp,
  };
}

export function intersectRaySphere(origin, dir, center, radius, maxDist = Infinity) {
  const ox = origin.x - center.x;
  const oy = origin.y - center.y;
  const oz = origin.z - center.z;
  const b = ox * dir.x + oy * dir.y + oz * dir.z;
  const c = ox * ox + oy * oy + oz * oz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  const t0 = -b - sqrtD;
  const t1 = -b + sqrtD;
  let t = null;
  if (t0 >= 0.01 && t0 <= maxDist) t = t0;
  else if (t1 >= 0.01 && t1 <= maxDist && c > 0) t = t1;
  if (t === null) return null;
  const hx = origin.x + dir.x * t;
  const hy = origin.y + dir.y * t;
  const hz = origin.z + dir.z * t;
  const invR = 1 / radius;
  return {
    t,
    point: { x: hx, y: hy, z: hz },
    normal: { x: (hx - center.x) * invR, y: (hy - center.y) * invR, z: (hz - center.z) * invR },
  };
}

const FLYING_DRONE_CHASSIS = new Set(['spotter_drone', 'interceptor_drone', 'cargo_drone', 'CARGO_DRONE']);

export function intersectRayCylinder(origin, dir, bot, maxDist = Infinity) {
  const radius = bot.radius ?? CHASSIS_STATS[bot.chassisId]?.radius ?? 0.5;
  const cx = bot.x;
  const cz = bot.z;
  const isDrone = FLYING_DRONE_CHASSIS.has(bot.chassisId);
  const baseY = isDrone ? Math.max(0, (bot.y ?? 4.0) - 0.5) : (bot.y ?? 0);
  const topY = isDrone ? (bot.y ?? 4.0) + 0.5 : baseY + BOT_HEIGHT;
  const ox = origin.x - cx;
  const oz = origin.z - cz;
  const a = dir.x * dir.x + dir.z * dir.z;
  if (a < 1e-8) {
    // Near-vertical ray
    if (ox * ox + oz * oz <= radius * radius) {
      if (dir.y < 0 && origin.y >= topY) {
        const t = (topY - origin.y) / dir.y;
        if (t >= 0 && t <= maxDist) {
          return { t, point: { x: origin.x + dir.x * t, y: topY, z: origin.z + dir.z * t }, normal: { x: 0, y: 1, z: 0 } };
        }
      }
    }
    return null;
  }
  const b = 2 * (ox * dir.x + oz * dir.z);
  const c = ox * ox + oz * oz - radius * radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  const t = (-b - sqrtD) / (2 * a);
  if (t < 0.01 || t > maxDist) return null;
  const hy = origin.y + dir.y * t;
  if (hy < baseY || hy > topY) return null;
  const hx = origin.x + dir.x * t;
  const hz = origin.z + dir.z * t;
  const nx = (hx - cx) / radius;
  const nz = (hz - cz) / radius;
  return { t, point: { x: hx, y: hy, z: hz }, normal: { x: nx, y: 0, z: nz } };
}

export function createWeaponState(weaponId) {
  const def = getWeapon(weaponId) ?? getWeapon('PISTOL');
  return {
    id: def.id,
    mag: Number.isFinite(def.magSize) ? def.magSize : Infinity,
    reserve: Number.isFinite(def.maxReserve) ? def.maxReserve : Infinity,
    cooldown: 0,
    reloadTimer: 0,
    spinUpTimer: 0,
    rechargeTimer: 0,
    burstRemaining: 0,
    burstTimer: 0,
  };
}

export function createWeaponsSystem({ bus = defaultEventBus, rng = simRng } = {}) {
  let activeBus = bus;
  let activeRng = rng;
  let defaultOnTileChanged = null;
  let arena = null;
  let worldRenderer = null;
  let itemsSystem = null;
  let tileHpMap = new Map();
  const activeProjectiles = [];
  let projectileSeq = 0;
  let stats = {
    raycastCount: 0,
    prefilterTested: 0,
    prefilterPassed: 0,
    prefilterCulled: 0,
    shotsFired: 0,
    shotsHit: 0,
    damageDealt: 0,
    kills: 0,
    ricochetHits: 0,
    windowsShattered: 0,
    cratesBroken: 0,
    columnsConverted: 0,
    aegisDeflections: 0,
    domeBlocks: 0,
    domePenetrations: 0,
  };

  function tileKey(gx, gz) {
    return `${gx}_${gz}`;
  }

  function resetStats() {
    for (const k of Object.keys(stats)) stats[k] = 0;
  }

  function getChassisAllowedWeapons(bot) {
    const cid = bot?.chassisId;
    const isDrone = FLYING_DRONE_CHASSIS.has(cid);
    const base = CHASSIS_STATS[cid]?.defaultWeapons;
    if (Array.isArray(base) && base.length > 0) {
      return isDrone ? [...new Set(base)] : [...new Set([...base, 'CLUB'])];
    }
    if (Array.isArray(bot?.weaponLoadout) && bot.weaponLoadout.length > 0) {
      const filtered = isDrone ? bot.weaponLoadout.filter((id) => id !== 'CLUB') : bot.weaponLoadout;
      if (filtered.length > 0) {
        return isDrone ? [...new Set(filtered)] : [...new Set([...filtered, 'CLUB'])];
      }
    }
    return isDrone ? ['POINT_DEFENSE_LASER'] : ['PISTOL', 'CLUB'];
  }

  function isTestAllWeaponsActive() {
    const meta = state.getSlice?.('meta');
    const match = state.getSlice?.('match');
    const runMode = meta?.runState?.mode ?? match?.mode;
    const isTestMode = runMode === 'testarena' || runMode === 'FIRING_RANGE' || runMode === 'test_mode';
    if (!isTestMode) return false;
    return Boolean(meta?.runState?.testAllWeapons || meta?.devOverride?.testAllWeapons || match?.testAllWeapons);
  }

  function isWeaponAllowedForBot(bot, weaponId, { allowTestAll = isTestAllWeaponsActive() } = {}) {
    if (!weaponId || !getWeapon(weaponId)) return false;
    if (weaponId === 'EMERGENCY_PISTOL') return true;
    if (allowTestAll) return true;
    return getChassisAllowedWeapons(bot).includes(weaponId);
  }

  function initBotWeapons(bot, weaponIds = null) {
    const isDrone = FLYING_DRONE_CHASSIS.has(bot?.chassisId);
    const hasCustom = Array.isArray(weaponIds) && weaponIds.length > 0;
    const defaultIds = CHASSIS_STATS[bot.chassisId]?.defaultWeapons;
    const rawIds = hasCustom
      ? weaponIds
      : (Array.isArray(defaultIds) && defaultIds.length > 0
        ? defaultIds
        : (isDrone ? ['POINT_DEFENSE_LASER'] : ['PISTOL']));
    const ids = isDrone
      ? rawIds.filter((id) => id && id !== 'CLUB' && getWeapon(id))
      : rawIds;
    const finalIds = ids.length > 0 ? ids : (isDrone ? ['POINT_DEFENSE_LASER'] : ['PISTOL']);
    const states = {};
    for (const id of finalIds) {
      if (getWeapon(id)) states[id] = createWeaponState(id);
    }
    if (!isDrone && !states.CLUB) states.CLUB = createWeaponState('CLUB');
    bot._customLoadout = hasCustom;
    bot.weaponStates = states;
    bot.weaponLoadout = isDrone ? [...new Set(finalIds)] : [...new Set([...finalIds, 'CLUB'])];
    bot.activeWeaponId = finalIds[0] ?? (isDrone ? 'POINT_DEFENSE_LASER' : 'PISTOL');
    bot.usingEmergencyPistol = false;
    bot.emergencyCooldown = 0;
    bot.spreadBloom = 0;
    bot.recoilOffset = 0;
    return bot;
  }

  function ensureBotWeapon(bot, weaponId, opts = {}) {
    if (!bot || !getWeapon(weaponId)) return false;
    if (opts.enforceChassis && !isWeaponAllowedForBot(bot, weaponId, opts)) return false;
    if (!bot.weaponStates) bot.weaponStates = {};
    if (!bot.weaponStates[weaponId]) {
      bot.weaponStates[weaponId] = createWeaponState(weaponId);
      if (opts.allowTestAll && Array.isArray(bot.weaponLoadout) && !bot.weaponLoadout.includes(weaponId)) {
        bot.weaponLoadout.push(weaponId);
      }
    }
    bot.activeWeaponId = weaponId;
    bot.usingEmergencyPistol = false;
    return true;
  }

  function prefilterTargets(origin, dir, candidates, maxRange, halfConeCos = 0.5) {
    const out = [];
    for (let i = 0; i < candidates.length; i += 1) {
      const c = candidates[i];
      if (!c || c.hp <= 0) continue;
      stats.prefilterTested += 1;
      const dx = c.x - origin.x;
      const dz = c.z - origin.z;
      const isDrone = FLYING_DRONE_CHASSIS.has(c.chassisId);
      const dy = (c.y ?? 0) + (isDrone ? 0 : 0.9) - origin.y;
      const radius = c.radius ?? CHASSIS_STATS[c.chassisId]?.radius ?? 0.5;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > maxRange + radius) {
        stats.prefilterCulled += 1;
        continue;
      }
      if (dist > 0.001) {
        const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / dist;
        const margin = Math.min(1, radius / Math.max(radius, dist));
        if (dot < halfConeCos - margin) {
          stats.prefilterCulled += 1;
          continue;
        }
      }
      stats.prefilterPassed += 1;
      out.push(c);
    }
    return out;
  }

  function intersectSegmentCircle2D(ax, az, bx, bz, cx, cz, r) {
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-6) return Math.hypot(ax - cx, az - cz) <= r;
    const t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cz - az) * dz) / lenSq));
    const px = ax + dx * t;
    const pz = az + dz * t;
    return Math.hypot(px - cx, pz - cz) <= r;
  }

  function isTargetProtectedByCover(target, shooter, grid = arena?.grid) {
    if (!target || !shooter || !grid?.length) return false;
    if (!target.isCrouching && !target.inCover) return false;
    const h = grid.length;
    const w = grid[0]?.length ?? 0;
    const sx = shooter.x - target.x;
    const sz = shooter.z - target.z;
    const sDist = Math.hypot(sx, sz);
    if (sDist < 0.5) return false;
    const sdx = sx / sDist;
    const sdz = sz / sDist;
    const tx = Math.floor(target.x);
    const tz = Math.floor(target.z);
    const maxR = COVER_PROTECTION_CONFIG.coverCheckRadiusM;
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dz === 0) continue;
        const gx = tx + dx;
        const gz = tz + dz;
        if (gx < 0 || gz < 0 || gx >= w || gz >= h) continue;
        const t = grid[gz][gx];
        if (t !== TILE.LOW_WALL && t !== TILE.SILL) continue;
        const cx = (gx + 0.5) - target.x;
        const cz = (gz + 0.5) - target.z;
        const cd = Math.hypot(cx, cz);
        if (cd > maxR || cd < 0.05) continue;
        if ((cx * sdx + cz * sdz) / cd > 0.35) return true;
      }
    }
    return false;
  }

  function castVoxelDDA(origin, dir, maxDist = 60, {
    mode = 'projectile',
    grid = arena?.grid,
    ignoreFloorCeiling = false,
    allowBreakableSightline = false,
  } = {}) {
    stats.raycastCount += 1;
    if (!grid) return { hit: false, t: maxDist, point: { x: origin.x + dir.x * maxDist, y: origin.y + dir.y * maxDist, z: origin.z + dir.z * maxDist } };

    const height = grid.length;
    const width = grid[0].length;
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    const dx = dir.x / len;
    const dy = dir.y / len;
    const dz = dir.z / len;

    // Limit by floor / ceiling intersection first
    let planeLimit = maxDist;
    let planeNormal = null;
    let planeIsCeiling = false;
    if (!ignoreFloorCeiling) {
      if (dy < -1e-6 && origin.y > 0) {
        const tFloor = (0 - origin.y) / dy;
        if (tFloor >= 0 && tFloor < planeLimit) {
          planeLimit = tFloor;
          planeNormal = { x: 0, y: 1, z: 0 };
          planeIsCeiling = false;
        }
      } else if (dy > 1e-6 && origin.y < CEILING_Y) {
        const tCeil = (CEILING_Y - origin.y) / dy;
        if (tCeil >= 0 && tCeil < planeLimit) {
          const cx = Math.floor(origin.x + dx * tCeil);
          const cz = Math.floor(origin.z + dz * tCeil);
          const hasCeil = cz >= 0 && cz < height && cx >= 0 && cx < width
            && (arena?.ceilingMask?.[cz]?.[cx] === 1 || grid[cz][cx] === TILE.CEILING);
          if (hasCeil) {
            planeLimit = tCeil;
            planeNormal = { x: 0, y: -1, z: 0 };
            planeIsCeiling = true;
          }
        }
      }
    }

    let gx = Math.floor(origin.x);
    let gz = Math.floor(origin.z);
    const stepX = dx >= 0 ? 1 : -1;
    const stepZ = dz >= 0 ? 1 : -1;
    const tDeltaX = Math.abs(dx) < 1e-8 ? Infinity : Math.abs(1 / dx);
    const tDeltaZ = Math.abs(dz) < 1e-8 ? Infinity : Math.abs(1 / dz);
    let tMaxX = dx > 0 ? (gx + 1 - origin.x) * tDeltaX : dx < 0 ? (origin.x - gx) * tDeltaX : Infinity;
    let tMaxZ = dz > 0 ? (gz + 1 - origin.z) * tDeltaZ : dz < 0 ? (origin.z - gz) * tDeltaZ : Infinity;

    let t = 0;
    let normal = { x: -stepX, y: 0, z: 0 };
    const maxSteps = Math.ceil(planeLimit * 2) + 8;

    for (let step = 0; step < maxSteps; step += 1) {
      if (gx < 0 || gz < 0 || gx >= width || gz >= height) {
        return {
          hit: true,
          tile: TILE.WALL,
          gx,
          gz,
          t,
          point: { x: origin.x + dx * t, y: origin.y + dy * t, z: origin.z + dz * t },
          normal,
          outOfBounds: true,
        };
      }

      const tile = grid[gz][gx];
      const props = TILE_PROPERTIES[tile] ?? TILE_PROPERTIES[TILE.FLOOR];
      const hy = origin.y + dy * t;

      // Skip starting cell for self-origin wall/low-wall edge cases only when t === 0
      if (step > 0) {
        if (mode === 'los') {
          if (tile === TILE.SILL) {
            if (hy < props.height) {
              return { hit: true, tile, gx, gz, t, point: { x: origin.x + dx * t, y: hy, z: origin.z + dz * t }, normal };
            }
          } else if (allowBreakableSightline && tile === TILE.WINDOW) {
            // P5a: AI may shoot through intact TILE.WINDOW without changing default checkLineOfSight guardrail
          } else if (props.blocksLos) {
            return { hit: true, tile, gx, gz, t, point: { x: origin.x + dx * t, y: hy, z: origin.z + dz * t }, normal };
          }
        } else {
          // Projectile mode
          if (tile === TILE.COLUMN_SPAWN) {
            const pHit = intersectRayCylinder(
              origin,
              { x: dx, y: dy, z: dz },
              { x: gx + 0.5, y: 0, z: gz + 0.5, radius: props.directHitRadius ?? 0.4 },
              planeLimit,
            );
            if (pHit) {
              return { hit: true, tile, gx, gz, t: pHit.t, point: pHit.point, normal: pHit.normal };
            }
          } else if (tile === TILE.LOW_WALL) {
            if (origin.y < 2.5 && hy <= props.height + 0.1) {
              return { hit: true, tile, gx, gz, t, point: { x: origin.x + dx * t, y: hy, z: origin.z + dz * t }, normal };
            }
          } else if (tile === TILE.CRATE) {
            if (hy <= props.height + 0.08) {
              return { hit: true, tile, gx, gz, t, point: { x: origin.x + dx * t, y: hy, z: origin.z + dz * t }, normal };
            }
          } else if (props.blocksProjectile) {
            const tileHeight = props.height ?? 3.0;
            if (hy <= tileHeight + 0.05) {
              return { hit: true, tile, gx, gz, t, point: { x: origin.x + dx * t, y: hy, z: origin.z + dz * t }, normal };
            }
          }
        }
      }

      if (tMaxX < tMaxZ) {
        if (tMaxX > planeLimit) break;
        t = tMaxX;
        tMaxX += tDeltaX;
        gx += stepX;
        normal = { x: -stepX, y: 0, z: 0 };
      } else {
        if (tMaxZ > planeLimit) break;
        t = tMaxZ;
        tMaxZ += tDeltaZ;
        gz += stepZ;
        normal = { x: 0, y: 0, z: -stepZ };
      }
    }

    if (planeNormal && planeLimit < maxDist) {
      const hitPt = { x: origin.x + dx * planeLimit, y: origin.y + dy * planeLimit, z: origin.z + dz * planeLimit };
      return {
        hit: true,
        tile: planeIsCeiling ? TILE.CEILING : TILE.FLOOR,
        gx: Math.floor(hitPt.x),
        gz: Math.floor(hitPt.z),
        t: planeLimit,
        point: hitPt,
        normal: planeNormal,
        isPlane: !planeIsCeiling,
        isCeiling: planeIsCeiling,
      };
    }

    return {
      hit: false,
      t: maxDist,
      point: { x: origin.x + dx * maxDist, y: origin.y + dy * maxDist, z: origin.z + dz * maxDist },
    };
  }

  function checkLineOfSight(from, to, opts = {}) {
    const dx = to.x - from.x;
    const dy = (to.y ?? 1.4) - (from.y ?? 1.4);
    const dz = to.z - from.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.05) return true;
    const origin = { x: from.x, y: from.y ?? 1.4, z: from.z };
    const dir = { x: dx / dist, y: dy / dist, z: dz / dist };

    // P5a: Active smoke clouds block AI/sensor LOS (unless point-blank)
    if (SMOKE_CONFIG.blocksAiLos && Array.isArray(opts.smokeClouds) && opts.smokeClouds.length > 0 && dist > SMOKE_CONFIG.pointBlankSightM) {
      for (const sm of opts.smokeClouds) {
        if (!sm || (sm.remainingSec ?? 0) <= 0) continue;
        if (intersectSegmentCircle2D(from.x, from.z, to.x, to.z, sm.x, sm.z, sm.radius ?? SMOKE_CONFIG.radius)) {
          return false;
        }
      }
    }

    // Optional Dome Shield LOS/blocking check (0 mesh raycasts)
    if (Array.isArray(opts.domes)) {
      for (const d of opts.domes) {
        if (d?.active === false) continue;
        if (intersectRaySphere(origin, dir, { x: d.x, y: d.y ?? 0, z: d.z }, d.radius ?? DOME_SHIELD_CONFIG.radius, dist)) {
          if (opts.domeBlocksLos) return false;
        }
      }
    }

    const res = castVoxelDDA(origin, dir, dist - 0.1, {
      mode: 'los',
      grid: opts.grid ?? arena?.grid,
      ignoreFloorCeiling: true,
      allowBreakableSightline: Boolean(opts.allowBreakableSightline),
    });
    return !res.hit;
  }

  function computeRicochetPath(origin, dir, maxRange = 32, maxBounces = 3, grid = arena?.grid) {
    const points = [{ x: origin.x, y: origin.y, z: origin.z }];
    let curOrigin = { ...origin };
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    let curDir = { x: dir.x / len, y: dir.y / len, z: dir.z / len };
    let remaining = maxRange;
    const segments = [];

    for (let bounce = 0; bounce <= maxBounces && remaining > 0.1; bounce += 1) {
      const hit = castVoxelDDA(curOrigin, curDir, remaining, { mode: 'projectile', grid });
      segments.push({ from: { ...curOrigin }, to: { ...hit.point }, hit, bounce });
      points.push({ ...hit.point });
      if (!hit.hit) break;
      const canReflect = hit.isPlane || Boolean(TILE_PROPERTIES[hit.tile]?.reflectsRicochet);
      if (!canReflect || bounce >= maxBounces) break;

      remaining -= hit.t;
      const dot = curDir.x * hit.normal.x + curDir.y * hit.normal.y + curDir.z * hit.normal.z;
      curDir = {
        x: curDir.x - 2 * dot * hit.normal.x,
        y: curDir.y - 2 * dot * hit.normal.y,
        z: curDir.z - 2 * dot * hit.normal.z,
      };
      curOrigin = {
        x: hit.point.x + hit.normal.x * 0.03,
        y: hit.point.y + hit.normal.y * 0.03,
        z: hit.point.z + hit.normal.z * 0.03,
      };
    }

    return { points, segments };
  }

  function checkAegisDeflection(bot, rayDir) {
    if (bot.chassisId !== 'aegis' || bot.aegisShieldActive === false) return false;
    if (bot.aegisShieldBroken === true || (Number.isFinite(bot.aegisShieldHp) && bot.aegisShieldHp <= 0)) return false;
    const fwdX = -Math.sin(bot.yaw ?? 0);
    const fwdZ = -Math.cos(bot.yaw ?? 0);
    const rx = -rayDir.x;
    const rz = -rayDir.z;
    const rLen = Math.hypot(rx, rz);
    if (rLen < 1e-6) return false;
    const dot = (rx * fwdX + rz * fwdZ) / rLen;
    return dot >= AEGIS_CONE_COS;
  }

  function applyDamageToBot(target, rawDmg, shooter, hitPoint, weaponId, isRicochet = false, onDeath = null) {
    if (!target || target.hp <= 0) return { hit: false, killed: false, damage: 0 };
    if (target.godMode) return { hit: true, killed: false, damage: 0, godBlocked: true };

    if ((target.shieldHits ?? 0) > 0) {
      target.shieldHits -= 1;
      target.hitFlashTimer = 0.25;
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'shield_hit' });
      activeBus?.emit(CORE_EVENTS.COMBAT_HIT, {
        targetId: target.id,
        shooterId: shooter?.id ?? null,
        damage: 0,
        shieldAbsorbed: true,
        weaponId,
      });
      return { hit: true, killed: false, damage: 0, shieldAbsorbed: true };
    }

    const dmg = Math.max(1, Math.round(rawDmg));
    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlashTimer = 0.52;
    target.lastHitAt = target.simTime ?? 0;
    target.lastAttackerId = shooter?.id ?? null;
    target.lastAttackerPos = shooter ? { x: shooter.x, y: (shooter.y ?? 0) + 1.4, z: shooter.z } : hitPoint;

    const wKey = String(weaponId || '').toUpperCase();
    const isExplosiveWpn = wKey === 'MORTAR'
      || wKey === 'HEAVY_MORTAR'
      || wKey === 'TANK_CANNON'
      || wKey === 'ROCKET_LAUNCHER'
      || wKey === 'MINE_C4'
      || wKey === 'OVERLOAD';
    if (shooter) {
      shooter.damageDealt = (shooter.damageDealt ?? 0) + dmg;
      if (isExplosiveWpn) {
        shooter.explosiveDamage = (shooter.explosiveDamage ?? 0) + dmg;
      }
    }
    target.damageTaken = (target.damageTaken ?? 0) + dmg;

    stats.damageDealt += dmg;
    if (isRicochet) stats.ricochetHits += 1;

    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'bot_hit' });
    activeBus?.emit(CORE_EVENTS.COMBAT_HIT, {
      targetId: target.id,
      shooterId: shooter?.id ?? null,
      damage: dmg,
      weaponId,
      isRicochet,
      point: hitPoint,
    });

    const HEAVY_EXPLOSION_CHASSIS = new Set(['siege_tank', 'light_apc', 'heavy_mortar_walker', 'awacs_rover', 'juggernaut']);
    let killed = false;
    if (target.hp === 0) {
      killed = true;
      stats.kills += 1;
      if (shooter) {
        shooter.kills = (shooter.kills ?? 0) + 1;
        if (target.chassisId === 'mole_sapper') {
          shooter.moleKills = (shooter.moleKills ?? 0) + 1;
        }
      }
      target._lastHitPoint = hitPoint ? { ...hitPoint } : null;
      if (!HEAVY_EXPLOSION_CHASSIS.has(target.chassisId)) {
        activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'bot_destroy' });
      }
      const isOverkill = isExplosiveWpn || dmg >= Math.max(80, (target.maxHp ?? 100) * 0.75);
      activeBus?.emit(CORE_EVENTS.COMBAT_KILL, {
        targetId: target.id,
        targetName: target.name ?? target.chassisId ?? target.id,
        targetChassis: target.chassisId ?? null,
        targetTeam: target.team ?? null,
        shooterId: shooter?.id ?? null,
        shooterName: shooter?.name ?? shooter?.chassisId ?? shooter?.id ?? 'ARENA',
        shooterChassis: shooter?.chassisId ?? null,
        shooterTeam: shooter?.team ?? null,
        weaponId,
        damage: dmg,
        maxHp: target.maxHp ?? dmg,
        isHeadshot: false,
        isOverkill,
      });
      onDeath?.(target, shooter);
    }
    return { hit: true, killed, damage: dmg };
  }

  function mutateTile(gx, gz, nextTile, onTileChanged = null) {
    if (!arena?.grid) return;
    arena.grid[gz][gx] = nextTile;
    tileHpMap.delete(tileKey(gx, gz));
    worldRenderer?.updateTile?.(gx, gz, nextTile);
    (onTileChanged ?? defaultOnTileChanged)?.(gx, gz, nextTile);
  }

  function resolveTileHit(hit, weaponDef, shooter, onTileChanged = null, opts = {}) {
    if (!hit?.hit || hit.outOfBounds || !arena?.grid) return null;
    if (hit.isPlane) {
      if (!opts.skipDecal && hit.point) {
        const wId = String(weaponDef?.id || '').toUpperCase();
        const baseScale = wId === 'RAILGUN'
          ? 1.5
          : (wId.includes('ROCKET') || wId.includes('MORTAR'))
            ? 1.65
            : wId === 'SNIPER'
              ? 1.15
              : wId === 'SHOTGUN'
                ? 0.72
                : 0.95;
        const decalScale = baseScale * (0.88 + activeRng.next() * 0.24);
        const floorPayload = {
          x: hit.point.x,
          y: 0.018,
          z: hit.point.z,
          nx: 0,
          ny: 1,
          nz: 0,
          color: weaponDef?.bounces > 0 ? '#78f2ff' : (wId === 'RAILGUN' ? '#ffcc88' : '#ffffff'),
          scale: decalScale,
        };
        const clampedFloor = worldRenderer?.clampWallDecal?.(floorPayload);
        worldRenderer?.spawnDecal?.(clampedFloor ? { ...floorPayload, ...clampedFloor } : floorPayload);
      }
      return { floorHit: true };
    }
    const { gx, gz, tile } = hit;
    const key = tileKey(gx, gz);

    if (hit.isCeiling || tile === TILE.CEILING) {
      if (!opts.skipDecal) {
        const decalScale = 0.95 * (0.88 + activeRng.next() * 0.24);
        if (worldRenderer?.spawnCeilingDecal) {
          worldRenderer.spawnCeilingDecal({
            x: hit.point.x,
            z: hit.point.z,
            y: 2.98,
            color: weaponDef.bounces > 0 ? '#78f2ff' : '#ffffff',
            scale: decalScale,
          });
        } else {
          worldRenderer?.spawnDecal?.({
            x: hit.point.x,
            y: 2.98,
            z: hit.point.z,
            nx: 0,
            ny: -1,
            nz: 0,
            color: weaponDef.bounces > 0 ? '#78f2ff' : '#ffffff',
            scale: decalScale,
          });
        }
      }
      return { ceilingHit: true };
    }

    if (tile === TILE.WINDOW) {
      mutateTile(gx, gz, TILE.SILL, onTileChanged);
      const shards = worldRenderer?.spawnWindowShatter?.(gx, gz) ?? 20;
      stats.windowsShattered += 1;
      if (shooter) shooter.destructiblesBroken = (shooter.destructiblesBroken ?? 0) + 1;
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'window_break', x: gx + 0.5, z: gz + 0.5 });
      return { shattered: true, shards, newTile: TILE.SILL };
    }

    if (tile === TILE.LOW_WALL && weaponDef.specialEffects?.includes('destroysLowWall')) {
      mutateTile(gx, gz, TILE.FLOOR, onTileChanged);
      if (shooter) shooter.destructiblesBroken = (shooter.destructiblesBroken ?? 0) + 1;
      worldRenderer?.spawnDebrisBurst?.({ x: gx + 0.5, y: 0.6, z: gz + 0.5, count: 12, color: '#788496', speed: 4.0 });
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'breach_blast', x: gx + 0.5, z: gz + 0.5 });
      return { destroyedLowWall: true, newTile: TILE.FLOOR };
    }

    if (tile === TILE.CRATE) {
      const breaksInstantly = weaponDef.specialEffects?.includes('breaksCrate');
      const curHp = tileHpMap.has(key) ? tileHpMap.get(key) : TILE_PROPERTIES[TILE.CRATE].hp;
      const nextHp = breaksInstantly ? 0 : curHp - weaponDef.damage;
      if (nextHp <= 0) {
        mutateTile(gx, gz, TILE.FLOOR, onTileChanged);
        stats.cratesBroken += 1;
        if (shooter) shooter.destructiblesBroken = (shooter.destructiblesBroken ?? 0) + 1;
        itemsSystem?.spawnCrateLoot?.(gx + 0.5, gz + 0.5, shooter);
        worldRenderer?.spawnDebrisBurst?.({ x: gx + 0.5, y: 0.6, z: gz + 0.5, count: 10, color: '#9c723e', speed: 3.8 });
        activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'crate_break', x: gx + 0.5, z: gz + 0.5 });
        return { brokenCrate: true, newTile: TILE.FLOOR };
      }
      tileHpMap.set(key, nextHp);
      return { damagedCrate: true, hp: nextHp };
    }

    if (tile === TILE.COLUMN_SPAWN) {
      const curHp = tileHpMap.has(key) ? tileHpMap.get(key) : TILE_PROPERTIES[TILE.COLUMN_SPAWN].hp;
      const nextHp = curHp - weaponDef.damage;
      if (nextHp <= 0) {
        mutateTile(gx, gz, TILE.RESUPPLY, onTileChanged);
        stats.columnsConverted += 1;
        if (shooter) shooter.destructiblesBroken = (shooter.destructiblesBroken ?? 0) + 1;
        worldRenderer?.spawnDebrisBurst?.({ x: gx + 0.5, y: 1.2, z: gz + 0.5, count: 14, color: '#00d8ff', speed: 4.5 });
        activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'resupply' });
        return { convertedColumn: true, newTile: TILE.RESUPPLY };
      }
      tileHpMap.set(key, nextHp);
      return { damagedColumn: true, hp: nextHp };
    }

    if (tile === TILE.BREACH_WALL) {
      const canBreach =
        weaponDef.id === 'ROCKET_LAUNCHER' ||
        weaponDef.id === 'TANK_CANNON' ||
        weaponDef.specialEffects?.includes('breachesWall');
      if (canBreach) {
        mutateTile(gx, gz, TILE.FLOOR, onTileChanged);
        worldRenderer?.spawnDebrisBurst?.({ x: gx + 0.5, y: 1.2, z: gz + 0.5, count: 18, color: '#707880', speed: 5.0 });
        activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'breach_blast' });
        return { breachedWall: true, newTile: TILE.FLOOR };
      }
      return { immuneBreachWall: true };
    }

    if (tile === TILE.JAMMER) {
      const curHp = tileHpMap.has(key) ? tileHpMap.get(key) : 120;
      const nextHp = curHp - weaponDef.damage;
      if (nextHp <= 0) {
        mutateTile(gx, gz, TILE.FLOOR, onTileChanged);
        worldRenderer?.spawnDebrisBurst?.({ x: gx + 0.5, y: 1.0, z: gz + 0.5, count: 12, color: '#29b6f6', speed: 4.0 });
        activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'breach_blast' });
        return { destroyedJammer: true, newTile: TILE.FLOOR };
      }
      tileHpMap.set(key, nextHp);
      return { damagedJammer: true, hp: nextHp };
    }

    if (opts.skipDecal) return null;

    // Bullet hole decal on wall/solid surface (with edge clamp)
    const wId = String(weaponDef.id || '').toUpperCase();
    const baseScale = wId === 'RAILGUN'
      ? 1.5
      : (wId.includes('ROCKET') || wId.includes('MORTAR'))
        ? 1.65
        : wId === 'SNIPER'
          ? 1.15
          : wId === 'SHOTGUN'
            ? 0.72
            : 0.95;
    const decalScale = baseScale * (0.88 + activeRng.next() * 0.24);
    const decalPayload = {
      x: hit.point.x,
      y: hit.point.y,
      z: hit.point.z,
      nx: hit.normal.x,
      ny: hit.normal.y,
      nz: hit.normal.z,
      color: weaponDef.bounces > 0 ? '#78f2ff' : (wId === 'RAILGUN' ? '#ffcc88' : '#ffffff'),
      scale: decalScale,
    };
    const clamped = worldRenderer?.clampWallDecal?.(decalPayload);
    worldRenderer?.spawnDecal?.(clamped ? { ...decalPayload, ...clamped } : decalPayload);
    return null;
  }

  function resolveActiveWeaponDef(bot, opts = {}) {
    let baseId = bot.activeWeaponId ?? getChassisAllowedWeapons(bot)[0] ?? 'PISTOL';
    if (!bot._customLoadout && !isWeaponAllowedForBot(bot, baseId, opts)) {
      const allowed = getChassisAllowedWeapons(bot);
      baseId = allowed[0] ?? 'PISTOL';
      bot.activeWeaponId = baseId;
      if (!bot.weaponStates) bot.weaponStates = {};
      if (!bot.weaponStates[baseId]) bot.weaponStates[baseId] = createWeaponState(baseId);
    }
    const wState = bot.weaponStates?.[baseId];
    const baseDef = getWeapon(baseId);
    if (baseDef && wState && !baseDef.infiniteAmmo && Number.isFinite(baseDef.magSize)) {
      if ((wState.mag ?? 0) <= 0 && (wState.reserve ?? 0) <= 0 && !bot.infAmmo) {
        bot.usingEmergencyPistol = true;
        return { def: getWeapon('EMERGENCY_PISTOL'), state: null, isFallback: true };
      }
    }
    bot.usingEmergencyPistol = false;
    return { def: baseDef ?? getWeapon('PISTOL'), state: wState, isFallback: false };
  }

  function startReload(bot) {
    if (!bot?.activeWeaponId) return false;
    const { def, state, isFallback } = resolveActiveWeaponDef(bot);
    const reloadSec = def?.reloadSec ?? 0;
    if (isFallback || !state || def?.infiniteAmmo || !Number.isFinite(def.magSize) || reloadSec <= 0) return false;
    if (state.reloadTimer > 0 || state.mag >= def.magSize || state.reserve <= 0) return false;
    state.reloadTimer = reloadSec;
    if (bot.isPlayerControlled) {
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'weapon_reload_start' });
    }
    return true;
  }

  function maybeAutoReload(bot) {
    if (!bot || bot.hp <= 0 || bot.infAmmo || !bot.activeWeaponId) return false;
    const { def, state, isFallback } = resolveActiveWeaponDef(bot);
    if (isFallback || !state || !def || def.infiniteAmmo || !Number.isFinite(def.magSize) || (def.reloadSec ?? 0) <= 0) {
      return false;
    }
    if (state.mag <= 0 && state.reserve > 0 && state.reloadTimer <= 0 && (state.burstRemaining ?? 0) <= 0) {
      return startReload(bot);
    }
    return false;
  }

  function fireRayShot(shooter, origin, baseDir, weaponDef, {
    bots = [],
    domes = [],
    onDeath = null,
    onTileChanged = null,
    onBotDamaged = null,
    spreadOverride = null,
    damageMult = 1.0,
    ignoreBounceSelf = false,
    visualOrigin = null,
  } = {}) {
    const baseMaxRange = weaponDef.maxRange ?? (weaponDef.optimalRange * 1.4);
    const spread = spreadOverride !== null ? spreadOverride : weaponDef.spread;
    const jx = (activeRng.next() - 0.5) * spread;
    const jy = (activeRng.next() - 0.5) * spread * 0.65;
    const jz = (activeRng.next() - 0.5) * spread;
    const rawLen = Math.hypot(baseDir.x + jx, baseDir.y + jy, baseDir.z + jz) || 1;
    let curDir = {
      x: (baseDir.x + jx) / rawLen,
      y: (baseDir.y + jy) / rawLen,
      z: (baseDir.z + jz) / rawLen,
    };
    let curOrigin = { ...origin };
    let remaining = baseMaxRange;
    let totalDistTraveled = 0;
    let curDamage = weaponDef.damage * damageMult;
    const baseBounces = weaponDef.bounces ?? 0;
    const maxBounces = baseBounces > 0 ? baseBounces : (weaponDef.id !== 'CLUB' && !weaponDef.indirectArc ? 1 : 0);
    const hitResults = [];
    const piercedIds = new Set();

    if (weaponDef.id === 'FLAMETHROWER') {
      const flameOrigin = visualOrigin ?? origin;
      worldRenderer?.spawnFlamethrowerCone?.(flameOrigin, baseDir, weaponDef.optimalRange ?? 8);
      environmentSystem.thawIceAt?.(flameOrigin.x + baseDir.x * 3.5, flameOrigin.z + baseDir.z * 3.5, 2.5);
    }

    for (let bounce = 0; bounce <= maxBounces && remaining > 0.1; bounce += 1) {
      // LASER: maxRange applies per segment; all others: total remaining range
      const segRange = baseBounces > 0 ? baseMaxRange : remaining;
      // 1. Voxel-DDA against world grid
      const worldHit = castVoxelDDA(curOrigin, curDir, segRange, { mode: 'projectile' });
      let segmentLimit = worldHit.hit ? worldHit.t : segRange;
      let domeHit = null;
      let domeBlockedStop = false;

      // 2. Analytical DOME_SHIELD ray-sphere cut (0 mesh raycasts)
      const domePen = weaponDef.shieldPenetration?.dome ?? weaponDef.domePenetration;
      const weatherNowForDome = environmentSystem.getWeather?.();
      for (let dIdx = 0; dIdx < domes.length; dIdx += 1) {
        const dome = domes[dIdx];
        if (!dome || dome.active === false) continue;
        if (Number.isFinite(dome.remainingSec) && dome.remainingSec <= 0) continue;
        if (Number.isFinite(dome.hp) && dome.hp <= 0) continue;
        if (Number.isFinite(dome.coreHp) && dome.coreHp <= 0) continue;
        const domeR = dome.radius ?? DOME_SHIELD_CONFIG.radius;
        const shooterInsideDome = Math.hypot(origin.x - dome.x, origin.z - dome.z) < domeR;
        const isAlliedDome = Boolean(shooter?.team && dome.team && shooter.team === dome.team);

        // P5a: One-way energy dome — allies inside may fire freely outward
        if (DOME_SHIELD_CONFIG.oneWayAlliedOut && isAlliedDome && shooterInsideDome) {
          continue;
        }

        // P5a: Enemy inside dome can hit the central generator core (50 HP)
        if (shooterInsideDome && !isAlliedDome) {
          const coreHit = intersectRaySphere(
            curOrigin,
            curDir,
            { x: dome.x, y: 0.35, z: dome.z },
            DOME_SHIELD_CONFIG.coreRadius,
            segmentLimit,
          );
          if (coreHit) {
            dome.coreHp = Math.max(0, (dome.coreHp ?? DOME_SHIELD_CONFIG.coreHp) - Math.max(1, Math.round(curDamage)));
            worldRenderer?.spawnDebrisBurst?.({ x: coreHit.point.x, y: coreHit.point.y, z: coreHit.point.z, count: 10, color: '#ffb300', speed: 4.0, size: 0.8 });
            activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'shield_hit', x: coreHit.point.x, z: coreHit.point.z });
            if (dome.coreHp <= 0) dome.active = false;
            segmentLimit = coreHit.t;
            domeHit = { dome, coreHit: true, ...coreHit };
            domeBlockedStop = true;
            break;
          }
          continue;
        }

        const hitDome = intersectRaySphere(curOrigin, curDir, { x: dome.x, y: dome.y ?? 0, z: dome.z }, domeR, segmentLimit);
        if (!hitDome) continue;
        const isRainDisturbed = Boolean(dome.rainDisturbed || weatherNowForDome === 'RAIN_HEAVY' || weatherNowForDome === 'ION_STORM');
        const drainMult = (isRainDisturbed ? DOME_SHIELD_CONFIG.rainEnergyDrainMult : 1.0)
          * (weaponDef.id === 'EMP' ? DOME_SHIELD_CONFIG.empDamageMult : 1.0);
        worldRenderer?.triggerDomeImpact?.(dome.id, hitDome.point);
        if (weaponDef.piercing && typeof domePen === 'number') {
          // RAILGUN penetrates dome with configured shieldPenetration.dome (0.5)
          curDamage *= domePen;
          if (Number.isFinite(dome.hp)) {
            dome.hp = Math.max(0, dome.hp - Math.max(1, Math.round(weaponDef.damage * drainMult * 0.5)));
            if (dome.hp <= 0) dome.active = false;
          }
          stats.domePenetrations += 1;
          worldRenderer?.spawnDebrisBurst?.({ x: hitDome.point.x, y: hitDome.point.y, z: hitDome.point.z, count: 6, color: '#00e5ff', speed: 3.0, size: 0.7 });
        } else {
          if (Number.isFinite(dome.hp)) {
            dome.hp = Math.max(0, dome.hp - Math.max(1, Math.round(curDamage * drainMult)));
            if (dome.hp <= 0) dome.active = false;
          }
          activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'shield_hit', x: hitDome.point.x, z: hitDome.point.z });
          segmentLimit = hitDome.t;
          domeHit = { dome, ...hitDome };
          domeBlockedStop = true;
          stats.domeBlocks += 1;
          break;
        }
      }

      // 3. Distance + Cone prefilter for candidate entities
      const halfConeCos = Math.cos(Math.min(0.6, Math.max(0.2, 0.35 + spread)));
      const eligible = bots.filter((b) => {
        if (!b || b.hp <= 0) return false;
        if (bounce === 0 && b.id === shooter.id && !ignoreBounceSelf) return false;
        if (piercedIds.has(b.id)) return false;
        return true;
      });
      const prefiltered = prefilterTargets(curOrigin, curDir, eligible, segmentLimit, halfConeCos);

      // 4. Ray-cylinder hits sorted by t
      const entityHits = [];
      for (const candidate of prefiltered) {
        const hitCyl = intersectRayCylinder(curOrigin, curDir, candidate, segmentLimit);
        if (hitCyl) entityHits.push({ bot: candidate, ...hitCyl });
      }
      entityHits.sort((a, b) => a.t - b.t);

      let stoppedOnEntity = false;
      let segmentEnd = worldHit.hit ? worldHit.point : {
        x: curOrigin.x + curDir.x * segmentLimit,
        y: curOrigin.y + curDir.y * segmentLimit,
        z: curOrigin.z + curDir.z * segmentLimit,
      };
      if (domeBlockedStop && domeHit) {
        segmentEnd = domeHit.point;
      }

      for (const eh of entityHits) {
        if (eh.t > segmentLimit) break;
        const hitDist = baseBounces > 0 ? eh.t : (totalDistTraveled + eh.t);
        const enforceRange = Boolean(shooter?.isPlayerControlled || WEAPON_RANGE_CONFIG.applyToBots);
        const falloffFactor = enforceRange ? computeFalloffFactor(weaponDef, hitDist) : 1.0;
        if (falloffFactor <= 0) {
          segmentEnd = eh.point;
          stoppedOnEntity = true;
          break;
        }
        let shotDamage = curDamage * falloffFactor;
        if (weaponDef.crit && hitDist >= weaponDef.crit.minRange) {
          shotDamage *= weaponDef.crit.multiplier;
        }
        // P5a: Cover protection mitigation behind LOW_WALL / SILL when crouching or inCover
        const ignoresCover = Boolean(
          weaponDef.piercing
          || weaponDef.indirectArc
          || weaponDef.id === 'CLUB'
          || weaponDef.id === 'FLAMETHROWER',
        );
        if (!ignoresCover && isTargetProtectedByCover(eh.bot, shooter, arena?.grid)) {
          shotDamage *= COVER_PROTECTION_CONFIG.lowWallDamageMult;
        }
        const weatherNow = environmentSystem.getWeather?.();
        const isRainingNow = weatherNow === 'RAIN_LIGHT' || weatherNow === 'RAIN_HEAVY';
        if (isRainingNow && typeof weaponDef.weatherMod?.rain?.direct === 'number') {
          shotDamage *= (1 + weaponDef.weatherMod.rain.direct);
        }

        const deflected = checkAegisDeflection(eh.bot, curDir);
        const aegisPen = weaponDef.shieldPenetration?.aegis ?? 0;
        if (deflected) {
          if (!Number.isFinite(eh.bot.aegisShieldMaxHp) || eh.bot.aegisShieldMaxHp <= 0) {
            eh.bot.aegisShieldMaxHp = AEGIS_SHIELD_CONFIG.maxHp;
          }
          if (!Number.isFinite(eh.bot.aegisShieldHp)) {
            eh.bot.aegisShieldHp = eh.bot.aegisShieldMaxHp;
          }
          eh.bot.aegisShieldLastHitAt = eh.bot.simTime ?? 0;
          const empMult = weaponDef.id === 'EMP' ? AEGIS_SHIELD_CONFIG.empDamageMult : 1.0;
          const shieldDmg = aegisPen <= 0
            ? Math.max(1, Math.round(shotDamage * empMult))
            : Math.max(1, Math.round(shotDamage * (1 - aegisPen) * empMult));
          eh.bot.aegisShieldHp = Math.max(0, eh.bot.aegisShieldHp - shieldDmg);

          if (eh.bot.aegisShieldHp <= 0) {
            eh.bot.aegisShieldHp = 0;
            eh.bot.aegisShieldBroken = true;
            eh.bot.aegisShieldActive = false;
            eh.bot.hitFlashTimer = Math.max(eh.bot.hitFlashTimer ?? 0, 0.10);
            worldRenderer?.spawnDebrisBurst?.({ x: eh.point.x, y: eh.point.y, z: eh.point.z, count: 16, color: '#00e5ff', speed: 6.0, size: 0.85 });
            activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'shield_hit', x: eh.point.x, z: eh.point.z });
            activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'window_break', x: eh.point.x, z: eh.point.z });
            activeBus?.emit(CORE_EVENTS.COMBAT_HIT, {
              targetId: eh.bot.id,
              shooterId: shooter?.id ?? null,
              damage: 0,
              shieldAbsorbed: true,
              shieldBroken: true,
              weaponId: weaponDef.id,
              point: eh.point,
            });
            if (aegisPen <= 0) {
              stats.aegisDeflections += 1;
              hitResults.push({
                type: 'aegis_break',
                botId: eh.bot.id,
                shieldHp: 0,
                shieldBroken: true,
                bounce,
                point: eh.point,
              });
              segmentEnd = eh.point;
              stoppedOnEntity = true;
              break;
            }
          } else if (aegisPen <= 0) {
            stats.aegisDeflections += 1;
            worldRenderer?.spawnDebrisBurst?.({ x: eh.point.x, y: eh.point.y, z: eh.point.z, count: 6, color: '#00e5ff', speed: 4.5, size: 0.65 });
            activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'aegis_deflect', x: eh.point.x, z: eh.point.z });
            hitResults.push({
              type: 'aegis_deflect',
              botId: eh.bot.id,
              shieldHp: eh.bot.aegisShieldHp,
              shieldBroken: false,
              bounce,
              point: eh.point,
            });
            segmentEnd = eh.point;
            stoppedOnEntity = true;
            break;
          }
          if (aegisPen > 0) {
            shotDamage *= aegisPen;
          }
        }

        const dmgRes = applyDamageToBot(
          eh.bot,
          shotDamage,
          shooter,
          eh.point,
          weaponDef.id,
          bounce >= 1,
          onDeath,
        );
        if (dmgRes.damage > 0) {
          onBotDamaged?.(
            eh.bot,
            dmgRes.damage,
            shooter ? { x: shooter.x, y: (shooter.y ?? 0) + 1.4, z: shooter.z } : eh.point,
            shooter,
          );
        }
        if (weaponDef.dot && eh.bot.hp > 0) {
          const rainDotMult = isRainingNow ? (weaponDef.weatherMod?.rain?.dot ?? 0) : 1;
          if (rainDotMult > 0) {
            eh.bot.burningTimer = weaponDef.dot.durationSec;
            eh.bot.burningDps = weaponDef.dot.dps * rainDotMult;
            eh.bot.burningTickSec = weaponDef.dot.tickSec;
            eh.bot.burningSourceId = shooter?.id ?? null;
          }
        }
        if (weaponDef.id === 'EMP' && weatherNow === 'RAIN_HEAVY') {
          const chainRadius = weaponDef.chain?.radius ?? weaponDef.chainLightningRadius ?? 3.0;
          const chainMax = weaponDef.chain?.maxTargets ?? weaponDef.chainLightningMaxTargets ?? 2;
          let chained = 0;
          for (const ob of bots) {
            if (!ob || ob.hp <= 0 || ob.id === eh.bot.id || ob.team === shooter?.team) continue;
            if (Math.hypot(ob.x - eh.bot.x, ob.z - eh.bot.z) <= chainRadius) {
              ob.stunTimer = Math.max(ob.stunTimer ?? 0, 1.5);
              ob.shieldHits = 0;
              worldRenderer?.spawnEmpChainArc?.(eh.bot, ob, '#00E5FF', 0.35);
              chained += 1;
              if (chained >= chainMax) break;
            }
          }
        }
        stats.shotsHit += 1;
        hitResults.push({
          type: 'bot',
          botId: eh.bot.id,
          selfHit: bounce >= 1 && eh.bot.id === shooter.id,
          bounce,
          ...dmgRes,
        });
        piercedIds.add(eh.bot.id);
        if (!weaponDef.piercing) {
          segmentEnd = eh.point;
          stoppedOnEntity = true;
          break;
        }
      }

      let tracerFrom = curOrigin;
      if (bounce === 0 && visualOrigin) {
        const fwdDot = (segmentEnd.x - visualOrigin.x) * curDir.x
          + (segmentEnd.y - visualOrigin.y) * curDir.y
          + (segmentEnd.z - visualOrigin.z) * curDir.z;
        if (fwdDot > 0.05) {
          tracerFrom = visualOrigin;
        }
      }
      worldRenderer?.spawnTracer?.(
        tracerFrom,
        segmentEnd,
        weaponDef.tracerColor ?? '#ffd600',
        weaponDef.id === 'RAILGUN' ? 0.22 : 0.08,
        weaponDef.id === 'RAILGUN' ? 0.9 : 0.45,
      );

      if (stoppedOnEntity || domeBlockedStop) break;
      if (!worldHit.hit) break;

      // 5. World tile effect (#15: normal walls get bullet hole decals without bounce;
      //    only TILE.CORE_WALL / reflectsBallistic reflects standard ballistic ammo 1x with skipDecal:true;
      //    weapons with baseBounces > 0 (LASER) keep their multi-bounce ricochet).
      const isBallisticReflectTile = Boolean(
        worldHit.tile === TILE.CORE_WALL || TILE_PROPERTIES[worldHit.tile]?.reflectsBallistic,
      );
      const canReflect = baseBounces > 0
        ? (worldHit.isPlane || Boolean(TILE_PROPERTIES[worldHit.tile]?.reflectsRicochet))
        : (isBallisticReflectTile && !worldHit.outOfBounds && bounce < maxBounces);
      const willBounce = bounce < maxBounces && canReflect;
      const skipDecalOnWallBounce = willBounce && baseBounces === 0 && isBallisticReflectTile;
      const tileEffect = resolveTileHit(worldHit, weaponDef, shooter, onTileChanged, { skipDecal: skipDecalOnWallBounce });
      hitResults.push({ type: 'tile', tile: worldHit.tile, gx: worldHit.gx, gz: worldHit.gz, bounce, ...tileEffect });

      // Ricochet reflection (LASER 3x, standard projectiles 1x ONLY on CORE_WALL / reflectsBallistic)
      if (willBounce && !tileEffect?.destroyedLowWall && !tileEffect?.shattered) {
        totalDistTraveled += worldHit.t;
        if (baseBounces === 0) remaining -= worldHit.t;
        const dot = curDir.x * worldHit.normal.x + curDir.y * worldHit.normal.y + curDir.z * worldHit.normal.z;
        curDir = {
          x: curDir.x - 2 * dot * worldHit.normal.x,
          y: curDir.y - 2 * dot * worldHit.normal.y,
          z: curDir.z - 2 * dot * worldHit.normal.z,
        };
        curOrigin = {
          x: worldHit.point.x + worldHit.normal.x * 0.03,
          y: worldHit.point.y + worldHit.normal.y * 0.03,
          z: worldHit.point.z + worldHit.normal.z * 0.03,
        };
        activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'ricochet' });
        activeBus?.emit(CORE_EVENTS.COMBAT_RICOCHET, { point: worldHit.point, bounce: bounce + 1, weaponId: weaponDef.id });
      } else {
        break;
      }
    }

    return hitResults;
  }

  function resolveMortarDeploy(shooter, weaponDef, opts = {}) {
    const isDeployed = Boolean(opts.deployed ?? shooter?.deployed ?? shooter?.stance === 'HALTEN');
    const baseMax = weaponDef?.maxRange ?? weaponDef?.optimalRange ?? 35;
    const baseSpeed = weaponDef?.projectile?.speed || 18;
    if (isDeployed && weaponDef?.deploy) {
      const maxRange = weaponDef.maxRangeDeploy ?? (baseMax * (weaponDef.deploy.rangeMultiplier ?? 1));
      const speed = baseSpeed * (weaponDef.deploy.speedMultiplier ?? 1);
      return { isDeployed: true, maxRange, speed };
    }
    if (isDeployed && weaponDef?.maxRangeDeploy) {
      return { isDeployed: true, maxRange: weaponDef.maxRangeDeploy, speed: baseSpeed };
    }
    return { isDeployed: false, maxRange: baseMax, speed: baseSpeed };
  }

  function computeMortarArc(origin, dir, weaponDef = getWeapon('MORTAR'), opts = {}) {
    const g = weaponDef?.projectile?.gravity ?? MORTAR_BALLISTICS_CONFIG.gravity;
    const activeArena = opts.arena ?? arena;
    const grid = opts.grid ?? activeArena?.grid;
    const splashRadius = weaponDef?.explosion?.radius ?? (weaponDef?.id === 'HEAVY_MORTAR' ? 4.0 : 3.0);
    const minRange = weaponDef?.minRange ?? 6.0;
    const minFlightSec = weaponDef?.minFlightSec ?? MORTAR_BALLISTICS_CONFIG.minFlightSecDefault;
    const { maxRange, speed } = resolveMortarDeploy(opts.shooter, weaponDef, opts);
    const clampToArena = opts.clampToArena !== false && Boolean(activeArena?.grid?.length);
    const snapSurfaceY = opts.snapSurfaceY !== false;

    let vx = 0;
    let vy = 0;
    let vz = 0;
    let estTime = minFlightSec;
    let horizDist = maxRange * 0.5;

    let hdx = dir?.x ?? 0;
    let hdz = dir?.z ?? 0;
    const rawHorizDir = Math.hypot(hdx, hdz);
    if (rawHorizDir < 0.02) {
      const fbYaw = opts.shooter?.yaw ?? 0;
      hdx = -Math.sin(fbYaw);
      hdz = -Math.cos(fbYaw);
    } else {
      hdx /= rawHorizDir;
      hdz /= rawHorizDir;
    }

    let targetPos = opts.targetPos ? { ...opts.targetPos } : null;
    let rawTargetDist = horizDist;
    if (targetPos) {
      rawTargetDist = Math.hypot(targetPos.x - origin.x, targetPos.z - origin.z);
      if (activeArena?.grid?.length && (opts.clampToArena === true || !isPointInsidePlayableArena(activeArena, targetPos.x, targetPos.z, 0.35))) {
        if (!isPointInsidePlayableArena(activeArena, targetPos.x, targetPos.z, 0.35)) {
          targetPos = clampMortarTargetToArena(origin, targetPos, activeArena, { inset: 0.45, snapSurfaceY });
        } else if (opts.clampToArena === true && snapSurfaceY) {
          targetPos = { ...targetPos, y: getMortarSurfaceY(activeArena, targetPos.x, targetPos.z) };
        }
      }
    } else {
      let desiredDist;
      if (Number.isFinite(opts.rangeMeters)) {
        desiredDist = Math.max(minRange, Math.min(maxRange, opts.rangeMeters));
      } else {
        const len = Math.hypot(dir?.x ?? 0, dir?.y ?? 0, dir?.z ?? 0) || 1;
        const ndy = (dir?.y ?? 0) / len;
        const pitchT = Math.max(0, Math.min(1, (ndy + 0.55) / 1.1));
        desiredDist = minRange + pitchT * Math.max(minRange, maxRange - minRange);
      }
      rawTargetDist = desiredDist;
      const rawTarget = {
        x: origin.x + hdx * desiredDist,
        y: 0,
        z: origin.z + hdz * desiredDist,
      };
      targetPos = clampToArena
        ? clampMortarTargetToArena(origin, rawTarget, activeArena, { inset: 0.45, snapSurfaceY: true })
        : rawTarget;
    }

    const dx = targetPos.x - origin.x;
    const dy = (targetPos.y ?? 0) - origin.y;
    const dz = targetPos.z - origin.z;
    const rawHoriz = Math.hypot(dx, dz);
    horizDist = Math.min(maxRange, rawHoriz);
    const scale = rawHoriz > 0.001 ? horizDist / rawHoriz : 0;
    const desiredApexH = Math.min(MORTAR_BALLISTICS_CONFIG.arcPeakClamp - 0.5, Math.max(6.5, horizDist * 0.32));
    const minApexTime = 2 * Math.sqrt((2 * desiredApexH) / Math.max(1, g));
    estTime = Math.max(minFlightSec, horizDist / Math.max(0.1, speed), minApexTime);
    vx = (dx * scale) / estTime;
    vz = (dz * scale) / estTime;
    vy = (dy + 0.5 * g * estTime * estTime) / estTime;

    const distFrac = Math.max(0, Math.min(1, horizDist / Math.max(1, maxRange)));
    const scatterRadius = Math.max(1.2, splashRadius * (0.55 + distFrac * 0.85));

    const steps = 32;
    const dtStep = Math.max(0.035, (estTime * 1.12) / steps);
    const points = [{ x: origin.x, y: origin.y, z: origin.z }];
    let impactPos = { x: origin.x, y: 0, z: origin.z };
    let flightTime = 0;
    let hitObstacle = false;

    for (let i = 1; i <= steps; i += 1) {
      const t = i * dtStep;
      const prev = points[points.length - 1];
      const px = origin.x + vx * t;
      const rawPy = origin.y + vy * t - 0.5 * g * t * t;
      const py = Math.min(origin.y + MORTAR_BALLISTICS_CONFIG.arcPeakClamp, rawPy);
      const pz = origin.z + vz * t;

      if (grid) {
        const gx = Math.floor(px);
        const gz = Math.floor(pz);
        const h = grid.length;
        const w = grid[0]?.length ?? 0;
        const outOfBounds = gz < 0 || gz >= h || gx < 0 || gx >= w
          || activeArena?.hexVoidMask?.[gz]?.[gx] === 1
          || (activeArena && !isPointInsidePlayableArena(activeArena, px, pz, 0.12));
        if (outOfBounds) {
          const clampedEdge = clampMortarTargetToArena(origin, { x: px, y: 0, z: pz }, activeArena, { inset: 0.45, snapSurfaceY: true });
          impactPos = { x: clampedEdge.x, y: clampedEdge.y, z: clampedEdge.z };
          points.push(impactPos);
          flightTime = t;
          hitObstacle = true;
          break;
        }
        const tile = grid[gz][gx];
        const hasCeil = activeArena?.ceilingMask?.[gz]?.[gx] === 1 || tile === TILE.CEILING;
        if (hasCeil && prev.y < CEILING_Y && py >= CEILING_Y) {
          const frac = (CEILING_Y - prev.y) / Math.max(1e-4, py - prev.y);
          impactPos = {
            x: prev.x + (px - prev.x) * frac,
            y: CEILING_Y,
            z: prev.z + (pz - prev.z) * frac,
          };
          points.push(impactPos);
          flightTime = (i - 1 + frac) * dtStep;
          hitObstacle = true;
          break;
        }
        if (hasCeil && prev.y >= CEILING_Y && py <= CEILING_Y) {
          const frac = (prev.y - CEILING_Y) / Math.max(1e-4, prev.y - py);
          impactPos = {
            x: prev.x + (px - prev.x) * frac,
            y: CEILING_Y,
            z: prev.z + (pz - prev.z) * frac,
          };
          points.push(impactPos);
          flightTime = (i - 1 + frac) * dtStep;
          if (!targetPos || Math.hypot(impactPos.x - targetPos.x, impactPos.z - targetPos.z) > splashRadius * 0.85) {
            hitObstacle = true;
          }
          break;
        }
        const props = TILE_PROPERTIES[tile];
        const tileH = props?.height ?? 3.0;
        if (props?.blocksProjectile && tile !== TILE.LOW_WALL && tile !== TILE.HIGH_WALL && py <= tileH) {
          if (prev.y >= tileH && py < prev.y) {
            const frac = (prev.y - tileH) / Math.max(1e-4, prev.y - py);
            impactPos = {
              x: prev.x + (px - prev.x) * frac,
              y: tileH,
              z: prev.z + (pz - prev.z) * frac,
            };
            flightTime = (i - 1 + frac) * dtStep;
          } else {
            impactPos = { x: px, y: Math.max(0, Math.min(tileH, py)), z: pz };
            flightTime = t;
          }
          points.push(impactPos);
          hitObstacle = true;
          break;
        }
      }

      if (py <= 0) {
        const frac = prev.y > 0 ? prev.y / Math.max(0.001, prev.y - py) : 1;
        let ix = prev.x + (px - prev.x) * frac;
        let iz = prev.z + (pz - prev.z) * frac;
        let iy = 0;
        if (activeArena?.grid?.length && !isPointInsidePlayableArena(activeArena, ix, iz, 0.2)) {
          const clampedG = clampMortarTargetToArena(origin, { x: ix, y: 0, z: iz }, activeArena, { inset: 0.45, snapSurfaceY: true });
          ix = clampedG.x;
          iz = clampedG.z;
          iy = clampedG.y;
        }
        impactPos = { x: ix, y: iy, z: iz };
        points.push(impactPos);
        flightTime = (i - 1 + frac) * dtStep;
        break;
      }

      points.push({ x: px, y: py, z: pz });
      impactPos = { x: px, y: py, z: pz };
      flightTime = t;
    }

    if (activeArena?.grid?.length && !hitObstacle) {
      const clampedEnd = clampMortarTargetToArena(origin, impactPos, activeArena, { inset: 0.45, snapSurfaceY: true });
      if (clampedEnd.clamped || impactPos.y > clampedEnd.y + 0.05) {
        impactPos = { x: clampedEnd.x, y: clampedEnd.y, z: clampedEnd.z };
        if (points.length > 0) points[points.length - 1] = { ...impactPos };
      }
    } else if (!activeArena?.grid?.length && !hitObstacle && impactPos.y > 0.05) {
      impactPos = { x: impactPos.x, y: 0, z: impactPos.z };
      if (points.length > 0) points[points.length - 1] = { ...impactPos };
    }

    const targetDistFromImpact = targetPos
      ? Math.hypot(impactPos.x - targetPos.x, impactPos.z - targetPos.z)
      : 0;
    const blockedByObstacle = Boolean(hitObstacle && (!targetPos || targetDistFromImpact > splashRadius * 0.85));
    const outOfRange = Boolean(targetPos && rawTargetDist > maxRange + 0.5);

    return {
      points,
      impactPos,
      flightTime: Math.max(minFlightSec, flightTime),
      splashRadius,
      scatterRadius,
      horizDist,
      vx,
      vy,
      vz,
      gravity: g,
      blockedByObstacle,
      outOfRange,
    };
  }

  function detonateMortarProjectile(proj, ctx = {}) {
    const impact = {
      x: proj.x,
      y: Math.max(0, proj.y),
      z: proj.z,
    };
    const radius = proj.splashRadius;
    const weaponDef = proj.weaponDef;
    const shooter = proj.shooter;
    const onDeath = ctx.onDeath ?? proj.onDeath;
    const onBotDamaged = ctx.onBotDamaged ?? proj.onBotDamaged;
    const onTileChanged = ctx.onTileChanged ?? proj.onTileChanged;

    environmentSystem.stampExplosionScorch?.(impact.x, impact.z, radius);

    worldRenderer?.spawnBotExplosion?.({
      x: impact.x,
      y: Math.max(0.2, impact.y),
      z: impact.z,
      color: proj.color ?? '#ff9100',
      radius: radius * 0.55,
    });
    worldRenderer?.spawnDebrisBurst?.({
      x: impact.x,
      y: Math.max(0.3, impact.y),
      z: impact.z,
      count: 12,
      color: proj.color ?? '#ff9100',
      speed: 4.8,
    });
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'breach_blast' });

    const hits = [];
    const bots = ctx.bots ?? proj.bots ?? [];
    const attackerPos = shooter ? { x: shooter.x, y: (shooter.y ?? 0) + 1.4, z: shooter.z } : impact;
    for (const target of bots) {
      if (!target || target.hp <= 0) continue;
      const d = Math.hypot(target.x - impact.x, (target.y ?? 0) - impact.y, target.z - impact.z);
      if (d <= radius) {
        const falloff = Math.max(0.35, 1 - 0.55 * (d / radius));
        const dmgRes = applyDamageToBot(
          target,
          proj.damage * falloff,
          shooter,
          impact,
          weaponDef.id,
          false,
          onDeath,
        );
        if (dmgRes.damage > 0) {
          proj.onBotDamaged?.(target, dmgRes.damage, attackerPos, shooter);
          if (ctx.onBotDamaged && ctx.onBotDamaged !== proj.onBotDamaged) {
            ctx.onBotDamaged(target, dmgRes.damage, attackerPos, shooter);
          }
        }
        stats.shotsHit += 1;
        hits.push({ type: 'bot', botId: target.id, splash: true, ...dmgRes });
      }
    }

    if (!hits.some((h) => h.type === 'bot')) {
      activeBus?.emit(CORE_EVENTS.COMBAT_MISS, {
        shooterId: shooter?.id ?? null,
        weaponId: weaponDef.id,
        point: impact,
        splash: true,
      });
    }

    if (proj.destroysLowWall && arena?.grid) {
      const gx = Math.floor(impact.x);
      const gz = Math.floor(impact.z);
      if (gz >= 0 && gz < arena.height && gx >= 0 && gx < arena.width) {
        const tile = arena.grid[gz][gx];
        if (tile === TILE.LOW_WALL || tile === TILE.CRATE || tile === TILE.WINDOW) {
          const tileEffect = resolveTileHit(
            { hit: true, tile, gx, gz, point: impact, normal: { x: 0, y: 1, z: 0 } },
            weaponDef,
            shooter,
            onTileChanged,
          );
          if (tileEffect) hits.push({ type: 'tile', tile, gx, gz, ...tileEffect });
        }
      }
    }

    return hits;
  }

  function updateProjectiles(dt, ctx = {}) {
    if (dt <= 0 || activeProjectiles.length === 0) return;
    for (let i = activeProjectiles.length - 1; i >= 0; i -= 1) {
      const p = activeProjectiles[i];
      p.prevX = p.x;
      p.prevY = p.y;
      p.prevZ = p.z;
      p.elapsed += dt;
      const t = Math.min(p.elapsed, p.flightTime);
      p.x = p.originX + (p.vx + p.windVx) * t;
      p.z = p.originZ + (p.vz + p.windVz) * t;
      const rawY = p.originY + p.vy * t - 0.5 * p.gravity * t * t;
      p.y = Math.max(0, Math.min(p.originY + MORTAR_BALLISTICS_CONFIG.arcPeakClamp, rawY));

      if (p.elapsed >= p.flightTime) {
        detonateMortarProjectile(p, ctx);
        activeProjectiles.splice(i, 1);
      }
    }
  }

  function fireMortarShot(shooter, origin, dir, weaponDef, ctx = {}) {
    const { isDeployed, speed } = resolveMortarDeploy(shooter, weaponDef, ctx);
    const activeArena = ctx.arena ?? arena;
    const clampToArena = Boolean(ctx.clampToArena ?? shooter?.isPlayerControlled);
    const aiLeadPos = (!shooter?.isPlayerControlled && weaponDef.leadTarget && shooter?.leadTargetPos)
      ? shooter.leadTargetPos
      : null;
    const chosenTarget = aiLeadPos ?? ctx.targetPos ?? null;

    const preArc = computeMortarArc(origin, dir, weaponDef, {
      shooter,
      arena: activeArena,
      deployed: isDeployed,
      targetPos: chosenTarget,
      rangeMeters: ctx.rangeMeters,
      clampToArena,
    });
    const scatterR = preArc.scatterRadius ?? 2.2;
    const angle = activeRng.next() * Math.PI * 2;
    const rOff = activeRng.next() * scatterR * 0.55;
    let targetPos = {
      x: preArc.impactPos.x + Math.cos(angle) * rOff,
      y: preArc.impactPos.y,
      z: preArc.impactPos.z + Math.sin(angle) * rOff,
    };
    if (activeArena?.grid?.length) {
      targetPos = clampMortarTargetToArena(origin, targetPos, activeArena, { inset: 0.45, snapSurfaceY: true });
    }

    const g = weaponDef?.projectile?.gravity ?? MORTAR_BALLISTICS_CONFIG.gravity;
    const minFlightSec = weaponDef?.minFlightSec ?? MORTAR_BALLISTICS_CONFIG.minFlightSecDefault;
    const dx = targetPos.x - origin.x;
    const dz = targetPos.z - origin.z;
    const horizDist = Math.hypot(dx, dz);
    const desiredApexH = Math.min(MORTAR_BALLISTICS_CONFIG.arcPeakClamp - 0.5, Math.max(6.5, horizDist * 0.32));
    const minApexTime = 2 * Math.sqrt((2 * desiredApexH) / Math.max(1, g));
    const flightTime = Math.max(minFlightSec, horizDist / Math.max(0.1, speed), minApexTime);

    const vx = dx / flightTime;
    const vz = dz / flightTime;
    const dy = (targetPos.y ?? 0) - origin.y;
    let vy = (dy + 0.5 * g * flightTime * flightTime) / flightTime;

    const windVec = ctx.windVec ?? environmentSystem.getWindVector?.() ?? { x: 0, z: 0 };
    const windDriftFactor = weaponDef?.windDriftFactor ?? MORTAR_BALLISTICS_CONFIG.windDriftDefault;
    let windVx = (windVec.x ?? 0) * windDriftFactor;
    let windVz = (windVec.z ?? 0) * windDriftFactor;

    let impactPos = {
      x: origin.x + (vx + windVx) * flightTime,
      y: Math.max(0, targetPos.y ?? 0),
      z: origin.z + (vz + windVz) * flightTime,
    };
    if (activeArena?.grid?.length && !isPointInsidePlayableArena(activeArena, impactPos.x, impactPos.z, 0.45)) {
      const clampedImpact = clampMortarTargetToArena(origin, impactPos, activeArena, { inset: 0.45, snapSurfaceY: true });
      impactPos = { x: clampedImpact.x, y: clampedImpact.y, z: clampedImpact.z };
      windVx = (impactPos.x - origin.x) / flightTime - vx;
      windVz = (impactPos.z - origin.z) / flightTime - vz;
      vy = ((impactPos.y - origin.y) + 0.5 * g * flightTime * flightTime) / flightTime;
    } else if (activeArena?.grid?.length) {
      impactPos.y = getMortarSurfaceY(activeArena, impactPos.x, impactPos.z);
      vy = ((impactPos.y - origin.y) + 0.5 * g * flightTime * flightTime) / flightTime;
    }

    const proj = {
      id: `mortar_${++projectileSeq}`,
      weaponId: weaponDef.id,
      weaponDef,
      shooter,
      shooterId: shooter?.id ?? null,
      team: shooter?.team ?? 'TEAM_BLUE',
      originX: origin.x,
      originY: origin.y,
      originZ: origin.z,
      x: origin.x,
      y: origin.y,
      z: origin.z,
      prevX: origin.x,
      prevY: origin.y,
      prevZ: origin.z,
      vx,
      vy,
      vz,
      gravity: g,
      windVx,
      windVz,
      elapsed: 0,
      flightTime,
      impactPos,
      splashRadius: weaponDef.explosion?.radius ?? preArc.splashRadius,
      destroysLowWall: Boolean(weaponDef.explosion?.destroysLowWall ?? true),
      damage: weaponDef.damage * (ctx.damageMult ?? 1.0),
      color: weaponDef.tracerColor ?? '#ff9100',
      visibleArc: Boolean(weaponDef.visibleArc),
      impactMarker: Boolean(weaponDef.impactMarker),
      impactWarnSec: weaponDef.impactWarnSec ?? MORTAR_BALLISTICS_CONFIG.impactWarnSec,
      bots: ctx.bots,
      onDeath: ctx.onDeath,
      onBotDamaged: ctx.onBotDamaged,
      onTileChanged: ctx.onTileChanged,
    };

    activeProjectiles.push(proj);
    worldRenderer?.setMortarProjectiles?.(activeProjectiles);

    return [];
  }

  function normalizeAngle(a) {
    let x = a;
    while (x > Math.PI) x -= Math.PI * 2;
    while (x < -Math.PI) x += Math.PI * 2;
    return x;
  }

  const AIM_LOCK_CHASSIS = new Set(['siege_tank', 'light_apc', 'mortar', 'heavy_mortar_walker']);
  const TURRET_AIM_CHASSIS = new Set(['siege_tank', 'light_apc', 'heavy_mortar_walker', 'awacs_rover']);

  function fireWeapon(shooter, origin, dir, ctx = {}) {
    if (!shooter || shooter.hp <= 0) return { fired: false, reason: 'dead' };
    if (ctx.enforceAimLock && AIM_LOCK_CHASSIS.has(shooter.chassisId) && dir) {
      const horizLen = Math.hypot(dir.x ?? 0, dir.z ?? 0);
      if (horizLen > 1e-4) {
        const aimYaw = Math.atan2(-(dir.x ?? 0), -(dir.z ?? 0));
        const lookYaw = TURRET_AIM_CHASSIS.has(shooter.chassisId)
          ? (shooter.turretYaw ?? shooter.yaw ?? 0)
          : (shooter.yaw ?? 0);
        const angleDiff = Math.abs(normalizeAngle(aimYaw - lookYaw));
        if (angleDiff >= 0.05) {
          return { fired: false, reason: 'aim_not_aligned', angleDiff };
        }
      }
    }
    const { def, state, isFallback } = resolveActiveWeaponDef(shooter);
    if (!def) return { fired: false, reason: 'no_weapon' };

    if (isFallback) {
      if ((shooter.emergencyCooldown ?? 0) > 0) return { fired: false, reason: 'cooldown' };
      shooter.emergencyCooldown = def.autoFallback?.cooldownSec ?? def.cooldownSec ?? PERF_CONFIG.lowAmmoPistolCd;
    } else if (state) {
      if (state.reloadTimer > 0) return { fired: false, reason: 'reloading' };
      if ((state.rechargeTimer ?? 0) > 0) return { fired: false, reason: 'recharging' };
      if (state.cooldown > 0) return { fired: false, reason: 'cooldown' };
      if ((def.spinUpSec ?? 0) > 0 && ctx.enforceSpinUp && (state.spinUpTimer ?? 0) < def.spinUpSec) {
        return { fired: false, reason: 'spinning_up' };
      }
      if (!def.infiniteAmmo && Number.isFinite(def.magSize) && !shooter.infAmmo) {
        if (state.mag <= 0) {
          if (state.reserve > 0) {
            startReload(shooter);
            return { fired: false, reason: 'auto_reload' };
          }
          shooter.usingEmergencyPistol = true;
          activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'empty_click' });
          return { fired: false, reason: 'empty_switched_fallback' };
        }
        state.mag = Math.max(0, state.mag - 1);
      }
      const burstCount = def.burst?.count ?? def.burstCount ?? 1;
      const burstInterval = def.burst?.intervalSec ?? 0.075;
      state.cooldown = (burstCount > 1 && def.burst?.cooldownSec != null)
        ? def.burst.cooldownSec
        : (1 / Math.max(0.1, def.fireRate));
      if (burstCount > 1) {
        state.burstRemaining = (!def.infiniteAmmo && Number.isFinite(def.magSize) && !shooter.infAmmo)
          ? Math.min(burstCount - 1, state.mag)
          : burstCount - 1;
        state.burstTimer = state.burstRemaining > 0 ? burstInterval : 0;
      }
      if ((def.rechargeSec ?? 0) > 0 && state.mag <= 0) {
        state.rechargeTimer = def.rechargeSec;
      }
      if (!def.infiniteAmmo && Number.isFinite(def.magSize) && !shooter.infAmmo && state.mag <= 0 && state.reserve > 0 && (state.burstRemaining ?? 0) <= 0 && (def.reloadSec ?? 0) > 0) {
        startReload(shooter);
      }
    }

    shooter.recoilOffset = def.id === 'RAILGUN' ? 0.18 : 0.09;
    shooter.firingVisualTimer = Math.max(shooter.firingVisualTimer ?? 0, 0.28);
    if (shooter.chassisId === 'ghost') {
      shooter.sniperHoldTimer = Math.max(shooter.sniperHoldTimer ?? 0, 0.35);
    }
    shooter.spreadBloom = Math.min(0.08, (shooter.spreadBloom ?? 0) + (def.spread ?? 0.02) * 0.45);
    stats.shotsFired += 1;

    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: def.audioKey ?? 'pistol' });
    activeBus?.emit(CORE_EVENTS.AUDIO_MUSIC_THREAT, { threat: 1.0 });
    activeBus?.emit(CORE_EVENTS.COMBAT_SHOT, { shooterId: shooter.id, weaponId: def.id, origin, dir });

    const spreadScale = (ctx.isAds ? 0.4 : 1.0) * (ctx.isCrouching ? 0.72 : 1.0);
    const effectiveSpread = (def.spread + (shooter.spreadBloom ?? 0)) * spreadScale;

    if (def.projectile?.type === 'arc' || def.indirectArc) {
      const hits = fireMortarShot(shooter, origin, dir, def, {
        ...ctx,
        spreadOverride: ctx.spreadOverride ?? effectiveSpread,
      });
      return { fired: true, weaponId: def.id, isFallback, hits };
    }

    const pellets = def.pellets ?? 1;
    const hits = [];

    for (let p = 0; p < pellets; p += 1) {
      const res = fireRayShot(shooter, origin, dir, def, {
        ...ctx,
        spreadOverride: ctx.spreadOverride ?? effectiveSpread,
      });
      hits.push(...res);
    }

    if (!hits.some((h) => h.type === 'bot' || h.type === 'aegis_deflect')) {
      activeBus?.emit(CORE_EVENTS.COMBAT_MISS, {
        shooterId: shooter.id,
        weaponId: def.id,
        origin,
        dir,
        outOfRange: Boolean(ctx.outOfRange),
      });
    }

    return { fired: true, weaponId: def.id, isFallback, hits };
  }

  function updateBotWeapons(bot, dt, ctx = {}) {
    if (!bot) return;
    if ((bot.emergencyCooldown ?? 0) > 0) bot.emergencyCooldown = Math.max(0, bot.emergencyCooldown - dt);
    if ((bot.recoilOffset ?? 0) > 0) bot.recoilOffset = Math.max(0, bot.recoilOffset - dt * 1.1);
    if ((bot.firingVisualTimer ?? 0) > 0) bot.firingVisualTimer = Math.max(0, bot.firingVisualTimer - dt);
    if ((bot.sniperHoldTimer ?? 0) > 0) bot.sniperHoldTimer = Math.max(0, bot.sniperHoldTimer - dt);
    if ((bot.spreadBloom ?? 0) > 0) bot.spreadBloom = Math.max(0, bot.spreadBloom - dt * 0.18);
    if ((bot.hitFlashTimer ?? 0) > 0) bot.hitFlashTimer = Math.max(0, bot.hitFlashTimer - dt);

    if (!bot.weaponStates) return;
    for (const [wId, st] of Object.entries(bot.weaponStates)) {
      const def = getWeapon(wId);
      if (st.cooldown > 0) st.cooldown = Math.max(0, st.cooldown - dt);
      if ((st.rechargeTimer ?? 0) > 0) st.rechargeTimer = Math.max(0, st.rechargeTimer - dt);
      if ((def?.spinUpSec ?? 0) > 0 && wId === bot.activeWeaponId) {
        if (bot.isSpinningUp || bot.isFiring) {
          st.spinUpTimer = Math.min(def.spinUpSec, (st.spinUpTimer ?? 0) + dt);
        } else if ((st.spinUpTimer ?? 0) > 0) {
          st.spinUpTimer = Math.max(0, st.spinUpTimer - dt);
        }
      }
      if (st.reloadTimer > 0) {
        st.reloadTimer = Math.max(0, st.reloadTimer - dt);
        if (st.reloadTimer === 0) {
          if (def && Number.isFinite(def.magSize)) {
            const need = def.magSize - st.mag;
            const take = Math.min(need, st.reserve);
            st.mag += take;
            st.reserve -= take;
          }
          if (bot.isPlayerControlled) {
            activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'weapon_reload_done' });
          }
        }
      }
      if (st.burstRemaining > 0 && wId === bot.activeWeaponId) {
        st.burstTimer -= dt;
        if (st.burstTimer <= 0) {
          st.burstRemaining -= 1;
          st.burstTimer = def?.burst?.intervalSec ?? 0.075;
          if (def && (bot.infAmmo || st.mag > 0)) {
            if (!bot.infAmmo) {
              st.mag = Math.max(0, st.mag - 1);
              if (st.mag <= 0) st.burstRemaining = 0;
            }
            const origin = ctx.getOrigin
              ? ctx.getOrigin(bot)
              : (worldRenderer?.getBotMuzzleOrigin?.(bot) ?? computeBotMuzzleOrigin(bot));
            const dir = aimDirFromYawPitch(bot.yaw ?? 0, bot.pitch ?? 0);
            stats.shotsFired += 1;
            activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: def.audioKey ?? 'burst_rifle' });
            fireRayShot(bot, origin, dir, def, ctx);
          } else {
            st.burstRemaining = 0;
          }
        }
      }
    }
    maybeAutoReload(bot);
  }

  function init(ctx = {}) {
    if (ctx.eventBus) activeBus = ctx.eventBus;
    if (ctx.arena) arena = ctx.arena;
    if (ctx.worldRenderer) worldRenderer = ctx.worldRenderer;
    if (ctx.itemsSystem) itemsSystem = ctx.itemsSystem;
    if (ctx.rng) activeRng = ctx.rng;
    defaultOnTileChanged = ctx.onTileChanged ?? null;
    tileHpMap.clear();
    activeProjectiles.length = 0;
    worldRenderer?.setMortarProjectiles?.(activeProjectiles);
    resetStats();
    return api;
  }

  function update(dt = 0, ctx = {}) {
    if (ctx.arena) arena = ctx.arena;
    const bots = ctx.bots ?? [];
    const weather = environmentSystem.getWeather?.();
    const isRaining = weather === 'RAIN_LIGHT' || weather === 'RAIN_HEAVY';
    for (let i = 0; i < bots.length; i += 1) {
      const bot = bots[i];
      updateBotWeapons(bot, dt, ctx);
      if (bot && bot.hp > 0 && (bot.burningTimer ?? 0) > 0) {
        if (isRaining) {
          bot.burningTimer = 0;
        } else {
          bot.burningTimer = Math.max(0, bot.burningTimer - dt);
          if (!bot.godMode) {
            const dps = bot.burningDps ?? 14;
            bot.hp = Math.max(0, bot.hp - dps * dt);
            if (bot.hp <= 0) {
              const src = bots.find((b) => b.id === bot.burningSourceId) ?? null;
              ctx.onDeath?.(bot, src);
            }
          }
        }
      }
    }
    updateProjectiles(dt, ctx);
    worldRenderer?.setMortarProjectiles?.(activeProjectiles);
  }

  function exportState() {
    return {
      stats: { ...stats },
      tileHpEntries: Array.from(tileHpMap.entries()),
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (saved.stats && typeof saved.stats === 'object') {
      stats = { ...stats, ...saved.stats };
    }
    tileHpMap = new Map(Array.isArray(saved.tileHpEntries) ? saved.tileHpEntries : []);
  }

  function dispose() {
    tileHpMap.clear();
    activeProjectiles.length = 0;
    worldRenderer?.setMortarProjectiles?.(activeProjectiles);
    resetStats();
    arena = null;
    worldRenderer = null;
    itemsSystem = null;
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    initBotWeapons,
    ensureBotWeapon,
    getChassisAllowedWeapons,
    isWeaponAllowedForBot,
    resolveActiveWeaponDef,
    startReload,
    prefilterTargets,
    castVoxelDDA,
    checkLineOfSight,
    computeRicochetPath,
    resolveMortarDeploy,
    computeMortarArc,
    isPointInsidePlayableArena,
    getMortarSurfaceY,
    clampMortarTargetToArena,
    checkAegisDeflection,
    intersectRaySphere,
    intersectRayCylinder,
    applyDamageToBot,
    fireRayShot,
    fireWeapon,
    clearProjectiles: () => {
      const count = activeProjectiles.length;
      activeProjectiles.length = 0;
      worldRenderer?.setMortarProjectiles?.(activeProjectiles);
      return count;
    },
    getActiveProjectiles: () => activeProjectiles.slice(),
    resetStats,
    getStats: () => ({ ...stats }),
    getPrefilterSavingsPct: () => {
      if (stats.prefilterTested === 0) return 0;
      return Math.round((stats.prefilterCulled / stats.prefilterTested) * 1000) / 10;
    },
    setArena: (nextArena) => {
      arena = nextArena;
      tileHpMap.clear();
      activeProjectiles.length = 0;
      worldRenderer?.setMortarProjectiles?.(activeProjectiles);
    },
    P1_BASIS_WEAPONS,
    P1_AVAILABLE_WEAPONS,
  };
  return api;
}

export const weaponsSystem = createWeaponsSystem();

export const init = (ctx) => weaponsSystem.init(ctx);
export const update = (dt, ctx) => weaponsSystem.update(dt, ctx);
export const exportState = () => weaponsSystem.exportState();
export const importState = (s) => weaponsSystem.importState(s);
export const dispose = () => weaponsSystem.dispose();

export default weaponsSystem;
