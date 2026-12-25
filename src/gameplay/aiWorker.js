/**
 * TACTICAL WARFARE (v1.7-P1) — AI Web Worker, Hierarchical 2D-BFS & Shared Core Parity
 * Source: docs/specs/04_SPEC_CHIPS_AI_WORKER.md §1–§5
 * Runs either as a dedicated ES-Module Web Worker (when activeUnits >= 30) or
 * synchronously in-thread via exported functions with 100% parity via chipEvaluatorCore.js.
 */

import { TILE, TILE_PROPERTIES } from '../world/arenaRegistry.js';
import {
  CHIP_CLASS_RESTRICTIONS,
  CHIP_FORBIDDEN_CLASSES,
  checkOverclockSynergy,
  computeEnvironmentalReflexState,
  computeLeadTargetPos,
  evaluateCondition,
  evaluateUnitChips,
  evaluateUnitFullIntent,
  formatActiveChipLabel,
  getWeaponAimDelay,
  isChipAllowedForChassis,
  isVehicleChassis,
  resolveActionGoal,
} from './chipEvaluatorCore.js';

export {
  CHIP_CLASS_RESTRICTIONS,
  CHIP_FORBIDDEN_CLASSES,
  checkOverclockSynergy,
  computeEnvironmentalReflexState,
  computeLeadTargetPos,
  evaluateCondition,
  evaluateUnitChips,
  evaluateUnitFullIntent,
  formatActiveChipLabel,
  getWeaponAimDelay,
  isChipAllowedForChassis,
  isVehicleChassis,
  resolveActionGoal,
};

export const TEAM_CODE_MAP = Object.freeze({
  TEAM_BLUE: 0,
  TEAM_RED: 1,
  TEAM_GOLD: 2,
  NEUTRAL_HOSTILE: 3,
});

export const UNIT_SNAPSHOT_STRIDE = 9; // idIndex, teamCode, x, z, yaw, hpRatio, ammoRatio, statusBits, sightRange

const SECTOR_SIZE = 16;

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

function directBFS(grid, width, height, startX, startZ, goalX, goalZ, { vehicle = false, maxNodes = 4096, avoidIndoor = false, indoorMask = null } = {}) {
  const sx = Math.max(0, Math.min(width - 1, Math.floor(startX)));
  const sz = Math.max(0, Math.min(height - 1, Math.floor(startZ)));
  const gx = Math.max(0, Math.min(width - 1, Math.floor(goalX)));
  const gz = Math.max(0, Math.min(height - 1, Math.floor(goalZ)));

  if (sx === gx && sz === gz) return [{ x: gx + 0.5, z: gz + 0.5 }];

  const shouldAvoidIndoor = Boolean(avoidIndoor && indoorMask);
  const runBfs = (blockIndoor) => {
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
        if (blockIndoor && nIdx !== goalIdx && indoorMask[nIdx] === 1) continue;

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
    return { found, closestIdx, parent, startIdx, goalIdx };
  };

  let res = runBfs(shouldAvoidIndoor);
  if (shouldAvoidIndoor && !res.found) {
    // Fallback if destination is strictly inside a building with no outdoor route
    res = runBfs(false);
  }
  const { found, closestIdx, parent, startIdx, goalIdx } = res;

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
// WEB WORKER MESSAGE PROCESSOR (Testable in Node & used directly in Worker)
// =============================================================================

export function createWorkerState() {
  return {
    map: null,
    mapRevision: 0,
  };
}

export function processWorkerMessage(msg, workerState) {
  if (!msg || !workerState) return null;

  if (msg.type === 'INIT_MAP') {
    const nextRev = Number.isFinite(Number(msg.mapRevision))
      ? Number(msg.mapRevision)
      : workerState.mapRevision + 1;
    workerState.mapRevision = nextRev;
    workerState.map = {
      grid: msg.gridUint8,
      width: msg.width,
      height: msg.height,
      startZone: msg.startZone ?? null,
      sectorGraph: msg.sectorGraph ?? buildSectorGraph(msg.gridUint8, msg.width, msg.height),
    };
    return {
      type: 'MAP_READY',
      width: msg.width,
      height: msg.height,
      mapRevision: workerState.mapRevision,
    };
  }

  if (msg.type === 'TICK_BATCH') {
    const { groupIndex, units = [], snapshotFloat32, nowSec = 0 } = msg;
    const responseRev = Number.isFinite(Number(msg.mapRevision))
      ? Number(msg.mapRevision)
      : workerState.mapRevision;
    const arenaMeta = workerState.map
      ? {
          width: workerState.map.width,
          height: workerState.map.height,
          startZone: workerState.map.startZone,
        }
      : null;

    const intents = [];
    for (let i = 0; i < units.length; i += 1) {
      const u = units[i];
      const offset = i * UNIT_SNAPSHOT_STRIDE;
      const hpRatio = snapshotFloat32 ? snapshotFloat32[offset + 5] : u.hpRatio ?? 1;
      const ammoRatio = snapshotFloat32 ? snapshotFloat32[offset + 6] : u.ammoRatio ?? 1;
      const sightRange = snapshotFloat32 ? snapshotFloat32[offset + 8] : u.sightRange ?? 20;

      const unitView = { ...u, hpRatio, ammoRatio, sightRange };
      const intent = evaluateUnitFullIntent(unitView, u.sensorCtx ?? {}, {
        nowSec,
        arenaMeta,
        envMeta: u.envMeta ?? null,
      });

      const resolvedGoal = intent.resolvedGoal;
      delete intent.resolvedGoal;

      if (workerState.map && !intent.holdPosition && resolvedGoal) {
        const path = findPath2DBFS(
          workerState.map.grid,
          workerState.map.width,
          workerState.map.height,
          u.x,
          u.z,
          resolvedGoal.x,
          resolvedGoal.z,
          { sectorGraph: workerState.map.sectorGraph, vehicle: Boolean(u.isVehicle) },
        );
        if (path.length > 0) {
          intent.path = path.slice(0, 12);
          intent.moveX = path[0].x;
          intent.moveZ = path[0].z;
        }
        intent.goalX = resolvedGoal.x;
        intent.goalZ = resolvedGoal.z;
      }

      intent.mapRevision = responseRev;
      intents.push(intent);
    }

    return {
      type: 'BATCH_INTENTS',
      groupIndex,
      mapRevision: responseRev,
      intents,
    };
  }

  return null;
}

const defaultWorkerState = createWorkerState();

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof window === 'undefined') {
  self.onmessage = (evt) => {
    const response = processWorkerMessage(evt.data, defaultWorkerState);
    if (response) self.postMessage(response);
  };
}
