import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';

import { CHASSIS_STATS } from '../src/config/balanceConfig.js';
import { createBotManager } from '../src/gameplay/botManager.js';
import { computeTopDownCameraPose } from '../src/gameplay/playerController.js';
import { createPossessionController } from '../src/gameplay/possession.js';
import { createWeaponsSystem } from '../src/gameplay/weapons.js';
import { TILE } from '../src/world/arenaRegistry.js';
import { createWorldRenderer } from '../src/world/worldRenderer.js';

function makeOpenArena(width, height, { lowWallRowZ = null, wallBarrier = false } = {}) {
  const grid = Array.from({ length: height }, (_, z) =>
    Array.from({ length: width }, (_, x) =>
      x === 0 || z === 0 || x === width - 1 || z === height - 1 ? TILE.WALL : TILE.FLOOR,
    ),
  );
  if (lowWallRowZ !== null) {
    for (let x = 2; x < width - 2; x += 1) {
      grid[lowWallRowZ][x] = TILE.LOW_WALL;
    }
  }
  if (wallBarrier) {
    const midZ = Math.floor(height / 2);
    for (let x = 2; x < width - 6; x += 1) {
      grid[midZ][x] = TILE.WALL;
    }
  }
  return {
    id: `test_${width}x${height}`,
    width,
    height,
    grid,
    ceilingMask: Array.from({ length: height }, () => new Array(width).fill(0)),
    startZone: { cx: Math.floor(width / 2), cz: height - 4 },
    extractionPoint: { x: Math.floor(width / 2), z: 3 },
  };
}

function makeBot(id, chassisId, team, ownerSlot, x, z, chips = []) {
  const stats = CHASSIS_STATS[chassisId] ?? CHASSIS_STATS.hunter;
  return {
    id,
    name: id,
    chassisId,
    team,
    ownerSlot,
    x,
    y: 0,
    z,
    yaw: 0,
    radius: stats.radius,
    hp: stats.hp,
    maxHp: stats.hp,
    ammoRatio: 1,
    chipStack: chips,
    chips,
    markedTimer: 0,
    simTime: 0,
    lastHitAt: -10,
    isMoving: false,
    isPlayerControlled: false,
    activeWeaponId: 'SMG',
    weaponStates: { SMG: { id: 'SMG', mag: 30, reserve: 180, cooldown: 0, reloadTimer: 0, burstRemaining: 0, burstTimer: 0 } },
  };
}

test('computeTopDownCameraPose fits all 4 outer walls inside safe viewport margins across sizes and aspects', () => {
  const sizes = [
    [30, 30],
    [40, 40],
    [50, 50],
    [100, 100],
    [200, 200],
  ];
  const viewports = [
    [1280, 720],
    [1920, 1080],
    [1024, 768],
    [900, 800],
  ];

  for (const [arenaW, arenaH] of sizes) {
    for (const [vpW, vpH] of viewports) {
      const pose = computeTopDownCameraPose({ arenaW, arenaH, vpW, vpH, fovDeg: 72 });
      const cam = new THREE.PerspectiveCamera(72, vpW / vpH, 0.1, Math.max(320, pose.y * 3.5 + 100));
      cam.position.set(pose.x, pose.y, pose.z);
      cam.rotation.order = 'YXZ';
      cam.rotation.y = pose.yaw;
      cam.rotation.x = pose.pitch;
      cam.rotation.z = 0;
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();

      // Check all 4 outer corners at both floor (y=0) and wall top (y=3.2)
      for (const y of [0, 3.2]) {
        for (const [cx, cz] of [[0, 0], [arenaW, 0], [0, arenaH], [arenaW, arenaH]]) {
          const p = new THREE.Vector3(cx, y, cz).project(cam);
          assert.ok(
            p.x > -0.96 && p.x < 0.96 && p.y > -0.96 && p.y < 0.96,
            `Corner (${cx},${y},${cz}) clipped for ${arenaW}x${arenaH} at ${vpW}x${vpH}: ndc=(${p.x.toFixed(3)}, ${p.y.toFixed(3)})`,
          );
        }
      }

      // Top margin should be larger than bottom margin to clear top toolbar
      const topWall = new THREE.Vector3(arenaW * 0.5, 3.2, 0).project(cam);
      const botWall = new THREE.Vector3(arenaW * 0.5, 3.2, arenaH).project(cam);
      const topMargin = 1 - topWall.y;
      const bottomMargin = botWall.y + 1;
      assert.ok(
        topMargin > bottomMargin,
        `Expected top margin > bottom margin for ${arenaW}x${arenaH} at ${vpW}x${vpH}, got top=${topMargin.toFixed(3)} bot=${bottomMargin.toFixed(3)}`,
      );
    }
  }
});

test('worldRenderer keeps all chunks visible in topDownMode on 80x80 arena even with performance cullDist=60', () => {
  const wr = createWorldRenderer();
  const arena = makeOpenArena(80, 80);
  wr.init({ arena, preset: 'performance' });

  const pose = computeTopDownCameraPose({ arenaW: 80, arenaH: 80, vpW: 1280, vpH: 720, fovDeg: 72 });
  wr.setTopDownMode(true);
  wr.setCameraTransform(pose.x, pose.y, pose.z, pose.yaw, pose.pitch);
  wr.update(0.016);

  const tdStats = wr.getRenderStats();
  assert.ok(tdStats.totalChunks >= 25, `Expected >=25 chunks for 80x80 arena, got ${tdStats.totalChunks}`);
  assert.equal(tdStats.visibleChunks, tdStats.totalChunks, 'All chunks must stay visible in Top-Down mode');

  // Exiting Top-Down restores distance culling (camera is > 60m above floor, so chunks exceed cullDist=60)
  wr.setTopDownMode(false);
  wr.update(0.016);
  const normalStats = wr.getRenderStats();
  assert.ok(normalStats.visibleChunks < tdStats.totalChunks, 'Distance culling should re-engage outside Top-Down mode');
  wr.dispose();
});

test('botManager + possessionController drive TEAM_BLUE bots via chips (A_MOVE, A_WAIT, A_RETREAT condParams, A_FLANK)', () => {
  const arena = makeOpenArena(30, 30, { wallBarrier: true });
  const bm = createBotManager();
  const pc = createPossessionController();
  const ws = createWeaponsSystem();
  ws.init({ arena });
  bm.init({ arena });

  const lead = makeBot('lead', 'scout', 'TEAM_BLUE', 0, 15, 25);
  lead.isPlayerControlled = true;
  const mover = makeBot('mover', 'hunter', 'TEAM_BLUE', 0, 8, 22, [
    { chipId: 'A_MOVE', prio: 1, conditions: [], params: { tempo: 'Normal' }, condParams: {} },
  ]);
  const waiter = makeBot('waiter', 'aegis', 'TEAM_BLUE', 0, 12, 22, [
    { chipId: 'A_WAIT', prio: 4, conditions: [], params: { durationSec: 5 }, condParams: {} },
  ]);
  const retreater = makeBot('retreater', 'scout', 'TEAM_BLUE', 0, 20, 18, [
    { chipId: 'A_RETREAT', prio: 5, conditions: ['C_HP_BELOW'], params: { distM: 8 }, condParams: { C_HP_BELOW: { thresholdPct: 60 } } },
    { chipId: 'A_MOVE', prio: 1, conditions: [], params: {}, condParams: {} },
  ]);
  retreater.hp = retreater.maxHp * 0.5; // 50% < custom thresholdPct 60% (but > default 35%!)
  const flanker = makeBot('flanker', 'hunter', 'TEAM_BLUE', 0, 22, 22, [
    { chipId: 'A_FLANK', prio: 4, conditions: [], params: { side: 'rechts', distM: 10 }, condParams: {} },
  ]);
  const enemy = makeBot('enemy', 'hunter', 'TEAM_RED', 2, 16, 8);

  const allBots = [lead, mover, waiter, retreater, flanker, enemy];
  pc.init({ arena, bots: allBots, botManager: bm, weaponsSystem: ws, aiEnabled: true });
  pc.switchTo('lead', 0, { instant: true });

  const startMover = { x: mover.x, z: mover.z };
  const startWaiter = { x: waiter.x, z: waiter.z };
  const startRetreaterDist = Math.hypot(retreater.x - enemy.x, retreater.z - enemy.z);
  const startFlanker = { x: flanker.x, z: flanker.z };

  for (let i = 0; i < 20; i += 1) {
    bm.update(0.1, { arena, bots: allBots, weaponsSystem: ws });
    pc.update(0.1, { arena, bots: allBots, botManager: bm });
  }

  const moverDist = Math.hypot(mover.x - startMover.x, mover.z - startMover.z);
  const waiterDist = Math.hypot(waiter.x - startWaiter.x, waiter.z - startWaiter.z);
  const endRetreaterDist = Math.hypot(retreater.x - enemy.x, retreater.z - enemy.z);
  const flankerLateralShift = Math.abs(flanker.x - startFlanker.x);

  assert.ok(moverDist > 3.0, `A_MOVE bot should move > 3m around barrier, moved ${moverDist.toFixed(2)}m`);
  assert.ok(mover.activeChipLabel.includes('A_MOVE'), `Expected activeChipLabel to include A_MOVE, got ${mover.activeChipLabel}`);
  assert.ok(waiterDist < 0.1, `A_WAIT bot should stay put (<0.1m), moved ${waiterDist.toFixed(2)}m`);
  assert.equal(bm.getIntent('retreater').chipFiredId, 'A_RETREAT', 'Custom condParams thresholdPct=60 must fire A_RETREAT at 50% HP');
  assert.ok(endRetreaterDist > startRetreaterDist + 2.0, `A_RETREAT bot should move away from enemy: start=${startRetreaterDist.toFixed(2)} end=${endRetreaterDist.toFixed(2)}`);
  assert.ok(flankerLateralShift > 1.5, `A_FLANK bot should shift laterally > 1.5m, shifted ${flankerLateralShift.toFixed(2)}m`);

  bm.dispose();
  pc.dispose();
  ws.dispose();
});

test('botManager checks LOS at eye height (1.4m) so TILE.LOW_WALL does not block sight', () => {
  const arena = makeOpenArena(24, 24, { lowWallRowZ: 12 });
  const bm = createBotManager();
  const ws = createWeaponsSystem();
  ws.init({ arena });
  bm.init({ arena });

  const blue = makeBot('blue_los', 'hunter', 'TEAM_BLUE', 0, 12, 16, [
    { chipId: 'A_FIRE', prio: 4, conditions: ['C_HAS_LOS'], params: {}, condParams: {} },
    { chipId: 'A_MOVE', prio: 1, conditions: [], params: {}, condParams: {} },
  ]);
  const red = makeBot('red_los', 'hunter', 'TEAM_RED', 2, 12, 8);

  bm.update(0.21, { arena, bots: [blue, red], weaponsSystem: ws });
  const intent = bm.getIntent('blue_los');
  assert.ok(intent, 'Expected intent for blue_los');
  assert.equal(intent.hasLos, true, 'Eye-height LOS must see enemy over TILE.LOW_WALL');
  assert.equal(intent.chipFiredId, 'A_FIRE', 'C_HAS_LOS -> A_FIRE should trigger over LOW_WALL');

  bm.dispose();
  ws.dispose();
});
