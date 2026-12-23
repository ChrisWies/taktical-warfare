/**
 * TACTICAL WARFARE (v1.4-final) — AI Web Worker, Hierarchical 2D-BFS & 62-Chip Evaluator (P2)
 * Source: docs/specs/04_SPEC_CHIPS_AI_WORKER.md §1–§5
 * Runs either as a dedicated ES-Module Web Worker (when activeUnits >= 30) or
 * synchronously in-thread via exported functions as a strict fallback.
 */

import { CHIP_CATALOG, OVERCLOCK_SYNERGIES, PERF_CONFIG } from '../config/balanceConfig.js';
import { TILE, TILE_PROPERTIES } from '../world/arenaRegistry.js';

export const TEAM_CODE_MAP = Object.freeze({
  TEAM_BLUE: 0,
  TEAM_RED: 1,
  TEAM_GOLD: 2,
  NEUTRAL_HOSTILE: 3,
});

export const UNIT_SNAPSHOT_STRIDE = 9; // idIndex, teamCode, x, z, yaw, hpRatio, ammoRatio, statusBits, sightRange

const SECTOR_SIZE = 16;

// Class restrictions from 04_SPEC §2
export const CHIP_CLASS_RESTRICTIONS = Object.freeze({
  A_SHIELD: new Set(['aegis']),
  A_RESUPPLY_ALLY: new Set(['mule']),
  A_PLACE_MINE: new Set(['mine_dog']),
  A_OVERLOAD: new Set(['juggernaut']),
  A_BURROW: new Set(['mole_sapper']),
  A_PLANT_C4: new Set(['mole_sapper']),
  A_BURROW_MINE: new Set(['mole_sapper']),
  A_SAPPER_DETONATE: new Set(['mole_sapper']),
  A_GROUND_SLAM: new Set(['juggernaut', 'siege_tank']),
  A_RECOVER_CORE: new Set(['engi', 'mule']),
  A_TOW_ALLY: new Set(['light_apc', 'siege_tank', 'mule']),
});

export const CHIP_FORBIDDEN_CLASSES = Object.freeze({
  A_MINE: new Set(['mine_dog']),
});

export function isChipAllowedForChassis(chipId, chassisId) {
  if (CHIP_CLASS_RESTRICTIONS[chipId]) {
    return CHIP_CLASS_RESTRICTIONS[chipId].has(chassisId);
  }
  if (CHIP_FORBIDDEN_CLASSES[chipId]?.has(chassisId)) {
    return false;
  }
  return true;
}

export function checkOverclockSynergy(chipIds = []) {
  const set = new Set(chipIds);
  const synergies = OVERCLOCK_SYNERGIES.synergies ?? {};
  for (const [synId, syn] of Object.entries(synergies)) {
    if (syn.chips?.every((req) => set.has(req))) {
      return { active: true, synergyId: synId, bonus: OVERCLOCK_SYNERGIES.specializationBonus ?? 0.1 };
    }
  }
  return { active: false, synergyId: null, bonus: 0 };
}

// =============================================================================
// HIERARCHICAL 2D-BFS (Direct <=40m / <120x120, 16x16 Sector Graph for XXL)
// =============================================================================

export function isTilePassable(grid, width, height, gx, gz, { vehicle = false } = {}) {
  if (gx < 0 || gz < 0 || gx >= width || gz >= height) return false;
  const idx = gz * width + gx;
  const tile = grid[idx];
  const props = TILE_PROPERTIES[tile];
  if (!props?.walkable) return false;

  if (vehicle) {
    // Vehicles (light_apc, siege_tank, awacs_rover, heavy_mortar_walker) need >=3m corridor clearance
    // Check that at least one orthogonal pair of neighbors is also walkable
    const leftOk = gx > 0 && TILE_PROPERTIES[grid[gz * width + (gx - 1)]]?.walkable;
    const rightOk = gx + 1 < width && TILE_PROPERTIES[grid[gz * width + (gx + 1)]]?.walkable;
    const upOk = gz > 0 && TILE_PROPERTIES[grid[(gz - 1) * width + gx]]?.walkable;
    const downOk = gz + 1 < height && TILE_PROPERTIES[grid[(gz + 1) * width + gx]]?.walkable;
    if (!((leftOk && rightOk) || (upOk && downOk) || (leftOk && upOk) || (rightOk && downOk))) {
      return false;
    }
  }
  return true;
}

export function tileMoveCost(tile) {
  if (tile === TILE.MUD) return 2.0;
  if (tile === TILE.BUSH) return 1.5;
  return 1.0;
}

export function buildSectorGraph(grid, width, height) {
  const cols = Math.ceil(width / SECTOR_SIZE);
  const rows = Math.ceil(height / SECTOR_SIZE);
  const passable = new Uint8Array(cols * rows);
  for (let sy = 0; sy < rows; sy += 1) {
    for (let sx = 0; sx < cols; sx += 1) {
      let walkableCount = 0;
      const x0 = sx * SECTOR_SIZE;
      const y0 = sy * SECTOR_SIZE;
      const x1 = Math.min(width, x0 + SECTOR_SIZE);
      const y1 = Math.min(height, y0 + SECTOR_SIZE);
      for (let z = y0; z < y1; z += 1) {
        for (let x = x0; x < x1; x += 1) {
          if (TILE_PROPERTIES[grid[z * width + x]]?.walkable) walkableCount += 1;
        }
      }
      passable[sy * cols + sx] = walkableCount > 0 ? 1 : 0;
    }
  }
  return { cols, rows, sectorSize: SECTOR_SIZE, passable };
}

function directBFS(grid, width, height, startX, startZ, goalX, goalZ, { vehicle = false, maxNodes = 4096 } = {}) {
  const sx = Math.max(0, Math.min(width - 1, Math.floor(startX)));
  const sz = Math.max(0, Math.min(height - 1, Math.floor(startZ)));
  const gx = Math.max(0, Math.min(width - 1, Math.floor(goalX)));
  const gz = Math.max(0, Math.min(height - 1, Math.floor(goalZ)));

  if (sx === gx && sz === gz) return [{ x: gx + 0.5, z: gz + 0.5 }];

  const total = width * height;
  const visited = new Uint8Array(total);
  const parent = new Int32Array(total).fill(-1);
  const queue = new Int32Array(Math.min(total, maxNodes + 64));
  let head = 0;
  let tail = 0;

  const startIdx = sz * width + sx;
  const goalIdx = gz * width + gx;
  visited[startIdx] = 1;
  queue[tail++] = startIdx;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let found = false;
  let closestIdx = startIdx;
  let closestDist = Math.hypot(gx - sx, gz - sz);

  while (head < tail && head < maxNodes) {
    const cur = queue[head++];
    if (cur === goalIdx) {
      found = true;
      break;
    }
    const cx = cur % width;
    const cz = (cur / width) | 0;

    for (let i = 0; i < 4; i += 1) {
      const nx = cx + dirs[i][0];
      const nz = cz + dirs[i][1];
      if (nx < 0 || nz < 0 || nx >= width || nz >= height) continue;
      const nIdx = nz * width + nx;
      if (visited[nIdx]) continue;
      if (nIdx !== goalIdx && !isTilePassable(grid, width, height, nx, nz, { vehicle })) continue;

      visited[nIdx] = 1;
      parent[nIdx] = cur;
      if (tail < queue.length) queue[tail++] = nIdx;

      const d = Math.hypot(gx - nx, gz - nz);
      if (d < closestDist) {
        closestDist = d;
        closestIdx = nIdx;
      }
    }
  }

  const endIdx = found ? goalIdx : closestIdx;
  if (endIdx === startIdx) return [];

  const path = [];
  let cur = endIdx;
  while (cur !== -1 && cur !== startIdx) {
    const px = cur % width;
    const pz = (cur / width) | 0;
    path.push({ x: px + 0.5, z: pz + 0.5 });
    cur = parent[cur];
  }
  path.reverse();
  return path;
}

export function findPath2DBFS(grid, width, height, startX, startZ, goalX, goalZ, opts = {}) {
  const dist = Math.hypot(goalX - startX, goalZ - startZ);
  const isXXL = width >= 160 || height >= 160;

  // Direct BFS for <= 40m or maps < 120x120
  if (dist <= 40 || (!isXXL && width < 120 && height < 120)) {
    return directBFS(grid, width, height, startX, startZ, goalX, goalZ, opts);
  }

  // Hierarchical 16x16 sector-node BFS -> target portal -> local 25m fine BFS
  const sg = opts.sectorGraph ?? buildSectorGraph(grid, width, height);
  const sCols = sg.cols;
  const sRows = sg.rows;
  const startSx = Math.max(0, Math.min(sCols - 1, Math.floor(startX / SECTOR_SIZE)));
  const startSz = Math.max(0, Math.min(sRows - 1, Math.floor(startZ / SECTOR_SIZE)));
  const goalSx = Math.max(0, Math.min(sCols - 1, Math.floor(goalX / SECTOR_SIZE)));
  const goalSz = Math.max(0, Math.min(sRows - 1, Math.floor(goalZ / SECTOR_SIZE)));

  if (startSx === goalSx && startSz === goalSz) {
    return directBFS(grid, width, height, startX, startZ, goalX, goalZ, opts);
  }

  const sTotal = sCols * sRows;
  const sVis = new Uint8Array(sTotal);
  const sParent = new Int32Array(sTotal).fill(-1);
  const sQueue = new Int32Array(sTotal);
  let head = 0;
  let tail = 0;

  const sStart = startSz * sCols + startSx;
  const sGoal = goalSz * sCols + goalSx;
  sVis[sStart] = 1;
  sQueue[tail++] = sStart;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (head < tail) {
    const cur = sQueue[head++];
    if (cur === sGoal) break;
    const cx = cur % sCols;
    const cz = (cur / sCols) | 0;
    for (let i = 0; i < 4; i += 1) {
      const nx = cx + dirs[i][0];
      const nz = cz + dirs[i][1];
      if (nx < 0 || nz < 0 || nx >= sCols || nz >= sRows) continue;
      const nIdx = nz * sCols + nx;
      if (sVis[nIdx] || !sg.passable[nIdx]) continue;
      sVis[nIdx] = 1;
      sParent[nIdx] = cur;
      sQueue[tail++] = nIdx;
    }
  }

  // Reconstruct sector path to find next portal within 25m
  const sectorChain = [];
  let sc = sVis[sGoal] ? sGoal : sStart;
  while (sc !== -1) {
    sectorChain.push(sc);
    if (sc === sStart) break;
    sc = sParent[sc];
  }
  sectorChain.reverse();

  const nextSector = sectorChain[1] ?? sGoal;
  const portalX = Math.min(width - 1.5, (nextSector % sCols) * SECTOR_SIZE + SECTOR_SIZE * 0.5);
  const portalZ = Math.min(height - 1.5, ((nextSector / sCols) | 0) * SECTOR_SIZE + SECTOR_SIZE * 0.5);

  return directBFS(grid, width, height, startX, startZ, portalX, portalZ, {
    ...opts,
    maxNodes: 2048,
  });
}

// =============================================================================
// 62-CHIP EVALUATOR (Prio 5 -> 1, Prio 4.5 Override, 0.6s Hysteresis)
// =============================================================================

export function evaluateCondition(condId, unit, sensorCtx, condParams = null) {
  switch (condId) {
    case 'C_HP_BELOW': {
      const pct = Number(condParams?.thresholdPct);
      const threshold = Number.isFinite(pct) && pct > 0 ? pct / 100 : 0.35;
      return unit.hpRatio < threshold;
    }
    case 'C_HP_ABOVE': {
      const pct = Number(condParams?.thresholdPct);
      const threshold = Number.isFinite(pct) && pct > 0 ? pct / 100 : 0.7;
      return unit.hpRatio >= threshold;
    }
    case 'C_NO_LOS':
      return !sensorCtx.hasLos;
    case 'C_HAS_LOS':
      return sensorCtx.hasLos;
    case 'C_ENEMY_NEAR': {
      const rangeM = Number(condParams?.rangeM);
      const maxRange = Number.isFinite(rangeM) && rangeM > 0 ? rangeM : 15.0;
      return sensorCtx.nearestEnemyDist <= maxRange;
    }
    case 'C_NO_ENEMY': {
      const rangeM = Number(condParams?.rangeM);
      const minRange = Number.isFinite(rangeM) && rangeM > 0 ? rangeM : 25.0;
      return sensorCtx.nearestEnemyDist > minRange;
    }
    case 'C_AMMO_LOW': {
      const pct = Number(condParams?.thresholdPct);
      const threshold = Number.isFinite(pct) && pct > 0 ? pct / 100 : 0.25;
      return unit.ammoRatio > 0 && unit.ammoRatio <= threshold;
    }
    case 'C_AMMO_EMPTY':
      return unit.ammoRatio <= 0;
    case 'C_TARGET_MARKED':
      return Boolean(sensorCtx.hasMarkedTarget);
    case 'C_ALLY_DOWN':
      return Boolean(sensorCtx.allyDownNear);
    case 'C_IN_COVER':
      return Boolean(sensorCtx.inCover);
    case 'C_UNDER_FIRE': {
      const win = Number(condParams?.windowSec);
      const maxWin = Number.isFinite(win) && win > 0 ? win : 2.0;
      return (sensorCtx.timeSinceHit ?? 99) <= maxWin;
    }
    case 'C_SHIELD_ACTIVE':
      return Boolean(unit.shieldActive || sensorCtx.nearDomeShield);
    case 'C_LOW_VISIBILITY': {
      const maxSight = Number(condParams?.maxSightM);
      const limit = Number.isFinite(maxSight) && maxSight > 0 ? maxSight : 25.0;
      return (unit.sightRange ?? 20) < limit;
    }
    case 'C_UNDERGROUND_NEAR': {
      if (!sensorCtx.undergroundNear) return false;
      if (sensorCtx.nearestUndergroundDist === undefined) return true;
      const rangeM = Number(condParams?.rangeM);
      const maxRange = Number.isFinite(rangeM) && rangeM > 0 ? rangeM : 15.0;
      return sensorCtx.nearestUndergroundDist <= maxRange;
    }
    default:
      return true;
  }
}

export function evaluateUnitChips(unit, sensorCtx, nowSec = 0) {
  const chips = Array.isArray(unit.chips) ? unit.chips : [];
  const activeChips = [];
  const sensorsByPrio = new Map();

  // Collect regular chips + optional Prio 4.5 Live-Chip-Override
  for (let i = 0; i < chips.length; i += 1) {
    const c = chips[i];
    if (!c || c.disabled) continue;
    // [ACE-RESERVE-SLOT] disabled for rank < 3 or mirrored league
    if (c.isAceReserve && ((unit.rank ?? 0) < 3 || unit.leagueMirrored)) continue;
    const def = CHIP_CATALOG[c.chipId];
    if (!def) continue;
    const prio = Number(c.prio ?? def.defaultPrio ?? 1);
    if (def.category === 'SENSOR') {
      if (!sensorsByPrio.has(prio)) sensorsByPrio.set(prio, []);
      sensorsByPrio.get(prio).push({ chipId: c.chipId, params: c.params ?? {} });
    } else if (def.category === 'AKTION' || def.category === 'FUNK') {
      activeChips.push({
        idx: i,
        chipId: c.chipId,
        prio,
        conditions: Array.isArray(c.conditions) ? c.conditions : [],
        params: c.params ?? {},
        condParams: c.condParams ?? {},
      });
    }
  }

  if (unit.overrideChipSlot && (unit.overrideExpiresAt ?? 0) > nowSec) {
    activeChips.push({
      idx: -1,
      chipId: unit.overrideChipSlot.chipId,
      prio: 4.5,
      conditions: unit.overrideChipSlot.conditions ?? [],
      params: unit.overrideChipSlot.params ?? {},
      condParams: unit.overrideChipSlot.condParams ?? {},
      isOverride: true,
    });
  }

  // Sort strictly Prio 5 -> 1 (4.5 sits between 5 and 4)
  activeChips.sort((a, b) => b.prio - a.prio);

  // Hysteresis check (0.6s) unless Prio 5 emergency
  const inHysteresis =
    unit.lastFiredChipId &&
    nowSec - (unit.lastChipSwitchAt ?? -10) < PERF_CONFIG.hysteresisSec;

  let chosen = null;
  let errCode = 'OK';

  for (const slot of activeChips) {
    if (!isChipAllowedForChassis(slot.chipId, unit.chassisId)) {
      continue;
    }
    const condsOk = slot.conditions.every((condId) =>
      evaluateCondition(condId, unit, sensorCtx, slot.condParams?.[condId] ?? null),
    );
    if (!condsOk) continue;

    if (inHysteresis && slot.prio < 5 && slot.chipId !== unit.lastFiredChipId) {
      // Keep previous state during 0.6s hysteresis window
      const prevSlot = activeChips.find((s) => s.chipId === unit.lastFiredChipId);
      chosen = {
        chipId: unit.lastFiredChipId,
        idx: unit.lastFiredChipIdx ?? 0,
        prio: slot.prio,
        params: prevSlot?.params ?? {},
        conditions: prevSlot?.conditions ?? [],
        hysteresisHold: true,
      };
      break;
    }

    chosen = slot;
    break;
  }

  if (!chosen) {
    // Default fallback intent based on ROE / visibility
    if (sensorCtx.hasLos && sensorCtx.nearestEnemyId) {
      chosen = { chipId: 'A_FIRE', idx: -2, prio: 1, params: {}, conditions: [] };
    } else {
      chosen = { chipId: 'A_MOVE', idx: -2, prio: 1, params: {}, conditions: [] };
    }
    errCode = activeChips.length > 0 ? '?' : 'OK';
  }

  return {
    unitId: unit.id,
    chipFiredId: chosen.chipId,
    chipFiredIdx: chosen.idx,
    prio: chosen.prio,
    chipErrCode: errCode,
    targetId: sensorCtx.nearestEnemyId ?? null,
    fireMode: unit.roe === 'SPERRFEUER' ? 'SUPPRESS' : 'BURST',
    actionCmd: chosen.chipId,
    radioEvent: chosen.chipId.startsWith('F_') ? chosen.chipId : null,
    params: chosen.params ?? {},
    conditions: chosen.conditions ?? [],
    rowSensors: sensorsByPrio.get(chosen.prio) ?? [],
    isFallback: chosen.idx === -2,
  };
}

// =============================================================================
// WEB WORKER MESSAGE LOOP (Active only when running inside WorkerGlobalScope)
// =============================================================================

let workerMap = null;

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof window === 'undefined') {
  self.onmessage = (evt) => {
    const msg = evt.data;
    if (!msg) return;

    if (msg.type === 'INIT_MAP') {
      workerMap = {
        grid: msg.gridUint8,
        width: msg.width,
        height: msg.height,
        sectorGraph: msg.sectorGraph ?? buildSectorGraph(msg.gridUint8, msg.width, msg.height),
      };
      self.postMessage({ type: 'MAP_READY', width: msg.width, height: msg.height });
      return;
    }

    if (msg.type === 'TICK_BATCH') {
      const { groupIndex, units = [], snapshotFloat32, nowSec = 0 } = msg;
      const intents = [];
      for (let i = 0; i < units.length; i += 1) {
        const u = units[i];
        const offset = i * UNIT_SNAPSHOT_STRIDE;
        const hpRatio = snapshotFloat32 ? snapshotFloat32[offset + 5] : u.hpRatio ?? 1;
        const ammoRatio = snapshotFloat32 ? snapshotFloat32[offset + 6] : u.ammoRatio ?? 1;
        const sightRange = snapshotFloat32 ? snapshotFloat32[offset + 8] : u.sightRange ?? 20;

        const unitView = { ...u, hpRatio, ammoRatio, sightRange };
        const intent = evaluateUnitChips(unitView, u.sensorCtx ?? {}, nowSec);

        if (workerMap && u.goalX !== undefined && u.goalZ !== undefined) {
          const path = findPath2DBFS(
            workerMap.grid,
            workerMap.width,
            workerMap.height,
            u.x,
            u.z,
            u.goalX,
            u.goalZ,
            { sectorGraph: workerMap.sectorGraph, vehicle: u.isVehicle },
          );
          if (path.length > 0) {
            intent.moveX = path[0].x;
            intent.moveZ = path[0].z;
            intent.path = path.slice(0, 12);
          }
        }
        intents.push(intent);
      }
      self.postMessage({ type: 'BATCH_INTENTS', groupIndex, intents });
    }
  };
}
