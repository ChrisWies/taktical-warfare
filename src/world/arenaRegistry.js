/**
 * TACTICAL WARFARE (v1.4-final) — Arena Registry & Canonical Tile Matrix
 * Source: docs/specs/02_SPEC_ARENA_WORLD_RENDERER.md §6 & §8
 * Exports TILE enum, TILE_PROPERTIES, curated test arenas (Bunker-Hof 40x40,
 * FIRING_RANGE 30x30, semi_default 50x50), custom arena registry, and Module Contract.
 */

import { ARENA_SCALING } from '../config/balanceConfig.js';
import { applyHexPerimeter, generateArena } from './mazeGenerator.js';

export const TILE = Object.freeze({
  FLOOR: 0,
  WALL: 1,
  CEILING: 2,
  LOW_WALL: 3,
  SILL: 4,
  WINDOW: 5,
  CRATE: 6,
  START_ZONE: 7,
  EXTRACTION: 8,
  COLUMN_SPAWN: 9,
  PEDESTAL: 10,
  RESUPPLY: 11,
  // P2 / P4 reserved IDs for forward compatibility
  BREACH_WALL: 12,
  JAMMER: 13,
  MUD: 14,
  ICE: 15,
  HIGH_WALL: 16,
  BUSH: 17,
  EMBRASURE: 18,
  SWITCH: 19,
  GATE: 20,
  INVULNERABLE_GATE: 21,
  WATER: 22,
  CORE_WALL: 23,
  MED_PAD: 24,
});

export const TILE_NAMES = Object.freeze(
  Object.fromEntries(Object.entries(TILE).map(([name, id]) => [id, name])),
);

export const TILE_BY_NAME = TILE;

export const P1_BASIS_TILES = Object.freeze([
  'WALL',
  'FLOOR',
  'CEILING',
  'LOW_WALL',
  'SILL',
  'WINDOW',
  'CRATE',
  'START_ZONE',
  'EXTRACTION',
  'COLUMN_SPAWN',
  'PEDESTAL',
]);

export const TILE_PROPERTIES = Object.freeze({
  [TILE.FLOOR]: Object.freeze({
    id: TILE.FLOOR,
    name: 'FLOOR',
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: false,
    walkable: true,
    destructible: false,
    hp: Infinity,
    height: 0,
    reflectsRicochet: false,
  }),
  [TILE.WALL]: Object.freeze({
    id: TILE.WALL,
    name: 'WALL',
    blocksLos: true,
    blocksLosStanding: true,
    blocksProjectile: true,
    walkable: false,
    destructible: false,
    hp: Infinity,
    height: 3.0,
    reflectsRicochet: true,
  }),
  [TILE.CEILING]: Object.freeze({
    id: TILE.CEILING,
    name: 'CEILING',
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: false,
    walkable: true,
    hasCeiling: true,
    destructible: false,
    hp: Infinity,
    height: 0,
    reflectsRicochet: false,
  }),
  [TILE.LOW_WALL]: Object.freeze({
    id: TILE.LOW_WALL,
    name: 'LOW_WALL',
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: true,
    walkable: false,
    destructible: true,
    hp: 40,
    height: 1.05,
    reflectsRicochet: true,
  }),
  [TILE.SILL]: Object.freeze({
    id: TILE.SILL,
    name: 'SILL',
    blocksLos: true,
    blocksLosStanding: false,
    blocksProjectile: false,
    walkable: false,
    destructible: false,
    hp: Infinity,
    height: 0.95,
    reflectsRicochet: false,
  }),
  [TILE.WINDOW]: Object.freeze({
    id: TILE.WINDOW,
    name: 'WINDOW',
    blocksLos: true,
    blocksLosStanding: true,
    blocksProjectile: true,
    walkable: false,
    destructible: true,
    shattersToSill: true,
    hp: 1,
    height: 3.0,
    reflectsRicochet: false,
  }),
  [TILE.CRATE]: Object.freeze({
    id: TILE.CRATE,
    name: 'CRATE',
    blocksLos: true,
    blocksLosStanding: true,
    blocksProjectile: true,
    walkable: false,
    destructible: true,
    breaksWithClub: true,
    hp: 25,
    height: 1.1,
    reflectsRicochet: false,
  }),
  [TILE.START_ZONE]: Object.freeze({
    id: TILE.START_ZONE,
    name: 'START_ZONE',
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: false,
    walkable: true,
    destructible: false,
    hp: Infinity,
    height: 0,
    reflectsRicochet: false,
  }),
  [TILE.EXTRACTION]: Object.freeze({
    id: TILE.EXTRACTION,
    name: 'EXTRACTION',
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: false,
    walkable: true,
    destructible: false,
    hp: Infinity,
    height: 0,
    reflectsRicochet: false,
  }),
  [TILE.COLUMN_SPAWN]: Object.freeze({
    id: TILE.COLUMN_SPAWN,
    name: 'COLUMN_SPAWN',
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: false,
    directHitTarget: true,
    directHitRadius: 0.4,
    walkable: false,
    destructible: true,
    convertsToResupply: true,
    hp: 120,
    height: 2.6,
    reflectsRicochet: false,
  }),
  [TILE.PEDESTAL]: Object.freeze({
    id: TILE.PEDESTAL,
    name: 'PEDESTAL',
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: false,
    walkable: false,
    destructible: false,
    interactSec: 2.0,
    hp: Infinity,
    height: 1.2,
    reflectsRicochet: false,
  }),
  [TILE.RESUPPLY]: Object.freeze({
    id: TILE.RESUPPLY,
    name: 'RESUPPLY',
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: false,
    walkable: true,
    destructible: false,
    hp: Infinity,
    height: 0,
    reflectsRicochet: false,
  }),
  [TILE.BREACH_WALL]: Object.freeze({
    id: TILE.BREACH_WALL,
    name: 'BREACH_WALL',
    blocksLos: true,
    blocksLosStanding: true,
    blocksProjectile: true,
    walkable: false,
    destructible: false,
    breachOnly: true,
    hp: 200,
    height: 3.0,
    reflectsRicochet: true,
  }),
  [TILE.JAMMER]: Object.freeze({
    id: TILE.JAMMER,
    name: 'JAMMER',
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: true,
    walkable: false,
    destructible: true,
    hp: 120,
    height: 1.8,
    reflectsRicochet: false,
  }),
  [TILE.MUD]: Object.freeze({
    id: TILE.MUD,
    name: 'MUD',
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: false,
    walkable: true,
    speedMultiplier: 0.58,
    hp: Infinity,
    height: 0,
  }),
  [TILE.ICE]: Object.freeze({
    id: TILE.ICE,
    name: 'ICE',
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: false,
    walkable: true,
    slippery: true,
    hp: Infinity,
    height: 0,
  }),
  [TILE.HIGH_WALL]: Object.freeze({
    id: TILE.HIGH_WALL,
    name: 'HIGH_WALL',
    blocksLos: true,
    blocksLosStanding: true,
    blocksProjectile: true,
    walkable: false,
    destructible: false,
    hp: Infinity,
    height: 3.0,
    reflectsRicochet: true,
  }),
  [TILE.BUSH]: Object.freeze({
    id: TILE.BUSH,
    name: 'BUSH',
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: false,
    walkable: true,
    speedMultiplier: 0.8,
    concealment: true,
    hp: Infinity,
    height: 1.2,
  }),
  [TILE.EMBRASURE]: Object.freeze({
    id: TILE.EMBRASURE,
    name: 'EMBRASURE',
    blocksLos: true,
    blocksLosStanding: true,
    blocksProjectile: true,
    oneWay: true,
    walkable: false,
    destructible: false,
    hp: Infinity,
    height: 3.0,
    reflectsRicochet: true,
  }),
  [TILE.SWITCH]: Object.freeze({
    id: TILE.SWITCH,
    name: 'SWITCH',
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: false,
    walkable: true,
    interactSec: 0.5,
    hp: Infinity,
    height: 1.0,
  }),
  [TILE.GATE]: Object.freeze({
    id: TILE.GATE,
    name: 'GATE',
    blocksLos: true,
    blocksLosStanding: true,
    blocksProjectile: true,
    walkable: false,
    destructible: false,
    hp: Infinity,
    height: 3.0,
  }),
  [TILE.INVULNERABLE_GATE]: Object.freeze({
    id: TILE.INVULNERABLE_GATE,
    name: 'INVULNERABLE_GATE',
    blocksLos: true,
    blocksLosStanding: true,
    blocksProjectile: true,
    walkable: false,
    destructible: false,
    hp: Infinity,
    height: 3.0,
  }),
  [TILE.WATER]: Object.freeze({
    id: TILE.WATER,
    name: 'WATER',
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: false,
    walkable: false,
    blocksBurrow: true,
    hp: Infinity,
    height: 0,
  }),
  [TILE.CORE_WALL]: Object.freeze({
    id: TILE.CORE_WALL,
    name: 'CORE_WALL',
    blocksLos: true,
    blocksLosStanding: true,
    blocksProjectile: true,
    walkable: false,
    destructible: false,
    blocksBurrow: true,
    hp: Infinity,
    height: 3.0,
    reflectsBallistic: true,
    reflectsRicochet: true,
  }),
  [TILE.MED_PAD]: Object.freeze({
    id: TILE.MED_PAD,
    name: 'MED_PAD',
    walkable: true,
    blocksLos: false,
    blocksLosStanding: false,
    blocksProjectile: false,
    destructible: false,
    hp: Infinity,
    height: 0,
    reflectsRicochet: false,
    healRatio: 0.20,
    healCooldownSec: 4.0,
    hitPauseSec: 3.0,
  }),
});

export function resolveTileId(value) {
  if (typeof value === 'number' && value in TILE_PROPERTIES) return value;
  if (typeof value === 'string' && value in TILE) return TILE[value];
  return TILE.FLOOR;
}

export function getTileProps(tileId) {
  return TILE_PROPERTIES[tileId] ?? TILE_PROPERTIES[TILE.FLOOR];
}

function makeEmptyGrid(width, height, fillTile = TILE.FLOOR) {
  const grid = Array.from({ length: height }, () => new Uint8Array(width).fill(fillTile));
  const ceilingMask = Array.from({ length: height }, () => new Uint8Array(width));
  return { grid, ceilingMask };
}

function addPerimeter(grid) {
  const h = grid.length;
  const w = grid[0].length;
  for (let x = 0; x < w; x += 1) {
    grid[0][x] = TILE.WALL;
    grid[h - 1][x] = TILE.WALL;
  }
  for (let z = 0; z < h; z += 1) {
    grid[z][0] = TILE.WALL;
    grid[z][w - 1] = TILE.WALL;
  }
}

function fillRect(grid, x0, z0, w, h, tileId) {
  const maxZ = grid.length - 1;
  const maxX = grid[0].length - 1;
  for (let z = Math.max(0, z0); z <= Math.min(maxZ, z0 + h - 1); z += 1) {
    for (let x = Math.max(0, x0); x <= Math.min(maxX, x0 + w - 1); x += 1) {
      grid[z][x] = tileId;
    }
  }
}

function buildArenaMetadata(base) {
  const { grid, ceilingMask } = base;
  const height = grid.length;
  const width = grid[0].length;
  const coverTiles = [];
  const columnSpawns = [];
  const pedestals = [];
  const crates = [];
  const windows = [];

  for (let z = 0; z < height; z += 1) {
    for (let x = 0; x < width; x += 1) {
      const t = grid[z][x];
      if (t === TILE.CEILING) ceilingMask[z][x] = 1;
      if (t === TILE.LOW_WALL) coverTiles.push({ x, z });
      if (t === TILE.COLUMN_SPAWN) columnSpawns.push({ x, z, hp: TILE_PROPERTIES[TILE.COLUMN_SPAWN].hp });
      if (t === TILE.PEDESTAL) pedestals.push({ x, z, completed: false });
      if (t === TILE.CRATE) crates.push({ x, z, hp: TILE_PROPERTIES[TILE.CRATE].hp });
      if (t === TILE.WINDOW) windows.push({ x, z });
    }
  }

  return {
    ...base,
    width,
    height,
    coverTiles,
    columnSpawns,
    pedestals,
    crates,
    windows,
    tacticalGates: base.tacticalGates ?? [],
    enemyHomeZone: base.enemyHomeZone ?? null,
  };
}

export function buildBunkerCourtyardArena(opts = {}) {
  const width = 40;
  const height = 40;
  const { grid, ceilingMask } = makeEmptyGrid(width, height, TILE.FLOOR);
  addPerimeter(grid);

  // South START_ZONE inside hex interior (z=32..36)
  fillRect(grid, 13, 32, 14, 5, TILE.START_ZONE);

  // North EXTRACTION pad inside hex interior (z=3..5)
  fillRect(grid, 17, 3, 6, 3, TILE.EXTRACTION);

  // Central fortified bunker (CEILING interior + WINDOW + pre-broken SILL + PEDESTAL)
  fillRect(grid, 14, 15, 12, 9, TILE.CEILING);
  // Bunker walls
  fillRect(grid, 14, 15, 12, 1, TILE.WALL); // north wall
  fillRect(grid, 14, 23, 12, 1, TILE.WALL); // south wall
  fillRect(grid, 14, 15, 1, 9, TILE.WALL); // west wall
  fillRect(grid, 25, 15, 1, 9, TILE.WALL); // east wall
  // Doorways (3m wide on west/east, 4m wide north/south so squads never jam)
  fillRect(grid, 18, 23, 4, 1, TILE.CEILING);
  fillRect(grid, 18, 15, 4, 1, TILE.CEILING);
  fillRect(grid, 14, 18, 1, 3, TILE.CEILING);
  fillRect(grid, 25, 18, 1, 3, TILE.CEILING);
  // Windows & pre-broken sills overlooking south & north approaches
  grid[23][16] = TILE.WINDOW;
  grid[23][17] = TILE.WINDOW;
  grid[23][22] = TILE.SILL;
  grid[23][23] = TILE.WINDOW;
  grid[15][16] = TILE.SILL;
  grid[15][23] = TILE.WINDOW;
  // Objective console inside bunker
  grid[19][20] = TILE.PEDESTAL;

  // West & East flank guardhouses with CEILING & WINDOW (shifted slightly inward for hex clearance)
  fillRect(grid, 5, 17, 6, 6, TILE.CEILING);
  fillRect(grid, 5, 17, 6, 1, TILE.WALL);
  fillRect(grid, 5, 22, 6, 1, TILE.WALL);
  grid[19][10] = TILE.WINDOW;
  grid[20][10] = TILE.WINDOW;

  fillRect(grid, 29, 17, 6, 6, TILE.CEILING);
  fillRect(grid, 29, 17, 6, 1, TILE.WALL);
  fillRect(grid, 29, 22, 6, 1, TILE.WALL);
  grid[19][29] = TILE.WINDOW;
  grid[20][29] = TILE.SILL;

  // Tactical north bastion walls for Laser 3x Ricochet banking (inside hex bounds)
  fillRect(grid, 10, 9, 5, 2, TILE.WALL);
  fillRect(grid, 25, 9, 5, 2, TILE.WALL);

  // LOW_WALL cover lines (south approach, mid flanks, north extraction defense)
  for (const [x, z] of [
    [15, 29], [16, 29], [23, 29], [24, 29],
    [11, 26], [12, 26], [27, 26], [28, 26],
    [11, 13], [12, 13], [27, 13], [28, 13],
    [17, 9], [22, 9],
  ]) {
    grid[z][x] = TILE.LOW_WALL;
  }

  // Destructible loot crates (CLUB-breakable)
  for (const [x, z] of [
    [14, 30], [25, 30],
    [16, 20], [23, 20],
    [7, 19], [32, 19],
    [19, 11],
  ]) {
    grid[z][x] = TILE.CRATE;
  }

  // Destructible COLUMN_SPAWN pillars -> convert to RESUPPLY
  grid[27][19] = TILE.COLUMN_SPAWN;
  grid[11][20] = TILE.COLUMN_SPAWN;

  // P5a: 2 symmetric TILE.MED_PAD healing pads on open flank corridors
  grid[19][12] = TILE.MED_PAD;
  grid[19][27] = TILE.MED_PAD;

  // Apply watertight 6-sided honeycomb outer wall last
  const hexVoidMask = applyHexPerimeter(grid, width, height);

  return buildArenaMetadata({
    id: 'bunker_courtyard',
    name: 'Bunker-Hof Wabe',
    mode: 'curated',
    shape: 'hex',
    hexVoidMask,
    seed: 1401,
    season: 'INDUSTRIAL',
    grid,
    ceilingMask,
    startZone: { x0: 13, z0: 32, x1: 26, z1: 36, cx: 20, cz: 34.5 },
    enemyHomeZone: { x0: 13, z0: 3, x1: 26, z1: 7, cx: 20, cz: 5.5, active: Boolean(opts?.symmetricHomeZones) },
    extractionPoint: { x: 20, z: 4.5, x0: 17, z0: 3, x1: 22, z1: 5 },
    friendlySpawns: [
      { x: 16.5, z: 34.5, yaw: 0 },
      { x: 19.5, z: 34.5, yaw: 0 },
      { x: 22.5, z: 34.5, yaw: 0 },
      { x: 24.5, z: 35.5, yaw: 0 },
      { x: 14.5, z: 35.5, yaw: 0 },
    ],
    enemySpawns: [
      { x: 19.5, z: 26.5, yaw: Math.PI, chassisId: 'scout', weaponId: 'SMG', name: 'Rot-Scout 1' },
      { x: 12.5, z: 21.5, yaw: Math.PI, chassisId: 'hunter', weaponId: 'BURST_RIFLE', name: 'Rot-Hunter 1' },
      { x: 27.5, z: 21.5, yaw: Math.PI, chassisId: 'aegis', weaponId: 'SMG', name: 'Rot-Aegis 1' },
      { x: 20.5, z: 12.5, yaw: Math.PI, chassisId: 'hunter', weaponId: 'LASER', name: 'Rot-Laser 1' },
      { x: 19.5, z: 7.5, yaw: Math.PI, chassisId: 'mule', weaponId: 'PISTOL', name: 'Rot-Mule 1' },
    ],
  });
}

export function buildFiringRangeArena() {
  const [width, height] = ARENA_SCALING.firing_range.size;
  const { grid, ceilingMask } = makeEmptyGrid(width, height, TILE.FLOOR);
  addPerimeter(grid);

  fillRect(grid, 9, 23, 12, 5, TILE.START_ZONE);
  fillRect(grid, 13, 2, 4, 2, TILE.EXTRACTION);

  // Small covered firing bay
  fillRect(grid, 10, 21, 10, 3, TILE.CEILING);

  // Ricochet angled backstop chamber on west flank
  fillRect(grid, 3, 6, 1, 12, TILE.WALL);
  fillRect(grid, 3, 6, 7, 1, TILE.WALL);
  fillRect(grid, 9, 10, 1, 8, TILE.WALL);

  // Window test lane
  fillRect(grid, 11, 14, 8, 1, TILE.WALL);
  grid[14][13] = TILE.WINDOW;
  grid[14][14] = TILE.WINDOW;
  grid[14][15] = TILE.SILL;
  grid[14][16] = TILE.WINDOW;

  // Low wall & crate targets
  fillRect(grid, 11, 18, 3, 1, TILE.LOW_WALL);
  fillRect(grid, 17, 18, 3, 1, TILE.LOW_WALL);
  for (const x of [22, 23, 24, 25]) {
    grid[15][x] = TILE.CRATE;
  }

  grid[11][24] = TILE.COLUMN_SPAWN;
  grid[21][15] = TILE.PEDESTAL;

  return buildArenaMetadata({
    id: 'firing_range',
    name: 'FIRING_RANGE',
    mode: 'curated',
    seed: 1402,
    season: 'INDUSTRIAL',
    grid,
    ceilingMask,
    startZone: { x0: 9, z0: 23, x1: 20, z1: 27, cx: 15, cz: 25.5 },
    enemyHomeZone: null,
    extractionPoint: { x: 15, z: 3.0, x0: 13, z0: 2, x1: 16, z1: 3 },
    friendlySpawns: [
      { x: 12.5, z: 25.5, yaw: 0 },
      { x: 14.5, z: 25.5, yaw: 0 },
      { x: 16.5, z: 25.5, yaw: 0 },
      { x: 18.5, z: 25.5, yaw: 0 },
    ],
    enemySpawns: [
      { x: 14.5, z: 9.5, yaw: Math.PI, chassisId: 'hunter', weaponId: 'PISTOL', name: 'Range-Dummy 1' },
      { x: 18.5, z: 9.5, yaw: Math.PI, chassisId: 'aegis', weaponId: 'PISTOL', name: 'Range-Aegis' },
      { x: 6.5, z: 8.5, yaw: Math.PI, chassisId: 'scout', weaponId: 'PISTOL', name: 'Ricochet-Target' },
      { x: 24.5, z: 8.5, yaw: Math.PI, chassisId: 'mule', weaponId: 'PISTOL', name: 'Crate-Guard' },
    ],
  });
}

export const CURATED_ARENAS = Object.freeze({
  bunker_courtyard: Object.freeze({
    id: 'bunker_courtyard',
    name: 'Bunker-Hof Wabe (40x40)',
    size: Object.freeze([40, 40]),
    mode: 'curated',
    build: (opts = {}) => buildBunkerCourtyardArena(opts),
  }),
  hex_fortress: Object.freeze({
    id: 'hex_fortress',
    name: 'Waben-Festung (50x50)',
    size: Object.freeze([50, 50]),
    mode: 'hex',
    build: (opts = {}) => generateArena({ mode: 'hex', size: 50, seed: 1403, ...opts }),
  }),
  firing_range: Object.freeze({
    id: 'firing_range',
    name: 'Firing Range (30x30)',
    size: Object.freeze([30, 30]),
    mode: 'curated',
    build: buildFiringRangeArena,
  }),
  semi_default: Object.freeze({
    id: 'semi_default',
    name: 'Semi-Generator (50x50)',
    size: Object.freeze([50, 50]),
    mode: 'semi',
    build: (opts = {}) => generateArena({ mode: 'semi', size: 50, seed: 1337, ...opts }),
  }),
});

export function createArenaRegistry() {
  const customArenas = new Map();
  let lastArenaId = 'bunker_courtyard';

  function registerCustomArena(def) {
    if (!def || typeof def.id !== 'string' || !def.id.trim()) {
      throw new Error('Custom arena requires non-empty id');
    }
    customArenas.set(def.id, def);
    return def.id;
  }

  function listArenas() {
    const builtIn = Object.values(CURATED_ARENAS).map((entry) => ({
      id: entry.id,
      name: entry.name,
      size: [...entry.size],
      mode: entry.mode,
      custom: false,
    }));
    const custom = Array.from(customArenas.values()).map((entry) => ({
      id: entry.id,
      name: entry.name ?? entry.id,
      size: [entry.width ?? entry.grid?.[0]?.length ?? 40, entry.height ?? entry.grid?.length ?? 40],
      mode: entry.mode ?? 'custom',
      custom: true,
    }));
    return [...builtIn, ...custom];
  }

  function getArena(id = 'bunker_courtyard', opts = {}) {
    lastArenaId = id;
    if (customArenas.has(id)) {
      const def = customArenas.get(id);
      if (typeof def.build === 'function') return def.build(opts);
      const grid = def.grid.map((row) => Uint8Array.from(row));
      const ceilingMask = def.ceilingMask
        ? def.ceilingMask.map((row) => Uint8Array.from(row))
        : grid.map((row) => new Uint8Array(row.length));
      return buildArenaMetadata({ ...def, grid, ceilingMask });
    }
    const entry = CURATED_ARENAS[id] ?? CURATED_ARENAS.bunker_courtyard;
    return entry.build(opts);
  }

  function init(ctx = {}) {
    if (Array.isArray(ctx.customArenas)) {
      for (const a of ctx.customArenas) registerCustomArena(a);
    }
    return api;
  }

  function update() {
    // Registry is static / event-driven.
  }

  function exportState() {
    return {
      lastArenaId,
      customArenaIds: Array.from(customArenas.keys()),
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.lastArenaId === 'string') lastArenaId = saved.lastArenaId;
  }

  function dispose() {
    customArenas.clear();
    lastArenaId = 'bunker_courtyard';
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    registerCustomArena,
    listArenas,
    getArena,
    getTileProps,
    resolveTileId,
    TILE,
    TILE_PROPERTIES,
  };
  return api;
}

export const arenaRegistry = createArenaRegistry();

export const init = (ctx) => arenaRegistry.init(ctx);
export const update = (dt, ctx) => arenaRegistry.update(dt, ctx);
export const exportState = () => arenaRegistry.exportState();
export const importState = (s) => arenaRegistry.importState(s);
export const dispose = () => arenaRegistry.dispose();
export const getArena = (id, opts) => arenaRegistry.getArena(id, opts);
export const listArenas = () => arenaRegistry.listArenas();
export const registerCustomArena = (def) => arenaRegistry.registerCustomArena(def);

export default arenaRegistry;
