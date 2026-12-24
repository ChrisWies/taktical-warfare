import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import {
  ALL_UNIT_IDS,
  applyVeteranVisuals,
  buildUnitModel,
  CONTOUR_COLOR_HEX,
  CONTOUR_MAX_DIST_M,
  CONTOUR_THRESHOLD_DEG,
  disposeUnitGroup,
  INVERTED_HULL_SCALE,
  STARTER_CHASSIS_IDS,
  unitBuilders,
  updateUnitAnimation,
} from '../src/world/models/unitBuilders.js';
import { textureAtlas } from '../src/world/textureAtlas.js';
import { worldRenderer } from '../src/world/worldRenderer.js';
import { TILE } from '../src/world/arenaRegistry.js';
import { CHASSIS_IDS, CHASSIS_STATS, COLORBLIND_PALETTES } from '../src/config/balanceConfig.js';

const JOINTED_UNITS = new Set([
  'scout', 'hunter', 'aegis', 'mortar', 'mine_dog',
  'leech', 'engi', 'ghost', 'juggernaut', 'heavy_mortar_walker',
]);

test('unitBuilders satisfies Module Interface Contract and builds all 17 CHASSIS_STATS units + CARGO_DRONE with double comic outlines & dark joints', () => {
  for (const fn of ['init', 'update', 'exportState', 'importState', 'dispose']) {
    assert.equal(typeof unitBuilders[fn], 'function');
  }
  assert.equal(CONTOUR_THRESHOLD_DEG, 20);
  assert.equal(CONTOUR_COLOR_HEX, '#0B0F17');
  assert.equal(INVERTED_HULL_SCALE, 1.035);
  assert.equal(CONTOUR_MAX_DIST_M, 40);

  unitBuilders.init({ preset: 'standard' });
  textureAtlas.init({ preset: 'standard' });
  const armorTex = textureAtlas.getArmorDetailTexture();
  assert.ok(armorTex, 'armorDetailTexture should be generated');
  assert.ok(textureAtlas.getBlobShadowTexture(), 'blobShadowTexture should be generated');

  // Verify every CHASSIS_STATS id is covered + CARGO_DRONE
  for (const id of CHASSIS_IDS) {
    assert.ok(ALL_UNIT_IDS.includes(id), `Missing chassis builder for ${id}`);
  }
  assert.ok(ALL_UNIT_IDS.includes('CARGO_DRONE'));

  for (const chassisId of ALL_UNIT_IDS) {
    const group = buildUnitModel(chassisId, {
      team: 'TEAM_BLUE',
      palette: COLORBLIND_PALETTES.STANDARD,
      armorTexture: armorTex,
      presetId: 'standard',
    });

    assert.ok(group instanceof THREE.Group);
    assert.ok(group.userData.pivots.headPivot);
    assert.ok(group.userData.pivots.bodyPivot);
    assert.ok(group.userData.contours.length > 0, `${chassisId} should have EdgesGeometry(20°) contours`);
    assert.ok(group.userData.invertedHulls.length > 0, `${chassisId} should have BackSide Inverted-Hull outlines`);

    for (const hull of group.userData.invertedHulls) {
      assert.equal(hull.material.side, THREE.BackSide);
      assert.equal(`#${hull.material.color.getHexString().toUpperCase()}`, '#0B0F17');
      assert.ok(Math.abs(hull.scale.x - INVERTED_HULL_SCALE) < 1e-6);
    }

    let jointCount = 0;
    // Standard preset must strictly use MeshLambertMaterial + MeshBasicMaterial
    group.traverse((obj) => {
      if (obj.isMesh) {
        const isAllowed = obj.material.isMeshLambertMaterial || obj.material.isMeshBasicMaterial;
        assert.equal(isAllowed, true, `${chassisId} mesh material must be Lambert or Basic in standard preset`);
        if (obj.name === 'tw_joint') {
          jointCount += 1;
          assert.equal(`#${obj.material.color.getHexString().toUpperCase()}`, '#2B3340');
        }
      }
    });
    if (JOINTED_UNITS.has(chassisId)) {
      assert.ok(jointCount > 0, `${chassisId} should include dark #2B3340 tw_joint spheres/cylinders`);
    }

    if (chassisId === 'mule') assert.equal(group.userData.pivots.wheelPivots.length, 6);
    if (chassisId === 'aegis') {
      assert.ok(group.userData.pivots.aegisShieldPivot);
      assert.ok(group.userData.pivots.aegisGlowMesh);
    }
    if (chassisId === 'mine_dog') assert.equal(group.userData.pivots.mineCylinders.length, 3);
    if (chassisId === 'leech') assert.equal(group.userData.pivots.spiderLegPivots.length, 6);
    if (chassisId === 'heavy_mortar_walker') assert.equal(group.userData.pivots.spiderLegPivots.length, 4);
    if (chassisId === 'light_apc') assert.equal(group.userData.pivots.wheelPivots.length, 8);
    if (chassisId === 'awacs_rover') {
      assert.equal(group.userData.pivots.wheelPivots.length, 6);
      assert.ok(group.userData.pivots.radarDishPivot);
      assert.ok(group.userData.pivots.radarSweepRing);
    }
    if (chassisId === 'siege_tank') assert.ok(group.userData.pivots.magPulseShieldMesh);

    disposeUnitGroup(group);
  }
});

test('updateUnitAnimation animates starter & specialist units accurately', () => {
  // Starter walk, recoil, low-HP stutter
  const scout = buildUnitModel('scout', { presetId: 'standard' });
  updateUnitAnimation(scout, {
    chassisId: 'scout',
    isMoving: true,
    moveSpeed: 1.3,
    walkPhase: Math.PI / 2,
    recoilOffset: 0.16,
    hp: 10,
    maxHp: 60,
  }, 0.016);
  assert.notEqual(scout.userData.pivots.leftLegPivot.rotation.x, 0);
  assert.ok(scout.userData.pivots.barrelPivot.position.z > scout.userData.pivots.barrelPivot.userData.baseZ);
  assert.notEqual(scout.userData.pivots.bodyPivot.rotation.z, 0);
  disposeUnitGroup(scout);

  // Mine dog remainingMines visibility
  const dog = buildUnitModel('mine_dog', { presetId: 'standard' });
  updateUnitAnimation(dog, { chassisId: 'mine_dog', remainingMines: 1, hp: 60, maxHp: 60 }, 0.05);
  assert.equal(dog.userData.pivots.mineCylinders[0].visible, true);
  assert.equal(dog.userData.pivots.mineCylinders[1].visible, false);
  assert.equal(dog.userData.pivots.mineCylinders[2].visible, false);
  disposeUnitGroup(dog);

  // Ghost cloak opacity 0.25
  const ghost = buildUnitModel('ghost', { presetId: 'standard' });
  updateUnitAnimation(ghost, { chassisId: 'ghost', cloaked: true, hp: 70, maxHp: 70 }, 0.016);
  assert.equal(ghost.userData.mats.armorMat.opacity, 0.25);
  disposeUnitGroup(ghost);

  // Juggernaut minigun barrel spin
  const jugg = buildUnitModel('juggernaut', { presetId: 'standard' });
  updateUnitAnimation(jugg, { chassisId: 'juggernaut', isFiring: true, hp: 300, maxHp: 300 }, 0.1);
  assert.ok(jugg.userData.pivots.minigunBarrelPivot.rotation.z > 0);
  disposeUnitGroup(jugg);

  // Mole sapper burrow y = -1.2m + drill spin
  const mole = buildUnitModel('mole_sapper', { presetId: 'standard' });
  updateUnitAnimation(mole, { chassisId: 'mole_sapper', burrowed: true, hp: 100, maxHp: 100 }, 0.1);
  assert.equal(mole.userData.pivots.bodyPivot.position.y, -1.2);
  assert.ok(mole.userData.pivots.drillPivot.rotation.z > 0);
  disposeUnitGroup(mole);

  // Cargo drone hover + parachute descent + wind tilt
  const cargo = buildUnitModel('CARGO_DRONE', { presetId: 'standard' });
  updateUnitAnimation(cargo, {
    chassisId: 'CARGO_DRONE',
    cargoDropping: true,
    cargoDropProgress: 0.5,
    windVec: { x: 1.0, z: -0.5 },
    hp: 100,
    maxHp: 100,
  }, 0.1);
  assert.equal(cargo.userData.pivots.parachuteMesh.visible, true);
  assert.ok(cargo.userData.pivots.cargoCratePivot.position.y < -1.5);
  assert.notEqual(cargo.userData.pivots.cargoCratePivot.rotation.z, 0);
  disposeUnitGroup(cargo);

  // Siege tank independent turret + MAG_PULSE_SHIELD
  const tank = buildUnitModel('siege_tank', { presetId: 'standard' });
  updateUnitAnimation(tank, {
    chassisId: 'siege_tank',
    yaw: 0.5,
    turretYaw: 1.5,
    magPulseActive: true,
    hp: 400,
    maxHp: 400,
  }, 0.1);
  assert.equal(tank.userData.pivots.turretPivot.rotation.y, 1.0);
  assert.equal(tank.userData.pivots.magPulseShieldMesh.visible, true);
  disposeUnitGroup(tank);
});

test('applyVeteranVisuals adds rank 1-3 stars, soot scars, gold visor rim, and ace stripes', () => {
  const tank = buildUnitModel('siege_tank', { presetId: 'standard' });
  applyVeteranVisuals(tank, 1);
  assert.ok(tank.getObjectByName('veteran_star_1'));
  assert.ok(tank.getObjectByName('veteran_soot'));
  assert.equal(tank.getObjectByName('veteran_visor_rim'), undefined);

  applyVeteranVisuals(tank, 2);
  assert.ok(tank.getObjectByName('veteran_star_2'));
  assert.ok(tank.getObjectByName('veteran_visor_rim'));

  applyVeteranVisuals(tank, 3);
  assert.ok(tank.getObjectByName('veteran_star_3'));
  assert.ok(tank.getObjectByName('veteran_ace_stripe_l'));
  assert.ok(tank.getObjectByName('veteran_ace_stripe_r'));
  disposeUnitGroup(tank);
});

test('worldRenderer culls both outline passes beyond 40m & in performance preset, renders 1-Draw-Call blob shadows, and sets daylight rig', () => {
  textureAtlas.init({ preset: 'standard' });
  worldRenderer.init({ preset: 'standard', atlas: textureAtlas });
  const scene = worldRenderer.getScene();

  // Verify daylight rig & horizon fog
  const hemi = scene.children.find((o) => o.isHemisphereLight);
  const dir = scene.children.find((o) => o.isDirectionalLight);
  assert.ok(hemi);
  assert.ok(dir);
  assert.equal(hemi.color.getHex(), 0xdce6f5);
  assert.equal(hemi.groundColor.getHex(), 0x475569);
  assert.equal(hemi.intensity, 1.15);
  assert.equal(dir.color.getHex(), 0xffffff);
  assert.equal(dir.intensity, 0.95);
  assert.equal(dir.castShadow, false);
  assert.equal(`#${scene.fog.color.getHexString().toUpperCase()}`, '#94A3B8');

  // Load small arena with LOW_WALL to verify chunk-batched barricade outline hull
  const grid = Array.from({ length: 8 }, () => Array(8).fill(TILE.FLOOR));
  grid[2][2] = TILE.LOW_WALL;
  worldRenderer.loadArena({ id: 'outline_test', width: 8, height: 8, grid });
  worldRenderer.setCameraTransform(0, 1.6, 0, 0, 0);

  const nearBot = { id: 'b1', chassisId: 'hunter', team: 'TEAM_BLUE', x: 0, y: 0, z: -10, hp: 100, maxHp: 100, veteranRank: 2 };
  const farBot = { id: 'b2', chassisId: 'aegis', team: 'TEAM_RED', x: 0, y: 0, z: -(CONTOUR_MAX_DIST_M + 10), hp: 150, maxHp: 150 };
  const burrowedMole = { id: 'b3', chassisId: 'mole_sapper', team: 'TEAM_RED', x: 2, y: 0, z: -6, hp: 100, maxHp: 100, burrowed: true };
  const wreck = { x: 1, z: -5, age: 0, radius: 0.75 };

  worldRenderer.setSceneEntities({ bots: [nearBot, farBot, burrowedMole], wrecks: [wreck], localBotId: 'none', localTeam: 'TEAM_BLUE' });
  worldRenderer.update(0.016);

  const botsGroup = scene.getObjectByName('tw_bots');
  assert.equal(botsGroup.children.length, 3);

  const nearMesh = botsGroup.children.find((g) => g.userData.chassisId === 'hunter');
  const farMesh = botsGroup.children.find((g) => g.userData.chassisId === 'aegis');
  assert.equal(nearMesh.userData.contours[0].visible, true);
  assert.equal(nearMesh.userData.invertedHulls[0].visible, true);
  assert.ok(nearMesh.getObjectByName('veteran_star_2'));
  assert.equal(farMesh.userData.contours[0].visible, false);
  assert.equal(farMesh.userData.invertedHulls[0].visible, false);

  // Verify 1-Draw-Call tw_blob_shadows InstancedMesh (max 150, y=0.02, scale radius*2.4, skips burrowed mole)
  const blobMesh = scene.getObjectByName('tw_blob_shadows');
  assert.ok(blobMesh && blobMesh.isInstancedMesh);
  assert.equal(blobMesh.instanceMatrix.count, 150);
  assert.equal(blobMesh.material.map, textureAtlas.getBlobShadowTexture());
  assert.equal(blobMesh.count, 3); // nearBot + farBot + wreck (burrowed mole skipped)
  const m0 = new THREE.Matrix4();
  const p0 = new THREE.Vector3();
  const q0 = new THREE.Quaternion();
  const s0 = new THREE.Vector3();
  blobMesh.getMatrixAt(0, m0);
  m0.decompose(p0, q0, s0);
  assert.ok(Math.abs(p0.y - 0.02) < 1e-6);
  assert.ok(Math.abs(s0.x - CHASSIS_STATS.hunter.radius * 2.4) < 1e-5);

  // Verify barricade outline hull exists in standard preset
  const barricadeHull = scene.getObjectByName('tw_barricade_outline_hull');
  assert.ok(barricadeHull && barricadeHull.isInstancedMesh);
  assert.equal(barricadeHull.visible, true);

  // Switch to performance preset -> contours, invertedHulls, and barricade outline hulls hidden
  worldRenderer.setGraphicsOptions({ preset: 'performance' });
  worldRenderer.update(0.016);
  const nearAfterPerf = botsGroup.children.find((g) => g.userData.chassisId === 'hunter');
  assert.equal(nearAfterPerf.userData.contours[0].visible, false);
  assert.equal(nearAfterPerf.userData.invertedHulls[0].visible, false);
  const barricadeHullPerf = scene.getObjectByName('tw_barricade_outline_hull');
  assert.equal(barricadeHullPerf.visible, false);

  worldRenderer.dispose();
  assert.equal(worldRenderer.getRenderStats().activeBlobShadows, 0);
});
