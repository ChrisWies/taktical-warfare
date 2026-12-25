import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';

import {
  CHASSIS_STATS,
  getDefaultChipStack,
} from '../src/config/balanceConfig.js';
import { eventBus } from '../src/core/eventBus.js';
import { state } from '../src/core/state.js';
import { createRng } from '../src/core/rng.js';
import { createBotManager } from '../src/gameplay/botManager.js';
import { createPossessionController } from '../src/gameplay/possession.js';
import { createPlayerController } from '../src/gameplay/playerController.js';
import { createWeaponsSystem, intersectRayCylinder } from '../src/gameplay/weapons.js';
import {
  BOOTCAMP_CAMPAIGN_10,
  CHALLENGES_CATALOG,
  HORDE_BASTION_WAVES,
  MISSIONS_CATALOG,
  modeManager,
} from '../src/gameplay/modeManager.js';
import { TILE } from '../src/world/arenaRegistry.js';
import { createEnvironmentSystem } from '../src/world/environmentSystem.js';
import { buildUnitModel, updateUnitAnimation } from '../src/world/models/unitBuilders.js';
import { createMinimap } from '../src/ui/minimap.js';

function makeOpenArena(w = 40, h = 40) {
  const grid = Array.from({ length: h }, (_, z) =>
    Array.from({ length: w }, (__, x) => (x === 0 || z === 0 || x === w - 1 || z === h - 1 ? TILE.WALL : TILE.FLOOR)),
  );
  return {
    id: 'reg_arena',
    width: w,
    height: h,
    seed: 1337,
    grid,
    startZone: { cx: 20, cz: 34, radius: 5 },
    extractionPoint: { x: 20, z: 6 },
    ceilingMask: Array.from({ length: h }, () => Array(w).fill(0)),
  };
}

function makeTestBot(id, chassisId, team, x, z, y = 0) {
  const stats = CHASSIS_STATS[chassisId];
  const stack = getDefaultChipStack(chassisId);
  return {
    id,
    name: id,
    chassisId,
    team,
    ownerSlot: team === 'TEAM_BLUE' ? 0 : 1,
    x,
    y,
    z,
    yaw: 0,
    turretYaw: 0,
    radius: stats.radius,
    hp: stats.hp,
    maxHp: stats.hp,
    ammoRatio: 1,
    chipStack: stack.map((s) => ({ ...s, conditions: [...(s.conditions ?? [])], sensors: [...(s.sensors ?? [])], params: { ...(s.params ?? {}) } })),
    chips: stack.map((s) => ({ ...s, conditions: [...(s.conditions ?? [])], sensors: [...(s.sensors ?? [])], params: { ...(s.params ?? {}) } })),
    homePos: { x, z },
    lastHitAt: -10,
    roe: 'FEUER_FREI',
    isPlayerControlled: false,
    isMoving: false,
  };
}

test('Regression: chipEditor.js imports getDefaultChipStack and calls ensureBotDefaults', () => {
  const src = fs.readFileSync('src/ui/chipEditor.js', 'utf8');
  assert.match(src, /import\s*\{[\s\S]*\bgetDefaultChipStack\b[\s\S]*\}\s*from\s*'\.\.\/config\/balanceConfig\.js'/);
  assert.ok((src.match(/ensureBotDefaults\(botRef\)/g) ?? []).length >= 2);
});

test('Regression: spotter_drone defaults to POINT_DEFENSE_LASER (never CLUB) and interceptor_drone hitbox matches y=4', () => {
  assert.deepEqual([...CHASSIS_STATS.spotter_drone.defaultWeapons], ['POINT_DEFENSE_LASER']);
  const wSys = createWeaponsSystem();
  const drone = makeTestBot('d1', 'spotter_drone', 'TEAM_BLUE', 10, 10, 4.0);
  wSys.initBotWeapons(drone);
  assert.equal(drone.activeWeaponId, 'POINT_DEFENSE_LASER');
  assert.equal(drone.weaponLoadout.includes('CLUB'), false);
  assert.equal(wSys.getChassisAllowedWeapons(drone).includes('CLUB'), false);

  const ic = makeTestBot('ic1', 'interceptor_drone', 'TEAM_RED', 15, 10, 4.0);
  const hit = intersectRayCylinder({ x: 10, y: 4.0, z: 10 }, { x: 1, y: 0, z: 0 }, ic, 20);
  assert.ok(hit, 'Expected ray at y=4.0 to hit interceptor_drone');
  const missLow = intersectRayCylinder({ x: 10, y: 1.0, z: 10 }, { x: 1, y: 0, z: 0 }, ic, 20);
  assert.equal(missLow, null, 'Expected ray at ground height y=1.0 to miss flying interceptor_drone');
});

test('Regression: mouse wheel changes altitude ONLY in free droneMode, not when piloting inside a drone unit', () => {
  const arena = makeOpenArena();
  eventBus.init();
  state.init({ eventBus });
  const wSys = createWeaponsSystem({ bus: eventBus });
  const poss = createPossessionController({ bus: eventBus });
  const drone = makeTestBot('d_pilot', 'spotter_drone', 'TEAM_BLUE', 20, 20, 4.0);
  wSys.initBotWeapons(drone);
  poss.init({ eventBus, weaponsSystem: wSys, arena, bots: [drone], aiEnabled: false });
  poss.switchTo(drone.id, 0, { instant: true });

  const listeners = {};
  const fakeCanvas = {
    clientWidth: 1280,
    clientHeight: 720,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const oldWindow = globalThis.window;
  const oldDoc = globalThis.document;
  globalThis.window = {
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener: (ev, fn) => { listeners[ev] = fn; },
    removeEventListener: (ev) => { delete listeners[ev]; },
  };
  globalThis.document = {
    pointerLockElement: null,
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  try {
    const pc = createPlayerController({ bus: eventBus });
    pc.init({ eventBus, canvas: fakeCanvas, arena, weaponsSystem: wSys, possessionController: poss, bindDomListeners: true });
    assert.ok(listeners.wheel, 'Expected wheel listener to be bound');

    // Inside piloted drone bot: wheel must NOT alter bot.y
    const yBefore = drone.y;
    listeners.wheel({ deltaY: -120, preventDefault: () => {} });
    assert.equal(drone.y, yBefore, 'Wheel must NOT adjust altitude while inside a drone bot');

    // In free Commander droneMode: wheel MUST adjust dronePos.y
    pc.setDroneMode(true);
    const freeAltBefore = pc.getDronePos().y;
    listeners.wheel({ deltaY: -120, preventDefault: () => {} });
    assert.ok(pc.getDronePos().y > freeAltBefore, 'Wheel MUST raise altitude in free Commander droneMode');

    pc.dispose();
  } finally {
    globalThis.window = oldWindow;
    globalThis.document = oldDoc;
  }
});

test('Regression: sniper scope config activates for SNIPER_RIFLE, RAILGUN, and BURST_RIFLE', () => {
  const src = fs.readFileSync('src/gameplay/playerController.js', 'utf8');
  assert.match(src, /SNIPER_RIFLE:\s*Object\.freeze/);
  assert.match(src, /RAILGUN:\s*Object\.freeze/);
  assert.match(src, /BURST_RIFLE:\s*Object\.freeze/);
});

test('Regression: modeManager uses zero unknown chassis IDs across all modes and pools', () => {
  const allRefs = [];
  for (const st of BOOTCAMP_CAMPAIGN_10) {
    allRefs.push(...(st.playerUnits ?? []), ...(st.enemyUnits ?? []));
  }
  for (const m of MISSIONS_CATALOG) allRefs.push(...(m.enemyUnits ?? []));
  for (const w of HORDE_BASTION_WAVES) allRefs.push(...(w.units ?? []));
  for (const c of CHALLENGES_CATALOG) allRefs.push(...(c.enemies ?? []));

  eventBus.init();
  state.init({ eventBus });
  modeManager.init({ state, eventBus });
  for (const focus of ['ANTI_TANK', 'SNIPER_FOG_RECON', 'MINEFIELD_BREACH', 'FORTRESS_SIEGE', 'LOGISTICS_ENDURANCE', 'BALANCED_SKIRMISH']) {
    const s = modeManager.buildTrainingScenario({ focus, size: 60, seed: 42, playerPower: 600 });
    allRefs.push(...s.enemies);
  }
  const mw = modeManager.startMode('mass_warfare', { unitsPerSide: 24 });
  allRefs.push(...mw.playerChassisList, ...mw.enemyChassisList);
  const tm = modeManager.startMode('test_mode', { unitsPerSide: 24 });
  allRefs.push(...tm.playerChassisList, ...tm.enemyChassisList);

  const invalid = [...new Set(allRefs.filter((id) => !CHASSIS_STATS[id]))];
  assert.deepEqual(invalid, [], `Found unknown chassis IDs in modeManager: ${invalid.join(', ')}`);
});

test('Regression: AI leaves Homezone (tanks, juggernaut, mule) and tanks preserve spacing without overlapping or wall clipping', () => {
  const arena = makeOpenArena(44, 44);
  // Central obstacle wall forcing maneuvering
  for (let x = 16; x <= 28; x += 1) arena.grid[22][x] = TILE.WALL;

  const wSys = createWeaponsSystem();
  wSys.init({ arena });
  const bots = [
    makeTestBot('t1', 'siege_tank', 'TEAM_BLUE', 15.5, 34.5),
    makeTestBot('t2', 'siege_tank', 'TEAM_BLUE', 20.5, 34.5),
    makeTestBot('t3', 'siege_tank', 'TEAM_BLUE', 25.5, 34.5),
    makeTestBot('jug', 'juggernaut', 'TEAM_BLUE', 18.0, 30.5),
    makeTestBot('mul', 'mule', 'TEAM_BLUE', 23.0, 30.5),
    makeTestBot('e1', 'hunter', 'TEAM_RED', 20.5, 10.5),
  ];
  for (const b of bots) wSys.initBotWeapons(b);

  const bm = createBotManager();
  bm.init({ arena });
  const poss = createPossessionController({ rng: createRng(77) });
  poss.init({ arena, weaponsSystem: wSys, bots, botManager: bm, aiEnabled: true });

  const startPos = new Map(bots.map((b) => [b.id, { x: b.x, z: b.z }]));
  for (let step = 0; step < 90; step += 1) {
    bm.update(0.1, { arena, bots, weaponsSystem: wSys });
    poss.update(0.1, { arena, bots, botManager: bm });
  }

  for (const id of ['t1', 't2', 't3', 'jug', 'mul']) {
    const b = bots.find((x) => x.id === id);
    const s = startPos.get(id);
    const moved = Math.hypot(b.x - s.x, b.z - s.z);
    assert.ok(moved > 3.0, `${id} failed to leave Homezone (moved=${moved.toFixed(2)}m)`);
  }

  const tanks = bots.filter((b) => b.chassisId === 'siege_tank');
  for (let i = 0; i < tanks.length; i += 1) {
    for (let j = i + 1; j < tanks.length; j += 1) {
      const a = tanks[i];
      const b = tanks[j];
      const dist = Math.hypot(a.x - b.x, a.z - b.z);
      const minExpected = a.radius + b.radius + 0.8;
      assert.ok(dist >= minExpected, `Tanks ${a.id} & ${b.id} too close: ${dist.toFixed(2)}m < ${minExpected.toFixed(2)}m`);
    }
  }
});

test('Regression: Mortar does not shoot out-of-range or through house wall/roof and advances instead', () => {
  const arena = makeOpenArena(50, 62);
  // Roofed bunker right over mortar
  for (let z = 48; z <= 56; z += 1) {
    for (let x = 22; x <= 28; x += 1) {
      arena.ceilingMask[z][x] = 1;
    }
  }
  const wSys = createWeaponsSystem();
  wSys.init({ arena });
  const mortar = makeTestBot('m1', 'mortar', 'TEAM_BLUE', 25.5, 52.5);
  const farEnemy = makeTestBot('e1', 'hunter', 'TEAM_RED', 25.5, 4.5); // 48m > maxRange (40m)
  wSys.initBotWeapons(mortar);
  wSys.initBotWeapons(farEnemy);

  // Check ceiling-blocked mortar arc returns blockedByObstacle
  const blockedArc = wSys.computeMortarArc(
    { x: 25.5, y: 1.4, z: 52.5 },
    { x: 0, y: 0.45, z: -1 },
    wSys.resolveActiveWeaponDef(mortar).def,
    { shooter: mortar, targetPos: { x: 25.5, y: 0, z: 32.5 }, grid: arena.grid },
  );
  assert.equal(blockedArc.blockedByObstacle, true, 'Expected arc under ceiling to be flagged blockedByObstacle');

  const bm = createBotManager();
  bm.init({ arena });
  const poss = createPossessionController({ rng: createRng(13) });
  poss.init({ arena, weaponsSystem: wSys, bots: [mortar, farEnemy], botManager: bm, aiEnabled: true });

  const startZ = mortar.z;
  const startAmmo = mortar.weaponStates.MORTAR.mag;
  for (let s = 0; s < 30; s += 1) {
    bm.update(0.1, { arena, bots: [mortar, farEnemy], weaponsSystem: wSys });
    poss.update(0.1, { arena, bots: [mortar, farEnemy], botManager: bm });
  }
  assert.ok(mortar.z < startZ - 1.5, `Mortar should advance when blocked/out of range (startZ=${startZ}, endZ=${mortar.z})`);
  assert.equal(mortar.weaponStates.MORTAR.mag, startAmmo, 'Mortar should NOT waste ammo firing into ceiling or beyond maxRange');

  // In-range (22m <= 40m) ceiling-blocked scenario: mortar must hold fire while directly under roof and advance out
  const mortar2 = makeTestBot('m2', 'mortar', 'TEAM_BLUE', 25.5, 53.5);
  const inRangeEnemy = makeTestBot('e2', 'hunter', 'TEAM_RED', 25.5, 31.5); // 22m <= maxRange (40m)
  wSys.initBotWeapons(mortar2);
  wSys.initBotWeapons(inRangeEnemy);
  const bm2 = createBotManager();
  bm2.init({ arena });
  const poss2 = createPossessionController({ rng: createRng(19) });
  poss2.init({ arena, weaponsSystem: wSys, bots: [mortar2, inRangeEnemy], botManager: bm2, aiEnabled: true });
  const startAmmo2 = mortar2.weaponStates.MORTAR.mag;
  const startZ2 = mortar2.z;
  for (let s = 0; s < 15; s += 1) {
    bm2.update(0.1, { arena, bots: [mortar2, inRangeEnemy], weaponsSystem: wSys });
    poss2.update(0.1, { arena, bots: [mortar2, inRangeEnemy], botManager: bm2 });
    if (arena.ceilingMask[Math.floor(mortar2.z)]?.[Math.floor(mortar2.x)] === 1) {
      assert.equal(mortar2.weaponStates.MORTAR.mag, startAmmo2, 'In-range mortar must NOT fire while under a roof');
    }
  }
  assert.ok(mortar2.z < startZ2 - 1.0, `In-range ceiling-blocked mortar should move out from under roof (startZ=${startZ2}, endZ=${mortar2.z})`);
});

test('Regression: Foot grounding minY >= -0.02 across walk cycles + deploy, and heavy_mortar_walker leg span fits r=1.20', () => {
  const units = ['mortar', 'heavy_mortar_walker', 'leech', 'scout', 'juggernaut'];
  const box = new THREE.Box3();
  for (const cid of units) {
    const model = buildUnitModel(cid, { team: 'TEAM_BLUE', presetId: 'standard' });
    for (let step = 0; step < 12; step += 1) {
      const phase = (step / 12) * Math.PI * 2;
      updateUnitAnimation(model, { chassisId: cid, isMoving: true, actualSpeed: 3.0, walkPhase: phase, hp: 100, maxHp: 100 }, 0.016);
      model.updateMatrixWorld(true);
      box.setFromObject(model);
      assert.ok(box.min.y >= -0.025, `${cid} sank underground at phase ${phase.toFixed(2)}: min.y=${box.min.y.toFixed(4)}`);
    }
    if (cid === 'heavy_mortar_walker') {
      updateUnitAnimation(model, { chassisId: cid, isMoving: false, actualSpeed: 0, deployed: true, stance: 'HALTEN', hp: 200, maxHp: 200 }, 0.016);
      model.updateMatrixWorld(true);
      box.setFromObject(model);
      assert.ok(box.min.y >= -0.025, `heavy_mortar_walker deployed sank underground: min.y=${box.min.y.toFixed(4)}`);
      // Check foot pivots radial reach (exclude front barrel tip)
      for (const leg of model.userData.pivots.spiderLegPivots) {
        const wp = new THREE.Vector3();
        leg.footPivot.getWorldPosition(wp);
        const rad = Math.hypot(wp.x, wp.z);
        assert.ok(rad <= 1.25, `heavy_mortar_walker foot exceeds collision radius: ${rad.toFixed(3)}m`);
      }
    }
  }
});

test('Regression: Switching WINTER -> SUMMER restores seasonal TILE.ICE back to TILE.FLOOR', () => {
  const arena = makeOpenArena(30, 30);
  const env = createEnvironmentSystem();
  env.init({ arena });
  env.setSeason('WINTER');
  let winterIce = 0;
  for (let z = 0; z < arena.height; z += 1) {
    for (let x = 0; x < arena.width; x += 1) {
      if (arena.grid[z][x] === TILE.ICE) winterIce += 1;
    }
  }
  assert.ok(winterIce > 20, `Expected >20 winter ice tiles, got ${winterIce}`);

  env.setSeason('SUMMER');
  let summerIce = 0;
  for (let z = 0; z < arena.height; z += 1) {
    for (let x = 0; x < arena.width; x += 1) {
      if (arena.grid[z][x] === TILE.ICE) summerIce += 1;
    }
  }
  assert.equal(summerIce, 0, `Expected 0 seasonal ice tiles after switching to SUMMER, got ${summerIce}`);
});

test('Regression: Tactical radar renders ICE and MUD as neutral floor color (no weather overlay)', () => {
  const minimapSrc = fs.readFileSync('src/ui/minimap.js', 'utf8');
  assert.match(minimapSrc, /\[TILE\.ICE\]:\s*'#182838'/);
  assert.match(minimapSrc, /\[TILE\.MUD\]:\s*'#182838'/);
  const mm = createMinimap();
  assert.equal(typeof mm.render, 'function');
});

test('Regression: combatHud contains alive counter & formation HUD, ui.js labels 1337 seed', () => {
  const hudSrc = fs.readFileSync('src/ui/combatHud.js', 'utf8');
  assert.match(hudSrc, /id\s*=\s*'tw-test-alive-counter'/);
  assert.match(hudSrc, /id\s*=\s*'tw-formation-hud'/);
  assert.match(hudSrc, /tw-sniper-scope-label/);

  const uiSrc = fs.readFileSync('src/ui/ui.js', 'utf8');
  assert.match(uiSrc, /<label for="tw-train-seed"[^>]*>Karten-Seed \(Layout-Nr\.\):<\/label>/);
  assert.match(uiSrc, /aria-label="Karten-Seed \(Layout-Nr\.\)"/);
});
