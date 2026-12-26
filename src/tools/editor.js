/**
 * TACTICAL WARFARE (v1.4-final) — Hybrid 2D-Grid + 3D Editors & Campaign Builder (P3)
 * Source: docs/specs/05_SPEC_UI_EDITORS_REPLAY.md §5
 * - 5.1 Testarena-Editor (.test.json, 20x20-40x40, Trockenlauf/Szenario/Live-Debug)
 * - 5.2 Sektor-Editor (.sector.json, Budget 25/60, max 40% traps, max 2 JAMMER, 2D-BFS TÜV)
 * - 5.3 Voll-Arena-Editor (.arena.json, 20x20-200x200, 5 XXL Macro Tools, 4 Tabs, Map-TÜV)
 * - 5.4 Campaign-Pack-Builder (.campaign.json, 3-5 scenarios, +150..400 Scrap)
 */

import {
  AIR_EVENTS_CONFIG,
  EDITOR_PREFABS_CATALOG,
  EXTREME_WEATHER_CONFIG,
  GROUND_EVENTS_CONFIG,
  SECTOR_BUDGET_CONFIG,
  SEASONS_CONFIG,
  STORAGE_KEYS,
} from '../config/balanceConfig.js';
import { AI_DOCTRINES } from '../gameplay/botManager.js';
import { TILE } from '../world/arenaRegistry.js';
import { bfsReachable, generateArena } from '../world/mazeGenerator.js';

const BLOCKING_TILES = new Set([
  TILE.WALL,
  TILE.HIGH_WALL,
  TILE.CORE_WALL,
  TILE.WATER,
  TILE.GATE,
  TILE.INVULNERABLE_GATE,
]);

function isWalkable(tile) {
  return !BLOCKING_TILES.has(tile);
}

/**
 * Checks whether a 3x3 vehicle-wide footprint centered at (cx, cz) is walkable.
 */
function isVehicleClear(grid, cx, cz) {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= w || nz >= h) return false;
      if (!isWalkable(grid[nz][nx])) return false;
    }
  }
  return true;
}

/**
 * 2D-BFS Vehicle-Wide (>=3m) Path Check between start and target.
 */
export function hasVehicleWidePath(grid, start, target) {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  if (h < 3 || w < 3) return false;
  const sx = Math.max(1, Math.min(w - 2, Math.floor(start.x)));
  const sz = Math.max(1, Math.min(h - 2, Math.floor(start.z)));
  const tx = Math.max(1, Math.min(w - 2, Math.floor(target.x)));
  const tz = Math.max(1, Math.min(h - 2, Math.floor(target.z)));
  if (!isVehicleClear(grid, sx, sz) || !isVehicleClear(grid, tx, tz)) return false;

  const visited = new Uint8Array(w * h);
  const queue = [[sx, sz]];
  visited[sz * w + sx] = 1;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  while (queue.length > 0) {
    const [cx, cz] = queue.shift();
    if (cx === tx && cz === tz) return true;
    for (const [dx, dz] of dirs) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 1 || nz < 1 || nx >= w - 1 || nz >= h - 1) continue;
      const idx = nz * w + nx;
      if (visited[idx]) continue;
      if (!isVehicleClear(grid, nx, nz)) continue;
      visited[idx] = 1;
      queue.push([nx, nz]);
    }
  }
  return false;
}

/**
 * Counts independent walkable paths (at least 2 separated lanes) from start to target.
 */
export function countIndependentWalkablePaths(grid, start, target) {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  const sx = Math.max(0, Math.min(w - 1, Math.floor(start.x)));
  const sz = Math.max(0, Math.min(h - 1, Math.floor(start.z)));
  const tx = Math.max(0, Math.min(w - 1, Math.floor(target.x)));
  const tz = Math.max(0, Math.min(h - 1, Math.floor(target.z)));
  const reach = bfsReachable(grid, sx, sz);
  if (!reach[tz]?.[tx]) return 0;

  // Check if blocking the upper half or lower half still leaves a valid path
  let upperPath = false;
  let lowerPath = false;
  const midZ = Math.floor(h / 2);

  const testSub = (allowZ) => {
    const vis = new Uint8Array(w * h);
    const q = [[sx, sz]];
    vis[sz * w + sx] = 1;
    while (q.length > 0) {
      const [cx, cz] = q.shift();
      if (cx === tx && cz === tz) return true;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
        if (vis[nz * w + nx] || !isWalkable(grid[nz][nx])) continue;
        if (nx > 2 && nx < w - 3 && !allowZ(nz)) continue;
        vis[nz * w + nx] = 1;
        q.push([nx, nz]);
      }
    }
    return false;
  };

  upperPath = testSub((z) => z <= midZ);
  lowerPath = testSub((z) => z >= midZ);
  if (upperPath && lowerPath) return 2;
  return 1;
}

/**
 * 5.2 Sector Fairness-TÜV (2D-BFS + Budget + Max 40% Traps + Max 2 Jammer + Neutral Middle Zone).
 */
export function validateSectorFairness(sectorDoc) {
  const errors = [];
  const grid = sectorDoc?.grid ?? [];
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  if (h < 10 || w < 10) {
    return { ok: false, errors: ['Sektor-Grid zu klein (min 10x10).'], paths: 0, vehicleWide: false };
  }

  const sizeKey = w >= 90 ? 100 : 60;
  const maxBudget = SECTOR_BUDGET_CONFIG?.[sizeKey]?.budget ?? (sizeKey === 100 ? 60 : 25);
  const usedBudget = Number(sectorDoc.usedBudget ?? 0);
  if (usedBudget > maxBudget) {
    errors.push(`Budget überschritten (${usedBudget} / ${maxBudget}).`);
  }

  const trapRatio = Number(sectorDoc.trapRatio ?? 0);
  if (trapRatio > 0.4) {
    errors.push(`Max 40% unsichtbare Fallen erlaubt (aktuell ${Math.round(trapRatio * 100)}%).`);
  }

  let jammerCount = 0;
  for (let z = 0; z < h; z += 1) {
    for (let x = 0; x < w; x += 1) {
      if (grid[z][x] === TILE.JAMMER) jammerCount += 1;
    }
  }
  if (jammerCount > 2) {
    errors.push(`Max 2 TILE.JAMMER pro Sektor erlaubt (aktuell ${jammerCount}).`);
  }

  const relay = sectorDoc.relayPos ?? { x: 2, z: Math.floor(h / 2) };
  const midTarget = sectorDoc.middleZonePos ?? { x: w - 3, z: Math.floor(h / 2) };
  const paths = countIndependentWalkablePaths(grid, relay, midTarget);
  const vehicleWide = hasVehicleWidePath(grid, relay, midTarget);

  if (paths < 2) {
    errors.push(`TÜV fehlgeschlagen: Min. 2 begehbare Pfade vom Relais zur Mittelzone nötig (gefunden: ${paths}).`);
  }
  if (!vehicleWide) {
    errors.push('TÜV fehlgeschlagen: Min. 1 fahrzeugbreiter Pfad (>= 3m) nötig.');
  }

  return { ok: errors.length === 0, errors, paths, vehicleWide };
}

/**
 * 5.3 Full Arena Map-TÜV (20x20-200x200, deployment zones reachable + >= 3m vehicle path).
 */
export function validateArenaMap(arenaDoc) {
  const errors = [];
  const grid = arenaDoc?.grid ?? [];
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  if (w < 20 || h < 20 || w > 200 || h > 200) {
    errors.push(`Arena-Größe muss zwischen 20x20 und 200x200 liegen (aktuell ${w}x${h}).`);
  }
  const start = arenaDoc.startA ?? { x: 2, z: Math.floor(h / 2) };
  const end = arenaDoc.startB ?? { x: Math.max(2, w - 3), z: Math.floor(h / 2) };
  const reach = bfsReachable(grid, Math.floor(start.x), Math.floor(start.z));
  if (!reach[Math.floor(end.z)]?.[Math.floor(end.x)]) {
    errors.push('Map-TÜV: Aufstellungszonen sind nicht miteinander verbunden.');
  }
  const vehicleWide = hasVehicleWidePath(grid, start, end);
  if (!vehicleWide) {
    errors.push('Map-TÜV: Kein durchgehender fahrzeugbreiter Pfad (>= 3m) vorhanden.');
  }
  return { ok: errors.length === 0, errors, vehicleWide };
}

// 5.3 XXL Macro Tools
export function applyFloodFill(grid, startX, startZ, fillTile) {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  if (startX < 0 || startZ < 0 || startX >= w || startZ >= h) return 0;
  const targetTile = grid[startZ][startX];
  if (targetTile === fillTile) return 0;
  const queue = [[startX, startZ]];
  let changed = 0;
  while (queue.length > 0) {
    const [cx, cz] = queue.shift();
    if (grid[cz][cx] !== targetTile) continue;
    grid[cz][cx] = fillTile;
    changed += 1;
    if (cx + 1 < w) queue.push([cx + 1, cz]);
    if (cx - 1 >= 0) queue.push([cx - 1, cz]);
    if (cz + 1 < h) queue.push([cx, cz + 1]);
    if (cz - 1 >= 0) queue.push([cx, cz - 1]);
  }
  return changed;
}

export function applyLineRoadBrush(grid, x0, z0, x1, z1, { roadWidth = 4, borderLowWall = false } = {}) {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0), 1);
  const half = Math.floor(roadWidth / 2);
  let painted = 0;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cz = Math.round(z0 + (z1 - z0) * t);
    for (let dz = -half; dz <= half; dz += 1) {
      for (let dx = -half; dx <= half; dx += 1) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
        const isEdge = Math.abs(dx) === half || Math.abs(dz) === half;
        grid[nz][nx] = isEdge && borderLowWall ? TILE.LOW_WALL : TILE.FLOOR;
        painted += 1;
      }
    }
  }
  return painted;
}

export function rotateGrid90(matrix) {
  const h = matrix.length;
  const w = matrix[0]?.length ?? 0;
  const out = Array.from({ length: w }, () => new Array(h).fill(0));
  for (let z = 0; z < h; z += 1) {
    for (let x = 0; x < w; x += 1) {
      out[x][h - 1 - z] = matrix[z][x];
    }
  }
  return out;
}

export function stampPrefab(grid, prefabId, ox, oz, rotations = 0) {
  const prefab = EDITOR_PREFABS_CATALOG[prefabId];
  if (!prefab) return false;
  const pw = prefab.width ?? 8;
  const ph = prefab.height ?? 8;
  let mat = Array.from({ length: ph }, (_, z) =>
    Array.from({ length: pw }, (_, x) => (z === 0 || x === 0 || z === ph - 1 || x === pw - 1 ? TILE.LOW_WALL : TILE.FLOOR)),
  );
  for (let r = 0; r < (rotations % 4); r += 1) {
    mat = rotateGrid90(mat);
  }
  const gh = grid.length;
  const gw = grid[0]?.length ?? 0;
  for (let z = 0; z < mat.length; z += 1) {
    for (let x = 0; x < mat[z].length; x += 1) {
      const gx = ox + x;
      const gz = oz + z;
      if (gx >= 0 && gz >= 0 && gx < gw && gz < gh) {
        grid[gz][gx] = mat[z][x];
      }
    }
  }
  return true;
}

export function exportEditorDocument(kind, doc) {
  const ext = STORAGE_KEYS.EXPORT_EXTENSIONS[kind];
  if (!ext) throw new Error(`Unsupported editor export kind: ${kind}`);
  return {
    filename: `${(doc.name ?? kind).replace(/[^a-zA-Z0-9_-]+/g, '_')}${ext}`,
    json: JSON.stringify({ schemaVersion: STORAGE_KEYS.SCHEMA_VERSION, kind, ...doc }, null, 2),
  };
}

export function importEditorDocument(jsonText) {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || !parsed.kind) {
    throw new Error('Ungültiges Editor-Dokument.');
  }
  return parsed;
}

const EDITOR_TILE_PALETTE = Object.freeze([
  { id: 'FLOOR', tile: TILE.FLOOR, label: 'BODEN', color: '#161b22', icon: '▫' },
  { id: 'HIGH_WALL', tile: TILE.HIGH_WALL, label: 'HIGH_WALL', color: '#484f58', icon: '█' },
  { id: 'LOW_WALL', tile: TILE.LOW_WALL, label: 'LOW_WALL', color: '#8b949e', icon: '▄' },
  { id: 'BREACH_WALL', tile: TILE.BREACH_WALL, label: 'BREACH_WALL', color: '#d29922', icon: '▓' },
  { id: 'BUSH', tile: TILE.BUSH, label: 'BUSH', color: '#238636', icon: '♣' },
  { id: 'JAMMER', tile: TILE.JAMMER, label: 'JAMMER', color: '#a371f7', icon: '◈' },
  { id: 'MUD', tile: TILE.MUD, label: 'MUD', color: '#6e4c2e', icon: '≈' },
  { id: 'ICE', tile: TILE.ICE, label: 'ICE', color: '#58a6ff', icon: '❄' },
  { id: 'START_ZONE', tile: TILE.START_ZONE, label: 'SPAWN', color: '#1f6feb', icon: '⚑' },
  { id: 'EXTRACTION', tile: TILE.EXTRACTION, label: 'EXTRAKTION', color: '#00d8ff', icon: '◎' },
  { id: 'RESUPPLY', tile: TILE.RESUPPLY, label: 'AMMO-PAD', color: '#ffb300', icon: '▮' },
  { id: 'MED_PAD', tile: TILE.MED_PAD, label: 'MED-PAD', color: '#00e676', icon: '+' },
]);

const EDITOR_OBJECT_PALETTE = Object.freeze([
  { type: 'FORWARD_RELAY', label: 'FORWARD_RELAY', color: '#00e5ff', icon: '☍' },
  { type: 'MINE_GLUE', label: 'MINE_GLUE', color: '#ffab00', icon: '◉' },
  { type: 'MINE_PROX', label: 'MINE_PROX', color: '#ff5252', icon: '✹' },
  { type: 'AUTO_TURRET', label: 'AUTO_TURRET', color: '#f85149', icon: '⌖' },
  { type: 'EMP_PYLON', label: 'EMP_PYLON', color: '#a371f7', icon: '⚡' },
]);

const EDITOR_BRUSH_TOOLS = Object.freeze([
  { id: 'pen', label: '1x1 Stift', icon: '✎' },
  { id: 'road', label: 'Straße 4m', icon: '═' },
  { id: 'flood', label: 'Flood-Fill', icon: '▨' },
  { id: 'box', label: 'Rechteck', icon: '▭' },
  { id: 'circle', label: 'Kreis', icon: '◯' },
  { id: 'hex', label: 'Wabe', icon: '⬡' },
  { id: 'prefab', label: 'Prefab-Stempel', icon: '⊞' },
  { id: 'lasso', label: 'Lasso', icon: '⌖' },
]);

export function createEditorSystem() {
  let containerEl = null;
  let activeMode = 'arena'; // test | sector | arena | campaign
  let activeTab = 'env'; // env | rules | events | neutral
  let activeTool = 'pen'; // pen | box | circle | hex | road | flood | prefab | lasso
  let viewProjection = '2D_ORTHO'; // 2D_ORTHO | 3D_ISO
  let selectedTile = TILE.HIGH_WALL;
  let selectedObjectType = null;
  let symmetryMode = 'OFF'; // OFF | AXIS | POINT | HEX3
  let selectedPrefab = Object.keys(EDITOR_PREFABS_CATALOG)[0] ?? 'BUNKER_BASTION';
  let prefabRotation = 0;
  let grid = Array.from({ length: 40 }, () => new Array(40).fill(TILE.FLOOR));
  let placedObjects = [];
  let testMode = 'Trockenlauf'; // Trockenlauf | Szenario | Live-Debug
  let testSpeed = 1;
  let envSeason = Object.keys(SEASONS_CONFIG)[0] ?? 'TEMPERATE';
  let envWeather = Object.keys(EXTREME_WEATHER_CONFIG)[0] ?? 'CLEAR';
  let envDayNight = 'TAG';
  let envWindDir = 'NO';
  let envWindSpeed = 6;
  let enabledAirEvents = new Set(['AIRSTRIKE_RUN', 'SUPPLY_DROP']);
  let activeDoctrine = Object.keys(AI_DOCTRINES)[0] ?? 'BALANCED';
  let hoverCoords = { x: 0, z: 0 };
  let campaignScenarios = [];
  let campaignRewardScrap = 250;
  let statusMsg = 'Bereit.';
  let ctxRef = {};
  let initialized = false;

  function computeTuvResult() {
    return activeMode === 'sector'
      ? validateSectorFairness({ grid, usedBudget: Math.min(25, placedObjects.length + 6), trapRatio: 0.1 })
      : validateArenaMap({ grid });
  }

  function countNonFloorTiles() {
    let count = placedObjects.length;
    for (let z = 0; z < grid.length; z += 1) {
      for (let x = 0; x < (grid[z]?.length ?? 0); x += 1) {
        if (grid[z][x] !== TILE.FLOOR) count += 1;
      }
    }
    return count;
  }

  function setTileWithSymmetry(x, z, tileValue) {
    const h = grid.length;
    const w = grid[0]?.length ?? 40;
    const points = [[x, z]];
    if (symmetryMode === 'AXIS') {
      points.push([w - 1 - x, z]);
    } else if (symmetryMode === 'POINT') {
      points.push([w - 1 - x, h - 1 - z]);
    } else if (symmetryMode === 'HEX3') {
      const cx = (w - 1) / 2;
      const cz = (h - 1) / 2;
      const dx = x - cx;
      const dz = z - cz;
      for (const deg of [120, 240]) {
        const rad = (deg * Math.PI) / 180;
        const rx = Math.round(cx + dx * Math.cos(rad) - dz * Math.sin(rad));
        const rz = Math.round(cz + dx * Math.sin(rad) + dz * Math.cos(rad));
        points.push([rx, rz]);
      }
    }
    for (const [px, pz] of points) {
      if (grid[pz]?.[px] !== undefined) grid[pz][px] = tileValue;
    }
  }

  function applyShapeBrush(cx, cz, tool, tileValue) {
    const r = 2;
    for (let dz = -r; dz <= r; dz += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (tool === 'circle' && dx * dx + dz * dz > r * r) continue;
        if (tool === 'hex' && Math.abs(dx) + Math.abs(dz) > r + 1) continue;
        setTileWithSymmetry(cx + dx, cz + dz, tileValue);
      }
    }
  }

  function tileColor(t) {
    if (t === TILE.FLOOR) return '#141a22';
    if (t === TILE.WALL || t === TILE.HIGH_WALL) return '#484f58';
    if (t === TILE.LOW_WALL) return '#8b949e';
    if (t === TILE.BREACH_WALL) return '#d29922';
    if (t === TILE.JAMMER) return '#a371f7';
    if (t === TILE.BUSH) return '#238636';
    if (t === TILE.MUD) return '#6e4c2e';
    if (t === TILE.ICE) return '#58a6ff';
    if (t === TILE.START_ZONE) return '#1f6feb';
    if (t === TILE.EXTRACTION) return '#00d8ff';
    if (t === TILE.RESUPPLY) return '#ffb300';
    if (t === TILE.MED_PAD) return '#00e676';
    return '#2f81f7';
  }

  function drawGridCanvas() {
    const canvas = containerEl?.querySelector?.('#tw-editor-canvas');
    if (!canvas) return;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;
    const h = grid.length;
    const w = grid[0]?.length ?? 1;
    const cw = canvas.width;
    const ch = canvas.height;
    ctx2d.fillStyle = '#090d12';
    ctx2d.fillRect(0, 0, cw, ch);

    if (viewProjection === '3D_ISO') {
      const isoW = (cw * 0.86) / (w + h);
      const isoH = isoW * 0.55;
      const originX = cw * 0.5;
      const originY = 24;
      for (let z = 0; z < h; z += 1) {
        for (let x = 0; x < w; x += 1) {
          const t = grid[z][x];
          const sx = originX + (x - z) * isoW;
          const sy = originY + (x + z) * isoH;
          const elev = t === TILE.HIGH_WALL || t === TILE.WALL ? 8 : t === TILE.BREACH_WALL || t === TILE.LOW_WALL ? 4 : 0;
          ctx2d.fillStyle = tileColor(t);
          ctx2d.beginPath();
          ctx2d.moveTo(sx, sy - elev);
          ctx2d.lineTo(sx + isoW, sy + isoH - elev);
          ctx2d.lineTo(sx, sy + isoH * 2 - elev);
          ctx2d.lineTo(sx - isoW, sy + isoH - elev);
          ctx2d.closePath();
          ctx2d.fill();
        }
      }
    } else {
      const cellW = cw / w;
      const cellH = ch / h;
      for (let z = 0; z < h; z += 1) {
        for (let x = 0; x < w; x += 1) {
          ctx2d.fillStyle = tileColor(grid[z][x]);
          ctx2d.fillRect(x * cellW, z * cellH, Math.ceil(cellW), Math.ceil(cellH));
        }
      }
      ctx2d.strokeStyle = 'rgba(0, 216, 255, 0.08)';
      ctx2d.lineWidth = 0.7;
      for (let x = 0; x <= w; x += 4) {
        ctx2d.beginPath();
        ctx2d.moveTo(x * cellW, 0);
        ctx2d.lineTo(x * cellW, ch);
        ctx2d.stroke();
      }
      for (let z = 0; z <= h; z += 4) {
        ctx2d.beginPath();
        ctx2d.moveTo(0, z * cellH);
        ctx2d.lineTo(cw, z * cellH);
        ctx2d.stroke();
      }
      for (const obj of placedObjects) {
        const spec = EDITOR_OBJECT_PALETTE.find((o) => o.type === obj.type);
        ctx2d.fillStyle = spec?.color ?? '#00e5ff';
        ctx2d.beginPath();
        ctx2d.arc((obj.x + 0.5) * cellW, (obj.z + 0.5) * cellH, Math.max(4, cellW * 0.4), 0, Math.PI * 2);
        ctx2d.fill();
      }
    }
  }

  function render() {
    if (!containerEl) return;
    const tuv = computeTuvResult();
    const objectCount = countNonFloorTiles();
    const fpsGuaranteed = objectCount <= 2500;
    containerEl.innerHTML = `
      <div class="tw-panel">
        <div class="tw-panel-header">
          <div class="tw-panel-title">ARENA-, SEKTOR-, TEST- &amp; KAMPAGNEN-EDITOREN</div>
          <div class="tw-editor-topbar-meta">
            <button type="button" class="tw-btn" id="tw-ed-view-toggle">${viewProjection === '3D_ISO' ? '3D-ISOMETRISCH' : '2D-ORTHO'}</button>
            <select class="tw-select" id="tw-ed-sym" title="Symmetrie-Modus">
              <option value="OFF" ${symmetryMode === 'OFF' ? 'selected' : ''}>Sym: Aus</option>
              <option value="AXIS" ${symmetryMode === 'AXIS' ? 'selected' : ''}>Sym: Achsenspiegelung</option>
              <option value="POINT" ${symmetryMode === 'POINT' ? 'selected' : ''}>Sym: Punktspiegelung</option>
              <option value="HEX3" ${symmetryMode === 'HEX3' ? 'selected' : ''}>Sym: 3-Weg-Wabe</option>
            </select>
            <span class="tw-badge ${tuv.ok ? 'is-ok' : 'is-danger'}" id="tw-ed-tuv-badge">${tuv.ok ? '2D-BFS MAP-TÜV: OK' : '2D-BFS MAP-TÜV: FEHLER'}</span>
            <span class="tw-badge is-info" id="tw-ed-coords">X:${hoverCoords.x} Z:${hoverCoords.z} · OBJ:${objectCount} · ${fpsGuaranteed ? '60 FPS GARANTIERT' : 'HIGH LOAD'}</span>
            <button type="button" class="tw-btn tw-btn-primary" id="tw-ed-export">SPEICHERN &amp; EXPORT</button>
            <button type="button" class="tw-btn" id="tw-ed-back">← Zurück</button>
          </div>
        </div>
        <div class="tw-tab-bar">
          <button type="button" class="tw-tab-btn${activeMode === 'test' ? ' is-active' : ''}" data-ed-mode="test">5.1 Testarena (.test.json)</button>
          <button type="button" class="tw-tab-btn${activeMode === 'sector' ? ' is-active' : ''}" data-ed-mode="sector">5.2 Sektor (.sector.json)</button>
          <button type="button" class="tw-tab-btn${activeMode === 'arena' ? ' is-active' : ''}" data-ed-mode="arena">5.3 Voll-Arena (.arena.json)</button>
          <button type="button" class="tw-tab-btn${activeMode === 'campaign' ? ' is-active' : ''}" data-ed-mode="campaign">5.4 Campaign-Pack (.campaign.json)</button>
        </div>
        ${activeMode === 'campaign' ? renderCampaignBuilder() : renderGridEditor()}
        <div class="tw-badge is-info" id="tw-ed-status" style="margin-top:8px;">${statusMsg}</div>
      </div>
    `;
    drawGridCanvas();
  }

  function renderCampaignBuilder() {
    return `
      <div class="tw-grid-2">
        <div class="tw-card">
          <strong>CAMPAIGN-PACK-BUILDER (3–5 Szenarien)</strong>
          <div style="display:flex;gap:6px;margin-top:6px;">
            <button type="button" class="tw-btn" id="tw-camp-add">+ Szenario hinzufügen</button>
            <span>Anzahl: ${campaignScenarios.length} / 5</span>
          </div>
          <label>Abschluss-Scrap (150–400):
            <input type="range" min="150" max="400" step="25" value="${campaignRewardScrap}" id="tw-camp-scrap" />
            <strong>${campaignRewardScrap} Scrap</strong>
          </label>
        </div>
        <div class="tw-card">
          <strong>SZENARIEN-LISTE</strong>
          ${campaignScenarios.map((s, i) => `<div>${i + 1}. ${s.arenaId} — ${s.doctrine} (${s.weather})</div>`).join('') || '<div class="tw-card-desc">Noch keine Szenarien verknüpft.</div>'}
        </div>
      </div>
    `;
  }

  function renderGridEditor() {
    return `
      <div class="tw-editor-layout">
        <div class="tw-panel tw-editor-leftbar">
          <strong>PINSEL &amp; MAKROS</strong>
          <div class="tw-editor-brush-grid">
            ${EDITOR_BRUSH_TOOLS.map((b) => `<button type="button" class="tw-tab-btn${activeTool === b.id ? ' is-active' : ''}" data-ed-tool="${b.id}"><span>${b.icon}</span> ${b.label}</button>`).join('')}
          </div>
          <div class="tw-card" style="padding:8px;">
            <strong>PREFAB-STEMPEL</strong>
            <select class="tw-select" id="tw-ed-prefab">
              ${Object.keys(EDITOR_PREFABS_CATALOG).map((k) => `<option value="${k}" ${selectedPrefab === k ? 'selected' : ''}>${k}</option>`).join('')}
            </select>
            <button type="button" class="tw-btn" id="tw-ed-rotate-prefab">Rotieren (${prefabRotation * 90}°)</button>
          </div>
          <div class="tw-card" style="padding:8px;">
            <strong>KACHEL-PALETTE</strong>
            <div class="tw-editor-palette-grid">
              ${EDITOR_TILE_PALETTE.map((t) => `
                <button type="button" class="tw-tab-btn${!selectedObjectType && selectedTile === t.tile ? ' is-active' : ''}" data-ed-tile="${t.tile}">
                  <span class="tw-tile-swatch" style="background:${t.color};">${t.icon}</span> ${t.label}
                </button>
              `).join('')}
            </div>
            <strong style="margin-top:6px;display:block;">TAKTISCHE OBJEKTE</strong>
            <div class="tw-editor-palette-grid">
              ${EDITOR_OBJECT_PALETTE.map((o) => `
                <button type="button" class="tw-tab-btn${selectedObjectType === o.type ? ' is-active' : ''}" data-ed-obj="${o.type}">
                  <span class="tw-tile-swatch" style="background:${o.color};">${o.icon}</span> ${o.label}
                </button>
              `).join('')}
            </div>
          </div>
          <div style="display:flex;gap:4px;">
            <button type="button" class="tw-btn tw-btn-ok" id="tw-ed-tuv">2D-BFS TÜV</button>
            <button type="button" class="tw-btn" id="tw-ed-gen-base">Basis generieren</button>
          </div>
        </div>
        <div class="tw-editor-canvas-wrap">
          <canvas id="tw-editor-canvas" class="tw-editor-canvas" width="540" height="470"></canvas>
        </div>
        <div class="tw-panel tw-editor-rightbar">
          <div class="tw-tab-bar">
            <button type="button" class="tw-tab-btn${activeTab === 'env' ? ' is-active' : ''}" data-ed-tab="env">UMWELT</button>
            <button type="button" class="tw-tab-btn${activeTab === 'events' ? ' is-active' : ''}" data-ed-tab="events">EVENTS</button>
            <button type="button" class="tw-tab-btn${activeTab === 'rules' ? ' is-active' : ''}" data-ed-tab="rules">REGELN</button>
            <button type="button" class="tw-tab-btn${activeTab === 'neutral' ? ' is-active' : ''}" data-ed-tab="neutral">DOKTRIN</button>
          </div>
          ${renderRightTab()}
        </div>
      </div>
    `;
  }

  function renderRightTab() {
    if (activeTab === 'env') {
      return `
        <div class="tw-card">
          <strong>UMWELT- &amp; WETTER-SKRIPT</strong>
          <label>Saison: <select class="tw-select" id="tw-ed-season">${Object.keys(SEASONS_CONFIG).map((s) => `<option value="${s}" ${envSeason === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
          <label>Wetter: <select class="tw-select" id="tw-ed-weather">${Object.keys(EXTREME_WEATHER_CONFIG).map((w) => `<option value="${w}" ${envWeather === w ? 'selected' : ''}>${w}</option>`).join('')}</select></label>
          <label>Tag/Nacht-Zyklus:
            <select class="tw-select" id="tw-ed-daynight">
              ${['TAG', 'DÄMMERUNG', 'NACHT'].map((dn) => `<option value="${dn}" ${envDayNight === dn ? 'selected' : ''}>${dn}</option>`).join('')}
            </select>
          </label>
          <label>Windvektor:
            <select class="tw-select" id="tw-ed-wind">
              ${['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'].map((d) => `<option value="${d}" ${envWindDir === d ? 'selected' : ''}>${d} (${envWindSpeed} m/s)</option>`).join('')}
            </select>
          </label>
        </div>
      `;
    }
    if (activeTab === 'events') {
      return `
        <div class="tw-card">
          <strong>LUFT- &amp; BODEN-EVENTS</strong>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
            ${Object.keys(AIR_EVENTS_CONFIG).map((ev) => `
              <button type="button" class="tw-tab-btn${enabledAirEvents.has(ev) ? ' is-active' : ''}" data-ed-air-event="${ev}">
                ${ev === 'AIRSTRIKE_RUN' ? '✈' : '📦'} ${ev}
              </button>
            `).join('')}
          </div>
          <div class="tw-card-desc" style="margin-top:6px;">Boden: ${Object.keys(GROUND_EVENTS_CONFIG).join(', ')}</div>
        </div>
      `;
    }
    if (activeTab === 'rules') {
      return `
        <div class="tw-card">
          <strong>MATCH-REGELN &amp; TEST-MODUS</strong>
          <div>ammoMultiplier: 0.5x | 1x | 3x | ∞</div>
          <div>startHpScale: 50–200%</div>
          ${activeMode === 'test' ? `
            <label style="margin-top:6px;display:block;">Test-Modus:
              <select class="tw-select" id="tw-ed-test-mode">
                ${['Trockenlauf', 'Szenario', 'Live-Debug'].map((m) => `<option value="${m}" ${testMode === m ? 'selected' : ''}>${m}</option>`).join('')}
              </select>
            </label>
            <div>Zeitlupe: ${testSpeed}x</div>
          ` : ''}
        </div>
      `;
    }
    return `
      <div class="tw-card">
        <strong>KI-DOKTRIN &amp; NEUTRALE</strong>
        <label>KI-Doktrin:
          <select class="tw-select" id="tw-ed-doctrine">
            ${Object.keys(AI_DOCTRINES).map((d) => `<option value="${d}" ${activeDoctrine === d ? 'selected' : ''}>${d}</option>`).join('')}
          </select>
        </label>
        <div class="tw-card-desc" style="margin-top:6px;">Klick auf Kachel/Objekt links, dann Canvas zeichnen. [R] dreht Prefabs.</div>
      </div>
    `;
  }

  function bindEvents(el) {
    if (!el || el.__twEdBound) return;
    el.__twEdBound = true;

    el.addEventListener('click', (e) => {
      if (e.target.id === 'tw-ed-back') {
        ctxRef.onBack?.();
        return;
      }
      if (e.target.id === 'tw-ed-view-toggle') {
        viewProjection = viewProjection === '2D_ORTHO' ? '3D_ISO' : '2D_ORTHO';
        render();
        return;
      }
      if (e.target.id === 'tw-ed-rotate-prefab') {
        prefabRotation = (prefabRotation + 1) % 4;
        render();
        return;
      }
      const modeBtn = e.target.closest?.('[data-ed-mode]');
      if (modeBtn) {
        activeMode = modeBtn.getAttribute('data-ed-mode');
        render();
        return;
      }
      const toolBtn = e.target.closest?.('[data-ed-tool]');
      if (toolBtn) {
        activeTool = toolBtn.getAttribute('data-ed-tool');
        selectedObjectType = null;
        render();
        return;
      }
      const tileBtn = e.target.closest?.('[data-ed-tile]');
      if (tileBtn) {
        selectedTile = parseInt(tileBtn.getAttribute('data-ed-tile'), 10);
        selectedObjectType = null;
        render();
        return;
      }
      const objBtn = e.target.closest?.('[data-ed-obj]');
      if (objBtn) {
        selectedObjectType = objBtn.getAttribute('data-ed-obj');
        render();
        return;
      }
      const airBtn = e.target.closest?.('[data-ed-air-event]');
      if (airBtn) {
        const ev = airBtn.getAttribute('data-ed-air-event');
        if (enabledAirEvents.has(ev)) enabledAirEvents.delete(ev);
        else enabledAirEvents.add(ev);
        render();
        return;
      }
      const tabBtn = e.target.closest?.('[data-ed-tab]');
      if (tabBtn) {
        activeTab = tabBtn.getAttribute('data-ed-tab');
        render();
        return;
      }
      if (e.target.id === 'tw-ed-gen-base') {
        const gen = generateArena({ width: grid[0]?.length ?? 40, height: grid.length, seed: Date.now() % 100000 });
        grid = gen.grid;
        placedObjects = [];
        statusMsg = 'Basis-Arena generiert.';
        render();
        return;
      }
      if (e.target.id === 'tw-ed-tuv') {
        const res = computeTuvResult();
        statusMsg = res.ok ? 'TÜV BESTANDEN (2D-BFS OK)' : res.errors.join(' ');
        render();
        return;
      }
      if (e.target.id === 'tw-camp-add' && campaignScenarios.length < 5) {
        campaignScenarios.push({
          arenaId: `custom_${campaignScenarios.length + 1}`,
          doctrine: activeDoctrine,
          weather: envWeather,
        });
        render();
        return;
      }
      if (e.target.id === 'tw-ed-export') {
        const doc = activeMode === 'campaign'
          ? { name: 'custom_campaign', scenarios: campaignScenarios, rewardScrap: campaignRewardScrap }
          : {
              name: `custom_${activeMode}`,
              grid,
              placedObjects,
              environment: { season: envSeason, weather: envWeather, dayNight: envDayNight, windDir: envWindDir },
              airEvents: [...enabledAirEvents],
              doctrine: activeDoctrine,
            };
        const exported = exportEditorDocument(activeMode, doc);
        ctxRef.onDownloadText?.(exported.filename, exported.json);
        statusMsg = `Exportiert: ${exported.filename}`;
        render();
      }
    });

    el.addEventListener('change', (e) => {
      if (e.target.id === 'tw-ed-sym') {
        symmetryMode = e.target.value;
        render();
      }
      if (e.target.id === 'tw-ed-prefab') selectedPrefab = e.target.value;
      if (e.target.id === 'tw-ed-season') envSeason = e.target.value;
      if (e.target.id === 'tw-ed-weather') envWeather = e.target.value;
      if (e.target.id === 'tw-ed-daynight') envDayNight = e.target.value;
      if (e.target.id === 'tw-ed-wind') envWindDir = e.target.value;
      if (e.target.id === 'tw-ed-doctrine') activeDoctrine = e.target.value;
      if (e.target.id === 'tw-ed-test-mode') testMode = e.target.value;
      if (e.target.id === 'tw-camp-scrap') {
        campaignRewardScrap = parseInt(e.target.value, 10);
        render();
      }
    });

    el.addEventListener('mousemove', (e) => {
      if (e.target.id !== 'tw-editor-canvas') return;
      const rect = e.target.getBoundingClientRect();
      hoverCoords = {
        x: Math.max(0, Math.min((grid[0]?.length ?? 40) - 1, Math.floor(((e.clientX - rect.left) / rect.width) * (grid[0]?.length ?? 40)))),
        z: Math.max(0, Math.min(grid.length - 1, Math.floor(((e.clientY - rect.top) / rect.height) * grid.length))),
      };
      const coordEl = el.querySelector('#tw-ed-coords');
      if (coordEl) {
        const objCount = countNonFloorTiles();
        coordEl.textContent = `X:${hoverCoords.x} Z:${hoverCoords.z} · OBJ:${objCount} · ${objCount <= 2500 ? '60 FPS GARANTIERT' : 'HIGH LOAD'}`;
      }
    });

    el.addEventListener('mousedown', (e) => {
      if (e.target.id !== 'tw-editor-canvas') return;
      const rect = e.target.getBoundingClientRect();
      const gx = Math.floor(((e.clientX - rect.left) / rect.width) * (grid[0]?.length ?? 40));
      const gz = Math.floor(((e.clientY - rect.top) / rect.height) * grid.length);
      if (selectedObjectType) {
        placedObjects.push({ type: selectedObjectType, x: gx, z: gz });
      } else if (activeTool === 'flood') {
        applyFloodFill(grid, gx, gz, selectedTile);
      } else if (activeTool === 'prefab') {
        stampPrefab(grid, selectedPrefab, gx, gz, prefabRotation);
      } else if (activeTool === 'road') {
        applyLineRoadBrush(grid, Math.max(0, gx - 4), gz, Math.min((grid[0]?.length ?? 40) - 1, gx + 4), gz);
      } else if (activeTool === 'box' || activeTool === 'circle' || activeTool === 'hex') {
        applyShapeBrush(gx, gz, activeTool, selectedTile);
      } else {
        setTileWithSymmetry(gx, gz, selectedTile);
      }
      drawGridCanvas();
      const badgeEl = el.querySelector('#tw-ed-tuv-badge');
      if (badgeEl) {
        const tuv = computeTuvResult();
        badgeEl.className = `tw-badge ${tuv.ok ? 'is-ok' : 'is-danger'}`;
        badgeEl.textContent = tuv.ok ? '2D-BFS MAP-TÜV: OK' : '2D-BFS MAP-TÜV: FEHLER';
      }
    });
  }

  return {
    init(ctx = {}) {
      ctxRef = ctx;
      containerEl = ctx.container ?? null;
      if (containerEl) {
        bindEvents(containerEl);
        render();
      }
      initialized = true;
    },
    mount(container) {
      containerEl = container;
      if (containerEl) {
        bindEvents(containerEl);
        render();
      }
    },
    update() {},
    exportState() {
      return {
        initialized,
        activeMode,
        activeTool,
        viewProjection,
        symmetryMode,
        gridWidth: grid[0]?.length ?? 0,
        gridHeight: grid.length,
        placedObjectCount: placedObjects.length,
        tuvOk: computeTuvResult().ok,
      };
    },
    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      if (snapshot.activeMode) activeMode = snapshot.activeMode;
      if (snapshot.activeTool) activeTool = snapshot.activeTool;
      if (snapshot.viewProjection) viewProjection = snapshot.viewProjection;
      if (snapshot.symmetryMode) symmetryMode = snapshot.symmetryMode;
    },
    dispose() {
      containerEl = null;
      initialized = false;
    },
  };
}

export const editorSystem = createEditorSystem();
export const init = (ctx) => editorSystem.init(ctx);
export const update = (dt, ctx) => editorSystem.update(dt, ctx);
export const exportState = () => editorSystem.exportState();
export const importState = (s) => editorSystem.importState(s);
export const dispose = () => editorSystem.dispose();
