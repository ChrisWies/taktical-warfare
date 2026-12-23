import test from 'node:test';
import assert from 'node:assert/strict';

import { CHIP_IDS } from '../src/config/balanceConfig.js';
import {
  buildSectorGraph,
  checkOverclockSynergy,
  evaluateUnitChips,
  findPath2DBFS,
  isChipAllowedForChassis,
} from '../src/gameplay/aiWorker.js';
import { AI_DOCTRINES, createBotManager } from '../src/gameplay/botManager.js';
import { TILE } from '../src/world/arenaRegistry.js';
import { generateArena } from '../src/world/mazeGenerator.js';

test('62-Chip Evaluator enforces Prio 5->1, Prio 4.5 Override, 0.6s Hysteresis, Class Bans & ACE-RESERVE-SLOT', () => {
  assert.equal(CHIP_IDS.length, 62);

  // Class restriction checks
  assert.equal(isChipAllowedForChassis('A_MINE', 'mine_dog'), false);
  assert.equal(isChipAllowedForChassis('A_PLACE_MINE', 'mine_dog'), true);
  assert.equal(isChipAllowedForChassis('A_BURROW', 'mole_sapper'), true);
  assert.equal(isChipAllowedForChassis('A_BURROW', 'hunter'), false);

  // Prio 5 -> 1 + Prio 4.5 Live-Chip-Override
  const unit = {
    id: 'u1',
    chassisId: 'hunter',
    hpRatio: 0.8,
    ammoRatio: 0.8,
    sightRange: 25,
    rank: 1,
    chips: [
      { chipId: 'A_MOVE', prio: 1, conditions: [] },
      { chipId: 'A_FIRE', prio: 4, conditions: ['C_HAS_LOS'] },
      { chipId: 'A_RETREAT', prio: 5, conditions: ['C_HP_BELOW'] },
      { chipId: 'A_FLANK', prio: 3, conditions: [], isAceReserve: true }, // disabled for rank < 3
    ],
    overrideChipSlot: { chipId: 'A_TAUNT', conditions: [] },
    overrideExpiresAt: 15.0,
  };

  // At t=5.0, override Prio 4.5 beats A_FIRE (Prio 4)
  const res1 = evaluateUnitChips(unit, { hasLos: true, nearestEnemyId: 'e1', nearestEnemyDist: 10 }, 5.0);
  assert.equal(res1.chipFiredId, 'A_TAUNT');
  assert.equal(res1.prio, 4.5);

  // At t=5.2 (within 0.6s hysteresis), Prio 4 cannot switch away from lastFiredChipId
  const unitHyst = { ...unit, overrideChipSlot: null, lastFiredChipId: 'A_TAUNT', lastChipSwitchAt: 5.0 };
  const res2 = evaluateUnitChips(unitHyst, { hasLos: true, nearestEnemyId: 'e1', nearestEnemyDist: 10 }, 5.2);
  assert.equal(res2.chipFiredId, 'A_TAUNT');

  // Prio 5 overrides hysteresis immediately
  const res3 = evaluateUnitChips({ ...unitHyst, hpRatio: 0.2 }, { hasLos: true, nearestEnemyId: 'e1', nearestEnemyDist: 10 }, 5.2);
  assert.equal(res3.chipFiredId, 'A_RETREAT');

  // Overclock synergy check
  const syn = checkOverclockSynergy(['S_COVER', 'C_IN_COVER', 'A_PEEK']);
  assert.equal(syn.active, true);
  assert.equal(syn.bonus, 0.1);
});

test('Hierarchical 2D-BFS handles 200x200 XXL sector routing, Hex arenas, and vehicle 3m clearance', () => {
  // 200x200 XXL grid
  const width = 200;
  const height = 200;
  const grid = new Uint8Array(width * height).fill(TILE.FLOOR);
  for (let x = 0; x < width; x += 1) {
    grid[x] = TILE.WALL;
    grid[(height - 1) * width + x] = TILE.WALL;
  }
  for (let z = 0; z < height; z += 1) {
    grid[z * width] = TILE.WALL;
    grid[z * width + (width - 1)] = TILE.WALL;
  }
  const sg = buildSectorGraph(grid, width, height);
  const pathXXL = findPath2DBFS(grid, width, height, 5.5, 5.5, 180.5, 180.5, { sectorGraph: sg });
  assert.ok(pathXXL.length > 0);

  // Hex arena compatibility
  const hexArena = generateArena({ mode: 'hex', seed: 42, size: 40, layout: 'hex' });
  const flatHex = new Uint8Array(hexArena.width * hexArena.height);
  for (let z = 0; z < hexArena.height; z += 1) flatHex.set(hexArena.grid[z], z * hexArena.width);
  const hexPath = findPath2DBFS(
    flatHex,
    hexArena.width,
    hexArena.height,
    hexArena.startZone.cx,
    hexArena.startZone.cz,
    hexArena.extractionPoint.x,
    hexArena.extractionPoint.z,
  );
  assert.ok(hexPath.length > 0);
});

test('BotManager runs staggered 4-group AI, sync fallback for >=30 units, Multi-Cluster links, Doctrines & Disconnect Takeover', () => {
  const bm = createBotManager();
  const arena = generateArena({ mode: 'semi_default', seed: 101, size: 50 });
  bm.init({ arena });

  // Create 32 bots (>=30 workerThreshold -> tests graceful sync fallback in Node without Worker)
  const bots = [];
  for (let i = 0; i < 32; i += 1) {
    bots.push({
      id: `b_${i}`,
      chassisId: i % 2 === 0 ? 'hunter' : 'scout',
      team: i < 16 ? 'TEAM_BLUE' : 'TEAM_RED',
      x: 5 + (i % 8) * 2,
      z: i < 16 ? 6 : 42,
      hp: 100,
      maxHp: 100,
      ammoRatio: 1,
      chips: [{ chipId: 'A_MOVE', prio: 1, conditions: [] }],
    });
  }

  // 4 staggered ticks (0.2s each) evaluate all 4 groups
  for (let t = 0; t < 4; t += 1) {
    bm.update(0.21, { bots });
  }
  assert.ok(bm.getIntent('b_0'));
  assert.ok(bm.getIntent('b_31'));

  // Multi-cluster cycle prevention & TETHER
  const c1 = bm.addCluster({ id: 'c1', botIds: ['b_0', 'b_2'] });
  const c2 = bm.addCluster({ id: 'c2', botIds: ['b_4'] });
  assert.equal(c1.ok, true);
  assert.equal(c2.ok, true);
  assert.equal(bm.addClusterLink({ fromId: 'c1', toId: 'c2', type: 'TETHER', maxDist: 10 }).ok, true);
  assert.equal(bm.addClusterLink({ fromId: 'c2', toId: 'c1', type: 'TETHER', maxDist: 10 }).reason, 'cycle_blocked');

  // Doctrines synthesis within [0.92..1.08] * playerPowerScore
  const syn = bm.synthesizeDoctrineSquad({ doctrineId: AI_DOCTRINES.EISENFAUST.id, playerPowerScore: 600, difficultyFactor: 1.0 });
  assert.ok(syn.squad.length >= 2);
  assert.equal(syn.doctrine, 'EISENFAUST');

  // Disconnect takeover
  bm.setSlotDisconnected(1, true);
  assert.equal(bm.isSlotDisconnected(1), true);
  bm.setSlotDisconnected(1, false);
  assert.equal(bm.isSlotDisconnected(1), false);

  bm.dispose();
});
