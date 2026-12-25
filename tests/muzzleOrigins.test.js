import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CHASSIS_IDS } from '../src/config/balanceConfig.js';
import { buildUnitModel, computeBotMuzzleOrigin } from '../src/world/models/unitBuilders.js';
import { createPossessionController } from '../src/gameplay/possession.js';
import { createWorldRenderer } from '../src/world/worldRenderer.js';

test('Every unit model has at least one muzzleAnchor matching computeBotMuzzleOrigin', () => {
  const allIds = [...CHASSIS_IDS, 'CARGO_DRONE'];
  const wp = new THREE.Vector3();

  for (const chassisId of allIds) {
    const group = buildUnitModel(chassisId, { team: 'TEAM_BLUE' });
    const anchors = group.userData.muzzleAnchors ?? [];
    assert.ok(anchors.length >= 1, `${chassisId} should have at least one muzzleAnchor`);

    group.position.set(10, 0, 20);
    group.rotation.y = 0.7;
    group.updateMatrixWorld(true);

    // Check first anchor (or right-side anchor for twin-barrel units) matches computeBotMuzzleOrigin
    const anchor = anchors[anchors.length - 1];
    anchor.getWorldPosition(wp);

    const bot = { id: `b_${chassisId}`, chassisId, x: 10, y: 0, z: 20, yaw: 0.7 };
    const computed = computeBotMuzzleOrigin(bot);

    // Drones have hoverHeight applied in computeBotMuzzleOrigin when bot.y <= 0.5
    if (group.userData.meta?.isDrone) {
      assert.ok(computed.y > 2.0, `${chassisId} drone muzzle should be at hover height`);
    } else {
      assert.ok(Math.abs(wp.x - computed.x) < 0.05, `${chassisId} x mismatch: ${wp.x} vs ${computed.x}`);
      assert.ok(Math.abs(wp.y - computed.y) < 0.05, `${chassisId} y mismatch: ${wp.y} vs ${computed.y}`);
      assert.ok(Math.abs(wp.z - computed.z) < 0.05, `${chassisId} z mismatch: ${wp.z} vs ${computed.z}`);
    }
  }
});

test('siege_tank fires from twin cannon barrel tips (~2.9m forward) and mole_sapper fires from drill tip (~0.40m height)', () => {
  const tank = { id: 'tank1', chassisId: 'siege_tank', x: 10, y: 0, z: 10, yaw: 0 };
  const tankMuzzle = computeBotMuzzleOrigin(tank);
  assert.ok(tankMuzzle.z < 7.5, `siege_tank muzzle should be ~2.94m forward (-Z), got z=${tankMuzzle.z}`);
  assert.ok(Math.abs(tankMuzzle.y - 1.28) < 0.05, `siege_tank muzzle y should be ~1.28m, got ${tankMuzzle.y}`);

  const mole = { id: 'mole1', chassisId: 'mole_sapper', x: 5, y: 0, z: 5, yaw: 0, burrowed: false };
  const moleMuzzle = computeBotMuzzleOrigin(mole);
  assert.ok(moleMuzzle.y < 0.6, `mole_sapper muzzle should be low (~0.40m), not 1.4m above head; got y=${moleMuzzle.y}`);
  assert.ok(moleMuzzle.z < 4.2, `mole_sapper muzzle should be at drill tip forward (-Z), got z=${moleMuzzle.z}`);

  const moleBurrowed = { ...mole, burrowed: true };
  const burrowedMuzzle = computeBotMuzzleOrigin(moleBurrowed);
  assert.ok(burrowedMuzzle.y < 0, `burrowed mole_sapper muzzle should submerge, got y=${burrowedMuzzle.y}`);
});

test('worldRenderer.getBotMuzzleOrigin tracks turretYaw and computeBotMuzzleOrigin alternates twin barrels', () => {
  const wr = createWorldRenderer();
  const tank = { id: 't_twin', chassisId: 'siege_tank', team: 'TEAM_BLUE', x: 10, y: 0, z: 10, yaw: 0, turretYaw: -Math.PI / 2, hp: 100 };

  const m = wr.getBotMuzzleOrigin(tank);
  const mLeft = computeBotMuzzleOrigin(tank, { barrelSide: -1 });
  const mRight = computeBotMuzzleOrigin(tank, { barrelSide: 1 });
  // Facing +X (turretYaw = -PI/2), both muzzles should be ~2.94m in +X and offset in Z (-0.14 vs +0.14)
  assert.ok(m.x > 12.5 && mLeft.x > 12.5 && mRight.x > 12.5, `Barrels should point +X: m.x=${m.x}`);
  assert.ok(Math.abs(mLeft.z - mRight.z) > 0.2, `Twin barrels should have distinct Z offset: ${mLeft.z} vs ${mRight.z}`);
});

test('AI firing in possession.js passes unit muzzle origin to weapons.fireWeapon instead of hardcoded y=1.4', () => {
  const firedOrigins = [];
  const mockWeapons = {
    fireWeapon: (shooter, origin, dir) => {
      firedOrigins.push({ id: shooter.id, origin, dir });
      return { fired: true, hits: [] };
    },
  };
  const possession = createPossessionController();
  possession.init({ weaponsSystem: mockWeapons });

  const tank = {
    id: 'ai_tank',
    chassisId: 'siege_tank',
    team: 'TEAM_BLUE',
    x: 10,
    y: 0,
    z: 10,
    yaw: 0,
    hp: 300,
    maxHp: 300,
    activeWeaponId: 'TANK_CANNON',
    aiTargetId: 'red_1',
    aiFireCd: 0,
  };
  const mole = {
    id: 'ai_mole',
    chassisId: 'mole_sapper',
    team: 'TEAM_BLUE',
    x: 14,
    y: 0,
    z: 10,
    yaw: 0,
    hp: 90,
    maxHp: 90,
    activeWeaponId: 'SMG',
    aiTargetId: 'red_1',
    aiFireCd: 0,
  };
  const enemy = {
    id: 'red_1',
    chassisId: 'scout',
    team: 'TEAM_RED',
    x: 12,
    y: 0,
    z: 2,
    yaw: 0,
    hp: 100,
    maxHp: 100,
  };

  // Step multiple ticks so v1.6 turret aim-lock rotates siege_tank onto target before firing
  for (let i = 0; i < 20; i += 1) {
    possession.update(0.016, { bots: [tank, mole, enemy] });
  }

  const tankShot = firedOrigins.find((s) => s.id === 'ai_tank');
  const moleShot = firedOrigins.find((s) => s.id === 'ai_mole');
  assert.ok(tankShot, 'AI tank should have fired');
  assert.ok(moleShot, 'AI mole_sapper should have fired');

  // Tank shot should be ~2.9m forward from (10, 10) toward enemy (12, 2), NOT at (10, 10)
  const tankDistFromCenter = Math.hypot(tankShot.origin.x - tank.x, tankShot.origin.z - tank.z);
  assert.ok(tankDistFromCenter > 2.5, `Tank shot origin should be at barrel tip (>2.5m from center), got ${tankDistFromCenter}`);

  // Mole sapper shot should be at drill height (~0.40m), NOT 1.4m above head
  assert.ok(moleShot.origin.y < 0.6, `Mole sapper shot origin y should be <0.6m, got ${moleShot.origin.y}`);
});
