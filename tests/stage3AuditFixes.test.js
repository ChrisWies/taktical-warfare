import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  AUDIO_KEYS,
  AUDIO_REGISTRY,
  CARGO_DRONE_CONFIG,
  CHASSIS_STATS,
  getDefaultChipStack,
} from '../src/config/balanceConfig.js';
import { DEFAULT_CHIP_CONFIGS } from '../src/config/chipsConfig.js';
import { CORE_EVENTS, createEventBus } from '../src/core/eventBus.js';
import { createRng } from '../src/core/rng.js';
import {
  TURN_CREEP_MAX_RAD,
  TURN_CREEP_SPEED_SCALE,
  TURN_FULL_SPEED_RAD,
  VEHICLE_TURN_BEFORE_MOVE,
  createBotManager,
} from '../src/gameplay/botManager.js';
import { createModeManager, HORDE_BASTION_WAVES } from '../src/gameplay/modeManager.js';
import { createPlayerController } from '../src/gameplay/playerController.js';
import { createPossessionController } from '../src/gameplay/possession.js';
import { spawnWaveBots } from '../src/gameplay/spawnUtils.js';
import { createWeaponsSystem } from '../src/gameplay/weapons.js';
import { GALLERY_UNITS, getUnitMeta } from '../src/ui/unitGalleryModal.js';
import { TILE } from '../src/world/arenaRegistry.js';

function makeOpenArena(w = 60, h = 100) {
  const grid = Array.from({ length: h }, (_, z) =>
    Array.from({ length: w }, (__, x) => (x === 0 || z === 0 || x === w - 1 || z === h - 1 ? TILE.WALL : TILE.FLOOR)),
  );
  return {
    id: 'stage3_arena',
    width: w,
    height: h,
    seed: 42,
    grid,
    startZone: { cx: w * 0.5, cz: h - 6, x0: w * 0.5 - 4, z0: h - 9, x1: w * 0.5 + 4, z1: h - 3, radius: 5 },
    extractionPoint: { x: w * 0.5, z: 6 },
    ceilingMask: Array.from({ length: h }, () => Array(w).fill(0)),
  };
}

function makeBot(id, chassisId, team, x, z, overrides = {}) {
  const stats = CHASSIS_STATS[chassisId] ?? CHASSIS_STATS.hunter;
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
    turretYaw: 0,
    radius: stats.radius,
    hp: stats.hp,
    maxHp: stats.hp,
    ammoRatio: 1,
    chipStack: stack.map((s) => ({
      ...s,
      conditions: [...(s.conditions ?? [])],
      params: { ...(s.params ?? {}) },
      ...(s.condParams ? { condParams: { ...s.condParams } } : {}),
    })),
    chips: stack.map((s) => ({
      ...s,
      conditions: [...(s.conditions ?? [])],
      params: { ...(s.params ?? {}) },
      ...(s.condParams ? { condParams: { ...s.condParams } } : {}),
    })),
    homePos: { x, z },
    lastHitAt: -10,
    roe: 'FEUER_FREI',
    isPlayerControlled: false,
    isMoving: false,
    ...overrides,
  };
}

test('A1: MODE_WAVE_SPAWN emits and spawns enemies for horde_bastion (with W1 dup guard) & endless_survival (with HP scale & PUSH)', () => {
  const bus = createEventBus();
  const mm = createModeManager();
  mm.init({ eventBus: bus });
  const emitted = [];
  bus.on('MODE_WAVE_SPAWN', (evt) => emitted.push(evt));

  const arena = makeOpenArena(40, 40);
  const bots = [makeBot('blue_1', 'hunter', 'TEAM_BLUE', 20, 34)];
  const botMap = new Map(bots.map((b) => [b.id, b]));
  const createEnemy = ({ chassisId, index, pos, wave, hpScale }) => {
    const b = makeBot(`red_w${wave}_${index}`, chassisId, 'TEAM_RED', pos.x, pos.z);
    if (hpScale > 1) {
      b.maxHp = Math.round(b.maxHp * hpScale);
      b.hp = b.maxHp;
    }
    return b;
  };

  // Duplicate W1 guard for horde_bastion when red enemies already alive
  bots.push(makeBot('red_init', 'scout', 'TEAM_RED', 20, 8));
  botMap.set('red_init', bots[1]);
  const dup = spawnWaveBots({
    arena,
    enemies: HORDE_BASTION_WAVES[0].units,
    bots,
    botMap,
    mode: 'horde_bastion',
    wave: 1,
    createBot: createEnemy,
    getRadius: (cid) => CHASSIS_STATS[cid]?.radius ?? 0.5,
  });
  assert.equal(dup.length, 0, 'Horde W1 duplicate guard should skip spawning when live red enemies already exist');

  // Advance horde_bastion W2 wave spawn
  mm.startMode('horde_bastion');
  mm.advanceWave();
  const hordeSession = mm.getActiveSession();
  mm.update(hordeSession.phaseTimerSec + 0.1, { bots });
  const hordeEvt = emitted.find((e) => e.mode === 'horde_bastion' && e.wave === 2);
  assert.ok(hordeEvt, 'horde_bastion W2 should emit MODE_WAVE_SPAWN');
  const hordeSpawned = spawnWaveBots({
    arena,
    enemies: hordeEvt.enemies,
    bots,
    botMap,
    mode: hordeEvt.mode,
    wave: hordeEvt.wave,
    createBot: createEnemy,
    getRadius: (cid) => CHASSIS_STATS[cid]?.radius ?? 0.5,
  });
  assert.equal(hordeSpawned.length, hordeEvt.enemies.length);

  // endless_survival W2+ HP scaling and PUSH emission
  const endlessBots = [makeBot('b_e', 'hunter', 'TEAM_BLUE', 20, 34)];
  const endlessMap = new Map(endlessBots.map((b) => [b.id, endlessBots[0]]));
  mm.startMode('endless_survival');
  // Clear enemies -> intermission -> wave 2
  mm.update(2.0, { bots: endlessBots });
  mm.update(5.0, { bots: endlessBots });
  const endEvt = emitted.find((e) => e.mode === 'endless_survival' && e.wave === 2);
  assert.ok(endEvt, 'endless_survival W2 should emit MODE_WAVE_SPAWN');
  const w2Spawned = spawnWaveBots({
    arena,
    enemies: ['scout'],
    bots: endlessBots,
    botMap: endlessMap,
    mode: 'endless_survival',
    wave: 2,
    createBot: createEnemy,
    getRadius: (cid) => CHASSIS_STATS[cid]?.radius ?? 0.5,
  });
  assert.equal(w2Spawned.length, 1);
  assert.equal(w2Spawned[0].maxHp, Math.round(CHASSIS_STATS.scout.hp * 1.12));

  // Push past extract gate (wave 5 -> wave 6)
  for (let i = 0; i < 3; i += 1) mm.advanceWave();
  const sPush = mm.resolveExtractOrPush('PUSH');
  assert.equal(sPush.wave, 6);
  assert.ok(emitted.some((e) => e.mode === 'endless_survival' && e.wave === 6), 'PUSH should emit MODE_WAVE_SPAWN for wave 6');

  // Verify src/main.js listener wiring
  const mainSrc = fs.readFileSync('src/main.js', 'utf8');
  assert.match(mainSrc, /eventBus\.on\('MODE_WAVE_SPAWN'/);
  assert.match(mainSrc, /spawnWaveBots\(/);
});

test('A2: B2/B5 player:hit, combat:miss, and notifyDamaged wire cleanly for AI hits, mortar splash, and misses', () => {
  assert.equal(CORE_EVENTS.PLAYER_HIT, 'player:hit');
  assert.equal(CORE_EVENTS.COMBAT_MISS, 'combat:miss');

  const bus = createEventBus();
  const playerHits = [];
  const misses = [];
  const audioKeys = [];
  bus.on(CORE_EVENTS.PLAYER_HIT, (p) => playerHits.push(p));
  bus.on(CORE_EVENTS.COMBAT_MISS, (m) => misses.push(m));
  bus.on(CORE_EVENTS.AUDIO_PLAY, (a) => audioKeys.push(a.key));

  const arena = makeOpenArena(40, 40);
  const wSys = createWeaponsSystem({ bus, rng: createRng(7) });
  wSys.init({ arena });
  const playerBot = makeBot('p1', 'hunter', 'TEAM_BLUE', 20, 20, { isPlayerControlled: true });
  const enemy = makeBot('r1', 'hunter', 'TEAM_RED', 20, 12, { aiFireCd: 0 });
  const farEnemy = makeBot('r2', 'mortar', 'TEAM_RED', 20, 4, { aiFireCd: 0 });
  wSys.initBotWeapons(playerBot);
  wSys.initBotWeapons(enemy);
  wSys.initBotWeapons(farEnemy);

  const poss = createPossessionController({ bus, rng: createRng(7) });
  poss.init({ arena, weaponsSystem: wSys, bots: [playerBot, enemy] });
  poss.switchTo(playerBot.id, 0, { instant: true });

  const pc = createPlayerController({ bus });
  pc.init({
    arena,
    possessionController: poss,
    weaponsSystem: wSys,
    worldRenderer: { setCameraTransform: () => {}, setRicochetPreview: () => {}, clearMortarPreview: () => {}, triggerScreenShake: () => {} },
    bindDomListeners: false,
  });

  // 1. Ray miss emits combat:miss
  wSys.fireWeapon(playerBot, { x: 20, y: 1.4, z: 20 }, { x: 1, y: 0, z: 0 }, { bots: [playerBot, enemy] });
  assert.ok(misses.length >= 1, 'Ray miss should emit combat:miss');

  // 2. Mortar splash miss emits combat:miss
  const missesBeforeMortar = misses.length;
  wSys.fireWeapon(farEnemy, { x: 20, y: 1.4, z: 4 }, { x: 0, y: 0.4, z: 1 }, {
    bots: [farEnemy],
    targetPos: { x: 10, y: 0, z: 20 },
  });
  for (let i = 0; i < 40; i += 1) {
    wSys.update(0.1, { arena, bots: [farEnemy] });
  }
  assert.ok(misses.length > missesBeforeMortar, 'Mortar splash miss should emit combat:miss');

  // 3. Enemy AI hit triggers notifyDamaged -> player:hit + audio + <=0.10s hit flash
  const bm = createBotManager({ bus, rng: createRng(11) });
  bm.init({ arena, weaponsSystem: wSys, possessionController: poss });
  for (let i = 0; i < 20; i += 1) {
    enemy.aiFireCd = 0;
    bm.update(0.05, {
      arena,
      bots: [playerBot, enemy],
      weaponsSystem: wSys,
      possessionController: poss,
      onBotDamaged: (hitBot, dmg, srcPos) => {
        if (hitBot.id === playerBot.id) pc.notifyDamaged(dmg, srcPos);
      },
    });
    if (playerHits.length > 0) break;
  }
  assert.ok(playerHits.length >= 1, 'Enemy AI hit should trigger player:hit');
  assert.ok(audioKeys.includes('player_hit'), 'player_hit audio key should be emitted');
  const fb = pc.getHudFeedback();
  assert.ok(fb.hitFlashRatio > 0 && fb.hitFlashRatio <= 1);
  assert.ok(fb.damageDirRatio > 0);
  pc.update(0.11, { arena, bots: [playerBot, enemy] });
  assert.equal(pc.getHudFeedback().hitFlashRatio, 0, 'hitFlash must end <= 0.10s');

  // 4. Enemy mortar hit via weapons.update notifies active player
  const hitsBeforeMortar = playerHits.length;
  playerBot.hp = playerBot.maxHp;
  farEnemy.weaponStates.MORTAR.mag = 3;
  farEnemy.weaponStates.MORTAR.cooldown = 0;
  wSys.fireWeapon(farEnemy, { x: 20, y: 1.4, z: 4 }, { x: 0, y: 0.4, z: 1 }, {
    bots: [playerBot, farEnemy],
    targetPos: { x: playerBot.x, y: 0, z: playerBot.z },
    spreadOverride: 0,
  });
  for (let i = 0; i < 40; i += 1) {
    wSys.update(0.1, {
      arena,
      bots: [playerBot, farEnemy],
      onBotDamaged: (hitBot, dmg, srcPos) => {
        if (hitBot.id === playerBot.id) pc.notifyDamaged(dmg, srcPos);
      },
    });
    if (playerHits.length > hitsBeforeMortar) break;
  }
  assert.ok(playerHits.length > hitsBeforeMortar, 'Mortar splash hit should trigger player:hit');

  // 5. Verify src/main.js wires notifyIfActivePlayerDamaged across AI, mortar/weapons, and crashingDrones
  const mainSrc = fs.readFileSync('src/main.js', 'utf8');
  assert.match(mainSrc, /onBotDamaged:\s*notifyIfActivePlayerDamaged/);
  assert.match(mainSrc, /DRONE_CRASH[\s\S]{0,180}notifyIfActivePlayerDamaged/);
  pc.dispose();
  bm.dispose();
});

test('A3 (Bug #13): hitRecently and enemyThreatClose abort passive home recharge only, not RETREAT or Prio-5 emergency', () => {
  const arena = makeOpenArena(40, 40);
  const wSys = createWeaponsSystem();
  wSys.init({ arena });
  const bm = createBotManager({ rng: createRng(3) });
  bm.init({ arena, weaponsSystem: wSys });

  // 1. Passive recharge inside home zone aborts when hitRecently
  const homeBot = makeBot('b_home', 'hunter', 'TEAM_BLUE', arena.startZone.cx, arena.startZone.cz, {
    hp: 40,
    maxHp: 100,
    isRechargingAtHome: true,
    lastHitAt: 0.05,
  });
  bm.update(0.1, { arena, bots: [homeBot], weaponsSystem: wSys });
  assert.equal(homeBot.isRechargingAtHome, false, 'hitRecently must abort passive home recharge');

  // 2. Manual RETREAT outside home zone keeps moving toward home even with close enemy and recent hit
  const retreatBot = makeBot('b_ret', 'hunter', 'TEAM_BLUE', 20, 16, {
    hp: 90,
    maxHp: 100,
    lastHitAt: 0.05,
    directCommand: { type: 'RETREAT', expiresAt: 99 },
  });
  const closeEnemy = makeBot('r_close', 'scout', 'TEAM_RED', 20, 12);
  wSys.initBotWeapons(retreatBot);
  wSys.initBotWeapons(closeEnemy);
  const startZ = retreatBot.z;
  for (let i = 0; i < 8; i += 1) {
    bm.update(0.1, { arena, bots: [retreatBot, closeEnemy], weaponsSystem: wSys });
  }
  assert.ok(retreatBot.z > startZ + 1.0, `Manual RETREAT must still move toward home under threat (startZ=${startZ}, endZ=${retreatBot.z})`);

  // 3. Prio-5 emergency (hp < 20%) keeps retreating toward home even with close enemy
  const critBot = makeBot('b_crit', 'hunter', 'TEAM_BLUE', 20, 16, {
    hp: 15,
    maxHp: 100,
    lastHitAt: 0.05,
  });
  const closeEnemy2 = makeBot('r_close2', 'scout', 'TEAM_RED', 20, 12);
  wSys.initBotWeapons(critBot);
  wSys.initBotWeapons(closeEnemy2);
  const critStartZ = critBot.z;
  for (let i = 0; i < 8; i += 1) {
    bm.update(0.1, { arena, bots: [critBot, closeEnemy2], weaponsSystem: wSys });
  }
  assert.ok(critBot.z > critStartZ + 1.0, `Prio-5 emergency must still retreat toward home under threat (startZ=${critStartZ}, endZ=${critBot.z})`);
  bm.dispose();
});

test('A4: heavy_mortar_walker deploy range uses rangeMultiplier (1.9x) and fires at 76m', () => {
  const arena = makeOpenArena(60, 110);
  const wSys = createWeaponsSystem({ rng: createRng(5) });
  wSys.init({ arena });

  const genericRes = wSys.resolveMortarDeploy(
    { deployed: true, stance: 'HALTEN' },
    { maxRange: 40, deploy: { rangeMultiplier: 1.9, speedMultiplier: 1.25 } },
  );
  assert.equal(genericRes.maxRange, 76);

  const walker = makeBot('hmw', 'heavy_mortar_walker', 'TEAM_BLUE', 30, 95, { deployed: true, stance: 'HALTEN', aiFireCd: 0 });
  const target = makeBot('t76', 'hunter', 'TEAM_RED', 30, 19); // 76m away
  wSys.initBotWeapons(walker);
  wSys.initBotWeapons(target);

  const hmDef = wSys.resolveActiveWeaponDef(walker).def;
  const deployInfo = wSys.resolveMortarDeploy(walker, hmDef);
  assert.equal(deployInfo.isDeployed, true);
  assert.equal(deployInfo.maxRange, 95, 'HEAVY_MORTAR maxRange 50 * 1.9 = 95m');

  const bm = createBotManager({ rng: createRng(5) });
  bm.init({ arena, weaponsSystem: wSys });
  const startMag = walker.weaponStates.HEAVY_MORTAR.mag;
  for (let i = 0; i < 25; i += 1) {
    bm.update(0.1, { arena, bots: [walker, target], weaponsSystem: wSys });
  }
  assert.ok(walker.weaponStates.HEAVY_MORTAR.mag < startMag, 'Deployed heavy_mortar_walker should acquire and fire at 76m target');
  bm.dispose();
});

test('A5: juggernaut DEFAULT_CHIP_CONFIGS has no dead-shadowing and A_OVERLOAD executes 1.5s countdown + 120 DMG + wall breach', () => {
  const jugChips = DEFAULT_CHIP_CONFIGS.juggernaut;
  assert.equal(jugChips[0].priority, 5);
  assert.equal(jugChips[0].chip, 'A_OVERLOAD');
  assert.equal(jugChips[1].priority, 4);
  assert.equal(jugChips[1].chip, 'A_RETREAT');
  assert.equal(jugChips[1].condParams.C_HP_BELOW.thresholdPct, 30);
  assert.equal(jugChips[3].chip, 'A_FIRE');
  assert.equal(jugChips[3].priority, 2);

  const bus = createEventBus();
  const audioKeys = [];
  bus.on(CORE_EVENTS.AUDIO_PLAY, (a) => audioKeys.push(a.key));

  const arena = makeOpenArena(30, 30);
  arena.grid[15][17] = TILE.BREACH_WALL;
  arena.grid[15][18] = TILE.LOW_WALL;
  arena.grid[15][14] = TILE.GATE;

  const jug = makeBot('jug1', 'juggernaut', 'TEAM_BLUE', 15.5, 15.5, { hp: 30, maxHp: 260 }); // ~11.5% < 15%
  const victim = makeBot('red1', 'hunter', 'TEAM_RED', 18.5, 15.5, { hp: 200, maxHp: 200, homePos: { x: 2, z: 2 } }); // 3m <= 6m
  const deadCalls = [];
  const wSys = createWeaponsSystem({ bus });
  wSys.init({ arena });
  wSys.initBotWeapons(jug);
  wSys.initBotWeapons(victim);

  const bm = createBotManager({ bus, rng: createRng(9) });
  bm.init({
    arena,
    weaponsSystem: wSys,
    onBotDeath: (dead) => deadCalls.push(dead.id),
  });

  // Trigger countdown
  bm.update(0.1, { arena, bots: [jug, victim], weaponsSystem: wSys });
  assert.equal(jug.overloadActive, true, 'juggernaut <15% HP with enemy <=6m should start overload countdown');
  assert.ok(audioKeys.includes('overload_alarm'), 'overload_alarm should play at countdown start');

  // Step through remaining 1.5s countdown
  for (let i = 0; i < 16; i += 1) {
    bm.update(0.1, { arena, bots: [jug, victim], weaponsSystem: wSys });
  }
  assert.equal(jug.hp, 0, 'juggernaut should be disabled after overload');
  assert.equal(jug.sentToRepairBay, true, 'juggernaut should be sent to repair bay');
  assert.equal(victim.hp, 80, 'victim within 6m should take 120 DMG');
  assert.equal(arena.grid[15][17], TILE.FLOOR, 'BREACH_WALL within 6m should be destroyed');
  assert.equal(arena.grid[15][18], TILE.FLOOR, 'LOW_WALL within 6m should be destroyed');
  assert.equal(arena.grid[15][14], TILE.FLOOR, 'GATE within 6m should be destroyed');
  assert.ok(deadCalls.includes('jug1'), 'onBotDeath should be invoked for overloaded juggernaut');
  bm.dispose();
});

test('B6: unitGalleryModal uses CARGO_DRONE_CONFIG.hp, 17 non-looping AUDIO_REGISTRY keys + silent CARGO_DRONE, and zero obsolete IDs/keys', () => {
  assert.equal(GALLERY_UNITS.length, 18);
  assert.equal(AUDIO_KEYS.length, 129);
  for (const uid of GALLERY_UNITS) {
    const meta = getUnitMeta(uid);
    if (uid === 'CARGO_DRONE') {
      assert.equal(meta.hasWeapon, false);
      assert.equal(meta.soundKey, null);
    } else {
      assert.equal(meta.hasWeapon, true);
      const entry = AUDIO_REGISTRY[meta.soundKey];
      assert.ok(entry, `Invalid soundKey "${meta.soundKey}" for unit "${uid}"`);
      assert.ok(!entry.loop, `Looping soundKey "${meta.soundKey}" not allowed for unit "${uid}"`);
    }
  }
  assert.equal(getUnitMeta('CARGO_DRONE').hp, CARGO_DRONE_CONFIG.hp);
  assert.equal(getUnitMeta('CARGO_DRONE').hp, 60);

  const src = fs.readFileSync('src/ui/unitGalleryModal.js', 'utf8');
  for (const bad of ['shot_rifle', 'shot_minigun', 'shot_sniper', 'shot_mortar', 'shot_cannon', 'shield_up', 'radar_ping', 'drill_active', 'ASSAULT_RIFLE', "'sniper'", "'rail_walker'", "'artillery_spider'", "'recon_drone'"]) {
    assert.equal(src.includes(bad), false, `unitGalleryModal.js must not contain obsolete token ${bad}`);
  }
});

test('B7: playerController uses weapons.checkLineOfSight and blocksLos', () => {
  const src = fs.readFileSync('src/gameplay/playerController.js', 'utf8');
  assert.equal(src.includes('hasLineOfSight'), false, 'playerController.js must not reference nonexistent hasLineOfSight');
  assert.equal(src.includes('blocksLOS'), false, 'playerController.js must not use blocksLOS casing typo');
  assert.match(src, /weapons\?\.checkLineOfSight/);
  assert.match(src, /blocksLos/);
});

test('B8: crashingDrones is hoisted, reset in 3 places, covers CARGO_DRONE, and defers wreck creation to ground impact', () => {
  const src = fs.readFileSync('src/main.js', 'utf8');
  const declIdx = src.indexOf('const crashingDrones = [];');
  const loadArenaIdx = src.indexOf('function loadArenaById(');
  const windowHookIdx = src.indexOf("if (typeof window !== 'undefined')");
  assert.ok(declIdx > 0 && declIdx < loadArenaIdx && declIdx < windowHookIdx, 'crashingDrones must be hoisted into bootstrap scope before loadArenaById');
  assert.ok((src.match(/crashingDrones\.length = 0;/g) ?? []).length >= 3, 'crashingDrones must be cleared in loadArenaById, abortBattle, and clearTeamBots');
  assert.match(src, /'CARGO_DRONE'/);
  assert.match(src, /if \(!isCrashingDrone\) \{\s*wreckSystem\.createWreckFromBot/);
  assert.match(src, /cd\.bot\.x = cd\.x;[\s\S]{0,120}wreckSystem\.createWreckFromBot\(cd\.bot/);
});

test('B9: hygiene fixes in chipEditor, modeManager, audioEngine, and uiAudioConfig', () => {
  const chipSrc = fs.readFileSync('src/ui/chipEditor.js', 'utf8');
  const fnMatch = chipSrc.match(/function ensureBotDefaults[\s\S]{0,900}/);
  assert.ok(fnMatch);
  assert.equal(fnMatch[0].includes('sensors:'), false, 'ensureBotDefaults must not copy obsolete sensors array');

  const modeSrc = fs.readFileSync('src/gameplay/modeManager.js', 'utf8');
  assert.match(modeSrc, /SNIPER_FOG_RECON:\s*\['ghost',\s*'spotter_drone',\s*'hunter',\s*'scout'\]/);
  const testPoolMatch = modeSrc.match(/const allChassis = \[([^\]]+)\]/);
  if (testPoolMatch) {
    const ghostCount = (testPoolMatch[1].match(/'ghost'/g) ?? []).length;
    assert.equal(ghostCount, 1, 'test_mode pool must not duplicate ghost');
  } else {
    assert.equal((modeSrc.match(/SNIPER_FOG_RECON[\s\S]{0,200}'ghost'/g) ?? []).length, 1);
  }

  assert.match(fs.readFileSync('src/audio/audioEngine.js', 'utf8'), /129 Keys/);
  assert.match(fs.readFileSync('src/config/uiAudioConfig.js', 'utf8'), /129 Keys/);
});

test('C10 (DEBT-POSS): possession.js has no autonomous AI loop; botManager.js is sole AI owner with 22/45/0.35 turn constants', () => {
  const possSrc = fs.readFileSync('src/gameplay/possession.js', 'utf8');
  assert.equal(possSrc.includes('function updateAutonomousBots'), false);
  assert.equal(possSrc.includes('function stepAutonomousMove'), false);
  assert.equal(possSrc.includes('setOnBotDeath'), false);

  assert.ok(VEHICLE_TURN_BEFORE_MOVE.has('siege_tank'));
  assert.ok(Math.abs(TURN_FULL_SPEED_RAD - (22 * Math.PI) / 180) < 1e-9);
  assert.ok(Math.abs(TURN_CREEP_MAX_RAD - (45 * Math.PI) / 180) < 1e-9);
  assert.equal(TURN_CREEP_SPEED_SCALE, 0.35);
});
