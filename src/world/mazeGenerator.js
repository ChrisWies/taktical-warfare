/**
 * TACTICAL WARFARE (v1.4-final) — Deterministic Arena / Maze Generator
 * Source: docs/specs/02_SPEC_ARENA_WORLD_RENDERER.md §8
 * Default mode: `semi` (3–5 non-overlapping blocks, 10–15 LOW_WALL, 2–3 COLUMN_SPAWN,
 * deep startZone, extractionPoint, guaranteed 2D-BFS connectivity).
 */

import { TILE, TILE_PROPERTIES } from './arenaRegistry.js';

function hashSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (seed >>> 0) || 1337;
  }
  const str = String(seed ?? 1337);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1337;
}

export function createRng(seed = 1337) {
  let state = hashSeed(seed);
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, min, max) {
  if (max <= min) return min;
  return min + Math.floor(rng() * (max - min + 1));
}

function parseSize(size) {
  if (Array.isArray(size)) {
    const w = Math.max(20, Math.min(400, Math.floor(size[0] ?? 50)));
    const h = Math.max(20, Math.min(400, Math.floor(size[1] ?? w)));
    return [w, h];
  }
  const s = Math.max(20, Math.min(400, Math.floor(size ?? 50)));
  return [s, s];
}

function createGrid(w, h) {
  return {
    grid: Array.from({ length: h }, () => new Uint8Array(w).fill(TILE.FLOOR)),
    ceilingMask: Array.from({ length: h }, () => new Uint8Array(w)),
  };
}

function addPerimeter(grid, w, h) {
  for (let x = 0; x < w; x += 1) {
    grid[0][x] = TILE.WALL;
    grid[h - 1][x] = TILE.WALL;
  }
  for (let z = 0; z < h; z += 1) {
    grid[z][0] = TILE.WALL;
    grid[z][w - 1] = TILE.WALL;
  }
}

function rectsOverlap(a, b, pad = 1) {
  return !(
    a.x + a.w + pad <= b.x ||
    b.x + b.w + pad <= a.x ||
    a.z + a.h + pad <= b.z ||
    b.z + b.h + pad <= a.z
  );
}

function isWalkableForBfs(tileId) {
  return Boolean(TILE_PROPERTIES[tileId]?.walkable);
}

export function bfsReachable(grid, startX, startZ) {
  const h = grid.length;
  const w = grid[0].length;
  const visited = Array.from({ length: h }, () => new Uint8Array(w));
  const sx = Math.max(0, Math.min(w - 1, Math.floor(startX)));
  const sz = Math.max(0, Math.min(h - 1, Math.floor(startZ)));
  const queue = [[sx, sz]];
  visited[sz][sx] = 1;
  let head = 0;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (head < queue.length) {
    const [cx, cz] = queue[head++];
    for (let i = 0; i < 4; i += 1) {
      const nx = cx + dirs[i][0];
      const nz = cz + dirs[i][1];
      if (nx < 0 || nz < 0 || nx >= w || nz >= h || visited[nz][nx]) continue;
      if (!isWalkableForBfs(grid[nz][nx])) continue;
      visited[nz][nx] = 1;
      queue.push([nx, nz]);
    }
  }
  return visited;
}

function carveCorridor(grid, x0, z0, x1, z1) {
  const h = grid.length;
  const w = grid[0].length;
  let cx = Math.max(1, Math.min(w - 2, Math.floor(x0)));
  let cz = Math.max(1, Math.min(h - 2, Math.floor(z0)));
  const tx = Math.max(1, Math.min(w - 2, Math.floor(x1)));
  const tz = Math.max(1, Math.min(h - 2, Math.floor(z1)));

  const setOpen = (x, z) => {
    if (x > 0 && x < w - 1 && z > 0 && z < h - 1) {
      if (grid[z][x] !== TILE.START_ZONE && grid[z][x] !== TILE.EXTRACTION) {
        grid[z][x] = TILE.FLOOR;
      }
    }
  };

  while (cx !== tx) {
    setOpen(cx, cz);
    setOpen(cx, cz + 1);
    cx += cx < tx ? 1 : -1;
  }
  while (cz !== tz) {
    setOpen(cx, cz);
    setOpen(cx + 1, cz);
    cz += cz < tz ? 1 : -1;
  }
  setOpen(tx, tz);
}

function ensureColumnAdjacentReachable(grid, visited, cx, cz, startX, startZ) {
  const h = grid.length;
  const w = grid[0].length;
  const neighbors = [[cx + 1, cz], [cx - 1, cz], [cx, cz + 1], [cx, cz - 1]];
  for (const [nx, nz] of neighbors) {
    if (nx > 0 && nz > 0 && nx < w - 1 && nz < h - 1 && visited[nz][nx]) {
      return false;
    }
  }
  carveCorridor(grid, startX, startZ, Math.max(1, cx - 1), cz);
  return true;
}

export function getHexMetrics(width, height) {
  const cx = width * 0.5;
  const cz = height * 0.5;
  const rxOuter = Math.max(4, width * 0.49);
  const rzOuter = Math.max(4, Math.min(height * 0.485, rxOuter * 0.92));
  const wallThickness = Math.max(1.35, Math.min(2.2, Math.min(width, height) * 0.04));
  const rxInner = Math.max(2, rxOuter - wallThickness);
  const rzInner = Math.max(2, rzOuter - wallThickness * 0.92);
  return { cx, cz, rxOuter, rzOuter, rxInner, rzInner, wallThickness };
}

export function hexNormDist(px, pz, cx, cz, rx, rz) {
  const dx = Math.abs(px - cx) / rx;
  const dz = Math.abs(pz - cz) / rz;
  return Math.max(dz, dx + 0.5 * dz);
}

export function getHexVerticesWorld(width, height, inset = 0) {
  const { cx, cz, rxOuter, rzOuter } = getHexMetrics(width, height);
  const rx = Math.max(1, rxOuter - inset);
  const rz = Math.max(1, rzOuter - inset);
  return [
    { x: cx - 0.5 * rx, z: cz - rz },
    { x: cx + 0.5 * rx, z: cz - rz },
    { x: cx + rx, z: cz },
    { x: cx + 0.5 * rx, z: cz + rz },
    { x: cx - 0.5 * rx, z: cz + rz },
    { x: cx - rx, z: cz },
  ];
}

export function applyHexPerimeter(grid, w, h) {
  const { cx, cz, rxOuter, rzOuter, rxInner, rzInner } = getHexMetrics(w, h);
  const innerOutside = Array.from({ length: h }, () => new Uint8Array(w));
  for (let z = 0; z < h; z += 1) {
    for (let x = 0; x < w; x += 1) {
      const dIn = hexNormDist(x + 0.5, z + 0.5, cx, cz, rxInner, rzInner);
      if (dIn > 1.0) {
        grid[z][x] = TILE.WALL;
        innerOutside[z][x] = 1;
      }
    }
  }

  const hexVoidMask = Array.from({ length: h }, () => new Uint8Array(w));
  for (let z = 0; z < h; z += 1) {
    for (let x = 0; x < w; x += 1) {
      const dOut = hexNormDist(x + 0.5, z + 0.5, cx, cz, rxOuter, rzOuter);
      if (dOut <= 1.0) continue;
      let allNeighborsOutside = true;
      for (let dz = -1; dz <= 1 && allNeighborsOutside; dz += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          const nz = z + dz;
          if (nx >= 0 && nz >= 0 && nx < w && nz < h && !innerOutside[nz][nx]) {
            allNeighborsOutside = false;
            break;
          }
        }
      }
      if (allNeighborsOutside) {
        hexVoidMask[z][x] = 1;
      }
    }
  }
  return hexVoidMask;
}

export function generateArena({
  mode = 'semi',
  seed = 1337,
  size = 50,
  startEdge = 'SOUTH',
  extractionFixed = true,
  layout = null,
  symmetricHomeZones = true,
} = {}) {
  const effectiveMode = layout || mode || 'semi';
  const [width, height] = parseSize(size);
  const numericSeed = hashSeed(seed);
  const rng = createRng(numericSeed);
  const winRng = createRng((hashSeed(numericSeed) ^ 0x517cc1b7) >>> 0);
  const medRng = createRng((hashSeed(numericSeed) ^ 0x9e3779b9) >>> 0);
  const { grid, ceilingMask } = createGrid(width, height);
  const isHex = effectiveMode === 'hex';
  const hexMetrics = isHex ? getHexMetrics(width, height) : null;
  let hexVoidMask = null;

  if (isHex) {
    hexVoidMask = applyHexPerimeter(grid, width, height);
  } else {
    addPerimeter(grid, width, height);
  }

  const isInsideHexPlayable = (x, z, maxNorm = 0.96) => {
    if (!isHex || !hexMetrics) return true;
    return hexNormDist(x + 0.5, z + 0.5, hexMetrics.cx, hexMetrics.cz, hexMetrics.rxInner, hexMetrics.rzInner) <= maxNorm;
  };

  // Deep startZone & mirrored enemyHomeZone ("Spielfeld"), kept strictly inside hex bounds
  const minPlayZ = isHex && hexMetrics ? Math.max(1, Math.ceil(hexMetrics.cz - hexMetrics.rzInner + 0.5)) : 1;
  const maxPlayZ = isHex && hexMetrics ? Math.min(height - 2, Math.floor(hexMetrics.cz + hexMetrics.rzInner - 0.5)) : height - 2;
  const halfDepth = Math.floor(height / 2);
  const zoneDepth = Math.max(5, Math.min(isHex ? 16 : 20, Math.round(halfDepth * (width >= 90 ? 0.22 : 0.28))));
  const zoneWidth = Math.max(10, Math.round(width * (isHex ? 0.36 : 0.42)));
  const zoneX0 = Math.floor((width - zoneWidth) / 2);
  const zoneX1 = zoneX0 + zoneWidth - 1;
  const isNorthStart = startEdge === 'NORTH';
  const zoneZ0 = isNorthStart ? minPlayZ : maxPlayZ - zoneDepth + 1;
  const zoneZ1 = isNorthStart ? minPlayZ + zoneDepth - 1 : maxPlayZ;

  for (let z = zoneZ0; z <= zoneZ1; z += 1) {
    for (let x = zoneX0; x <= zoneX1; x += 1) {
      if (grid[z][x] !== TILE.WALL && isInsideHexPlayable(x, z, 0.98)) {
        grid[z][x] = TILE.START_ZONE;
      }
    }
  }
  const startZone = {
    x0: zoneX0,
    z0: zoneZ0,
    x1: zoneX1,
    z1: zoneZ1,
    cx: (zoneX0 + zoneX1 + 1) / 2,
    cz: (zoneZ0 + zoneZ1 + 1) / 2,
  };

  const enemyZ0 = isNorthStart ? maxPlayZ - zoneDepth + 1 : minPlayZ;
  const enemyZ1 = isNorthStart ? maxPlayZ : minPlayZ + zoneDepth - 1;
  const enemyHomeZone = {
    x0: zoneX0,
    z0: enemyZ0,
    x1: zoneX1,
    z1: enemyZ1,
    cx: (zoneX0 + zoneX1 + 1) / 2,
    cz: (enemyZ0 + enemyZ1 + 1) / 2,
    active: Boolean(symmetricHomeZones),
  };

  // Extraction pad at opposite edge (3x3)
  const extSize = 3;
  const extCenterX = extractionFixed
    ? Math.floor(width / 2)
    : randInt(rng, Math.floor(width * 0.3), Math.floor(width * 0.7));
  const extX0 = Math.max(2, Math.min(width - 2 - extSize, extCenterX - 1));
  const extZ0 = isNorthStart ? Math.min(height - 2 - extSize, maxPlayZ - extSize) : Math.max(2, minPlayZ + 1);
  for (let z = extZ0; z < extZ0 + extSize; z += 1) {
    for (let x = extX0; x < extX0 + extSize; x += 1) {
      if (grid[z][x] !== TILE.WALL) {
        grid[z][x] = TILE.EXTRACTION;
      }
    }
  }
  const extractionPoint = {
    x: extX0 + extSize / 2,
    z: extZ0 + extSize / 2,
    x0: extX0,
    z0: extZ0,
    x1: extX0 + extSize - 1,
    z1: extZ0 + extSize - 1,
  };

  // Protected zones where blocks must not spawn
  const startGuard = {
    x: 1,
    z: isNorthStart ? 1 : Math.max(1, zoneZ0 - 2),
    w: width - 2,
    h: zoneDepth + 3,
  };
  const extractGuard = {
    x: extX0 - 2,
    z: extZ0 - 2,
    w: extSize + 4,
    h: extSize + 4,
  };
  const enemyGuard = symmetricHomeZones
    ? {
        x: Math.max(1, zoneX0 - 1),
        z: Math.max(1, enemyZ0 - 1),
        w: Math.min(width - 2, zoneWidth + 2),
        h: Math.min(height - 2, zoneDepth + 2),
      }
    : null;

  const isLarge = width >= 90;
  const areaRatio = (width * height) / 2500;
  const blocks = [];
  const baseBlockTarget =
    effectiveMode === 'open'
      ? 2
      : effectiveMode === 'rooms'
        ? 4
        : randInt(rng, 3, 5);
  const blockTarget = isLarge
    ? Math.min(72, Math.round(10 + width * 0.16))
    : baseBlockTarget;
  const minBlockSize = width < 30 ? 4 : isLarge ? 6 : 5;
  const maxBlockSize = width < 30 ? 6 : isLarge ? Math.min(16, Math.floor(width * 0.10)) : Math.min(10, Math.floor(width * 0.22));
  const blockPad = isLarge ? 5 : 2;
  const playZMin = isNorthStart ? zoneZ1 + 3 : extZ0 + extSize + 2;
  const playZMax = isNorthStart ? extZ0 - 2 : zoneZ0 - 3;

  const isWallTile = (t) => t === TILE.WALL || t === TILE.HIGH_WALL || t === TILE.CORE_WALL;

  const placeBlock = (bx, bz, bw, bh) => {
    const rect = { x: bx, z: bz, w: bw, h: bh };
    if (bx < 3 || bz < playZMin || bx + bw > width - 3 || bz + bh > playZMax) return false;
    if (rectsOverlap(rect, startGuard, isLarge ? 2 : 1)) return false;
    if (rectsOverlap(rect, extractGuard, isLarge ? 2 : 1)) return false;
    if (enemyGuard && rectsOverlap(rect, enemyGuard, isLarge ? 2 : 1)) return false;
    if (blocks.some((other) => rectsOverlap(rect, other, blockPad))) return false;
    if (
      isHex && (
        !isInsideHexPlayable(bx, bz, 0.90) ||
        !isInsideHexPlayable(bx + bw - 1, bz, 0.90) ||
        !isInsideHexPlayable(bx, bz + bh - 1, 0.90) ||
        !isInsideHexPlayable(bx + bw - 1, bz + bh - 1, 0.90)
      )
    ) {
      return false;
    }

    blocks.push(rect);
    const makeBunkerRoom = effectiveMode === 'rooms'
      || (isLarge ? rng() < 0.45 : (blocks.length <= 2 && bw >= 5 && bh >= 5));
    if (makeBunkerRoom) {
      for (let z = bz; z < bz + bh; z += 1) {
        for (let x = bx; x < bx + bw; x += 1) {
          const isBorder = x === bx || x === bx + bw - 1 || z === bz || z === bz + bh - 1;
          grid[z][x] = isBorder ? TILE.WALL : TILE.CEILING;
          if (!isBorder) ceilingMask[z][x] = 1;
        }
      }
      // Wide open doorways (3-4 tiles wide) on all 4 sides so squads and tanks never jam
      const midX = bx + Math.floor(bw / 2);
      const midZ = bz + Math.floor(bh / 2);
      const doorXStart = bw >= 10 ? midX - 2 : midX - 1;
      const doorXEnd = Math.min(bx + bw - 2, midX + 1);
      const doorZStart = bh >= 10 ? midZ - 2 : midZ - 1;
      const doorZEnd = Math.min(bz + bh - 2, midZ + 1);

      for (let x = Math.max(bx + 1, doorXStart); x <= doorXEnd; x += 1) {
        grid[bz][x] = TILE.CEILING;
        ceilingMask[bz][x] = 1;
        grid[bz + bh - 1][x] = TILE.CEILING;
        ceilingMask[bz + bh - 1][x] = 1;
      }
      for (let z = Math.max(bz + 1, doorZStart); z <= doorZEnd; z += 1) {
        grid[z][bx] = TILE.CEILING;
        ceilingMask[z][bx] = 1;
        grid[z][bx + bw - 1] = TILE.CEILING;
        ceilingMask[z][bx + bw - 1] = 1;
      }
      // Preserve legacy primary RNG stream across seeds (0x0 -> north window coin flip)
      if (bw >= 7 && grid[bz][bx + bw - 2] === TILE.WALL) {
        rng();
      }
      // P5a: Place 2-3 intact TILE.WINDOW per building (3-4 for large bw>=9 || bh>=9) across different walls
      const isLargeBldg = bw >= 9 || bh >= 9;
      const targetWindows = isLargeBldg ? (winRng() > 0.5 ? 4 : 3) : (winRng() > 0.5 ? 3 : 2);
      const wallCandidates = { N: [], S: [], W: [], E: [] };
      for (let x = bx + 1; x <= bx + bw - 2; x += 1) {
        if (grid[bz][x] === TILE.WALL) wallCandidates.N.push([x, bz]);
        if (grid[bz + bh - 1][x] === TILE.WALL) wallCandidates.S.push([x, bz + bh - 1]);
      }
      for (let z = bz + 1; z <= bz + bh - 2; z += 1) {
        if (grid[z][bx] === TILE.WALL) wallCandidates.W.push([bx, z]);
        if (grid[z][bx + bw - 1] === TILE.WALL) wallCandidates.E.push([bx + bw - 1, z]);
      }
      const wallOrder = ['S', 'N', 'E', 'W'];
      let placedWindows = 0;
      for (let round = 0; round < 3 && placedWindows < targetWindows; round += 1) {
        for (const side of wallOrder) {
          if (placedWindows >= targetWindows) break;
          const list = wallCandidates[side];
          if (list.length === 0) continue;
          const pickIdx = Math.floor(winRng() * list.length);
          const [wx, wz] = list.splice(pickIdx, 1)[0];
          if (grid[wz][wx] === TILE.WALL) {
            grid[wz][wx] = TILE.WINDOW;
            placedWindows += 1;
          }
        }
      }
    } else {
      for (let z = bz; z < bz + bh; z += 1) {
        for (let x = bx; x < bx + bw; x += 1) {
          grid[z][x] = TILE.WALL;
        }
      }
    }
    return true;
  };

  if (isLarge) {
    // Stratified sector pass so structures populate outer flanks, corners, and center evenly
    const gridCols = width >= 260 ? 6 : 4;
    const gridRows = height >= 260 ? 6 : 4;
    const cellW = Math.floor((width - 6) / gridCols);
    const cellH = Math.floor(Math.max(10, playZMax - playZMin) / gridRows);
    for (let sr = 0; sr < gridRows && blocks.length < blockTarget; sr += 1) {
      for (let sc = 0; sc < gridCols && blocks.length < blockTarget; sc += 1) {
        const sx0 = 3 + sc * cellW;
        const sz0 = playZMin + sr * cellH;
        for (let t = 0; t < 6; t += 1) {
          const bw = randInt(rng, minBlockSize, Math.min(maxBlockSize, Math.max(minBlockSize, cellW - 2)));
          const bh = randInt(rng, minBlockSize, Math.min(maxBlockSize, Math.max(minBlockSize, cellH - 2)));
          const bx = randInt(rng, sx0, Math.max(sx0, sx0 + cellW - bw));
          const bz = randInt(rng, sz0, Math.max(sz0, sz0 + cellH - bh));
          if (placeBlock(bx, bz, bw, bh)) break;
        }
      }
    }
  }

  const maxBlockAttempts = isLarge ? 900 : 180;
  for (let attempt = 0; attempt < maxBlockAttempts && blocks.length < blockTarget; attempt += 1) {
    const bw = randInt(rng, minBlockSize, maxBlockSize);
    const bh = randInt(rng, minBlockSize, maxBlockSize);
    const bx = randInt(rng, 3, width - 3 - bw);
    const zUpper = playZMax - bh;
    if (zUpper <= playZMin) break;
    const bz = randInt(rng, playZMin, zUpper);
    placeBlock(bx, bz, bw, bh);
  }

  // Fallback guarantee: at least 3 blocks in semi mode
  if (effectiveMode === 'semi' && blocks.length < 3) {
    const fallbackPositions = [
      { x: 4, z: Math.floor(height * 0.42), w: minBlockSize, h: minBlockSize },
      { x: width - 4 - minBlockSize, z: Math.floor(height * 0.42), w: minBlockSize, h: minBlockSize },
      { x: Math.floor((width - minBlockSize) / 2), z: Math.floor(height * 0.25), w: minBlockSize, h: minBlockSize },
    ];
    for (const r of fallbackPositions) {
      if (blocks.length >= 3) break;
      if (blocks.some((other) => rectsOverlap(r, other, 1))) continue;
      if (rectsOverlap(r, startGuard, 0) || rectsOverlap(r, extractGuard, 0)) continue;
      blocks.push(r);
      for (let z = r.z; z < r.z + r.h; z += 1) {
        for (let x = r.x; x < r.x + r.w; x += 1) {
          grid[z][x] = TILE.WALL;
        }
      }
    }
  }

  // LOW_WALL cover tiles (2-3 tile open barricades on large arenas, exact 10-15 single tiles on small)
  const coverTarget = isLarge
    ? Math.min(260, Math.round(16 + areaRatio * 4.5))
    : (effectiveMode === 'open' ? 12 : randInt(rng, 10, 15));
  const coverTiles = [];
  const hasNearbyWall = (gx, gz, rad = 2) => {
    for (let dz = -rad; dz <= rad; dz += 1) {
      for (let dx = -rad; dx <= rad; dx += 1) {
        const tx = gx + dx;
        const tz = gz + dz;
        if (tx >= 0 && tz >= 0 && tx < width && tz < height && isWallTile(grid[tz][tx])) return true;
      }
    }
    return false;
  };
  const maxCoverAttempts = isLarge ? 1600 : 250;
  for (let attempt = 0; attempt < maxCoverAttempts && coverTiles.length < coverTarget; attempt += 1) {
    const cx = randInt(rng, 3, width - 4);
    const cz = randInt(rng, Math.max(4, playZMin - 1), Math.min(height - 5, zoneZ0 - 2));
    if (grid[cz][cx] !== TILE.FLOOR || !isInsideHexPlayable(cx, cz, 0.94)) continue;
    const tooCloseToExt = Math.hypot(cx + 0.5 - extractionPoint.x, cz + 0.5 - extractionPoint.z) < 3.5;
    if (tooCloseToExt) continue;
    if (isLarge) {
      if (hasNearbyWall(cx, cz, 2)) continue;
      const segLen = rng() < 0.65 ? (rng() < 0.5 ? 2 : 3) : 1;
      const horiz = rng() < 0.5;
      let canPlace = true;
      for (let k = 0; k < segLen; k += 1) {
        const tx = cx + (horiz ? k : 0);
        const tz = cz + (horiz ? 0 : k);
        if (tx >= width - 4 || tz >= height - 5 || grid[tz][tx] !== TILE.FLOOR || !isInsideHexPlayable(tx, tz, 0.92) || hasNearbyWall(tx, tz, 2)) {
          canPlace = false;
          break;
        }
      }
      if (!canPlace) continue;
      for (let k = 0; k < segLen && coverTiles.length < coverTarget; k += 1) {
        const tx = cx + (horiz ? k : 0);
        const tz = cz + (horiz ? 0 : k);
        grid[tz][tx] = TILE.LOW_WALL;
        coverTiles.push({ x: tx, z: tz });
      }
    } else {
      grid[cz][cx] = TILE.LOW_WALL;
      coverTiles.push({ x: cx, z: cz });
    }
  }

  // COLUMN_SPAWN pillars -> convert to RESUPPLY when destroyed
  const columnTarget = isLarge
    ? Math.min(24, Math.round(4 + width * 0.05))
    : randInt(rng, 2, 3);
  const colMinSep = isLarge ? Math.max(8, Math.floor(width / 12)) : 6;
  const columnSpawns = [];
  const maxColAttempts = isLarge ? 700 : 150;
  for (let attempt = 0; attempt < maxColAttempts && columnSpawns.length < columnTarget; attempt += 1) {
    const cx = randInt(rng, 5, width - 6);
    const cz = randInt(rng, Math.max(6, Math.floor(height * (isLarge ? 0.12 : 0.2))), Math.min(height - 8, zoneZ0 - 3));
    if (grid[cz][cx] !== TILE.FLOOR || !isInsideHexPlayable(cx, cz, 0.92)) continue;
    if (columnSpawns.some((c) => Math.hypot(c.x - cx, c.z - cz) < colMinSep)) continue;
    grid[cz][cx] = TILE.COLUMN_SPAWN;
    columnSpawns.push({ x: cx, z: cz, hp: TILE_PROPERTIES[TILE.COLUMN_SPAWN].hp });
  }

  // Loot crates (CLUB-breakable)
  const crates = [];
  const crateTarget = isLarge
    ? Math.min(48, Math.round(8 + width * 0.10))
    : randInt(rng, 4, 6);
  const maxCrateAttempts = isLarge ? 700 : 150;
  for (let attempt = 0; attempt < maxCrateAttempts && crates.length < crateTarget; attempt += 1) {
    const cx = randInt(rng, 3, width - 4);
    const cz = randInt(rng, Math.max(5, Math.floor(height * (isLarge ? 0.12 : 0.18))), Math.min(height - 5, zoneZ0 - 2));
    if (grid[cz][cx] !== TILE.FLOOR || !isInsideHexPlayable(cx, cz, 0.92)) continue;
    grid[cz][cx] = TILE.CRATE;
    crates.push({ x: cx, z: cz, hp: TILE_PROPERTIES[TILE.CRATE].hp });
  }

  // Objective PEDESTALs (1 on small arenas, up to 4 spread across large arenas)
  const pedestalTarget = isLarge ? Math.min(4, 1 + Math.floor(width / 120)) : 1;
  const pedestals = [];
  for (let attempt = 0; attempt < (isLarge ? 300 : 100) && pedestals.length < pedestalTarget; attempt += 1) {
    const px = isLarge
      ? randInt(rng, Math.floor(width * 0.2), Math.floor(width * 0.8))
      : Math.floor(width / 2) + randInt(rng, -4, 4);
    const pz = isLarge
      ? randInt(rng, Math.floor(height * 0.22), Math.floor(height * 0.72))
      : Math.floor(height * 0.45) + randInt(rng, -3, 3);
    if (px > 2 && px < width - 3 && pz > 2 && pz < height - 3 && grid[pz][px] === TILE.FLOOR && isInsideHexPlayable(px, pz, 0.88)) {
      if (pedestals.some((p) => Math.hypot(p.x - px, p.z - pz) < Math.max(12, width * 0.18))) continue;
      grid[pz][px] = TILE.PEDESTAL;
      pedestals.push({ x: px, z: pz, completed: false });
    }
  }

  // Eliminate 3-wall dead-end pockets ("Sackgassen") strictly in safe interior cells
  const isSafeInteriorWallToOpen = (tx, tz) => {
    if (tx < 2 || tz < 2 || tx >= width - 2 || tz >= height - 2) return false;
    if (!isWallTile(grid[tz][tx])) return false;
    if (isHex) {
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (hexVoidMask?.[tz + dz]?.[tx + dx] === 1) return false;
        }
      }
      if (!isInsideHexPlayable(tx, tz, 0.94)) return false;
    }
    return true;
  };
  const cardDirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let pass = 0; pass < 3; pass += 1) {
    let opened = 0;
    for (let z = 2; z < height - 2; z += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        if (hexVoidMask?.[z]?.[x] === 1) continue;
        if (!isWalkableForBfs(grid[z][x])) continue;
        let wallCount = 0;
        let openCandidate = null;
        for (let d = 0; d < 4; d += 1) {
          const nx = x + cardDirs[d][0];
          const nz = z + cardDirs[d][1];
          if (isWallTile(grid[nz][nx])) {
            wallCount += 1;
            if (!openCandidate && isSafeInteriorWallToOpen(nx, nz)) {
              openCandidate = [nx, nz];
            }
          }
        }
        if (wallCount >= 3 && openCandidate) {
          grid[openCandidate[1]][openCandidate[0]] = TILE.FLOOR;
          opened += 1;
        }
      }
    }
    if (opened === 0) break;
  }

  // Guarantee 2D-BFS connectivity from startZone to extractionPoint & all columnSpawns
  let visited = bfsReachable(grid, startZone.cx, startZone.cz);
  const extTileX = Math.floor(extractionPoint.x);
  const extTileZ = Math.floor(extractionPoint.z);
  if (!visited[extTileZ]?.[extTileX]) {
    carveCorridor(grid, startZone.cx, startZone.cz, extTileX, extTileZ);
    visited = bfsReachable(grid, startZone.cx, startZone.cz);
  }
  for (const col of columnSpawns) {
    if (ensureColumnAdjacentReachable(grid, visited, col.x, col.z, startZone.cx, startZone.cz)) {
      visited = bfsReachable(grid, startZone.cx, startZone.cz);
    }
  }
  if (isHex) {
    hexVoidMask = applyHexPerimeter(grid, width, height);
    visited = bfsReachable(grid, startZone.cx, startZone.cz);
  }

  // P5a: Place 1-2 symmetric TILE.MED_PAD tiles on BFS-reachable floor outside home zones
  const medPads = [];
  const isInZoneBox = (tx, tz, zBox) => Boolean(
    zBox && tx >= zBox.x0 - 1 && tx <= zBox.x1 + 1 && tz >= zBox.z0 - 1 && tz <= zBox.z1 + 1,
  );
  const canPlaceMedPad = (tx, tz) => (
    tx >= 3 && tz >= 3 && tx <= width - 4 && tz <= height - 4
    && grid[tz]?.[tx] === TILE.FLOOR
    && Boolean(visited[tz]?.[tx])
    && isInsideHexPlayable(tx, tz, 0.88)
    && !isInZoneBox(tx, tz, startZone)
    && !isInZoneBox(tx, tz, extractionPoint)
  );
  const targetMedPairs = Math.min(width, height) >= 40 ? 1 : 0;
  if (targetMedPairs > 0) {
    for (let attempt = 0; attempt < 90 && medPads.length < 2; attempt += 1) {
      const mx = randInt(medRng, 4, Math.floor(width * 0.45));
      const mz = randInt(medRng, Math.floor(height * 0.25), Math.floor(height * 0.75));
      const rx = width - 1 - mx;
      const rz = height - 1 - mz;
      if (canPlaceMedPad(mx, mz) && canPlaceMedPad(rx, rz) && Math.hypot(rx - mx, rz - mz) >= 8) {
        grid[mz][mx] = TILE.MED_PAD;
        grid[rz][rx] = TILE.MED_PAD;
        medPads.push({ x: mx, z: mz }, { x: rx, z: rz });
        break;
      }
    }
  }
  if (medPads.length === 0) {
    const midX = Math.floor(width * 0.5);
    const midZ = Math.floor(height * 0.5);
    outerMed: for (let rad = 0; rad <= 10; rad += 1) {
      for (let dz = -rad; dz <= rad; dz += 1) {
        for (let dx = -rad; dx <= rad; dx += 1) {
          const mx = midX + dx;
          const mz = midZ + dz;
          if (canPlaceMedPad(mx, mz)) {
            grid[mz][mx] = TILE.MED_PAD;
            medPads.push({ x: mx, z: mz });
            break outerMed;
          }
        }
      }
    }
  }

  // Rebuild authoritative window list & spawn coordinates
  const windows = [];
  for (let z = 0; z < height; z += 1) {
    for (let x = 0; x < width; x += 1) {
      if (grid[z][x] === TILE.WINDOW) windows.push({ x, z });
    }
  }

  const spawnYaw = isNorthStart ? Math.PI : 0;
  const friendlySpawns = [];
  for (let i = 0; i < 4; i += 1) {
    const sx = Math.max(zoneX0 + 1, Math.min(zoneX1 - 1, Math.floor(startZone.cx) - 4 + i * 2.5));
    const sz = Math.max(zoneZ0 + 1, Math.min(zoneZ1 - 1, Math.floor(startZone.cz)));
    friendlySpawns.push({ x: sx + 0.5, z: sz + 0.5, yaw: spawnYaw });
  }

  const enemyRoster = [
    { chassisId: 'scout', weaponId: 'SMG', name: 'Rot-Scout 1' },
    { chassisId: 'hunter', weaponId: 'BURST_RIFLE', name: 'Rot-Hunter 1' },
    { chassisId: 'aegis', weaponId: 'SMG', name: 'Rot-Aegis 1' },
    { chassisId: 'hunter', weaponId: 'LASER', name: 'Rot-Laser 1' },
    { chassisId: 'mule', weaponId: 'PISTOL', name: 'Rot-Mule 1' },
  ];
  const enemySpawns = [];
  for (let i = 0; i < enemyRoster.length; i += 1) {
    let placed = null;
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const ex = randInt(rng, 3, width - 4);
      const ez = randInt(
        rng,
        isNorthStart ? Math.floor(height * 0.55) : Math.max(minPlayZ + 1, extZ0 + 2),
        isNorthStart ? Math.min(maxPlayZ - 1, height - 4) : Math.floor(height * 0.52),
      );
      if (grid[ez][ex] !== TILE.FLOOR || !visited[ez]?.[ex] || !isInsideHexPlayable(ex, ez, 0.92)) continue;
      if (enemySpawns.some((s) => Math.hypot(s.x - (ex + 0.5), s.z - (ez + 0.5)) < 4)) continue;
      placed = { x: ex + 0.5, z: ez + 0.5, yaw: isNorthStart ? 0 : Math.PI, ...enemyRoster[i] };
      break;
    }
    if (!placed) {
      const fallbackX = Math.min(width - 3, Math.max(3, extX0 + (i % 3)));
      const fallbackZ = Math.min(maxPlayZ - 1, Math.max(minPlayZ + 1, extZ0 + extSize + 2 + Math.floor(i / 3) * 2));
      placed = {
        x: fallbackX + 0.5,
        z: fallbackZ + 0.5,
        yaw: isNorthStart ? 0 : Math.PI,
        ...enemyRoster[i],
      };
    }
    enemySpawns.push(placed);
  }

  return {
    id: `gen_${effectiveMode}_${numericSeed}`,
    name: `Arena ${effectiveMode.toUpperCase()} #${numericSeed}`,
    mode: effectiveMode,
    shape: isHex ? 'hex' : 'rect',
    hexVoidMask: isHex ? hexVoidMask : null,
    seed: numericSeed,
    season: 'INDUSTRIAL',
    width,
    height,
    grid,
    ceilingMask,
    blocks,
    startZone,
    enemyHomeZone,
    extractionPoint,
    coverTiles,
    columnSpawns,
    tacticalGates: [],
    pedestals,
    crates,
    windows,
    medPads,
    friendlySpawns,
    enemySpawns,
  };
}

export function createMazeGenerator() {
  let lastSeed = 1337;
  let generatedCount = 0;

  function generate(opts = {}) {
    const result = generateArena(opts);
    lastSeed = result.seed;
    generatedCount += 1;
    return result;
  }

  function init(ctx = {}) {
    if (ctx.seed !== undefined) lastSeed = hashSeed(ctx.seed);
    return api;
  }

  function update() {
    // Generation is on-demand.
  }

  function exportState() {
    return { lastSeed, generatedCount };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.lastSeed === 'number') lastSeed = saved.lastSeed;
    if (typeof saved.generatedCount === 'number') generatedCount = saved.generatedCount;
  }

  function dispose() {
    generatedCount = 0;
    lastSeed = 1337;
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    generateArena: generate,
    bfsReachable,
    createRng,
  };
  return api;
}

export const mazeGenerator = createMazeGenerator();

export const init = (ctx) => mazeGenerator.init(ctx);
export const update = (dt, ctx) => mazeGenerator.update(dt, ctx);
export const exportState = () => mazeGenerator.exportState();
export const importState = (s) => mazeGenerator.importState(s);
export const dispose = () => mazeGenerator.dispose();

export default mazeGenerator;
