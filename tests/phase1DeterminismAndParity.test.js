import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { createAudioEngine } from '../src/audio/audioEngine.js';
import * as balanceBarrel from '../src/config/balanceConfig.js';
import * as chipsConfig from '../src/config/chipsConfig.js';
import * as metaConfig from '../src/config/metaProgressionConfig.js';
import * as uiAudioConfig from '../src/config/uiAudioConfig.js';
import * as unitsConfig from '../src/config/unitsConfig.js';
import * as worldEnvConfig from '../src/config/worldEnvConfig.js';
import { FIXED_DT, MAX_SUB_STEPS, createFixedStepAccumulator } from '../src/core/fixedStep.js';
import { createRng } from '../src/core/rng.js';
import { createStore } from '../src/core/state.js';
import { createWorkerState, processWorkerMessage } from '../src/gameplay/aiWorker.js';
import { createBotManager } from '../src/gameplay/botManager.js';
import { createDevMode } from '../src/tools/devMode.js';
import { getWorkshopPurchaseGate, isTesterModeEnabled } from '../src/ui/workshopView.js';
import { TILE } from '../src/world/arenaRegistry.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

function makeOpenArena(width = 60, height = 60) {
  const grid = Array.from({ length: height }, (_, z) =>
    Array.from({ length: width }, (_, x) =>
      x === 0 || z === 0 || x === width - 1 || z === height - 1 ? TILE.WALL : TILE.FLOOR,
    ),
  );
  grid[25][20] = TILE.LOW_WALL;
  return {
    id: 'p1_parity_arena',
    width,
    height,
    grid,
    startZone: { cx: 10, cz: 50 },
    extractionPoint: { x: 50, z: 10 },
  };
}

function makeMockEnv({ phase = 'NIGHT', weather = 'DENSE_FOG' } = {}) {
  const lightZones = [];
  return {
    lightZones,
    getTimePhase: () => phase,
    getWeather: () => weather,
    getSpeedMultiplierAt: () => 0.85,
    getDroneWindMultiplier: () => 1.1,
    isOnIce: () => false,
    getActiveLightZones: () => lightZones,
    addLightZone: (lz) => lightZones.push(lz),
    computeEffectiveSightRange: () => 18,
  };
}

function cloneBots(bots) {
  return bots.map((b) => structuredClone(b));
}

function buildParitySquad() {
  const bots = [];
  for (let i = 0; i < 32; i += 1) {
    const team = i < 16 ? 'TEAM_BLUE' : 'TEAM_RED';
    const x = 6 + (i % 8) * 3;
    const z = i < 16 ? 46 - Math.floor(i / 8) * 2 : 12 + Math.floor((i - 16) / 8) * 2;
    let chassisId = 'hunter';
    let activeWeaponId = 'BURST_RIFLE';
    let chips = [{ chipId: 'A_MOVE', prio: 1, conditions: [] }];
    let envReflex = 'AUTO_TACTICAL';
    let hp = 100;

    if (i === 0) {
      chassisId = 'mortar';
      activeWeaponId = 'MORTAR';
      chips = [{ chipId: 'A_FIRE', prio: 3, conditions: ['C_LOW_VISIBILITY'] }];
    } else if (i === 1) {
      chassisId = 'ghost';
      activeWeaponId = 'SNIPER_RIFLE';
      chips = [
        { chipId: 'S_OPTIMAL_RANGE', prio: 3, conditions: [] },
        { chipId: 'A_FIRE', prio: 3, conditions: ['C_TARGET_MARKED'] },
      ];
    } else if (i === 2) {
      chassisId = 'scout';
      activeWeaponId = 'SMG';
      chips = [{ chipId: 'A_FIRE', prio: 3, conditions: [] }]; // tests out-of-maxRange holdFire
    } else if (i === 3) {
      chassisId = 'hunter';
      chips = [{ chipId: 'A_FLANK', prio: 4, conditions: [], params: { side: 'rechts', distM: 10 } }];
    } else if (i === 4) {
      chassisId = 'hunter';
      hp = 20;
      chips = [{ chipId: 'A_RETREAT', prio: 5, conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }];
    } else if (i === 5) {
      chassisId = 'siege_tank';
      activeWeaponId = 'TANK_CANNON';
      envReflex = 'AUTO_TACTICAL';
    } else if (i === 16) {
      // Marked moving enemy for mortar lead prediction & ghost overclock
      chassisId = 'hunter';
    }

    bots.push({
      id: `b_${i}`,
      chassisId,
      team,
      ownerSlot: team === 'TEAM_BLUE' ? 0 : 2,
      x,
      y: 0,
      z,
      vx: i === 16 ? 2.5 : 0,
      vy: 0,
      vz: i === 16 ? -1.5 : 0,
      yaw: 0,
      hp,
      maxHp: 100,
      ammoRatio: 1,
      markedTimer: i === 16 ? 5 : 0,
      envReflex,
      activeWeaponId,
      chips,
      homePos: { x, z },
      stance: 'VORSTOSS',
      flareCooldown: 0,
    });
  }
  return bots;
}

test('rng.js produces deterministic mulberry32/sfc32 sequences, supports export/import, non-mutating shuffle & fork', () => {
  for (const algorithm of ['sfc32', 'mulberry32']) {
    const a = createRng(424242, { algorithm });
    const b = createRng(424242, { algorithm });
    const seqA = Array.from({ length: 12 }, () => a.next());
    const seqB = Array.from({ length: 12 }, () => b.next());
    assert.deepEqual(seqA, seqB, `${algorithm} must produce identical sequences for identical seeds`);

    const saved = a.exportState();
    const tailA = Array.from({ length: 8 }, () => a.next());
    a.importState(saved);
    const tailReplay = Array.from({ length: 8 }, () => a.next());
    assert.deepEqual(tailA, tailReplay, `${algorithm} exportState/importState must replay exact tail`);
  }

  const rngStr1 = createRng('tactical-seed');
  const rngStr2 = createRng('tactical-seed');
  assert.equal(rngStr1.next(), rngStr2.next());

  const input = [1, 2, 3, 4, 5, 6];
  const sh1 = createRng(77).shuffle(input);
  const sh2 = createRng(77).shuffle(input);
  assert.deepEqual(input, [1, 2, 3, 4, 5, 6], 'shuffle must not mutate input');
  assert.deepEqual(sh1, sh2, 'shuffle must be deterministic');

  const parent = createRng(999);
  const f1 = parent.fork('loot');
  const f2 = parent.fork('weather');
  assert.notEqual(f1.next(), f2.next(), 'fork with different salts should diverge');
});

test('Zero Math.random() calls remain in src/gameplay/', () => {
  const gameplayDir = path.join(ROOT_DIR, 'src', 'gameplay');
  const files = fs.readdirSync(gameplayDir).filter((f) => f.endsWith('.js'));
  assert.ok(files.length > 0);
  for (const file of files) {
    const src = fs.readFileSync(path.join(gameplayDir, file), 'utf8');
    assert.equal(src.includes('Math.random'), false, `Found forbidden Math.random in src/gameplay/${file}`);
  }
});

test('fixedStep.js enforces FIXED_DT=1/60, caps at maxSubSteps=4, accumulates 144Hz frames, and clears on freeze', () => {
  assert.equal(FIXED_DT, 1 / 60);
  assert.equal(MAX_SUB_STEPS, 4);

  const acc = createFixedStepAccumulator();
  let calls = 0;
  const stepDts = [];
  const stepFn = (stepDt) => {
    calls += 1;
    stepDts.push(stepDt);
  };

  // Exact 4/60 -> 4 steps
  const r1 = acc.advance(4 / 60, stepFn);
  assert.equal(r1.steps, 4);
  assert.equal(calls, 4);
  assert.ok(stepDts.every((d) => d === FIXED_DT));

  // Huge frame spike -> capped at maxSubSteps=4
  calls = 0;
  const rSpike = acc.advance(1.0, stepFn);
  assert.equal(rSpike.steps, 4);
  assert.equal(calls, 4);

  // Small 144Hz frames accumulate cleanly
  acc.reset();
  let total144Steps = 0;
  for (let i = 0; i < 6; i += 1) {
    total144Steps += acc.advance(1 / 144, stepFn).steps;
  }
  assert.equal(total144Steps, 2, '6 frames at 144Hz (~41.67ms) should advance 2 fixed 60Hz steps');

  // Freeze resets accumulator so resume does not burst
  acc.advance(1 / 120, stepFn);
  const frozenRes = acc.advance(0.05, stepFn, { frozen: true });
  assert.equal(frozenRes.steps, 0);
  assert.equal(acc.getState().accumulator, 0);
});

test('balanceConfig.js 5-way split matches barrel exports, starter units include mortar, and audio unifies to 120 keys', () => {
  const modules = [unitsConfig, chipsConfig, worldEnvConfig, metaConfig, uiAudioConfig];
  for (const mod of modules) {
    for (const [k, v] of Object.entries(mod)) {
      assert.equal(balanceBarrel[k], v, `Barrel mismatch for ${k}`);
    }
  }

  for (const starter of unitsConfig.STARTER_BOTS) {
    assert.ok(
      unitsConfig.STARTER_UNLOCKED_UNITS.includes(starter.chassisId),
      `STARTER_UNLOCKED_UNITS missing ${starter.chassisId}`,
    );
  }
  assert.equal(unitsConfig.STARTER_UNLOCKED_UNITS.length, 5);
  assert.equal(uiAudioConfig.AUDIO_KEYS.length, 120);

  const engine = createAudioEngine();
  engine.init();
  assert.equal(engine.getKeyCount(), 120);
  engine.dispose();

  const audioEngineSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'audio', 'audioEngine.js'), 'utf8');
  assert.equal(audioEngineSrc.includes('PAKET_B_AUDIO_ENTRIES'), false);
  assert.equal(audioEngineSrc.includes('LOCAL_AUDIO_REGISTRY'), false);
});

test('Workshop Bootcamp gate locks T1/T2/T3 units, gadgets, and upgrades when testerMode=false', () => {
  const store = createStore();
  store.init();
  const freshMeta = store.getSlice('meta');

  assert.equal(isTesterModeEnabled(freshMeta), false);

  // Fresh profile: 0 Bootcamp stages, testerMode=false
  assert.equal(getWorkshopPurchaseGate(freshMeta, { kind: 'unit', itemId: 'scout' }).allowed, true);
  assert.equal(getWorkshopPurchaseGate(freshMeta, { kind: 'unit', itemId: 'mortar' }).allowed, false);
  assert.equal(getWorkshopPurchaseGate(freshMeta, { kind: 'unit', itemId: 'engi' }).allowed, false);
  assert.equal(getWorkshopPurchaseGate(freshMeta, { kind: 'unit', itemId: 'siege_tank' }).allowed, false);
  assert.equal(getWorkshopPurchaseGate(freshMeta, { kind: 'gadget', itemId: 'DOME_SHIELD' }).allowed, false);
  assert.equal(getWorkshopPurchaseGate(freshMeta, { kind: 'weaponUpgrade', itemId: 'SMG' }).allowed, false);

  // 1 stage unlocks T1, still locks T2/gadgets/upgrades
  const bc1 = structuredClone(freshMeta);
  bc1.onboardingState.bootcampCompleted[0] = true;
  assert.equal(getWorkshopPurchaseGate(bc1, { kind: 'unit', itemId: 'mortar' }).allowed, true);
  assert.equal(getWorkshopPurchaseGate(bc1, { kind: 'unit', itemId: 'engi' }).allowed, false);

  // 3 stages unlocks T2, gadgets, weapon upgrades, still locks T3+
  const bc3 = structuredClone(freshMeta);
  for (let i = 0; i < 3; i += 1) bc3.onboardingState.bootcampCompleted[i] = true;
  assert.equal(getWorkshopPurchaseGate(bc3, { kind: 'unit', itemId: 'engi' }).allowed, true);
  assert.equal(getWorkshopPurchaseGate(bc3, { kind: 'gadget', itemId: 'DOME_SHIELD' }).allowed, true);
  assert.equal(getWorkshopPurchaseGate(bc3, { kind: 'weaponUpgrade', itemId: 'SMG' }).allowed, true);
  assert.equal(getWorkshopPurchaseGate(bc3, { kind: 'unit', itemId: 'siege_tank' }).allowed, false);

  // 8 stages unlocks T3+
  const bc8 = structuredClone(freshMeta);
  for (let i = 0; i < 8; i += 1) bc8.onboardingState.bootcampCompleted[i] = true;
  assert.equal(getWorkshopPurchaseGate(bc8, { kind: 'unit', itemId: 'siege_tank' }).allowed, true);

  // bootcampSkipped allows all
  const skipped = structuredClone(freshMeta);
  skipped.onboardingState.bootcampSkipped = true;
  assert.equal(getWorkshopPurchaseGate(skipped, { kind: 'unit', itemId: 'siege_tank' }).allowed, true);

  // devMode.toggleTesterMode enables testerMode + testerUnlockAll + tops up scrap
  const dev = createDevMode({ stateStore: store });
  dev.init({ state: store });
  dev.toggleTesterMode();
  const afterToggle = store.getSlice('meta');
  assert.equal(afterToggle.userSettings.gameplay.testerMode, true);
  assert.equal(afterToggle.userSettings.gameplay.testerUnlockAll, true);
  assert.ok(afterToggle.squadState.scrap >= unitsConfig.TEST_STARTING_SCRAP);
  assert.equal(getWorkshopPurchaseGate(afterToggle, { kind: 'unit', itemId: 'siege_tank' }).allowed, true);
  dev.dispose();
});

test('Worker and Sync evaluation reach full parity via chipEvaluatorCore.js', () => {
  const arenaSync = makeOpenArena();
  const arenaWorker = makeOpenArena();
  const envSync = makeMockEnv({ phase: 'NIGHT', weather: 'DENSE_FOG' });
  const envWorker = makeMockEnv({ phase: 'NIGHT', weather: 'DENSE_FOG' });

  const workerState = createWorkerState();
  const mockWorkerFactory = () => {
    const w = {
      onmessage: null,
      onerror: null,
      postMessage(msg) {
        const res = processWorkerMessage(msg, workerState);
        if (res && w.onmessage) w.onmessage({ data: res });
      },
      terminate() {},
    };
    return w;
  };

  const bmSync = createBotManager();
  const bmWorker = createBotManager({ workerFactory: mockWorkerFactory });
  bmSync.init({ arena: arenaSync });
  bmWorker.init({ arena: arenaWorker });

  const baseSquad = buildParitySquad();
  const botsSync = cloneBots(baseSquad);
  const botsWorker = cloneBots(baseSquad);

  for (let t = 0; t < 4; t += 1) {
    bmSync.update(0.21, { arena: arenaSync, bots: botsSync, environmentSystem: envSync });
    bmWorker.update(0.21, { arena: arenaWorker, bots: botsWorker, environmentSystem: envWorker });
  }

  assert.equal(bmSync.isUsingWorker(), false);
  assert.equal(bmWorker.isUsingWorker(), true);

  const fields = [
    'chipFiredId',
    'prio',
    'overclockBonus',
    'holdPosition',
    'speedMult',
    'holdFire',
    'canFire',
    'aimDelay',
    'activeChipLabel',
    'headlightsOn',
    'moveX',
    'moveZ',
    'goalX',
    'goalZ',
  ];

  for (let i = 0; i < 32; i += 1) {
    const id = `b_${i}`;
    const sInt = bmSync.getIntent(id);
    const wInt = bmWorker.getIntent(id);
    assert.ok(sInt && wInt, `Missing intent for ${id}`);
    for (const field of fields) {
      assert.deepEqual(wInt[field], sInt[field], `Parity mismatch for ${id}.${field}`);
    }
    assert.deepEqual(wInt.leadTargetPos, sInt.leadTargetPos, `Parity mismatch for ${id}.leadTargetPos`);
  }

  // Verify specific enriched fields were populated on both sides
  assert.equal(bmWorker.getIntent('b_1').overclockBonus, 0.1);
  assert.equal(bmWorker.getIntent('b_2').holdFire, true);
  assert.equal(bmWorker.getIntent('b_2').canFire, false);
  assert.ok(bmWorker.getIntent('b_0').leadTargetPos !== null);
  assert.equal(bmWorker.getIntent('b_5').headlightsOn, true); // vehicle lights on at NIGHT
  assert.equal(bmWorker.getIntent('b_1').headlightsOn, false); // infantry lights off at NIGHT
  assert.ok(envWorker.lightZones.length > 0, 'Worker path must apply flareSpec lightZone');

  bmSync.dispose();
  bmWorker.dispose();
});

test('mapRevision invalidates stale worker BATCH_INTENTS after notifyLowWallFlattened', () => {
  const arena = makeOpenArena();
  const bots = buildParitySquad();
  const env = makeMockEnv({ phase: 'DAY', weather: 'CLEAR' });
  const workerState = createWorkerState();
  const inbox = [];
  let workerInstance = null;

  const deferredWorkerFactory = () => {
    workerInstance = {
      onmessage: null,
      onerror: null,
      postMessage(msg) {
        inbox.push(msg);
      },
      terminate() {},
    };
    return workerInstance;
  };

  const bm = createBotManager({ workerFactory: deferredWorkerFactory });
  bm.init({ arena });
  const rev0 = bm.getMapRevision();

  // First update spawns worker and sends INIT_MAP(rev0)
  bm.update(0.05, { arena, bots, environmentSystem: env });
  const initMsg1 = inbox.shift();
  assert.equal(initMsg1.type, 'INIT_MAP');
  assert.equal(initMsg1.mapRevision, rev0);

  // Deliver MAP_READY for rev0
  const ready1 = processWorkerMessage(initMsg1, workerState);
  workerInstance.onmessage({ data: ready1 });

  // Trigger a TICK_BATCH at rev0, hold the response
  bm.update(0.21, { arena, bots, environmentSystem: env });
  const tickMsg1 = inbox.shift();
  assert.equal(tickMsg1.type, 'TICK_BATCH');
  assert.equal(tickMsg1.mapRevision, rev0);
  const staleResponse = processWorkerMessage(tickMsg1, workerState);

  // Flatten wall -> increments mapRevision & clears lastIntents & sends INIT_MAP(rev0+1)
  const rev1 = bm.notifyLowWallFlattened(20, 25);
  assert.equal(rev1, rev0 + 1);
  assert.equal(bm.getIntent('b_0'), null);
  const initMsg2 = inbox.shift();
  assert.equal(initMsg2.type, 'INIT_MAP');
  assert.equal(initMsg2.mapRevision, rev1);

  // Late stale BATCH_INTENTS arrives -> must be discarded!
  workerInstance.onmessage({ data: staleResponse });
  assert.equal(bm.getStaleBatchesDiscarded(), 1);
  assert.equal(bm.getIntent('b_0'), null);

  // Deliver MAP_READY for rev1 and run a fresh batch -> accepted!
  const ready2 = processWorkerMessage(initMsg2, workerState);
  workerInstance.onmessage({ data: ready2 });
  // Ensure group 0 is dispatched or step 4 ticks until b_0 is evaluated
  for (let i = 0; i < 4; i += 1) {
    bm.update(0.21, { arena, bots, environmentSystem: env });
    while (inbox.length > 0) {
      const m = inbox.shift();
      const resp = processWorkerMessage(m, workerState);
      if (resp) workerInstance.onmessage({ data: resp });
    }
  }
  const accepted = bm.getIntent('b_0');
  assert.ok(accepted, 'Fresh intent at new mapRevision must be accepted');
  assert.equal(accepted.mapRevision, rev1);
  assert.equal(bm.getStaleBatchesDiscarded(), 1);

  bm.dispose();
});
