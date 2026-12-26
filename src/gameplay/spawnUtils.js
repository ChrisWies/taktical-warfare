/**
 * TACTICAL WARFARE (v1.4-final) — Collision-Free & BFS-Reachable Spawn Utilities
 * Guarantees bots (including wide vehicles like siege_tank r=1.35) never spawn inside
 * walls, outside hex rims, in unreachable pockets, or overlapping other living units.
 */

import { simRandom } from '../core/rng.js';
import { TILE_PROPERTIES } from '../world/arenaRegistry.js';
import { bfsReachable } from '../world/mazeGenerator.js';

export function computeReachableMask(arena) {
  if (!arena?.grid?.length || !arena.grid[0]?.length) return null;
  const sx = arena.startZone?.cx ?? Math.floor((arena.width ?? arena.grid[0].length) * 0.5);
  const sz = arena.startZone?.cz ?? Math.floor((arena.height ?? arena.grid.length) * 0.8);
  return bfsReachable(arena.grid, sx, sz);
}

export function isTileWalkableAndReachable(arena, reachable, gx, gz) {
  const w = arena?.width ?? arena?.grid?.[0]?.length ?? 0;
  const h = arena?.height ?? arena?.grid?.length ?? 0;
  if (!arena?.grid || gx < 1 || gz < 1 || gx >= w - 1 || gz >= h - 1) return false;
  if (arena.hexVoidMask?.[gz]?.[gx] === 1) return false;
  const tile = arena.grid[gz]?.[gx];
  if (!TILE_PROPERTIES[tile]?.walkable) return false;
  if (reachable && reachable[gz]?.[gx] !== 1) return false;
  return true;
}

export function isSpawnSpotClear(
  arena,
  reachable,
  x,
  z,
  radius = 0.5,
  occupied = [],
  { minSepPad = 1.15 } = {},
) {
  const w = arena?.width ?? arena?.grid?.[0]?.length ?? 0;
  const h = arena?.height ?? arena?.grid?.length ?? 0;
  if (!arena?.grid || w <= 2 || h <= 2) return false;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;

  const r = Math.max(0.35, Number(radius) || 0.5);
  if (x < 1 + r || z < 1 + r || x > w - 1 - r || z > h - 1 - r) return false;

  const cx = Math.floor(x);
  const cz = Math.floor(z);
  if (!isTileWalkableAndReachable(arena, reachable, cx, cz)) return false;

  const clearR = Math.max(0.45, r + 0.15);
  const minGx = Math.floor(x - clearR);
  const maxGx = Math.floor(x + clearR);
  const minGz = Math.floor(z - clearR);
  const maxGz = Math.floor(z + clearR);

  for (let gz = minGz; gz <= maxGz; gz += 1) {
    for (let gx = minGx; gx <= maxGx; gx += 1) {
      if (!isTileWalkableAndReachable(arena, reachable, gx, gz)) return false;
    }
  }

  for (let i = 0; i < occupied.length; i += 1) {
    const o = occupied[i];
    if (!o || o.hp <= 0) continue;
    const minDist = r + (o.radius ?? 0.5) + minSepPad;
    const dx = x - o.x;
    const dz = z - o.z;
    if (dx * dx + dz * dz < minDist * minDist) return false;
  }

  return true;
}

export function findClearSpawnNear(
  arena,
  reachable,
  targetX,
  targetZ,
  radius = 0.5,
  occupied = [],
  maxRadius = 36,
) {
  const w = arena?.width ?? arena?.grid?.[0]?.length ?? 40;
  const h = arena?.height ?? arena?.grid?.length ?? 40;
  const baseGx = Math.max(1, Math.min(w - 2, Math.floor(targetX)));
  const baseGz = Math.max(1, Math.min(h - 2, Math.floor(targetZ)));

  const pads = [1.15, 0.80, 0.45, 0.10];
  for (const minSepPad of pads) {
    const exactX = Math.max(1 + radius, Math.min(w - 1 - radius, targetX));
    const exactZ = Math.max(1 + radius, Math.min(h - 1 - radius, targetZ));
    if (isSpawnSpotClear(arena, reachable, exactX, exactZ, radius, occupied, { minSepPad })) {
      return { x: exactX, z: exactZ };
    }
    if (isSpawnSpotClear(arena, reachable, baseGx + 0.5, baseGz + 0.5, radius, occupied, { minSepPad })) {
      return { x: baseGx + 0.5, z: baseGz + 0.5 };
    }
    for (let ring = 1; ring <= maxRadius; ring += 1) {
      for (let dz = -ring; dz <= ring; dz += 1) {
        const absDz = Math.abs(dz);
        const gz = baseGz + dz;
        if (gz < 1 || gz >= h - 1) continue;
        for (let dx = -ring; dx <= ring; dx += 1) {
          if (Math.abs(dx) !== ring && absDz !== ring) continue;
          const gx = baseGx + dx;
          if (gx < 1 || gx >= w - 1) continue;
          const wx = gx + 0.5;
          const wz = gz + 0.5;
          if (isSpawnSpotClear(arena, reachable, wx, wz, radius, occupied, { minSepPad })) {
            return { x: wx, z: wz };
          }
        }
      }
    }
  }
  return null;
}

export function findRandomClearSpawn(
  arena,
  reachable,
  radius = 0.5,
  occupied = [],
  {
    avoidX = null,
    avoidZ = null,
    minDist = 0,
    zMinFrac = 0,
    zMaxFrac = 1,
    rng = simRandom,
  } = {},
) {
  const w = arena?.width ?? arena?.grid?.[0]?.length ?? 40;
  const h = arena?.height ?? arena?.grid?.length ?? 40;
  const z0 = Math.max(1, Math.floor(h * Math.max(0, Math.min(1, zMinFrac))));
  const z1 = Math.min(h - 2, Math.max(z0, Math.floor(h * Math.max(0, Math.min(1, zMaxFrac))) - 1));
  const zSpan = Math.max(1, z1 - z0 + 1);
  const hasAvoid = Number.isFinite(avoidX) && Number.isFinite(avoidZ) && minDist > 0;

  let fallback = null;
  for (let i = 0; i < 320; i += 1) {
    const gx = 1 + Math.floor(rng() * Math.max(1, w - 2));
    const gz = z0 + Math.floor(rng() * zSpan);
    const wx = gx + 0.5;
    const wz = gz + 0.5;
    if (!isSpawnSpotClear(arena, reachable, wx, wz, radius, occupied, { minSepPad: 1.15 })) continue;
    if (!fallback) fallback = { x: wx, z: wz };
    if (!hasAvoid || Math.hypot(wx - avoidX, wz - avoidZ) >= minDist) {
      return { x: wx, z: wz };
    }
  }

  if (fallback) return fallback;

  // Deterministic scan fallback so dense arenas/hex maps still find a valid open spot
  for (const minSepPad of [1.15, 0.80, 0.45, 0.10]) {
    const stride = w >= 120 ? 2 : 1;
    for (let gz = z0; gz <= z1; gz += stride) {
      for (let gx = 1; gx < w - 1; gx += stride) {
        const wx = gx + 0.5;
        const wz = gz + 0.5;
        if (!isSpawnSpotClear(arena, reachable, wx, wz, radius, occupied, { minSepPad })) continue;
        if (!hasAvoid || Math.hypot(wx - avoidX, wz - avoidZ) >= minDist) {
          return { x: wx, z: wz };
        }
        if (!fallback) fallback = { x: wx, z: wz };
      }
    }
    if (fallback) return fallback;
  }

  // Last resort: widen search across full arena ignoring zMinFrac/zMaxFrac
  if (zMinFrac > 0 || zMaxFrac < 1) {
    return findRandomClearSpawn(arena, reachable, radius, occupied, { avoidX, avoidZ, minDist: 0, rng });
  }
  return null;
}

export function findHomeSpawn(arena, reachable, team, radius = 0.5, occupied = []) {
  const w = arena?.width ?? 40;
  const h = arena?.height ?? 40;
  const maxR = Math.max(24, Math.min(64, Math.ceil(Math.max(w, h) * 0.45)));
  if (team === 'TEAM_BLUE') {
    const tx = arena?.startZone?.cx ?? w * 0.5;
    const tz = arena?.startZone?.cz ?? h - 5;
    return findClearSpawnNear(arena, reachable, tx, tz, radius, occupied, maxR)
      ?? findRandomClearSpawn(arena, reachable, radius, occupied, { zMinFrac: 0.6, zMaxFrac: 1.0 });
  }
  const tx = (arena?.enemyHomeZone && Number.isFinite(arena.enemyHomeZone.cx))
    ? arena.enemyHomeZone.cx
    : (arena?.extractionPoint?.x ?? w * 0.5);
  const tz = (arena?.enemyHomeZone && Number.isFinite(arena.enemyHomeZone.cz))
    ? arena.enemyHomeZone.cz
    : (arena?.extractionPoint?.z ?? 5);
  return findClearSpawnNear(arena, reachable, tx, tz, radius, occupied, maxR)
    ?? findRandomClearSpawn(arena, reachable, radius, occupied, { zMinFrac: 0.0, zMaxFrac: 0.4 });
}

export function spawnWaveBots({
  arena,
  reachable = null,
  enemies = [],
  bots = [],
  botMap = null,
  mode = 'endless_survival',
  wave = 1,
  createBot,
  getRadius = () => 0.5,
  skipDuplicateHordeWave1 = true,
} = {}) {
  if (!arena || typeof createBot !== 'function' || !Array.isArray(enemies) || enemies.length === 0) {
    return [];
  }
  if (skipDuplicateHordeWave1 && mode === 'horde_bastion' && wave === 1 && bots.some((b) => b && b.team === 'TEAM_RED' && b.hp > 0)) {
    return [];
  }
  const mask = reachable ?? computeReachableMask(arena);
  const hpScale = mode === 'endless_survival' ? Number((1 + Math.max(0, (wave - 1) * 0.12)).toFixed(2)) : 1.0;
  const spawned = [];
  for (let i = 0; i < enemies.length; i += 1) {
    const chassisId = enemies[i];
    const radius = getRadius(chassisId);
    const pos = findHomeSpawn(arena, mask, 'TEAM_RED', radius, bots)
      ?? findRandomClearSpawn(arena, mask, radius, bots, { zMinFrac: 0.0, zMaxFrac: 0.4 })
      ?? findClearSpawnNear(
        arena,
        mask,
        arena.extractionPoint?.x ?? (arena.width ?? 40) * 0.5,
        arena.extractionPoint?.z ?? 5,
        radius,
        bots,
        36,
      );
    if (!pos) continue;
    const bot = createBot({ chassisId, index: i, pos, wave, mode, hpScale });
    if (!bot) continue;
    bots.push(bot);
    botMap?.set?.(bot.id, bot);
    spawned.push(bot);
  }
  return spawned;
}
