/**
 * TACTICAL WARFARE (v1.9-p1c) — PRE-P5-WELLE Paket 1C Regression Tests
 * Covers:
 * 1. Rounded track housings + flush tangent-aligned cleats (siege_tank, engi, mole_sapper)
 * 2. mole_sapper drill cone flush to chassis with stationary mounting flange & exact muzzle tip
 * 3. juggernaut twin rotating miniguns (left/right pivots, 2 muzzleAnchors, alternating, DPS unchanged)
 * 4. ghost sniper smooth shoulder-aim raise/level/lower animation + AI/player/gallery wiring
 * 5. Combined mortar warning rings (outer steady team color + inner <=1Hz pulsing red at impactWarnSec=1.2s)
 * 6. Chip-Editor insertable-only category tabs (no ALLE, max 1 AKTION & max 1 FUNK) & main menu cleanup
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';

import {
  MORTAR_BALLISTICS_CONFIG,
} from '../src/config/balanceConfig.js';
import { getWeapon } from '../src/config/weaponsRegistry.js';
import {
  buildUnitModel,
  computeBotMuzzleOrigin,
  disposeUnitGroup,
  updateUnitAnimation,
} from '../src/world/models/unitBuilders.js';
import { getUnitMuzzleTransform } from '../src/ui/unitGalleryModal.js';
import {
  CHIP_CATEGORY_ORDER,
  MAX_CHIPS_PER_ROW,
  addChipToPriorityRow,
  canInsertChipIntoRow,
  getInsertableCategoriesForRow,
  getRowStageState,
  popLastChipFromPriorityRow,
} from '../src/ui/chipEditor.js';
import { createWeaponsSystem } from '../src/gameplay/weapons.js';
import { createWorldRenderer } from '../src/world/worldRenderer.js';

function getGroundMinY(model) {
  model.updateMatrixWorld(true);
  let minY = Infinity;
  model.traverse((n) => {
    if (n.isMesh && !n.isLineSegments && n.name !== 'tw_searchlight_cone' && n.name !== 'tw_outline_hull') {
      const b = new THREE.Box3().setFromObject(n);
      if (b.min.y < minY) minY = b.min.y;
    }
  });
  return minY;
}

test('v1.9-p1c (1): rounded track housings, flush cleats, tangent angles & grounding for siege_tank, engi, mole_sapper', () => {
  const specs = [
    { id: 'siege_tank', cleats: 18, checkGround: true },
    { id: 'engi', cleats: 12, checkGround: true },
    { id: 'mole_sapper', cleats: 12, checkGround: false },
  ];

  for (const { id, cleats, checkGround } of specs) {
    const model = buildUnitModel(id, { team: 'TEAM_BLUE', hideSearchlightCone: true });
    const housings = [];
    model.traverse((n) => {
      if (n.name === 'tw_track_housing' && n.userData?.isRoundedTrackHousing) housings.push(n);
    });
    assert.equal(housings.length, 2, `${id} must have 2 rounded track housings`);

    const tc = model.userData.pivots.trackConfig;
    assert.ok(tc, `${id} must expose trackConfig`);
    assert.ok(
      tc.r - tc.cleatHalfThick <= tc.housingRadius + 1e-6,
      `${id} cleats must sit flush on rounded housing (r-half=${tc.r - tc.cleatHalfThick}, housingR=${tc.housingRadius})`,
    );

    const leftCleats = model.userData.pivots.trackLinksLeft;
    const rightCleats = model.userData.pivots.trackLinksRight;
    assert.equal(leftCleats.length, cleats);
    assert.equal(rightCleats.length, cleats);

    // Check cleats follow the stadium profile flush around front & rear semicircles
    const rearArcCleats = [];
    const frontArcCleats = [];
    for (const c of leftCleats) {
      const localZ = c.position.z - (tc.zCenter ?? 0);
      const localY = c.position.y - tc.yCenter;
      if (localZ > tc.zHalf + 0.01) {
        const rad = Math.hypot(localZ - tc.zHalf, localY);
        assert.ok(Math.abs(rad - tc.r) < 0.01, `${id} rear arc cleat radius mismatch: ${rad} vs ${tc.r}`);
        assert.ok(c.rotation.x > 0, `${id} rear arc cleat rotX must be > 0 for tangent alignment, got ${c.rotation.x}`);
        rearArcCleats.push(c);
      } else if (localZ < -tc.zHalf - 0.01) {
        const rad = Math.hypot(localZ + tc.zHalf, localY);
        assert.ok(Math.abs(rad - tc.r) < 0.01, `${id} front arc cleat radius mismatch: ${rad} vs ${tc.r}`);
        assert.ok(c.rotation.x > Math.PI, `${id} front arc cleat rotX must be > PI for tangent alignment, got ${c.rotation.x}`);
        frontArcCleats.push(c);
      }
    }
    assert.ok(rearArcCleats.length >= 1, `${id} should place cleats along the rear rounded arc`);
    assert.ok(frontArcCleats.length >= 1, `${id} should place cleats along the front rounded arc`);

    if (checkGround) {
      assert.ok(getGroundMinY(model) >= -0.02, `${id} should stay grounded (min.y=${getGroundMinY(model)})`);
    }
    disposeUnitGroup(model);
  }
});

test('v1.9-p1c (2): mole_sapper drill cone connects flush to chassis via stationary mounting flange and matches muzzle offset', () => {
  const mole = buildUnitModel('mole_sapper', { team: 'TEAM_BLUE', hideSearchlightCone: true });
  mole.updateMatrixWorld(true);

  const flange = mole.getObjectByName('tw_mole_drill_flange');
  const cone = mole.getObjectByName('tw_mole_drill_cone');
  assert.ok(flange, 'mole_sapper must have tw_mole_drill_flange');
  assert.ok(cone, 'mole_sapper must have tw_mole_drill_cone');

  const flangeBox = new THREE.Box3().setFromObject(flange);
  const coneBox = new THREE.Box3().setFromObject(cone);
  // Zero gap: cone rear base must meet or overlap flange front face (in -Z)
  assert.ok(
    coneBox.max.z >= flangeBox.min.z - 0.01,
    `mole_sapper drill cone (${coneBox.max.z}) must connect flush to flange (${flangeBox.min.z})`,
  );

  // Exact muzzle tip match with computeBotMuzzleOrigin ([0, 0.40, -1.11])
  const mz = getUnitMuzzleTransform(mole, 0);
  const off = computeBotMuzzleOrigin({ chassisId: 'mole_sapper', x: 0, y: 0, z: 0, yaw: 0 });
  assert.ok(Math.abs(mz.position.x - off.x) < 0.01);
  assert.ok(Math.abs(mz.position.y - off.y) < 0.01);
  assert.ok(Math.abs(mz.position.z - off.z) < 0.01);
  assert.ok(Math.abs(mz.position.z - (-1.11)) < 0.01);
  disposeUnitGroup(mole);
});

test('v1.9-p1c (3): juggernaut twin rotating miniguns have 2 alternating muzzle anchors without doubling DPS', () => {
  const jugg = buildUnitModel('juggernaut', { team: 'TEAM_BLUE', hideSearchlightCone: true });
  const { pivots } = jugg.userData;
  assert.ok(pivots.leftBarrelPivot, 'juggernaut must have leftBarrelPivot');
  assert.ok(pivots.minigunBarrelPivotLeft, 'juggernaut must have minigunBarrelPivotLeft');
  assert.ok(pivots.minigunBarrelPivot, 'juggernaut must retain minigunBarrelPivot');
  assert.equal(pivots.minigunBarrelPivots.length, 2);

  const anchors = jugg.userData.muzzleAnchors;
  assert.equal(anchors.length, 2);
  assert.equal(anchors[0].name, 'muzzle_juggernaut_L');
  assert.equal(anchors[1].name, 'muzzle_juggernaut_R');

  updateUnitAnimation(jugg, { chassisId: 'juggernaut', isFiring: true, hp: 300, maxHp: 300 }, 0.1);
  assert.ok(pivots.minigunBarrelPivot.rotation.z > 0, 'right minigun barrels must rotate (+Z)');
  assert.ok(pivots.minigunBarrelPivotLeft.rotation.z < 0, 'left minigun barrels must rotate (-Z)');
  disposeUnitGroup(jugg);

  const bot = { id: 'j_twin', chassisId: 'juggernaut', team: 'TEAM_BLUE', x: 10, y: 0, z: 10, yaw: 0, hp: 300 };
  const mLeft = computeBotMuzzleOrigin(bot, { barrelSide: -1 });
  const mRight = computeBotMuzzleOrigin(bot, { barrelSide: 1 });
  assert.ok(Math.abs((mLeft.x - 10) - (-0.80)) < 0.01);
  assert.ok(Math.abs((mRight.x - 10) - 0.80) < 0.01);

  const wr = createWorldRenderer();
  wr.init({ preset: 'standard' });
  wr.setSceneEntities({ bots: [bot], localBotId: 'none', localTeam: 'TEAM_BLUE' });
  wr.update(0.016);
  const a0 = wr.getBotMuzzleOrigin(bot, { advance: true });
  const a1 = wr.getBotMuzzleOrigin(bot, { advance: true });
  assert.ok(a0.x < 10 && a1.x > 10, `worldRenderer.getBotMuzzleOrigin must alternate L/R, got ${a0.x} then ${a1.x}`);
  wr.dispose();

  // DPS must NOT be doubled
  const minigun = getWeapon('MINIGUN');
  assert.equal(minigun.damage, 12);
  assert.equal(minigun.fireRate, 16);
  assert.equal(minigun.pellets, 1);
});

test('v1.9-p1c (4): ghost sniper smoothly shoulders rifle before shot and lowers afterwards', () => {
  const ghost = buildUnitModel('ghost', { team: 'TEAM_BLUE', hideSearchlightCone: true });
  updateUnitAnimation(ghost, { chassisId: 'ghost', sniperAiming: false, hp: 70, maxHp: 70 }, 0);
  const restMz = getUnitMuzzleTransform(ghost, 0);
  assert.ok(Math.abs(restMz.position.y - 0.92) < 0.05, `ghost rest muzzle y should stay near 0.92m, got ${restMz.position.y}`);

  // Raise smoothly to shoulder
  for (let i = 0; i < 20; i += 1) {
    updateUnitAnimation(ghost, { chassisId: 'ghost', sniperAiming: true, hp: 70, maxHp: 70 }, 0.02);
  }
  const aimMz = getUnitMuzzleTransform(ghost, 0);
  assert.ok(aimMz.position.y > 1.15, `ghost shoulder-aim muzzle y should rise > 1.15m, got ${aimMz.position.y}`);
  assert.ok(Math.abs(aimMz.direction.y) < 0.15 && aimMz.direction.z < -0.9, `ghost shoulder-aim barrel should stay level forward, got ${JSON.stringify(aimMz.direction)}`);

  // Lower smoothly back down
  for (let i = 0; i < 30; i += 1) {
    updateUnitAnimation(ghost, { chassisId: 'ghost', sniperAiming: false, hp: 70, maxHp: 70 }, 0.02);
  }
  const loweredMz = getUnitMuzzleTransform(ghost, 0);
  assert.ok(Math.abs(loweredMz.position.y - 0.92) < 0.05, `ghost lowered muzzle y should return near 0.92m, got ${loweredMz.position.y}`);
  disposeUnitGroup(ghost);

  const bmSrc = fs.readFileSync('src/gameplay/botManager.js', 'utf8');
  assert.match(bmSrc, /bot\.sniperAiming\s*=/);
  assert.match(bmSrc, /bot\.sniperAimPrep/);
  const pcSrc = fs.readFileSync('src/gameplay/playerController.js', 'utf8');
  assert.match(pcSrc, /bot\.sniperAiming\s*=/);
  const galSrc = fs.readFileSync('src/ui/unitGalleryModal.js', 'utf8');
  assert.match(galSrc, /ghostAimTimer/);
  assert.match(galSrc, /sniperAiming:/);
});

test('v1.9-p1c (5): combined mortar warning ring shows steady team-colored outer ring + inner <=1Hz pulsing red ring at 1.2s', () => {
  assert.equal(MORTAR_BALLISTICS_CONFIG.impactWarnSec, 1.2);
  assert.equal(getWeapon('MORTAR').impactWarnSec, 1.2);
  assert.equal(getWeapon('HEAVY_MORTAR').impactWarnSec, 1.2);

  let captured = [];
  const ws = createWeaponsSystem();
  ws.init({
    worldRenderer: {
      setMortarProjectiles(list) { captured = [...list]; },
    },
  });
  ws.fireWeapon(
    { id: 'm1', chassisId: 'mortar', team: 'TEAM_BLUE', x: 5, y: 0, z: 5, activeWeaponId: 'MORTAR', weaponStates: { MORTAR: { id: 'MORTAR', mag: 5, reserve: 10, cooldown: 0 } } },
    { x: 5, y: 1.8, z: 5 },
    { x: 0.7, y: 0.4, z: 0.7 },
    { targetPos: { x: 18, y: 0, z: 18 }, ignoreCooldown: true },
  );
  assert.equal(captured[0].impactWarnSec, 1.2);

  const wr = createWorldRenderer();
  wr.init({ preset: 'standard' });
  const scene = wr.getScene();
  const eventMarkers = scene.getObjectByName('tw_event_markers');
  assert.ok(eventMarkers && eventMarkers.isInstancedMesh);

  // Far from impact (remaining > 1.2s): 1 steady team-colored outer ring
  wr.setMortarProjectiles([{
    id: 'mp_far',
    team: 'TEAM_BLUE',
    impactMarker: true,
    impactPos: { x: 12, y: 0, z: 12 },
    splashRadius: 3.0,
    flightTime: 3.0,
    elapsed: 0.5,
    impactWarnSec: 1.2,
  }]);
  wr.update(0.05);
  assert.equal(eventMarkers.count, 1);

  // Inside warning window (remaining <= 1.2s): 2 rings (outer team color + inner red #ff1744 strictly inside 0.84*baseR)
  wr.setMortarProjectiles([{
    id: 'mp_warn',
    team: 'TEAM_BLUE',
    impactMarker: true,
    impactPos: { x: 12, y: 0, z: 12 },
    splashRadius: 3.0,
    flightTime: 3.0,
    elapsed: 2.3,
    impactWarnSec: 1.2,
  }]);
  wr.update(0.1);
  assert.equal(eventMarkers.count, 2);

  const m0 = new THREE.Matrix4();
  const m1 = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s0 = new THREE.Vector3();
  const s1 = new THREE.Vector3();
  const c0 = new THREE.Color();
  const c1 = new THREE.Color();

  eventMarkers.getMatrixAt(0, m0);
  m0.decompose(p, q, s0);
  eventMarkers.getColorAt(0, c0);
  eventMarkers.getMatrixAt(1, m1);
  m1.decompose(p, q, s1);
  eventMarkers.getColorAt(1, c1);

  assert.ok(Math.abs(s0.x - 3.0) < 1e-4, `outer ring radius must stay steady at 3.0, got ${s0.x}`);
  assert.equal(`#${c0.getHexString()}`, wr.getTeamColor('TEAM_BLUE').toLowerCase());
  assert.ok(s1.x > 0.9 && s1.x < 3.0 * 0.84, `inner warning ring (${s1.x}) must stay strictly inside outer ring inner radius (${3.0 * 0.84})`);
  assert.equal(`#${c1.getHexString()}`, '#ff1744');
  wr.dispose();
});

test('v1.9-p1c (6): chipEditor shows insertable-only categories (no ALLE, max 1 AKTION + 1 FUNK) & main menu removes obsolete boxes', () => {
  assert.deepEqual(CHIP_CATEGORY_ORDER, ['SENSOR', 'BEDINGUNG', 'AKTION', 'FUNK']);

  const bot = { id: 'ce1', chassisId: 'hunter', veteranStars: 0, chipStack: [] };
  assert.deepEqual(getInsertableCategoriesForRow(bot, 'PRIO_5'), ['SENSOR', 'BEDINGUNG', 'AKTION', 'FUNK']);

  assert.equal(addChipToPriorityRow(bot, 'A_RETREAT', 'PRIO_5', { enforceOrder: true, enforceChassis: true }).ok, true);
  assert.deepEqual(getInsertableCategoriesForRow(bot, 'PRIO_5'), ['FUNK']);

  assert.equal(addChipToPriorityRow(bot, 'F_DISTRESS_BEACON', 'PRIO_5', { enforceOrder: true, enforceChassis: true }).ok, true);
  assert.equal(canInsertChipIntoRow(bot, 'F_REPORT', 'PRIO_5', { checkOrder: true }).reason, 'competing_funk');
  assert.deepEqual(getRowStageState(bot.chipStack, 'PRIO_5').allowedCategories, []);
  assert.deepEqual(getInsertableCategoriesForRow(bot, 'PRIO_5'), []);

  // After removing one chip with LIFO [X], FUNK reappears
  assert.equal(popLastChipFromPriorityRow(bot, 'PRIO_5').ok, true);
  assert.deepEqual(getInsertableCategoriesForRow(bot, 'PRIO_5'), ['FUNK']);

  // Full 6/6 row -> no categories
  const fullBot = { id: 'ce_full', chassisId: 'hunter', veteranStars: 0, chipStack: [] };
  const fillChips = ['S_HP', 'S_RADAR', 'S_COVER', 'C_HP_BELOW', 'C_HAS_LOS', 'A_FIRE'];
  assert.equal(fillChips.length, MAX_CHIPS_PER_ROW);
  for (const cid of fillChips) {
    assert.equal(addChipToPriorityRow(fullBot, cid, 'PRIO_4', { enforceOrder: true, enforceChassis: true }).ok, true);
  }
  assert.deepEqual(getInsertableCategoriesForRow(fullBot, 'PRIO_4'), []);

  // ACE slot with main AKTION -> no categories
  const aceBot = { id: 'ce_ace', chassisId: 'hunter', veteranStars: 3, chipStack: [] };
  assert.equal(addChipToPriorityRow(aceBot, 'A_FIRE', 'ACE', { enforceOrder: true, enforceChassis: true }).ok, true);
  assert.deepEqual(getInsertableCategoriesForRow(aceBot, 'ACE'), []);

  const chipSrc = fs.readFileSync('src/ui/chipEditor.js', 'utf8');
  assert.equal(chipSrc.includes("id: 'ALL'"), false, 'chipEditor must not expose ALLE category tab');
  assert.equal(chipSrc.includes('label: \'ALLE\''), false);

  const uiSrc = fs.readFileSync('src/ui/ui.js', 'utf8');
  assert.equal(uiSrc.includes('LIVE-3D-HANGAR · TROPHY_CABINET'), false);
  assert.equal(uiSrc.includes('LIVE-ARENA-ÜBERFLUG // EINSATZBEREIT'), false);
  assert.equal(uiSrc.includes('[Strg+E · F4 Umwelt]'), false);
  assert.equal(uiSrc.includes('>v1.5<'), false);
  assert.match(uiSrc, /id="tw-menu-testmode"/);
  assert.match(uiSrc, /id="tw-live-gallery-open"/);
  assert.match(uiSrc, /id="tw-testmode-start"/);
  assert.match(uiSrc, /id="tw-tool-reload-sfx"/);
  assert.match(uiSrc, /hangarPhotoMode/);
});
