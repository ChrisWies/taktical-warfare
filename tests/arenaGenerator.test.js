import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildBunkerCourtyardArena,
  P1_BASIS_TILES,
  TILE,
  TILE_NAMES,
} from '../src/world/arenaRegistry.js';
import { bfsReachable, generateArena } from '../src/world/mazeGenerator.js';
import { createTextureAtlas } from '../src/world/textureAtlas.js';
import { createWorldRenderer } from '../src/world/worldRenderer.js';

test('semi generator produces deterministic arenas meeting 02_SPEC §8 constraints & BFS reachability', () => {
  const a1 = generateArena({ mode: 'semi', seed: 4242, size: 50 });
  const a2 = generateArena({ mode: 'semi', seed: 4242, size: 50 });
  assert.equal(a1.width, 50);
  assert.equal(a1.height, 50);
  assert.deepEqual(a1.grid, a2.grid);
  assert.ok(a1.blocks.length >= 3 && a1.blocks.length <= 5, `blocks=${a1.blocks.length}`);
  assert.ok(a1.coverTiles.length >= 10 && a1.coverTiles.length <= 15, `LOW_WALL=${a1.coverTiles.length}`);
  assert.ok(a1.columnSpawns.length >= 2 && a1.columnSpawns.length <= 3, `COLUMN_SPAWN=${a1.columnSpawns.length}`);

  // Perimeter WALL check
  for (let x = 0; x < 50; x += 1) {
    assert.equal(a1.grid[0][x], TILE.WALL);
    assert.equal(a1.grid[49][x], TILE.WALL);
  }
  for (let z = 0; z < 50; z += 1) {
    assert.equal(a1.grid[z][0], TILE.WALL);
    assert.equal(a1.grid[z][49], TILE.WALL);
  }

  // BFS reachability from startZone to extractionPoint
  const visited = bfsReachable(a1.grid, a1.startZone.cx, a1.startZone.cz);
  assert.equal(
    visited[Math.floor(a1.extractionPoint.z)][Math.floor(a1.extractionPoint.x)],
    1,
    'extractionPoint must be reachable via 2D-BFS',
  );
  for (const col of a1.columnSpawns) {
    const hasAdj = [
      [col.x + 1, col.z],
      [col.x - 1, col.z],
      [col.x, col.z + 1],
      [col.x, col.z - 1],
    ].some(([nx, nz]) => visited[nz]?.[nx] === 1);
    assert.equal(hasAdj, true, `COLUMN_SPAWN (${col.x},${col.z}) must have reachable neighbor`);
  }
});

test('Curated Bunker-Hof 40x40 test arena contains all 11 P1 Basis-Tiles', () => {
  const arena = buildBunkerCourtyardArena();
  assert.equal(arena.width, 40);
  assert.equal(arena.height, 40);

  const present = new Set();
  for (let z = 0; z < arena.height; z += 1) {
    for (let x = 0; x < arena.width; x += 1) {
      present.add(TILE_NAMES[arena.grid[z][x]]);
    }
  }
  for (const tileName of P1_BASIS_TILES) {
    assert.equal(present.has(tileName), true, `Bunker-Hof missing Basis-Tile ${tileName}`);
  }
});

test('TextureAtlas and WorldRenderer support 16x16 chunking, headless update, Top-Down ceiling hide, and dispose()', () => {
  const atlas = createTextureAtlas();
  atlas.init({ preset: 'standard', season: 'INDUSTRIAL', colorblind: 'STANDARD' });
  assert.equal(atlas.getTextureSize(), 128);
  const uv = atlas.getTileUV(atlas.ATLAS_SLOTS.WALL);
  assert.ok(uv.u1 > uv.u0 && uv.v1 > uv.v0);
  const scorch = atlas.stampScorchDecal(0.5, 0.5, 0.05);
  assert.equal(scorch.x, 0.5);
  assert.equal(atlas.applyColorblindPalette('DEUTERANOPIA').TEAM_BLUE, '#0072B2');

  const arena = buildBunkerCourtyardArena();
  const renderer = createWorldRenderer({ atlas });
  renderer.init({ arena, preset: 'standard' });
  // 40x40 with 16x16 chunks -> 3x3 = 9 chunks
  assert.equal(renderer.getChunkCount(), 9);
  renderer.setCameraTransform(20, 1.55, 35, 0, 0);
  renderer.updateTile(16, 23, TILE.SILL);
  const shards = renderer.spawnWindowShatter(16, 23);
  assert.ok(shards >= 18 && shards <= 26, `Expected 18-26 shards, got ${shards}`);
  renderer.setTopDownMode(true);
  renderer.update(0.016);
  assert.ok(renderer.getActiveDebrisCount() >= 18);
  renderer.dispose();
  assert.equal(renderer.getChunkCount(), 0);
  atlas.dispose();
});
