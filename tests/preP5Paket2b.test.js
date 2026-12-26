/**
 * TACTICAL WARFARE v1.9-p2b — PRE-P5-Welle Paket 2B Regression Tests
 * 1. #8 Home-Regen-Reset (>=95% HP & >=80% Ammo) & Anti-Jo-Jo-Hysterese
 * 2. #9/#15 Symmetric Blue & Red Home Zones, zero b.homePos regen, hitRecently blocks rechargeBotAtHome (AI & player), deep parking
 * 3. #5 Narrow-corridor yield (Aegis shield vs Scout) & global wall-detour/stuck recovery (siege_tank)
 * 4. #7 AI continuous autofire (Option A mag dump for SMG/MG/MINIGUN) & 60-HP Scout survival > 0.4s
 * 5. #19 Aegis 150 Shield HP break/visual/EMP/chip-skip (even in hysteresis)/10s field & 2s home recharge
 * 6. #28 Signed dot(deltaPos, forward) track/wheel anim, <=1.15x speed cap, dt-scaled mass-weighted tangential separation
 * 7. #29 ENGAGEMENT_RANGE_CONFIG / resolveEngagementRange, hysteresis, overrides & Worker-Sync parity
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AEGIS_SHIELD_CONFIG,
  CHASSIS_STATS,
  CROWD_SEPARATION_CONFIG,
  ENGAGEMENT_RANGE_CONFIG,
  getDefaultChipStack,
  HOME_ZONE_CONFIG,
} from '../src/config/balanceConfig.js';
import { getWeapon } from '../src/config/weaponsRegistry.js';
import { CORE_EVENTS, createEventBus } from '../src/core/eventBus.js';
import { createRng } from '../src/core/rng.js';
import {
  buildSectorGraph,
  createWorkerState,
  processWorkerMessage,
  TEAM_CODE_MAP,
  UNIT_SNAPSHOT_STRIDE,
} from '../src/gameplay/aiWorker.js';
import { createBotManager } from '../src/gameplay/botManager.js';
import {
  evaluateUnitChips,
  evaluateUnitFullIntent,
  resolveActionGoal,
  resolveEngagementRange,
} from '../src/gameplay/chipEvaluatorCore.js';
import { createPossessionController, hasPrio5Emergency } from '../src/gameplay/possession.js';
import { createWeaponsSystem } from '../src/gameplay/weapons.js';
import { buildBunkerCourtyardArena, TILE } from '../src/world/arenaRegistry.js';
import { generateArena } from '../src/world/mazeGenerator.js';
import { buildUnitModel, updateUnitAnimation } from '../src/world/models/unitBuilders.js';

function makeOpenArena(width = 40, height = 40, opts = {}) {
  const grid = Array.from({ length: height }, (_, z) =>
    Uint8Array.from({ length: width }, (_, x) =>
      (x === 0 || z === 0 || x === width - 1 || z === height - 1 ? TILE.WALL : TILE.FLOOR)));
  const startZone = opts.startZone ?? {
    x0: Math.floor(width / 2) - 6,
    z0: height - 9,
    x1: Math.floor(width / 2) + 5,
    z1: height - 2,
    cx: Math.floor(width / 2),
    cz: height - 5.5,
  };
  const enemyHomeZone = opts.enemyHomeZone !== undefined
    ? opts.enemyHomeZone
    : {
        x0: Math.floor(width / 2) - 6,
        z0: 1,
        x1: Math.floor(width / 2) + 5,
        z1: 8,
        cx: Math.floor(width / 2),
        cz: 4.5,
        active: true,
      };
  for (let z = startZone.z0; z <= startZone.z1; z += 1) {
    for (let x = startZone.x0; x <= startZone.x1; x += 1) {
      if (grid[z]?.[x] !== undefined) grid[z][x] = TILE.START_ZONE;
    }
  }
  return {
    id: 'test_open_p2b',
    width,
    height,
    grid,
    ceilingMask: Array.from({ length: height }, () => new Uint8Array(width)),
    startZone,
    enemyHomeZone,
    extractionPoint: { x: Math.floor(width / 2), z: 4.5, x0: Math.floor(width / 2) - 1, z0: 3, x1: Math.floor(width / 2) + 1, z1: 5 },
    crates: [],
    windows: [],
    tacticalGates: [],
  };
}

function makeBot(id, chassisId, team, x, z, overrides = {}) {
  const stats = CHASSIS_STATS[chassisId] ?? CHASSIS_STATS.scout;
  const stack = overrides.chipStack ?? getDefaultChipStack(chassisId);
  return {
    id,
    name: id,
    chassisId,
    team,
    ownerSlot: team === 'TEAM_BLUE' ? 0 : 2,
    x,
    y: Number(stats.flightElevation) > 0 ? stats.flightElevation : 0,
    z,
    yaw: 0,
    pitch: 0,
    turretYaw: 0,
    radius: stats.radius,
    hp: stats.hp,
    maxHp: stats.hp,
    ammoRatio: 1,
    homePos: { x, z },
    lastHitAt: -99,
    roe: 'FEUER_FREI',
    isPlayerControlled: false,
    isMoving: false,
    chipStack: stack.map((s) => ({ ...s, conditions: [...(s.conditions ?? [])], params: { ...(s.params ?? {}) } })),
    ...overrides,
  };
}

test('v1.9-p2b #8: Home recharge waits for >=95% HP & >=80% ammo, resets RETREAT/stale A_RETREAT, and avoids jo-jo retreat', () => {
  const arena = makeOpenArena(40, 40);
  const wSys = createWeaponsSystem({ rng: createRng(11) });
  wSys.init({ arena });
  const bm = createBotManager({ rng: createRng(12) });
  bm.init({ arena, weaponsSystem: wSys });

  assert.equal(HOME_ZONE_CONFIG.readyHpRatio, 0.95);
  assert.equal(HOME_ZONE_CONFIG.readyAmmoRatio, 0.80);

  const bot = makeBot('b_hyst', 'hunter', 'TEAM_BLUE', arena.startZone.cx, arena.startZone.cz, {
    hp: 30,
    maxHp: 100,
    ammoRatio: 0.4,
    directCommand: { type: 'RETREAT', expiresAt: 999 },
    isRechargingAtHome: true,
    chipStack: [
      { prio: 4, chipId: 'A_RETREAT', conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { percent: 30 } }, params: {} },
      { prio: 1, chipId: 'A_FIRE', conditions: ['C_HAS_LOS'], params: {} },
    ],
  });
  wSys.initBotWeapons(bot);
  const ws = bot.weaponStates[bot.activeWeaponId];
  ws.mag = Math.floor(getWeapon(bot.activeWeaponId).magSize * 0.4);
  ws.reserve = 0;

  // Recharge to ~85% HP — must STILL be recharging at home (not exiting at old 80%)
  for (let i = 0; i < 55; i += 1) {
    bm.update(0.1, { arena, bots: [bot], weaponsSystem: wSys });
  }
  assert.ok(bot.hp >= 80 && bot.hp < 95, `Expected HP in [80,95), got ${bot.hp}`);
  assert.equal(bot.isRechargingAtHome, true, 'Must stay recharging at home past 80% HP');
  assert.equal(bot.directCommand?.type, 'RETREAT', 'RETREAT must stay until >=95% HP & >=80% ammo');

  // Continue until >=95% HP & >=80% ammo -> clean reset
  for (let i = 0; i < 40; i += 1) {
    bm.update(0.1, { arena, bots: [bot], weaponsSystem: wSys });
  }
  assert.ok(bot.hp >= 95, `Expected HP >= 95, got ${bot.hp}`);
  assert.ok(bot.ammoRatio >= 0.80, `Expected ammoRatio >= 0.80, got ${bot.ammoRatio}`);
  assert.equal(bot.isRechargingAtHome, false, 'isRechargingAtHome must reset at >=95% HP & >=80% ammo');
  assert.equal(bot.directCommand, null, 'RETREAT directCommand must clear after full recharge');
  assert.notEqual(bm.getIntent(bot.id)?.actionCmd, 'A_RETREAT', 'Stale A_RETREAT intent must be cleared');

  // Anti-yo-yo: 1 hit drops HP 95 -> 85 (still way above C_HP_BELOW 30%) -> stays in combat
  bot.hp = 85;
  bot.lastHitAt = 9.0;
  const enemy = makeBot('r_far', 'scout', 'TEAM_RED', 20, 12);
  wSys.initBotWeapons(enemy);
  bm.update(0.25, { arena, bots: [bot, enemy], weaponsSystem: wSys });
  assert.equal(bot.isRechargingAtHome, false, 'Single hit from 95% -> 85% must not trigger jo-jo recharge');
  assert.equal(hasPrio5Emergency(bot), null);
  assert.notEqual(bm.getIntent(bot.id)?.actionCmd, 'A_RETREAT');
  bm.dispose();
});

test('v1.9-p2b #9/#15: Symmetric Home Zones, zero b.homePos healing, hitRecently blocks recharge (AI & player), deep parking', () => {
  // 1. Symmetric Home Zones in mazeGenerator & buildBunkerCourtyardArena
  const symArena = generateArena({ size: 60, seed: 777, symmetricHomeZones: true });
  assert.ok(symArena.startZone && symArena.enemyHomeZone);
  assert.equal(symArena.enemyHomeZone.active, true);
  assert.ok(symArena.startZone.z1 - symArena.startZone.z0 + 1 >= 5);
  assert.ok(symArena.enemyHomeZone.z1 - symArena.enemyHomeZone.z0 + 1 >= 5);

  const asymArena = generateArena({ size: 60, seed: 777, symmetricHomeZones: false });
  assert.equal(asymArena.enemyHomeZone.active, false);

  const bcSym = buildBunkerCourtyardArena({ symmetricHomeZones: true });
  const bcAsym = buildBunkerCourtyardArena({ symmetricHomeZones: false });
  assert.equal(bcSym.enemyHomeZone.active, true);
  assert.equal(bcAsym.enemyHomeZone.active, false);

  // 2. Red enemy on its own b.homePos with inactive enemyHomeZone heals 0 HP/s
  const noRedHome = makeOpenArena(40, 40, { enemyHomeZone: { x0: 14, z0: 1, x1: 25, z1: 8, cx: 20, cz: 4.5, active: false } });
  const wSys = createWeaponsSystem({ rng: createRng(21) });
  wSys.init({ arena: noRedHome });
  const bm = createBotManager({ rng: createRng(22) });
  bm.init({ arena: noRedHome, weaponsSystem: wSys });
  const redSpawnBot = makeBot('r_spawn', 'hunter', 'TEAM_RED', 20, 4.5, { hp: 50, maxHp: 100, homePos: { x: 20, z: 4.5 } });
  wSys.initBotWeapons(redSpawnBot);
  for (let i = 0; i < 10; i += 1) {
    bm.update(0.1, { arena: noRedHome, bots: [redSpawnBot], weaponsSystem: wSys });
  }
  assert.equal(redSpawnBot.hp, 50, 'Red enemy must NOT heal at b.homePos when enemyHomeZone is inactive');

  // 3. hitRecently <= 3.0s blocks rechargeBotAtHome() itself (0 HP/s) for AI AND player-controlled bots
  const activeArena = makeOpenArena(40, 40);
  bm.init({ arena: activeArena, weaponsSystem: wSys });
  const aiHurt = makeBot('b_hit_ai', 'hunter', 'TEAM_BLUE', activeArena.startZone.cx, activeArena.startZone.cz, {
    hp: 40,
    maxHp: 100,
    lastHitAt: 0.0,
    isRechargingAtHome: true,
  });
  const playerHurt = makeBot('b_hit_p', 'hunter', 'TEAM_BLUE', activeArena.startZone.cx + 2, activeArena.startZone.cz, {
    hp: 40,
    maxHp: 100,
    lastHitAt: 0.0,
    isPlayerControlled: true,
  });
  wSys.initBotWeapons(aiHurt);
  wSys.initBotWeapons(playerHurt);
  bm.update(0.5, { arena: activeArena, bots: [aiHurt, playerHurt], weaponsSystem: wSys });
  assert.equal(aiHurt.hp, 40, 'AI bot under recent hit must heal 0 HP/s in home zone');
  assert.equal(playerHurt.hp, 40, 'Player bot under recent hit must heal 0 HP/s in home zone');

  // 4. Safe player-controlled bot inside startZone regenerates HP & ammo
  const playerSafe = makeBot('b_safe_p', 'hunter', 'TEAM_BLUE', activeArena.startZone.cx, activeArena.startZone.cz, {
    hp: 50,
    maxHp: 100,
    lastHitAt: -10,
    isPlayerControlled: true,
  });
  wSys.initBotWeapons(playerSafe);
  const pWs = playerSafe.weaponStates[playerSafe.activeWeaponId];
  pWs.mag = 0;
  pWs.reserve = 0;
  for (let i = 0; i < 10; i += 1) {
    bm.update(0.1, { arena: activeArena, bots: [playerSafe], weaponsSystem: wSys });
  }
  assert.ok(playerSafe.hp > 58, `Safe player bot should regenerate HP in Home Zone, got ${playerSafe.hp}`);
  assert.ok(pWs.mag + pWs.reserve > 0, 'Safe player bot should refill ammo in Home Zone');

  // 5. Deep parking moves retreating bot deeper than front edge of startZone
  const edgeRetreat = makeBot('b_deep', 'hunter', 'TEAM_BLUE', activeArena.startZone.cx, activeArena.startZone.z0, {
    hp: 40,
    maxHp: 100,
    directCommand: { type: 'RETREAT', expiresAt: 99 },
  });
  wSys.initBotWeapons(edgeRetreat);
  const startZ = edgeRetreat.z;
  for (let i = 0; i < 10; i += 1) {
    bm.update(0.1, { arena: activeArena, bots: [edgeRetreat], weaponsSystem: wSys });
  }
  assert.ok(edgeRetreat.z > startZ + 1.0, `Bot should park deeper into Home Zone (startZ=${startZ}, endZ=${edgeRetreat.z})`);
  bm.dispose();
});

test('v1.9-p2b #5: Narrow-corridor yield (Aegis vs Scout) & global wall-detour/stuck recovery (siege_tank)', () => {
  // 1. Narrow horizontal corridor at z=20 (wall at z=18 and z=22) with side pocket at x=20, z=22..24
  const corrArena = makeOpenArena(40, 40);
  for (let x = 8; x <= 32; x += 1) {
    corrArena.grid[18][x] = TILE.WALL;
    if (x < 19 || x > 21) corrArena.grid[22][x] = TILE.WALL;
  }
  const wSys = createWeaponsSystem({ rng: createRng(31) });
  wSys.init({ arena: corrArena });
  const bm = createBotManager({ rng: createRng(32) });
  bm.init({ arena: corrArena, weaponsSystem: wSys });

  const aegis = makeBot('b_aegis', 'aegis', 'TEAM_BLUE', 17, 20.5, {
    yaw: -Math.PI / 2,
    aegisShieldActive: true,
    aegisShieldHp: 150,
    chipStack: [{ prio: 4, chipId: 'A_MOVE', conditions: ['C_HAS_OBJECTIVE'], params: {} }],
  });
  const scout = makeBot('b_scout', 'scout', 'TEAM_BLUE', 22.5, 20.5, {
    yaw: Math.PI / 2,
    directCommand: { type: 'RETREAT', expiresAt: 99 },
  });
  wSys.initBotWeapons(aegis);
  wSys.initBotWeapons(scout);
  for (let i = 0; i < 20; i += 1) {
    bm.update(0.1, { arena: corrArena, bots: [aegis, scout], weaponsSystem: wSys });
  }
  assert.ok(scout._detour !== undefined || Math.abs(scout.z - 20.5) > 0.25 || scout.x > 22.5,
    `Lower-priority Scout should yield/sidestep for shielded Aegis (scout=${scout.x.toFixed(2)},${scout.z.toFixed(2)})`);

  // 2. siege_tank exiting walled startZone around a wall obstacle & retreating around wall
  const tankArena = makeOpenArena(40, 40);
  for (let x = 14; x <= 26; x += 1) {
    tankArena.grid[28][x] = TILE.WALL; // Wall directly blocking straight exit north from startZone
  }
  const bm2 = createBotManager({ rng: createRng(33) });
  wSys.init({ arena: tankArena });
  bm2.init({ arena: tankArena, weaponsSystem: wSys });
  const tank = makeBot('b_tank', 'siege_tank', 'TEAM_BLUE', 20, 34, {
    hp: 300,
    maxHp: 300,
    chipStack: [{ prio: 3, chipId: 'A_MOVE', conditions: ['C_HAS_OBJECTIVE'], params: {} }],
  });
  wSys.initBotWeapons(tank);
  for (let i = 0; i < 140; i += 1) {
    bm2.update(0.1, {
      arena: tankArena,
      bots: [tank],
      weaponsSystem: wSys,
      objectivePos: { x: 20, z: 18 },
    });
  }
  assert.ok(tank.z < 28, `siege_tank must navigate around blocking wall north of Home Zone (z=${tank.z.toFixed(2)})`);

  // Retreat back south around the same wall while damaged (so it stays in Home Zone instead of immediately re-engaging)
  tank.hp = 150;
  tank.directCommand = { type: 'RETREAT', expiresAt: 999 };
  for (let i = 0; i < 160; i += 1) {
    bm2.update(0.1, { arena: tankArena, bots: [tank], weaponsSystem: wSys });
  }
  assert.ok(tank.z > 28, `siege_tank must navigate back into Home Zone around wall (z=${tank.z.toFixed(2)})`);

  bm.dispose();
  bm2.dispose();
});

test('v1.9-p2b #7: AI full-auto weapons dump magazine continuously (Option A) and 60-HP Scout survives > 0.4s', () => {
  const arena = makeOpenArena(40, 40);
  const wSys = createWeaponsSystem({ rng: createRng(41) });
  wSys.init({ arena });
  const bm = createBotManager({ rng: createRng(42) });
  bm.init({ arena, weaponsSystem: wSys });

  const shooter = makeBot('r_mg', 'hunter', 'TEAM_RED', 20, 12, {
    activeWeaponId: 'MG',
    yaw: Math.PI,
    aiFireCd: 0,
    chipStack: [{ prio: 4, chipId: 'A_FIRE', conditions: ['C_HAS_LOS'], params: { mode: 'Salve' } }],
  });
  const scout = makeBot('b_sc', 'scout', 'TEAM_BLUE', 20, 23, {
    hp: 60,
    maxHp: 60,
    roe: 'NICHT_SCHIESSEN',
    directCommand: { type: 'WAIT', expiresAt: 999 },
  });
  wSys.initBotWeapons(shooter);
  shooter._customLoadout = true;
  wSys.ensureBotWeapon(shooter, 'MG', { allowTestAll: true });
  shooter.activeWeaponId = 'MG';
  wSys.initBotWeapons(scout);
  const startMag = shooter.weaponStates.MG.mag;

  // Step 0.6s (first scan triggers at 0.2s, then 0.4s of continuous MG autofire) — Scout must still be alive AND MG fires >=3 rounds
  for (let i = 0; i < 12; i += 1) {
    wSys.update(0.05, { arena, bots: [shooter, scout] });
    bm.update(0.05, { arena, bots: [shooter, scout], weaponsSystem: wSys });
  }
  const firedIn04 = startMag - shooter.weaponStates.MG.mag;
  assert.ok(firedIn04 >= 3, `AI MG should fire continuously (>=3 rounds in 0.4s post-scan), fired ${firedIn04}`);
  assert.ok(scout.hp > 0, `60-HP Scout at 11m must survive >0.4s under AI MG autofire (hp=${scout.hp})`);

  // Continue until mag drains to 0 and auto-reload starts
  let sawReload = false;
  for (let i = 0; i < 240; i += 1) {
    scout.hp = 60; // Keep target alive to verify full mag dump
    wSys.update(0.05, { arena, bots: [shooter, scout] });
    bm.update(0.05, { arena, bots: [shooter, scout], weaponsSystem: wSys });
    if ((shooter.weaponStates.MG.reloadTimer ?? 0) > 0) {
      sawReload = true;
      break;
    }
  }
  assert.equal(sawReload, true, 'AI MG should continuously dump full magazine and trigger auto-reload');

  // Verify SMG also uses full-auto continuous cadence
  const smgShooter = makeBot('r_smg', 'scout', 'TEAM_RED', 20, 12, {
    activeWeaponId: 'SMG',
    yaw: Math.PI,
    aiFireCd: 0,
    chipStack: [{ prio: 4, chipId: 'A_FIRE', conditions: ['C_HAS_LOS'], params: { mode: 'Salve' } }],
  });
  wSys.initBotWeapons(smgShooter);
  wSys.ensureBotWeapon(smgShooter, 'SMG', { allowTestAll: true });
  smgShooter.activeWeaponId = 'SMG';
  const smgStart = smgShooter.weaponStates.SMG.mag;
  for (let i = 0; i < 14; i += 1) {
    scout.hp = 60;
    wSys.update(0.05, { arena, bots: [smgShooter, scout] });
    bm.update(0.05, { arena, bots: [smgShooter, scout], weaponsSystem: wSys });
  }
  assert.ok(smgStart - smgShooter.weaponStates.SMG.mag >= 3, 'AI SMG must fire continuously in Option A');
  bm.dispose();
});

test('v1.9-p2b #19: Aegis 150 Shield HP break, EMP 3x damage, visual hide, immediate chip skip & field/home recharge', () => {
  const arena = makeOpenArena(40, 40);
  const bus = createEventBus();
  const audioKeys = [];
  const hitEvents = [];
  bus.on(CORE_EVENTS.AUDIO_PLAY, (e) => audioKeys.push(e.key));
  bus.on(CORE_EVENTS.COMBAT_HIT, (e) => hitEvents.push(e));
  const bursts = [];
  const mockRenderer = { spawnDebrisBurst: (cfg) => bursts.push(cfg) };

  const wSys = createWeaponsSystem({ bus, rng: createRng(51) });
  wSys.init({ arena, worldRenderer: mockRenderer });

  const aegis = makeBot('b_aeg', 'aegis', 'TEAM_BLUE', 20, 20, {
    yaw: 0, // facing -Z (north)
    aegisShieldActive: true,
    aegisShieldMaxHp: AEGIS_SHIELD_CONFIG.maxHp,
    aegisShieldHp: AEGIS_SHIELD_CONFIG.maxHp,
    aegisShieldBroken: false,
    aegisShieldLastHitAt: -99,
    simTime: 1.0,
  });
  const empShooter = makeBot('r_emp', 'hunter', 'TEAM_RED', 20, 12, { activeWeaponId: 'EMP' });
  const mgShooter = makeBot('r_mg2', 'hunter', 'TEAM_RED', 20, 12, { activeWeaponId: 'MG' });
  wSys.initBotWeapons(aegis);
  wSys.initBotWeapons(empShooter);
  empShooter._customLoadout = true;
  wSys.ensureBotWeapon(empShooter, 'EMP', { allowTestAll: true });
  empShooter.activeWeaponId = 'EMP';
  wSys.initBotWeapons(mgShooter);
  mgShooter._customLoadout = true;
  wSys.ensureBotWeapon(mgShooter, 'MG', { allowTestAll: true });
  mgShooter.activeWeaponId = 'MG';

  // EMP deals 3x damage to shield
  wSys.fireWeapon(empShooter, { x: 20, y: 1.2, z: 12 }, { x: 0, y: 0, z: 1 }, {
    bots: [aegis, empShooter],
    spreadOverride: 0,
  });
  const hpAfterEmp = aegis.aegisShieldHp;
  assert.ok(hpAfterEmp < AEGIS_SHIELD_CONFIG.maxHp, `EMP must deplete Aegis shield (hp=${hpAfterEmp})`);
  assert.equal(aegis.aegisShieldLastHitAt, 1.0);

  // Break shield completely with front MG shots
  for (let i = 0; i < 40 && !aegis.aegisShieldBroken; i += 1) {
    mgShooter.weaponStates.MG.cooldown = 0;
    mgShooter.weaponStates.MG.mag = 60;
    wSys.fireWeapon(mgShooter, { x: 20, y: 1.2, z: 12 }, { x: 0, y: 0, z: 1 }, {
      bots: [aegis, mgShooter],
      spreadOverride: 0,
    });
  }
  assert.equal(aegis.aegisShieldHp, 0);
  assert.equal(aegis.aegisShieldBroken, true);
  assert.equal(aegis.aegisShieldActive, false);
  assert.ok(audioKeys.includes('shield_hit') && audioKeys.includes('window_break'), 'Break must emit shield_hit + window_break');
  assert.ok(hitEvents.some((e) => e.shieldBroken === true), 'COMBAT_HIT must flag shieldBroken');
  assert.ok(bursts.some((b) => b.count >= 16), 'Break must spawn shatter sparks');

  // Visual hides glow & rim meshes when broken; tints amber <35%
  const mesh = buildUnitModel('aegis', { teamId: 'TEAM_BLUE' });
  updateUnitAnimation(mesh, { ...aegis, aegisShieldHp: 40, aegisShieldBroken: false, aegisShieldActive: true }, 0.016);
  assert.equal(mesh.userData.pivots.aegisGlowMesh.visible, true);
  assert.equal(mesh.userData.pivots.aegisGlowMesh.material.color.getHexString(), 'ffab00');
  updateUnitAnimation(mesh, { ...aegis }, 0.016);
  assert.equal(mesh.userData.pivots.aegisGlowMesh.visible, false);
  assert.ok(mesh.userData.pivots.aegisRimMeshes.every((r) => r.visible === false));

  // IQ chip skips A_SHIELD immediately even during 0.6s hysteresis window
  const evalBroken = evaluateUnitChips(
    {
      ...aegis,
      lastFiredChipId: 'A_SHIELD',
      lastFiredChipIdx: 0,
      lastChipSwitchAt: 0.9,
      chipStack: [
        { prio: 4, chipId: 'A_SHIELD', conditions: ['C_HAS_LOS'], params: {} },
        { prio: 2, chipId: 'A_FIRE', conditions: ['C_HAS_LOS'], params: {} },
      ],
    },
    { hasLos: true, nearestEnemyId: 'r_mg2', nearestEnemyDist: 8, enemyCount: 1 },
    1.0,
  );
  assert.equal(evalBroken.chipFiredId, 'A_FIRE', 'Broken Aegis must skip A_SHIELD immediately even within hysteresis');

  // Recharge: 10s delay outside Home Zone vs 2s delay + 2.5x speed inside safe Home Zone
  const bm = createBotManager({ rng: createRng(52) });
  bm.init({ arena, weaponsSystem: wSys });
  const fieldAegis = makeBot('b_faeg', 'aegis', 'TEAM_BLUE', 20, 20, {
    aegisShieldHp: 0,
    aegisShieldMaxHp: 150,
    aegisShieldBroken: true,
    aegisShieldActive: false,
    aegisShieldLastHitAt: 0,
    isPlayerControlled: true,
  });
  for (let i = 0; i < 95; i += 1) {
    bm.update(0.1, { arena, bots: [fieldAegis], weaponsSystem: wSys });
  }
  assert.equal(fieldAegis.aegisShieldHp, 0, 'Field shield must not recharge before 10s');
  for (let i = 0; i < 15; i += 1) {
    bm.update(0.1, { arena, bots: [fieldAegis], weaponsSystem: wSys });
  }
  assert.ok(fieldAegis.aegisShieldHp > 0 && fieldAegis.aegisShieldBroken === false && fieldAegis.aegisShieldActive === true,
    'Field shield must recharge and reactivate after 10s');

  const bmHome = createBotManager({ rng: createRng(53) });
  bmHome.init({ arena, weaponsSystem: wSys });
  const homeAegis = makeBot('b_haeg', 'aegis', 'TEAM_BLUE', arena.startZone.cx, arena.startZone.cz, {
    aegisShieldHp: 0,
    aegisShieldMaxHp: 150,
    aegisShieldBroken: true,
    aegisShieldActive: false,
    aegisShieldLastHitAt: 0,
    isPlayerControlled: true,
  });
  for (let i = 0; i < 30; i += 1) {
    bmHome.update(0.1, { arena, bots: [homeAegis], weaponsSystem: wSys });
  }
  assert.ok(homeAegis.aegisShieldHp >= 55, `Safe Home-Zone shield should recharge fast after 2s delay (hp=${homeAegis.aegisShieldHp})`);
  assert.equal(homeAegis.aegisShieldBroken, false);
  bm.dispose();
  bmHome.dispose();
});

test('v1.9-p2b #28: Track/wheel forward projection, <=1.15x speed cap, dt-scaled mass-weighted tangential separation', () => {
  // 1. Track forward/backward/lateral projection
  const tankMesh = buildUnitModel('siege_tank', { teamId: 'TEAM_BLUE' });
  tankMesh.userData.anim.trackPhaseL = 0;
  tankMesh.userData.anim.trackPhaseR = 0;
  updateUnitAnimation(tankMesh, { forwardSpeed: 2.0, turnRateVel: 0, isMoving: true, actualSpeed: 2.0 }, 0.1);
  assert.ok(tankMesh.userData.anim.trackPhaseL > 0 && tankMesh.userData.anim.trackPhaseR > 0);

  const pAfterFwd = tankMesh.userData.anim.trackPhaseL;
  updateUnitAnimation(tankMesh, { forwardSpeed: -2.0, turnRateVel: 0, isMoving: true, actualSpeed: 2.0 }, 0.1);
  assert.ok(tankMesh.userData.anim.trackPhaseL < pAfterFwd, 'Backward push must roll tracks backward');

  const pAfterBack = tankMesh.userData.anim.trackPhaseL;
  updateUnitAnimation(tankMesh, { forwardSpeed: 0, turnRateVel: 0, isMoving: true, actualSpeed: 2.0 }, 0.1);
  assert.equal(tankMesh.userData.anim.trackPhaseL, pAfterBack, 'Pure lateral motion must keep tracks still');

  const roverMesh = buildUnitModel('awacs_rover', { teamId: 'TEAM_BLUE' });
  const w0 = roverMesh.userData.pivots.wheelPivots[0].rotation.x;
  updateUnitAnimation(roverMesh, { forwardSpeed: 0, vx: 2.0, vz: 0, yaw: 0, turnRateVel: 0, isMoving: true }, 0.1);
  assert.equal(roverMesh.userData.pivots.wheelPivots[0].rotation.x, w0, 'Pure lateral motion must keep wheels still');

  // 2. dt-scaled push & mass-weighted avoidance + right-hand tangential slide
  const arena = makeOpenArena(40, 40);
  const bm = createBotManager({ rng: createRng(61) });
  bm.init({ arena });

  const tankA = makeBot('t_s', 'siege_tank', 'TEAM_BLUE', 20, 20, { yaw: 0 });
  const scoutA = makeBot('s_s', 'scout', 'TEAM_BLUE', 20, 22.0, { yaw: 0 });
  bm.enforceUnitSpacing([tankA, scoutA], 0.01);
  const dSmallDt = Math.abs(scoutA.z - 22.0);
  const tankSmallMove = Math.hypot(tankA.x - 20, tankA.z - 20);

  const tankB = makeBot('t_l', 'siege_tank', 'TEAM_BLUE', 20, 20, { yaw: 0 });
  const scoutB = makeBot('s_l', 'scout', 'TEAM_BLUE', 20, 22.0, { yaw: 0 });
  bm.enforceUnitSpacing([tankB, scoutB], 0.1);
  const dLargeDt = Math.abs(scoutB.z - 22.0);
  assert.ok(dLargeDt > dSmallDt * 2.0, `Separation must scale with dt (small=${dSmallDt.toFixed(4)}, large=${dLargeDt.toFixed(4)})`);
  assert.ok(dSmallDt > tankSmallMove * 3.0, `Scout must yield much more than siege_tank (scout=${dSmallDt.toFixed(4)}, tank=${tankSmallMove.toFixed(4)})`);
  assert.ok(Math.abs(scoutB.x - 20) > 0.005, 'Right-hand tangential slide must add lateral deflection');

  // 3. Hard <=1.15x speed cap per step inside botManager.update()
  const capBot = makeBot('b_cap', 'scout', 'TEAM_BLUE', 20, 20, {
    directCommand: { type: 'WAIT', expiresAt: 999 },
  });
  const pusher = makeBot('b_push', 'siege_tank', 'TEAM_BLUE', 20, 20.1, {
    directCommand: { type: 'WAIT', expiresAt: 999 },
  });
  const dt = 0.05;
  bm.update(dt, { arena, bots: [capBot, pusher] });
  const maxAllowed = CROWD_SEPARATION_CONFIG.baseMoveSpeedMps
    * (CHASSIS_STATS.scout.speed ?? 1.0)
    * 1.0
    * CROWD_SEPARATION_CONFIG.maxStepSpeedMultiplier;
  assert.ok(capBot.actualSpeed <= maxAllowed + 0.01, `actualSpeed (${capBot.actualSpeed.toFixed(2)}) must be <= cap (${maxAllowed.toFixed(2)})`);
  bm.dispose();
});

test('v1.9-p2b #29: ENGAGEMENT_RANGE_CONFIG profiles, +2.5m hysteresis, overrides & Worker-Sync parity', () => {
  const ghostR = resolveEngagementRange({ chassisId: 'ghost', activeWeaponId: 'SNIPER_RIFLE' });
  const stdR = resolveEngagementRange({ chassisId: 'hunter', activeWeaponId: 'MG' });
  const aegisR = resolveEngagementRange({ chassisId: 'aegis', activeWeaponId: 'SMG' });
  const juggR = resolveEngagementRange({ chassisId: 'juggernaut', activeWeaponId: 'MG' });
  const juggFlamerR = resolveEngagementRange({ chassisId: 'juggernaut', activeWeaponId: 'FLAMETHROWER' });
  const tankR = resolveEngagementRange({ chassisId: 'siege_tank', activeWeaponId: 'TANK_CANNON' });
  const droneR = resolveEngagementRange({ chassisId: 'spotter_drone', activeWeaponId: 'POINT_DEFENSE_LASER' });
  const meleeSpecR = resolveEngagementRange({ chassisId: 'leech', activeWeaponId: 'SMG', radius: 0.45 });
  const clubR = resolveEngagementRange({ chassisId: 'scout', activeWeaponId: 'CLUB' });
  const mortarR = resolveEngagementRange({ chassisId: 'mortar', activeWeaponId: 'MORTAR' });

  assert.equal(ghostR.profile, 'sniper');
  assert.ok(ghostR.stopDist >= 18 && ghostR.stopDist <= 34);
  assert.ok(ghostR.resumeDist >= ghostR.stopDist + ENGAGEMENT_RANGE_CONFIG.hysteresisM - 0.01);
  assert.equal(stdR.profile, 'standard');
  assert.ok(aegisR.stopDist >= 6.5 && aegisR.stopDist <= 10.0);
  assert.ok(juggR.stopDist >= 9.0 && juggR.stopDist <= 12.0);
  assert.ok(juggFlamerR.stopDist >= 7.0 && juggFlamerR.stopDist <= 8.0);
  assert.ok(tankR.stopDist >= 12.0 && tankR.stopDist <= 20.0);
  assert.ok(droneR.stopDist >= 10.0 && droneR.stopDist <= 20.0);
  assert.ok(meleeSpecR.stopDist >= 3.5 && meleeSpecR.stopDist <= 5.5);
  assert.equal(clubR.profile, 'melee');
  assert.equal(mortarR.profile, 'mortar');

  // Hysteresis hold -> stay -> resume
  const baseUnit = { id: 'u1', chassisId: 'hunter', team: 'TEAM_BLUE', activeWeaponId: 'MG', x: 20, z: 20, holdingEngagementRange: false };
  const farCtx = { hasLos: true, hasClearFireLine: true, nearestEnemyId: 'e1', nearestEnemyX: 20, nearestEnemyZ: 20 - (stdR.stopDist + 5), nearestEnemyDist: stdR.stopDist + 5 };
  const atStopCtx = { hasLos: true, hasClearFireLine: true, nearestEnemyId: 'e1', nearestEnemyX: 20, nearestEnemyZ: 20 - stdR.stopDist, nearestEnemyDist: stdR.stopDist };
  const midHystDist = (stdR.stopDist + stdR.resumeDist) * 0.5;
  const midCtx = { ...atStopCtx, nearestEnemyDist: midHystDist };
  const pastResumeCtx = { ...atStopCtx, nearestEnemyDist: stdR.resumeDist + 1.0 };
  const noLosCtx = { ...atStopCtx, hasLos: false };

  assert.equal(resolveActionGoal(baseUnit, { actionCmd: 'A_MOVE' }, farCtx).hold, false);
  const stopRes = resolveActionGoal(baseUnit, { actionCmd: 'A_MOVE' }, atStopCtx);
  assert.equal(stopRes.hold, true);
  assert.equal(stopRes.holdingEngagementRange, true);
  assert.equal(resolveActionGoal({ ...baseUnit, holdingEngagementRange: true }, { actionCmd: 'A_MOVE' }, midCtx).hold, true, 'Must stay holding inside hysteresis band');
  assert.equal(resolveActionGoal({ ...baseUnit, holdingEngagementRange: true }, { actionCmd: 'A_MOVE' }, pastResumeCtx).hold, false, 'Must resume past resumeDist');
  assert.equal(resolveActionGoal(baseUnit, { actionCmd: 'A_MOVE' }, noLosCtx).hold, false, 'Must advance when LOS blocked');

  // Overrides respected: A_FLANK, A_RETREAT, A_COVER, S_OPTIMAL_RANGE, S_OBJECTIVE
  const arena = makeOpenArena(40, 40);
  assert.equal(resolveActionGoal(baseUnit, { actionCmd: 'A_FLANK' }, atStopCtx).hold, false);
  const redRetreat = resolveActionGoal({ ...baseUnit, team: 'TEAM_RED', homePos: { x: 1, z: 1 } }, { actionCmd: 'A_RETREAT' }, atStopCtx, { ...arena, enemyHomeZone: { ...arena.enemyHomeZone, active: true } });
  assert.deepEqual(redRetreat.goal, { x: arena.enemyHomeZone.cx, z: arena.enemyHomeZone.cz });
  const redNoHome = resolveActionGoal({ ...baseUnit, team: 'TEAM_RED', homePos: { x: 1, z: 1 } }, { actionCmd: 'A_RETREAT' }, atStopCtx, { ...arena, enemyHomeZone: null });
  assert.notEqual(redNoHome.goal.x, 1, 'A_RETREAT must never fall back to unit.homePos');
  assert.equal(resolveActionGoal(baseUnit, { actionCmd: 'A_COVER' }, { ...atStopCtx, inCover: false, nearestCoverPos: { x: 10, z: 10 } }).goal.x, 10);
  const optRes = resolveEngagementRange({ chassisId: 'hunter', activeWeaponId: 'MG' }, null, ['S_OPTIMAL_RANGE']);
  assert.ok(optRes.stopDist <= getWeapon('MG').optimalRange * 0.90);
  const objRes = resolveActionGoal(baseUnit, { actionCmd: 'A_MOVE', rowSensors: [{ chipId: 'S_OBJECTIVE' }] }, { hasLos: true, nearestEnemyX: 20, nearestEnemyZ: 60, nearestEnemyDist: 40, objectivePos: { x: 20, z: 5 } });
  assert.equal(objRes.hold, false);
  assert.deepEqual(objRes.goal, { x: 20, z: 5 });

  // Worker-Sync parity for holdingEngagementRange & holdPosition
  const wsState = createWorkerState();
  const flatGrid = new Uint8Array(arena.width * arena.height);
  for (let z = 0; z < arena.height; z += 1) flatGrid.set(arena.grid[z], z * arena.width);
  processWorkerMessage({
    type: 'INIT_MAP',
    mapRevision: 1,
    gridUint8: flatGrid,
    width: arena.width,
    height: arena.height,
    startZone: arena.startZone,
    enemyHomeZone: arena.enemyHomeZone,
    sectorGraph: buildSectorGraph(flatGrid, arena.width, arena.height),
  }, wsState);

  const unitPayload = {
    ...baseUnit,
    hpRatio: 1,
    ammoRatio: 1,
    sightRange: 25,
    chips: [{ prio: 3, chipId: 'A_MOVE', conditions: ['C_HAS_LOS'], params: {} }],
  };
  const syncIntent = evaluateUnitFullIntent(unitPayload, atStopCtx, 1.0, null, {
    width: arena.width,
    height: arena.height,
    startZone: arena.startZone,
    enemyHomeZone: arena.enemyHomeZone,
  });
  const snap = new Float32Array(UNIT_SNAPSHOT_STRIDE);
  snap[0] = unitPayload.x;
  snap[1] = 0;
  snap[2] = unitPayload.z;
  snap[3] = 0;
  snap[4] = 1;
  snap[5] = 1;
  snap[6] = TEAM_CODE_MAP.TEAM_BLUE;
  snap[7] = 1;
  snap[8] = 1;
  snap[9] = atStopCtx.nearestEnemyDist;
  const wRes = processWorkerMessage({
    type: 'TICK_BATCH',
    seq: 1,
    mapRevision: 1,
    nowSec: 1.0,
    unitSnapshot: snap,
    units: [{ ...unitPayload, sensorCtx: atStopCtx }],
  }, wsState);
  assert.equal(wRes.intents[0].holdPosition, syncIntent.holdPosition);
  assert.equal(wRes.intents[0].holdingEngagementRange, syncIntent.holdingEngagementRange);
  assert.equal(wRes.intents[0].moveX, syncIntent.moveX);
  assert.equal(wRes.intents[0].moveZ, syncIntent.moveZ);
});
