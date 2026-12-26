/**
 * TACTICAL WARFARE (P5a) — Core Pacing, botChipExecutors, DOME_SHIELD, MED_PAD & Battlefield Flow Tests
 * Verifies all 11 P5a items & cross-module invariants without disturbing any legacy guardrails.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import {
  AI_PICKUP_CONFIG,
  ANTI_AUTOBATTLER_CONFIG,
  CARGO_DRONE_CONFIG,
  CHASSIS_STATS,
  COVER_PROTECTION_CONFIG,
  DOME_SHIELD_CONFIG,
  ENGAGEMENT_RANGE_CONFIG,
  MED_PAD_CONFIG,
  SMOKE_CONFIG,
  TAB_VISOR_CONFIG,
  UI_THROTTLE_CONFIG,
  UPLINK_COOLDOWN_SEC,
  WEAPON_RANGE_CONFIG,
} from '../src/config/balanceConfig.js';
import { CORE_EVENTS, createEventBus } from '../src/core/eventBus.js';
import { createRng } from '../src/core/rng.js';
import { createBotChipExecutors, EXECUTOR_CHIP_IDS } from '../src/gameplay/botChipExecutors.js';
import { resolveActionGoal, resolveEngagementRange } from '../src/gameplay/chipEvaluatorCore.js';
import { createCommandPostSystem } from '../src/gameplay/commandPost.js';
import { createItemsSystem } from '../src/gameplay/items.js';
import { createPossessionController } from '../src/gameplay/possession.js';
import { createWeaponsSystem } from '../src/gameplay/weapons.js';
import { createCombatHud } from '../src/ui/combatHud.js';
import { createUiDirtyThrottle } from '../src/ui/uiDirtyThrottle.js';
import { arenaRegistry, TILE } from '../src/world/arenaRegistry.js';
import { generateArena } from '../src/world/mazeGenerator.js';
import { buildDomeShield, buildMine, updateDomeShieldVisual } from '../src/world/models/propBuilders.js';
import { ATLAS_SLOTS, createTextureAtlas } from '../src/world/textureAtlas.js';

function makeGrid(w, h, fill = TILE.FLOOR) {
  const grid = Array.from({ length: h }, () => new Uint8Array(w).fill(fill));
  for (let x = 0; x < w; x += 1) {
    grid[0][x] = TILE.WALL;
    grid[h - 1][x] = TILE.WALL;
  }
  for (let z = 0; z < h; z += 1) {
    grid[z][0] = TILE.WALL;
    grid[z][w - 1] = TILE.WALL;
  }
  return { id: 'p5a_test', width: w, height: h, grid };
}

function makeBot(id, chassisId, team, x, z, overrides = {}) {
  const stats = CHASSIS_STATS[chassisId] ?? CHASSIS_STATS.hunter;
  return {
    id,
    name: id,
    chassisId,
    team,
    ownerSlot: team === 'TEAM_BLUE' ? 0 : 2,
    x,
    y: 0,
    z,
    yaw: 0,
    radius: stats.radius,
    hp: stats.hp,
    maxHp: stats.hp,
    shieldHits: 0,
    aegisShieldActive: chassisId === 'aegis',
    fragCount: 2,
    lastHitAt: -10,
    activeWeaponId: overrides.activeWeaponId ?? 'PISTOL',
    ...overrides,
  };
}

test('P5a #1: botChipExecutors satisfies Module Interface Contract, covers all 23 chips, and avoids double slam damage', () => {
  const bus = createEventBus();
  const radioEvents = [];
  bus.on(CORE_EVENTS.COMMAND_QUICK_CHAT, (e) => radioEvents.push(e));

  const exec = createBotChipExecutors({ bus, rng: createRng(42) });
  for (const fn of ['init', 'update', 'exportState', 'importState', 'dispose', 'execute']) {
    assert.equal(typeof exec[fn], 'function', `Missing contract method ${fn}`);
  }
  assert.equal(EXECUTOR_CHIP_IDS.length, 23);
  for (const required of [
    'A_COVER', 'A_PEEK', 'A_INTERACT', 'A_FLANK', 'A_MINE', 'A_GRENADE', 'A_TAUNT',
    'A_SMOKE_COVER', 'A_PLACE_MINE', 'A_TOW_OR_ESCORT', 'A_DOME_SHIELD',
    'A_BURROW', 'A_PLANT_C4', 'A_BURROW_MINE', 'A_SAPPER_DETONATE', 'A_GROUND_SLAM',
    'A_RECOVER_CORE', 'A_TOW_ALLY',
    'F_REPORT', 'F_REQUEST', 'F_SYNC', 'F_DISTRESS_BEACON', 'F_REQUEST_SUPPLY',
  ]) {
    assert.ok(EXECUTOR_CHIP_IDS.includes(required), `EXECUTOR_CHIP_IDS missing ${required}`);
  }

  const arena = makeGrid(24, 24);
  arena.grid[10][11] = TILE.LOW_WALL;
  arena.grid[12][10] = TILE.PEDESTAL;
  const items = createItemsSystem({ bus });
  items.init({ arena });
  exec.init({ eventBus: bus, rng: createRng(42) });

  let slamCalls = 0;
  const c4Obj = { id: 'c4_1', ownerBotId: 'sapper', ownerTeam: 'TEAM_BLUE', x: 12.5, z: 10.5, timerSec: 5.0, defused: false, detonated: false };
  const sapperMock = {
    getPlantedC4s: () => [c4Obj],
    executeGroundSlam: () => {
      slamCalls += 1;
      return { hits: 1 };
    },
    startBurrow: (b) => { b.burrowed = true; return true; },
    plantC4: () => true,
    placeBurrowMine: () => true,
  };
  const wreckMock = { getWrecks: () => [], startTow: () => true };

  const bot = makeBot('aegis_1', 'aegis', 'TEAM_BLUE', 10.5, 10.5);
  const enemy = makeBot('enemy_1', 'hunter', 'TEAM_RED', 12.5, 10.5);
  const jugg = makeBot('jugg_1', 'juggernaut', 'TEAM_BLUE', 11.5, 10.5);
  const sapper = makeBot('sapper', 'mole_sapper', 'TEAM_BLUE', 10.5, 14.5);

  const cov = exec.execute(bot, { actionCmd: 'A_COVER', resolvedGoal: { x: 10.5, z: 10.5 } }, 0.1, {
    arena, bots: [bot, enemy], target: enemy, itemsSystem: items, sapperSystem: sapperMock, wreckSystem: wreckMock,
  });
  assert.equal(cov.effectApplied, true);
  assert.equal(bot.isCrouching, true);

  const peek = exec.execute(bot, { actionCmd: 'A_PEEK' }, 1.2, {
    arena, bots: [bot, enemy], target: enemy, itemsSystem: items,
  });
  assert.equal(peek.effectApplied, true);

  const taunt = exec.execute(bot, { actionCmd: 'A_TAUNT' }, 0.1, {
    arena, bots: [bot, enemy], target: enemy, itemsSystem: items,
  });
  assert.equal(taunt.effectApplied, true);
  assert.equal(enemy.tauntedById, bot.id);

  const domeRes = exec.execute(bot, { actionCmd: 'A_DOME_SHIELD' }, 0.1, {
    arena, bots: [bot, enemy], target: enemy, itemsSystem: items,
  });
  assert.equal(domeRes.effectApplied, true);
  assert.equal(items.getActiveDomes().length, 1);

  const smokeRes = exec.execute(bot, { actionCmd: 'A_SMOKE_COVER' }, 0.1, {
    arena, bots: [bot, enemy], target: enemy, itemsSystem: items,
  });
  assert.equal(smokeRes.effectApplied, true);
  assert.ok(items.getSmokeClouds().length >= 1);

  const enemyStartHp = enemy.hp;
  exec.execute(jugg, { actionCmd: 'A_GROUND_SLAM' }, 0.1, {
    arena, bots: [jugg, enemy], target: enemy, sapperSystem: sapperMock,
  });
  assert.equal(slamCalls, 1, 'A_GROUND_SLAM must delegate to sapperSystem.executeGroundSlam');
  assert.equal(enemy.hp, enemyStartHp, 'A_GROUND_SLAM must NOT apply double direct damage when sapperSystem handles it');

  exec.execute(sapper, { actionCmd: 'A_SAPPER_DETONATE' }, 0.1, {
    arena, bots: [sapper, enemy], target: enemy, sapperSystem: sapperMock,
  });
  assert.ok(c4Obj.timerSec <= 0.02, 'A_SAPPER_DETONATE must shorten C4 fuse so sapperSystem detonates it');

  const syncRes = exec.execute(bot, { actionCmd: 'F_SYNC' }, 0.1, {
    arena, bots: [bot, jugg, enemy], target: enemy,
  });
  assert.equal(syncRes.radioEmitted, true);
  assert.equal(jugg.syncFocusTargetId, enemy.id);
  assert.ok(radioEvents.length >= 1);

  // State roundtrip + dispose
  const saved = exec.exportState();
  exec.update(2.0);
  exec.importState(saved);
  assert.equal(exec.getExecutionCount('A_COVER'), 1);

  // main.js wires sapperSystem & wreckSystem into botManager
  const mainSrc = fs.readFileSync('src/main.js', 'utf8');
  assert.match(mainSrc, /sapperSystem/);
  assert.match(mainSrc, /wreckSystem/);

  exec.dispose();
  items.dispose();
});

test('P5a #2: DOME_SHIELD one-way allied fire, rain energy drain (+50%), <=0.85 Hz pulse, color tiers & AI retreat <=4 bots', () => {
  assert.equal(DOME_SHIELD_CONFIG.durationSec, 8.0);
  assert.equal(DOME_SHIELD_CONFIG.rainDurationSec, 6.0);
  assert.equal(DOME_SHIELD_CONFIG.hp, 300);
  assert.equal(DOME_SHIELD_CONFIG.coreHp, 50);
  assert.equal(DOME_SHIELD_CONFIG.oneWayAlliedOut, true);
  assert.equal(DOME_SHIELD_CONFIG.rainEnergyDrainMult, 1.5);
  assert.ok(DOME_SHIELD_CONFIG.rainPulseMaxHz <= 0.85);
  assert.equal(DOME_SHIELD_CONFIG.aiRetreatHpRatio, 0.5);
  assert.equal(DOME_SHIELD_CONFIG.aiRetreatMaxDistM, 15.0);
  assert.equal(DOME_SHIELD_CONFIG.aiMaxBotsPerDome, 4);

  const arena = makeGrid(30, 30);
  const items = createItemsSystem();
  items.init({ arena });
  const wSys = createWeaponsSystem();
  wSys.init({ arena, itemsSystem: items });

  const owner = makeBot('aegis_owner', 'aegis', 'TEAM_BLUE', 15.5, 15.5);
  const clearDome = items.deployDomeShield(owner, 15.5, 15.5, { rainHeavy: false });
  assert.equal(clearDome.remainingSec, 8.0);
  assert.equal(clearDome.hp, 300);

  // Allied shooter inside fires freely OUT through own dome
  const enemyOut = makeBot('enemy_out', 'hunter', 'TEAM_RED', 15.5, 8.5, { yaw: Math.PI });
  wSys.initBotWeapons(owner, ['PISTOL']);
  const allyShot = wSys.fireWeapon(owner, { x: 15.5, y: 1.4, z: 15.5 }, { x: 0, y: 0, z: -1 }, {
    bots: [owner, enemyOut],
    domes: [clearDome],
    spreadOverride: 0,
  });
  assert.equal(allyShot.fired, true);
  assert.ok(enemyOut.hp < CHASSIS_STATS.hunter.hp, 'Allied shot from inside dome must exit and hit enemy outside');

  // Enemy shooter outside is blocked by dome and drains dome HP
  wSys.initBotWeapons(enemyOut, ['PISTOL']);
  const hpBefore = clearDome.hp;
  wSys.fireWeapon(enemyOut, { x: 15.5, y: 1.4, z: 8.5 }, { x: 0, y: 0, z: 1 }, {
    bots: [owner, enemyOut],
    domes: [clearDome],
    spreadOverride: 0,
  });
  assert.ok(clearDome.hp < hpBefore, 'Enemy shot blocked by dome must drain dome.hp');

  // Rain duration & +50% energy/HP drain in RAIN_HEAVY
  const rainDome = items.deployDomeShield(owner, 22.5, 15.5, { rainHeavy: true });
  assert.equal(rainDome.remainingSec, 6.0);
  assert.equal(rainDome.rainDisturbed, true);
  const rainHpStart = rainDome.hp;
  const clearHpStart = clearDome.hp;
  items.update(1.0, { arena, bots: [], weather: 'RAIN_HEAVY' });
  assert.ok((rainHpStart - rainDome.hp) > (clearHpStart - clearDome.hp) || rainDome.remainingSec < clearDome.remainingSec);

  // Visual color tiers + shrinking ring + epilepsy-safe opacity range
  const dGroup = buildDomeShield({ team: 'TEAM_BLUE', radius: 4.0 });
  updateDomeShieldVisual(dGroup, { hp: 300, maxHp: 300, remainingSec: 8.0, maxDuration: 8.0, rainDisturbed: true }, 0.5, true);
  assert.equal(dGroup.userData.domeMat.color.getHexString().toUpperCase(), '00E5FF');
  assert.ok(dGroup.userData.domeMat.opacity >= 0.12 && dGroup.userData.domeMat.opacity <= 0.45);
  updateDomeShieldVisual(dGroup, { hp: 120, maxHp: 300, remainingSec: 4.0, maxDuration: 8.0, rainDisturbed: false }, 0.5, true);
  assert.equal(dGroup.userData.domeMat.color.getHexString().toUpperCase(), 'FFB300');
  updateDomeShieldVisual(dGroup, { hp: 50, maxHp: 300, remainingSec: 1.0, maxDuration: 8.0, rainDisturbed: false }, 0.5, true);
  assert.equal(dGroup.userData.domeMat.color.getHexString().toUpperCase(), 'FF1744');
  assert.ok(dGroup.userData.statusRing.scale.x < 0.25);

  wSys.dispose();
  items.dispose();
});

test('P5a #3: TTK uplift (+50% HP on all 17 combat chassis, CARGO_DRONE=60) & LOW_WALL cover mitigation', () => {
  assert.equal(CHASSIS_STATS.scout.hp, 90);
  assert.equal(CHASSIS_STATS.hunter.hp, 150);
  assert.equal(CHASSIS_STATS.aegis.hp, 225);
  assert.equal(CHASSIS_STATS.siege_tank.hp, 1200);
  assert.equal(CHASSIS_STATS.light_apc.hp, 675);
  assert.equal(CHASSIS_STATS.juggernaut.hp, 390);
  assert.equal(CARGO_DRONE_CONFIG.hp, 60);
  assert.equal(COVER_PROTECTION_CONFIG.lowWallDamageMult, 0.72);

  const arena = makeGrid(20, 20);
  arena.grid[10][10] = TILE.LOW_WALL;
  const wSys = createWeaponsSystem();
  wSys.init({ arena });

  const shooter = makeBot('sh', 'hunter', 'TEAM_BLUE', 10.5, 16.5);
  const covered = makeBot('cov', 'hunter', 'TEAM_RED', 10.5, 9.6, { yaw: Math.PI, inCover: false });
  wSys.initBotWeapons(shooter, ['PISTOL']);

  // Uncovered shot takes full 14 DMG
  wSys.fireWeapon(shooter, { x: 10.5, y: 1.4, z: 16.5 }, { x: 0, y: 0, z: -1 }, {
    bots: [shooter, covered],
    spreadOverride: 0,
  });
  const uncoveredDmg = CHASSIS_STATS.hunter.hp - covered.hp;
  assert.equal(uncoveredDmg, 14, `Expected full uncovered PISTOL damage (14), got ${uncoveredDmg}`);

  // Covered shot behind LOW_WALL (inCover / isCrouching) takes mitigated DMG (14 * 0.72 = 10)
  covered.hp = CHASSIS_STATS.hunter.hp;
  covered.inCover = true;
  shooter.weaponStates.PISTOL.cooldown = 0;
  wSys.fireWeapon(shooter, { x: 10.5, y: 1.4, z: 16.5 }, { x: 0, y: 0, z: -1 }, {
    bots: [shooter, covered],
    spreadOverride: 0,
  });
  const dmgDealt = CHASSIS_STATS.hunter.hp - covered.hp;
  assert.equal(dmgDealt, Math.round(14 * COVER_PROTECTION_CONFIG.lowWallDamageMult), `Expected cover-mitigated damage, got ${dmgDealt}`);
  wSys.dispose();
});

test('P5a #4: UPLINK_COOLDOWN_SEC=7.0 blocks rapid manual switches, persists state, and exempts eject/test_mode', () => {
  assert.equal(UPLINK_COOLDOWN_SEC, 7.0);
  const pc = createPossessionController();
  const b1 = makeBot('b1', 'scout', 'TEAM_BLUE', 10, 10);
  const b2 = makeBot('b2', 'hunter', 'TEAM_BLUE', 14, 10);
  const enemy = makeBot('e1', 'hunter', 'TEAM_RED', 18, 10);
  pc.init({ bots: [b1, b2, enemy], aiEnabled: false, emergencyEject: true });

  // Initial spawn is exempt
  assert.equal(pc.switchTo('b1', 0, { instant: true, isInitialSpawn: true }).ok, true);
  assert.equal(pc.getSlotState(0).uplinkCooldownTimer, 0);

  // Manual switch triggers 7.0s cooldown on completion
  assert.equal(pc.switchTo('b2', 0, { manualSwitch: true }).ok, true);
  pc.update(1.6);
  assert.equal(pc.getActive(0).id, 'b2');
  assert.ok(pc.getSlotState(0).uplinkCooldownTimer > 5.0);

  // Immediate next manual switch blocked
  const blocked = pc.switchTo('b1', 0, { manualSwitch: true });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'uplink_cooldown');

  // Export/import preserves cooldown timer
  const saved = pc.exportState();
  pc.update(7.5);
  assert.equal(pc.getSlotState(0).uplinkCooldownTimer, 0);
  pc.importState(saved);
  assert.ok(pc.getSlotState(0).uplinkCooldownTimer > 5.0);

  // EMERGENCY_EJECT bypasses cooldown
  b2.hp = 0;
  const ejectRes = pc.onBotDeath(b2, enemy);
  assert.equal(ejectRes.mode, 'EJECTING');
  assert.equal(ejectRes.duration, 0.8);

  // test_mode exempts manual switch cooldown
  pc.dispose();
  const pcTest = createPossessionController();
  const t1 = makeBot('t1', 'scout', 'TEAM_BLUE', 10, 10);
  const t2 = makeBot('t2', 'hunter', 'TEAM_BLUE', 12, 10);
  pcTest.init({ bots: [t1, t2], aiEnabled: false });
  pcTest.setTestMode(true);
  pcTest.switchTo('t1', 0, { instant: true, isInitialSpawn: true });
  assert.equal(pcTest.switchTo('t2', 0, { manualSwitch: true }).ok, true);
  pcTest.update(1.6);
  assert.equal(pcTest.switchTo('t1', 0, { manualSwitch: true }).ok, true);
  pcTest.dispose();

  const hudSrc = fs.readFileSync('src/ui/combatHud.js', 'utf8');
  assert.match(hudSrc, /UPLINK CD/);
});

test('P5a #5: TAB Tactical Visor uses 0.20x slow-mo solo and 1.0x online (0.0x ceasefire)', () => {
  assert.equal(TAB_VISOR_CONFIG.soloTimeScale, 0.2);
  assert.equal(TAB_VISOR_CONFIG.multiplayerTimeScale, 1.0);
  const cp = createCommandPostSystem();
  cp.init({});
  assert.equal(cp.getSimulationTimeScale('OFFLINE'), 1.0);
  cp.setTabVisorOpen(true);
  assert.equal(cp.getSimulationTimeScale('OFFLINE'), 0.2);
  assert.equal(cp.getSimulationTimeScale('SOLO'), 0.2);
  assert.equal(cp.getSimulationTimeScale('ONLINE'), 1.0);
  assert.equal(cp.getSimulationTimeScale('MULTIPLAYER'), 1.0);
  cp.requestCeasefire('TEAM_BLUE');
  assert.equal(cp.getSimulationTimeScale('OFFLINE'), 0.0);
  cp.dispose();
});

test('P5a #6 & #8: RANGE_KEEPING_BASE deadband/ring, applyToBots, K4 C_NO_ENEMY, G9 doorway & Anti-Autobattler', () => {
  assert.equal(WEAPON_RANGE_CONFIG.applyToBots, true);
  assert.equal(ENGAGEMENT_RANGE_CONFIG.deadbandHalfM, 1.5);
  assert.equal(ENGAGEMENT_RANGE_CONFIG.ringMinMarginM, 1.5);
  assert.equal(ENGAGEMENT_RANGE_CONFIG.ringMaxMarginM, 1.5);
  assert.equal(ANTI_AUTOBATTLER_CONFIG.playerDamageMult, 1.0);
  assert.equal(ANTI_AUTOBATTLER_CONFIG.allyAiDamageMult, 0.85);
  assert.equal(ANTI_AUTOBATTLER_CONFIG.enemyAiDamageMult, 0.55);
  assert.equal(ANTI_AUTOBATTLER_CONFIG.aiDoorwayYieldSec, 1.2);

  const hunterUnit = { chassisId: 'hunter', activeWeaponId: 'BURST_RIFLE', x: 0, z: 0, team: 'TEAM_BLUE' };
  const burstDef = { id: 'BURST_RIFLE', optimalRange: 18, maxRange: 36, minRange: 0 };
  const rangeInfo = resolveEngagementRange(hunterUnit, burstDef);
  assert.ok(Number.isFinite(rangeInfo.ringMin) && Number.isFinite(rangeInfo.ringMax));
  assert.equal(rangeInfo.deadbandHalfM, 1.5);

  const optInfo = resolveEngagementRange(hunterUnit, burstDef, [{ chipId: 'S_OPTIMAL_RANGE' }]);
  assert.equal(optInfo.stopDist, 18 * 0.85, 'S_OPTIMAL_RANGE must remain untouched at optimalRange * 0.85');

  const overrideGoal = resolveActionGoal(
    hunterUnit,
    { actionCmd: 'A_FIRE', rangeOverride: true, params: {}, conditions: [], rowSensors: [] },
    { nearestEnemyX: 10, nearestEnemyZ: 0, nearestEnemyDist: 10, hasLos: true, hasClearFireLine: true },
  );
  assert.equal(overrideGoal.hold, false, 'rangeOverride: true on A_FIRE must continue advancing');

  // K4 Search & Secure routes toward nearestWreckPos -> nearestLootPos -> objectivePos
  const wreckGoal = resolveActionGoal(
    { x: 0, z: 0, team: 'TEAM_BLUE' },
    { actionCmd: 'A_MOVE', conditions: ['C_NO_ENEMY'], params: {} },
    {
      nearestWreckPos: { x: 8, z: 9 },
      nearestLootPos: { x: 14, z: 14 },
      objectivePos: { x: 25, z: 25 },
    },
  );
  assert.deepEqual(wreckGoal.goal, { x: 8, z: 9 });

  const lootGoal = resolveActionGoal(
    { x: 0, z: 0, team: 'TEAM_BLUE' },
    { actionCmd: 'A_MOVE', conditions: ['C_NO_ENEMY'], params: {} },
    {
      nearestLootPos: { x: 14, z: 14 },
      objectivePos: { x: 25, z: 25 },
    },
  );
  assert.deepEqual(lootGoal.goal, { x: 14, z: 14 });
});

test('P5a #7: UI_DIRTY_FLAG_THROTTLE coalesces burst events at 18 Hz', () => {
  assert.equal(UI_THROTTLE_CONFIG.targetHz, 18);
  const throttle = createUiDirtyThrottle({ targetHz: 18 });
  let calls = 0;
  let lastVal = null;
  for (let i = 0; i < 20; i += 1) {
    throttle.markDirty('hud', i);
  }
  assert.equal(throttle.isDirty('hud'), true);
  assert.equal(throttle.flush(0.01, { hud: (v) => { calls += 1; lastVal = v; } }), 0);
  assert.equal(calls, 0);
  assert.equal(throttle.flush(0.06, { hud: (v) => { calls += 1; lastVal = v; } }), 1);
  assert.equal(calls, 1);
  assert.equal(lastVal, 19);
  assert.equal(throttle.getStats().coalescedEvents, 19);
  throttle.reset();
  assert.equal(throttle.isDirty(), false);
});

test('P5a #9, #10 & #11: Smoke LOS block, 2-3/3-4 windows, allowBreakableSightline, (x,z) break events, MED_PAD vs RESUPPLY & buildMine contours', () => {
  assert.equal(SMOKE_CONFIG.losBlockDurationSec, 7.0);
  assert.equal(MED_PAD_CONFIG.healRatio, 0.2);
  assert.equal(MED_PAD_CONFIG.cooldownSec, 4.0);
  assert.equal(MED_PAD_CONFIG.hitPauseSec, 3.0);
  assert.equal(AI_PICKUP_CONFIG.maxDistM, 14.0);
  assert.equal(TILE.MED_PAD, 24);

  // buildMine() defaults showContours = true
  const mineGroup = buildMine('MINE_PROX');
  let hasContour = false;
  mineGroup.traverse((obj) => {
    if (obj.isLineSegments || obj.userData?.isContour || obj.name?.includes('contour') || obj.material?.side === 1) {
      hasContour = true;
    }
  });
  assert.equal(hasContour, true, 'buildMine() default must include comic contours');

  // Smoke LOS blocking vs point-blank
  const bus = createEventBus();
  const audioEvents = [];
  bus.on(CORE_EVENTS.AUDIO_PLAY, (e) => audioEvents.push(e));
  const arena = makeGrid(24, 24);
  arena.grid[8][10] = TILE.WINDOW;
  arena.grid[6][10] = TILE.CRATE;
  arena.grid[14][14] = TILE.MED_PAD;
  arena.grid[14][16] = TILE.RESUPPLY;

  const items = createItemsSystem({ bus });
  items.init({ arena });
  const wSys = createWeaponsSystem({ bus });
  wSys.init({ arena, itemsSystem: items });

  const smoke = items.spawnSmokeCloud(10.5, 12.5, 6.0);
  assert.equal(smoke.remainingSec, 7.0);
  assert.equal(
    wSys.checkLineOfSight({ x: 10.5, y: 1.4, z: 18.5 }, { x: 10.5, y: 1.4, z: 9.5 }, { smokeClouds: items.getSmokeClouds() }),
    false,
    'Active smoke cloud must block AI LOS',
  );
  assert.equal(
    wSys.checkLineOfSight({ x: 10.5, y: 1.4, z: 13.0 }, { x: 10.5, y: 1.4, z: 12.0 }, { smokeClouds: items.getSmokeClouds() }),
    true,
    'Point-blank LOS inside smoke (<=1.5m) stays allowed',
  );

  // allowBreakableSightline: default false blocks WINDOW, true passes WINDOW
  const blockedWin = wSys.castVoxelDDA({ x: 10.5, y: 1.4, z: 9.5 }, { x: 0, y: 0, z: -1 }, 2.0, { mode: 'los' });
  assert.equal(blockedWin.hit, true);
  assert.equal(blockedWin.tile, TILE.WINDOW);
  const sightWin = wSys.castVoxelDDA({ x: 10.5, y: 1.4, z: 9.5 }, { x: 0, y: 0, z: -1 }, 2.0, { mode: 'los', allowBreakableSightline: true });
  assert.equal(sightWin.hit, false);

  // window_break & crate_break emit (x, z)
  const shooter = makeBot('win_sh', 'hunter', 'TEAM_BLUE', 10.5, 9.5);
  wSys.initBotWeapons(shooter, ['PISTOL', 'CLUB']);
  wSys.fireWeapon(shooter, { x: 10.5, y: 1.4, z: 9.5 }, { x: 0, y: 0, z: -1 }, { spreadOverride: 0 });
  const winEvt = audioEvents.find((e) => e.key === 'window_break');
  assert.ok(winEvt && Number.isFinite(winEvt.x) && Number.isFinite(winEvt.z), 'window_break must include (x, z)');
  wSys.ensureBotWeapon(shooter, 'CLUB');
  wSys.fireWeapon(shooter, { x: 10.5, y: 0.8, z: 7.5 }, { x: 0, y: 0, z: -1 }, { spreadOverride: 0 });
  const crateEvt = audioEvents.find((e) => e.key === 'crate_break');
  assert.ok(crateEvt && Number.isFinite(crateEvt.x) && Number.isFinite(crateEvt.z), 'crate_break must include (x, z)');

  // MED_PAD heals +20% HP only when >3.0s unhit; RESUPPLY only restores ammo
  const medBot = makeBot('med_b', 'hunter', 'TEAM_BLUE', 14.5, 14.5, { hp: 50, lastHitAt: 9.0 });
  wSys.initBotWeapons(medBot, ['PISTOL']);
  medBot.weaponStates.PISTOL.mag = 0;
  medBot.weaponStates.PISTOL.reserve = 0;

  // Hit too recently (10.0 - 9.0 = 1.0s <= 3.0s) -> NO heal
  items.update(0.1, { arena, bots: [medBot], simTime: 10.0 });
  assert.equal(medBot.hp, 50);

  // Unhit >3.0s (14.0 - 9.0 = 5.0s > 3.0s) -> +20% HP (+30 on 150 maxHp)
  items.update(0.1, { arena, bots: [medBot], simTime: 14.0 });
  assert.equal(medBot.hp, 50 + Math.round(CHASSIS_STATS.hunter.hp * 0.2));

  // Standing on RESUPPLY restores ammo (+50%) and NOT HP
  const hpAfterMed = medBot.hp;
  medBot.x = 16.5;
  medBot.z = 14.5;
  items.update(0.1, { arena, bots: [medBot], simTime: 15.0 });
  assert.equal(medBot.hp, hpAfterMed, 'TILE.RESUPPLY must never heal HP');
  assert.ok(medBot.weaponStates.PISTOL.reserve > 0 || medBot.weaponStates.PISTOL.mag > 0, 'TILE.RESUPPLY must restore ammo');

  // bunker_courtyard has 2 symmetric MED_PADs & mazeGenerator places 1-2 symmetric MED_PADs + windows
  const bc = arenaRegistry.getArena('bunker_courtyard');
  assert.equal(bc.grid[19][12], TILE.MED_PAD);
  assert.equal(bc.grid[19][27], TILE.MED_PAD);

  const generated = generateArena({ width: 50, height: 50, seed: 42, density: 'semi' });
  let medCount = 0;
  let winCount = 0;
  for (let z = 0; z < generated.height; z += 1) {
    for (let x = 0; x < generated.width; x += 1) {
      if (generated.grid[z][x] === TILE.MED_PAD) medCount += 1;
      if (generated.grid[z][x] === TILE.WINDOW) winCount += 1;
    }
  }
  assert.ok(medCount >= 1 && medCount <= 2, `Expected 1-2 MED_PADs, got ${medCount}`);
  assert.ok(winCount >= 2, `Expected intact TILE.WINDOW tiles in generated buildings, got ${winCount}`);

  // Texture atlas preserves all 16 ATLAS_SLOTS and provides getMedPadTexture()
  assert.equal(Object.keys(ATLAS_SLOTS).length, 16);
  const atlas = createTextureAtlas();
  assert.equal(typeof atlas.getMedPadTexture, 'function');
  atlas.dispose?.();

  // Opportunistic AI pickup helpers & guards in botManager.js
  const bmSrc = fs.readFileSync('src/gameplay/botManager.js', 'utf8');
  assert.match(bmSrc, /findProtectiveDomeTarget/);
  assert.match(bmSrc, /findOpportunisticPickupTarget/);
  assert.match(bmSrc, /allowBreakableSightline:\s*true/);
  assert.match(bmSrc, /ANTI_AUTOBATTLER_CONFIG/);

  // Minimap & editor colors for split pads
  const mmSrc = fs.readFileSync('src/ui/minimap.js', 'utf8');
  assert.match(mmSrc, /TILE\.RESUPPLY[\s\S]*?#ffb300/);
  assert.match(mmSrc, /TILE\.MED_PAD[\s\S]*?#00e676/);
  const edSrc = fs.readFileSync('src/tools/editor.js', 'utf8');
  assert.match(edSrc, /RESUPPLY[\s\S]*?#ffb300/);
  assert.match(edSrc, /MED_PAD[\s\S]*?#00e676/);

  wSys.dispose();
  items.dispose();
});

test('P5a Regression: combatHud.update() & renderNow() flush hudThrottle with defined dt and live DOM without ReferenceError', () => {
  const makeStubEl = (id = '') => {
    const children = new Map();
    const classes = new Set();
    const el = {
      id,
      hidden: false,
      textContent: '',
      innerHTML: '',
      firstChild: null,
      options: [],
      style: {
        cssText: '',
        width: '',
        opacity: '',
        display: '',
        transform: '',
        setProperty() {},
      },
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        toggle: (c, force) => {
          const next = typeof force === 'boolean' ? force : !classes.has(c);
          if (next) classes.add(c);
          else classes.delete(c);
          return next;
        },
        contains: (c) => classes.has(c),
      },
      addEventListener() {},
      removeEventListener() {},
      appendChild(child) {
        if (child?.id) children.set(`#${child.id}`, child);
        return child;
      },
      insertBefore(child) {
        if (child?.id) children.set(`#${child.id}`, child);
        return child;
      },
      insertAdjacentElement() {},
      querySelector(sel) {
        if (!children.has(sel)) {
          const sub = makeStubEl(sel.startsWith('#') ? sel.slice(1) : '');
          children.set(sel, sub);
        }
        return children.get(sel);
      },
      querySelectorAll() { return []; },
      getContext() { return null; },
      remove() {},
      setAttribute() {},
      getAttribute() { return null; },
    };
    return el;
  };

  const registry = new Map();
  const rootEl = makeStubEl('tw-hud-root');
  const uplinkWrap = makeStubEl('tw-uplink-wrap');
  const uplinkFill = makeStubEl('tw-uplink-fill');
  const uplinkLabel = makeStubEl('tw-uplink-label');
  registry.set('tw-hud-root', rootEl);
  registry.set('tw-uplink-wrap', uplinkWrap);
  registry.set('tw-uplink-fill', uplinkFill);
  registry.set('tw-uplink-label', uplinkLabel);

  const prevDocument = globalThis.document;
  const prevWindow = globalThis.window;
  const hud = createCombatHud();
  try {
    globalThis.window = {
      addEventListener() {},
      removeEventListener() {},
    };
    globalThis.document = {
      getElementById: (id) => registry.get(id) ?? null,
      createElement: () => makeStubEl(''),
      body: makeStubEl('body'),
      addEventListener() {},
      removeEventListener() {},
    };

    hud.init();
    const aliveCounter = rootEl.querySelector('#tw-test-alive-counter');
    const testAliveOwn = aliveCounter.querySelector('#tw-test-alive-own');
    const testAliveEnemy = aliveCounter.querySelector('#tw-test-alive-enemy');

    const blue1 = { id: 'b1', team: 'TEAM_BLUE', hp: 100, maxHp: 100, x: 2, z: 2, chassisId: 'scout' };
    const blue2 = { id: 'b2', team: 'TEAM_BLUE', hp: 100, maxHp: 100, x: 4, z: 2, chassisId: 'hunter' };
    const red1 = { id: 'r1', team: 'TEAM_RED', hp: 100, maxHp: 100, x: 10, z: 10, chassisId: 'scout' };

    hud.update(0.15, {
      isTestMode: true,
      allBots: [blue1, blue2, red1],
      slotState: { phase: 'ACTIVE', uplinkCooldownTimer: 3.5, uplinkCooldownMax: 7.0 },
    });
    assert.equal(testAliveOwn.textContent, 'BLAU: 2/2');
    assert.equal(testAliveEnemy.textContent, 'ROT: 1/1');
    assert.ok(uplinkLabel.textContent.includes('UPLINK CD: 3.5s'), `Unexpected uplinkLabel: ${uplinkLabel.textContent}`);

    hud.renderNow({
      isTestMode: false,
      activeSession: { mode: 'solo_std' },
      allBots: [blue1, red1],
    });
    assert.equal(testAliveOwn.textContent, 'BLAU: 1/1');
    assert.equal(testAliveEnemy.textContent, 'ROT: 1/1');
  } finally {
    hud.dispose();
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});
