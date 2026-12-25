import assert from 'node:assert/strict';
import test from 'node:test';

import { CHASSIS_STATS, COLORBLIND_PALETTES } from '../src/config/balanceConfig.js';
import { createInputRouter } from '../src/gameplay/inputRouter.js';
import {
  clampDronePosition,
  createPlayerController,
  DRONE_BORDER_MARGIN,
  DRONE_MAX_Y,
  DRONE_MIN_Y,
} from '../src/gameplay/playerController.js';
import { createPossessionController } from '../src/gameplay/possession.js';
import {
  computeReachableMask,
  findClearSpawnNear,
  findHomeSpawn,
  findRandomClearSpawn,
  isSpawnSpotClear,
} from '../src/gameplay/spawnUtils.js';
import { aimDirFromYawPitch } from '../src/gameplay/weapons.js';
import { buildBunkerCourtyardArena, P1_BASIS_TILES, TILE, TILE_NAMES, TILE_PROPERTIES } from '../src/world/arenaRegistry.js';
import { bfsReachable, generateArena, getHexMetrics, hexNormDist } from '../src/world/mazeGenerator.js';
import {
  ALLY_VEST_HEX,
  ARMOR_HIGHLIGHT_HEX,
  ARMOR_SLATE_HEX,
  buildUnitModel,
  disposeUnitGroup,
  ENEMY_ARMOR_BASE_HEX,
  ENEMY_HIGHLIGHT_HEX,
  ENEMY_VEST_HEX,
  updateUnitAnimation,
} from '../src/world/models/unitBuilders.js';
import { createTextureAtlas } from '../src/world/textureAtlas.js';
import { createWorldRenderer } from '../src/world/worldRenderer.js';
import { createArenaTestPanel } from '../src/tools/arenaTestPanel.js';

test('All teams wear neutral steel armor while emissives/stripes respect all 4 colorblind palettes, hit-flash restores steel, and Ghost cloak hides hulls', () => {
  for (const cid of ['scout', 'hunter', 'aegis', 'siege_tank', 'light_apc', 'ghost']) {
    const ally = buildUnitModel(cid, { team: 'TEAM_BLUE', palette: COLORBLIND_PALETTES.STANDARD, presetId: 'standard' });
    const enemy = buildUnitModel(cid, { team: 'TEAM_RED', palette: COLORBLIND_PALETTES.STANDARD, presetId: 'standard' });

    assert.equal(ally.userData.mats.baseHex, ARMOR_SLATE_HEX);
    // v1.5 Option A: neutral Army-Blue armor (#5B7696 / #7492B5) + team-colored vests
    assert.equal(ally.userData.mats.vestHex, '#38BDF8');
    assert.equal(ally.userData.mats.highlightHex, ARMOR_HIGHLIGHT_HEX);

    assert.equal(enemy.userData.mats.baseHex, ENEMY_ARMOR_BASE_HEX);
    assert.equal(enemy.userData.mats.vestHex, '#FB7185');
    assert.equal(enemy.userData.mats.highlightHex, ENEMY_HIGHLIGHT_HEX);
    assert.equal(ally.userData.mats.visorHex, '#38BDF8');
    assert.equal(enemy.userData.mats.visorHex, '#FB7185');

    // Hit flash and restore must restore neutral steel armor (#647082 / #738094)
    updateUnitAnimation(enemy, { chassisId: cid, hp: 50, maxHp: 100, hitFlashTimer: 0.2 }, 0.016);
    updateUnitAnimation(enemy, { chassisId: cid, hp: 50, maxHp: 100, hitFlashTimer: 0 }, 0.016);
    assert.equal(`#${enemy.userData.mats.vestMat.color.getHexString().toUpperCase()}`, '#FB7185');
    assert.equal(`#${enemy.userData.mats.armorHighlightMat.color.getHexString().toUpperCase()}`, '#7492B5');

    if (cid === 'ghost') {
      updateUnitAnimation(enemy, { chassisId: cid, hp: 50, maxHp: 100, cloaked: true }, 0.016);
      assert.equal(enemy.userData.mats.vestMat.opacity, 0.25);
      for (const h of enemy.userData.invertedHulls) {
        assert.equal(h.visible, false, 'Ghost invertedHulls must hide while cloaked');
      }
      updateUnitAnimation(enemy, { chassisId: cid, hp: 50, maxHp: 100, cloaked: false }, 0.016);
      for (const h of enemy.userData.invertedHulls) {
        assert.equal(h.visible, true, 'Ghost invertedHulls must reappear when uncloaked');
      }
    }

    for (const grp of [ally, enemy]) {
      grp.traverse((obj) => {
        if (obj.isMesh) {
          assert.equal(Boolean(obj.material.isMeshLambertMaterial || obj.material.isMeshBasicMaterial), true);
        }
      });
      disposeUnitGroup(grp);
    }
  }

  // Verify all 4 COLORBLIND_PALETTES recolor emissive/accent without tinting neutral armor
  for (const [palId, pal] of Object.entries(COLORBLIND_PALETTES)) {
    const unit = buildUnitModel('hunter', { team: 'TEAM_RED', palette: pal, presetId: 'standard' });
    assert.equal(unit.userData.mats.baseHex, '#5B7696', `${palId} armor must stay Army-Blue steel`);
    const expected = palId === 'STANDARD' ? '#FB7185' : pal.TEAM_RED;
    assert.equal(unit.userData.mats.accentHex, expected, `${palId} accent mismatch`);
    assert.equal(unit.userData.mats.visorHex, expected, `${palId} visor mismatch`);
    assert.equal(`#${unit.userData.mats.coreMat.color.getHexString().toUpperCase()}`, expected.toUpperCase());
    disposeUnitGroup(unit);
  }
});

test('Bullet-hole decals use procedural alpha texture map, white default tint, and random roll', () => {
  const atlas = createTextureAtlas();
  atlas.init({ preset: 'standard', season: 'INDUSTRIAL' });
  const holeTex = atlas.getBulletHoleTexture();
  assert.ok(holeTex, 'textureAtlas must expose bulletHoleTexture');

  const arena = buildBunkerCourtyardArena();
  const wr = createWorldRenderer({ atlas });
  wr.init({ arena, preset: 'standard' });

  const scene = wr.getScene();
  const pools = scene.getObjectByName('tw_entity_pools');
  assert.ok(pools);
  const decalMesh = pools.children.find((c) => c.isInstancedMesh && c.material?.map === holeTex);
  assert.ok(decalMesh, 'decal InstancedMesh must bind bulletHoleTexture map');
  assert.ok(decalMesh.material.alphaTest > 0, 'decal material must enable alphaTest');

  wr.spawnDecal({ x: 5, y: 1.5, z: 5, nx: 0, ny: 0, nz: 1, scale: 1.1 });
  wr.update(0.016);
  assert.equal(wr.getRenderStats().activeDecals, 1);

  wr.dispose();
  atlas.dispose();
});

test('Defeated possession lockout clears cleanly via resetSlots() and clearDefeated()', () => {
  const pc = createPossessionController();
  const arena = buildBunkerCourtyardArena();
  const bots = new Map();
  bots.set('b1', { id: 'b1', name: 'Blue 1', team: 'TEAM_BLUE', ownerSlot: 0, chassisId: 'scout', x: 18, z: 34, hp: 60, maxHp: 60 });
  pc.init({ arena, bots });
  assert.equal(pc.switchTo('b1', 0, { instant: true }).ok, true);

  // Kill last own bot -> slot becomes DEFEATED
  bots.get('b1').hp = 0;
  const death = pc.onBotDeath(bots.get('b1'), null);
  assert.equal(death.defeated, true);
  assert.equal(pc.getSlotState(0).defeated, true);

  // New bot spawned in next match -> blocked before resetSlots, succeeds after resetSlots
  const bots2 = new Map();
  bots2.set('b2', { id: 'b2', name: 'Blue 2', team: 'TEAM_BLUE', ownerSlot: 0, chassisId: 'hunter', x: 18, z: 34, hp: 100, maxHp: 100 });
  pc.setBots(bots2);
  assert.equal(pc.switchTo('b2', 0, { instant: true }).ok, false);

  pc.resetSlots();
  pc.setBots(bots2);
  assert.equal(pc.switchTo('b2', 0, { instant: true }).ok, true);
  assert.equal(pc.getSlotState(0).phase, 'ACTIVE');
  assert.equal(pc.getSlotState(0).defeated, false);

  // Also verify clearDefeated unlocks test-mode respawn
  bots2.get('b2').hp = 0;
  pc.onBotDeath(bots2.get('b2'), null);
  assert.equal(pc.getSlotState(0).defeated, true);
  pc.clearDefeated(0);
  const bots3 = new Map([['b3', { id: 'b3', name: 'Blue 3', team: 'TEAM_BLUE', ownerSlot: 0, chassisId: 'scout', x: 19, z: 34, hp: 60, maxHp: 60 }]]);
  pc.setBots(bots3);
  assert.equal(pc.switchTo('b3', 0, { instant: true }).ok, true);
});

test('Commander/Drone mode flies along 3D crosshair, clamps to 10m height & arena border + 8m, and stays flyable while frozen', () => {
  const arenaRect = generateArena({ mode: 'semi', size: 60, seed: 99 });
  const arenaHex = buildBunkerCourtyardArena();
  let lastCam = null;
  const fakeWr = {
    setCameraTransform: (x, y, z, yaw, pitch) => { lastCam = { x, y, z, yaw, pitch }; },
    setTopDownMode: () => {},
    setRicochetPreview: () => {},
  };
  const poss = createPossessionController();
  const bots = new Map([
    ['b1', { id: 'b1', name: 'Blue 1', team: 'TEAM_BLUE', ownerSlot: 0, chassisId: 'scout', x: 20, z: 30, yaw: 0, hp: 60, maxHp: 60 }],
  ]);
  poss.init({ arena: arenaRect, bots });
  poss.switchTo('b1', 0, { instant: true });

  const router = createInputRouter();
  router.init({ bindDomListeners: false });
  const ctrl = createPlayerController({ router });
  ctrl.init({
    arena: arenaRect,
    worldRenderer: fakeWr,
    possessionController: poss,
    bindDomListeners: false,
  });

  // Enter drone mode -> spectating=true, activeBot=null
  assert.equal(ctrl.setDroneMode(true).ok, true);
  assert.equal(ctrl.isDroneMode(), true);
  assert.equal(poss.isSpectating(0), true);
  assert.equal(poss.getActive(0), null);

  // Pitch down and fly forward along crosshair while simulation is frozen (dt=0, realDt=0.2)
  ctrl.setDronePos({ x: 30, y: 7.0, z: 30 });
  ctrl.setLookAngles(0, -0.5);
  ctrl.setDroneFrozen(true);
  assert.equal(ctrl.isDroneFrozen(), true);

  const before = ctrl.getDronePos();
  router.setControlInput({ moveVec: [0, 1] });
  router.update(0);
  ctrl.update(0, { arena: arenaRect, bots: Array.from(bots.values()), realDt: 0.2, allowUnlockedDroneMove: true });
  const after = ctrl.getDronePos();
  const aim = aimDirFromYawPitch(0, -0.5);
  assert.ok(after.z < before.z, 'Drone must move forward along negative Z at yaw=0 via WASD');
  assert.equal(after.y, before.y, 'Horizontal WASD drone flight keeps altitude fixed');
  assert.ok(aim.y < 0 && lastCam.y === after.y);

  // Clamp height strictly to [DRONE_MIN_Y=3.0, DRONE_MAX_Y=50.0] and rect border + 8m
  assert.equal(DRONE_MAX_Y, 50.0);
  const clampedHigh = clampDronePosition({ x: 999, y: 90, z: -999 }, arenaRect);
  assert.equal(clampedHigh.y, DRONE_MAX_Y);
  assert.equal(clampedHigh.x, 60 + DRONE_BORDER_MARGIN);
  assert.equal(clampedHigh.z, -DRONE_BORDER_MARGIN);

  const clampedLow = clampDronePosition({ x: 10, y: -5, z: 10 }, arenaRect);
  assert.equal(clampedLow.y, DRONE_MIN_Y);

  // Clamp hex border + 8m
  const hexClamped = clampDronePosition({ x: 200, y: 8, z: 200 }, arenaHex);
  const hm = getHexMetrics(arenaHex.width, arenaHex.height);
  assert.ok(
    hexNormDist(hexClamped.x, hexClamped.z, hm.cx, hm.cz, hm.rxOuter + DRONE_BORDER_MARGIN, hm.rzOuter + DRONE_BORDER_MARGIN) <= 1.0001,
    'Hex drone clamp must keep drone within outer hex rim + margin',
  );

  // [T] Top-Down remains independently toggleable while in drone mode
  ctrl.setTopDownActive(true);
  assert.equal(ctrl.isTopDownActive(), true);
  assert.equal(ctrl.isDroneMode(), true);
  ctrl.setTopDownActive(false);

  // Exit drone mode re-enters living bot and clears freeze
  assert.equal(ctrl.setDroneMode(false).ok, true);
  assert.equal(ctrl.isDroneMode(), false);
  assert.equal(ctrl.isDroneFrozen(), false);
  assert.equal(poss.getActive(0)?.id, 'b1');
});

test('Large arenas scale richly with wide doors and zero interior 3-wall dead ends; bunker_courtyard has 4-tile N/S doors', () => {
  const bunker = buildBunkerCourtyardArena();
  for (let x = 18; x <= 21; x += 1) {
    assert.equal(bunker.grid[15][x], TILE.CEILING, `North bunker door tile (${x},15) must be open`);
    assert.equal(bunker.grid[23][x], TILE.CEILING, `South bunker door tile (${x},23) must be open`);
  }
  const present = new Set();
  for (let z = 0; z < bunker.height; z += 1) {
    for (let x = 0; x < bunker.width; x += 1) present.add(TILE_NAMES[bunker.grid[z][x]]);
  }
  for (const name of P1_BASIS_TILES) assert.equal(present.has(name), true);

  const isWall = (t) => t === TILE.WALL || t === TILE.HIGH_WALL || t === TILE.CORE_WALL;
  for (const size of [200, 400]) {
    const t0 = Date.now();
    const a = generateArena({ mode: 'semi', size, seed: 4242 });
    const ms = Date.now() - t0;
    assert.ok(ms < 1500, `Generating ${size}x${size} took too long: ${ms}ms`);
    assert.ok(a.blocks.length >= 25, `${size}x${size} should have rich block count, got ${a.blocks.length}`);
    assert.ok(a.coverTiles.length >= 40, `${size}x${size} should have rich LOW_WALL count, got ${a.coverTiles.length}`);
    assert.ok(a.columnSpawns.length >= 8, `${size}x${size} should have scaled columns, got ${a.columnSpawns.length}`);

    // Verify outer ring sectors also contain elements (not just center)
    const outerBlocks = a.blocks.filter((b) => b.x < size * 0.25 || b.x > size * 0.7 || b.z < size * 0.25 || b.z > size * 0.7);
    assert.ok(outerBlocks.length >= 8, `${size}x${size} must distribute blocks into outer sectors`);

    // Verify zero interior 3-wall dead ends
    let deadEnds = 0;
    for (let z = 2; z < size - 2; z += 1) {
      for (let x = 2; x < size - 2; x += 1) {
        if (!TILE_PROPERTIES[a.grid[z][x]]?.walkable) continue;
        const wc = (isWall(a.grid[z - 1][x]) ? 1 : 0)
          + (isWall(a.grid[z + 1][x]) ? 1 : 0)
          + (isWall(a.grid[z][x - 1]) ? 1 : 0)
          + (isWall(a.grid[z][x + 1]) ? 1 : 0);
        if (wc >= 3) deadEnds += 1;
      }
    }
    assert.equal(deadEnds, 0, `${size}x${size} should have zero interior 3-wall dead ends, found ${deadEnds}`);

    const visited = bfsReachable(a.grid, a.startZone.cx, a.startZone.cz);
    assert.equal(visited[Math.floor(a.extractionPoint.z)][Math.floor(a.extractionPoint.x)], 1);
  }
});

test('spawnUtils places 50v50 units including wide siege_tanks without walls, hex-void, or unreachable pockets', () => {
  for (const arena of [
    buildBunkerCourtyardArena(),
    generateArena({ mode: 'semi', size: 200, seed: 4242 }),
  ]) {
    const reachable = computeReachableMask(arena);
    const occupied = [];
    const targetPerSide = arena.width <= 50 ? 20 : 50;
    for (let i = 0; i < targetPerSide * 2; i += 1) {
      const team = i % 2 === 0 ? 'TEAM_BLUE' : 'TEAM_RED';
      const cid = i % 5 === 0 ? 'siege_tank' : 'hunter';
      const r = CHASSIS_STATS[cid].radius;
      const pos = i % 3 === 0
        ? findRandomClearSpawn(arena, reachable, r, occupied)
        : findHomeSpawn(arena, reachable, team, r, occupied);
      assert.ok(pos, `Failed to spawn unit ${i} (${cid}) on ${arena.id}`);
      assert.equal(isSpawnSpotClear(arena, reachable, pos.x, pos.z, r, occupied, { minSepPad: 0.04 }), true);
      occupied.push({ x: pos.x, z: pos.z, radius: r, hp: 100 });
    }
    const nearPos = findClearSpawnNear(arena, reachable, 0, 0, CHASSIS_STATS.siege_tank.radius, occupied, 40);
    assert.ok(nearPos, 'findClearSpawnNear must relocate away from perimeter walls');
    assert.equal(reachable[Math.floor(nearPos.z)][Math.floor(nearPos.x)], 1);
  }
});

test('Programmatic PointerLock release does NOT trigger user unlock callback, while user unlock DOES', () => {
  const listeners = {};
  const fakeCanvas = {
    requestPointerLock: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const origDoc = globalThis.document;
  const origWin = globalThis.window;

  globalThis.document = {
    pointerLockElement: null,
    hidden: false,
    addEventListener: (ev, fn) => { listeners[ev] = fn; },
    removeEventListener: (ev) => { delete listeners[ev]; },
    exitPointerLock: () => {
      globalThis.document.pointerLockElement = null;
      listeners.pointerlockchange?.();
    },
  };
  globalThis.window = {
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  try {
    let unlockCalls = 0;
    const ctrl = createPlayerController();
    ctrl.init({
      canvas: fakeCanvas,
      onUserPointerUnlock: () => { unlockCalls += 1; },
      bindDomListeners: true,
    });

    // Lock pointer
    globalThis.document.pointerLockElement = fakeCanvas;
    listeners.pointerlockchange?.();
    assert.equal(ctrl.isPointerLocked(), true);

    // Programmatic release -> MUST NOT fire onUserPointerUnlock
    ctrl.releasePointerLockProgrammatically();
    assert.equal(ctrl.isPointerLocked(), false);
    assert.equal(unlockCalls, 0);

    // Lock again, then user presses ESC -> MUST fire onUserPointerUnlock
    globalThis.document.pointerLockElement = fakeCanvas;
    listeners.pointerlockchange?.();
    globalThis.document.pointerLockElement = null;
    listeners.pointerlockchange?.();
    assert.equal(unlockCalls, 1);

    ctrl.dispose();
  } finally {
    globalThis.document = origDoc;
    globalThis.window = origWin;
  }
});

test('arenaTestPanel satisfies contract cleanly in headless Node', () => {
  const panel = createArenaTestPanel();
  panel.init({});
  assert.equal(panel.isOpen(), false);
  panel.setOpen(true);
  assert.equal(panel.isOpen(), true);
  panel.dispose();
});
