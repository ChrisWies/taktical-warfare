import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  COMBAT_FEEDBACK_CONFIG,
  EPILEPSY_SAFETY_CONFIG,
  MUZZLE_FLASH_CONFIG,
} from '../src/config/balanceConfig.js';
import {
  buildUnitModel,
  disposeUnitGroup,
  updateUnitAnimation,
} from '../src/world/models/unitBuilders.js';
import { createPlayerController } from '../src/gameplay/playerController.js';

function collectHollowBores(group) {
  const bores = [];
  group.traverse((obj) => {
    if (obj.userData?.isHollowBore) bores.push(obj);
  });
  return bores;
}

test('Phase 4 (#5): heavy_mortar_walker (4) & leech (6) use multi-joint hip-yaw + 2-bone IK; mortar stays 2-legged', () => {
  const walker = buildUnitModel('heavy_mortar_walker', { presetId: 'standard' });
  const wLegs = walker.userData.pivots.spiderLegPivots;
  assert.equal(wLegs.length, 4);
  for (const leg of wLegs) {
    assert.ok(leg.hipYawPivot, 'walker leg needs hipYawPivot');
    assert.ok(leg.kneePivot, 'walker leg needs kneePivot');
    assert.ok(leg.thighLen > 0 && leg.shinLen > 0, 'walker leg needs thighLen & shinLen');
  }
  const initHipYaw = wLegs[0].hipYawPivot.rotation.y;
  updateUnitAnimation(walker, { chassisId: 'heavy_mortar_walker', isMoving: true, moveSpeed: 1.4, walkPhase: Math.PI / 2, hp: 200, maxHp: 200 }, 0.016);
  assert.notEqual(wLegs[0].hipYawPivot.rotation.y, initHipYaw, 'walker hipYaw should swing when moving');
  assert.ok(Number.isFinite(wLegs[0].pivot.rotation.x) && Number.isFinite(wLegs[0].kneePivot.rotation.x));
  disposeUnitGroup(walker);

  const leech = buildUnitModel('leech', { presetId: 'standard' });
  const lLegs = leech.userData.pivots.spiderLegPivots;
  assert.equal(lLegs.length, 6);
  for (const leg of lLegs) {
    assert.ok(leg.hipYawPivot, 'leech leg needs hipYawPivot');
    assert.ok(leg.kneePivot, 'leech leg needs kneePivot');
    assert.ok(leg.thighLen > 0 && leg.shinLen > 0, 'leech leg needs thighLen & shinLen');
  }
  const initLeechYaw = lLegs[0].hipYawPivot.rotation.y;
  updateUnitAnimation(leech, { chassisId: 'leech', isMoving: true, moveSpeed: 2.0, walkPhase: Math.PI / 2, hp: 80, maxHp: 80 }, 0.016);
  assert.notEqual(lLegs[0].hipYawPivot.rotation.y, initLeechYaw, 'leech hipYaw should swing in tripod gait');
  assert.ok(Number.isFinite(lLegs[0].pivot.rotation.x) && Number.isFinite(lLegs[0].kneePivot.rotation.x));
  disposeUnitGroup(leech);

  // Explicit user decision: mortar remains 2-legged
  const mortar = buildUnitModel('mortar', { presetId: 'standard' });
  assert.equal(mortar.userData.pivots.bipedLegs.length, 2);
  assert.equal(mortar.userData.pivots.spiderLegPivots.length, 0);
  disposeUnitGroup(mortar);
});

test('Phase 4 (A7): siege_tank, light_apc, and heavy_mortar_walker have hollow BackSide barrel bores', () => {
  const tank = buildUnitModel('siege_tank', { presetId: 'standard' });
  const tankBores = collectHollowBores(tank);
  assert.equal(tankBores.length, 2);
  for (const b of tankBores) assert.equal(b.material.side, THREE.BackSide);
  disposeUnitGroup(tank);

  const apc = buildUnitModel('light_apc', { presetId: 'standard' });
  const apcBores = collectHollowBores(apc);
  assert.equal(apcBores.length, 1);
  assert.equal(apcBores[0].material.side, THREE.BackSide);
  disposeUnitGroup(apc);

  const walker = buildUnitModel('heavy_mortar_walker', { presetId: 'standard' });
  const walkerBores = collectHollowBores(walker);
  assert.equal(walkerBores.length, 1);
  assert.equal(walkerBores[0].material.side, THREE.BackSide);
  disposeUnitGroup(walker);
});

test('Phase 4 (A6 & Epilepsy): configs enforce <= 0.08s muzzle flash, <= 0.10s flash cap, <= 1 Hz pulse/blink', () => {
  assert.ok(MUZZLE_FLASH_CONFIG.defaultDurationSec <= 0.08);
  assert.ok(MUZZLE_FLASH_CONFIG.maxDurationSec <= 0.08);
  assert.ok(MUZZLE_FLASH_CONFIG.epilepsyCapSec <= 0.10);
  assert.ok(EPILEPSY_SAFETY_CONFIG.maxFlashSec <= 0.10);
  assert.ok(EPILEPSY_SAFETY_CONFIG.maxPulseHz <= 1.0);
  assert.ok(EPILEPSY_SAFETY_CONFIG.maxLedBlinkHz <= 1.0);
  assert.ok(EPILEPSY_SAFETY_CONFIG.maxLampFlickerRadPerSec <= Math.PI * 2);
  assert.ok(COMBAT_FEEDBACK_CONFIG.hitFlashDurationSec <= 0.10);
  assert.ok(COMBAT_FEEDBACK_CONFIG.maxCrosshairPulseHz <= 1.0);
});

test('Phase 4 (#16 & B1-B5): playerController enforces <=0.10s hit-flash, direction indicator, low-HP/ammo, and crosshair range state', () => {
  const arena = {
    width: 80,
    height: 80,
    id: 'p4_test',
    name: 'P4 Test',
    grid: Array.from({ length: 80 }, () => Array(80).fill(0)),
  };
  const activeBot = {
    id: 'p_bot',
    name: 'Player',
    team: 0,
    chassisId: 'scout',
    x: 10,
    y: 0,
    z: 10,
    yaw: 0,
    pitch: 0,
    hp: 20,
    maxHp: 100,
    activeWeaponId: 'SMG',
    weaponStates: { SMG: { mag: 3, reserve: 30, cooldown: 0, reloadTimer: 0 } },
    radius: 0.45,
  };
  const nearEnemy = { id: 'e_near', team: 1, chassisId: 'scout', x: 10, y: 0, z: 2, hp: 60, maxHp: 60, radius: 0.5 };
  const farEnemy = { id: 'e_far', team: 1, chassisId: 'scout', x: 10, y: 0, z: -38, hp: 60, maxHp: 60, radius: 0.5 };

  const pc = createPlayerController();
  pc.init({
    arena,
    possessionController: { getActive: () => activeBot, onActiveBotDamaged: () => {} },
    worldRenderer: { setCameraTransform: () => {}, setRicochetPreview: () => {}, clearMortarPreview: () => {}, triggerScreenShake: () => {} },
    weaponsSystem: {
      checkLineOfSight: () => true,
      resolveActiveWeaponDef: () => ({ def: { id: 'SMG', maxRange: 25, optimalRange: 18, magSize: 28 }, state: activeBot.weaponStates.SMG }),
      tickWeaponState: () => {},
    },
    bindDomListeners: false,
  });

  // Notify damage from East (+x) -> direction indicator active & hitFlash <= 0.10s
  pc.notifyDamaged(15, { x: 20, y: 1.4, z: 10 });
  let fb = pc.getHudFeedback();
  assert.ok(fb.hitFlashRatio > 0.9);
  assert.ok(fb.damageDirRatio > 0.9);
  assert.equal(fb.lowHp, true, '20/100 HP should trigger lowHp (<30%)');
  assert.equal(fb.lowAmmo, true, '3/28 mag should trigger lowAmmo (<25%)');

  // After 0.11s, hitFlash must be completely gone (epilepsy safety <= 0.10s)
  pc.update(0.11, { arena, bots: [activeBot, nearEnemy] });
  fb = pc.getHudFeedback();
  assert.equal(fb.hitFlashRatio, 0, 'hitFlash must end by 0.10s');
  assert.equal(fb.crosshairTarget.state, 'in_range', 'enemy at 8m should be in_range');

  // Enemy beyond SMG maxRange (25m) -> out_of_range
  pc.update(0.016, { arena, bots: [activeBot, farEnemy] });
  fb = pc.getHudFeedback();
  assert.equal(fb.crosshairTarget.state, 'out_of_range', 'enemy at 48m should be out_of_range');
  assert.ok(fb.crosshairTarget.distanceM > 40);

  pc.dispose();
});
